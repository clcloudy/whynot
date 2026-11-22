import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = 'E:/whynot/deliverables/redesign-v6-p0';
const pause = ms => new Promise(r => setTimeout(r, ms));

export async function open({ port = 9350, width = 1440, height = 900 } = {}) {
  mkdirSync(OUT, { recursive: true });
  const edge = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${width},${height}`, `--remote-debugging-port=${port}`,
    `--user-data-dir=${OUT}/edge-${port}`, '--no-first-run', 'about:blank',
  ], { stdio: 'ignore' });
  const waitJson = async path => {
    for (let i = 0; i < 80; i++) {
      try { const r = await fetch(`http://127.0.0.1:${port}${path}`); if (r.ok) return r.json(); } catch {}
      await pause(250);
    }
    throw new Error(`CDP not ready: ${path}`);
  };
  const pages = await waitJson('/json/list');
  const page = pages.find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression, awaitPromise = true) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
    return r.result.value;
  };
  const resize = async (w, h) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await pause(120);
  };
  const screenshot = async file => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(file, Buffer.from(data, 'base64'));
  };
  const goto = async url => {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url });
    await pause(1200);
  };
  const close = async () => { ws.close(); edge.kill(); };
  return { send, evaluate, resize, goto, close, pause, screenshot };
}
