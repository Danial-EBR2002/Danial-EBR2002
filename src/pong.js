// Pure, deterministic match rules. Positions and speeds use court pixels.
export const PONG = Object.freeze({
  width: 480, height: 280, paddleWidth: 6, paddleHeight: 42, inset: 18,
  ballSize: 6, playerSpeed: 280, cpuSpeed: 155, startSpeed: 230,
  maxSpeed: 410, winningScore: 7, maxFrameMs: 50,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const centeredPaddle = () => (PONG.height - PONG.paddleHeight) / 2;
const centeredBall = () => ({ x: PONG.width / 2, y: PONG.height / 2, vx: 0, vy: 0 });
const approach = (value, target, distance) => value + clamp(target - value, -distance, distance);

export function createPongState() {
  return {
    phase: "ready", scores: { player: 0, cpu: 0 },
    paddles: { player: centeredPaddle(), cpu: centeredPaddle() },
    ball: centeredBall(), serveDirection: -1, lastPoint: null, winner: null, rally: 0,
  };
}

export function servePong(state) {
  if (state.phase !== "ready") return state;
  const points = state.scores.player + state.scores.cpu;
  const angle = [0.3, -0.4, 0.5, -0.25][points % 4];
  return { ...state, phase: "playing", rally: 0, ball: {
    ...centeredBall(), vx: state.serveDirection * PONG.startSpeed * Math.cos(angle),
    vy: PONG.startSpeed * Math.sin(angle),
  } };
}

export function togglePongPause(state) {
  if (state.phase !== "playing" && state.phase !== "paused") return state;
  return { ...state, phase: state.phase === "playing" ? "paused" : "playing" };
}

function awardPoint(state, scorer) {
  const scores = { ...state.scores, [scorer]: state.scores[scorer] + 1 };
  const winner = scores[scorer] >= PONG.winningScore ? scorer : null;
  return { ...state, scores, phase: winner ? "won" : "ready", winner, lastPoint: scorer,
    serveDirection: scorer === "player" ? 1 : -1, ball: centeredBall(),
    paddles: { player: centeredPaddle(), cpu: centeredPaddle() } };
}

function rebound(ball, paddleY, direction) {
  const offset = clamp((ball.y - paddleY - PONG.paddleHeight / 2) / (PONG.paddleHeight / 2), -1, 1);
  // Avoid endless perfectly horizontal rallies through the paddle centres.
  const angle = (Math.abs(offset) < 0.12 ? Math.sign(ball.vy || 1) * 0.12 : offset) * Math.PI / 3;
  const speed = Math.min(PONG.maxSpeed, Math.hypot(ball.vx, ball.vy) + 16);
  ball.vx = direction * speed * Math.cos(angle);
  ball.vy = speed * Math.sin(angle);
}

export function stepPong(state, input = {}, elapsedMs = 0) {
  if (state.phase !== "playing" || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return state;
  const delta = Math.min(elapsedMs, PONG.maxFrameMs);
  const steps = Math.ceil(delta / 8);
  const dt = delta / steps / 1000;
  const move = Number.isFinite(input.move) ? clamp(input.move, -1, 1) : 0;
  const pointerTarget = Number.isFinite(input.targetY)
    ? clamp(input.targetY - PONG.paddleHeight / 2, 0, PONG.height - PONG.paddleHeight) : null;
  const next = { ...state, paddles: { ...state.paddles }, ball: { ...state.ball } };
  const ball = next.ball;
  const radius = PONG.ballSize / 2;
  const leftFace = PONG.inset + PONG.paddleWidth + radius;
  const rightFace = PONG.width - PONG.inset - PONG.paddleWidth - radius;

  // Small substeps keep the ball from tunnelling through a paddle at speed.
  for (let step = 0; step < steps; step += 1) {
    const target = move ? next.paddles.player + move * PONG.playerSpeed * dt : pointerTarget;
    if (target !== null) next.paddles.player = clamp(
      approach(next.paddles.player, target, PONG.playerSpeed * dt), 0, PONG.height - PONG.paddleHeight);
    // The CPU follows the current ball, not a perfect prediction. Its limited
    // speed and small tracking error let a well-placed angled shot beat it.
    const cpuTarget = ball.vx > 0
      ? ball.y - PONG.paddleHeight / 2 + Math.sin(ball.x / 55) * 8 : centeredPaddle();
    next.paddles.cpu = clamp(approach(next.paddles.cpu, cpuTarget, PONG.cpuSpeed * dt), 0, PONG.height - PONG.paddleHeight);

    const previousX = ball.x;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.y < radius) { ball.y = 2 * radius - ball.y; ball.vy = Math.abs(ball.vy); }
    if (ball.y > PONG.height - radius) {
      ball.y = 2 * (PONG.height - radius) - ball.y;
      ball.vy = -Math.abs(ball.vy);
    }
    const touchesPaddle = (y) => ball.y + radius >= y && ball.y - radius <= y + PONG.paddleHeight;
    if (ball.vx < 0 && previousX >= leftFace && ball.x <= leftFace && touchesPaddle(next.paddles.player)) {
      ball.x = 2 * leftFace - ball.x;
      rebound(ball, next.paddles.player, 1);
      next.rally += 1;
    } else if (ball.vx > 0 && previousX <= rightFace && ball.x >= rightFace && touchesPaddle(next.paddles.cpu)) {
      ball.x = 2 * rightFace - ball.x;
      rebound(ball, next.paddles.cpu, -1);
      next.rally += 1;
    }
    if (ball.x < -radius) return awardPoint(next, "cpu");
    if (ball.x > PONG.width + radius) return awardPoint(next, "player");
  }
  return next;
}
