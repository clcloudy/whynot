import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p0';
const b = await open({ port: 9352, width: 1440, height: 900 });
const settle = () => b.pause(500);
const enter = async () => {
  await b.evaluate(`document.getElementById('b10').click()`, false); await b.pause(350);
  await b.evaluate(`document.getElementById('esteady').click()`, false); await b.pause(350);
  await b.evaluate(`document.getElementById('snone').click()`, false); await b.pause(450);
};
const issue = async () => {
  await b.evaluate(`document.getElementById('issue').click()`, false);
  await b.pause(900);
  for (let i = 0; i < 150; i++) {
    if (await b.evaluate(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await b.pause(500);
};
try {
  await b.goto('http://127.0.0.1:8895/?shots=' + Date.now());
  await b.resize(1440, 900);
  await b.evaluate(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1400);
  await b.evaluate(`applyTheme('light')`, false); await b.pause(300);
  await b.screenshot(`${OUT}/01-edit-1440.png`);

  await enter();
  await b.screenshot(`${OUT}/02-ready-1440.png`);

  await issue();
  await b.screenshot(`${OUT}/03-ticket-1440.png`);
  await b.evaluate(`document.documentElement.scrollTop = document.documentElement.scrollHeight`, false);
  await b.pause(300);
  await b.screenshot(`${OUT}/04-ticket-bottom-1440.png`);

  await b.evaluate(`resetForm(false)`, false); await b.pause(500);
  await b.evaluate(`applyTheme('dark')`, false); await b.pause(400);
  await b.screenshot(`${OUT}/05-edit-dark-1440.png`);
  await enter();
  await issue();
  await b.screenshot(`${OUT}/06-ticket-dark-1440.png`);

  await b.evaluate(`applyTheme('light'); resetForm(false)`, false); await b.pause(400);
  await b.resize(390, 844); await b.pause(400);
  await b.screenshot(`${OUT}/07-edit-390.png`);
  await enter();
  await b.screenshot(`${OUT}/08-ready-390.png`);
  await issue();
  await b.screenshot(`${OUT}/09-ticket-390.png`);

  await b.evaluate(`resetForm(false)`, false); await b.pause(400);
  await b.resize(320, 568); await b.pause(400);
  await b.screenshot(`${OUT}/10-edit-320.png`);
  await enter();
  await b.screenshot(`${OUT}/11-ready-320.png`);
  console.log('shots done');
} finally {
  await b.close();
}
