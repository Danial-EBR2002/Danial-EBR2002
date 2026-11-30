import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  BACK_WALL,
  CORRIDOR,
  DOORS,
  INTERACTABLES,
  INTERACT_REACH,
  PANEL_IDS,
  PONG_ARCADE,
  PLAYER_SIZE,
  ROOMS,
  SCENERY,
  SCENERY_SOLIDS,
  SIGN_ADVANCE,
  SOLID_OBJECTS,
  SPAWN,
  WALLS,
  WORLD,
  createPlayerState,
  actionAt,
  findNearbyAction,
  findNearbyInteractable,
  stationAt,
  stepPlayer,
} from "../src/world.js";
import { PANELS, PROJECTS } from "../src/portfolio-data.js";
import { createDanial, danialAction } from "../src/danial.js";

function walk(start, direction, frames = 40) {
  let player = start;
  for (let frame = 0; frame < frames; frame += 1) {
    player = stepPlayer(player, direction, 50);
  }
  return player;
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y;
}

function inside(inner, outer) {
  return inner.x >= outer.x && inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
}

// The movement bounds enforced by stepPlayer (kept in sync with SAFE_BOUNDS).
const SAFE = { left: 26, top: 30, right: WORLD.width - 26, bottom: WORLD.height - 28 };
const ALL_SOLIDS = [...SOLID_OBJECTS, ...SCENERY_SOLIDS, ...WALLS];

function standable(x, y) {
  const box = { x, y, ...PLAYER_SIZE };
  return x >= SAFE.left && y >= SAFE.top && x + PLAYER_SIZE.width <= SAFE.right &&
    y + PLAYER_SIZE.height <= SAFE.bottom && !ALL_SOLIDS.some((solid) => overlaps(box, solid));
}

// Breadth-first search over the positions a player can actually reach.
function explore(start = createPlayerState()) {
  const directions = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
  const queue = [start];
  const stateKey = (player) => `${player.x.toFixed(1)},${player.y.toFixed(1)}`;
  const seen = new Set([stateKey(start)]);
  for (let index = 0; index < queue.length; index += 1) {
    for (const direction of directions) {
      const next = stepPlayer(queue[index], direction, 50);
      const key = stateKey(next);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push(next);
      }
    }
  }
  return queue;
}

test("player remains inside every map boundary", () => {
  const edges = [
    { start: createPlayerState(26, 340), direction: { x: -1, y: 0 } },
    { start: createPlayerState(590, 186), direction: { x: 1, y: 0 } },
    { start: createPlayerState(320, 60), direction: { x: 0, y: -1 } },
    { start: createPlayerState(260, 300), direction: { x: 0, y: 1 } },
  ];

  for (const { start, direction } of edges) {
    assert.ok(standable(start.x, start.y), "edge test starts on open floor");
    const player = walk(start, direction, 60);
    assert.ok(player.x >= 26 && player.y >= 30);
    assert.ok(player.x + PLAYER_SIZE.width <= SAFE.right);
    assert.ok(player.y + PLAYER_SIZE.height <= SAFE.bottom);
  }
});

test("player cannot move through the CSIO desk", () => {
  const desk = SOLID_OBJECTS.find((solid) => solid.id === "csio-desk");
  const start = createPlayerState(26, 62);
  assert.ok(standable(start.x, start.y), "starts on open floor beside the desk");
  const player = walk(start, { x: 1, y: 0 }, 20);
  assert.ok(player.x > start.x, "the player did move");
  assert.ok(player.x + PLAYER_SIZE.width <= desk.x);
});

test("movement works in all four directions", () => {
  const cases = [
    { direction: { x: 0, y: -1 }, facing: "up", axis: "y", sign: -1 },
    { direction: { x: 0, y: 1 }, facing: "down", axis: "y", sign: 1 },
    { direction: { x: -1, y: 0 }, facing: "left", axis: "x", sign: -1 },
    { direction: { x: 1, y: 0 }, facing: "right", axis: "x", sign: 1 },
  ];

  for (const { direction, facing, axis, sign } of cases) {
    const start = createPlayerState();
    const moved = stepPlayer(start, direction, 50);
    assert.equal(Math.sign(moved[axis] - start[axis]), sign, `${facing} should move on the expected axis`);
    assert.equal(moved.direction, facing);
    assert.equal(moved.moving, true);
  }
});

