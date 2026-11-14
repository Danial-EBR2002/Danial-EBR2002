export const WORLD = Object.freeze({ width: 640, height: 400, tileSize: 16 });
export const PLAYER_SIZE = Object.freeze({ width: 14, height: 26 });
export const PLAYER_SPEED = 112;
export const MAX_FRAME_MS = 50;

// How close (in pixels, edge to edge) the player must be to use an object.
export const INTERACT_REACH = 12;

// The office is six rooms on either side of a central corridor. Outer walls
// are drawn by the renderer and enforced by SAFE_BOUNDS; the interior walls
// below are collision rectangles shared with the renderer.
const INNER = Object.freeze({ left: 16, right: 624, top: 16, bottom: 384 });
const TOP_WALL = Object.freeze({ y: 160, height: 12 });
const BOTTOM_WALL = Object.freeze({ y: 212, height: 12 });
const DIVIDER_X = Object.freeze([184, 414]);
const DIVIDER_WIDTH = 8;

export const CORRIDOR = Object.freeze({
  x: INNER.left,
  y: TOP_WALL.y + TOP_WALL.height,
  width: INNER.right - INNER.left,
  height: BOTTOM_WALL.y - (TOP_WALL.y + TOP_WALL.height),
});

export const ROOMS = Object.freeze([
  Object.freeze({ id: "command", title: "COMMAND / CSIO", accent: "purple", x: 16, y: 16, width: 168, height: 144, labelAlign: "left" }),
  Object.freeze({ id: "engineering", title: "ENGINEERING", accent: "cyan", x: 192, y: 16, width: 222, height: 144, labelAlign: "right" }),
  Object.freeze({ id: "infrastructure", title: "INFRASTRUCTURE / VM CENTER", accent: "green", x: 422, y: 16, width: 202, height: 144, labelAlign: "left" }),
  Object.freeze({ id: "research", title: "RESEARCH LAB", accent: "gold", x: 16, y: 224, width: 168, height: 160, labelAlign: "left" }),
  Object.freeze({ id: "projects", title: "PROJECT TERMINAL", accent: "purple", x: 192, y: 224, width: 222, height: 160, labelAlign: "left" }),
  Object.freeze({ id: "communications", title: "COMMUNICATIONS", accent: "cyan", x: 422, y: 224, width: 202, height: 160, labelAlign: "left" }),
]);

// Doorway x-spans, one per room, cut into the two horizontal walls.
const TOP_DOORS = Object.freeze([[78, 122], [281, 325], [530, 574]]);
const BOTTOM_DOORS = Object.freeze([[78, 122], [222, 266], [468, 512]]);
const TOP_ROOM_IDS = Object.freeze(["command", "engineering", "infrastructure"]);
const BOTTOM_ROOM_IDS = Object.freeze(["research", "projects", "communications"]);

export const DOORS = Object.freeze([
  ...TOP_DOORS.map(([from, to], index) => Object.freeze({
    room: TOP_ROOM_IDS[index], x: from, y: TOP_WALL.y, width: to - from, height: TOP_WALL.height,
  })),
  ...BOTTOM_DOORS.map(([from, to], index) => Object.freeze({
    room: BOTTOM_ROOM_IDS[index], x: from, y: BOTTOM_WALL.y, width: to - from, height: BOTTOM_WALL.height,
  })),
]);

function horizontalWall({ y, height }, doors) {
  const segments = [];
  let cursor = INNER.left;
  for (const [from, to] of doors) {
    segments.push(Object.freeze({ x: cursor, y, width: from - cursor, height }));
    cursor = to;
  }
  segments.push(Object.freeze({ x: cursor, y, width: INNER.right - cursor, height }));
  return segments;
}

const BOTTOM_ROOMS_TOP = BOTTOM_WALL.y + BOTTOM_WALL.height;

export const WALLS = Object.freeze([
  ...horizontalWall(TOP_WALL, TOP_DOORS),
  ...horizontalWall(BOTTOM_WALL, BOTTOM_DOORS),
  ...DIVIDER_X.flatMap((x) => [
    Object.freeze({ x, y: INNER.top, width: DIVIDER_WIDTH, height: TOP_WALL.y - INNER.top }),
    Object.freeze({ x, y: BOTTOM_ROOMS_TOP, width: DIVIDER_WIDTH, height: INNER.bottom - BOTTOM_ROOMS_TOP }),
  ]),
]);

