export const WORLD = Object.freeze({ width: 832, height: 400, tileSize: 16 });
export const PLAYER_SIZE = Object.freeze({ width: 14, height: 26 });
export const PLAYER_SPEED = 112;
export const MAX_FRAME_MS = 50;

// How close (in pixels, edge to edge) the player must be to use an object.
export const INTERACT_REACH = 12;

// The studio is seven rooms on either side of a central corridor. Outer walls
// are drawn by the renderer and enforced by SAFE_BOUNDS; the interior walls
// below are collision rectangles shared with the renderer. Every wall is
// WALL_HEIGHT tall so its cap, face and baseboard read as one dimensional
// slab; the renderer paints the face of each rectangle from this data.
export const WALL_HEIGHT = 24;
const INNER = Object.freeze({ left: 16, right: WORLD.width - 16, top: 16, bottom: WORLD.height - 16 });
const TOP_WALL = Object.freeze({ y: 148, height: WALL_HEIGHT });
const BOTTOM_WALL = Object.freeze({ y: 212, height: WALL_HEIGHT });
const DIVIDER_X = Object.freeze([184, 414]);
const DIVIDER_WIDTH = 8;

// The back wall of the top rooms. It is not a collider (SAFE_BOUNDS keeps
// the player south of it) but windows, boards and room signs hang on it.
export const BACK_WALL = Object.freeze({ x: INNER.left, y: 0, width: INNER.right - INNER.left, height: WALL_HEIGHT });

export const CORRIDOR = Object.freeze({
  x: INNER.left,
  y: TOP_WALL.y + TOP_WALL.height,
  width: INNER.right - INNER.left,
  height: BOTTOM_WALL.y - (TOP_WALL.y + TOP_WALL.height),
});

// Room signs are drawn with the 3x5 bitmap font: every glyph advances by
// SIGN_ADVANCE pixels and the wooden plaque adds 4 pixels of padding per side.
export const SIGN_ADVANCE = 4;
export const SIGN_HEIGHT = 9;
function sign(title, x, y) {
  return Object.freeze({ x, y, width: title.length * SIGN_ADVANCE + 7, height: SIGN_HEIGHT });
}

function room(id, title, accent, floor, bounds, signAt) {
  return Object.freeze({ id, title, accent, floor, ...bounds, sign: sign(title, ...signAt) });
}

export const ROOMS = Object.freeze([
  room("command", "COMMAND / CSIO", "purple", "walnut", { x: 16, y: 16, width: 168, height: 132 }, [116, 7]),
  room("engineering", "ENGINEERING", "cyan", "ochre", { x: 192, y: 16, width: 222, height: 132 }, [272, 7]),
  room("infrastructure", "INFRASTRUCTURE / VM CENTER", "green", "tile", { x: 422, y: 16, width: 202, height: 132 }, [430, 7]),
  room("research", "RESEARCH LAB", "gold", "umber", { x: 16, y: 236, width: 168, height: 148 }, [20, 217]),
  room("projects", "PROJECT TERMINAL", "purple", "honey", { x: 192, y: 236, width: 222, height: 148 }, [272, 218]),
  room("communications", "COMMUNICATIONS", "cyan", "cherry", { x: 422, y: 236, width: 394, height: 148 }, [516, 218]),
  room("bedroom", "BEDROOM / GAMING", "purple", "midnight", { x: 632, y: 16, width: 184, height: 132 }, [638, 7]),
]);

// Doorway x-spans, one per room, cut into the two horizontal walls.
const TOP_DOORS = Object.freeze([[78, 122], [281, 325], [530, 574], [686, 730]]);
const BOTTOM_DOORS = Object.freeze([[78, 122], [222, 266], [468, 512]]);
const TOP_ROOM_IDS = Object.freeze(["command", "engineering", "infrastructure", "bedroom"]);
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
  Object.freeze({ x: 624, y: INNER.top, width: DIVIDER_WIDTH, height: TOP_WALL.y - INNER.top }),
]);

function box([x, y, width, height]) {
  return Object.freeze({ x, y, width, height });
}

