import test from "node:test";
import assert from "node:assert/strict";
import { PONG, createPongState, servePong, stepPong, togglePongPause } from "../src/pong.js";

const active = () => servePong(createPongState());
const finishPoint = (state, scorer) => stepPong({ ...servePong(state), ball: {
  x: scorer === "player" ? PONG.width + 2 : -2, y: 100,
  vx: scorer === "player" ? 230 : -230, vy: 0,
} }, {}, 16);

test("a new match waits for an explicit serve and starts at zero", () => {
  const state = createPongState();
  assert.equal(state.phase, "ready");
  assert.deepEqual(state.scores, { player: 0, cpu: 0 });
  assert.equal(state.winner, null);
  assert.equal(state.ball.vx, 0);
  assert.equal(stepPong(state, { move: 1 }, 50), state);
  const started = servePong(state);
  assert.equal(started.phase, "playing");
  assert.ok(started.ball.vx < 0, "the opening serve goes toward the visitor");
  assert.ok(Math.abs(Math.hypot(started.ball.vx, started.ball.vy) - PONG.startSpeed) < 0.001);
  assert.equal(servePong(started), started);
  assert.equal(state.phase, "ready", "serving does not mutate the old state");
});

test("keyboard and pointer paddles are speed-limited and stay inside the court", () => {
  for (const input of [{ move: -1 }, { move: 1 }, { targetY: -100 }, { targetY: 1000 }]) {
    let state = active();
    const initial = state.paddles.player;
    state = stepPong(state, input, 50);
    assert.ok(Math.abs(state.paddles.player - initial) <= PONG.playerSpeed * 0.05 + 0.001);
    for (let i = 0; i < 80; i += 1) state = stepPong({ ...state, phase: "playing", ball: { x: 240, y: 140, vx: 0, vy: 0 } }, input, 50);
    assert.equal(state.paddles.player, input.move < 0 || input.targetY < 0 ? 0 : PONG.height - PONG.paddleHeight);
  }
});

test("the computer moves toward an incoming ball but cannot teleport", () => {
  const state = { ...active(), ball: { x: 300, y: 10, vx: 230, vy: 0 } };
  const next = stepPong(state, {}, 50);
  assert.ok(next.paddles.cpu < state.paddles.cpu);
  assert.ok(state.paddles.cpu - next.paddles.cpu <= PONG.cpuSpeed * 0.05 + 0.001);
});

test("top and bottom walls reflect without sending the ball outside the court", () => {
  for (const [y, vy] of [[4, -200], [PONG.height - 4, 200]]) {
    const state = { ...active(), ball: { x: 240, y, vx: 100, vy } };
    const next = stepPong(state, {}, 50);
    assert.equal(Math.sign(next.ball.vy), -Math.sign(vy));
    assert.ok(next.ball.y >= PONG.ballSize / 2 && next.ball.y <= PONG.height - PONG.ballSize / 2);
  }
});

test("a paddle hit returns the ball, and edge hits change the angle", () => {
  for (const side of ["player", "cpu"]) {
    const state = active();
    const right = side === "cpu";
    const face = right ? PONG.width - PONG.inset - PONG.paddleWidth - PONG.ballSize / 2
      : PONG.inset + PONG.paddleWidth + PONG.ballSize / 2;
    state.ball = { x: face + (right ? -2 : 2), y: state.paddles[side] + 5, vx: right ? 230 : -230, vy: 0 };
    const next = stepPong(state, {}, 16);
    assert.equal(Math.sign(next.ball.vx), right ? -1 : 1);
    assert.ok(next.ball.vy < 0, "upper edge sends the ball upwards");
    assert.equal(next.rally, 1);
    assert.ok(Math.hypot(next.ball.vx, next.ball.vy) > 230);
  }
});

test("a miss awards exactly one point and waits for the next serve", () => {
  for (const scorer of ["player", "cpu"]) {
    const state = finishPoint(active(), scorer);
    assert.equal(state.scores[scorer], 1);
    assert.equal(state.phase, "ready");
    assert.equal(state.lastPoint, scorer);
    assert.equal(state.ball.x, PONG.width / 2);
    assert.equal(state.ball.vx, 0);
    assert.equal(stepPong(state, {}, 50), state, "no repeated goal while waiting");
    assert.equal(servePong(state).phase, "playing");
  }
});

test("a missed player paddle is not mistaken for a rebound", () => {
  let state = active();
  state.ball = { x: 29, y: 220, vx: -PONG.startSpeed, vy: 0 };
  for (let i = 0; i < 10 && state.phase === "playing"; i += 1) state = stepPong(state, {}, 50);
  assert.equal(state.scores.cpu, 1);
  assert.equal(state.rally, 0);
});

test("first to seven wins, the match stops, and a new match resets everything", () => {
  for (const scorer of ["player", "cpu"]) {
    let state = createPongState();
    for (let point = 1; point <= PONG.winningScore; point += 1) {
      state = finishPoint(state, scorer);
      assert.equal(state.scores[scorer], point);
      assert.equal(state.phase, point === PONG.winningScore ? "won" : "ready");
    }
    assert.equal(state.winner, scorer);
    assert.equal(stepPong(state, {}, 50), state);
    assert.equal(servePong(state), state);
    assert.equal(togglePongPause(state), state);
    assert.deepEqual(createPongState().scores, { player: 0, cpu: 0 });
  }
});

test("pause freezes the full match and resume preserves the rally", () => {
  const state = stepPong(active(), {}, 50);
  const paused = togglePongPause(state);
  assert.equal(paused.phase, "paused");
  assert.equal(stepPong(paused, { move: -1 }, 50), paused);
  assert.deepEqual(togglePongPause(paused), state);
  const ready = createPongState();
  assert.equal(togglePongPause(ready), ready);
});

test("invalid time/input, long background frames and state immutability are safe", () => {
  const state = active();
  const copy = structuredClone(state);
  for (const ms of [NaN, Infinity, -1, 0]) assert.equal(stepPong(state, { move: 1 }, ms), state);
  assert.deepEqual(stepPong(state, { move: NaN, targetY: Infinity }, 50), stepPong(state, {}, 50));
  assert.deepEqual(stepPong(state, {}, 60000), stepPong(state, {}, 50));
  assert.deepEqual(state, copy);
});

test("maximum-speed collisions remain bounded and cannot tunnel through paddles", () => {
  const state = active();
  state.ball = { x: 35, y: 140, vx: -PONG.maxSpeed, vy: 0 };
  const next = stepPong(state, {}, 50);
  assert.ok(next.ball.vx > 0);
  assert.equal(next.scores.cpu, 0);
  assert.ok(Math.hypot(next.ball.vx, next.ball.vy) <= PONG.maxSpeed + 0.001);
});