test("diagonal movement is normalized", () => {
  const start = createPlayerState();
  const moved = stepPlayer(start, { x: 1, y: -1 }, 50);
  const distance = Math.hypot(moved.x - start.x, moved.y - start.y);
  assert.ok(Math.abs(distance - 5.6) < 0.001);
  assert.equal(moved.direction, "up");
});

test("the player spawns in the open corridor", () => {
  const spawnBox = { ...SPAWN, ...PLAYER_SIZE };
  assert.ok(spawnBox.y >= CORRIDOR.y && spawnBox.y + spawnBox.height <= CORRIDOR.y + CORRIDOR.height);
  assert.ok(standable(SPAWN.x, SPAWN.y));
  assert.equal(findNearbyInteractable(createPlayerState()), null);
});

test("walls and solid objects fit the map and never overlap each other", () => {
  for (const wall of WALLS) {
    assert.ok(wall.width > 0 && wall.height > 0, "wall has a positive size");
    assert.ok(wall.x >= 16 && wall.y >= 16 && wall.x + wall.width <= WORLD.width - 16 && wall.y + wall.height <= WORLD.height - 16);
  }
  for (const solid of SOLID_OBJECTS) {
    for (const wall of WALLS) assert.ok(!overlaps(solid, wall), "an object is embedded in a wall");
    assert.ok(ROOMS.some((room) => inside(solid, room)), `${solid.id} fits inside a room`);
    for (const other of SOLID_OBJECTS) if (other !== solid) assert.ok(!overlaps(solid, other), `${solid.id} overlaps ${other.id}`);
  }
  for (const room of ROOMS) {
    for (const wall of WALLS) assert.ok(!overlaps(room, wall), `${room.id} contains a wall`);
  }
});

test("doorways are wide enough to walk through and each room has one", () => {
  assert.equal(DOORS.length, ROOMS.length);
  for (const room of ROOMS) {
    assert.equal(DOORS.filter((door) => door.room === room.id).length, 1, `${room.id} needs exactly one door`);
  }
  for (const door of DOORS) {
    assert.ok(door.width >= PLAYER_SIZE.width + 16, "door leaves room to turn");
    assert.ok(!WALLS.some((wall) => overlaps(door, wall)), "a door is blocked by a wall");
  }
});

test("interior walls stop the player", () => {
  const wall = WALLS.find((segment) => segment.width > segment.height && segment.y < CORRIDOR.y);
  const up = walk(createPlayerState(wall.x + 20, CORRIDOR.y + 2), { x: 0, y: -1 }, 20);
  assert.ok(up.y >= wall.y + wall.height, "cannot pass up through the wall");

  const divider = WALLS.find((segment) => segment.height > segment.width && segment.y < CORRIDOR.y);
  const startX = divider.x - PLAYER_SIZE.width - 20;
  const startY = 100;
  assert.ok(standable(startX, startY), "divider test starts on open floor");
  const right = walk(createPlayerState(startX, startY), { x: 1, y: 0 }, 20);
  assert.ok(right.x + PLAYER_SIZE.width <= divider.x, "cannot pass sideways through the divider");
});

test("every room can be entered through its door and every station can be used", () => {
  const positions = explore();
  for (const room of ROOMS) {
    assert.ok(positions.some((player) =>
      player.x >= room.x && player.x + PLAYER_SIZE.width <= room.x + room.width &&
      player.y >= room.y && player.y + PLAYER_SIZE.height <= room.y + room.height), `${room.id} is reachable`);
  }

  const usable = new Set();
  for (const player of positions) {
    for (const direction of ["up", "down", "left", "right"]) {
      const station = findNearbyInteractable({ ...player, direction });
      if (station) usable.add(station.id);
    }
  }
  assert.deepEqual([...usable].sort(), INTERACTABLES.map((station) => station.id).sort());
});

