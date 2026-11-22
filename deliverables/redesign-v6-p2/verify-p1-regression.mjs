import { open } from './cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = 'E:/whynot/deliverables/redesign-v6-p2';
const out = { date: '2026-11-22', stage: 'V6-P1', checks: [] };
const check = (name, passed, detail = '') => {
  out.checks.push({ name, passed: !!passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ' | ' + detail : ''}`);
};

const b = await open({ port: 9370, width: 1440, height: 900 });
const ev = (expr, awaitPromise = true) => b.evaluate(expr, awaitPromise);
const fill = async () => {
  await ev(`document.getElementById('b10').click()`, false); await b.pause(220);
  await ev(`document.getElementById('esteady').click()`, false); await b.pause(220);
  await ev(`document.getElementById('snone').click()`, false); await b.pause(320);
};
const issue = async () => {
  await ev(`document.getElementById('issue').click()`, false);
  await b.pause(900);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await b.pause(450);
};

try {
  await b.goto('http://127.0.0.1:8895/?p1check=' + Date.now());
  await b.resize(1440, 900);
  await ev(`localStorage.removeItem('whynot-theme'); localStorage.removeItem('whynot-lane'); location.reload()`, false);
  await b.pause(1300);
  await ev(`applyTheme('light')`, false); await b.pause(250);

  const base = await ev(`(() => {
    const tell = document.querySelector('.tell');
    return {
      height: tell.getBoundingClientRect().height,
      ticketVar: getComputedStyle(tell).getPropertyValue('--ticket-h').trim(),
      formThead: !!document.getElementById('lane-form').querySelector('.thead'),
      blankAria: document.querySelector('.tell-blank').getAttribute('aria-hidden'),
      blankDisplay: getComputedStyle(document.querySelector('.tell-blank')).display,
      chipsDisplay: getComputedStyle(document.querySelector('.ticket-context')).display,
    };
  })()`);
  check('3 票高 = var(--ticket-h)', base.ticketVar && Math.abs(base.height - parseFloat(base.ticketVar)) <= 0.5, JSON.stringify(base));
  check('11 票头搬出表单', !base.formThead);
  check('10 留白 aria-hidden 且编辑态隐藏', base.blankAria === 'true' && base.blankDisplay === 'none' && base.chipsDisplay === 'none', JSON.stringify(base));

  await fill();
  check('READY 出票按钮在固定槽', await ev(`getComputedStyle(document.querySelector('.slot-cta')).display === 'flex'`), '');

  await ev(`(() => {
    window.__p1 = { scrollCalls: 0, trace: [], samples: [], start: Math.round(scrollY) };
    const el = Element.prototype;
    for (const name of ['scrollIntoView', 'scrollTo', 'scrollBy']) {
      if (!el[name]) continue;
      const original = el[name];
      el[name] = function (...args) { window.__p1.scrollCalls++; return original.apply(this, args); };
    }
    for (const name of ['scrollTo', 'scrollBy']) {
      if (!window[name]) continue;
      const original = window[name];
      window[name] = function (...args) { window.__p1.scrollCalls++; return original.apply(this, args); };
    }
    window.__p1.timer = setInterval(() => {
      window.__p1.trace.push(Math.round(scrollY));
      const tell = document.querySelector('.tell');
      if (!tell.classList.contains('is-pulling')) return;
      const result = document.getElementById('result');
      const matrix = new DOMMatrixReadOnly(getComputedStyle(result).transform);
      const blank = document.querySelector('.tell-blank');
      const shade = getComputedStyle(blank, '::after');
      window.__p1.samples.push({ ty: matrix.m42, height: result.offsetHeight, shade: parseFloat(shade.height), blank: blank.offsetHeight });
    }, 30);
  })()`, false);

  await ev(`document.getElementById('issue').click()`, false);
  await b.pause(800);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await b.pause(700);
  await ev(`clearInterval(window.__p1.timer)`, false);

  const ticket = await ev(`(() => {
    const tell = document.querySelector('.tell');
    const dispenser = document.querySelector('.dispenser');
    const card = document.querySelector('#result .card');
    const hint = document.querySelector('.continue-hint');
    const blank = document.querySelector('.tell-blank');
    const tellRect = tell.getBoundingClientRect();
    const dispRect = dispenser.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const hintRect = hint.getBoundingClientRect();
    const machine = document.querySelector('.machine').getBoundingClientRect();
    const after = getComputedStyle(blank, '::after');
    const before = getComputedStyle(blank, '::before');
    const dispenserHeight = () => dispenser.scrollHeight;
    const withHint = dispenserHeight();
    hint.style.display = 'none';
    const withoutHint = dispenserHeight();
    hint.style.display = '';
    const midY = machine.top + machine.height / 2;
    const leftHit = document.elementFromPoint(machine.left - 24, midY);
    const rightHit = document.elementFromPoint(machine.right + 24, midY);
    return {
      tellHeight: tellRect.height,
      ticketVar: getComputedStyle(tell).getPropertyValue('--ticket-h').trim(),
      seam: +(dispRect.top - tellRect.bottom).toFixed(2),
      dockTop: +document.querySelector('.dock').getBoundingClientRect().top.toFixed(2),
      dispTop: +dispRect.top.toFixed(2),
      machine: { width: machine.width, bottom: +machine.bottom.toFixed(2), leftClear: !leftHit?.closest('.machine,.tell,.card,.ticket-context'), rightClear: !rightHit?.closest('.machine,.tell,.card,.ticket-context') },
      shade: parseFloat(after.height), lip: parseFloat(before.bottom), blankHeight: blank.getBoundingClientRect().height,
      cardAnimation: getComputedStyle(card).animationName,
      code: document.querySelector('.thead-code').textContent,
      expected: passCode(String(state.card.id)),
      cardCode: [...document.querySelectorAll('#result .ticket-code, #result .ticket-valid')].map(node => node.textContent).join(' | '),
      chips: [...document.querySelectorAll('.ticket-context .context-key')].map(node => ({ text: node.textContent, rect: node.getBoundingClientRect().toJSON() })),
      formHidden: document.getElementById('lane-form').hidden,
      resultBusy: document.getElementById('result').getAttribute('aria-busy'),
      dispenserClip: getComputedStyle(dispenser).clipPath,
      resultClip: getComputedStyle(document.getElementById('result')).clipPath,
      eating: tell.classList.contains('is-eating'), eaten: tell.classList.contains('is-eaten'),
      hintRect: [hintRect.top, hintRect.bottom, hintRect.height],
      hintContains: card.contains(hint),
      overflow: getComputedStyle(dispenser).overflow,
      scrollHeightWith: withHint, scrollHeightWithout: withoutHint,
      scrollY: Math.round(scrollY),
      machineLimit: +(innerHeight * 0.88).toFixed(2),
      innerHeight,
    };
  })()`);

  const p1 = await ev(`window.__p1`);
  const samples = p1.samples || [];
  const maxProgressDiff = samples.reduce((max, s) => {
    const paper = s.height > 14 ? Math.max(0, Math.min(1, (s.ty + s.height) / (s.height - 14))) : 0;
    const shade = s.blank ? Math.max(0, Math.min(1, s.shade / (s.blank * 0.4))) : 0;
    return Math.max(max, Math.abs(paper - shade));
  }, 0);
  const blankHeights = [...new Set(samples.map(s => Math.round(s.blank)))];
  const scrollValues = [...new Set(p1.trace.map(v => v))];

  check('1 缝：dispenser.top − ticket.bottom ≡ −2', Math.abs(ticket.seam + 2) <= 0.5, String(ticket.seam));
  check('2 dock.top ≡ dispenser.top', Math.abs(ticket.dockTop - ticket.dispTop) <= 0.5, `${ticket.dockTop}/${ticket.dispTop}`);
  check('3 出票后票高仍 = var(--ticket-h)', Math.abs(ticket.tellHeight - parseFloat(ticket.ticketVar)) <= 0.5, `${ticket.tellHeight}/${ticket.ticketVar}`);
  check('4 scrollY 0 且机脚 ≤0.88 视口', ticket.scrollY === 0 && ticket.machine.bottom <= ticket.machineLimit, JSON.stringify({ scrollY: ticket.scrollY, bottom: ticket.machine.bottom, limit: ticket.machineLimit }));
  check('5 机身 484 且两侧 24px 无遮挡', Math.abs(ticket.machine.width - 484) <= 0.5 && ticket.machine.leftClear && ticket.machine.rightClear, JSON.stringify(ticket.machine));
  check('7 留白高度恒定', samples.length >= 5 && blankHeights.length === 1 && Math.abs(blankHeights[0] - 320) <= 1, JSON.stringify({ samples: samples.length, blankHeights }));
  check('8 暗压与纸位移同步 <5%', samples.length >= 5 && maxProgressDiff < 0.05, JSON.stringify({ samples: samples.length, maxProgressDiff: +maxProgressDiff.toFixed(4) }));
  check('9 终态暗压 128px / 唇线 128px', Math.abs(ticket.shade - 128) <= 1 && Math.abs(ticket.lip - 128) <= 1, JSON.stringify({ shade: ticket.shade, lip: ticket.lip }));
  check('12 票头号 = passCode', ticket.code === ticket.expected && ticket.cardCode.includes(ticket.expected), JSON.stringify({ code: ticket.code, expected: ticket.expected, cardCode: ticket.cardCode }));
  check('13 出票后 clipPath none 且无 is-eating', ticket.dispenserClip === 'none' && ticket.resultClip === 'none' && !ticket.eating, JSON.stringify({ dispenser: ticket.dispenserClip, result: ticket.resultClip, eating: ticket.eating }));
  check('14 出票路径 reveal 0 且 scrollY 恒定', p1.scrollCalls === 0 && scrollValues.length === 1 && scrollValues[0] === 0, JSON.stringify({ calls: p1.scrollCalls, scrollValues }));
  check('16 继续读在视口内且不在卡内', ticket.hintRect[0] >= 0 && ticket.hintRect[1] <= ticket.innerHeight && ticket.hintRect[2] > 0 && !ticket.hintContains && ticket.overflow === 'visible', JSON.stringify(ticket.hintRect));
  check('17 继续读不改变 dispenser.scrollHeight', ticket.scrollHeightWith === ticket.scrollHeightWithout, JSON.stringify({ withHint: ticket.scrollHeightWith, withoutHint: ticket.scrollHeightWithout }));
  check('19 拉出路径不播 cardIn/ticketIn', !['cardIn', 'ticketIn'].includes(ticket.cardAnimation), ticket.cardAnimation);

  const seamSamples = [];
  for (const top of [0, 80, 160]) {
    seamSamples.push(await ev(`(() => {
      document.documentElement.scrollTop = ${top};
      const tell = document.querySelector('.tell').getBoundingClientRect();
      const dispenser = document.querySelector('.dispenser').getBoundingClientRect();
      return { top: Math.round(scrollY), seam: +(dispenser.top - tell.bottom).toFixed(2) };
    })()`));
    await b.pause(80);
  }
  check('1b 三个 scrollY 采样缝恒为 −2', seamSamples.every(s => Math.abs(s.seam + 2) <= 0.5), JSON.stringify(seamSamples));
  await ev(`document.documentElement.scrollTop = 0`, false);

  const hit = await ev(`(() => {
    const buttons = [...document.querySelectorAll('.ticket-context .context-key')];
    return buttons.map(button => {
      const r = button.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, r.top + 4);
      const bottom = document.elementFromPoint(x, r.bottom - 4);
      const right = document.elementFromPoint(r.right + 1, y);
      const center = document.elementFromPoint(x, y);
      return {
        text: button.textContent,
        center: center?.closest('.context-key') === button,
        vertical: top?.closest('.context-key') === button && bottom?.closest('.context-key') === button,
        rightOutside: right?.closest('.context-key') !== button,
      };
    });
  })()`);
  check('18a 条件条上下 6px 命中且右侧不越界', hit.length === 3 && hit.every(h => h.center && h.vertical && h.rightOutside), JSON.stringify(hit));

  await ev(`(() => {
    window.__open = 0;
    window.__release = null;
    const gate = new Promise(resolve => { window.__release = resolve; });
    const native = window.fetch;
    window.__nativeFetch = native;
    window.fetch = async (url, init) => {
      if (String(url).endsWith('/api/interactions')) { window.__open++; await gate; }
      return native(url, init);
    };
    window.__swap = startInteraction(conditions(), { source: 'swap' });
  })()`, false);
  for (let i = 0; i < 60; i++) {
    if (await ev(`state.busy && formState.phase === 'ISSUING'`)) break;
    await b.pause(50);
  }
  for (let i = 0; i < 60; i++) {
    if (await ev(`window.__open >= 1`)) break;
    await b.pause(50);
  }
  const beforeClick = await ev(`window.__open`);
  await ev(`document.querySelector('.ticket-context .context-key')?.click()`, false);
  await b.pause(120);
  const during = await ev(`({ busy: state.busy, phase: formState.phase, formHidden: document.getElementById('lane-form').hidden, open: window.__open, resultHidden: document.getElementById('result').hidden })`);
  check('18b ISSUING 点 chip 不重开不出票', during.busy && during.phase === 'ISSUING' && during.formHidden && during.open === beforeClick && beforeClick === 1 && !during.resultHidden, JSON.stringify(during));
  await ev(`window.__release()`, false);
  for (let i = 0; i < 160; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(100);
  }
  await ev(`window.fetch = window.__nativeFetch`, false);
  await b.pause(300);

  const reset = await ev(`(() => {
    resetForm(false);
    const blank = document.querySelector('.tell-blank');
    return {
      code: document.querySelector('.thead-code').textContent,
      eating: document.querySelector('.tell').classList.contains('is-eating'),
      eaten: document.querySelector('.tell').classList.contains('is-eaten'),
      shade: parseFloat(getComputedStyle(blank, '::after').height),
      formHidden: document.getElementById('lane-form').hidden,
      resultHidden: document.getElementById('result').hidden,
    };
  })()`);
  check('9b 回改后暗压归零', Math.abs(reset.shade) <= 0.5, JSON.stringify(reset));
  check('13b 回改后票号 0417 且无 is-eating', reset.code === 'WN-0417' && !reset.eating && !reset.eaten && !reset.formHidden && reset.resultHidden, JSON.stringify(reset));

  await b.resize(320, 568);
  await b.pause(350);
  await ev(`resetForm(false)`, false); await b.pause(300);
  const mobile = await ev(`(() => {
    const rect = node => document.querySelector(node).getBoundingClientRect().height;
    const fields = [...document.querySelectorAll('.field')].map(node => node.getBoundingClientRect().height);
    const header = rect('.perf') + rect('.thead') + rect('.band');
    const stub = rect('.micro') + rect('.tear') + rect('.sheet-stub');
    const masthead = rect('.masthead');
    const machine = rect('.machine');
    const foot = rect('.foot');
    const slot = rect('.field.is-active .f-body');
    const tell = document.querySelector('.tell').getBoundingClientRect();
    const dispenser = document.querySelector('.dispenser').getBoundingClientRect();
    const sum = masthead + header + fields.reduce((a, b) => a + b, 0) + slot + stub + machine + foot;
    return { masthead, header, fields, slot, stub, machine, foot, sum, tellTop: tell.top, tellBottom: tell.bottom, seam: +(dispenser.top - tell.bottom).toFixed(2), machineFooter: +document.querySelector('.machine').getBoundingClientRect().bottom.toFixed(2), yellow: +document.querySelector('.st-yellow').getBoundingClientRect().top.toFixed(2) };
  })()`);
  check('6 320×568 纵账 496 且缝 442', Math.abs(mobile.sum - 496) <= 1 && Math.abs(mobile.tellBottom - 442) <= 1, JSON.stringify(mobile));
  check('6b 320 机脚在黄线之后 ≤500', mobile.machineFooter <= 500 && mobile.machineFooter >= 478, JSON.stringify({ machineFooter: mobile.machineFooter, yellow: mobile.yellow }));

  await fill();
  await issue();
  const mobileTicket = await ev(`(() => {
    const blank = document.querySelector('.tell-blank');
    return {
      shade: parseFloat(getComputedStyle(blank, '::after').height),
      blank: blank.getBoundingClientRect().height,
      chips: document.querySelector('.ticket-context').getBoundingClientRect().height,
      machine: +document.querySelector('.machine').getBoundingClientRect().bottom.toFixed(2),
      scrollY: Math.round(scrollY),
    };
  })()`);
  check('9c 320 终态暗压 95px', Math.abs(mobileTicket.shade - 95) <= 1 && Math.abs(mobileTicket.blank - 238) <= 1 && Math.abs(mobileTicket.chips - 94) <= 1, JSON.stringify(mobileTicket));
  check('4b 320 scrollY 0 且机脚 ≤0.88 视口', mobileTicket.scrollY === 0 && mobileTicket.machine <= 568 * 0.88, JSON.stringify(mobileTicket));

  await ev(`resetForm(false)`, false); await b.pause(200);
  await b.resize(1440, 900); await b.pause(200);
  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await ev(`location.reload()`, false); await b.pause(1300);
  await fill();
  await ev(`document.getElementById('issue').click()`, false);
  for (let i = 0; i < 100; i++) {
    if (await ev(`!state.busy && formState.phase === 'TICKET'`)) break;
    await b.pause(80);
  }
  await b.pause(250);
  const reduced = await ev(`(() => {
    const card = document.querySelector('#result .card');
    const blank = document.querySelector('.tell-blank');
    return {
      phase: document.querySelector('.stage').dataset.phase,
      formHidden: document.getElementById('lane-form').hidden,
      cardAnimation: getComputedStyle(card).animationName,
      pulling: document.querySelector('.tell').classList.contains('is-pulling'),
      eating: document.querySelector('.tell').classList.contains('is-eating'),
      shade: parseFloat(getComputedStyle(blank, '::after').height),
      code: document.querySelector('.thead-code').textContent,
      chips: document.querySelectorAll('.ticket-context .context-key').length,
      stageAnimations: document.getAnimations().filter(animation => animation.playState === 'running' && animation.effect?.target?.closest?.('.stage')).length,
    };
  })()`);
  await ev(`window.scrollBy(0, 120)`, false);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))`, false);
  await b.pause(350);
  const reducedAfter = await ev(`document.querySelector('.stage').dataset.phase`);
  check('19b reduced-motion 直切、无离站', reduced.phase === 'stopped' && reducedAfter === 'stopped' && reduced.formHidden && !reduced.pulling && !reduced.eating && reduced.stageAnimations === 0, JSON.stringify({ ...reduced, after: reducedAfter }));
  check('19c reduced 不播 cardIn/ticketIn 且终态暗压', !['cardIn', 'ticketIn'].includes(reduced.cardAnimation) && Math.abs(reduced.shade - 128) <= 1, JSON.stringify({ animation: reduced.cardAnimation, shade: reduced.shade }));
} finally {
  writeFileSync(`${OUT}/p1-regression.json`, JSON.stringify(out, null, 2));
  await b.send('Emulation.setEmulatedMedia', { features: [] }).catch(() => {});
  await b.close();
}
const failed = out.checks.filter(c => !c.passed);
console.log(`total ${out.checks.length}, passed ${out.checks.length - failed.length}, failed ${failed.length}`);
if (failed.length) process.exitCode = 1;