export const SOLID_OBJECTS = Object.freeze([
  Object.freeze({ x: 48, y: 84, width: 88, height: 40 }),    // CSIO desk
  Object.freeze({ x: 198, y: 55, width: 104, height: 50 }),  // developer workstation
  Object.freeze({ x: 454, y: 48, width: 72, height: 92 }),   // server racks
  Object.freeze({ x: 556, y: 70, width: 52, height: 42 }),   // VM Center inventory console
  Object.freeze({ x: 42, y: 265, width: 90, height: 42 }),   // corpus linguistics bench
  Object.freeze({ x: 140, y: 228, width: 40, height: 36 }),  // SDN network cabinet
  Object.freeze({ x: 286, y: 246, width: 118, height: 62 }), // project terminal kiosk
  Object.freeze({ x: 526, y: 253, width: 70, height: 44 }),  // communication console
]);

// Each station is an object the player can use. `target` is the visible
// footprint (used for reach, highlight, and click hit-testing); `panel` is the
// portfolio file it opens and `focus` optionally scrolls that file to a topic.
export const INTERACTABLES = Object.freeze([
  Object.freeze({ id: "csio-desk", panel: "command-center", label: "CSIO Desk", accent: "purple",
    target: Object.freeze({ x: 46, y: 56, width: 92, height: 76 }) }),
  Object.freeze({ id: "developer-workstation", panel: "tech-inventory", label: "Developer Workstation", accent: "cyan",
    target: Object.freeze({ x: 196, y: 26, width: 108, height: 102 }) }),
  Object.freeze({ id: "server-racks", panel: "server-room", label: "Server Racks", accent: "green",
    target: Object.freeze({ x: 454, y: 45, width: 72, height: 96 }) }),
  Object.freeze({ id: "vm-center-console", panel: "quest-log", focus: "vm-center", label: "VM Center Inventory", accent: "green",
    target: Object.freeze({ x: 556, y: 70, width: 52, height: 44 }) }),
  Object.freeze({ id: "corpus-bench", panel: "research-lab", focus: "nlp", label: "Corpus Linguistics Bench", accent: "gold",
    target: Object.freeze({ x: 40, y: 244, width: 94, height: 74 }) }),
  Object.freeze({ id: "sdn-cabinet", panel: "research-lab", focus: "sdn", label: "SDN Network Board", accent: "cyan",
    target: Object.freeze({ x: 140, y: 228, width: 40, height: 38 }) }),
  Object.freeze({ id: "project-kiosk", panel: "quest-log", label: "Project Terminal", accent: "purple",
    target: Object.freeze({ x: 286, y: 244, width: 118, height: 72 }) }),
  Object.freeze({ id: "communication-console", panel: "communication-terminal", label: "Communication Terminal", accent: "cyan",
    target: Object.freeze({ x: 526, y: 251, width: 70, height: 48 }) }),
]);

// Portfolio files reachable through the map (several stations can share one).
export const PANEL_IDS = Object.freeze([...new Set(INTERACTABLES.map((station) => station.panel))]);

export const SPAWN = Object.freeze({ x: 313, y: 179 });

const SAFE_BOUNDS = Object.freeze({ left: 26, top: 30, right: 614, bottom: 372 });
const COLLIDERS = Object.freeze([...SOLID_OBJECTS, ...WALLS]);

export function createPlayerState(x = SPAWN.x, y = SPAWN.y) {
  return { x, y, direction: "down", moving: false };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y;
}

function isBlocked(x, y) {
  const playerBox = { x, y, width: PLAYER_SIZE.width, height: PLAYER_SIZE.height };
  if (x < SAFE_BOUNDS.left || y < SAFE_BOUNDS.top ||
      x + PLAYER_SIZE.width > SAFE_BOUNDS.right ||
      y + PLAYER_SIZE.height > SAFE_BOUNDS.bottom) {
    return true;
  }
  return COLLIDERS.some((solid) => overlaps(playerBox, solid));
}

