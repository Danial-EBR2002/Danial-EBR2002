import { WORLD, ROOMS, PLAYER_SIZE, findNearbyAction, createPlayerState, actionAt, toggleSeat, advanceSeatAnimation } from "./world.js";
import { renderWorld } from "./renderer.js";
import { getEnvironment } from "./environment.js";
import { drawVisitorSprite } from "./sprite.js";
import { createDanial, advanceDanial, danialAction, danialBox, startDanialConversation, endDanialConversation } from "./danial.js";
import { createDoorStates, advanceDoors, stepThroughDoors } from "./doors.js";
import { createInputController } from "./input.js";
import { createPortfolioUI } from "./ui.js";
import { PANELS } from "./portfolio-data.js";

// Desktop sees the whole studio; small screens get an unshrunk, player-follow
// camera. The rendering and pointer hit tests use this same coordinate space.
export function getWorldView(width, height, player) {
  const safeWidth = Math.max(1, Number.isFinite(width) ? width : WORLD.width);
  const safeHeight = Math.max(1, Number.isFinite(height) ? height : WORLD.height);
  const scale = safeWidth < 700 || safeWidth / safeHeight < 1.3
    ? Math.max(1.5, Math.min(2.5, safeHeight / 230))
    : Math.min(safeWidth / WORLD.width, safeHeight / WORLD.height);
  const viewWidth = Math.max(1, Math.round(safeWidth / scale));
  const viewHeight = Math.max(1, Math.round(safeHeight / scale));
  const centerX = player.x + PLAYER_SIZE.width / 2;
  const centerY = player.y + PLAYER_SIZE.height / 2;
  const offset = (center, size, worldSize) => size >= worldSize ? Math.round((worldSize - size) / 2) : Math.round(Math.max(0, Math.min(center - size / 2, worldSize - size)));
  return { width: viewWidth, height: viewHeight, x: offset(centerX, viewWidth, WORLD.width), y: offset(centerY, viewHeight, WORLD.height) };
}