// Station furniture. Each rectangle is the collision footprint; the renderer
// draws the matching workstation (taller monitors and racks rise above it).
export const SOLID_OBJECTS = Object.freeze([
  Object.freeze({ id: "csio-desk", x: 48, y: 68, width: 88, height: 40 }),
  Object.freeze({ id: "developer-workstation", x: 204, y: 60, width: 112, height: 40 }),
  Object.freeze({ id: "server-racks", x: 436, y: 66, width: 88, height: 16 }),
  Object.freeze({ id: "vm-center-console", x: 556, y: 70, width: 52, height: 42 }),
  Object.freeze({ id: "corpus-bench", x: 42, y: 296, width: 90, height: 42 }),
  Object.freeze({ id: "sdn-cabinet", x: 140, y: 240, width: 40, height: 26 }),
  Object.freeze({ id: "project-kiosk", x: 286, y: 252, width: 118, height: 54 }),
  Object.freeze({ id: "communication-console", x: 526, y: 253, width: 70, height: 44 }),
  Object.freeze({ id: "gaming-desk", x: 646, y: 60, width: 68, height: 40, accent: "purple" }),
  Object.freeze({ id: "bedroom-bed", x: 752, y: 58, width: 48, height: 48, accent: "purple" }),
]);

// Set dressing. `bounds` is the drawn sprite box; `solid` is the collision
// footprint of substantive props (null for anything the player walks over).
// Layers: "floor" art lies under every prop, "wall" art hangs on a wall face,
// and "prop" art is depth-sorted against the player by its base line.
function piece(id, kind, layer, roomId, bounds, solid, variant = "default") {
  return Object.freeze({
    id, kind, layer, room: roomId, variant,
    ...box(bounds), solid: solid ? box(solid) : null,
  });
}

