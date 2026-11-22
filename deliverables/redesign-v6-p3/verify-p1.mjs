// V6.3-P1 出票手感验收（裁窗/曲线时长/同速/交互件/失败零位移）
import { open } from './cdp.mjs';

const b = await open({ port: 9395, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const pass = [];
const fail = [];
const check = (name, ok, detail = '') => {
  (ok ? pass : fail).push(name + (detail ? ` (${detail})` : ''));
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(400);
};
const sleepPull = async () => {
  for (let i = 0; i < 160; i++) {
    if (await ev(`document.querySelector('.dispenser').classList.contains('is-pulling')`)) return true;
    await b.pause(25);
  }
  return false;
};
try {
  await b.goto('http://127.0.0.1:8895/?verify-p1=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.clear(); location.reload()`, false);
  await b.pause(1300);
  await ev(`__setAtmos('dawn')`, false); await b.pause(250);

  // 1. 裁窗：clip-path 存在于 .dispenser
  const clip = await ev(`getComputedStyle(document.querySelector('.dispenser')).clipPath`);
  check('P1-1 裁窗 clip-path 常驻', String(clip).startsWith('polygon'), String(clip).slice(0, 40));

  // 2. 基础样式：拉出动画 840ms、表单动画 840ms、chips 延迟 480ms
  const css = await ev(`(() => {
    const d = document.createElement('div'); d.className = 'dispenser is-pulling';
    document.body.appendChild(d);
    const r = document.createElement('section'); r.id = 'result'; d.appendChild(r);
    const a = getComputedStyle(r).animation;
    d.remove();
    const sheet = [...document.styleSheets].find(s => s.href && s.href.includes('style.css'));
    const rules = [...sheet.cssRules].filter(x => x instanceof CSSKeyframesRule);
    const pull = rules.find(x => x.name === 'pullPaper');
    return JSON.stringify({ anim: a, kf: pull ? [...pull.cssRules].map(k => k.keyText).join(',') : 'missing' });
  })()`);
  const cssInfo = JSON.parse(css);
  check('P1-2 拉出动画 840ms', /840ms|0\.84s/.test(cssInfo.anim), cssInfo.anim.split(',')[0]);
  check('P1-2 曲线分段 0/7/40/86/95/100', cssInfo.kf === '0%,7%,40%,86%,95%,100%', cssInfo.kf);

  await fill();

  // 3. 出票过程采样：时长 / 同速 / 裁窗命中测试 / 交互件隐藏
  await ev(`document.getElementById('issue').click()`, false);
  const started = await sleepPull();
  check('P1-3 拉出动画启动', started);
  const t0 = Date.now();
  const samples = [];
  while (Date.now() - t0 < 2200) {
    const s = await ev(`(() => {
      const d = document.querySelector('.dispenser');
      const r = document.getElementById('result');
      const f = document.getElementById('lane-form');
      const seam = d.getBoundingClientRect().top;
      const rr = r.getBoundingClientRect();
      const btn = r.querySelector('.card-actions button, .card-editor button, .turn-send');
      const aboveEl = r.hidden ? null : document.elementFromPoint(rr.left + rr.width / 2, seam - 24);
      return JSON.stringify({
        pull: d.classList.contains('is-pulling'),
        rt: r.hidden ? null : Math.round(rr.top),
        seam: Math.round(seam),
        aboveIsCard: !r.hidden && aboveEl && (aboveEl.closest('#result') === r),
        ft: f.hidden ? null : Math.round(f.getBoundingClientRect().top),
        btnOp: btn ? getComputedStyle(btn).opacity : null,
      });
    })()`);
    samples.push({ wall: Date.now() - t0, ...JSON.parse(s) });
    await b.pause(70);
  }
  const pullSamples = samples.filter(s => s.pull && s.rt !== null);
  const pullEnd = samples.find(s => !s.pull && s.wall > (pullSamples[0]?.wall ?? 0));
  const dur = pullEnd ? pullEnd.wall - pullSamples[0].wall : -1;
  check('P1-4 拉出时长 840ms±25%', dur >= 700 && dur <= 1150, `${dur}ms`);

  // 同速：取相邻两帧的纸位移与表单位移
  let syncOk = false, syncDetail = '采样不足';
  for (let i = 1; i < pullSamples.length; i++) {
    const a = pullSamples[i - 1], c = pullSamples[i];
    if (a.ft === null || c.ft === null || a.ft === c.ft) continue;
    const dPaper = (a.rt - c.rt) * -1; // 纸向下为正
    const dForm = c.ft - a.ft;
    if (dPaper < 24) continue; // 只看明显位移段
    syncOk = Math.abs(dPaper - dForm) <= Math.max(14, dPaper * 0.35);
    syncDetail = `纸${dPaper}px vs 表单${dForm}px`;
    break;
  }
  check('P1-5 表单与纸同像素速率', syncOk, syncDetail);

  // 裁窗命中测试：纸在缝上方期间，该点不应命中 #result
  const aboveMid = pullSamples.filter(s => s.rt !== null && s.rt < s.seam - 40 && s.rt > s.seam - 400);
  check('P1-6 缝上方无命中（clip 生效）', aboveMid.length > 0 && aboveMid.every(s => !s.aboveIsCard), `${aboveMid.length} 帧采样`);

  // 交互件：拉出期间透明度 0
  check('P1-7 拉出期间交互件隐藏', pullSamples.some(s => s.btnOp !== null) && pullSamples.filter(s => s.btnOp !== null).every(s => parseFloat(s.btnOp) === 0),
    `btn=${pullSamples.filter(s => s.btnOp === '0').length}/${pullSamples.filter(s => s.btnOp !== null).length}`);

  // 停稳后交互件显形 + chips 可见 + 票号盖章
  await b.pause(1800);
  const settled = await ev(`(() => {
    const r = document.getElementById('result');
    const btn = r.querySelector('.card-actions button, .card-editor button, .turn-send');
    const chips = document.querySelectorAll('.ticket-context .tchip, .ticket-context *');
    return JSON.stringify({
      btnOp: btn ? getComputedStyle(btn).opacity : 'none',
      chips: chips.length,
      code: document.querySelector('.thead-code')?.textContent,
      ft: Math.round(document.getElementById('lane-form').getBoundingClientRect().top),
      fvis: !document.getElementById('lane-form').hidden,
    });
  })()`);
  const st = JSON.parse(settled);
  check('P1-8 停稳后交互件显形', st.btnOp !== 'none' && parseFloat(st.btnOp) > 0.3, `op=${st.btnOp}`);
  check('P1-9 条件 chips 渲染', st.chips > 0, `${st.chips} 个`);
  check('P1-10 票号已盖章', st.code && !/0417/.test(st.code), st.code);
  check('P1-11 表单已收起', st.fvis === false, `hidden=${st.fvis}`);

  // 4. 失败路径：零位移
  await ev(`localStorage.setItem('whynot-lane', ''); location.reload()`, false);
  await b.pause(1300);
  await ev(`__setAtmos('dawn')`, false); await b.pause(200);
  await fill();
  // 拦截下一次 opening 请求 → 失败
  await ev(`window.__origFetch = window.fetch; window.fetch = (u, o) => Promise.reject(new TypeError('模拟断网'));`, false);
  await ev(`document.getElementById('issue').click()`, false);
  await b.pause(400);
  const failSamples = [];
  for (let i = 0; i < 12; i++) {
    failSamples.push(await ev(`(() => {
      const d = document.querySelector('.dispenser');
      const r = document.getElementById('result');
      const rr = r.getBoundingClientRect();
      return JSON.stringify({ pull: d.classList.contains('is-pulling'), rt: r.hidden ? null : Math.round(rr.top), seam: Math.round(d.getBoundingClientRect().top) });
    })()`));
    await b.pause(120);
  }
  await ev(`window.fetch = window.__origFetch;`, false);
  const fs = failSamples.map(s => JSON.parse(s));
  check('P1-12 失败零拉出动画', fs.every(s => !s.pull));
  check('P1-13 失败零位移（票停原地）', fs.every(s => s.rt === null || s.rt === s.seam),
    `rt 集合=${[...new Set(fs.map(s => s.rt))].join(',')}, seam=${fs[0].seam}`);

  console.log(`\nverify-p1 结果：${pass.length} 通过 / ${fail.length} 失败`);
  if (fail.length) { console.log('失败项：\n' + fail.join('\n')); process.exitCode = 1; }
} finally {
  await b.close();
}
