import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p3';
const b = await open({ port: 9396, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(350);
};
const issue = async () => {
  await ev(`document.getElementById('issue').click()`, false);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await b.pause(500);
};
try {
  await b.goto('http://127.0.0.1:8895/?smoke=' + Date.now());
  await b.resize(1440, 900);
  const errs = await ev(`window.__errs = []; window.addEventListener('error', e => __errs.push(String(e.message))); 'armed'`);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1400);
  await ev(`applyTheme('light'); __setAtmos('dawn')`, false); await b.pause(400);
  await b.screenshot(`${OUT}/p0-edit-1440.png`);
  const geo = await ev(`(() => {
    const col = document.querySelector('.ticket-col').getBoundingClientRect();
    const tell = document.querySelector('.tell').getBoundingClientRect();
    const dock = document.querySelector('.dock').getBoundingClientRect();
    const btn = document.getElementById('issue').getBoundingClientRect();
    const body0 = document.querySelector('.field[data-step="0"] .f-body').getBoundingClientRect();
    return JSON.stringify({ col: [col.width, col.height], tell: [tell.width, tell.height], dock: [dock.x, dock.y, dock.width], btn: [btn.x, btn.y, btn.width, btn.height], body0: [body0.y, body0.height] });
  })()`);
  console.log('GEO', geo);
  await fill();
  await b.screenshot(`${OUT}/p0-ready-1440.png`);
  await issue();
  await b.screenshot(`${OUT}/p0-ticket-1440.png`);
  console.log('PHASE', await ev(`formState.phase`, false));
  await ev(`resetForm(false)`, false); await b.pause(400);
  // 320 视口
  await b.resize(320, 568); await b.pause(400);
  await b.screenshot(`${OUT}/p0-edit-320.png`);
  await ev(`document.querySelector('.field[data-step="2"] .f-line').click()`, false); await b.pause(400);
  await b.screenshot(`${OUT}/p0-scene-320.png`);
  console.log('ERRS', await ev(`window.__errs.join(' | ') || 'none'`));
  console.log('smoke done');
} finally {
  await b.close();
}
