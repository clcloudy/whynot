import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p3';
const b = await open({ port: 9395, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(350);
};
// 出票按压 480 + 进站门闩 ~1500 + 拉出 840；密集覆盖拉出窗口
const times = [
  0, 240, 480, 720, 900, 1080, 1260, 1440, 1620, 1740,
  1800, 1860, 1920, 1980, 2040, 2100, 2160, 2220, 2280, 2340, 2400,
  2460, 2520, 2580, 2640, 2700, 2760, 2900, 3100, 3400,
];
try {
  await b.goto('http://127.0.0.1:8895/?frames2=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1400);
  await ev(`applyTheme('light'); __setAtmos('dawn')`, false); await b.pause(350);
  await fill();
  await b.pause(2000);
  await b.screenshot(`${OUT}/n00-ready.png`);
  let prev = 0;
  await ev(`document.getElementById('issue').click()`, false);
  for (const t of times) {
    await b.pause(t - prev); prev = t;
    const probe = await ev(`(() => {
      const r = document.getElementById('result');
      const d = document.querySelector('.dispenser');
      const form = document.getElementById('lane-form');
      const btn = r.querySelector('button');
      const mouth = document.querySelector('.machine-mouth');
      const rt = r.hidden ? 'hidden' : Math.round(r.getBoundingClientRect().top);
      const dt = Math.round(d.getBoundingClientRect().top);
      return JSON.stringify({ phase: document.body.dataset.phase, pull: d.classList.contains('is-pulling'), rt, dt, above: (!r.hidden && rt < dt - 1) ? 'LEAK' : 'ok', formT: Math.round(form.getBoundingClientRect().top), formOp: getComputedStyle(form).opacity, btnOp: btn ? getComputedStyle(btn).opacity : '-', mouthGlow: getComputedStyle(mouth).boxShadow.includes('22px') || getComputedStyle(mouth).boxShadow.includes('20px') ? 'lit' : 'dim' });
    })()`);
    await b.screenshot(`${OUT}/n${String(t).padStart(4, '0')}.png`);
    console.log(`t=${t} ${probe}`);
  }
  await b.pause(1500);
  await b.screenshot(`${OUT}/n-end.png`);
  console.log('frames2 done');
} finally {
  await b.close();
}
