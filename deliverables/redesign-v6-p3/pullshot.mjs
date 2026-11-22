import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p3';
const b = await open({ port: 9395, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
try {
  await b.goto('http://127.0.0.1:8895/?pullshot=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.clear(); location.reload()`, false);
  await b.pause(1200);
  await ev(`__setAtmos('dawn')`, false); await b.pause(200);
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(400);
  await ev(`document.getElementById('issue').click()`, false);
  // 等待 is-pulling 出现
  for (let i = 0; i < 120; i++) {
    if (await ev(`document.querySelector('.dispenser').classList.contains('is-pulling')`)) break;
    await b.pause(25);
  }
  await b.pause(120);  await b.screenshot(`${OUT}/p1-pull-early.png`);
  await b.pause(260);  await b.screenshot(`${OUT}/p1-pull-mid.png`);
  await b.pause(300);  await b.screenshot(`${OUT}/p1-pull-late.png`);
  await b.pause(1400); await b.screenshot(`${OUT}/p1-pull-settled.png`);
  console.log('pullshots done');
} finally {
  await b.close();
}
