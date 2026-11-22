import { open } from './cdp.mjs';

const b = await open({ port: 9395, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const SNAP = `(() => {
  const d = document.querySelector('.dispenser');
  const r = document.getElementById('result');
  const f = document.getElementById('lane-form');
  const m = document.querySelector('.machine-mouth');
  const has = !!document.querySelector('.ticket-col:has(.dispenser.is-pulling)');
  const anims = m.getAnimations().map(a => a.animationName + '@' + Math.round(a.currentTime)).join('|');
  const cs = getComputedStyle(m).boxShadow;
  return JSON.stringify({
    t: Math.round(performance.now() - window.__t0),
    ph: document.body.dataset.phase,
    pull: d.classList.contains('is-pulling'),
    has, anims, glow: cs.includes('22px') || cs.includes('20px'),
    pullH: getComputedStyle(document.querySelector('.ticket-col')).getPropertyValue('--pull-h').trim(),
    rh: r.hidden ? 'hid' : Math.round(r.getBoundingClientRect().height),
    rt: r.hidden ? 'hid' : Math.round(r.getBoundingClientRect().top),
    dt: Math.round(d.getBoundingClientRect().top),
    ft: f.hidden ? 'hid' : Math.round(f.getBoundingClientRect().top),
    fop: getComputedStyle(f).opacity,
  });
})()`;
try {
  await b.goto('http://127.0.0.1:8895/?probe=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.clear(); location.reload()`, false);
  await b.pause(1200);
  await ev(`__setAtmos('dawn')`, false); await b.pause(200);
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(400);
  await ev(`window.__t0 = performance.now(); document.getElementById('issue').click()`, false);
  const t0 = Date.now();
  while (Date.now() - t0 < 3000) {
    console.log(await ev(SNAP));
    await b.pause(80);
  }
} finally {
  await b.close();
}