export const SCENERY = Object.freeze([
  // Corridor: a woven runner, framed pictures and amber sconces on the wall.
  piece("hall-runner", "rug", "floor", "corridor", [28, 184, WORLD.width - 56, 16], null, "runner"),
  piece("hall-frame-a", "frame", "wall", "corridor", [132, 153, 22, 14], null, "landscape"),
  piece("hall-sconce-a", "sconce", "wall", "corridor", [170, 152, 8, 14], null),
  piece("hall-frame-b", "frame", "wall", "corridor", [194, 153, 30, 14], null, "diploma"),
  piece("hall-sconce-b", "sconce", "wall", "corridor", [240, 152, 8, 14], null),
  piece("hall-frame-c", "frame", "wall", "corridor", [333, 153, 24, 14], null, "sunset"),
  piece("hall-sconce-c", "sconce", "wall", "corridor", [372, 152, 8, 14], null),
  piece("hall-frame-d", "frame", "wall", "corridor", [394, 153, 32, 14], null, "landscape"),
  piece("hall-clock", "clock", "wall", "corridor", [440, 152, 14, 14], null),
  piece("hall-sconce-d", "sconce", "wall", "corridor", [466, 152, 8, 14], null),
  piece("hall-frame-e", "frame", "wall", "corridor", [488, 153, 30, 14], null, "diploma"),
  piece("hall-frame-f", "frame", "wall", "corridor", [584, 153, 26, 14], null, "sunset"),
  piece("hall-sconce-east", "sconce", "wall", "corridor", [654, 152, 8, 14], null),
  piece("hall-frame-east", "frame", "wall", "corridor", [748, 153, 30, 14], null, "landscape"),

  // Command / CSIO: walnut study with a coral rug, two bookcases and a lamp.
  piece("cmd-rug", "rug", "floor", "command", [36, 96, 112, 46], null, "coral"),
  piece("cmd-light", "light", "floor", "command", [64, 26, 52, 34], null),
  piece("cmd-window", "window", "wall", "command", [56, 5, 56, 17], null, "coral"),
  piece("cmd-frame", "frame", "wall", "command", [24, 6, 20, 12], null, "diploma"),
  piece("cmd-shelf-left", "bookshelf", "prop", "command", [20, 18, 28, 38], [20, 44, 28, 12], "warm"),
  piece("cmd-shelf-right", "bookshelf", "prop", "command", [146, 18, 36, 38], [146, 44, 36, 12], "cool"),
  piece("cmd-lamp", "lamp", "prop", "command", [150, 64, 12, 36], [152, 92, 8, 8], "floor"),
  piece("cmd-armchair", "armchair", "prop", "command", [20, 92, 26, 30], [20, 104, 26, 16], "coral"),
  piece("cmd-plant-big", "plant", "prop", "command", [150, 112, 26, 36], [154, 134, 18, 12], "monstera"),
  piece("cmd-plant-small", "plant", "prop", "command", [20, 122, 20, 26], [22, 138, 16, 8], "fern"),

  // Engineering: ochre floor, whiteboard wall, a reading corner with a lamp.
  piece("eng-rug-desk", "rug", "floor", "engineering", [262, 102, 78, 32], null, "teal"),
  piece("eng-rug-nook", "rug", "floor", "engineering", [322, 82, 90, 50], null, "gold"),
  piece("eng-clock", "clock", "wall", "engineering", [196, 6, 12, 12], null),
  piece("eng-board", "board", "wall", "engineering", [212, 5, 54, 16], null, "diagram"),
  piece("eng-window", "window", "wall", "engineering", [328, 5, 44, 17], null, "teal"),
  piece("eng-light", "light", "floor", "engineering", [334, 26, 32, 34], null),
  piece("eng-chair", "chair", "prop", "engineering", [246, 86, 24, 26], [248, 100, 20, 10], "swivel"),
  piece("eng-shelf", "bookshelf", "prop", "engineering", [376, 18, 36, 38], [376, 44, 36, 12], "cool"),
  piece("eng-armchair", "armchair", "prop", "engineering", [336, 84, 32, 32], [338, 98, 28, 16], "teal"),
  piece("eng-table", "table", "prop", "engineering", [372, 86, 18, 28], [372, 102, 16, 12], "lamp"),
  piece("eng-plant-big", "plant", "prop", "engineering", [388, 104, 24, 40], [392, 132, 16, 12], "snake"),
  piece("eng-plant-small", "plant", "prop", "engineering", [196, 110, 26, 36], [200, 134, 18, 12], "monstera"),
  piece("eng-printer", "printer", "prop", "engineering", [222, 108, 32, 32], [222, 124, 32, 14], "default"),

  // Infrastructure / VM Center: green and cream tile, cables, UPS and cart.
  piece("infra-mat", "rug", "floor", "infrastructure", [430, 84, 100, 24], null, "antistatic"),
  piece("infra-cables", "rug", "floor", "infrastructure", [440, 110, 130, 6], null, "cables"),
  piece("infra-screens", "screens", "wall", "infrastructure", [548, 5, 64, 15], null),
  piece("infra-shelf", "bookshelf", "prop", "infrastructure", [527, 34, 20, 36], [527, 58, 20, 12], "cool"),
  piece("infra-ups", "cabinet", "prop", "infrastructure", [428, 98, 28, 38], [428, 120, 28, 16], "ups"),
  piece("infra-cart", "cart", "prop", "infrastructure", [466, 106, 36, 28], [466, 120, 36, 14], "default"),
  piece("infra-plant", "plant", "prop", "infrastructure", [592, 112, 24, 36], [597, 134, 16, 12], "fern"),

  // Research Lab: umber planks, a low bookcase under the sign, SDN cabinet.
  piece("res-rug", "rug", "floor", "research", [46, 322, 104, 44], null, "sage"),
  piece("res-bookcase", "bookshelf", "prop", "research", [20, 228, 52, 26], [20, 240, 52, 12], "low"),
  piece("res-lamp", "lamp", "prop", "research", [150, 270, 10, 28], [150, 288, 8, 8], "floor"),
  piece("res-stool", "stool", "prop", "research", [136, 300, 18, 18], [138, 308, 14, 8], "wood"),
  piece("res-plant-left", "plant", "prop", "research", [20, 296, 24, 36], [24, 322, 16, 10], "fern"),
  piece("res-plant-right", "plant", "prop", "research", [150, 330, 28, 40], [154, 358, 20, 12], "monstera"),

  // Project Terminal: honey planks, plan chest, pouf and a sunny window.
  piece("proj-rug", "rug", "floor", "projects", [240, 314, 140, 54], null, "weave"),
  piece("proj-window", "window", "wall", "projects", [348, 218, 52, 15], null, "gold"),
  piece("proj-light", "light", "floor", "projects", [356, 238, 36, 30], null),
  piece("proj-shelf", "bookshelf", "prop", "projects", [194, 214, 28, 40], [194, 240, 28, 12], "warm"),
  piece("proj-plant-left", "plant", "prop", "projects", [196, 274, 26, 36], [200, 298, 18, 12], "monstera"),
  piece("proj-chest", "chest", "prop", "projects", [196, 318, 46, 32], [196, 332, 46, 18], "plans"),
  piece("proj-pouf", "stool", "prop", "projects", [262, 336, 28, 22], [264, 344, 24, 12], "pouf"),
  piece("proj-plant-right", "plant", "prop", "projects", [364, 322, 28, 42], [370, 350, 18, 12], "snake"),
  piece("proj-lamp", "lamp", "prop", "projects", [398, 310, 10, 36], [398, 338, 8, 8], "floor"),

  // Contact lounge: cherry planks, sofa and armchair around a coffee table.
  piece("comm-rug", "rug", "floor", "communications", [478, 304, 110, 62], null, "coral"),
  piece("comm-window", "window", "wall", "communications", [584, 218, 36, 15], null, "gold"),
  piece("comm-light", "light", "floor", "communications", [592, 238, 22, 28], null),
  piece("comm-shelf", "bookshelf", "prop", "communications", [426, 214, 40, 40], [426, 240, 40, 12], "cool"),
  piece("comm-plant-top", "plant", "prop", "communications", [428, 276, 24, 34], [432, 298, 16, 10], "fern"),
  piece("comm-plant-bottom", "plant", "prop", "communications", [428, 332, 26, 40], [432, 358, 18, 12], "monstera"),
  piece("comm-armchair", "armchair", "prop", "communications", [474, 322, 30, 34], [476, 330, 26, 22], "sage-east"),
  piece("comm-table", "table", "prop", "communications", [536, 316, 40, 28], [538, 322, 36, 18], "coffee"),
  piece("comm-sofa", "sofa", "prop", "communications", [586, 304, 28, 58], [588, 310, 26, 50], "west"),
  piece("comm-lamp", "lamp", "prop", "communications", [606, 246, 10, 56], [606, 292, 8, 8], "floor"),

  // Quiet east lounge: keep the original contact furniture and paths intact.
  piece("comm-east-rug", "rug", "floor", "communications", [652, 280, 142, 82], null, "teal"),
  piece("comm-east-shelf", "bookshelf", "prop", "communications", [678, 228, 60, 34], [678, 248, 60, 14], "warm"),
  piece("comm-east-plant", "plant", "prop", "communications", [778, 244, 28, 40], [782, 272, 20, 12], "monstera"),
  piece("comm-east-table", "table", "prop", "communications", [698, 308, 40, 28], [700, 314, 36, 18], "coffee"),
  piece("comm-east-lamp", "lamp", "prop", "communications", [784, 314, 12, 36], [786, 342, 8, 8], "floor"),

  // Bedroom: a gaming desk and bed, not extra portfolio-file terminals.
  piece("bed-rug", "rug", "floor", "bedroom", [642, 108, 136, 34], null, "weave"),
  piece("bed-window", "window", "wall", "bedroom", [738, 5, 64, 17], null, "teal"),
  piece("bed-shelf", "bookshelf", "prop", "bedroom", [716, 24, 30, 32], [716, 44, 30, 12], "cool"),
  piece("bed-plant", "plant", "prop", "bedroom", [792, 110, 22, 36], [796, 134, 16, 10], "fern"),
]);

