import { open } from './cdp.mjs';

const b = await open({ port: 9350 });
await b.goto('http://127.0.0.1:8895/?m=' + Date.now());
await b.evaluate(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
await b.pause(1200);
const measure = () => b.evaluate(`(() => {
  const sheet = document.querySelector('.sheet');
  const form = document.getElementById('lane-form');
  const col = document.querySelector('.ticket-col');
  const r = n => { const b = n.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), height: Math.round(b.height), width: Math.round(b.width) }; };
  const css = n => getComputedStyle(n);
  return {
    vw: innerWidth, vh: innerHeight, scrollY,
    sheet: r(sheet), form: r(form), col: r(col),
    perf: r(document.querySelector('.perf')), thead: r(document.querySelector('.thead')), band: r(document.querySelector('.band')),
    fields: [...document.querySelectorAll('.field')].map(n => r(n)),
    foot: r(document.querySelector('.sheet-foot')),
    colStyle: { position: css(col).position },
    sheetMask: css(sheet).maskImage.slice(0, 60), sheetFilter: css(sheet).filter,
    bodyScrollHeight: document.documentElement.scrollHeight,
  };
})()`);
console.log('1440x900 initial', JSON.stringify(await measure(), null, 1));
await b.evaluate(`document.getElementById('b10').click()`, false);
await b.pause(500);
console.log('1440x900 after pick', JSON.stringify(await measure(), null, 1));
await b.resize(320, 568);
await b.pause(300);
await b.evaluate(`resetForm(false)`, false);
await b.pause(400);
console.log('320x568 initial', JSON.stringify(await measure(), null, 1));
await b.evaluate(`document.getElementById('b10').click()`, false);
await b.pause(500);
console.log('320x568 after pick', JSON.stringify(await measure(), null, 1));
await b.close();