test("stations map to portfolio files and topics that exist", () => {
  // The readable archive lives in index.html or, once the game owns the
  // homepage, in portfolio.html: topics only have to exist in one of them.
  const pages = ["../index.html", "../portfolio.html"]
    .filter((path) => existsSync(new URL(path, import.meta.url)))
    .map((path) => readFileSync(new URL(path, import.meta.url), "utf8"));
  const anyPage = (needle) => pages.some((html) => html.includes(needle));
  for (const station of INTERACTABLES) {
    assert.equal(PANELS[station.panel]?.sectionId, station.panel, `${station.id} opens a real panel`);
    assert.ok(anyPage(`id="${station.panel}"`), `${station.panel} section exists`);
    if (station.focus) {
      const inPage = anyPage(`data-focus="${station.focus}"`);
      const inProjects = PROJECTS.some((project) => project.focus === station.focus);
      assert.ok(inPage || inProjects, `topic ${station.focus} exists in ${station.panel}`);
    }
  }
  assert.deepEqual([...PANEL_IDS].sort(), [...new Set(INTERACTABLES.map((station) => station.panel))].sort());
  // The two research objects and the VM Center console deep-link into shared files.
  assert.equal(INTERACTABLES.filter((station) => station.panel === "research-lab").length, 2);
  assert.ok(INTERACTABLES.some((station) => station.id === "vm-center-console" && station.panel === "quest-log"));
});

test("an object must be touched to be used, and walls block use", () => {
  const desk = INTERACTABLES.find((station) => station.id === "csio-desk");
  const standingBelow = createPlayerState(80, 112);
  assert.ok(standable(standingBelow.x, standingBelow.y));
  assert.equal(findNearbyInteractable({ ...standingBelow, direction: "up" })?.id, desk.id);

  const farAway = createPlayerState(80, 112 + INTERACT_REACH + 20);
  assert.equal(findNearbyInteractable(farAway), null);

  // Corridor positions sit just outside the rooms: nothing should trigger.
  for (let x = SAFE.left; x <= SAFE.right - PLAYER_SIZE.width; x += 4) {
    for (const direction of ["up", "down"]) {
      for (const y of [CORRIDOR.y, CORRIDOR.y + 2, CORRIDOR.y + CORRIDOR.height - PLAYER_SIZE.height]) {
        const player = { ...createPlayerState(x, y), direction };
        assert.equal(findNearbyInteractable(player), null, `corridor x=${x} y=${y} triggered a station`);
      }
    }
  }
});

test("when two objects are in reach the one the player faces wins", () => {
  const bench = INTERACTABLES.find((station) => station.id === "corpus-bench");
  const cabinet = INTERACTABLES.find((station) => station.id === "sdn-cabinet");
  // Squeezed between the bench and the cabinet, touching both.
  const player = createPlayerState(126, 252);
  assert.ok(standable(player.x, player.y), "the squeeze position is real floor");
  assert.equal(findNearbyInteractable({ ...player, direction: "left" })?.id, bench.id);
  assert.equal(findNearbyInteractable({ ...player, direction: "right" })?.id, cabinet.id);
});

test("clicking an object resolves to its station", () => {
  for (const station of INTERACTABLES) {
    const { target } = station;
    const hit = stationAt(target.x + target.width / 2, target.y + target.height / 2);
    assert.ok(hit, `${station.id} has a clickable centre`);
  }
  assert.equal(stationAt(SPAWN.x, SPAWN.y), null);
});

// ---- scenery: the studio's set dressing shares one data source with the art ----

const SOLID_KINDS = ["bookshelf", "plant", "lamp", "armchair", "sofa", "table", "cabinet", "cart", "printer", "chest", "stool", "chair"];
const WALL_KINDS = ["window", "frame", "board", "clock", "sconce", "screens"];
const FLOOR_KINDS = ["rug", "light"];

test("scenery data is frozen, uniquely named and assigned to real rooms", () => {
  assert.ok(Object.isFrozen(SCENERY) && Object.isFrozen(SCENERY_SOLIDS));
  assert.equal(new Set(SCENERY.map((item) => item.id)).size, SCENERY.length, "scenery ids are unique");
  const roomIds = new Set([...ROOMS.map((room) => room.id), "corridor"]);
  for (const item of SCENERY) {
    assert.ok(Object.isFrozen(item), `${item.id} is frozen`);
    assert.ok(roomIds.has(item.room), `${item.id} names a real room`);
    assert.ok(Number.isInteger(item.x + item.y + item.width + item.height), `${item.id} sits on the pixel grid`);
    assert.ok(item.width > 0 && item.height > 0);
    assert.ok(["floor", "wall", "prop"].includes(item.layer), `${item.id} has a layer`);
  }
  for (const room of ROOMS) {
    const kinds = new Set(SCENERY.filter((item) => item.room === room.id).map((item) => item.kind));
    for (const kind of ["bookshelf", "plant"]) assert.ok(kinds.has(kind), `${room.id} has a ${kind}`);
  }
  assert.ok(SCENERY.filter((item) => item.kind === "plant").length >= 10, "many potted plants");
  assert.ok(SCENERY.filter((item) => item.kind === "window").length >= 4, "several windows");
  assert.ok(SCENERY.filter((item) => item.kind === "bookshelf").length >= 6, "bookshelves in most rooms");
  assert.ok(SCENERY.filter((item) => item.kind === "rug").length >= 8, "woven rugs");
  assert.ok(SCENERY.filter((item) => item.kind === "lamp" || item.variant === "lamp").length >= 4, "lamps");
});