export function bootOffice(root = document) {
  const canvas = root.getElementById("game-canvas");
  const context = canvas?.getContext("2d", { alpha: false });
  let player = createPlayerState();
  let clockDate = new Date();
  let environment = getEnvironment(clockDate);
  let clockSecond = Math.floor(clockDate.getTime() / 1000);
  let danial = createDanial(clockDate);
  let doors = createDoorStates();
  let hudKey = "";
  let nearby = null;
  const actorsOverlap = (a, b) => {
    const body = danialBox(b);
    return a.x < body.x + body.width && a.x + PLAYER_SIZE.width > body.x
      && a.y < body.y + body.height && a.y + PLAYER_SIZE.height > body.y;
  };
  function refreshNearby() {
    nearby = findNearbyAction(player, [danialAction(danial)]);
    ui.setNearby(nearby);
  }
  const ui = createPortfolioUI(undefined, (action) => {
    if (action.kind === "npc") {
      const current = findNearbyAction(player, [danialAction(danial)]);
      if (current?.kind !== "npc") return false;
      if (current.sleeping) {
        ui.announce("Danial is sleeping until 07:00. Let him rest and explore the district.");
        return true;
      }
      const turned = startDanialConversation(danial, player);
      if (!ui.openConversation(turned, canvas)) return false;
      danial = turned;
      return true;
    }
    const next = toggleSeat(player, action);
    if (next === player) return false;
    player = next;
    canvas?.focus({ preventScroll: true });
    refreshNearby();
    return true;
  });
  if (!canvas || !context) {
    ui.announce("The studio is unavailable in this browser. Read the portfolio below or use the readable portfolio link.");
    return null;
  }
  const buffer = root.createElement("canvas");
  buffer.width = WORLD.width;
  buffer.height = WORLD.height;
  const worldContext = buffer.getContext("2d", { alpha: false });
  if (!worldContext) return null;
  root.body.classList.add("game-ready");
  const portrait = root.getElementById("player-portrait")?.getContext("2d");
  if (portrait) drawVisitorSprite(portrait, createPlayerState(7, 9), 0, true);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let previousTime = 0;
  let frameId = 0;
  let bounds = canvas.getBoundingClientRect();
  let view = getWorldView(bounds.width, bounds.height, player);
  const input = createInputController(canvas, () => { if (ui.isPlaying()) ui.openNearby(); });

  function resize() {
    bounds = canvas.getBoundingClientRect();
    view = getWorldView(bounds.width, bounds.height, player);
    canvas.width = view.width;
    canvas.height = view.height;
    context.imageSmoothingEnabled = false;
  }
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  observer?.observe(canvas);
  window.addEventListener("resize", resize);
  resize();

  function animate(now) {
    const elapsed = previousTime === 0 ? 0 : Math.min(now - previousTime, 50);
    previousTime = now;
    const second = Math.floor(Date.now() / 1000);
    if (second !== clockSecond) {
      clockDate = new Date(second * 1000);
      clockSecond = second;
      environment = getEnvironment(clockDate);
    }
    if (ui.isPlaying()) {
      player = advanceSeatAnimation(player, elapsed, reducedMotion.matches);
      doors = advanceDoors(doors, [player, danialBox(danial)], elapsed, reducedMotion.matches);
      const next = stepThroughDoors(player, input.getDirection(), elapsed, doors);
      player = actorsOverlap(next, danial) && !player.seat
        ? { ...player, direction: next.direction, moving: false } : next;
      danial = advanceDanial(danial, clockDate, elapsed, {
        player, move: (actor, direction, delta) => stepThroughDoors(actor, direction, delta, doors),
      });
      const room = ROOMS.find((area) => player.x + PLAYER_SIZE.width / 2 >= area.x && player.x + PLAYER_SIZE.width / 2 < area.x + area.width && player.y + PLAYER_SIZE.height / 2 >= area.y && player.y + PLAYER_SIZE.height / 2 < area.y + area.height);
      ui.setLocation(room);
      refreshNearby();
    } else if (player.moving) player = { ...player, moving: false };
    const nextHUDKey = `${clockSecond}:${danial.activity.id}:${danial.arrived}`;
    if (hudKey !== nextHUDKey) {
      ui.setDanial(danial, clockDate);
      hudKey = nextHUDKey;
    }
    renderWorld(worldContext, player, nearby, now, reducedMotion.matches, ui.getVisited(), { danial, doors, environment });
    view = getWorldView(bounds.width, bounds.height, player);
    context.fillStyle = environment.skyDeep;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Quiet city silhouettes frame the district instead of a competing grid.
    // These are screen-space scenery only; pointer coordinates stay world-based.
    for (let x = 0; x < canvas.width; x += 24) {
      const height = 32 + ((x * 7) % 83);
      const top = canvas.height - height;
      context.fillStyle = environment.city;
      context.fillRect(x, top, 20, height);
      context.fillStyle = environment.cityEdge;
      context.fillRect(x, top, 20, 1);
      for (let y = top + 8; y < canvas.height - 4; y += 10) {
        context.fillStyle = (x + y) % 3 ? environment.cityWindow : environment.cityAccent;
        context.fillRect(x + 5, y, 2, 3);
        context.fillRect(x + 12, y, 2, 3);
      }
    }
    context.drawImage(buffer, -view.x, -view.y);
    frameId = window.requestAnimationFrame(animate);
  }
  function worldPoint(event) {
    const rectangle = canvas.getBoundingClientRect();
    return { x: (event.clientX - rectangle.left) * canvas.width / rectangle.width + view.x, y: (event.clientY - rectangle.top) * canvas.height / rectangle.height + view.y };
  }
  function onCanvasClick(event) {
    if (!ui.isPlaying()) return;
    const point = worldPoint(event);
    const station = actionAt(point.x, point.y, [danialAction(danial)]);
    if (!station) return;
    if (nearby?.id === station.id) ui.openNearby();
    else ui.announce(station.sleeping ? "Danial is sleeping until 07:00. Let him rest and explore the district."
      : station.kind === "npc" ? "Walk up to Danial and press E or tap Interact to talk."
      : station.kind === "seat" ? `Walk closer to the ${station.label.toLowerCase()} to sit down.`
        : station.kind === "arcade" ? "Walk up to the bedroom PC and press E / Enter, or tap Interact, to play Pong."
        : `Walk up to the ${station.label} to use it, or find its file in the journal.`);
  }
  function onCanvasMove(event) {
    const point = worldPoint(event);
    canvas.style.cursor = ui.isPlaying() && actionAt(point.x, point.y, [danialAction(danial)]) ? "pointer" : "";
  }
  canvas.addEventListener("click", onCanvasClick);
  canvas.addEventListener("pointermove", onCanvasMove);
  const dialog = root.getElementById("info-dialog");
  function onConversationClose() {
    danial = endDanialConversation(danial);
  }
  // Native close covers Escape, the close button, backdrop and goodbye. If a
  // conversation opens a file, keep looking at the visitor until it closes.
  dialog?.addEventListener("close", onConversationClose);
  frameId = window.requestAnimationFrame(animate);
  const hash = window.location.hash.slice(1);
  if (Object.hasOwn(PANELS, hash)) {
    ui.enterWorld();
    ui.openPanel(hash, canvas);
  }
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    window.cancelAnimationFrame(frameId);
    observer?.disconnect();
    window.removeEventListener("resize", resize);
    canvas.removeEventListener("click", onCanvasClick);
    canvas.removeEventListener("pointermove", onCanvasMove);
    dialog?.removeEventListener("close", onConversationClose);
    input.dispose();
  });
  return ui;
}

if (typeof document !== "undefined") bootOffice();