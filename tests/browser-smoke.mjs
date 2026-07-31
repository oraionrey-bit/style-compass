import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const profileDir = await mkdtemp(join(tmpdir(), "style-compass-chrome-"));
const chrome = spawn(chromePath, [
  "--headless=new",
  "--disable-gpu",
  "--remote-debugging-port=0",
  `--user-data-dir=${profileDir}`,
  "about:blank",
], { stdio: "ignore" });

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForPort() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const [port] = (await readFile(join(profileDir, "DevToolsActivePort"), "utf8")).trim().split("\n");
      if (port) return port;
    } catch {}
    await pause(100);
  }
  throw new Error("Chrome DevTools port did not become available");
}

const port = await waitForPort();
const target = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent("http://127.0.0.1:4173/")}`, { method: "PUT" }).then((response) => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

let nextId = 1;
const pending = new Map();
socket.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  message.error ? reject(new Error(message.error.message)) : resolve(message.result);
});

function command(method, params = {}) {
  const id = nextId++;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const result = await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

try {
  await command("Runtime.enable");
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (await evaluate("Boolean(document.querySelector('[data-action=start]'))")) break;
    await pause(100);
  }
  assert.equal(await evaluate("document.title"), "Style Compass");
  assert.equal(await evaluate("Boolean(document.querySelector('[data-action=start]'))"), true);

  await evaluate("document.querySelector('[data-action=start]').click()");
  await pause(100);
  assert.equal(await evaluate("document.querySelectorAll('[data-answer=appeal]').length"), 3);
  assert.equal(await evaluate("document.querySelectorAll('[data-answer=wear]').length"), 3);
  assert.match(await evaluate("getComputedStyle(document.querySelector('.look-image')).backgroundImage"), /style-spectrum\.webp/);
  assert.equal(await evaluate("document.querySelector('[data-action=next]').disabled"), true);

  await evaluate("document.querySelector('[data-answer=appeal][data-value=like]').click()");
  await evaluate("document.querySelector('[data-answer=wear][data-value=change]').click()");
  await pause(100);
  assert.equal(await evaluate("document.querySelectorAll('[data-barrier]').length"), 12);
  assert.equal(await evaluate("document.querySelector('[data-action=next]').disabled"), false);
  await evaluate("document.querySelector('[data-barrier=arms]').click()");
  await evaluate("document.querySelector('[data-action=next]').click()");
  await pause(100);
  assert.match(await evaluate("document.querySelector('.progress-copy').textContent"), /2 of 48/);
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('style-compass-v1')).answers.s01.barriers[0]"), "arms");

  console.log("Browser smoke passed: intro, image crop, dual ratings, barrier selection, persistence, and navigation.");
} finally {
  socket.close();
  chrome.kill("SIGTERM");
  await rm(profileDir, { recursive: true, force: true });
}