export const SCENERY_SOLIDS = Object.freeze(SCENERY.filter((item) => item.solid).map((item) => item.solid));

// Seats reuse the scenery's collision footprint and drawn bounds. The pose
// aligns the avatar's hips with the cushion; the original safe exit is saved.
export const SEAT_ANIMATION_MS = 240;
export const SEATS = Object.freeze(SCENERY.filter((item) => ["chair", "armchair", "sofa", "stool"].includes(item.kind)).map((item) => {
  const direction = item.kind === "chair" ? "up" : item.variant.endsWith("east") ? "right" : item.kind === "sofa" ? "left" : "down";
  const cushionY = item.kind === "stool" ? item.y + (item.variant === "pouf" ? 8 : 4)
    : item.kind === "chair" ? item.y + 17 : item.y + Math.floor(item.height / 2) + (direction === "down" ? 3 : 0);
  const label = item.kind === "chair" ? "Desk chair" : item.kind === "sofa" ? "Lounge sofa"
    : item.kind === "stool" ? (item.variant === "pouf" ? "Floor cushion" : "Research stool")
      : item.room === "command" ? "Study armchair" : item.room === "engineering" ? "Reading armchair" : "Lounge armchair";
  return Object.freeze({ id: item.id, kind: "seat", label, actionLabel: `Sit on ${label.toLowerCase()}`, accent: "gold",
    target: box([item.x, item.y, item.width, item.height]), footprint: item.solid,
    pose: Object.freeze({ x: item.x + Math.floor(item.width / 2) - PLAYER_SIZE.width / 2, y: cushionY - 21, direction }) });
}));