test("substantive props have collision footprints; floor and wall art never collide", () => {
  for (const item of SCENERY) {
    if (item.layer === "prop") {
      assert.ok(SOLID_KINDS.includes(item.kind), `${item.id} is a known prop kind`);
      assert.ok(item.solid, `${item.id} needs a collision footprint`);
      assert.ok(inside(item.solid, item), `${item.id} footprint lies inside its sprite box`);
      assert.ok(SCENERY_SOLIDS.includes(item.solid), `${item.id} footprint is a collider`);
    } else {
      assert.equal(item.solid, null, `${item.id} must be walkable`);
      assert.ok((item.layer === "wall" ? WALL_KINDS : FLOOR_KINDS).includes(item.kind), `${item.id} kind fits its layer`);
    }
  }
  for (const kind of SOLID_KINDS) assert.ok(SCENERY.some((item) => item.kind === kind), `a ${kind} is placed`);
});

test("scenery footprints stay in their rooms and never overlap anything solid", () => {
  const rooms = new Map(ROOMS.map((room) => [room.id, room]));
  const props = SCENERY.filter((item) => item.solid);
  for (const item of props) {
    assert.ok(inside(item.solid, rooms.get(item.room)), `${item.id} footprint is inside ${item.room}`);
    for (const wall of WALLS) assert.ok(!overlaps(item.solid, wall), `${item.id} is embedded in a wall`);
    for (const door of DOORS) assert.ok(!overlaps(item.solid, door), `${item.id} blocks a doorway`);
    for (const object of SOLID_OBJECTS) assert.ok(!overlaps(item.solid, object), `${item.id} overlaps ${object.id}`);
  }
  props.forEach((item, index) => {
    for (const other of props.slice(index + 1)) {
      assert.ok(!overlaps(item.solid, other.solid), `${item.id} overlaps ${other.id}`);
    }
  });
});

test("every doorway has a clear landing on both sides", () => {
  for (const door of DOORS) {
    const above = door.y < CORRIDOR.y;
    const landing = {
      x: door.x, width: door.width, height: PLAYER_SIZE.height + 4,
      y: above ? door.y - PLAYER_SIZE.height - 4 : door.y + door.height,
    };
    for (const solid of [...SOLID_OBJECTS, ...SCENERY_SOLIDS]) {
      assert.ok(!overlaps(landing, solid), `${door.room} doorway landing is obstructed`);
    }
  }
});

test("a prop's drawn box never covers a station target it does not belong to", () => {
  for (const item of SCENERY.filter((entry) => entry.layer === "prop")) {
    for (const station of INTERACTABLES) {
      const footprintHit = overlaps(item.solid, station.target);
      // The only allowed overlap is a chair tucked under its own desk.
      if (footprintHit) assert.equal(item.id, "eng-chair", `${item.id} sits inside ${station.id}'s target`);
    }
  }
});

test("wall hangings sit on wall faces, clear of doors, signs and each other", () => {
  const faces = [BACK_WALL, ...WALLS.filter((wall) => wall.width > wall.height)];
  const hangings = SCENERY.filter((item) => item.layer === "wall");
  for (const item of hangings) {
    assert.ok(faces.some((face) => inside(item, face)), `${item.id} hangs on a wall face`);
    for (const door of DOORS) assert.ok(!overlaps(item, door), `${item.id} overlaps a doorway`);
  }
  hangings.forEach((item, index) => {
    for (const other of hangings.slice(index + 1)) assert.ok(!overlaps(item, other), `${item.id} overlaps ${other.id}`);
  });
  for (const room of ROOMS) {
    const { sign } = room;
    assert.equal(sign.width, room.title.length * SIGN_ADVANCE + 7, `${room.id} sign fits its bitmap title`);
    assert.ok(faces.some((face) => inside(sign, face)), `${room.id} sign hangs on a wall face`);
    for (const door of DOORS) assert.ok(!overlaps(sign, door), `${room.id} sign overlaps a doorway`);
    for (const item of hangings) assert.ok(!overlaps(sign, item), `${room.id} sign overlaps ${item.id}`);
    // A sign never hides behind furniture: no prop sprite or station art reaches it.
    for (const item of SCENERY.filter((entry) => entry.layer === "prop")) {
      assert.ok(!overlaps(sign, item), `${room.id} sign is covered by ${item.id}`);
    }
    for (const station of INTERACTABLES) assert.ok(!overlaps(sign, station.target), `${room.id} sign overlaps ${station.id}`);
  }
});

