import { open } from './cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p2';
const out = { date: '2026-11-22', stage: 'V6-P1 scene', checks: [] };
const check = (name, passed, detail = '') => {
  out.checks.push({ name, passed: !!passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ' | ' + detail : ''}`);
};
const b = await open({ port: 9371, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(200);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(200);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(300);
};
const issue = async () => {
  await ev(`document.getElementById('issue').click()`, false);
  await b.pause(900);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await b.pause(400);
};
const waitPhase = async (want, timeout = 5000) => {
  for (let i = 0; i < timeout / 100; i++) {
    const phase = await ev(`document.querySelector('.stage').dataset.phase`);
    if (want.includes(phase)) return phase;
    await b.pause(100);
  }
  return ev(`document.querySelector('.stage').dataset.phase`);
};

try {
  await b.goto('http://127.0.0.1:8895/?scene=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1300);
  await ev(`applyTheme('light')`, false); await b.pause(250);

  await fill();
  await issue();
  const stopped = await waitPhase(['stopped']);
  check('出票后月台停站', stopped === 'stopped', stopped);

  await ev(`document.activeElement?.blur(); window.dispatchEvent(new Event('scroll'))`, false);
  const departing = await waitPhase(['departing', 'garage'], 1500);
  check('首次交互触发离站', departing === 'departing' || departing === 'garage', departing);
  await b.pause(400);
  const mid = await ev(`(() => {
    const train = document.querySelector('.st-train');
    const rect = train.getBoundingClientRect();
    return { phase: document.querySelector('.stage').dataset.phase, head: getComputedStyle(document.querySelector('.st-headlight')).opacity, world: getComputedStyle(document.querySelector('.st-world')).transform, reflect: getComputedStyle(document.querySelector('.st-reflect')).transform, trainRight: Math.round(rect.right) };
  })()`);
  check('离站只动远景：头灯不到零且世界不反向', mid.phase === 'departing' && parseFloat(mid.head) > 0.2 && parseFloat(mid.head) < 0.9 && mid.world.includes('1.03') && mid.reflect === 'none', JSON.stringify(mid));
  const garage = await waitPhase(['garage'], 2000);
  const parked = await ev(`(() => {
    const train = document.querySelector('.st-train');
    return { phase: document.querySelector('.stage').dataset.phase, parked: document.querySelector('.stage').dataset.parked, trainRight: Math.round(train.getBoundingClientRect().right), head: getComputedStyle(document.querySelector('.st-headlight')).opacity };
  })()`);
  check('900ms 后入库且车在画外', garage === 'garage' && parked.parked === '1' && parked.trainRight <= 0 && parseFloat(parked.head) <= 0.35, JSON.stringify(parked));

  await ev(`resetForm(false)`, false); await b.pause(300);
  await fill();
  await issue();
  await waitPhase(['stopped']);
  await ev(`document.activeElement?.blur()`, false);
  const before = await ev(`document.querySelector('.stage').dataset.phase`);
  await b.pause(15700);
  const auto = await ev(`document.querySelector('.stage').dataset.phase`);
  check('15s 空闲自动离站', before === 'stopped' && ['departing', 'garage'].includes(auto), JSON.stringify({ before, auto }));
  await waitPhase(['garage'], 2000);

  await ev(`resetForm(false)`, false); await b.pause(300);
  await ev(`(() => {
    window.__sceneNative = window.fetch;
    window.fetch = async (url, init) => {
      if (String(url).endsWith('/api/interactions')) {
        await new Promise(resolve => setTimeout(resolve, 700));
        throw new TypeError('scene failure');
      }
      return window.__sceneNative(url, init);
    };
  })()`, false);
  await fill();
  await ev(`document.getElementById('issue').click()`, false);
  for (let i = 0; i < 80; i++) {
    if (await ev(`!!document.querySelector('.lane-banner')`)) break;
    await b.pause(100);
  }
  const failed = await ev(`(() => {
    const title = document.querySelector('.lane-banner .notice-title');
    return { phase: document.querySelector('.stage').dataset.phase, text: title?.textContent, focused: title ? document.activeElement === title : false, role: title?.getAttribute('role') };
  })()`);
  check('失败文案含条件还在且焦点在横幅标题', failed.text.includes('条件还在') && failed.focused, JSON.stringify(failed));
  const failPhase = await waitPhase(['departing', 'garage'], 1500);
  check('已进站失败通过不停站', failPhase === 'departing' || failPhase === 'garage', failPhase);

  await ev(`window.fetch = window.__sceneNative`, false);
  await ev(`document.querySelector('.lane-banner .retry')?.click()`, false);
  const retryPhase = await waitPhase(['arriving', 'stopped'], 5000);
  check('重试重放进站', retryPhase === 'arriving' || retryPhase === 'stopped', retryPhase);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  check('重试后回到结果票', await ev(`formState.phase === 'TICKET' && !!document.querySelector('#result .card')`), '');
} finally {
  writeFileSync(`${OUT}/scene-regression.json`, JSON.stringify(out, null, 2));
  await b.close();
}
const failed = out.checks.filter(c => !c.passed);
console.log(`total ${out.checks.length}, passed ${out.checks.length - failed.length}, failed ${failed.length}`);
if (failed.length) process.exitCode = 1;
