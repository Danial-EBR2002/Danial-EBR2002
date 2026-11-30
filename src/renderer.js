import {
  BACK_WALL, CORRIDOR, DOORS, INTERACTABLES, PANEL_IDS, PLAYER_SIZE, PONG_ARCADE, ROOMS, SCENERY,
  SIGN_ADVANCE, SOLID_OBJECTS, WALLS, WALL_HEIGHT, WORLD,
} from "./world.js";
import { HEADS, PALETTE as SPRITE_COLORS, drawPlayerSprite, drawVisitorSprite } from "./sprite.js";
import { danialBox, isDanialSleeping } from "./danial.js";
import { NIGHT_ENVIRONMENT } from "./environment.js";

// Base night palette; wall-clock daylight is composited over the scene.
// Geometry and collision data remain unchanged;
// neon is painted with integer rectangles, never blur or canvas filters.
export const PALETTE = Object.freeze({
  ink: "#080c18",
  walnutDark: "#101729", walnut: "#1c2940",
  wood: "#293a54", woodLight: "#445979", woodDark: "#142035",
  brass: "#45eaf0", brassDark: "#24606e",
  cream: "#25354e", creamLight: "#d9e9ff", creamShade: "#1d2940", creamDark: "#60799c",
  coral: "#e950a9", coralDark: "#792754",
  sage: "#75e9b5", sageDark: "#26634f",
  gold: "#f5d76e", goldDark: "#8d6c35",
  teal: "#238799", tealDark: "#164451",
  plum: "#a58aff", plumDark: "#43245e", navy: "#516cad",
  leaf: "#3c9f86", leafLight: "#81d6b0", leafDark: "#23504e",
  terracotta: "#3d345a", terracottaDark: "#231c39",
  amber: "#47bccc", amberLight: "#91faff", amberDark: "#20576b",
  white: "#f0f8ff", focus: "#49f2ed", focusDim: "#34868e",
  cyan: "#45f3ff", magenta: "#ff4fc8", violet: "#a58aff",
  shadow: "rgba(4, 7, 19, .45)", shadowSoft: "rgba(4, 7, 19, .20)",
  nameTag: "rgba(8, 12, 24, .90)", dust: "rgba(174, 138, 255, ",
});
const C = PALETTE;

const ACCENT = Object.freeze({
  purple: C.magenta, cyan: C.cyan, green: C.sage, gold: C.gold,
});

// Historic material keys remain compatible with the unchanged world data.
export const FLOOR_STYLES = Object.freeze({
  walnut: Object.freeze({ base: "#111222", tones: ["#29263c", "#242235", "#302b43"], light: "#443c5a" }),
  ochre: Object.freeze({ base: "#0c1826", tones: ["#203345", "#1b2e40", "#253b4d"], light: "#38546b" }),
  umber: Object.freeze({ base: "#101226", tones: ["#252b45", "#20263e", "#2b314e"], light: "#434866" }),
  honey: Object.freeze({ base: "#181127", tones: ["#332440", "#2c2038", "#3b2948"], light: "#533956" }),
  cherry: Object.freeze({ base: "#17131e", tones: ["#352a3b", "#2e2534", "#3e3041"], light: "#564152" }),
  midnight: Object.freeze({ base: "#151224", tones: ["#29233f", "#241e38", "#302849"], light: "#4d4067" }),
  hall: Object.freeze({ base: "#0c1523", tones: ["#19283b", "#172337", "#1f2d42"], light: "#30465c" }),
  tile: Object.freeze({ grout: "#0a1922", cream: "#22353e", creamShade: "#2f4a56", green: "#1b353b", greenDark: "#152c34" }),
});

export const RUG_PALETTES = Object.freeze({
  coral: Object.freeze({ border: "#25142d", base: "#42213f", stripe: "#e950a9", field: "#241d34", accent: "#ec91d8" }),
  teal: Object.freeze({ border: "#102d3c", base: "#1c4350", stripe: "#45d7e9", field: "#172d3c", accent: "#9ff3ee" }),
  gold: Object.freeze({ border: "#342b29", base: "#4a3c38", stripe: "#cfb96a", field: "#2a2833", accent: "#edda98" }),
  sage: Object.freeze({ border: "#123039", base: "#22464c", stripe: "#68c9b8", field: "#192e3a", accent: "#9cebd1" }),
  runner: Object.freeze({ border: "#101a2e", base: "#25364c", stripe: "#2d6377", field: "#142033", accent: "#45f3ff" }),
  weave: Object.freeze({ border: "#291d3d", base: "#3e2e55", stripe: "#a58aff", field: "#231e38", accent: "#ee8bdb" }),
});

const BOOKS = Object.freeze({
  warm: [C.coral, C.plum, C.gold, C.creamLight, C.teal, C.sage],
  cool: [C.teal, C.navy, C.sage, C.plum, C.creamLight, C.coral],
  low: [C.gold, C.sage, C.coral, C.navy, C.creamLight],
});

const CURTAINS = Object.freeze({
  coral: Object.freeze({ main: C.coral, fold: C.coralDark }),
  teal: Object.freeze({ main: C.teal, fold: C.tealDark }),
  gold: Object.freeze({ main: C.gold, fold: C.goldDark }),
});

// Only panes on the exterior back wall can look outdoors. The lower rooms'
// back walls are internal corridor partitions, not another copy of the city.
const EXTERIOR_WINDOWS = SCENERY.filter((item) => item.kind === "window"
  && item.x >= BACK_WALL.x && item.x + item.width <= BACK_WALL.x + BACK_WALL.width
  && item.y >= BACK_WALL.y && item.y + item.height <= BACK_WALL.y + BACK_WALL.height);