test("props block the player like real furniture", () => {
  let checked = 0;
  for (const item of SCENERY.filter((entry) => entry.solid)) {
    const { solid } = item;
    const midY = Math.max(SAFE.top, Math.min(solid.y + Math.floor(solid.height / 2) - 13, SAFE.bottom - PLAYER_SIZE.height));
    const midX = solid.x + Math.floor(solid.width / 2) - 7;
    // Approach from all four sides wherever the floor is open.
    const sides = [
      { x: solid.x - PLAYER_SIZE.width - 6, y: midY, direction: { x: 1, y: 0 }, edge: (player) => player.x + PLAYER_SIZE.width <= solid.x },
      { x: solid.x + solid.width + 6, y: midY, direction: { x: -1, y: 0 }, edge: (player) => player.x >= solid.x + solid.width },
      { x: midX, y: solid.y - PLAYER_SIZE.height - 6, direction: { x: 0, y: 1 }, edge: (player) => player.y + PLAYER_SIZE.height <= solid.y },
      { x: midX, y: solid.y + solid.height + 6, direction: { x: 0, y: -1 }, edge: (player) => player.y >= solid.y + solid.height },
    ];
    for (const side of sides) {
      if (!standable(side.x, side.y)) continue;
      const player = walk(createPlayerState(side.x, side.y), side.direction, 12);
      assert.ok(side.edge(player), `${item.id} stopped the player`);
      checked += 1;
    }
  }
  assert.ok(checked >= 40, `only ${checked} prop collisions could be exercised`);
});

test("the corridor stays walkable end to end around wall art", () => {
  const start = createPlayerState(SAFE.left, CORRIDOR.y + 6);
  assert.ok(standable(start.x, start.y));
  const end = walk(start, { x: 1, y: 0 }, 400);
  assert.ok(end.x + PLAYER_SIZE.width >= SAFE.right - 6, "reached the east end of the corridor");
  assert.equal(WORLD.width, 832);
  assert.equal(WORLD.height, 400);
});

test("the seventh room contains a reachable gaming setup and bed, not extra portfolio files", () => {
  assert.equal(ROOMS.length, 7);
  const bedroom = ROOMS.find((room) => room.id === "bedroom");
  assert.ok(bedroom);
  for (const id of ["gaming-desk", "bedroom-bed"]) {
    assert.ok(inside(SOLID_OBJECTS.find((solid) => solid.id === id), bedroom));
    assert.ok(!INTERACTABLES.some((station) => station.id === id));
  }
  assert.equal(PANEL_IDS.length, 6);
});

test("Pong uses the gaming desk and remains reachable beside awake or sleeping Danial", () => {
  assert.equal(PONG_ARCADE.footprint, SOLID_OBJECTS.find((solid) => solid.id === "gaming-desk"));
  assert.equal(PONG_ARCADE.kind, "arcade");
  assert.equal(PONG_ARCADE.label, "Bedroom PC");
  assert.equal(PONG_ARCADE.actionLabel, "Play Pong on PC");
  assert.equal(PONG_ARCADE.panel, undefined);
  const target = PONG_ARCADE.target;
  assert.equal(actionAt(target.x + 15, target.y + 8), PONG_ARCADE);
  assert.equal(findNearbyAction(createPlayerState(701, 179)), null, "cannot use a desk through the room wall");
  const positions = explore();
  for (const hour of [1, 3, 11]) {
    const npc = danialAction(createDanial(new Date(2026, 0, 15, hour)));
    assert.ok(positions.some((player) => !overlaps({ ...player, ...PLAYER_SIZE }, npc.target)
      && ["up", "down", "left", "right"].some((direction) =>
        findNearbyAction({ ...player, direction }, [npc])?.id === PONG_ARCADE.id)), `arcade reachable at ${hour}:00`);
  }
  assert.equal(PANEL_IDS.length, 6);
});
