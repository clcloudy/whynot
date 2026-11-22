import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p3';
const b = await open({ port: 9395, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const sleepPullSettle = async () => {
  for (let i = 0; i < 160; i++) {
    if (await ev(`document.querySelector('.dispenser').classList.contains('is-pulling')`)) break;
    await b.pause(25);
  }
  await b.pause(2400);
};
const scenario = async (name, { theme = 'light', atmos = 'dawn', width = 1440, height = 900, large = false } = {}) => {
  await b.resize(width, height);
  await b.goto('http://127.0.0.1:8895/?p2=' + Date.now());
  await ev(`localStorage.clear(); location.reload()`, false);
  await b.pause(1300);
  await ev(`try{applyTheme('${theme}')}catch(e){}; try{__setAtmos('${atmos}')}catch(e){}; ${large ? `document.documentElement.dataset.type='large';` : ''}`, false);
  await b.pause(350);
  await b.screenshot(`${OUT}/p2-${name}-edit.png`);
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(420);
  await ev(`document.getElementById('issue').click()`, false);
  await sleepPullSettle();
  await b.screenshot(`${OUT}/p2-${name}-ticket.png`);
  console.log(`${name} done`);
};
try {
  await scenario('dawn-1440', { theme: 'light', atmos: 'dawn' });
  await scenario('dusk-1440', { theme: 'light', atmos: 'dusk' });
  await scenario('night-1440', { theme: 'dark', atmos: 'night' });
  await scenario('m320', { width: 320, height: 740 });
  await scenario('large-1440', { large: true });
  console.log('p2 shots done');
} finally {
  await b.close();
}