// Each station is an object the player can use. `target` is the visible
// footprint (used for reach, highlight, and click hit-testing); `panel` is the
// portfolio file it opens and `focus` optionally scrolls that file to a topic.
export const INTERACTABLES = Object.freeze([
  Object.freeze({ id: "csio-desk", panel: "command-center", label: "CSIO Desk", accent: "purple",
    target: box([48, 40, 90, 72]) }),
  Object.freeze({ id: "developer-workstation", panel: "tech-inventory", label: "Developer Workstation", accent: "cyan",
    target: box([202, 30, 116, 80]) }),
  Object.freeze({ id: "server-racks", panel: "server-room", label: "Server Racks", accent: "green",
    target: box([434, 22, 92, 64]) }),
  Object.freeze({ id: "vm-center-console", panel: "quest-log", focus: "vm-center", label: "VM Center Inventory", accent: "green",
    target: box([556, 70, 52, 44]) }),
  Object.freeze({ id: "corpus-bench", panel: "research-lab", focus: "nlp", label: "Corpus Linguistics Bench", accent: "gold",
    target: box([40, 276, 94, 66]) }),
  Object.freeze({ id: "sdn-cabinet", panel: "research-lab", focus: "sdn", label: "SDN Network Board", accent: "cyan",
    target: box([138, 218, 44, 52]) }),
  Object.freeze({ id: "project-kiosk", panel: "quest-log", label: "Project Terminal", accent: "purple",
    target: box([286, 244, 118, 66]) }),
  Object.freeze({ id: "communication-console", panel: "communication-terminal", label: "Communication Terminal", accent: "cyan",
    target: box([526, 238, 70, 62]) }),
]);

// Portfolio files reachable through the map (several stations can share one).
export const PANEL_IDS = Object.freeze([...new Set(INTERACTABLES.map((station) => station.panel))]);

// The arcade shares the real desk geometry, but is not a portfolio discovery.
const gamingDesk = SOLID_OBJECTS.find((solid) => solid.id === "gaming-desk");
export const PONG_ARCADE = Object.freeze({
  id: gamingDesk.id, kind: "arcade", label: "Pong arcade", actionLabel: "Play classic Pong", accent: "purple",
  footprint: gamingDesk, target: box([gamingDesk.x, gamingDesk.y - 28, gamingDesk.width, gamingDesk.height + 28]),
});

export const SPAWN = Object.freeze({ x: 313, y: 179 });

const SAFE_BOUNDS = Object.freeze({ left: 26, top: 30, right: WORLD.width - 26, bottom: WORLD.height - 28 });
const COLLIDERS = Object.freeze([...SOLID_OBJECTS, ...SCENERY_SOLIDS, ...WALLS]);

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

// Public navigation predicate: includes the entire character footprint.
export function canStandAt(x, y) {
  return Number.isFinite(x) && Number.isFinite(y) && !isBlocked(x, y);
}

