import { CORRIDOR, DOORS, INTERACTABLES, PANEL_IDS, ROOMS, WALLS, WORLD } from "./world.js";
import { drawPlayerSprite } from "./sprite.js";

const COLOR = Object.freeze({
  floor: "#18233a",
  floorLight: "#1c2942",
  floorDark: "#151f33",
  wall: "#27334d",
  wallLight: "#3a4968",
  ink: "#0b111d",
  purple: "#aa91ff",
  cyan: "#65e1e3",
  green: "#9ae7a7",
  gold: "#f2cc60",
  white: "#e7edf7",
});

const ACCENT = Object.freeze({
  purple: COLOR.purple, cyan: COLOR.cyan, green: COLOR.green, gold: COLOR.gold,
});

function rect(ctx, x, y, width, height, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}

function outline(ctx, x, y, width, height, color, lineWidth = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.strokeRect(x + lineWidth / 2, y + lineWidth / 2, width - lineWidth, height - lineWidth);
}

function text(ctx, value, x, y, color = COLOR.white, size = 8) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px monospace`;
  ctx.textBaseline = "top";
  ctx.fillText(value, x, y);
}

function drawFloor(ctx) {
  rect(ctx, 0, 0, WORLD.width, WORLD.height, COLOR.floorDark);
  for (let y = 16; y < WORLD.height - 16; y += 32) {
    for (let x = 16; x < WORLD.width - 16; x += 32) {
      rect(ctx, x + 1, y + 1, 30, 30, ((x / 32 + y / 32) % 2 === 0) ? COLOR.floor : COLOR.floorLight);
      rect(ctx, x + 2, y + 2, 1, 1, "#283650");
    }
  }
  // The corridor is a darker service lane with a guide line down the middle.
  rect(ctx, CORRIDOR.x, CORRIDOR.y, CORRIDOR.width, CORRIDOR.height, "#131c2f");
  rect(ctx, CORRIDOR.x, CORRIDOR.y + 4, CORRIDOR.width, 1, "#1d2a44");
  rect(ctx, CORRIDOR.x, CORRIDOR.y + CORRIDOR.height - 5, CORRIDOR.width, 1, "#1d2a44");
  for (let x = CORRIDOR.x + 8; x < CORRIDOR.x + CORRIDOR.width - 16; x += 24) {
    rect(ctx, x, CORRIDOR.y + CORRIDOR.height / 2 - 1, 12, 2, "#2a3a5a");
  }
  for (const room of ROOMS) rect(ctx, room.x, room.y, room.width, room.height, "rgba(11, 17, 29, .17)");
}

function drawWalls(ctx) {
  rect(ctx, 0, 0, WORLD.width, 16, COLOR.wall);
  rect(ctx, 0, WORLD.height - 16, WORLD.width, 16, COLOR.wall);
  rect(ctx, 0, 16, 16, WORLD.height - 32, COLOR.wall);
  rect(ctx, WORLD.width - 16, 16, 16, WORLD.height - 32, COLOR.wall);
  for (let x = 0; x < WORLD.width; x += 16) {
    rect(ctx, x + 2, 2, 12, 3, COLOR.wallLight);
    rect(ctx, x + 2, WORLD.height - 6, 12, 2, "#35435f");
  }
  for (let y = 16; y < WORLD.height - 16; y += 16) {
    rect(ctx, 2, y + 2, 3, 12, COLOR.wallLight);
    rect(ctx, WORLD.width - 5, y + 2, 3, 12, "#35435f");
  }
  // A few dark wall screens and ceiling conduits give the room a clear silhouette.
  rect(ctx, 224, 4, 54, 8, "#111827");
  rect(ctx, 230, 6, 40, 2, COLOR.cyan);
  rect(ctx, 346, 4, 76, 8, "#111827");
  rect(ctx, 352, 6, 24, 2, COLOR.purple);
  rect(ctx, 384, 6, 31, 2, COLOR.green);
}

function drawInteriorWalls(ctx) {
  // Soft floor shadows first, so a wall never gets shaded by its neighbour.
  for (const wall of WALLS) {
    if (wall.width > wall.height) rect(ctx, wall.x, wall.y + wall.height, wall.width, 4, "rgba(5, 8, 14, .34)");
    else rect(ctx, wall.x + wall.width, wall.y, 4, wall.height, "rgba(5, 8, 14, .34)");
  }
  for (const wall of WALLS) {
    rect(ctx, wall.x, wall.y, wall.width, wall.height, COLOR.wall);
    if (wall.width > wall.height) {
      rect(ctx, wall.x, wall.y, wall.width, 3, COLOR.wallLight);
      rect(ctx, wall.x, wall.y + wall.height - 2, wall.width, 2, "#1b2539");
      for (let x = Math.ceil(wall.x / 16) * 16; x < wall.x + wall.width; x += 16) {
        rect(ctx, x, wall.y + 3, 1, wall.height - 5, "#202c44");
      }
    } else {
      rect(ctx, wall.x, wall.y, 2, wall.height, COLOR.wallLight);
      rect(ctx, wall.x + wall.width - 2, wall.y, 2, wall.height, "#1b2539");
    }
  }
}

function drawDoors(ctx, time) {
  const roomAccent = new Map(ROOMS.map((room) => [room.id, ACCENT[room.accent]]));
  for (const door of DOORS) {
    const accent = roomAccent.get(door.room) ?? COLOR.cyan;
    // Threshold plate, accent jambs, and a lintel strip that blinks slowly.
    rect(ctx, door.x, door.y, door.width, door.height, "#202d49");
    for (let x = door.x + 4; x < door.x + door.width - 4; x += 8) {
      rect(ctx, x, door.y + 2, 4, door.height - 4, "#2a3a5c");
    }
    rect(ctx, door.x - 2, door.y, 2, door.height, accent);
    rect(ctx, door.x + door.width, door.y, 2, door.height, accent);
    const lit = Math.floor(time / 700) % 2 === 0;
    rect(ctx, door.x, door.y + door.height - 2, door.width, 2, lit ? accent : "#3a4a68");
  }
}

function drawRoomLabel(ctx, room) {
  const accent = ACCENT[room.accent];
  const labelWidth = room.title.length * 5;
  const left = room.labelAlign === "right" ? room.x + room.width - 17 - labelWidth - 8 : room.x + 8;
  rect(ctx, left, room.y + 8, 4, 8, accent);
  text(ctx, room.title, left + 9, room.y + 8, "#c0cbe0", 8);
  rect(ctx, left, room.y + 22, Math.min(room.width - 18, labelWidth + 9), 1, accent);
}

function drawDesk(ctx, x, y, width, height, accent, screenOn = true) {
  // Cabinet, shadow, slab, edge, monitor, keyboard: all shapes stay on the 16-bit grid.
  rect(ctx, x + 5, y + height - 2, width - 1, 7, "#0e1522");
  rect(ctx, x + 9, y + height - 1, 7, 8, "#33415c");
  rect(ctx, x + width - 18, y + height - 1, 7, 8, "#33415c");
  rect(ctx, x, y + 9, width, height - 4, "#3b4964");
  rect(ctx, x + 2, y + 5, width - 4, height - 10, "#6a7891");
  rect(ctx, x + 4, y + 3, width - 8, 3, "#96a3b7");
  const monitorX = x + Math.round(width / 2) - 12;
  rect(ctx, monitorX + 8, y - 5, 8, 6, "#45516a");
  rect(ctx, monitorX, y - 27, 25, 22, "#0b111d");
  rect(ctx, monitorX + 2, y - 25, 21, 17, "#27334a");
  if (screenOn) {
    rect(ctx, monitorX + 4, y - 22, 11, 2, accent);
    rect(ctx, monitorX + 4, y - 18, 16, 2, "#8594ae");
    rect(ctx, monitorX + 4, y - 14, 8, 2, accent);
  }
  rect(ctx, x + 8, y + 8, width - 16, 2, "#b5c1d4");
  rect(ctx, x + 8, y + 12, Math.max(14, width - 30), 3, "#27334a");
  rect(ctx, x + width - 15, y + 11, 5, 5, accent);
}

function drawServerRacks(ctx, time) {
  const positions = [456, 492];
  for (const x of positions) {
    rect(ctx, x + 3, 140, 29, 8, "#0c121d");
    rect(ctx, x, 49, 31, 91, "#303d55");
    rect(ctx, x + 3, 52, 25, 85, "#111a2a");
    rect(ctx, x + 5, 55, 21, 4, "#465570");
    for (let row = 0; row < 5; row += 1) {
      const y = 62 + row * 14;
      rect(ctx, x + 5, y, 21, 10, row % 2 ? "#25334b" : "#202c42");
      rect(ctx, x + 8, y + 3, 10, 2, "#66748c");
      const pulse = Math.floor(time / 380 + row + x) % 3;
      rect(ctx, x + 21, y + 3, 2, 2, pulse === 0 ? COLOR.gold : COLOR.green);
    }
    rect(ctx, x + 2, 45, 27, 4, "#8190a8");
  }
  rect(ctx, 452, 149, 77, 2, COLOR.green);
}

// Concordance screen: one highlighted word fans out into two senses, the idea
// behind the lexical-ambiguity research.
function drawCorpusScreen(ctx) {
  rect(ctx, 92, 243, 34, 22, "#0b111d");
  rect(ctx, 94, 245, 30, 18, "#1c2942");
  rect(ctx, 96, 248, 6, 2, "#8594ae");
  rect(ctx, 104, 248, 6, 2, COLOR.gold);
  rect(ctx, 112, 248, 8, 2, "#8594ae");
  rect(ctx, 106, 250, 2, 3, COLOR.gold);
  rect(ctx, 100, 253, 14, 1, COLOR.gold);
  rect(ctx, 100, 253, 1, 3, COLOR.gold);
  rect(ctx, 113, 253, 1, 3, COLOR.gold);
  rect(ctx, 97, 256, 8, 3, COLOR.cyan);
  rect(ctx, 109, 256, 8, 3, COLOR.purple);
  rect(ctx, 106, 263, 8, 3, "#45516a");
}

// SDN board: a controller node above three switches, with packets travelling
// along the control links.
function drawSdnCabinet(ctx, time) {
  rect(ctx, 142, 264, 38, 3, "#0e1522");
  rect(ctx, 140, 228, 40, 36, "#303d55");
  rect(ctx, 143, 231, 34, 30, "#0f1726");
  rect(ctx, 145, 233, 30, 19, "#0b111d");
  rect(ctx, 158, 235, 6, 3, COLOR.purple);
  rect(ctx, 160, 238, 2, 3, "#66748c");
  rect(ctx, 150, 241, 22, 1, "#66748c");
  for (const x of [149, 169]) rect(ctx, x + 1, 242, 1, 3, "#66748c");
  rect(ctx, 160, 242, 2, 4, "#66748c");
  for (const x of [148, 158, 168]) rect(ctx, x, 245, 6, 3, COLOR.cyan);
  const packet = Math.floor(time / 130) % 22;
  rect(ctx, 150 + packet, 241, 2, 1, COLOR.green);
  for (let index = 0; index < 6; index += 1) {
    const on = Math.floor(time / 420 + index * 2) % 3 !== 0;
    rect(ctx, 146 + index * 5, 255, 3, 2, on ? COLOR.green : "#33415c");
  }
  rect(ctx, 145, 259, 30, 1, "#465570");
}

// VM Center console: a live-looking inventory list with power-state LEDs.
function drawVmConsole(ctx, time) {
  rect(ctx, 558, 112, 48, 3, "#0e1522");
  rect(ctx, 556, 70, 52, 42, "#485773");
  rect(ctx, 559, 73, 46, 33, "#0b111d");
  rect(ctx, 561, 75, 42, 4, COLOR.green);
  const widths = [28, 20, 34, 16];
  for (let row = 0; row < widths.length; row += 1) {
    const y = 82 + row * 5;
    const warning = row === 2;
    const blinking = row === 3 && Math.floor(time / 600) % 2 === 0;
    rect(ctx, 562, y, 3, 3, warning ? COLOR.gold : blinking ? "#59677e" : COLOR.green);
    rect(ctx, 568, y + 1, widths[row], 2, "#8897ad");
  }
  rect(ctx, 561, 107, 8, 3, COLOR.gold);
  rect(ctx, 572, 107, 8, 3, COLOR.green);
  rect(ctx, 583, 107, 8, 3, COLOR.purple);
}

function drawKiosk(ctx, x, y, width, accent) {
  rect(ctx, x + 4, y + 62, width + 10, 7, "#0e1522");
  rect(ctx, x + 10, y + 44, width - 3, 18, "#34415c");
  rect(ctx, x + 4, y + 3, width + 9, 43, "#4d5b75");
  rect(ctx, x + 7, y, width + 3, 43, "#697894");
  rect(ctx, x + 11, y + 4, width - 5, 29, "#0b111d");
  rect(ctx, x + 14, y + 7, width - 11, 23, "#1c2942");
  rect(ctx, x + 17, y + 10, 26, 3, accent);
  rect(ctx, x + 17, y + 16, width - 25, 2, "#c4cee0");
  rect(ctx, x + 17, y + 21, width - 31, 2, accent);
  rect(ctx, x + 14, y + 36, width - 12, 3, "#242f45");
  rect(ctx, x + 18, y + 38, 5, 2, COLOR.green);
  rect(ctx, x + 28, y + 38, 5, 2, COLOR.gold);
}

function drawPlant(ctx, x, y) {
  rect(ctx, x + 4, y + 14, 14, 10, "#765c44");
  rect(ctx, x + 2, y + 12, 18, 4, "#a67b54");
  rect(ctx, x + 9, y + 5, 4, 9, "#4d936d");
  rect(ctx, x + 3, y + 4, 8, 6, "#77c790");
  rect(ctx, x + 12, y, 8, 7, "#62a87c");
  rect(ctx, x + 15, y + 8, 7, 5, "#89d79c");
}

function drawTerminalObjects(ctx, time) {
  for (const room of ROOMS) drawRoomLabel(ctx, room);

  drawDesk(ctx, 48, 84, 88, 40, COLOR.purple, true);
  drawPlant(ctx, 153, 137);
  // A brass lamp and chair give the leadership office a different silhouette.
  rect(ctx, 146, 68, 10, 3, COLOR.gold);
  rect(ctx, 150, 71, 2, 16, "#b18c53");
  rect(ctx, 144, 87, 14, 3, "#d5b367");
  rect(ctx, 84, 130, 22, 8, "#27334a");
  rect(ctx, 88, 137, 3, 5, "#3b4964");
  rect(ctx, 99, 137, 3, 5, "#3b4964");

  drawDesk(ctx, 198, 55, 104, 50, COLOR.cyan, true);
  rect(ctx, 210, 119, 42, 3, "#8490a6");
  rect(ctx, 212, 122, 37, 4, "#34415c");
  rect(ctx, 265, 117, 20, 5, "#2b3750");
  rect(ctx, 283, 114, 3, 7, COLOR.cyan);

  drawServerRacks(ctx, time);
  drawVmConsole(ctx, time);

  // Corpus linguistics bench: a concordance screen, a microscope, and books.
  rect(ctx, 42, 265, 90, 42, "#4b5a70");
  rect(ctx, 46, 268, 82, 4, "#8390a6");
  rect(ctx, 49, 307, 7, 10, "#33415a");
  rect(ctx, 118, 307, 7, 10, "#33415a");
  rect(ctx, 46, 257, 16, 4, "#b9923f");
  rect(ctx, 48, 261, 14, 4, "#3a6780");
  rect(ctx, 68, 250, 5, 15, "#c6d0de");
  rect(ctx, 72, 250, 13, 4, "#c6d0de");
  rect(ctx, 81, 253, 4, 11, "#8b9bb2");
  rect(ctx, 65, 262, 20, 4, COLOR.gold);
  drawCorpusScreen(ctx);
  rect(ctx, 66, 276, 29, 3, "#c6d0de");
  rect(ctx, 67, 279, 2, 11, "#c6d0de");
  rect(ctx, 91, 279, 2, 11, "#c6d0de");

  drawSdnCabinet(ctx, time);

  drawKiosk(ctx, 286, 246, 104, COLOR.purple);
  // Stools and a floor power junction are small landmarks, not colliders.
  rect(ctx, 313, 319, 18, 5, "#38445d");
  rect(ctx, 320, 324, 4, 6, "#59677e");
  rect(ctx, 238, 300, 30, 15, "#131d2e");
  outline(ctx, 238, 300, 30, 15, "#465571", 1);
  rect(ctx, 243, 305, 20, 2, COLOR.cyan);
  rect(ctx, 243, 309, 11, 2, COLOR.purple);

  // Communication wall console and a distinct email indicator.
  rect(ctx, 526, 253, 70, 44, "#485773");
  rect(ctx, 530, 256, 62, 37, "#687891");
  rect(ctx, 535, 260, 52, 22, "#0b111d");
  rect(ctx, 538, 263, 46, 16, "#1b2940");
  rect(ctx, 541, 266, 39, 2, COLOR.cyan);
  rect(ctx, 541, 271, 28, 2, "#9eabc0");
  rect(ctx, 541, 276, 34, 2, COLOR.cyan);
  rect(ctx, 542, 285, 8, 4, COLOR.gold);
  rect(ctx, 554, 285, 8, 4, COLOR.green);
  rect(ctx, 566, 285, 8, 4, COLOR.purple);
  const blink = Math.floor(time / 600) % 2 === 0;
  rect(ctx, 577, 261, 4, 4, blink ? COLOR.green : "#43604c");

  // Floor lamps finish the corners of each room.
  for (const x of [34, 168, 436, 604]) {
    rect(ctx, x, 354, 4, 10, "#c3a967");
    rect(ctx, x - 3, 364, 10, 3, "#584a37");
    rect(ctx, x - 5, 345, 14, 2, "#6e6149");
  }
}

const KEY_E = Object.freeze(["111", "100", "110", "100", "111"]);

function drawFocusFrame(ctx, target, time, reducedMotion) {
  // Gold corner brackets around the object that E / Enter will use.
  const bright = reducedMotion || Math.floor(time / 320) % 2 === 0;
  const color = bright ? COLOR.gold : "#c9a64e";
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
  const color = ACCENT[station.accent] ?? COLOR.purple;
  const { target } = station;
  const x = Math.round(target.x + target.width / 2);
  const baseY = Math.max(target.y + 14, 44);
  if (selected) {
    drawFocusFrame(ctx, target, time, reducedMotion);
    // A keycap shows which key will use the object.
    const keyTop = baseY - 30 - (pulse ? 2 : 0);
    rect(ctx, x - 6, keyTop + 1, 12, 12, "#0b111d");
    rect(ctx, x - 5, keyTop, 10, 11, COLOR.gold);
    rect(ctx, x - 4, keyTop + 1, 8, 8, "#101724");
    KEY_E.forEach((line, row) => {
      for (let column = 0; column < line.length; column += 1) {
        if (line[column] === "1") rect(ctx, x - 2 + column, keyTop + 2 + row, 1, 1, COLOR.white);
      }
    });
    return;
  }
  const y = baseY - 16;
  rect(ctx, x - 4, y - 2, 8, 1, "#71809a");
  rect(ctx, x - 5, y - 1, 10, 7, color);
  rect(ctx, x - 3, y + 1, 6, 3, "#101724");
  if (visited) {
    // Check mark: this file has already been opened.
    // White on the dark screen stays visible on every marker colour.
    rect(ctx, x - 2, y + 2, 1, 1, COLOR.white);
    rect(ctx, x - 1, y + 3, 1, 1, COLOR.white);
    rect(ctx, x, y + 2, 1, 1, COLOR.white);
    rect(ctx, x + 1, y + 1, 1, 1, COLOR.white);
  } else {
    rect(ctx, x - 1, y + 2, 2, 1, color);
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
    rect(ctx, x, y, size, size, `rgba(170, 184, 208, ${alpha})`);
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
});
const TAG_TEXT = "DANIAL";
const TAG_TEXT_WIDTH = [...TAG_TEXT].reduce((total, letter) => total + TAG_GLYPHS[letter][0].length + 1, -1);
const TAG_WIDTH = TAG_TEXT_WIDTH + 6;

function drawNameTag(ctx, player) {
  const left = Math.round(player.x + 7 - TAG_WIDTH / 2);
  const top = Math.round(player.y) - 19;
  rect(ctx, left, top, TAG_WIDTH, 9, "rgba(11, 17, 29, .85)");
  rect(ctx, left, top + 8, TAG_WIDTH, 1, COLOR.green);
  let cursor = left + 3;
  for (const letter of TAG_TEXT) {
    const glyph = TAG_GLYPHS[letter];
    glyph.forEach((line, row) => {
      for (let column = 0; column < line.length; column += 1) {
        if (line[column] === "1") rect(ctx, cursor + column, top + 2 + row, 1, 1, COLOR.white);
      }
    });
    cursor += glyph[0].length + 1;
  }
}

function drawPlayer(ctx, player, time, reducedMotion) {
  if (!reducedMotion) drawDust(ctx, player, time);
  drawPlayerSprite(ctx, player, time, reducedMotion);
  drawNameTag(ctx, player);
}

function drawProgress(ctx, visitedCount, total) {
  const done = visitedCount >= total;
  text(ctx, `FILES ${visitedCount}/${total}`, 24, 4, done ? COLOR.gold : COLOR.white, 8);
  for (let index = 0; index < total; index += 1) {
    rect(ctx, 92 + index * 8, 6, 5, 5, index < visitedCount ? (done ? COLOR.gold : COLOR.green) : "#111827");
  }
}

export function renderWorld(ctx, player, nearby, time = 0, reducedMotion = false, visited = new Set()) {
  if (!ctx) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  rect(ctx, 0, 0, WORLD.width, WORLD.height, COLOR.ink);
  drawFloor(ctx);
  drawWalls(ctx);
  drawInteriorWalls(ctx);
  drawDoors(ctx, reducedMotion ? 0 : time);
  drawTerminalObjects(ctx, reducedMotion ? 0 : time);
  for (const station of INTERACTABLES) {
    drawStationMarker(ctx, station, nearby, time, reducedMotion, visited.has(station.panel));
  }
  drawProgress(ctx, PANEL_IDS.filter((id) => visited.has(id)).length, PANEL_IDS.length);
  drawPlayer(ctx, player, time, reducedMotion);
  ctx.restore();
}
