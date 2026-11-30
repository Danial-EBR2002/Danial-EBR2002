import test from "node:test";
import assert from "node:assert/strict";
import { PONG, createPongState } from "../src/pong.js";
import { drawPongCourt, mountPong } from "../src/pong-ui.js";

class Target {
  handlers = new Map();
  addEventListener(type, handler) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(handler);
  }
  removeEventListener(type, handler) { this.handlers.get(type)?.delete(handler); }
  fire(type, data = {}) {
    const event = { target: this, pointerId: 1, pointerType: "touch", detail: 0,
      preventDefault() { this.defaultPrevented = true; }, ...data };
    for (const handler of this.handlers.get(type) ?? []) handler(event);
    return event;
  }
  listenerCount() { return [...this.handlers.values()].reduce((sum, handlers) => sum + handlers.size, 0); }
}

class Node extends Target {
  constructor(tagName, ownerDocument) {
    super();
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.textContent = "";
    this.className = "";
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  focus() { this.ownerDocument.activeElement = this; }
  setPointerCapture(id) { this.capture = id; }
  querySelector(selector) { return this.all().find((node) => node.className.split(" ").includes(selector.slice(1))) ?? null; }
  all() { return this.children.flatMap((child) => [child, ...child.all()]); }
  getBoundingClientRect() { return { top: 20, left: 10, width: 240, height: 140 }; }
}

function fixture(t, canvasAvailable = true) {
  const doc = new Target();
  const win = new Target();
  let now = 0, nextId = 0;
  const frames = new Map();
  const calls = [];
  const context = {
    fillStyle: "", fillRect(x, y, w, h) {
      if (w === PONG.width && h === PONG.height) calls.length = 0;
      calls.push([x, y, w, h, this.fillStyle]);
    },
  };
  win.performance = { now: () => now };
  win.requestAnimationFrame = (callback) => { frames.set(++nextId, callback); return nextId; };
  win.cancelAnimationFrame = (id) => frames.delete(id);
  doc.defaultView = win;
  doc.createElement = (tag) => {
    const node = new Node(tag, doc);
    if (tag === "canvas") node.getContext = () => canvasAvailable ? context : null;
    return node;
  };
  const container = doc.createElement("div");
  const dispose = mountPong(container);
  t.after(dispose);
  function tick(count = 1) {
    for (let i = 0; i < count; i += 1) {
      now += 16;
      const scheduled = [...frames.values()];
      frames.clear();
      for (const callback of scheduled) callback(now);
    }
  }
  return { doc, win, container, frames, calls, tick, dispose,
    get: (name) => container.querySelector(`.pong-${name}`),
    paddle: () => calls.find(([x, , w, h]) => x === PONG.inset && w === PONG.paddleWidth && h === PONG.paddleHeight),
  };
}

test("court drawing is crisp, monochrome and independent of a DOM", () => {
  const calls = [];
  const context = { fillRect(...values) { calls.push([...values, this.fillStyle]); } };
  drawPongCourt(context, createPongState());
  assert.equal(context.imageSmoothingEnabled, false);
  assert.ok(calls.every((call) => call.slice(0, 4).every(Number.isInteger)));
  assert.ok(calls.some(([x, y, w, h]) => x === 0 && y === 0 && w === PONG.width && h === PONG.height));
  assert.equal(calls.filter((call) => call[2] === PONG.paddleWidth && call[3] === PONG.paddleHeight).length, 2);
  assert.equal(calls.filter((call) => call[2] === PONG.ballSize && call[3] === PONG.ballSize).length, 1);
});

test("mount waits for Start, maintains one frame loop and supports pause/resume/restart", (t) => {
  const { get, frames, calls, tick, doc } = fixture(t);
  assert.equal(get("game").dataset.phase, "ready");
  assert.equal(frames.size, 0);
  assert.equal(doc.activeElement, get("primary"));
  get("primary").fire("click");
  assert.equal(get("game").dataset.phase, "playing");
  assert.equal(doc.activeElement, get("canvas"));
  tick(10);
  assert.equal(frames.size, 1);
  const moving = structuredClone(calls);
  get("primary").fire("click");
  assert.equal(get("game").dataset.phase, "paused");
  assert.equal(frames.size, 0);
  tick(10);
  assert.deepEqual(calls, moving);
  get("primary").fire("click");
  tick(5);
  assert.notDeepEqual(calls, moving);
  get("restart").fire("click");
  assert.equal(get("game").dataset.phase, "ready");
  assert.equal(frames.size, 0);
  assert.equal(get("score").textContent, "00");
});

test("keyboard movement stops on keyup and native buttons keep Space/Enter", (t) => {
  const { get, win, tick, paddle } = fixture(t);
  const root = get("game"), canvas = get("canvas");
  get("primary").fire("click");
  const y = paddle()[1];
  assert.equal(root.fire("keydown", { key: "w", target: canvas }).defaultPrevented, true);
  tick(8);
  assert.ok(paddle()[1] < y);
  win.fire("keyup", { key: "w" });
  const stopped = paddle()[1];
  tick(8);
  assert.equal(paddle()[1], stopped);
  const native = root.fire("keydown", { key: " ", target: get("primary") });
  assert.equal(native.defaultPrevented, undefined);
  assert.equal(get("game").dataset.phase, "playing");
  root.fire("keydown", { key: " ", target: canvas });
  assert.equal(get("game").dataset.phase, "paused");
  root.fire("keydown", { key: "p", target: canvas, repeat: true });
  assert.equal(get("game").dataset.phase, "paused");
  assert.equal(root.fire("keydown", { key: "Escape", target: canvas }).defaultPrevented, undefined);
});

test("pointer coordinates follow CSS scaling and cancellation clears touch input", (t) => {
  const { get, tick, paddle } = fixture(t);
  get("primary").fire("click");
  get("canvas").fire("pointerdown", { clientY: 20, pointerId: 4 });
  assert.equal(get("canvas").capture, 4);
  tick(5);
  const y = paddle()[1];
  assert.ok(y < (PONG.height - PONG.paddleHeight) / 2);
  get("canvas").fire("pointercancel", { pointerId: 4 });
  tick(5);
  assert.equal(paddle()[1], y);
  get("canvas").fire("pointerdown", { clientY: 160, pointerId: 5 });
  tick(5);
  assert.ok(paddle()[1] > y);
});

test("on-screen paddles support held touch and keyboard-activated taps", (t) => {
  const { get, tick, paddle } = fixture(t);
  get("primary").fire("click");
  const initial = paddle()[1];
  get("down").fire("pointerdown", { pointerId: 2 });
  tick(5);
  const moved = paddle()[1];
  assert.ok(moved > initial);
  get("down").fire("lostpointercapture", { pointerId: 2 });
  tick(5);
  assert.equal(paddle()[1], moved);
  get("up").fire("click", { detail: 0 });
  tick(5);
  assert.ok(paddle()[1] < moved);
});

test("blur and a hidden tab pause, clear held keys and require explicit resume", (t) => {
  const { get, win, doc, tick, frames, paddle } = fixture(t);
  get("primary").fire("click");
  get("game").fire("keydown", { key: "ArrowDown", target: get("canvas") });
  tick(4);
  win.fire("blur");
  assert.equal(get("game").dataset.phase, "paused");
  assert.equal(frames.size, 0);
  get("primary").fire("click");
  const y = paddle()[1];
  tick(3);
  assert.equal(paddle()[1], y, "held keys cannot stick after a blur");
  doc.hidden = true;
  doc.fire("visibilitychange");
  assert.equal(get("game").dataset.phase, "paused");
  doc.hidden = false;
  doc.fire("visibilitychange");
  assert.equal(get("game").dataset.phase, "paused");
});

test("an actual lost rally updates the score and waits instead of auto-serving", (t) => {
  const { get, tick } = fixture(t);
  get("primary").fire("click");
  get("game").fire("keydown", { key: "ArrowUp", target: get("canvas") });
  for (let i = 0; i < 300 && get("game").dataset.phase === "playing"; i += 1) tick();
  assert.equal(get("game").dataset.phase, "ready");
  assert.match(get("status").textContent, /CPU scored/);
  assert.equal(get("primary").textContent, "Serve");
});

test("disposal cancels the loop and removes all local and global handlers", (t) => {
  const { get, container, win, doc, frames, dispose, tick, calls } = fixture(t);
  get("primary").fire("click");
  tick(3);
  const previous = structuredClone(calls);
  dispose();
  dispose();
  assert.equal(frames.size, 0);
  assert.equal(win.listenerCount(), 0);
  assert.equal(doc.listenerCount(), 0);
  assert.ok(container.all().every((node) => node.listenerCount() === 0));
  get("primary").fire("click");
  tick(8);
  assert.deepEqual(calls, previous);
});

test("a browser without canvas receives an honest unavailable message", (t) => {
  const { get, frames } = fixture(t, false);
  assert.match(get("status").textContent, /Canvas is unavailable/);
  assert.equal(get("primary").disabled, true);
  assert.equal(frames.size, 0);
});
