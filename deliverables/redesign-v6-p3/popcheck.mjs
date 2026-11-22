import { open } from './cdp.mjs';
const OUT = 'E:/whynot/deliverables/redesign-v6-p3';
const b = await open({ port: 9397, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
try {
  await b.goto('http://127.0.0.1:8895/?pop=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1400);
  await ev(`applyTheme('light'); __setAtmos('dawn')`, false); await b.pause(300);
  const geo = async (sel) => await ev(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); const s = document.querySelector('${sel}'); return JSON.stringify({y: Math.round(r.y), h: Math.round(r.height), sh: s.scrollHeight, ch: s.clientHeight}); })()`);
  console.log('field0-body', await geo('.field[data-step="0"] .f-body'));
  await b.screenshot(`${OUT}/p0-pop-budget-1440.png`);
  await ev(`document.querySelector('.field[data-step="2"] .f-line').click()`, false); await b.pause(300);
  console.log('field2-body', await geo('.field[data-step="2"] .f-body'));
  await b.screenshot(`${OUT}/p0-pop-scene-1440.png`);
  await b.resize(320, 568); await b.pause(400);
  console.log('field2-body-320', await geo('.field[data-step="2"] .f-body'));
  await b.screenshot(`${OUT}/p0-pop-scene-320.png`);
  console.log('pop check done');
} finally { await b.close(); }