export function stepPlayer(player, direction, elapsedMs) {
  if (player.seat) return player; // Seat animation owns movement until the safe exit is restored.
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

function seatScore(player, seat, reach = INTERACT_REACH) {
  const t = seat.footprint;
  const gap = Math.hypot(Math.max(t.x - player.x - PLAYER_SIZE.width, player.x - t.x - t.width, 0), Math.max(t.y - player.y - PLAYER_SIZE.height, player.y - t.y - t.height, 0));
  if (gap > reach) return Infinity;
  const cx = player.x + PLAYER_SIZE.width / 2, cy = player.y + PLAYER_SIZE.height / 2;
  const touch = nearestPointOn(t, cx, cy);
  if (wallBetween(cx, cy, touch.x, touch.y)) return Infinity;
  const [fx, fy] = FACING_VECTOR[player.direction] ?? [0, 1];
  const facing = (t.x + t.width / 2 - cx) * fx + (t.y + t.height / 2 - cy) * fy > 0;
  return gap - (facing ? 4 : 0);
}

export function findNearbySeat(player, reach = INTERACT_REACH) {
  let best = null, score = Infinity;
  for (const seat of SEATS) {
    const candidate = seatScore(player, seat, reach);
    if (candidate < score) { best = seat; score = candidate; }
  }
  return best;
}

export function findNearbyAction(player, actors = []) {
  if (player.seat) {
    const seat = SEATS.find((item) => item.id === player.seat.id);
    return seat ? { ...seat, actionLabel: player.seat.phase === "seated" ? "Stand up" : player.seat.phase === "standing" ? "Standing up…" : "Taking a seat…" } : null;
  }
  // A nearby person gets the conversation action rather than the desk behind
  // them. The shared score enforces reach, facing and wall occlusion.
  const person = actors.find((actor) => actor.kind === "npc" && Number.isFinite(seatScore(player, actor)));
  if (person) return person;
  if (Number.isFinite(seatScore(player, PONG_ARCADE))) return PONG_ARCADE;
  const seat = findNearbySeat(player), station = findNearbyInteractable(player);
  if (!seat || !station) return seat ?? station;
  // A tucked-in desk chair remains usable; the rest of the desk is still a file.
  const t = station.target;
  const gap = Math.hypot(Math.max(t.x - player.x - PLAYER_SIZE.width, player.x - t.x - t.width, 0), Math.max(t.y - player.y - PLAYER_SIZE.height, player.y - t.y - t.height, 0));
  return seatScore(player, seat) <= gap ? seat : station;
}

export function actionAt(x, y, actors = []) {
  const within = ({ target: t }) => x >= t.x && x <= t.x + t.width && y >= t.y && y <= t.y + t.height;
  return actors.find(within) ?? SEATS.find(within) ?? (within(PONG_ARCADE) ? PONG_ARCADE : null) ?? stationAt(x, y);
}

export function toggleSeat(player, requestedSeat) {
  if (player.seat) {
    if (player.seat.phase !== "seated") return player;
    return { ...player, moving: false, seat: { ...player.seat, phase: "standing", elapsed: 0, fromX: player.x, fromY: player.y } };
  }
  const seat = SEATS.find((item) => item.id === requestedSeat?.id);
  if (!seat || !Number.isFinite(seatScore(player, seat))) return player;
  return { ...player, direction: seat.pose.direction, moving: false, seat: {
    id: seat.id, phase: "sitting", elapsed: 0, fromX: player.x, fromY: player.y,
    returnX: player.x, returnY: player.y, returnDirection: player.direction, toX: seat.pose.x, toY: seat.pose.y,
  } };
}

export function advanceSeatAnimation(player, elapsedMs, reducedMotion = false) {
  const seat = player.seat;
  if (!seat || seat.phase === "seated") return player;
  const delta = Number.isFinite(elapsedMs) ? Math.min(MAX_FRAME_MS, Math.max(0, elapsedMs)) : 0;
  const elapsed = reducedMotion ? SEAT_ANIMATION_MS : Math.min(SEAT_ANIMATION_MS, seat.elapsed + delta);
  const progress = elapsed / SEAT_ANIMATION_MS, eased = progress * progress * (3 - 2 * progress);
  const standing = seat.phase === "standing";
  const targetX = standing ? seat.returnX : seat.toX, targetY = standing ? seat.returnY : seat.toY;
  if (progress === 1 && standing) {
    const { seat: finished, ...rest } = player;
    return { ...rest, x: seat.returnX, y: seat.returnY, direction: seat.returnDirection, moving: false };
  }
  return { ...player, x: seat.fromX + (targetX - seat.fromX) * eased, y: seat.fromY + (targetY - seat.fromY) * eased,
    moving: false, seat: { ...seat, elapsed, phase: progress === 1 ? "seated" : seat.phase } };
}
