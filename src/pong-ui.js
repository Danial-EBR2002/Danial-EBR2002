import { PONG, createPongState, servePong, stepPong, togglePongPause } from "./pong.js";

export function drawPongCourt(context, state) {
  context.imageSmoothingEnabled = false;
  context.fillStyle = "#080b0a";
  context.fillRect(0, 0, PONG.width, PONG.height);
  context.fillStyle = "#526054";
  for (let y = 8; y < PONG.height; y += 16) context.fillRect(PONG.width / 2 - 1, y, 2, 8);
  context.fillStyle = "#eaf4e8";
  context.fillRect(0, 0, PONG.width, 2);
  context.fillRect(0, PONG.height - 2, PONG.width, 2);
  context.fillRect(PONG.inset, Math.round(state.paddles.player), PONG.paddleWidth, PONG.paddleHeight);
  context.fillRect(PONG.width - PONG.inset - PONG.paddleWidth, Math.round(state.paddles.cpu), PONG.paddleWidth, PONG.paddleHeight);
  context.fillRect(Math.round(state.ball.x - PONG.ballSize / 2), Math.round(state.ball.y - PONG.ballSize / 2), PONG.ballSize, PONG.ballSize);
}

// Owns only this mounted game. Disposing removes every listener and frame;
// reopening the portfolio dialog therefore cannot leave an invisible match.
export function mountPong(container) {
  const doc = container.ownerDocument ?? document;
  const make = (tag, className, text) => {
    const node = doc.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const root = make("section", "pong-game");
  root.setAttribute("aria-label", "Classic Pong arcade");
  const scoreboard = make("div", "pong-scoreboard");
  const player = make("div", "pong-score-side");
  const cpu = make("div", "pong-score-side");
  const playerScore = make("strong", "pong-score", "00");
  const cpuScore = make("strong", "pong-score", "00");
  player.append(make("span", "pong-score-label", "YOU"), playerScore);
  cpu.append(make("span", "pong-score-label", "CPU"), cpuScore);
  scoreboard.append(player, make("span", "pong-match-rule", "FIRST TO 7"), cpu);
  const screen = make("canvas", "pong-canvas");
  screen.width = PONG.width;
  screen.height = PONG.height;
  screen.tabIndex = 0;
  screen.setAttribute("aria-label", "Pong court. You control the left paddle. Use W/S, up/down arrows, mouse or touch.");
  const status = make("p", "pong-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const controls = make("div", "pong-controls");
  const button = (text, label, className = "") => {
    const node = make("button", `pixel-button pong-button ${className}`.trim(), text);
    node.type = "button";
    node.setAttribute("aria-label", label);
    return node;
  };
  const up = button("▲", "Move Pong paddle up", "pong-up");
  const down = button("▼", "Move Pong paddle down", "pong-down");
  const primary = button("Start", "Start Pong match", "pong-primary");
  const restart = button("Restart", "Restart Pong match", "pong-restart");
  controls.append(up, down, primary, restart);
  const help = make("p", "pong-help", "↑↓ / W S · mouse / drag · Space: serve or pause · Esc: exit");
  root.append(scoreboard, screen, status, controls, help);
  container.replaceChildren(root);
  const context = screen.getContext?.("2d");
  if (!context) {
    status.textContent = "Canvas is unavailable in this browser. Close the arcade to keep exploring.";
    for (const control of [up, down, primary, restart]) control.disabled = true;
    return () => {};
  }

  const win = doc.defaultView;
  const listeners = [];
  const heldKeys = new Set();
  const pointers = new Map();
  const movementKeys = new Map([["w", -1], ["arrowup", -1], ["s", 1], ["arrowdown", 1]]);
  let state = createPongState();
  let frameId = 0;
  let previousTime = null;
  let pointerId = null;
  let targetY = null;
  let tapDirection = 0;
  let tapUntil = 0;
  let disposed = false;
  let presentation = "";
  function listen(target, type, handler) {
    target.addEventListener(type, handler);
    listeners.push(() => target.removeEventListener(type, handler));
  }
  function clearInput() {
    heldKeys.clear();
    pointers.clear();
    targetY = null;
    pointerId = null;
    tapDirection = 0;
  }
  function stopFrame() {
    if (frameId) win.cancelAnimationFrame(frameId);
    frameId = 0;
    previousTime = null;
  }
  function render() {
    drawPongCourt(context, state);
    const key = `${state.phase}:${state.scores.player}:${state.scores.cpu}:${state.lastPoint}`;
    if (key === presentation) return;
    presentation = key;
    root.dataset.phase = state.phase;
    playerScore.textContent = String(state.scores.player).padStart(2, "0");
    cpuScore.textContent = String(state.scores.cpu).padStart(2, "0");
    let label;
    if (state.phase === "won") {
      label = "Again";
      status.textContent = state.winner === "player" ? "YOU WIN! Play again?" : "CPU WINS. Ready for a rematch?";
    } else if (state.phase === "paused") {
      label = "Resume";
      status.textContent = "PAUSED · Resume when you’re ready.";
    } else if (state.phase === "playing") {
      label = "Pause";
      status.textContent = "Keep the ball in play. You’re the left paddle.";
    } else {
      label = state.lastPoint ? "Serve" : "Start";
      status.textContent = state.lastPoint ? `${state.lastPoint === "player" ? "You" : "CPU"} scored. Press Serve for the next ball.`
        : "You’re the left paddle. First to 7 wins.";
    }
    primary.textContent = label;
    primary.setAttribute("aria-label", `${label === "Again" ? "Play again" : label} Pong${label === "Start" ? " match" : ""}`);
  }
  function input(now) {
    const keyboard = [...heldKeys].reduce((total, key) => total + movementKeys.get(key), 0);
    const touch = [...pointers.values()].reduce((total, direction) => total + direction, 0);
    return { move: Math.max(-1, Math.min(1, keyboard + touch + (now < tapUntil ? tapDirection : 0))), targetY };
  }
  function animate(now) {
    frameId = 0;
    if (disposed || state.phase !== "playing") return;
    state = stepPong(state, input(now), previousTime === null ? 0 : now - previousTime);
    previousTime = now;
    render();
    if (state.phase === "playing") frameId = win.requestAnimationFrame(animate);
    else previousTime = null;
  }
  function playOrPause() {
    stopFrame();
    clearInput();
    state = state.phase === "playing" || state.phase === "paused" ? togglePongPause(state)
      : servePong(state.phase === "won" ? createPongState() : state);
    render();
    if (state.phase === "playing") frameId = win.requestAnimationFrame(animate);
    screen.focus({ preventScroll: true });
  }
  function pauseForFocusLoss() {
    clearInput();
    stopFrame();
    if (state.phase === "playing") state = togglePongPause(state);
    render();
  }
  function trackPointer(event) {
    const bounds = screen.getBoundingClientRect();
    if (bounds.height > 0) targetY = (event.clientY - bounds.top) * PONG.height / bounds.height;
  }
  function releaseCourtPointer(event) {
    if (pointerId !== event.pointerId) return;
    pointerId = null;
    targetY = null;
  }

  listen(primary, "click", playOrPause);
  listen(restart, "click", () => {
    stopFrame();
    clearInput();
    state = createPongState();
    render();
    primary.focus({ preventScroll: true });
  });
  listen(root, "keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (movementKeys.has(key)) {
      event.preventDefault();
      targetY = null;
      heldKeys.add(key);
    } else if (!event.repeat && (key === "p" || ((key === " " || key === "enter") && event.target.tagName !== "BUTTON"))) {
      event.preventDefault();
      playOrPause();
    }
  });
  listen(win, "keyup", (event) => heldKeys.delete(event.key.toLowerCase()));
  listen(win, "blur", pauseForFocusLoss);
  listen(win, "pagehide", pauseForFocusLoss);
  listen(doc, "visibilitychange", () => { if (doc.hidden) pauseForFocusLoss(); });
  listen(screen, "pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    screen.setPointerCapture?.(event.pointerId);
    screen.focus({ preventScroll: true });
    trackPointer(event);
  });
  listen(screen, "pointermove", (event) => {
    if (event.pointerType === "mouse" || event.pointerId === pointerId) trackPointer(event);
  });
  listen(screen, "pointerleave", () => { if (pointerId === null) targetY = null; });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(screen, type, releaseCourtPointer);
  for (const [control, direction] of [[up, -1], [down, 1]]) {
    listen(control, "pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      targetY = null;
      control.setPointerCapture?.(event.pointerId);
      pointers.set(event.pointerId, direction);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      listen(control, type, (event) => pointers.delete(event.pointerId));
    }
    listen(control, "click", (event) => {
      if (event.detail !== 0) return;
      tapDirection = direction;
      tapUntil = win.performance.now() + 150;
    });
    listen(control, "contextmenu", (event) => event.preventDefault());
  }
  render();
  primary.focus({ preventScroll: true });
  return () => {
    if (disposed) return;
    disposed = true;
    stopFrame();
    clearInput();
    for (const remove of listeners) remove();
  };
}
