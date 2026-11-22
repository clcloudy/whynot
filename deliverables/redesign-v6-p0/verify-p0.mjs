import { open } from './cdp.mjs';
import { writeFileSync } from 'node:fs';

const out = { date: '2026-11-22', stage: 'V6-P0', checks: [] };
const check = (name, passed, detail = '') => {
  out.checks.push({ name, passed: !!passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ' | ' + detail : ''}`);
};

const b = await open({ port: 9351 });
try {
  await b.goto('http://127.0.0.1:8895/?p0=' + Date.now());
  await b.evaluate(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1300);

  const initial = await b.evaluate(`(() => {
    const form = document.getElementById('lane-form');
    const tell = document.querySelector('.tell');
    const dispenser = document.querySelector('.dispenser');
    const dock = document.querySelector('.dock');
    const result = document.getElementById('result');
    return {
      hasTell: !!tell, hasSheet: !!document.querySelector('.sheet'), tellIsSheet: tell?.classList.contains('sheet'),
      formInsideTell: !!tell?.querySelector('#lane-form'), headerInTell: !!tell?.querySelector('.perf') && !!tell?.querySelector('.thead') && !!tell?.querySelector('.band'),
      headerInForm: !!form.querySelector('.perf,.thead,.band'),
      resultAfterForm: !!(form.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_FOLLOWING),
      resultInDispenser: result.parentElement === dispenser,
      dockInAnchor: dock.parentElement === document.querySelector('.seam-anchor'),
      describedBy: form.getAttribute('aria-describedby'), desc: document.getElementById('lane-desc')?.textContent,
      resultHidden: result.hidden,
    };
  })()`);
  check('11 票头搬出表单', initial.headerInTell && !initial.headerInForm && initial.formInsideTell, JSON.stringify(initial));
  check('结果位于表单之后且包在 dispenser', initial.resultAfterForm && initial.resultInDispenser && initial.resultHidden);
  check('sr-only 语境绑定表单', initial.describedBy === 'lane-desc' && (initial.desc || '').includes('一张单程票'));

  await b.evaluate(`window.__scrollCalls = 0; {
    const el = Element.prototype;
    for (const name of ['scrollIntoView','scrollTo','scrollBy']) {
      if (el[name]) { const orig = el[name]; el[name] = function(...args) { window.__scrollCalls++; return orig.apply(this, args); }; }
    }
    for (const name of ['scrollTo','scrollBy']) {
      if (window[name]) { const orig = window[name]; window[name] = function(...args) { window.__scrollCalls++; return orig.apply(this, args); }; }
    }
    window.__scrollTrace = [];
    window.__traceScroll = () => window.__scrollTrace.push(Math.round(window.scrollY));
  }`, false);

  await b.evaluate(`document.getElementById('b10').click()`, false);
  await b.pause(400);
  await b.evaluate(`document.getElementById('esteady').click()`, false);
  await b.pause(400);
  await b.evaluate(`document.getElementById('snone').click()`, false);
  await b.pause(600);
  const ready = await b.evaluate(`({ phase: formState.phase, step: formState.step, disabled: document.getElementById('issue').disabled, scrollY, formVisible: !document.getElementById('lane-form').hidden, tellH: Math.round(document.querySelector('.tell').getBoundingClientRect().height) })`);
  check('READY 可出票', ready.phase === 'READY' && !ready.disabled && ready.formVisible, JSON.stringify(ready));
  const continuity = await b.evaluate(`(() => {
    const tell = document.querySelector('.tell');
    const fields = document.querySelector('.fields');
    const band = document.querySelector('.band');
    return {
      mask: getComputedStyle(tell).maskImage, repeat: getComputedStyle(tell).maskRepeat,
      gap: +(fields.getBoundingClientRect().top - band.getBoundingClientRect().bottom).toFixed(2),
      contains: tell.contains(document.querySelector('.perf')) && tell.contains(document.querySelector('.thead')) && tell.contains(band) && tell.contains(fields),
    };
  })()`);

  await b.evaluate(`(() => {
    window.__startScrollY = Math.round(window.scrollY);
    const iv = setInterval(() => window.__scrollTrace.push(Math.round(window.scrollY)), 50);
    window.__traceTimer = iv;
    document.getElementById('issue').click();
  })()`, false);
  await b.pause(900);
  const issuing = await b.evaluate(`({ busy: state.busy, phase: formState.phase, formVisible: !document.getElementById('lane-form').hidden, resultHidden: document.getElementById('result').hidden })`);
  check('ISSUING 表单保持可见', issuing.busy && issuing.phase === 'ISSUING' && issuing.formVisible && !issuing.resultHidden, JSON.stringify(issuing));

  for (let i = 0; i < 160; i++) {
    const done = await b.evaluate(`!state.busy && formState.phase === 'TICKET'`);
    if (done) break;
    await b.pause(100);
  }
  await b.pause(600);
  await b.evaluate(`clearInterval(window.__traceTimer)`, false);

  const final = await b.evaluate(`(() => {
    const tell = document.querySelector('.tell');
    const dispenser = document.querySelector('.dispenser');
    const card = document.querySelector('#result .card');
    const actions = document.querySelector('#result .card-actions, #result .done-row, #result .ix-actions, #result .ix-closed') || card.lastElementChild;
    const tr = tell.getBoundingClientRect(), dr = dispenser.getBoundingClientRect(), cr = card.getBoundingClientRect();
    return {
      phase: formState.phase, busy: state.busy, formHidden: document.getElementById('lane-form').hidden,
      tellRect: [tr.top, tr.bottom, tr.height], dispenserRect: [dr.top, dr.bottom],
      seam: +(dr.top - tr.bottom).toFixed(2), dockTop: +document.querySelector('.dock').getBoundingClientRect().top.toFixed(2),
      cardRect: [cr.top, cr.bottom, cr.height], cardBottomGap: +(cr.bottom - actions.getBoundingClientRect().bottom).toFixed(2),
      dispenserOverflow: getComputedStyle(dispenser).overflow, dispenserClip: getComputedStyle(dispenser).clipPath,
      tellMask: getComputedStyle(tell).maskImage, tellRepeat: getComputedStyle(tell).maskRepeat,
      fieldsTop: document.querySelector('.fields').getBoundingClientRect().top,
      bandBottom: document.querySelector('.band').getBoundingClientRect().bottom,
      scrollY: Math.round(scrollY), startScrollY: window.__startScrollY, scrollCalls: window.__scrollCalls,
      scrollTrace: [...new Set(window.__scrollTrace)],
      code: document.querySelector('.thead-code').textContent,
      cardCode: [...document.querySelectorAll('#result .ticket-code, #result .ticket-valid')].map(node => node.textContent).join(' | '),
      expected: typeof passCode === 'function' && state.card ? passCode(String(state.card.id)) : null,
      tellLocked: tell.style.height, ticketVar: document.querySelector('.ticket-col').style.getPropertyValue('--ticket-h'),
    };
  })()`);

  check('出票完成进入 TICKET 且表单隐藏', final.phase === 'TICKET' && !final.busy && final.formHidden, JSON.stringify({ phase: final.phase, busy: final.busy, formHidden: final.formHidden }));
  check('1 缝：dispenser.top − ticket.bottom ≡ −2', Math.abs(final.seam + 2) <= 0.5, `seam ${final.seam}`);
  check('拉出首帧 scrollY 不变且滚动 API 计数 0', final.scrollY === final.startScrollY && final.scrollCalls === 0 && final.scrollTrace.length === 1, JSON.stringify({ start: final.startScrollY, end: final.scrollY, calls: final.scrollCalls, trace: final.scrollTrace }));
  check('纸底 20px 是纸且无裁剪', final.cardBottomGap >= 19.5 && final.dispenserClip === 'none' && final.dispenserOverflow === 'visible', JSON.stringify({ gap: final.cardBottomGap, clip: final.dispenserClip, overflow: final.dispenserOverflow }));
  check('齿孔从票头连续到缝', continuity.mask.includes('radial-gradient') && continuity.repeat.includes('repeat-x') && continuity.contains && Math.abs(continuity.gap) <= 1 && Math.abs(final.seam + 2) <= 0.5, JSON.stringify({ ...continuity, seam: final.seam }));
  check('机身钉在缝上', Math.abs(final.dockTop - (final.tellRect[1] - 2)) <= 0.5, JSON.stringify({ dockTop: final.dockTop, tellBottom: final.tellRect[1] }));
  check('票头号与结果同号', final.code === final.expected && final.cardCode.includes(final.expected), JSON.stringify({ code: final.code, cardCode: final.cardCode, expected: final.expected }));
  check('票面在表单隐藏后保持锁高', final.tellLocked !== '' && Math.round(parseFloat(final.tellLocked)) === Math.round(final.tellRect[2]) && parseFloat(final.ticketVar) === Math.round(final.tellRect[2]), JSON.stringify({ locked: final.tellLocked, height: final.tellRect[2], var: final.ticketVar }));

  const samples = [];
  for (const target of [0, 80, 160]) {
    samples.push(await b.evaluate(`(() => {
      document.documentElement.scrollTop = ${target};
      const t = document.querySelector('.tell').getBoundingClientRect();
      const d = document.querySelector('.dispenser').getBoundingClientRect();
      return { target: ${target}, scrollY: Math.round(window.scrollY), seam: +(d.top - t.bottom).toFixed(2) };
    })()`));
    await b.pause(80);
  }
  check('多个 scrollY 采样缝恒为 −2', samples.every(s => Math.abs(s.seam + 2) <= 0.5), JSON.stringify(samples));

  const paperPoint = await b.evaluate(`(() => {
    const card = document.querySelector('#result .card');
    card.scrollIntoView({ block: 'center' });
    const r = card.getBoundingClientRect();
    const x = r.left + r.width / 2, y = Math.min(r.bottom - 10, innerHeight - 10);
    const hit = document.elementFromPoint(x, y);
    return { y, bottom: r.bottom, inside: !!hit?.closest('#result .card'), tag: hit?.className || hit?.tagName };
  })()`);
  check('纸底区域命中的是纸卡本体', paperPoint.inside, JSON.stringify(paperPoint));

  const reset = await b.evaluate(`(() => {
    resetForm(false);
    return { code: document.querySelector('.thead-code').textContent, formVisible: !document.getElementById('lane-form').hidden, resultHidden: document.getElementById('result').hidden, tellHeight: document.querySelector('.tell').style.height, dispenserClass: document.querySelector('.dispenser').className };
  })()`);
  check('复位：票号回 0417、表单回来、结果隐藏、锁高解除', reset.code === 'WN-0417' && reset.formVisible && reset.resultHidden && reset.tellHeight === '' && !reset.dispenserClass.includes('is-pulling'), JSON.stringify(reset));
} finally {
  writeFileSync('E:/whynot/deliverables/redesign-v6-p0/p0-checks.json', JSON.stringify(out, null, 2));
  await b.close();
}
const failed = out.checks.filter(c => !c.passed);
console.log(`total ${out.checks.length}, passed ${out.checks.length - failed.length}, failed ${failed.length}`);
if (failed.length) process.exitCode = 1;
