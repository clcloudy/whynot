import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p2';
const b = await open({ port: 9391, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(350);
};
const issue = async () => {
  await ev(`document.getElementById('issue').click()`, false);
  await b.pause(900);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await b.pause(500);
};
try {
  await b.goto('http://127.0.0.1:8895/?shots2=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1400);
  await ev(`applyTheme('light'); __setAtmos('dawn')`, false); await b.pause(350);
  await b.screenshot(`${OUT}/40-edit-dawn-1440.png`);
  await fill();
  await issue();
  await b.screenshot(`${OUT}/41-ticket-dawn-1440.png`);

  await ev(`resetForm(false); __setAtmos('dusk')`, false); await b.pause(500);
  await b.screenshot(`${OUT}/42-edit-dusk-1440.png`);
  await fill();
  await issue();
  await b.screenshot(`${OUT}/43-ticket-dusk-1440.png`);

  await ev(`resetForm(false); applyTheme('dark')`, false); await b.pause(500);
  await b.screenshot(`${OUT}/44-edit-night-1440.png`);
  await fill();
  await issue();
  await b.screenshot(`${OUT}/45-ticket-night-1440.png`);

  await ev(`resetForm(false); applyTheme('light'); __setAtmos('dawn')`, false); await b.pause(300);
  await b.resize(320, 568); await b.pause(300);
  await ev(`document.documentElement.style.fontSize='35.2px'`, false); await b.pause(800);
  await b.screenshot(`${OUT}/46-large-edit-320.png`);
  await ev(`document.querySelector('.field[data-step="2"] .f-line').click()`, false); await b.pause(500);
  await b.screenshot(`${OUT}/47-large-scene-320.png`);
  await ev(`resetForm(false)`, false); await b.pause(300);
  await fill();
  await b.screenshot(`${OUT}/48-large-ready-320.png`);
  await issue();
  await b.screenshot(`${OUT}/49-large-ticket-320.png`);
  await ev(`document.documentElement.scrollTop = document.documentElement.scrollHeight`, false); await b.pause(300);
  await b.screenshot(`${OUT}/50-large-ticket-bottom-320.png`);
  await ev(`resetForm(false); document.documentElement.style.fontSize=''`, false); await b.pause(500);
  console.log('shots done');
} finally {
  await b.close();
}
