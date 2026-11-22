import { open } from './cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p2';
const out = { date: '2026-11-22', stage: 'V6-P2', checks: [] };
const check = (name, passed, detail = '') => {
  out.checks.push({ name, passed: !!passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ' | ' + detail : ''}`);
};
const b = await open({ port: 9390, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(220);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(220);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(320);
};
const issue = async () => {
  await ev(`document.getElementById('issue').click()`, false);
  await b.pause(900);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await b.pause(450);
};

try {
  await b.goto('http://127.0.0.1:8895/?p2check=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1300);
  await ev(`applyTheme('light')`, false); await b.pause(250);

  const dawn = await ev(`(() => {
    const machine = document.querySelector('.machine').getBoundingClientRect();
    const tell = document.querySelector('.tell').getBoundingClientRect();
    const sides = [...document.querySelectorAll('.machine-side')];
    const sideBg = getComputedStyle(sides[0]).backgroundImage;
    return {
      atmos: document.documentElement.dataset.atmos,
      machineWidth: machine.width, tellWidth: tell.width,
      sides: sides.map(node => ({ width: node.getBoundingClientRect().width, left: Math.round(node.getBoundingClientRect().left), right: Math.round(node.getBoundingClientRect().right), bg: getComputedStyle(node).backgroundImage })),
      mouth: document.querySelector('.machine-mouth').getBoundingClientRect().height,
      foot: document.querySelector('.machine-foot').getBoundingClientRect().height,
      topEdge: getComputedStyle(document.querySelector('.machine'), '::before').height,
      bottomEdge: getComputedStyle(document.querySelector('.machine'), '::after').height,
      metalHi: getComputedStyle(document.querySelector('.ticket-col')).getPropertyValue('--metal-hi').trim(),
      stageSky: getComputedStyle(document.documentElement).getPropertyValue('--stage-sky-1').trim(),
      stageVeil: getComputedStyle(document.querySelector('.stage')).backgroundImage,
      masthead: getComputedStyle(document.querySelector('.masthead .brand-name')).color,
    };
  })()`);
  check('机身四部位：两侧 12px 剖面', dawn.sides.length === 2 && Math.abs(dawn.sides[0].width - 12) <= 0.5 && Math.abs(dawn.sides[1].width - 12) <= 0.5, JSON.stringify({ machine: dawn.machineWidth, tell: dawn.tellWidth, sides: dawn.sides.map(s => s.width) }));
  check('机身 484 = 纸 460 + 12×2', Math.abs(dawn.machineWidth - 484) <= 0.5 && Math.abs(dawn.tellWidth - 460) <= 0.5, JSON.stringify({ machine: dawn.machineWidth, tell: dawn.tellWidth }));
  check('金属斜面有高光与深色沿', dawn.sides.every(s => s.bg.includes('147, 162, 186') && /linear-gradient/.test(s.bg)), JSON.stringify({ hi: dawn.metalHi, bg: dawn.sides[0].bg.slice(0, 120) }));
  check('顶部 12px 嘴、机脚、底边 12px', Math.abs(parseFloat(dawn.topEdge) - 12) <= 0.5 && Math.abs(parseFloat(dawn.bottomEdge) - 12) <= 0.5 && dawn.foot >= 12 && dawn.mouth >= 6, JSON.stringify({ top: dawn.topEdge, bottom: dawn.bottomEdge, foot: dawn.foot, mouth: dawn.mouth }));
  check('清晨氛围：浅色场景', dawn.atmos === 'dawn' && /cfe0f2/i.test(dawn.stageSky) && dawn.masthead === 'rgb(27, 35, 52)', JSON.stringify({ atmos: dawn.atmos, sky: dawn.stageSky, masthead: dawn.masthead }));

  await ev(`__setAtmos('dusk')`, false); await b.pause(350);
  const dusk = await ev(`(() => {
    const side = document.querySelector('.machine-side');
    return {
      atmos: document.documentElement.dataset.atmos,
      sky: getComputedStyle(document.documentElement).getPropertyValue('--stage-sky-1').trim(),
      stage: getComputedStyle(document.querySelector('.stage')).backgroundImage,
      masthead: getComputedStyle(document.querySelector('.masthead .brand-name')).color,
      metalHi: getComputedStyle(side).backgroundImage,
      paperInk: getComputedStyle(document.querySelector('.thead')).color,
    };
  })()`);
  check('黄昏氛围：暖天光 + 浅色纸外文字', dusk.atmos === 'dusk' && /f7c98e/i.test(dusk.sky) && dusk.masthead === 'rgb(255, 246, 234)' && dusk.stage !== dawn.stageVeil, JSON.stringify({ sky: dusk.sky, masthead: dusk.masthead }));
  check('黄昏金属暖高光', dusk.metalHi.includes('194, 166, 142'), dusk.metalHi.slice(0, 100));
  check('黄昏不改变纸内墨色', dusk.paperInk === 'rgb(90, 95, 112)', dusk.paperInk);

  await ev(`applyTheme('dark')`, false); await b.pause(400);
  const night = await ev(`(() => ({
    atmos: document.documentElement.dataset.atmos,
    theme: document.documentElement.dataset.theme,
    sky: getComputedStyle(document.documentElement).getPropertyValue('--stage-sky-1').trim(),
    stage: getComputedStyle(document.querySelector('.stage')).backgroundImage,
    masthead: getComputedStyle(document.querySelector('.masthead .brand-name')).color,
    metalHi: getComputedStyle(document.querySelector('.machine-side')).backgroundImage,
  }))()`);
  check('夜班氛围：深色主题自动夜班且压过黄昏', night.atmos === 'night' && night.theme === 'dark' && /0d1526/i.test(night.sky) && night.masthead === 'rgb(246, 242, 232)' && night.stage !== dusk.stage, JSON.stringify({ atmos: night.atmos, sky: night.sky, masthead: night.masthead }));
  check('夜班金属冷高光', night.metalHi.includes('116, 131, 157'), night.metalHi.slice(0, 100));
  check('主题仍驱动主场景', dawn.stageVeil !== night.stage, 'dawn vs night stage background');

  await ev(`applyTheme('light'); __setAtmos('dawn'); resetForm(false)`, false); await b.pause(350);
  await fill();
  const ready = await ev(`({ phase: formState.phase, cta: getComputedStyle(document.querySelector('.slot-cta')).display })`);
  check('桌面 READY 仍为固定槽', ready.phase === 'READY' && ready.cta === 'flex', JSON.stringify(ready));
  await issue();
  const ticket = await ev(`(() => {
    const tell = document.querySelector('.tell').getBoundingClientRect();
    const paper = document.querySelector('#result .card').getBoundingClientRect();
    const left = document.querySelector('.machine-side.l').getBoundingClientRect();
    const right = document.querySelector('.machine-side.r').getBoundingClientRect();
    const leftHit = document.elementFromPoint(left.left + 6, left.top + left.height / 2);
    const rightHit = document.elementFromPoint(right.left + 6, right.top + right.height / 2);
    return {
      tell: tell.width, paper: paper.width, sideVisible: left.width === 12 && right.width === 12,
      leftSide: leftHit?.className, rightSide: rightHit?.className,
      tellHeight: tell.height, chips: document.querySelector('.ticket-context').getBoundingClientRect().height,
    };
  })()`);
  check('出票后纸 460、两侧金属 12px 仍露', Math.abs(ticket.paper - 460) <= 0.5 && ticket.sideVisible && String(ticket.leftSide).includes('machine-side') && String(ticket.rightSide).includes('machine-side'), JSON.stringify(ticket));
  check('100% 票面仍 454', Math.abs(ticket.tellHeight - 454) <= 0.5, String(ticket.tellHeight));

  await ev(`resetForm(false)`, false); await b.pause(250);
  await b.resize(320, 568); await b.pause(300);
  const small = await ev(`(() => {
    const tell = document.querySelector('.tell').getBoundingClientRect();
    return { height: tell.height, type: document.documentElement.dataset.type || null, var: getComputedStyle(document.querySelector('.ticket-col')).getPropertyValue('--ticket-h').trim(), sort: getComputedStyle(document.querySelector('.f-body')).position };
  })()`);
  check('320/100% 仍是固定 372 且槽固定', Math.abs(small.height - 372) <= 0.5 && !small.type && /196px|148px/.test(small.var) === false, JSON.stringify(small));

  await ev(`document.documentElement.style.fontSize='35.2px'`, false); await b.pause(800);
  const large = await ev(`(() => {
    const tell = document.querySelector('.tell').getBoundingClientRect();
    const dock = document.querySelector('.dock').getBoundingClientRect();
    const body = document.querySelector('.field.is-active .f-body');
    const options = [...document.querySelectorAll('.field.is-active .opts label')];
    return {
      type: document.documentElement.dataset.type,
      height: Math.round(tell.height),
      var: document.querySelector('.ticket-col').style.getPropertyValue('--ticket-h'),
      seam: +(document.querySelector('.dispenser').getBoundingClientRect().top - tell.bottom).toFixed(2),
      dockTop: Math.round(dock.top), machine: Math.round(document.querySelector('.machine').getBoundingClientRect().bottom),
      scrollHeight: document.documentElement.scrollHeight, innerHeight,
      widthOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyPosition: getComputedStyle(body).position,
      bodyHeight: Math.round(body.getBoundingClientRect().height),
      questionFont: getComputedStyle(document.querySelector('.f-q')).fontSize,
      optionHeight: Math.round(options[0].getBoundingClientRect().height),
      options: options.length,
    };
  })()`);
  check('220% 票面增高且机器随缝下移', large.type === 'large' && large.height > 372 && Math.abs(large.seam + 2) <= 0.5 && large.machine > large.dockTop, JSON.stringify(large));
  check('220% 槽回流且选项全可见', large.bodyPosition === 'static' && large.bodyHeight > 148 && large.options === 4 && large.optionHeight >= 44 && parseFloat(large.questionFont) >= 28, JSON.stringify({ body: large.bodyHeight, font: large.questionFont, option: large.optionHeight }));
  check('220% 页面滚动且无横滚', large.scrollHeight > large.innerHeight && large.widthOverflow === 0, JSON.stringify({ scrollHeight: large.scrollHeight, innerHeight: large.innerHeight, widthOverflow: large.widthOverflow }));

  await ev(`document.querySelector('.field[data-step="2"] .f-line').click()`, false); await b.pause(350);
  const largeScene = await ev(`(() => {
    const tell = document.querySelector('.tell').getBoundingClientRect();
    return { height: Math.round(tell.height), options: [...document.querySelectorAll('.field.is-active .opts label')].map(n => Math.round(n.getBoundingClientRect().height)), widthOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, seam: +(document.querySelector('.dispenser').getBoundingClientRect().top - tell.bottom).toFixed(2) };
  })()`);
  check('220% 场景 5 项全展开且无横滚', largeScene.options.length === 5 && largeScene.options.every(h => h >= 44) && largeScene.height > 372 && largeScene.widthOverflow === 0 && Math.abs(largeScene.seam + 2) <= 0.5, JSON.stringify(largeScene));

  await ev(`resetForm(false)`, false); await b.pause(300);
  await fill();
  await issue();
  const largeTicket = await ev(`(() => {
    const tell = document.querySelector('.tell').getBoundingClientRect();
    const blank = document.querySelector('.tell-blank');
    const shade = parseFloat(getComputedStyle(blank, '::after').height);
    return { height: Math.round(tell.height), blank: Math.round(blank.getBoundingClientRect().height), shade: +shade.toFixed(1), ratio: +(shade / blank.getBoundingClientRect().height).toFixed(2), seam: +(document.querySelector('.dispenser').getBoundingClientRect().top - tell.bottom).toFixed(2), widthOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  })()`);
  check('220% 出票态留白与 40% 暗压按票高', largeTicket.height > 372 && largeTicket.blank > 120 && Math.abs(largeTicket.ratio - 0.4) <= 0.03 && Math.abs(largeTicket.seam + 2) <= 0.5, JSON.stringify(largeTicket));

  await ev(`resetForm(false); document.documentElement.style.fontSize='';`, false); await b.pause(600);
  const restored = await ev(`(() => ({ type: document.documentElement.dataset.type || null, height: Math.round(document.querySelector('.tell').getBoundingClientRect().height), var: document.querySelector('.ticket-col').style.getPropertyValue('--ticket-h'), scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }))()`);
  check('退出放大还原固定票高', !restored.type && Math.abs(restored.height - 372) <= 0.5 && restored.var === '' && restored.scrollWidth === restored.clientWidth, JSON.stringify(restored));
} finally {
  writeFileSync(`${OUT}/p2-checks.json`, JSON.stringify(out, null, 2));
  await b.close();
}
const failed = out.checks.filter(c => !c.passed);
console.log(`total ${out.checks.length}, passed ${out.checks.length - failed.length}, failed ${failed.length}`);
if (failed.length) process.exitCode = 1;
