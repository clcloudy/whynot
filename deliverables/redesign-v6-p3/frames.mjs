import { open } from './cdp.mjs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p3';
const b = await open({ port: 9395, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(250);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(250);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(350);
};
// 逐帧抓出票全程：从按下开始，覆盖按压 480 / 进站门闩 1500 / 拉出 700 / 其后余量
const times = [
  0, 240, 480, 720, 960, 1200, 1440, 1600, 1700, 1800, 1900, 1980,
  2060, 2140, 2220, 2300, 2380, 2460, 2540, 2620, 2700, 2800, 2900, 3100, 3400,
];
try {
  await b.goto('http://127.0.0.1:8895/?frames=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1400);
  await ev(`applyTheme('light'); __setAtmos('dawn')`, false); await b.pause(350);
  await fill();
  // 汽车进站已在此前播放过一次（页面加载），等待静息
  await b.pause(2000);
  await b.screenshot(`${OUT}/f00-ready.png`);
  let t0 = Date.now();
  await ev(`document.getElementById('issue').click()`, false);
  let prev = 0;
  for (const t of times) {
    await b.pause(t - prev); prev = t;
    const phase = await ev(`document.body.dataset.phase`, false);
    const pull = await ev(`!!document.querySelector('.dispenser.is-pulling')`, false);
    const y = await ev(`document.getElementById('result').hidden ? 'hidden' : Math.round(document.getElementById('result').getBoundingClientRect().top)`, false);
    await b.screenshot(`${OUT}/f${String(t).padStart(4, '0')}.png`);
    console.log(`t=${t} phase=${phase} pulling=${pull} resultTop=${y} wall=${Date.now() - t0}`);
  }
  await b.pause(1500);
  await b.screenshot(`${OUT}/f-end.png`);
  console.log('frames done');
} finally {
  await b.close();
}