function rect(ctx, x, y, width, height, fill) {
  const w = Math.round(width);
  const h = Math.round(height);
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = fill;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function px(ctx, x, y, fill) {
  rect(ctx, x, y, 1, 1, fill);
}

function frame(ctx, x, y, width, height, fill) {
  rect(ctx, x, y, width, 1, fill);
  rect(ctx, x, y + height - 1, width, 1, fill);
  rect(ctx, x, y + 1, 1, height - 2, fill);
  rect(ctx, x + width - 1, y + 1, 1, height - 2, fill);
}

// Deterministic integer noise: art never uses Math.random.
function hash(a, b = 0) {
  let value = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}

function text(ctx, value, x, y, color = C.white, size = 8) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px monospace`;
  ctx.textBaseline = "top";
  ctx.fillText(value, x, y);
}

// Filled ellipse built from one-pixel rows.
function blob(ctx, cx, cy, rx, ry, fill) {
  for (let dy = -ry; dy <= ry; dy += 1) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
    rect(ctx, cx - half, cy + dy, half * 2 + 1, 1, fill);
  }
}

// A diamond whose horizontal radius is `squash` times its vertical one.
function diamond(ctx, cx, cy, radius, fill, squash = 1) {
  for (let dy = -radius; dy <= radius; dy += 1) {
    const half = (radius - Math.abs(dy)) * squash;
    rect(ctx, cx - half, cy + dy, half * 2 + 1, 1, fill);
  }
}

function shadow(ctx, x, baseY, width) {
  rect(ctx, x + 2, baseY, width, 3, C.shadow);
  rect(ctx, x + 4, baseY + 3, width - 4, 1, C.shadowSoft);
}

// ---- 3x5 bitmap font (room signs and plates) -----------------------------

const GLYPHS = Object.freeze({
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "111101101101101", O: "010101101101010", P: "110101110100100",
  Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111", "/": "001001010100100", "-": "000000111000000",
  0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110",
  4: "101101111001001", 5: "111100110001110", 6: "011100111101111",
  7: "111001010010010",
});

function glyphs(ctx, value, x, y, fill) {
  let cursor = x;
  for (const letter of value) {
    const rows = GLYPHS[letter];
    if (rows) {
      for (let row = 0; row < 5; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          if (rows[row * 3 + column] === "1") px(ctx, cursor + column, y + row, fill);
        }
      }
    }
    cursor += SIGN_ADVANCE;
  }
}

// ---- floors ---------------------------------------------------------------

function drawDeck(ctx, x, y, width, height, style) {
  rect(ctx, x, y, width, height, style.base);
  for (let row = 0; row < height; row += 16) {
    for (let column = 0; column < width; column += 32) {
      const w = Math.min(31, width - column);
      const h = Math.min(15, height - row);
      const left = x + column;
      const top = y + row;
      rect(ctx, left, top, w, h, style.tones[hash(column + x, row + y) % style.tones.length]);
      rect(ctx, left + 1, top, w - 2, 1, style.light);
      // Recessed seams and a bevel distinguish metal plates from a flat grid.
      rect(ctx, left, top + h - 1, w, 1, style.base);
      rect(ctx, left + w - 1, top + 1, 1, h - 2, style.base);
      if (w >= 10 && h >= 7) {
        px(ctx, left + 3, top + 3, style.light);
        px(ctx, left + w - 4, top + h - 3, style.base);
        if (hash(column, row) % 4 === 0) rect(ctx, left + 7, top + h - 4, w - 14, 1, style.light);
      }
    }
  }
}

function drawTiles(ctx, x, y, width, height, style) {
  rect(ctx, x, y, width, height, style.grout);
  for (let ty = 0; ty < height; ty += 16) {
    for (let tx = 0; tx < width; tx += 16) {
      const border = tx < 16 || ty < 16 || tx + 16 >= width || ty + 16 >= height;
      const green = border || (tx / 16 + ty / 16) % 2 === 0;
      const tileW = Math.min(15, width - tx);
      const tileH = Math.min(15, height - ty);
      rect(ctx, x + tx, y + ty, tileW, tileH, green ? (border ? style.greenDark : style.green) : style.cream);
      rect(ctx, x + tx, y + ty, tileW, 1, green ? "#365c65" : "#486779");
      if (!green) rect(ctx, x + tx + 7, y + ty + 8, 2, 1, style.creamShade);
      if (green && !border) px(ctx, x + tx + 7, y + ty + 7, "#5d9995");
    }
  }
}

function drawFloors(ctx) {
  for (const room of ROOMS) {
    const style = FLOOR_STYLES[room.floor];
    if (room.floor === "tile") drawTiles(ctx, room.x, room.y, room.width, room.height, style);
    else drawDeck(ctx, room.x, room.y, room.width, room.height, style);
  }
  drawDeck(ctx, CORRIDOR.x, CORRIDOR.y, CORRIDOR.width, CORRIDOR.height, FLOOR_STYLES.hall);
}

// Architectural floor details are derived from rooms, never new obstacles.
function drawRoomAtmosphere(ctx) {
  for (const [index, room] of ROOMS.entries()) {
    const color = ACCENT[room.accent];
    const bottom = room.y + room.height;
    // Layered, hard-edged pools keep the pixels crisp and the walking area legible.
    for (let band = 0; band < 4; band += 1) {
      rect(ctx, room.x + 8 + band * 6, bottom - 12 - band * 6,
        room.width - 16 - band * 12, 6, `${color}0${6 + band}`);
    }
    // Each room has a numbered service hatch, not another floating UI label.
    const left = room.x + room.width - 50;
    const top = bottom - 23;
    rect(ctx, left, top, 34, 13, C.ink);
    frame(ctx, left, top, 34, 13, C.woodLight);
    glyphs(ctx, `0${index + 1}`, left + 4, top + 4, color);
    for (let vent = 0; vent < 4; vent += 1) rect(ctx, left + 18 + vent * 3, top + 4, 1, 5, C.woodLight);
    // Inset perimeter wiring stays on the floor, behind furniture and actors.
    rect(ctx, room.x + 5, room.y + 14, 1, room.height - 30, `${color}35`);
    for (let y = room.y + 28; y < bottom - 30; y += 24) {
      rect(ctx, room.x + 4, y, 3, 6, C.woodDark);
      px(ctx, room.x + 5, y + 1, color);
    }
  }
}

function drawWayfinding(ctx) {
  for (const door of DOORS) {
    const room = ROOMS.find((item) => item.id === door.room);
    const color = ACCENT[room.accent];
    const cx = door.x + Math.floor(door.width / 2);
    const north = door.y < CORRIDOR.y;
    const y = north ? CORRIDOR.y + 3 : CORRIDOR.y + CORRIDOR.height - 7;
    for (let step = 0; step < 3; step += 1) {
      const dy = north ? step : 2 - step;
      rect(ctx, cx - step, y + dy, step * 2 + 1, 1, color);
    }
    rect(ctx, cx - 9, y + (north ? 5 : -2), 18, 1, `${color}65`);
  }
}

function drawRug(ctx, item) {
  const { x, y, width: w, height: h } = item;
  if (item.variant === "antistatic") {
    rect(ctx, x, y, w, h, C.walnutDark);
    rect(ctx, x + 2, y + 2, w - 4, h - 4, C.tealDark);
    for (let step = 0; step < w; step += 8) {
      rect(ctx, x + step, y, 4, 2, C.gold);
      rect(ctx, x + step + 4, y + h - 2, 4, 2, C.gold);
    }
    return;
  }
  if (item.variant === "cables") {
    [C.coral, C.gold, C.sage].forEach((color, row) => rect(ctx, x, y + row * 2, w, 2, color));
    for (let step = 12; step < w; step += 22) rect(ctx, x + step, y - 1, 3, 8, C.walnutDark);
    return;
  }
  const palette = RUG_PALETTES[item.variant] ?? RUG_PALETTES.coral;
  rect(ctx, x, y, w, h, palette.border);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, palette.base);
  frame(ctx, x + 3, y + 3, w - 6, h - 6, palette.stripe);
  rect(ctx, x + 4, y + 4, w - 8, h - 8, palette.field);
  if (item.variant === "runner") {
    rect(ctx, x + 6, y + 7, w - 12, 1, palette.stripe);
    for (let step = 12; step < w - 12; step += 40) {
      rect(ctx, x + step, y + 6, 8, 1, palette.accent);
      rect(ctx, x + step + 2, y + 9, 8, 1, palette.stripe);
    }
  } else if (item.variant === "weave") {
    // A backlit modular display floor in the project gallery.
    for (let row = 9; row < h - 8; row += 12) {
      for (let col = 10; col < w - 10; col += 16) {
        frame(ctx, x + col, y + row, 9, 7, palette.base);
        px(ctx, x + col + 4, y + row + 3, palette.accent);
      }
    }
    rect(ctx, x + 10, y + 5, 24, 1, palette.accent);
  } else if (item.variant === "teal" || item.variant === "sage") {
    // PCB traces in engineering and a connected-node diagram in research.
    const cy = y + Math.floor(h / 2);
    rect(ctx, x + 10, cy, w - 20, 1, palette.base);
    for (let col = 12; col < w - 12; col += 22) {
      const nodeY = cy + (col % 3 ? -5 : 3);
      rect(ctx, x + col + 2, Math.min(cy, nodeY), 1, Math.abs(cy - nodeY) + 1, palette.stripe);
      frame(ctx, x + col, nodeY, 5, 5, palette.accent);
    }
  } else {
    for (let row = 8; row < h - 6; row += 8) rect(ctx, x + 6, y + row, w - 12, 1, palette.base);
    const cx = x + Math.floor(w / 2);
    const cy = y + Math.floor(h / 2);
    const radius = Math.max(3, Math.min(10, Math.floor(h / 4)));
    diamond(ctx, cx, cy, radius, palette.stripe, 2);
    diamond(ctx, cx, cy, radius - 2, palette.field, 2);
    diamond(ctx, cx, cy, 2, palette.accent, 2);
    for (const left of [x + 8, x + w - 13]) rect(ctx, left, y + 7, 5, 2, palette.accent);
  }
}

// Recessed light rails and workstation spill are floor art, not colliders.
function drawNeonRails(ctx, time) {
  for (const room of ROOMS) {
    const color = ACCENT[room.accent];
    const y = room.y + room.height - 5;
    rect(ctx, room.x + 4, y - 2, room.width - 8, 5, `${color}12`);
    rect(ctx, room.x + 5, y, room.width - 10, 1, color);
    for (const x of [room.x + 5, room.x + room.width - 6]) rect(ctx, x, y - 9, 1, 9, color);
    const packet = Math.floor(time / 160) % Math.max(1, room.width - 20);
    rect(ctx, room.x + 8 + packet, y, 5, 1, C.white);
  }
  for (const solid of SOLID_OBJECTS) {
    const station = INTERACTABLES.find((item) => item.id === solid.id);
    const color = ACCENT[station?.accent ?? solid.accent];
    rect(ctx, solid.x + 3, solid.y + solid.height, solid.width - 6, 5, `${color}16`);
    rect(ctx, solid.x + 5, solid.y + solid.height, solid.width - 10, 1, `${color}70`);
  }
}

// Cyan pools under fixtures and window shafts with floating particles.

function drawLampPools(ctx, time) {
  const level = Math.floor(time / 600) % 2;
  for (const item of SCENERY) {
    if (item.kind !== "lamp" && !(item.kind === "table" && item.variant === "lamp")) continue;
    const cx = item.solid.x + Math.floor(item.solid.width / 2);
    const cy = item.solid.y + 1;
    blob(ctx, cx, cy, 18, 8, `rgba(69, 243, 255, ${level ? ".08" : ".10"})`);
    blob(ctx, cx, cy, 11, 5, `rgba(105, 225, 255, ${level ? ".10" : ".12"})`);
  }
}

function drawLight(ctx, item, time, environment) {
  if (!EXTERIOR_WINDOWS.some((window) => window.room === item.room)) return;
  const { x, y, width: w, height: h } = item;
  for (let row = 0; row < h; row += 2) {
    const shift = Math.floor(row * 0.5);
    rect(ctx, x + shift, y + row, w - 8, 2, `${environment.light}26`);
    rect(ctx, x + shift + Math.floor((w - 8) / 2), y + row, 1, 2, "rgba(40, 89, 140, .10)");
  }
  rect(ctx, x + 4, y + Math.floor(h / 2), w - 8, 1, "rgba(40, 89, 140, .10)");
  for (let mote = 0; mote < 3; mote += 1) {
    const dx = (hash(mote, x) + Math.floor(time / 90)) % (w - 8);
    const dy = (hash(mote, y) + Math.floor(time / 260)) % h;
    px(ctx, x + dx + Math.floor(dy * 0.5), y + dy, "rgba(145, 250, 255, .75)");
  }
}

// ---- walls ----------------------------------------------------------------

const CAP = 4;

function drawCap(ctx, wall) {
  const { x, y, width: w, height: h } = wall;
  rect(ctx, x, y, w, h, "#25354a");
  if (w <= h) {
    rect(ctx, x, y, 2, h, C.woodLight);
    rect(ctx, x + w - 2, y, 2, h, C.woodDark);
    rect(ctx, x + Math.floor(w / 2), y, 1, h, C.creamShade);
  } else {
    rect(ctx, x, y, w, 2, C.woodLight);
    rect(ctx, x, y + h - 2, w, 2, C.woodDark);
    for (let step = x + 6; step < x + w - 4; step += 16) rect(ctx, step, y + Math.floor(h / 2), 6, 1, C.creamShade);
  }
}

// Steel wall panels with recessed conduits and a thin emissive base rail.
function drawSlab(ctx, wall) {
  const { x, y, width: w, height: h } = wall;
  rect(ctx, x, y, w, h, C.cream);
  rect(ctx, x, y, w, CAP, C.wood);
  rect(ctx, x, y, w, 1, C.woodLight);
  rect(ctx, x, y + CAP, w, 1, C.walnutDark);
  for (let step = x + 5; step + 20 < x + w; step += 28) {
    rect(ctx, step, y + 7, 20, Math.max(1, h - 12), C.walnut);
    rect(ctx, step, y + 7, 20, 1, C.wood);
    px(ctx, step + 2, y + 9, C.woodLight);
  }
  rect(ctx, x, y + h - 3, w, 3, C.walnutDark);
  rect(ctx, x, y + h - 3, w, 1, C.teal);
  rect(ctx, x + 2, y + h - 2, Math.max(1, w - 4), 1, C.tealDark);
  // Maintenance conduit and grilles make the walls read as architecture.
  if (w >= 48 && h >= 20) {
    rect(ctx, x + 4, y + 5, w - 8, 1, C.brassDark);
    for (let left = x + 10; left + 12 < x + w - 6; left += 56) {
      rect(ctx, left, y + 8, 12, 8, C.woodDark);
      for (let slot = 0; slot < 3; slot += 1) rect(ctx, left + 2, y + 9 + slot * 2, 8, 1, C.woodLight);
    }
  }
}

function drawWalls(ctx) {
  // Outer shell: back wall slab, side caps and the southern cap.
  drawSlab(ctx, { x: 0, y: 0, width: WORLD.width, height: WALL_HEIGHT });
  drawCap(ctx, { x: 0, y: WALL_HEIGHT, width: 16, height: WORLD.height - WALL_HEIGHT - 16 });
  drawCap(ctx, { x: WORLD.width - 16, y: WALL_HEIGHT, width: 16, height: WORLD.height - WALL_HEIGHT - 16 });
  drawCap(ctx, { x: 0, y: WORLD.height - 16, width: WORLD.width, height: 16 });
  for (const wall of WALLS) {
    if (wall.width > wall.height) drawSlab(ctx, wall);
    else drawCap(ctx, wall);
  }
}

// Contact shadows where walls meet the floor. Light falls from the upper left.
function drawWallShadows(ctx) {
  rect(ctx, BACK_WALL.x, BACK_WALL.y + BACK_WALL.height, BACK_WALL.width, 4, C.shadow);
  rect(ctx, BACK_WALL.x, BACK_WALL.y + BACK_WALL.height + 4, BACK_WALL.width, 2, C.shadowSoft);
  rect(ctx, 16, WALL_HEIGHT, 4, WORLD.height - WALL_HEIGHT - 16, C.shadow);
  rect(ctx, 16, WORLD.height - 20, WORLD.width - 32, 4, C.shadowSoft);
  for (const wall of WALLS) {
    if (wall.width > wall.height) {
      rect(ctx, wall.x, wall.y + wall.height, wall.width, 4, C.shadow);
      rect(ctx, wall.x, wall.y + wall.height + 4, wall.width, 2, C.shadowSoft);
    } else {
      rect(ctx, wall.x + wall.width, wall.y, 4, wall.height, C.shadow);
    }
  }
}

function drawDoors(ctx, time, states) {
  const roomAccent = new Map(ROOMS.map((room) => [room.id, ACCENT[room.accent]]));
  for (const door of DOORS) {
    const accent = roomAccent.get(door.room) ?? ACCENT.cyan;
    const { x, y, width: w, height: h } = door;
    // The opening shows the floor of the room beyond: planks (or tile) run
    // through the wall, with a woven mat on the corridor side.
    const style = FLOOR_STYLES[ROOMS.find((room) => room.id === door.room).floor];
    rect(ctx, x, y, w, h, style.base ?? style.grout);
    if (style.tones) {
      for (let row = 0; row < h; row += 6) {
        for (let step = 0; step < w; step += 22) {
          rect(ctx, x + step, y + row, Math.min(21, w - step), Math.min(5, h - row), style.tones[hash(step + x, row + y) % 3]);
        }
      }
    } else {
      for (let row = 0; row < h; row += 8) {
        for (let step = 0; step < w; step += 8) {
          rect(ctx, x + step, y + row, Math.min(7, w - step), Math.min(7, h - row), (step + row) % 16 === 0 ? style.green : style.cream);
        }
      }
    }
    const fromTop = door.y < CORRIDOR.y;
    const matY = fromTop ? y + h - 8 : y + 6;
    rect(ctx, x + 6, matY, w - 12, 6, C.walnut);
    rect(ctx, x + 7, matY + 1, w - 14, 4, accent);
    rect(ctx, x + 9, matY + 2, w - 18, 2, C.cream);
    rect(ctx, x, y + 4, w, 5, "rgba(4, 7, 19, .22)");
    // Sliding leaves retract inside the existing jambs, not into nearby walls.
    const opening = states?.find((state) => state.room === door.room)?.openness ?? 1;
    const panelWidth = Math.round((w - 8) / 2 * (1 - Math.max(0, Math.min(1, opening))));
    if (panelWidth > 0) {
      for (const side of [-1, 1]) {
        const left = side < 0 ? x + 4 : x + w - 4 - panelWidth;
        rect(ctx, left, y + 5, panelWidth, h - 6, C.woodDark);
        frame(ctx, left, y + 5, panelWidth, h - 6, C.woodLight);
        const edge = side < 0 ? left + panelWidth - 1 : left;
        rect(ctx, edge, y + 7, 1, h - 10, accent);
        if (panelWidth >= 6) rect(ctx, left + 2, y + 9, panelWidth - 4, 3, C.cream);
      }
    }
    // Steel jambs, a lintel and a proximity light share the original doorway.
    rect(ctx, x, y, 4, h, C.cream);
    rect(ctx, x, y, 1, h, C.creamLight);
    rect(ctx, x + 3, y, 1, h, C.wood);
    rect(ctx, x + w - 4, y, 4, h, C.creamShade);
    rect(ctx, x + w - 4, y, 1, h, C.wood);
    rect(ctx, x, y, w, 5, C.cream);
    rect(ctx, x, y, w, 1, C.creamLight);
    rect(ctx, x, y + 4, w, 1, C.wood);
    rect(ctx, x + 4, y + 3, w - 8, 1, accent);
    rect(ctx, x + 4, y + 5, w - 8, 2, "rgba(4, 7, 19, .30)");
    const lit = Math.floor(time / 700) % 2 === 0;
    rect(ctx, x + Math.floor(w / 2) - 2, y + 1, 4, 2, lit ? C.amberLight : C.amber);
  }
}

function drawRoomSign(ctx, room) {
  const { x, y, width: w, height: h } = room.sign;
  rect(ctx, x + 3, y - 3, 1, 3, C.brassDark);
  rect(ctx, x + w - 4, y - 3, 1, 3, C.brassDark);
  rect(ctx, x, y, w, h, C.woodDark);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, C.walnut);
  rect(ctx, x + 1, y + 1, w - 2, 1, C.wood);
  glyphs(ctx, room.title, x + 4, y + 2, C.creamLight);
  rect(ctx, x + 2, y + h - 2, w - 4, 1, ACCENT[room.accent]);
}

// ---- wall hangings --------------------------------------------------------

function drawWindow(ctx, item, time, environment) {
  const { x, y, width: w, height: h } = item;
  const shutter = CURTAINS[item.variant] ?? CURTAINS.coral;
  const cw = w >= 50 ? 8 : 6;
  const gx = x + cw + 1;
  const gw = w - cw * 2 - 2;
  const glassH = h - 7;
  rect(ctx, x, y, w, h, C.walnutDark);
  frame(ctx, x, y, w, h, C.brass);
  if (EXTERIOR_WINDOWS.includes(item)) {
    rect(ctx, gx, y + 3, gw, glassH, environment.skyDeep);
    const band = Math.max(1, Math.floor(glassH / 4));
    rect(ctx, gx, y + 3 + band, gw, band, environment.skyMid);
    rect(ctx, gx, y + 3 + band * 2, gw, band, environment.skyLight);
    rect(ctx, gx, y + 3 + band * 3, gw, glassH - band * 3, environment.skyGlow);
    for (let column = 0; column < gw; column += 4) {
      const height = 2 + hash(column, x) % Math.max(1, glassH - 2);
      const width = Math.min(3, gw - column);
      const top = y + 3 + glassH - height;
      rect(ctx, gx + column, top, width, height, environment.city);
      for (let row = 2; row < height - 1; row += 3) {
        px(ctx, gx + column + 1, top + row, column % 8 ? environment.cityWindow : environment.cityAccent);
      }
    }
    for (let drop = 0; drop < 3; drop += 1) {
      const dx = hash(drop, x) % gw;
      const dy = (hash(drop, y) + Math.floor(time / 150)) % Math.max(1, glassH - 1);
      rect(ctx, gx + dx, y + 3 + dy, 1, 2, "rgba(145, 250, 255, .28)");
    }
  } else {
    // Interior glazing: wall panels and a horizontal corridor floor/rail,
    // with a glass reflection instead of sky, towers or rain.
    rect(ctx, gx, y + 3, gw, glassH, C.creamShade);
    const floorY = y + 3 + Math.floor(glassH / 2);
    rect(ctx, gx, floorY, gw, y + 3 + glassH - floorY, FLOOR_STYLES.hall.tones[0]);
    rect(ctx, gx, floorY, gw, 1, C.teal);
    for (let column = 4; column < gw; column += 10) rect(ctx, gx + column, y + 3, 1, floorY - y - 3, C.wood);
    rect(ctx, gx + 2, y + 4, 1, glassH - 2, "rgba(145, 250, 255, .18)");
  }
  rect(ctx, gx + Math.floor(gw / 2), y + 3, 1, glassH, C.woodLight);
  for (const left of [x + 1, x + w - cw - 1]) {
    rect(ctx, left, y + 2, cw, h - 4, shutter.fold);
    rect(ctx, left, y + 2, 1, h - 4, shutter.main);
    for (let row = 4; row < h - 3; row += 3) rect(ctx, left + 2, y + row, cw - 3, 1, C.woodDark);
  }
  rect(ctx, gx - 1, y + h - 3, gw + 2, 1, C.cyan);
}

function drawFrame(ctx, item) {
  const { x, y, width: w, height: h } = item;
  rect(ctx, x, y, w, h, C.walnut);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, C.creamLight);
  const ix = x + 2;
  const iy = y + 2;
  const iw = w - 4;
  const ih = h - 4;
  if (item.variant === "diploma") {
    rect(ctx, ix, iy, iw, ih, "#15283f");
    for (let line = 1; line < ih - 2; line += 3) rect(ctx, ix + 2, iy + line, iw - 4 - (line % 2) * 3, 1, "#587c9a");
    rect(ctx, ix + iw - 5, iy + ih - 4, 3, 3, C.coral);
  } else if (item.variant === "sunset") {
    rect(ctx, ix, iy, iw, ih, C.coral);
    rect(ctx, ix, iy + Math.floor(ih / 3), iw, Math.floor(ih / 3), C.amber);
    rect(ctx, ix, iy + Math.floor(ih * 0.66), iw, ih - Math.floor(ih * 0.66), C.tealDark);
    blob(ctx, ix + Math.floor(iw / 2), iy + Math.floor(ih * 0.6), 2, 1, C.amberLight);
  } else {
    rect(ctx, ix, iy, iw, ih, "#173248");
    rect(ctx, ix, iy + Math.floor(ih * 0.55), iw, ih - Math.floor(ih * 0.55), C.sage);
    blob(ctx, ix + Math.floor(iw * 0.3), iy + Math.floor(ih * 0.6), Math.floor(iw / 3), 2, C.sageDark);
    px(ctx, ix + iw - 4, iy + 2, C.gold);
  }
}

function drawBoard(ctx, item) {
  const { x, y, width: w, height: h } = item;
  rect(ctx, x, y, w, h, "#334969");
  rect(ctx, x + 1, y + 1, w - 2, h - 4, "#10273c");
  rect(ctx, x + 1, y + h - 3, w - 2, 3, "#587c9a");
  for (const [bx, color] of [[6, C.coral], [22, C.teal], [38, C.gold]]) {
    rect(ctx, x + bx, y + 3, 10, 5, color);
    rect(ctx, x + bx + 2, y + 5, 6, 1, C.white);
  }
  rect(ctx, x + 16, y + 5, 6, 1, C.walnut);
  rect(ctx, x + 32, y + 5, 6, 1, C.walnut);
  rect(ctx, x + 10, y + 8, 1, 3, C.walnut);
  rect(ctx, x + 10, y + 10, 30, 1, C.walnut);
  rect(ctx, x + 40, y + 8, 1, 3, C.walnut);
  rect(ctx, x + 4, y + h - 2, 3, 1, C.coral);
  rect(ctx, x + 9, y + h - 2, 3, 1, C.navy);
}

function drawClock(ctx, item) {
  const cx = item.x + Math.floor(item.width / 2);
  const cy = item.y + Math.floor(item.height / 2);
  const r = Math.floor(item.width / 2) - 1;
  blob(ctx, cx, cy, r + 1, r + 1, C.walnut);
  blob(ctx, cx, cy, r, r, C.creamLight);
  rect(ctx, cx, cy - r + 2, 1, r - 1, C.walnutDark);
  rect(ctx, cx, cy, r - 2, 1, C.walnutDark);
  px(ctx, cx, cy, C.coral);
}

function drawSconce(ctx, item, time) {
  const { x, y } = item;
  const level = Math.floor(time / 500) % 2;
  blob(ctx, x + 4, y + 7, 9, 6, `rgba(69, 243, 255, ${level ? ".07" : ".10"})`);
  blob(ctx, x + 4, y + 7, 6, 4, `rgba(105, 225, 255, ${level ? ".09" : ".12"})`);
  rect(ctx, x + 3, y, 2, 3, C.brassDark);
  rect(ctx, x + 1, y + 3, 6, 5, C.amber);
  rect(ctx, x + 2, y + 4, 4, 3, C.amberLight);
  rect(ctx, x, y + 8, 8, 2, C.brass);
  rect(ctx, x + 3, y + 10, 2, 3, C.brassDark);
}

function drawScreens(ctx, item, time) {
  const colors = [C.sage, C.gold, C.coral];
  for (let index = 0; index < 3; index += 1) {
    const x = item.x + index * 23;
    rect(ctx, x, item.y, 18, item.height, "#0b1020");
    rect(ctx, x + 1, item.y + 1, 16, item.height - 2, "#101e33");
    for (let bar = 0; bar < 5; bar += 1) {
      const height = 2 + ((hash(index, bar) + Math.floor(time / 400) * (bar % 2 + 1)) % 7);
      rect(ctx, x + 2 + bar * 3, item.y + item.height - 2 - height, 2, height, colors[(index + bar) % 3]);
    }
  }
}

const WALL_DRAWERS = Object.freeze({
  window: drawWindow, frame: drawFrame, board: drawBoard, clock: drawClock, sconce: drawSconce, screens: drawScreens,
});

// ---- furniture ------------------------------------------------------------

function drawPot(ctx, solid, base) {
  const potTop = base - 10;
  rect(ctx, solid.x, potTop, solid.width, 3, C.terracotta);
  rect(ctx, solid.x, potTop, solid.width, 1, "#736194");
  rect(ctx, solid.x + 1, potTop + 3, solid.width - 2, 7, "#403456");
  rect(ctx, solid.x + solid.width - 4, potTop + 3, 3, 7, C.terracottaDark);
  rect(ctx, solid.x + 2, potTop + 4, 2, 3, "#8d6fa8");
  return potTop;
}

function leaf(ctx, cx, cy, rx, ry) {
  blob(ctx, cx, cy, rx, ry, C.leafDark);
  blob(ctx, cx - 1, cy - 1, Math.max(1, rx - 1), Math.max(1, ry - 1), C.leaf);
  blob(ctx, cx - 2, cy - 2, Math.max(1, rx - 3), Math.max(1, ry - 3), C.leafLight);
  rect(ctx, cx - 1, cy, Math.max(1, rx - 1), 1, C.leafDark);
}

function drawPlant(ctx, item) {
  const { solid } = item;
  const base = solid.y + solid.height;
  shadow(ctx, solid.x, base, solid.width);
  const potTop = drawPot(ctx, solid, base);
  const cx = solid.x + Math.floor(solid.width / 2);
  const top = item.y;
  const crown = potTop - top;
  rect(ctx, cx, top + 6, 2, potTop - top - 4, C.leafDark);
  if (item.variant === "snake") {
    [[-5, 0.7], [-2, 1], [2, 0.85], [5, 0.6], [0, 0.9]].forEach(([dx, scale], index) => {
      const height = Math.round(crown * scale);
      for (let row = 0; row < height; row += 1) {
        const width = row > height * 0.65 ? 2 : 4;
        rect(ctx, cx + dx - Math.floor(width / 2), potTop - 1 - row, width, 1, index % 2 ? C.leaf : C.leafDark);
        px(ctx, cx + dx - Math.floor(width / 2), potTop - 1 - row, C.gold);
      }
    });
  } else if (item.variant === "fern") {
    for (let frond = 0; frond < 9; frond += 1) {
      const angle = Math.PI * (1.08 + frond * 0.105);
      for (let step = 2; step <= crown - 2; step += 1) {
        const reach = step * (0.7 + (frond % 3) * 0.14);
        const fx = cx + Math.round(Math.cos(angle) * reach);
        const fy = potTop - 1 + Math.round(Math.sin(angle) * step);
        rect(ctx, fx, fy, 2, 2, step > crown * 0.7 ? C.leafLight : frond % 2 ? C.leaf : C.leafDark);
      }
    }
  } else {
    const rx = Math.max(4, Math.round(item.width * 0.2));
    const ry = Math.max(3, Math.round(crown * 0.18));
    leaf(ctx, cx - rx - 1, top + Math.round(crown * 0.62), rx, ry);
    leaf(ctx, cx + rx + 1, top + Math.round(crown * 0.56), rx, ry);
    leaf(ctx, cx - rx + 1, top + Math.round(crown * 0.3), rx, ry);
    leaf(ctx, cx + rx - 1, top + Math.round(crown * 0.28), rx, ry);
    leaf(ctx, cx, top + Math.round(crown * 0.12) + 2, rx - 1, ry);
  }
}

function drawBookshelf(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  shadow(ctx, x, solid.y + solid.height, w);
  rect(ctx, x, y, w, h, C.walnut);
  rect(ctx, x + 2, y + 3, w - 4, h - 6, C.walnutDark);
  rect(ctx, x, y, w, 3, "#29374f");
  rect(ctx, x, y, w, 1, C.woodLight);
  rect(ctx, x, y + h - 3, w, 3, C.woodDark);
  rect(ctx, x, y + 3, 1, h - 6, C.wood);
  const books = BOOKS[item.variant] ?? BOOKS.warm;
  const rows = item.variant === "low" ? 2 : 3;
  const rowHeight = Math.floor((h - 6) / rows);
  for (let row = 0; row < rows; row += 1) {
    const shelfY = y + 3 + (row + 1) * rowHeight;
    let cursor = x + 2;
    while (cursor < x + w - 4) {
      const seed = hash(cursor, y + row * 5);
      const bookW = 2 + (seed % 3);
      const bookH = rowHeight - 3 - (seed >> 3) % 3;
      if (cursor + bookW > x + w - 2) break;
      if (seed % 11 === 0) { cursor += 2; continue; }
      rect(ctx, cursor, shelfY - 2 - bookH, bookW, bookH, books[seed % books.length]);
      rect(ctx, cursor, shelfY - 2 - bookH, 1, bookH, "rgba(185, 225, 255, .22)");
      if (seed % 3 === 0) rect(ctx, cursor, shelfY - 2 - bookH + 2, bookW, 1, C.creamLight);
      cursor += bookW;
    }
    rect(ctx, x + 2, shelfY - 2, w - 4, 2, C.wood);
  }
}

function drawLamp(ctx, item, time) {
  const { x, y, width: w, height: h, solid } = item;
  const cx = x + Math.floor(w / 2);
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  const bright = Math.floor(time / 600) % 2;
  rect(ctx, cx - 4, y + 1, 8, h - 5, bright ? "rgba(69, 243, 255, .10)" : "rgba(69, 243, 255, .16)");
  rect(ctx, cx - 2, y, 4, h - 5, C.tealDark);
  rect(ctx, cx - 1, y + 2, 2, h - 9, C.amberLight);
  rect(ctx, cx - 3, y, 6, 2, C.woodLight);
  rect(ctx, cx - 4, y + h - 3, 8, 3, C.woodDark);
  rect(ctx, cx - 4, y + h - 3, 8, 1, C.cyan);
}

const FABRICS = Object.freeze({
  coral: Object.freeze({ main: "#5e3154", light: "#a55287", dark: C.coralDark }),
  teal: Object.freeze({ main: C.teal, light: "#429cac", dark: C.tealDark }),
  sage: Object.freeze({ main: "#2d4e60", light: "#50859a", dark: "#1b3446" }),
});

function drawArmchair(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  const fabric = FABRICS[item.variant.split("-")[0]] ?? FABRICS.coral;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  if (item.variant.endsWith("east")) {
    // Profile view facing east: tall back on the left, arms above and below.
    rect(ctx, x, y + 1, 9, h - 5, fabric.dark);
    rect(ctx, x + 1, y + 2, 7, h - 8, fabric.main);
    rect(ctx, x + 1, y + 2, 2, h - 8, fabric.light);
    rect(ctx, x + 8, y + 9, w - 10, h - 19, fabric.light);
    rect(ctx, x + 8, y + 9, w - 10, 1, C.creamLight);
    rect(ctx, x + 7, y + 2, w - 8, 7, fabric.main);
    rect(ctx, x + 7, y + 2, w - 8, 2, fabric.light);
    rect(ctx, x + 7, y + h - 11, w - 8, 8, fabric.dark);
    rect(ctx, x + 7, y + h - 11, w - 8, 3, fabric.main);
    rect(ctx, x + 2, y + h - 3, 3, 3, C.woodDark);
    rect(ctx, x + w - 6, y + h - 3, 3, 3, C.woodDark);
    rect(ctx, x + 10, y + 12, 6, 6, C.gold);
    rect(ctx, x + 11, y + 13, 4, 4, C.cream);
    return;
  }
  const backH = Math.floor(h * 0.5);
  rect(ctx, x + 1, y, w - 2, backH, fabric.dark);
  rect(ctx, x + 4, y + 2, w - 8, backH - 3, fabric.main);
  rect(ctx, x + 4, y + 2, w - 8, 2, fabric.light);
  for (const dx of [8, 13, 18]) px(ctx, x + dx, y + 8, fabric.dark);
  rect(ctx, x + 5, y + backH - 1, w - 10, h - backH - 4, fabric.light);
  rect(ctx, x + 5, y + h - 7, w - 10, 3, fabric.main);
  rect(ctx, x, y + backH - 6, 6, h - backH + 2, fabric.dark);
  rect(ctx, x + 1, y + backH - 6, 4, h - backH + 1, fabric.main);
  rect(ctx, x + w - 6, y + backH - 6, 6, h - backH + 2, fabric.dark);
  rect(ctx, x + w - 5, y + backH - 6, 4, h - backH + 1, fabric.main);
  rect(ctx, x + 2, y + h - 2, 3, 2, C.woodDark);
  rect(ctx, x + w - 5, y + h - 2, 3, 2, C.woodDark);
  rect(ctx, x + 6, y + backH + 1, 5, 5, C.gold);
  rect(ctx, x + 7, y + backH + 2, 3, 3, C.cream);
}

function drawSofa(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  const fabric = FABRICS.sage;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  // Profile view facing west: back on the right, arms at either end.
  rect(ctx, x + w - 10, y + 2, 10, h - 6, fabric.dark);
  rect(ctx, x + w - 9, y + 3, 8, h - 8, fabric.main);
  rect(ctx, x + w - 3, y + 3, 2, h - 8, fabric.light);
  rect(ctx, x, y + 6, w - 8, h - 14, fabric.light);
  rect(ctx, x, y + Math.floor(h / 2) - 1, w - 8, 1, fabric.main);
  rect(ctx, x + 1, y + 7, w - 10, 1, C.creamLight);
  rect(ctx, x, y, w - 4, 8, fabric.main);
  rect(ctx, x, y, w - 4, 2, fabric.light);
  rect(ctx, x, y + h - 10, w - 4, 8, fabric.dark);
  rect(ctx, x, y + h - 10, w - 4, 3, fabric.main);
  rect(ctx, x + 3, y + h - 3, 3, 3, C.woodDark);
  rect(ctx, x + w - 8, y + h - 3, 3, 3, C.woodDark);
  rect(ctx, x + 4, y + 11, 9, 9, C.coral);
  rect(ctx, x + 5, y + 12, 7, 2, "#ed8acb");
  rect(ctx, x + 4, y + h - 22, 9, 8, C.gold);
  rect(ctx, x + 5, y + h - 21, 7, 2, C.amberLight);
}

function drawMug(ctx, x, y, color) {
  rect(ctx, x, y, 5, 5, color);
  rect(ctx, x + 5, y + 1, 1, 3, color);
  rect(ctx, x + 1, y + 1, 3, 1, C.walnutDark);
}

function drawTable(ctx, item, time) {
  const { x, y, width: w, solid } = item;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  if (item.variant === "lamp") {
    rect(ctx, x + 2, y + 17, w - 4, 4, C.woodLight);
    rect(ctx, x + 2, y + 21, w - 4, 2, C.woodDark);
    rect(ctx, x + 3, y + 23, 2, 5, C.wood);
    rect(ctx, x + w - 5, y + 23, 2, 5, C.wood);
    rect(ctx, x + 4, y + 14, 6, 3, C.teal);
    rect(ctx, x + 3, y + 3, 12, 3, C.amber);
    rect(ctx, x + 4, y + 6, 10, 4, C.amberLight);
    rect(ctx, x + 8, y + 10, 2, 5, C.brass);
    rect(ctx, x + 6, y + 14, 6, 2, C.brassDark);
    return;
  }
  rect(ctx, x, y + 6, w, 12, C.woodLight);
  rect(ctx, x, y + 6, w, 2, "#5a658b");
  rect(ctx, x, y + 16, w, 2, C.wood);
  rect(ctx, x + 1, y + 18, w - 2, 3, C.woodDark);
  rect(ctx, x + 2, y + 21, 3, 5, C.wood);
  rect(ctx, x + w - 5, y + 21, 3, 5, C.wood);
  drawMug(ctx, x + 6, y + 8, C.coral);
  rect(ctx, x + 7, y + (Math.floor(time / 500) % 2 ? 4 : 5), 1, 3, "rgba(185, 225, 255, .6)");
  rect(ctx, x + 16, y + 8, 10, 7, C.creamLight);
  rect(ctx, x + 17, y + 10, 8, 1, C.creamDark);
  rect(ctx, x + 17, y + 12, 6, 1, C.creamDark);
  rect(ctx, x + 28, y + 9, 7, 5, C.sage);
  rect(ctx, x + 29, y + 7, 2, 3, C.leaf);
  rect(ctx, x + 32, y + 6, 2, 4, C.leafLight);
}

function drawCabinet(ctx, item, time) {
  const { x, y, width: w, height: h, solid } = item;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  rect(ctx, x, y, w, h - 2, "#263b50");
  rect(ctx, x + 1, y + 1, w - 2, h - 4, "#31485e");
  rect(ctx, x, y, w, 2, "#4d718b");
  rect(ctx, x + 3, y + 4, w - 6, 8, "#101c30");
  for (let slot = 0; slot < 4; slot += 1) rect(ctx, x + 5, y + 5 + slot * 2, w - 10, 1, "#385671");
  for (let row = 0; row < 3; row += 1) {
    const top = y + 15 + row * 7;
    rect(ctx, x + 3, top, w - 6, 5, "#1c2d43");
    const state = (Math.floor(time / 420) + row) % 3;
    rect(ctx, x + 5, top + 1, 3, 3, state === 0 ? C.gold : C.sage);
    rect(ctx, x + 10, top + 2, w - 18, 1, "#62869d");
  }
  rect(ctx, x + 4, y + h - 8, 12, 4, C.cream);
  glyphs(ctx, "UPS", x + 5, y + h - 8, C.walnutDark);
  rect(ctx, x, y + h - 2, w, 2, "#0c1526");
}

function drawCart(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  rect(ctx, x + 2, y + 12, w - 4, 3, "#8e9a94");
  rect(ctx, x + 2, y + 12, w - 4, 1, "#c9d2cb");
  rect(ctx, x + 3, y + 15, 2, h - 18, "#5e6a64");
  rect(ctx, x + w - 5, y + 15, 2, h - 18, "#5e6a64");
  rect(ctx, x + 3, y + 22, w - 6, 2, "#7d8982");
  rect(ctx, x + 6, y + 17, 9, 5, C.coral);
  rect(ctx, x + 18, y + 18, 8, 4, C.gold);
  rect(ctx, x + 6, y + 4, 14, 8, "#0b1020");
  rect(ctx, x + 7, y + 5, 12, 6, "#101e33");
  rect(ctx, x + 8, y + 6, 6, 1, C.sage);
  rect(ctx, x + 8, y + 8, 9, 1, C.gold);
  rect(ctx, x + 23, y + 7, 2, 5, C.coral);
  rect(ctx, x + 26, y + 9, 5, 3, C.teal);
  rect(ctx, x + 2, y + h - 3, 4, 3, C.walnutDark);
  rect(ctx, x + w - 6, y + h - 3, 4, 3, C.walnutDark);
  rect(ctx, x + w - 2, y + 4, 1, 9, "#5e6a64");
}

function drawPrinter(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  rect(ctx, x, y + 15, w, h - 15, C.woodDark);
  rect(ctx, x + 1, y + 16, w - 2, h - 18, C.wood);
  rect(ctx, x + 4, y + 20, w - 8, 5, C.woodDark);
  rect(ctx, x + 14, y + 22, 4, 1, C.brass);
  rect(ctx, x + 2, y + 2, w - 4, 14, "#45607e");
  rect(ctx, x + 4, y + 4, w - 8, 10, "#2a3b3f");
  rect(ctx, x + 5, y + 5, w - 10, 2, "rgba(185, 225, 255, .22)");
  rect(ctx, x + 8, y + 11, w - 16, 2, C.coral);
  rect(ctx, x + 14, y + 6, 4, 4, C.gold);
  rect(ctx, x + 2, y + 2, w - 4, 2, C.coral);
  rect(ctx, x + w - 8, y + 5, 4, 4, C.sage);
}

function drawChest(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  rect(ctx, x, y + 12, w, h - 14, C.walnut);
  rect(ctx, x - 1, y + 12, w + 2, 4, "#354b6a");
  rect(ctx, x - 1, y + 12, w + 2, 1, C.woodLight);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const dx = x + 3 + col * 14;
      const dy = y + 18 + row * 6;
      rect(ctx, dx, dy, 13, 5, C.wood);
      rect(ctx, dx, dy, 13, 1, "#48627e");
      rect(ctx, dx + 5, dy + 2, 3, 1, C.brass);
    }
  }
  rect(ctx, x + 2, y + h - 2, 3, 2, C.woodDark);
  rect(ctx, x + w - 5, y + h - 2, 3, 2, C.woodDark);
  rect(ctx, x + 22, y + 4, 12, 8, C.creamLight);
  rect(ctx, x + 22, y + 4, 12, 2, C.coral);
  rect(ctx, x + 24, y + 8, 8, 1, C.creamDark);
  rect(ctx, x + 6, y + 6, 4, 6, C.brassDark);
  rect(ctx, x + 4, y + 2, 8, 4, C.amber);
  rect(ctx, x + 5, y + 3, 6, 2, C.amberLight);
}

function drawStool(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  if (item.variant === "pouf") {
    blob(ctx, x + Math.floor(w / 2), y + Math.floor(h / 2), 13, 8, C.coralDark);
    blob(ctx, x + Math.floor(w / 2), y + Math.floor(h / 2) - 2, 12, 6, C.coral);
    blob(ctx, x + Math.floor(w / 2) - 2, y + Math.floor(h / 2) - 3, 7, 3, "#ed8acb");
    rect(ctx, x + Math.floor(w / 2), y + 2, 1, 5, C.coralDark);
    return;
  }
  rect(ctx, x + 2, y, w - 4, 7, C.woodLight);
  rect(ctx, x + 2, y, w - 4, 2, "#5a658b");
  rect(ctx, x + 2, y + 6, w - 4, 2, C.woodDark);
  rect(ctx, x + 4, y + 8, 2, h - 8, C.wood);
  rect(ctx, x + w - 6, y + 8, 2, h - 8, C.wood);
  rect(ctx, x + 4, y + 13, w - 8, 1, C.woodDark);
}

function drawChair(ctx, item) {
  const { x, y, width: w, height: h, solid } = item;
  shadow(ctx, solid.x, solid.y + solid.height, solid.width);
  rect(ctx, x + 3, y, w - 6, 14, C.tealDark);
  rect(ctx, x + 4, y + 1, w - 8, 11, C.teal);
  rect(ctx, x + 4, y + 1, w - 8, 2, "#63c2d4");
  rect(ctx, x + 2, y + 14, w - 4, 6, C.tealDark);
  rect(ctx, x + 3, y + 14, w - 6, 3, C.teal);
  rect(ctx, x + Math.floor(w / 2) - 1, y + 20, 2, 3, "#3a3a3a");
  rect(ctx, x + 3, y + h - 3, w - 6, 1, "#3a3a3a");
  px(ctx, x + 3, y + h - 2, "#25262b");
  px(ctx, x + w - 4, y + h - 2, "#25262b");
}

const PROP_DRAWERS = Object.freeze({
  plant: drawPlant, bookshelf: drawBookshelf, lamp: drawLamp, armchair: drawArmchair, sofa: drawSofa,
  table: drawTable, cabinet: drawCabinet, cart: drawCart, printer: drawPrinter, chest: drawChest,
  stool: drawStool, chair: drawChair,
});

// ---- workstations ---------------------------------------------------------

function monitor(ctx, x, y, width, height, screen = "#101e33") {
  rect(ctx, x, y, width, height, "#0b1020");
  rect(ctx, x + 1, y + 1, width - 2, height - 2, screen);
  rect(ctx, x + 2, y + 2, width - 4, 1, "rgba(69, 243, 255, .28)");
  rect(ctx, x + 2, y + height - 2, width - 4, 1, C.teal);
}

function standFor(ctx, x, y, width) {
  const cx = x + Math.floor(width / 2);
  rect(ctx, cx - 2, y, 4, 3, "#0b1020");
  rect(ctx, cx - 6, y + 3, 12, 1, "#3d3732");
}

function lines(ctx, x, y, specs) {
  for (const [dx, dy, width, color] of specs) rect(ctx, x + dx, y + dy, width, 1, color);
}

function drawCsioDesk(ctx, s, time) {
  const { x, y, width: w, height: h } = s;
  shadow(ctx, x, y + h, w);
  // Oxblood executive chair behind the desk.
  rect(ctx, x + 30, y - 28, 28, 32, "#3e1e43");
  rect(ctx, x + 32, y - 26, 24, 28, "#71315e");
  rect(ctx, x + 33, y - 25, 22, 2, "#a85b8a");
  for (const dx of [38, 44, 50]) for (const dy of [-18, -11]) px(ctx, x + dx, y + dy, "#3e1e43");
  // Desk body: pedestals with drawers, kneehole, and a leather-topped slab.
  rect(ctx, x, y + 14, w, h - 14, "#23354c");
  rect(ctx, x, y + 14, w, 2, C.woodDark);
  for (const left of [x + 3, x + w - 27]) {
    rect(ctx, left, y + 17, 24, h - 18, "#29374f");
    for (let drawer = 0; drawer < 3; drawer += 1) {
      rect(ctx, left + 2, y + 18 + drawer * 7, 20, 6, C.wood);
      rect(ctx, left + 2, y + 18 + drawer * 7, 20, 1, "#48627e");
      rect(ctx, left + 9, y + 20 + drawer * 7, 6, 2, C.brass);
    }
  }
  rect(ctx, x + 28, y + 17, w - 56, h - 18, C.ink);
  rect(ctx, x + 30, y + 17, w - 60, 12, C.walnut);
  rect(ctx, x + 32, y + 21, w - 64, 1, C.brassDark);
  rect(ctx, x - 1, y, w + 2, 14, "#354966");
  rect(ctx, x - 1, y, w + 2, 2, C.woodLight);
  rect(ctx, x - 1, y + 12, w + 2, 2, C.woodDark);
  rect(ctx, x + 20, y + 3, 48, 9, "#172d3e");
  frame(ctx, x + 20, y + 3, 48, 9, C.brassDark);
  // Monitor, keyboard, nameplate and desk clutter.
  monitor(ctx, x + 30, y - 22, 28, 20, "#0c1c30");
  lines(ctx, x + 33, y - 19, [[0, 0, 10, ACCENT.purple], [0, 4, 16, "#8fb7d0"], [0, 7, 12, "#8fb7d0"], [0, 10, 8, C.gold]]);
  rect(ctx, x + 47, y - 18, 2, 5, C.coral);
  rect(ctx, x + 50, y - 16, 2, 3, C.sage);
  rect(ctx, x + 53, y - 14, 2, 1, C.gold);
  standFor(ctx, x + 30, y - 2, 28);
  rect(ctx, x + 34, y + 6, 20, 4, C.creamLight);
  for (let key = 0; key < 8; key += 1) px(ctx, x + 35 + key * 2, y + 7, C.creamDark);
  rect(ctx, x + 58, y + 7, 3, 4, C.creamLight);
  rect(ctx, x + 36, y + 11, 16, 2, C.gold);
  rect(ctx, x + 6, y + 6, 6, 2, C.brassDark);
  rect(ctx, x + 8, y - 2, 2, 8, C.brass);
  rect(ctx, x + 4, y - 6, 10, 5, "#2f6a4a");
  rect(ctx, x + 5, y - 5, 8, 1, "#4a9a6e");
  rect(ctx, x + 2, y - 8, 14, 3, `rgba(105, 225, 255, ${Math.floor(time / 600) % 2 ? ".10" : ".15"})`);
  rect(ctx, x + 18, y + 1, 6, 5, C.terracotta);
  blob(ctx, x + 21, y - 2, 3, 2, C.leaf);
  drawMug(ctx, x + 68, y + 3, C.coral);
  rect(ctx, x + 69, y + (Math.floor(time / 500) % 2 ? -2 : -1), 1, 3, "rgba(185, 225, 255, .6)");
  rect(ctx, x + 74, y + 4, 11, 8, C.cream);
  rect(ctx, x + 75, y + 3, 10, 8, C.creamLight);
  rect(ctx, x + 76, y + 5, 8, 1, C.creamDark);
  rect(ctx, x + 76, y + 7, 6, 1, C.creamDark);
}

const CODE_LINES = Object.freeze([
  [[4, C.coral], [8, C.cream], [6, C.gold]],
  [[0, C.cream], [10, "#7fd1d1"], [5, C.sage]],
  [[6, C.gold], [9, C.cream]],
  [[6, C.sage], [5, C.coral], [8, C.cream]],
  [[0, C.cream], [7, "#7fd1d1"]],
  [[4, C.coral], [12, C.cream]],
]);

function drawDeveloperWorkstation(ctx, s, time) {
  const { x, y, width: w, height: h } = s;
  shadow(ctx, x, y + h, w);
  // Under-desk: legs, PC tower with an RGB strip, and a cable tray.
  rect(ctx, x + 6, y + 14, 6, h - 14, "#29344c");
  rect(ctx, x + w - 12, y + 14, 6, h - 14, "#29344c");
  rect(ctx, x + 12, y + 14, w - 24, h - 14, "rgba(4, 7, 19, .45)");
  rect(ctx, x + w - 32, y + 18, 18, h - 20, "#2f3036");
  for (const fanY of [y + 22, y + 30]) {
    frame(ctx, x + w - 25, fanY, 7, 7, C.teal);
    rect(ctx, x + w - 23, fanY + 2, 3, 3, C.ink);
    px(ctx, x + w - 22, fanY + 3, C.cyan);
  }
  rect(ctx, x + w - 31, y + 19, 2, h - 22, [C.coral, C.gold, C.sage, C.teal][Math.floor(time / 400) % 4]);
  rect(ctx, x + 14, y + 16, w - 48, 2, "#29344c");
  rect(ctx, x - 1, y, w + 2, 14, "#3e5874");
  rect(ctx, x - 1, y, w + 2, 2, "#6894ac");
  rect(ctx, x - 1, y + 12, w + 2, 2, "#223747");
  // Triple-monitor array with syntax-highlighted code.
  monitor(ctx, x + 30, y - 34, 52, 26, "#162630");
  CODE_LINES.forEach((line, row) => {
    let cursor = x + 33;
    for (const [width, color] of line) {
      rect(ctx, cursor, y - 31 + row * 3, width, 1, color);
      cursor += width + 2;
    }
  });
  if (Math.floor(time / 500) % 2 === 0) rect(ctx, x + 55, y - 13, 2, 3, C.creamLight);
  standFor(ctx, x + 30, y - 8, 52);
  monitor(ctx, x + 2, y - 28, 26, 20, "#0f1c18");
  for (let row = 0; row < 5; row += 1) rect(ctx, x + 4, y - 25 + row * 3, 6 + (hash(row, 3) % 12), 1, C.sage);
  rect(ctx, x + 23, y - 25, 3, 3, C.gold);
  rect(ctx, x + 24, y - 21, 3, 3, C.coral);
  standFor(ctx, x + 2, y - 8, 26);
  monitor(ctx, x + 84, y - 28, 26, 20, "#162630");
  for (const [dx, hh, color] of [[3, 6, C.coral], [8, 11, C.gold], [13, 8, C.sage], [18, 13, C.teal]]) {
    rect(ctx, x + 84 + dx, y - 10 - hh, 3, hh, color);
  }
  standFor(ctx, x + 84, y - 8, 26);
  // Keyboard, mouse pad, laptop lid with stickers, mug and a succulent.
  rect(ctx, x + 34, y + 7, 34, 6, "#25262b");
  for (let row = 0; row < 3; row += 1) rect(ctx, x + 35, y + 8 + row * 2, 32, 1, "#8a8f96");
  rect(ctx, x + 36, y + 8, 3, 1, C.coral);
  rect(ctx, x + 64, y + 10, 3, 1, C.gold);
  rect(ctx, x + 74, y + 5, 16, 9, "#224f65");
  rect(ctx, x + 80, y + 7, 4, 6, C.creamLight);
  rect(ctx, x + 6, y + 1, 20, 12, "#9aa0a6");
  rect(ctx, x + 6, y + 1, 20, 1, "#c8ced2");
  rect(ctx, x + 9, y + 4, 4, 4, C.coral);
  rect(ctx, x + 15, y + 6, 5, 4, C.gold);
  rect(ctx, x + 20, y + 3, 4, 3, C.teal);
  drawMug(ctx, x + 94, y + 3, C.teal);
  rect(ctx, x + 95, y + (Math.floor(time / 500) % 2 ? -2 : -1), 1, 3, "rgba(185, 225, 255, .6)");
  rect(ctx, x + 102, y + 6, 6, 5, C.terracotta);
  rect(ctx, x + 103, y + 3, 4, 3, C.leaf);
  rect(ctx, x + 28, y - 27, 3, 3, C.gold);
  rect(ctx, x + 83, y - 27, 3, 3, C.coral);
}

function drawServerRacks(ctx, s, time) {
  const top = 20;
  for (let rack = 0; rack < 3; rack += 1) {
    const x = s.x + rack * 30;
    rect(ctx, x, top, 28, 62, "#111c31");
    rect(ctx, x + 1, top + 1, 26, 60, "#25354b");
    rect(ctx, x, top, 28, 7, "#374768");
    rect(ctx, x, top, 28, 1, "#6d7da6");
    glyphs(ctx, "ABC"[rack], x + 12, top + 1, C.creamLight);
    for (let unit = 0; unit < 6; unit += 1) {
      const y = top + 9 + unit * 8;
      rect(ctx, x + 2, y, 24, 7, unit % 2 ? "#2a4155" : "#304b60");
      rect(ctx, x + 2, y, 24, 1, "#4c6e89");
      for (let bay = 0; bay < 4; bay += 1) rect(ctx, x + 4 + bay * 4, y + 3, 3, 2, "#0c1526");
      const phase = (Math.floor(time / 380) + unit + rack * 2) % 3;
      rect(ctx, x + 21, y + 2, 2, 2, phase === 0 ? C.gold : C.sage);
      rect(ctx, x + 23, y + 2, 2, 2, phase === 1 ? C.coral : "#28525c");
    }
    rect(ctx, x + 26, top + 7, 1, 24 + rack * 6, [C.coral, C.gold, C.teal][rack]);
    rect(ctx, x + 1, top + 4, 3, 5, C.creamLight);
    rect(ctx, x, top + 57, 28, 5, "#0a1324");
    rect(ctx, x + 2, top + 58, 24, 1, C.sageDark);
  }
  shadow(ctx, s.x, s.y + s.height, s.width);
}

function drawVmConsole(ctx, s, time) {
  const { x, y, width: w, height: h } = s;
  shadow(ctx, x, y + h, w);
  rect(ctx, x, y + 14, w, h - 14, "#2b455a");
  rect(ctx, x + 1, y + 15, w - 2, h - 16, "#35566b");
  rect(ctx, x + 3, y + 17, w - 6, 9, "#263b50");
  for (let vent = 0; vent < 6; vent += 1) rect(ctx, x + 5 + vent * 7, y + 19, 4, 1, "#101c30");
  rect(ctx, x + 3, y + 28, w - 6, 9, "#263b50");
  rect(ctx, x + 18, y + 29, 14, 7, C.cream);
  glyphs(ctx, "VM", x + 21, y + 30, C.walnutDark);
  for (let led = 0; led < 3; led += 1) {
    rect(ctx, x + 5 + led * 3, y + 31, 2, 2, (Math.floor(time / 450) + led) % 3 === 0 ? C.coral : C.sage);
  }
  rect(ctx, x - 1, y, w + 2, 14, "#3c536e");
  rect(ctx, x - 1, y, w + 2, 2, "#7ba4c0");
  rect(ctx, x - 1, y + 12, w + 2, 2, C.sageDark);
  // Two portrait monitors: VM inventory list and a utilisation chart.
  monitor(ctx, x + 2, y - 22, 22, 28, "#101e33");
  const widths = [10, 7, 12, 6];
  for (let row = 0; row < 4; row += 1) {
    const warning = row === 2;
    const blink = row === 3 && Math.floor(time / 600) % 2 === 0;
    rect(ctx, x + 5, y - 19 + row * 5, 2, 2, warning ? C.gold : blink ? "#59677e" : C.sage);
    rect(ctx, x + 9, y - 19 + row * 5, widths[row], 2, "#8fb7d0");
  }
  rect(ctx, x + 5, y + 2, 16, 1, C.sage);
  standFor(ctx, x + 2, y + 6, 22);
  monitor(ctx, x + 28, y - 18, 22, 24, "#101e33");
  for (let bar = 0; bar < 5; bar += 1) {
    const height = 3 + ((hash(bar, 9) + Math.floor(time / 500)) % 9);
    rect(ctx, x + 31 + bar * 4, y + 2 - height, 3, height, [C.coral, C.gold, C.sage, C.teal, C.gold][bar]);
  }
  standFor(ctx, x + 28, y + 6, 22);
  rect(ctx, x + 14, y + 10, 24, 3, "#0b1020");
  drawMug(ctx, x + 41, y + 4, C.gold);
}

function drawCorpusBench(ctx, s, time) {
  const { x, y, width: w, height: h } = s;
  shadow(ctx, x, y + h, w);
  rect(ctx, x, y + 16, w, h - 16, "#29374f");
  rect(ctx, x, y + 16, w, 2, C.woodDark);
  const stacks = [[C.coral, C.cream, C.teal], [C.gold, C.plum, C.sage], [C.navy, C.coral, C.cream]];
  for (let cubby = 0; cubby < 3; cubby += 1) {
    const left = x + 3 + cubby * 29;
    rect(ctx, left, y + 19, 26, 20, C.ink);
    rect(ctx, left, y + 19, 26, 1, "#22314b");
    stacks[cubby].forEach((color, row) => {
      rect(ctx, left + 2 + row * 2, y + 36 - row * 4, 20 - row * 3, 3, color);
      rect(ctx, left + 2 + row * 2, y + 36 - row * 4, 20 - row * 3, 1, "rgba(185, 225, 255, .25)");
    });
  }
  rect(ctx, x + 37, y + 21, 5, 4, C.terracotta);
  rect(ctx, x + 38, y + 18, 3, 3, C.leaf);
  rect(ctx, x - 1, y, w + 2, 16, "#405777");
  rect(ctx, x - 1, y, w + 2, 2, "#7395b3");
  rect(ctx, x - 1, y + 14, w + 2, 2, C.wood);
  // Concordance screen: a keyword highlighted in context.
  monitor(ctx, x + 6, y - 26, 30, 24, "#1d2d33");
  lines(ctx, x + 9, y - 23, [[0, 0, 6, "#8fb7d0"], [8, 0, 7, C.gold], [17, 0, 9, "#8fb7d0"],
    [0, 4, 9, "#8fb7d0"], [11, 4, 7, C.gold], [20, 4, 6, "#8fb7d0"], [0, 8, 5, "#8fb7d0"], [7, 8, 7, C.gold],
    [16, 8, 10, "#8fb7d0"], [0, 12, 12, "#8fb7d0"], [14, 12, 6, C.gold]]);
  rect(ctx, x + 9, y - 8, 20, 2, C.coral);
  standFor(ctx, x + 6, y - 2, 30);
  // Sense-cluster screen: one word fanning out into two meanings.
  monitor(ctx, x + 40, y - 26, 30, 24, "#1d2d33");
  rect(ctx, x + 53, y - 22, 5, 4, C.gold);
  rect(ctx, x + 55, y - 18, 1, 3, "#8fb7d0");
  rect(ctx, x + 46, y - 15, 18, 1, "#8fb7d0");
  rect(ctx, x + 46, y - 15, 1, 3, "#8fb7d0");
  rect(ctx, x + 63, y - 15, 1, 3, "#8fb7d0");
  rect(ctx, x + 43, y - 12, 8, 3, C.teal);
  rect(ctx, x + 59, y - 12, 8, 3, C.plum);
  rect(ctx, x + 45, y - 7, 5, 1, C.teal);
  rect(ctx, x + 60, y - 7, 5, 1, C.plum);
  standFor(ctx, x + 40, y - 2, 30);
  rect(ctx, x + 30, y + 8, 26, 4, C.creamLight);
  for (let key = 0; key < 10; key += 1) px(ctx, x + 31 + key * 2, y + 9, C.creamDark);
  drawMug(ctx, x + 2, y + 4, C.coral);
  rect(ctx, x + 3, y + (Math.floor(time / 500) % 2 ? 0 : 1), 1, 3, "rgba(185, 225, 255, .6)");
  rect(ctx, x + 60, y + 5, 10, 8, C.creamLight);
  rect(ctx, x + 62, y + 4, 9, 7, C.cream);
  rect(ctx, x + 72, y + 4, 4, 6, C.teal);
  rect(ctx, x + 73, y + 2, 1, 3, C.coral);
  rect(ctx, x + 75, y + 2, 1, 3, C.gold);
  rect(ctx, x + 76, y + 8, 11, 4, C.coral);
  rect(ctx, x + 78, y + 5, 9, 3, C.navy);
  rect(ctx, x + 79, y + 2, 7, 3, C.cream);
}

function drawSdnCabinet(ctx, s, time) {
  const { x, y, width: w } = s;
  const top = y - 24;
  shadow(ctx, x, y + s.height, w);
  rect(ctx, x, top, w, 50, "#243b59");
  rect(ctx, x, top, w, 3, "#3e6384");
  rect(ctx, x + 3, top + 4, w - 6, 30, "#10191a");
  rect(ctx, x + 4, top + 5, w - 8, 28, "#0b1314");
  // Topology: a controller above three switches, packets running on the links.
  rect(ctx, x + 17, top + 7, 6, 4, C.plum);
  rect(ctx, x + 19, top + 11, 2, 3, "#8fb7d0");
  rect(ctx, x + 8, top + 14, 24, 1, "#8fb7d0");
  for (const dx of [8, 19, 30]) rect(ctx, x + dx, top + 15, 1, 3, "#8fb7d0");
  for (const dx of [6, 17, 28]) rect(ctx, x + dx, top + 18, 6, 3, C.teal);
  const packet = Math.floor(time / 130) % 24;
  rect(ctx, x + 8 + packet, top + 14, 2, 1, C.sage);
  for (let led = 0; led < 6; led += 1) {
    const on = Math.floor(time / 420 + led * 2) % 3 !== 0;
    rect(ctx, x + 6 + led * 5, top + 25, 3, 2, on ? C.sage : "#33415c");
  }
  rect(ctx, x + 5, top + 29, w - 10, 1, "#3e6384");
  rect(ctx, x + 3, top + 36, w - 6, 8, "#1b2e2e");
  for (let port = 0; port < 8; port += 1) rect(ctx, x + 5 + port * 4, top + 38, 2, 2, port % 3 === 0 ? C.gold : "#3e6384");
  for (const [dx, color] of [[6, C.coral], [13, C.gold], [20, C.sage], [27, C.coral]]) rect(ctx, x + dx, top + 40, 1, 7, color);
  rect(ctx, x + 12, top + 44, 16, 6, C.cream);
  glyphs(ctx, "SDN", x + 15, top + 45, C.walnutDark);
  rect(ctx, x - 1, top + 46, w + 2, 4, "#141c1d");
}

function drawProjectKiosk(ctx, s, time) {
  const { x, y, width: w, height: h } = s;
  const top = y - 10;
  shadow(ctx, x, y + h, w);
  rect(ctx, x + 2, y + 44, w - 4, 10, "#162039");
  rect(ctx, x + 2, y + 44, w - 4, 2, C.woodDark);
  rect(ctx, x, top, w, 56, "#38234e");
  rect(ctx, x, top, w, 12, "#632b67");
  rect(ctx, x, top, w, 1, "#ff4fc8");
  glyphs(ctx, "PROJECTS", x + Math.floor((w - 31) / 2), top + 3, C.amberLight);
  for (let bulb = 0; bulb < 6; bulb += 1) {
    const lit = (bulb + Math.floor(time / 300)) % 2 === 0;
    rect(ctx, x + 4 + bulb * 4, top + 5, 2, 2, lit ? C.amberLight : C.amberDark);
    rect(ctx, x + w - 6 - bulb * 4, top + 5, 2, 2, lit ? C.amberDark : C.amberLight);
  }
  rect(ctx, x + 6, top + 14, w - 12, 34, "#1c1a24");
  rect(ctx, x + 9, top + 17, w - 18, 28, "#16222e");
  const cards = [[C.coral, "#ed8acb"], [C.teal, "#63c2d4"], [C.gold, C.amberLight], [ACCENT.purple, "#d3b4ff"]];
  cards.forEach(([color, light], index) => {
    const left = x + 12 + index * 24;
    rect(ctx, left, top + 20, 21, 19, color);
    rect(ctx, left, top + 20, 21, 3, light);
    rect(ctx, left + 3, top + 27, 15, 1, C.creamLight);
    rect(ctx, left + 3, top + 30, 11, 1, C.creamLight);
    rect(ctx, left + 3, top + 33, 13, 1, "rgba(4, 7, 19, .4)");
  });
  rect(ctx, x + 12, top + 41, 18, 2, C.focus);
  rect(ctx, x, top + 48, w, 10, C.wood);
  rect(ctx, x, top + 48, w, 2, C.woodLight);
  for (const [dx, color] of [[12, C.coral], [20, C.gold], [28, C.sage], [36, C.teal]]) {
    rect(ctx, x + dx, top + 52, 5, 4, C.woodDark);
    rect(ctx, x + dx, top + 51, 5, 4, color);
  }
  rect(ctx, x + w - 34, top + 51, 2, 5, C.creamDark);
  blob(ctx, x + w - 33, top + 50, 2, 2, C.coral);
  rect(ctx, x + w - 20, top + 52, 8, 3, C.ink);
  rect(ctx, x, top, 3, 56, "#a58aff");
  rect(ctx, x + w - 3, top, 3, 56, "#38234e");
}

function drawCommunicationConsole(ctx, s, time) {
  const { x, y, width: w, height: h } = s;
  shadow(ctx, x, y + h, w);
  rect(ctx, x, y + 14, w, h - 14, C.walnut);
  rect(ctx, x, y + 14, w, 2, C.woodDark);
  for (const left of [x + 3, x + 14]) {
    rect(ctx, left, y + 17, 9, h - 20, C.wood);
    rect(ctx, left, y + 17, 9, 1, "#48627e");
    rect(ctx, left + 3, y + 22, 3, 1, C.brass);
    rect(ctx, left + 3, y + 33, 3, 1, C.brass);
  }
  rect(ctx, x + 26, y + 17, 41, h - 20, C.ink);
  rect(ctx, x + 26, y + 17, 41, 4, C.wood);
  glyphs(ctx, "MAIL", x + 38, y + 16, C.creamLight);
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const left = x + 28 + col * 8;
      const top = y + 23 + row * 9;
      rect(ctx, left, top, 7, 8, C.walnutDark);
      if ((col + row) % 2 === 0) {
        rect(ctx, left + 1, top + 1, 5, 6, C.creamLight);
        rect(ctx, left + 1, top + 1, 5, 2, [C.coral, C.gold, C.teal][(col + row) % 3]);
      }
    }
  }
  rect(ctx, x - 1, y, w + 2, 14, "#40506d");
  rect(ctx, x - 1, y, w + 2, 2, "#7796b6");
  rect(ctx, x - 1, y + 12, w + 2, 2, "#23344e");
  // Monitor with an envelope and an unread badge, retro phone, antenna.
  monitor(ctx, x + 20, y - 20, 32, 19, "#1a2c35");
  rect(ctx, x + 30, y - 15, 12, 8, C.creamLight);
  for (let step = 0; step < 6; step += 1) {
    px(ctx, x + 30 + step, y - 15 + step % 3, C.creamDark);
    px(ctx, x + 41 - step, y - 15 + step % 3, C.creamDark);
  }
  rect(ctx, x + 40, y - 17, 4, 4, Math.floor(time / 600) % 2 === 0 ? C.coral : C.coralDark);
  rect(ctx, x + 23, y - 17, 5, 1, ACCENT.cyan);
  rect(ctx, x + 23, y - 13, 4, 1, "#8fb7d0");
  standFor(ctx, x + 20, y - 1, 32);
  rect(ctx, x + 4, y + 4, 10, 6, C.coral);
  rect(ctx, x + 3, y + 2, 12, 3, C.coralDark);
  rect(ctx, x + 6, y + 6, 4, 2, C.creamLight);
  rect(ctx, x + 56, y - 15, 1, 15, C.woodLight);
  rect(ctx, x + 54, y - 15, 5, 1, C.woodLight);
  rect(ctx, x + 55, y - 18, 3, 3, Math.floor(time / 500) % 2 === 0 ? C.sage : C.sageDark);
  rect(ctx, x + 54, y + 3, 12, 8, C.woodDark);
  rect(ctx, x + 55, y + 4, 10, 6, C.wood);
  blob(ctx, x + 60, y + 7, 2, 2, C.creamLight);
  rect(ctx, x + 18, y + 4, 8, 7, C.creamLight);
  rect(ctx, x + 18, y + 4, 8, 2, C.gold);
  drawMug(ctx, x + 30, y + 6, C.teal);
}

function drawGamingDesk(ctx, s, time) {
  const { x, y, width: w, height: h } = s;
  shadow(ctx, x, y + h, w);
  rect(ctx, x + 3, y + 12, 5, h - 12, C.wood);
  rect(ctx, x + w - 8, y + 12, 5, h - 12, C.wood);
  rect(ctx, x, y, w, 13, C.woodLight);
  rect(ctx, x, y + 11, w, 2, C.plum);
  monitor(ctx, x + 8, y - 28, 48, 26, C.ink);
  // Attract-mode Pong matches the playable arcade opened at this desk.
  rect(ctx, x + 11, y - 25, 42, 18, C.ink);
  for (let dy = -24; dy < -7; dy += 4) rect(ctx, x + 31, y + dy, 1, 2, C.creamDark);
  const step = Math.floor(time / 180) % 8;
  const swing = step < 4 ? step : 7 - step;
  rect(ctx, x + 14, y - 22 + swing, 2, 7, C.white);
  rect(ctx, x + 48, y - 19 - swing, 2, 7, C.white);
  rect(ctx, x + 20 + swing * 7, y - 17 + swing, 2, 2, C.white);
  standFor(ctx, x + 8, y - 2, 48);
  for (const dx of [1, w - 8]) {
    rect(ctx, x + dx, y - 10, 7, 16, C.ink);
    frame(ctx, x + dx + 1, y - 8, 5, 5, C.plum);
  }
  rect(ctx, x + 18, y + 6, 26, 4, C.ink);
  for (let key = 0; key < 8; key += 1) rect(ctx, x + 20 + key * 3, y + 7, 2, 1, key % 2 ? C.cyan : C.magenta);
  rect(ctx, x + 46, y + 6, 4, 4, C.creamLight);
  glyphs(ctx, "PONG", x + 20, y + 17, C.creamLight);
  rect(ctx, x + w - 23, y + 16, 14, h - 18, C.ink);
  for (const dy of [20, 29]) {
    frame(ctx, x + w - 20, y + dy, 8, 7, C.plum);
    px(ctx, x + w - 16, y + dy + 3, C.cyan);
  }
}

function drawBed(ctx, s) {
  const { x, y, width: w, height: h } = s;
  shadow(ctx, x, y + h, w);
  rect(ctx, x, y - 4, w, h + 4, C.woodDark);
  rect(ctx, x, y - 4, w, 5, C.woodLight);
  rect(ctx, x + 3, y + 1, w - 6, h - 5, C.creamShade);
  rect(ctx, x + 5, y + 2, w - 10, h - 8, C.creamLight);
  rect(ctx, x + 8, y + 4, w - 16, 17, C.white);
  frame(ctx, x + 8, y + 4, w - 16, 17, C.creamDark);
  rect(ctx, x + 4, y + 25, w - 8, h - 29, C.plumDark);
  rect(ctx, x + 4, y + 25, w - 8, 3, C.plum);
  for (let dx = 10; dx < w - 8; dx += 9) rect(ctx, x + dx, y + 29, 1, h - 34, C.navy);
  rect(ctx, x + 1, y + h - 4, w - 2, 4, C.wood);
  rect(ctx, x + 2, y + h - 4, w - 4, 1, C.plum);
}

const STATION_DRAWERS = Object.freeze({
  "csio-desk": drawCsioDesk,
  "developer-workstation": drawDeveloperWorkstation,
  "server-racks": drawServerRacks,
  "vm-center-console": drawVmConsole,
  "corpus-bench": drawCorpusBench,
  "sdn-cabinet": drawSdnCabinet,
  "project-kiosk": drawProjectKiosk,
  "communication-console": drawCommunicationConsole,
  "gaming-desk": drawGamingDesk,
  "bedroom-bed": drawBed,
});

// Every depth-sorted object, keyed by the base line of its collision footprint.
const PROPS = Object.freeze([
  ...SCENERY.filter((item) => item.layer === "prop").map((item) => ({
    id: item.id,
    base: item.solid.y + item.solid.height,
    draw: (ctx, time) => PROP_DRAWERS[item.kind](ctx, item, time),
  })),
  ...SOLID_OBJECTS.map((solid) => ({
    id: solid.id,
    base: solid.y + solid.height,
    draw: (ctx, time) => STATION_DRAWERS[solid.id](ctx, solid, time),
  })),
].sort((a, b) => a.base - b.base));

// ---- markers, player, hud -------------------------------------------------

const KEY_E = Object.freeze(["111", "100", "110", "100", "111"]);

function drawFocusFrame(ctx, target, time, reducedMotion) {
  // Corner brackets around the object that E / Enter will use.
  const bright = reducedMotion || Math.floor(time / 320) % 2 === 0;
  const color = bright ? C.focus : C.focusDim;
  const left = target.x - 3;
  const top = target.y - 3;
  const right = target.x + target.width + 3;
  const bottom = target.y + target.height + 3;
  for (const [x, y, dx, dy] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]]) {
    rect(ctx, dx > 0 ? x : x - 6, y, 6, 1, color);
    rect(ctx, x, dy > 0 ? y : y - 6, 1, 6, color);
  }
}

function drawStationMarker(ctx, station, nearby, time, reducedMotion, visited) {
  const selected = nearby?.id === station.id;
  const pulse = reducedMotion ? 0 : Math.floor(time / 260) % 2;
  const color = ACCENT[station.accent] ?? ACCENT.purple;
  const { target } = station;
  const x = Math.round(target.x + target.width / 2);
  const baseY = target.y + 8;
  if (selected) {
    drawFocusFrame(ctx, target, time, reducedMotion);
    // A keycap shows which key will use the object.
    const keyTop = baseY - (pulse ? 2 : 0);
    rect(ctx, x - 6, keyTop + 1, 12, 12, C.ink);
    rect(ctx, x - 5, keyTop, 10, 11, C.focus);
    rect(ctx, x - 4, keyTop + 1, 8, 8, C.walnutDark);
    KEY_E.forEach((line, row) => {
      for (let column = 0; column < line.length; column += 1) {
        if (line[column] === "1") rect(ctx, x - 2 + column, keyTop + 2 + row, 1, 1, C.white);
      }
    });
    return;
  }
  rect(ctx, x - 4, baseY - 2, 8, 1, C.creamDark);
  rect(ctx, x - 5, baseY - 1, 10, 7, color);
  rect(ctx, x - 3, baseY + 1, 6, 3, C.walnutDark);
  if (visited) {
    // Check mark: this file has already been opened.
    rect(ctx, x - 2, baseY + 2, 1, 1, C.white);
    rect(ctx, x - 1, baseY + 3, 1, 1, C.white);
    rect(ctx, x, baseY + 2, 1, 1, C.white);
    rect(ctx, x + 1, baseY + 1, 1, 1, C.white);
  } else {
    rect(ctx, x - 1, baseY + 2, 2, 1, color);
  }
}

const FACING_VECTOR = Object.freeze({
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
});

function drawDust(ctx, player, time) {
  if (!player.moving) return;
  const [vx, vy] = FACING_VECTOR[player.direction] ?? [0, 1];
  const footX = player.x + 7;
  const footY = player.y + 25;
  for (let index = 0; index < 3; index += 1) {
    const phase = ((time / 360) + index / 3) % 1;
    const size = Math.max(1, Math.round(3 * (1 - phase)));
    const alpha = (0.38 * (1 - phase)).toFixed(2);
    const spread = (index - 1) * 2;
    const x = footX - vx * phase * 11 + (vy !== 0 ? spread : 0) - size / 2;
    const y = footY - vy * phase * 9 + (vx !== 0 ? spread : 0) - size / 2;
    rect(ctx, x, y, size, size, `${C.dust}${alpha})`);
  }
}

// 4x5 bitmap glyphs for the name tag. Canvas text is anti-aliased and smears at
// this size, while rects stay crisp under the pixelated upscale.
const TAG_GLYPHS = Object.freeze({
  D: ["1110", "1001", "1001", "1001", "1110"],
  A: ["0110", "1001", "1111", "1001", "1001"],
  N: ["1001", "1101", "1011", "1001", "1001"],
  I: ["111", "010", "010", "010", "111"],
  L: ["1000", "1000", "1000", "1000", "1111"],
  Y: ["1001", "1001", "0110", "0010", "0010"],
  O: ["0110", "1001", "1001", "1001", "0110"],
  U: ["1001", "1001", "1001", "1001", "0110"],
});
function drawNameTag(ctx, player, value = "DANIAL", color = C.sage) {
  const width = [...value].reduce((total, letter) => total + TAG_GLYPHS[letter][0].length + 1, -1) + 6;
  const left = Math.round(player.x + 7 - width / 2);
  const top = Math.round(player.y) - 19;
  rect(ctx, left, top, width, 9, C.nameTag);
  rect(ctx, left, top + 8, width, 1, color);
  let cursor = left + 3;
  for (const letter of value) {
    const glyph = TAG_GLYPHS[letter];
    glyph.forEach((line, row) => {
      for (let column = 0; column < line.length; column += 1) {
        if (line[column] === "1") rect(ctx, cursor + column, top + 2 + row, 1, 1, C.white);
      }
    });
    cursor += glyph[0].length + 1;
  }
}

function drawSleepingDanial(ctx, danial, clock) {
  const bed = danialBox(danial);
  const headX = bed.x + Math.floor((bed.width - 16) / 2);
  const headY = bed.y + 4;
  HEADS.down.forEach((line, row) => {
    [...line].forEach((key, column) => {
      // Replace the open eye whites with skin; the dark line is a closed lid.
      const color = row === 8 && key === "W" ? SPRITE_COLORS.S : SPRITE_COLORS[key];
      if (color) px(ctx, headX + column, headY + row, color);
    });
  });
  rect(ctx, headX + 2, headY + 16, 12, 7, SPRITE_COLORS.T);
  const breath = Math.floor(clock / 1100) % 2;
  rect(ctx, bed.x + 4, bed.y + 25 - breath, bed.width - 8, 5, C.plum);
  rect(ctx, bed.x + 4, bed.y + 29 - breath, bed.width - 8, 2, C.plumDark);
  glyphs(ctx, "Z", bed.x + bed.width - 8, bed.y + 12 - breath * 3, C.creamLight);
}

function drawDanial(ctx, danial, time, reducedMotion) {
  const clock = reducedMotion ? 0 : (danial.elapsed ?? time);
  if (isDanialSleeping(danial)) {
    drawSleepingDanial(ctx, danial, clock);
    return;
  }
  drawPlayerSprite(ctx, danial, clock, reducedMotion);
  if (danial.talking || danial.moving || !danial.arrived) return;
  const x = Math.round(danial.x);
  const y = Math.round(danial.y);
  const beat = reducedMotion ? 0 : Math.floor(clock / 420) % 2;
  const activity = danial.activity.animation;
  if (activity === "reading") {
    rect(ctx, x + 1, y + 12, 13, 9, C.plumDark);
    rect(ctx, x + 2, y + 13, 5, 6, C.creamLight);
    rect(ctx, x + 8, y + 13, 5, 6, beat ? C.cream : C.creamLight);
    rect(ctx, x + 3, y + 15, 3, 1, C.wood);
    rect(ctx, x + 3, y + 17, 3, 1, C.wood);
  } else if (activity === "coffee") {
    // Raise the cup toward the face, then rest it near the chest.
    rect(ctx, x + 9, y + 10 - beat * 3, 5, 6, C.coral);
    rect(ctx, x + 14, y + 11 - beat * 3, 2, 3, C.coral);
    rect(ctx, x + 10, y + 9 - beat * 3, 3, 1, C.creamLight);
    rect(ctx, x + 8, y + 14 - beat * 3, 3, 2, "#dca57f");
  } else if (activity === "gaming") {
    // Headset and a two-handed gamepad distinguish play from typing.
    rect(ctx, x, y - 3, 14, 2, C.plum);
    rect(ctx, x - 2, y, 3, 7, C.plumDark);
    rect(ctx, x + 13, y, 3, 7, C.plumDark);
    rect(ctx, x, y + 12, 14, 7, C.ink);
    rect(ctx, x + 2, y + 13, 10, 4, C.creamShade);
    rect(ctx, x + 3, y + 14, 3, 1, C.creamLight);
    rect(ctx, x + 4, y + 13, 1, 3, C.creamLight);
    px(ctx, x + 10, y + 13 + beat, C.coral);
    px(ctx, x + 8, y + 15 - beat, C.cyan);
    rect(ctx, x - 1, y + 16 - beat, 3, 3, SPRITE_COLORS.S);
    rect(ctx, x + 12, y + 15 + beat, 3, 3, SPRITE_COLORS.S);
  } else {
    // A handheld terminal provides visible typing/scanning feedback in every
    // room without changing the furniture's collision footprint.
    rect(ctx, x, y + 12, 14, 8, C.ink);
    rect(ctx, x + 1, y + 13, 12, 5, C.tealDark);
    rect(ctx, x + 2, y + 14, activity === "inspecting" ? 3 + beat * 5 : 7, 1, C.cyan);
    rect(ctx, x + 3 + beat * 5, y + 17 - beat, 3, 2, "#dca57f");
  }
}

function drawTalkBubble(ctx, danial, selected, time, reducedMotion) {
  const x = Math.round(danial.x) + 21;
  const y = Math.round(danial.y) - 8;
  rect(ctx, x, y, 13, 9, C.walnutDark);
  frame(ctx, x, y, 13, 9, selected ? C.cyan : C.brassDark);
  px(ctx, x + 2, y + 9, C.cyan);
  for (let dot = 0; dot < 3; dot += 1) {
    const lit = reducedMotion || (Math.floor(time / 360) + dot) % 3 === 0;
    rect(ctx, x + 3 + dot * 3, y + 4, 1, 1, lit ? C.cyan : C.tealDark);
  }
}

// The file counter hangs on the corridor wall, left of the first doorway.
function drawProgress(ctx, visitedCount, total) {
  const done = visitedCount >= total;
  const x = 20;
  const y = 153;
  rect(ctx, x, y, 54, 16, C.woodDark);
  rect(ctx, x + 1, y + 1, 52, 14, C.walnutDark);
  frame(ctx, x, y, 54, 16, C.brassDark);
  text(ctx, `FILES ${visitedCount}/${total}`, x + 4, y + 2, done ? C.focus : C.creamLight, 8);
  for (let index = 0; index < total; index += 1) {
    rect(ctx, x + 5 + index * 8, y + 11, 5, 3, index < visitedCount ? (done ? C.focus : C.sage) : C.walnut);
  }
}

export function renderWorld(ctx, player, nearby, time = 0, reducedMotion = false, visited = new Set(), scene = {}) {
  if (!ctx) return;
  // Ambient animation (lamps, LEDs, dust motes, doors) all runs on this clock,
  // which is pinned to zero when the user prefers reduced motion.
  const ambient = reducedMotion ? 0 : time;
  const environment = scene.environment ?? NIGHT_ENVIRONMENT;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  rect(ctx, 0, 0, WORLD.width, WORLD.height, C.ink);
  drawFloors(ctx);
  for (const item of SCENERY) if (item.layer === "floor" && item.kind === "rug") drawRug(ctx, item);
  drawRoomAtmosphere(ctx);
  drawWayfinding(ctx);
  drawNeonRails(ctx, ambient);
  drawLampPools(ctx, ambient);
  drawWallShadows(ctx);
  drawWalls(ctx);
  drawDoors(ctx, ambient, scene.doors);
  for (const room of ROOMS) drawRoomSign(ctx, room);
  for (const item of SCENERY) if (item.layer === "wall") WALL_DRAWERS[item.kind](ctx, item, ambient, environment);
  for (const item of SCENERY) if (item.layer === "floor" && item.kind === "light") drawLight(ctx, item, ambient, environment);

  // Both people and the furniture share one stable depth sort. An occupied
  // chair must remain behind its seated visitor even when its base is lower.
  const feet = player.y + PLAYER_SIZE.height;
  const ordered = PROPS.map((prop) => prop.id === player.seat?.id ? { ...prop, base: feet - 0.5 } : prop);
  ordered.push({ id: "visitor", base: feet, draw: () => {
    if (!reducedMotion) drawDust(ctx, player, time);
    if (scene.danial) drawVisitorSprite(ctx, player, time, reducedMotion);
    else drawPlayerSprite(ctx, player, time, reducedMotion);
  } });
  if (scene.danial) {
    const body = danialBox(scene.danial);
    ordered.push({ id: "danial", base: body.y + body.height,
      draw: () => drawDanial(ctx, scene.danial, ambient, reducedMotion) });
  }
  ordered.sort((a, b) => a.base - b.base);
  for (const item of ordered) item.draw(ctx, ambient);

  // Soft light lifts midtones without washing out dark pixel outlines or
  // changing sprite geometry. UI markers and labels stay crisp above the light.
  // This follows real time even when reduced motion pins ambient animation.
  if (environment.ambient !== NIGHT_ENVIRONMENT.ambient) {
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    rect(ctx, 0, 0, WORLD.width, WORLD.height, environment.ambient);
    ctx.restore();
  }

  for (const station of INTERACTABLES) {
    drawStationMarker(ctx, station, nearby, time, reducedMotion, visited.has(station.panel));
  }
  drawStationMarker(ctx, PONG_ARCADE, nearby, time, reducedMotion, false);
  if (nearby?.kind === "seat") {
    if (player.seat) drawFocusFrame(ctx, nearby.target, time, reducedMotion);
    else drawStationMarker(ctx, nearby, nearby, time, reducedMotion, false);
  }
  drawProgress(ctx, PANEL_IDS.filter((id) => visited.has(id)).length, PANEL_IDS.length);
  drawNameTag(ctx, player, scene.danial ? "YOU" : "DANIAL", scene.danial ? C.magenta : C.sage);
  if (scene.danial) {
    if (isDanialSleeping(scene.danial)) {
      const bed = danialBox(scene.danial);
      drawNameTag(ctx, { x: bed.x + bed.width / 2 - 7, y: bed.y + 2 }, "DANIAL", C.plum);
      if (nearby?.kind === "npc") drawFocusFrame(ctx, bed, ambient, reducedMotion);
    } else {
      drawNameTag(ctx, scene.danial, "DANIAL", C.cyan);
      drawTalkBubble(ctx, scene.danial, nearby?.kind === "npc", ambient, reducedMotion);
    }
  }
  ctx.restore();
}
