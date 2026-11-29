// Takes Tumbleforge's screenshots with headless Chromium over CDP, using
// only Node's standard library. It serves game/ locally, opens each staged
// shot from shots.json, waits for the game to say the frame is ready, and
// captures a JPEG. It also records every console error and uncaught
// exception, and fails loudly when any shot errors.
//
// Usage:
//   node shoot.mjs [--shots-only] [--smoke]
//   --shots-only  take the four screenshots and stop (no live play-test)
//   --smoke       play-test the game with real mouse events instead

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const PORT = 8080;
const CDP_PORT = 9224;
const ENTRY = fileURLToPath(new URL('.', import.meta.url));
const SHOTS = JSON.parse(readFileSync(join(ENTRY, 'shots.json'), 'utf8'));
const shotsOnly = process.argv.includes('--shots-only');
const smokeOnly = process.argv.includes('--smoke');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${url}`);
}

const errors = [];
const exceptions = [];

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else resolve(msg.result);
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        exceptions.push(msg.params.exceptionDetails?.text ?? JSON.stringify(msg.params.exceptionDetails));
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
      }
    };
  }

  ready() {
    return new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (res.exceptionDetails) throw new Error(`evaluate failed: ${res.exceptionDetails.text}`);
    return res.result?.value;
  }

  async waitFor(expression, timeoutMs = 30000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await this.evaluate(expression)) return true;
      await sleep(200);
    }
    throw new Error(`timed out waiting for ${expression}`);
  }

  async screenshot() {
    const res = await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    return Buffer.from(res.data, 'base64');
  }

  close() {
    this.ws.close();
  }
}

async function newTab(url) {
  const res = await fetch(`http://localhost:${CDP_PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  if (!res.ok) throw new Error(`new tab failed: ${res.status}`);
  return res.json();
}

async function takeShots(cdp) {
  mkdirSync(join(ENTRY, 'screenshots'), { recursive: true });
  for (const shot of SHOTS) {
    const url = `http://localhost:${PORT}/${shot.query}`;
    await cdp.send('Page.navigate', { url });
    await cdp.waitFor('window.__shotReady === true', 30000);
    const bytes = await cdp.screenshot();
    const path = join(ENTRY, 'screenshots', shot.name);
    writeFileSync(path, bytes);
    const kb = (bytes.length / 1024).toFixed(1);
    console.log(`shot ${shot.name}: ${bytes.length} bytes (${kb} KiB)${bytes.length > 262144 ? '  OVER 256 KiB!' : ''}`);
    const state = await cdp.evaluate(`({
      parts: window.__game.parts.length,
      particles: window.__game.world.particles.filter(p => !p.dead).length,
      steps: window.__game.world.steps,
      score: window.__game.score,
    })`);
    console.log(`  state: ${JSON.stringify(state)}`);
  }
}

async function smokeTest(cdp) {
  await cdp.send('Page.navigate', { url: `http://localhost:${PORT}/` });
  await cdp.waitFor('window.__game !== undefined', 15000);
  await sleep(1500);
  const before = await cdp.evaluate('window.__game.world.particles.filter(p => !p.dead).length');
  console.log(`smoke: ${before} live particles after load`);
  // Spawn parts through the real input path: real mouse events on the canvas.
  const clicks = [
    { tool: 'box', x: 300, y: 300 },
    { tool: 'ball', x: 400, y: 200 },
    { tool: 'wheel', x: 500, y: 300 },
    { tool: 'balloon', x: 200, y: 200 },
    { tool: 'bomb', x: 700, y: 300 },
  ];
  for (const c of clicks) {
    await cdp.evaluate(`window.__game.setTool('${c.tool}')`);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await sleep(120);
  }
  // Drag a plank across the chasm.
  await cdp.evaluate(`window.__game.setTool('plank')`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 520, y: 600, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 660, y: 600, button: 'left' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 660, y: 600, button: 'left', clickCount: 1 });
  await sleep(2500);
  const after = await cdp.evaluate(`({
    parts: window.__game.parts.length,
    particles: window.__game.world.particles.filter(p => !p.dead).length,
    steps: window.__game.world.steps,
    score: window.__game.score,
  })`);
  console.log(`smoke: after play-test ${JSON.stringify(after)}`);
  if (after.parts < 10) throw new Error(`smoke failed: only ${after.parts} parts after placing 6`);
  if (after.steps < 60) throw new Error(`smoke failed: simulation barely stepped (${after.steps})`);
  console.log('smoke: PASS — tools place parts, the simulation runs, nothing threw');
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: ENTRY, stdio: 'ignore' });
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    '--window-size=1280,768',
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    'about:blank',
  ], { stdio: 'ignore' });
  try {
    await waitFor(`http://localhost:${PORT}/`);
    await waitFor(`http://localhost:${CDP_PORT}/json/version`);
    const tab = await newTab('about:blank');
    const cdp = new Cdp(tab.webSocketDebuggerUrl);
    await cdp.ready();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 768, deviceScaleFactor: 1, mobile: false });
    if (smokeOnly) {
      await smokeTest(cdp);
    } else {
      await takeShots(cdp);
      if (!shotsOnly) await smokeTest(cdp);
    }
    cdp.close();
  } finally {
    chrome.kill();
    server.kill();
  }
  if (errors.length > 0 || exceptions.length > 0) {
    console.error(`console errors (${errors.length}):`);
    for (const e of errors) console.error(`  ${e}`);
    console.error(`uncaught exceptions (${exceptions.length}):`);
    for (const e of exceptions) console.error(`  ${e}`);
    process.exitCode = 1;
  } else {
    console.log('no console errors, no uncaught exceptions');
  }
}

main().catch((err) => {
  console.error(`shoot failed: ${err.message}`);
  process.exitCode = 1;
});
