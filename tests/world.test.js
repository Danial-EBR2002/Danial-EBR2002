import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CORRIDOR,
  DOORS,
  INTERACTABLES,
  INTERACT_REACH,
  PANEL_IDS,
  PLAYER_SIZE,
  ROOMS,
  SOLID_OBJECTS,
  SPAWN,
  WALLS,
  createPlayerState,
  findNearbyInteractable,
  stationAt,
  stepPlayer,
} from "../src/world.js";
import { PANELS, PROJECTS } from "../src/portfolio-data.js";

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
    { start: createPlayerState(590, 340), direction: { x: 1, y: 0 } },
    { start: createPlayerState(320, 60), direction: { x: 0, y: -1 } },
    { start: createPlayerState(260, 300), direction: { x: 0, y: 1 } },
  ];

  for (const { start, direction } of edges) {
    const player = walk(start, direction, 60);
    assert.ok(player.x >= 26 && player.y >= 30);
    assert.ok(player.x + PLAYER_SIZE.width <= 614);
    assert.ok(player.y + PLAYER_SIZE.height <= 372);
  }
});

test("player cannot move through the CSIO desk", () => {
  const player = walk(createPlayerState(30, 94), { x: 1, y: 0 }, 20);
  assert.ok(player.x + PLAYER_SIZE.width <= 48);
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
  assert.equal(findNearbyInteractable(createPlayerState()), null);
});

test("walls and solid objects fit the map and never overlap each other", () => {
  for (const wall of WALLS) {
    assert.ok(wall.width > 0 && wall.height > 0, "wall has a positive size");
    assert.ok(wall.x >= 16 && wall.y >= 16 && wall.x + wall.width <= 624 && wall.y + wall.height <= 384);
  }
  for (const solid of SOLID_OBJECTS) {
    for (const wall of WALLS) assert.ok(!overlaps(solid, wall), "an object is embedded in a wall");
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
  const right = walk(createPlayerState(divider.x - PLAYER_SIZE.width - 20, 100), { x: 1, y: 0 }, 20);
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
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const station of INTERACTABLES) {
    assert.equal(PANELS[station.panel]?.sectionId, station.panel, `${station.id} opens a real panel`);
    assert.ok(page.includes(`id="${station.panel}"`), `${station.panel} section exists`);
    if (station.focus) {
      const inPage = page.includes(`data-focus="${station.focus}"`);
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
  const standingBelow = createPlayerState(80, 124);
  assert.equal(findNearbyInteractable({ ...standingBelow, direction: "up" })?.id, desk.id);

  const farAway = createPlayerState(80, 124 + INTERACT_REACH + 20);
  assert.equal(findNearbyInteractable(farAway), null);

  // Corridor positions sit just outside the rooms: nothing should trigger.
  for (let x = 30; x <= 590; x += 4) {
    for (const direction of ["up", "down"]) {
      const player = { ...createPlayerState(x, CORRIDOR.y + 2), direction };
      assert.equal(findNearbyInteractable(player), null, `corridor x=${x} triggered a station`);
    }
  }
});

test("when two objects are in reach the one the player faces wins", () => {
  const bench = INTERACTABLES.find((station) => station.id === "corpus-bench");
  const cabinet = INTERACTABLES.find((station) => station.id === "sdn-cabinet");
  // Squeezed between the bench and the cabinet, touching both.
  const player = createPlayerState(126, 232);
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