export function stepPlayer(player, direction, elapsedMs) {
  const dxInput = Number.isFinite(direction?.x) ? direction.x : 0;
  const dyInput = Number.isFinite(direction?.y) ? direction.y : 0;
  const magnitude = Math.hypot(dxInput, dyInput);
  const normalizedX = magnitude > 1 ? dxInput / magnitude : dxInput;
  const normalizedY = magnitude > 1 ? dyInput / magnitude : dyInput;
  const delta = Number.isFinite(elapsedMs) ? Math.min(Math.max(elapsedMs, 0), MAX_FRAME_MS) : 0;
  const distance = PLAYER_SPEED * delta / 1000;
  let x = player.x;
  let y = player.y;

  const nextX = x + normalizedX * distance;
  if (!isBlocked(nextX, y)) x = nextX;
  const nextY = y + normalizedY * distance;
  if (!isBlocked(x, nextY)) y = nextY;

  let facing = player.direction;
  if (Math.abs(normalizedX) > Math.abs(normalizedY) && normalizedX !== 0) {
    facing = normalizedX < 0 ? "left" : "right";
  } else if (normalizedY !== 0) {
    facing = normalizedY < 0 ? "up" : "down";
  } else if (normalizedX !== 0) {
    facing = normalizedX < 0 ? "left" : "right";
  }

  return { x, y, direction: facing, moving: x !== player.x || y !== player.y };
}

const FACING_VECTOR = Object.freeze({
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
});

function nearestPointOn(rectangle, x, y) {
  return {
    x: Math.min(Math.max(x, rectangle.x), rectangle.x + rectangle.width),
    y: Math.min(Math.max(y, rectangle.y), rectangle.y + rectangle.height),
  };
}

// Walls block interaction as well as movement, so an object on the far side of
// a partition cannot be used from the corridor.
function wallBetween(fromX, fromY, toX, toY) {
  const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toY - fromY) / 2));
  for (let step = 1; step < steps; step += 1) {
    const x = fromX + (toX - fromX) * (step / steps);
    const y = fromY + (toY - fromY) * (step / steps);
    if (WALLS.some((wall) => x >= wall.x && x <= wall.x + wall.width && y >= wall.y && y <= wall.y + wall.height)) {
      return true;
    }
  }
  return false;
}

// The station whose footprint the player is touching (within `reach` pixels
// edge to edge). An object the player is facing beats an equally close one.
export function findNearbyInteractable(player, reach = INTERACT_REACH) {
  const centerX = player.x + PLAYER_SIZE.width / 2;
  const centerY = player.y + PLAYER_SIZE.height / 2;
  const [facingX, facingY] = FACING_VECTOR[player.direction] ?? [0, 1];
  let best = null;
  let bestScore = Infinity;

  for (const station of INTERACTABLES) {
    const { target } = station;
    const gapX = Math.max(target.x - (player.x + PLAYER_SIZE.width), player.x - (target.x + target.width), 0);
    const gapY = Math.max(target.y - (player.y + PLAYER_SIZE.height), player.y - (target.y + target.height), 0);
    const gap = Math.hypot(gapX, gapY);
    if (gap > reach) continue;

    const touch = nearestPointOn(target, centerX, centerY);
    if (wallBetween(centerX, centerY, touch.x, touch.y)) continue;

    const toCenterX = target.x + target.width / 2 - centerX;
    const toCenterY = target.y + target.height / 2 - centerY;
    const facing = toCenterX * facingX + toCenterY * facingY > 0;
    const score = gap - (facing ? 4 : 0);
    if (score < bestScore) {
      best = station;
      bestScore = score;
    }
  }
  return best;
}

// Hit-test for pointer clicks, in world (canvas) coordinates.
export function stationAt(x, y, padding = 2) {
  return INTERACTABLES.find(({ target }) =>
    x >= target.x - padding && x <= target.x + target.width + padding &&
    y >= target.y - padding && y <= target.y + target.height + padding) ?? null;
}
