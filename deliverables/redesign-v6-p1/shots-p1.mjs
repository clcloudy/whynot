import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p1';
const b = await open({ port: 9372, width: 1440, height: 900 });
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
  await b.goto('http://127.0.0.1:8895/?shots1=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1400);
  await ev(`applyTheme('light')`, false); await b.pause(300);
  await b.screenshot(`${OUT}/20-edit-1440.png`);
  await fill();
  await b.screenshot(`${OUT}/21-ready-1440.png`);
  await issue();
  await b.screenshot(`${OUT}/22-ticket-1440.png`);
  await ev(`document.documentElement.scrollTop = document.documentElement.scrollHeight`, false); await b.pause(300);
  await b.screenshot(`${OUT}/23-ticket-bottom-1440.png`);
  await ev(`document.documentElement.scrollTop = 0`, false); await b.pause(200);
  await ev(`applyTheme('dark')`, false); await b.pause(400);
  await b.screenshot(`${OUT}/24-ticket-dark-1440.png`);
  await ev(`resetForm(false)`, false); await b.pause(400);
  await b.screenshot(`${OUT}/25-edit-dark-1440.png`);
  await ev(`applyTheme('light')`, false); await b.pause(300);

  await b.resize(390, 844); await b.pause(400);
  await ev(`resetForm(false)`, false); await b.pause(300);
  await b.screenshot(`${OUT}/26-edit-390.png`);
  await fill();
  await b.screenshot(`${OUT}/27-ready-390.png`);
  await issue();
  await b.screenshot(`${OUT}/28-ticket-390.png`);

  await b.resize(320, 568); await b.pause(400);
  await ev(`resetForm(false)`, false); await b.pause(300);
  await b.screenshot(`${OUT}/29-edit-320.png`);
  await fill();
  await b.screenshot(`${OUT}/30-ready-320.png`);
  await issue();
  await b.screenshot(`${OUT}/31-ticket-320.png`);
  console.log('shots done');
} finally {
  await b.close();
}
