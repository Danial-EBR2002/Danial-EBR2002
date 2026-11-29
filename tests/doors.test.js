import test from "node:test";
import assert from "node:assert/strict";
import { CORRIDOR, DOORS, PLAYER_SIZE, MAX_FRAME_MS, createPlayerState, stepPlayer } from "../src/world.js";
import {
  DOOR_OPEN_MS, DOOR_HOLD_MS, DOOR_PASSABLE_OPENNESS, createDoorStates, normalizeDoorStates,
  advanceDoors, stepThroughDoors, doorPanelRects,
} from "../src/doors.js";

const STEP = MAX_FRAME_MS;
const isTop = (door) => door.y < CORRIDOR.y;
const centeredX = (door) => door.x + (door.width - PLAYER_SIZE.width) / 2;
// Corridor-side spot, 8px (<= 12) from the door footprint, centred in the doorway.
const corridorSpot = (door) => ({ x: centeredX(door), y: isTop(door) ? door.y + door.height + 8 : door.y - PLAYER_SIZE.height - 8 });
const roomSpot = (door) => ({ x: centeredX(door), y: isTop(door) ? door.y - PLAYER_SIZE.height - 4 : door.y + door.height + 4 });
const player = (spot, extra = {}) => ({ ...createPlayerState(spot.x, spot.y), ...extra });
const doorBox = (p) => ({ x: p.x, y: p.y, width: PLAYER_SIZE.width, height: PLAYER_SIZE.height });
const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const openStates = () => createDoorStates().map((state) => ({ ...state, openness: 1, holdMs: DOOR_HOLD_MS }));
const closedStates = () => createDoorStates();
const intoRoom = (door) => ({ x: 0, y: isTop(door) ? -1 : 1 });
const outOfRoom = (door) => ({ x: 0, y: isTop(door) ? 1 : -1 });

function run(states, actors, totalMs, stepMs = STEP, reduced = false) {
  let current = states;
  for (let elapsed = 0; elapsed < totalMs; elapsed += stepMs) current = advanceDoors(current, actors, stepMs, reduced);
  return current;
}

test("createDoorStates returns one closed entry per DOORS descriptor", () => {
  const states = createDoorStates();
  assert.equal(states.length, DOORS.length);
  assert.equal(DOORS.length, 7);
  states.forEach((state, index) => assert.deepEqual(state, { room: DOORS[index].room, openness: 0, holdMs: 0 }));
  assert.ok(DOOR_OPEN_MS > 200 && DOOR_OPEN_MS < 400);
  assert.notEqual(createDoorStates()[0], createDoorStates()[0]);
});

for (const [index, door] of DOORS.entries()) {
  test(`${door.room} door: opens gradually when approached from either side and gates entry while closed`, () => {
    for (const spot of [corridorSpot(door), roomSpot(door)]) {
      const actor = player(spot);
      const before = closedStates();
      const first = advanceDoors(before, [actor], STEP);
      assert.equal(before[index].openness, 0, "input is not mutated");
      assert.ok(first[index].openness > 0 && first[index].openness < 0.5, "starts opening");
      // The 40px corridor is shorter than a player plus two reaches, so doors sharing the same x-span (command/research) both react.
      first.forEach((state, other) => {
        const sameSpan = DOORS[other].x < door.x + door.width && DOORS[other].x + DOORS[other].width > door.x;
        if (other !== index && !sameSpan) assert.equal(state.openness, 0, "unrelated doors stay shut");
      });
      const done = run(closedStates(), [actor], DOOR_OPEN_MS + STEP);
      assert.equal(done[index].openness, 1);
      assert.equal(done[index].holdMs, DOOR_HOLD_MS);
    }
    // Entry is refused until the door is fully open.
    let walker = player(corridorSpot(door));
    for (let i = 0; i < 30; i += 1) walker = stepThroughDoors(walker, intoRoom(door), STEP, closedStates());
    assert.equal(overlaps(doorBox(walker), door), false, "never enters a closed door");
    assert.equal(walker.direction, isTop(door) ? "up" : "down", "direction updates on blocked attempts");
    const stuck = stepThroughDoors(walker, intoRoom(door), STEP, closedStates());
    assert.equal(stuck.x, walker.x);
    assert.equal(stuck.y, walker.y);
    assert.equal(stuck.moving, false);
  });

  test(`${door.room} door: open door allows ordinary walking into the room and back`, () => {
    let walker = player(corridorSpot(door));
    const states = openStates();
    const start = { x: walker.x, y: walker.y };
    for (let i = 0; i < 60; i += 1) walker = stepThroughDoors(walker, intoRoom(door), STEP, states);
    const inside = isTop(door) ? walker.y + PLAYER_SIZE.height <= door.y : walker.y >= door.y + door.height;
    assert.ok(inside, "player ended inside the room");
    assert.equal(walker.x, start.x);
    for (let i = 0; i < 60; i += 1) walker = stepThroughDoors(walker, outOfRoom(door), STEP, states);
    const corridorSide = isTop(door) ? walker.y >= door.y + door.height : walker.y + PLAYER_SIZE.height <= door.y;
    assert.ok(corridorSide, "player came back to the corridor");
  });

  test(`${door.room} door: cannot cross a closed door from the room side or at ${DOOR_PASSABLE_OPENNESS - 0.01}`, () => {
    let walker = player(roomSpot(door));
    for (let i = 0; i < 40; i += 1) walker = stepThroughDoors(walker, outOfRoom(door), STEP, closedStates());
    assert.equal(overlaps(doorBox(walker), door), false);
    const almost = closedStates().map((state) => ({ ...state, openness: DOOR_PASSABLE_OPENNESS - 0.01 }));
    walker = player(corridorSpot(door));
    for (let i = 0; i < 40; i += 1) walker = stepThroughDoors(walker, intoRoom(door), STEP, almost);
    assert.equal(overlaps(doorBox(walker), door), false);
    const barelyOpen = closedStates().map((state) => ({ ...state, openness: DOOR_PASSABLE_OPENNESS }));
    walker = player(corridorSpot(door));
    for (let i = 0; i < 40; i += 1) walker = stepThroughDoors(walker, intoRoom(door), STEP, barelyOpen);
    assert.equal(overlaps(doorBox(walker), door) || (isTop(door) ? walker.y < door.y : walker.y > door.y), true);
  });

  test(`${door.room} door: diagonal input cannot slip through the closed door`, () => {
    for (const dx of [-1, 1]) {
      let walker = player(corridorSpot(door));
      // Hug the door from the corridor with the whole box, then push diagonally.
      for (let i = 0; i < 60; i += 1) {
        walker = stepThroughDoors(walker, { x: dx * 0.4, y: intoRoom(door).y }, STEP, closedStates());
        assert.equal(overlaps(doorBox(walker), door), false, `step ${i}`);
      }
      assert.notEqual(walker.x, corridorSpot(door).x, "slid sideways instead of freezing");
    }
  });

  test(`${door.room} door: an actor whose box straddles the doorway edge counts, one beside it does not`, () => {
    const spot = corridorSpot(door);
    const straddling = player({ x: door.x - PLAYER_SIZE.width + 2, y: spot.y });
    assert.ok(advanceDoors(closedStates(), [straddling], STEP)[index].openness > 0);
    const beside = player({ x: door.x - PLAYER_SIZE.width, y: spot.y });
    assert.equal(advanceDoors(closedStates(), [beside], STEP)[index].openness, 0);
    const farAway = player({ x: centeredX(door), y: spot.y + (isTop(door) ? 40 : -40) });
    assert.equal(advanceDoors(closedStates(), [farAway], STEP)[index].openness, 0);
  });
}

test("proximity is measured with the whole 14x26 box (12px edge-to-edge)", () => {
  const door = DOORS[0];
  const x = centeredX(door);
  const edge = door.y + door.height;
  assert.ok(advanceDoors(createDoorStates(), [player({ x, y: edge + 12 })], STEP)[0].openness > 0);
  assert.equal(advanceDoors(createDoorStates(), [player({ x, y: edge + 12.5 })], STEP)[0].openness, 0);
  // From the room side the bottom of the box is what approaches the door top.
  assert.ok(advanceDoors(createDoorStates(), [player({ x, y: door.y - PLAYER_SIZE.height - 12 })], STEP)[0].openness > 0);
  assert.equal(advanceDoors(createDoorStates(), [player({ x, y: door.y - PLAYER_SIZE.height - 13 })], STEP)[0].openness, 0);
});

test("doors hold open after the actor leaves, then close gradually", () => {
  const door = DOORS[1];
  const actor = player(corridorSpot(door));
  let states = run(closedStates(), [actor], 400);
  assert.equal(states[1].openness, 1);
  // Walk away: stays fully open for the hold period.
  states = run(states, [], DOOR_HOLD_MS - STEP);
  assert.equal(states[1].openness, 1);
  assert.ok(states[1].holdMs > 0);
  states = advanceDoors(states, [], STEP);
  assert.equal(states[1].openness, 1);
  assert.equal(states[1].holdMs, 0);
  // Then it closes a frame at a time, not instantly.
  states = advanceDoors(states, [], STEP);
  assert.ok(states[1].openness < 1 && states[1].openness > 0.7);
  const seen = [states[1].openness];
  for (let i = 0; i < 12; i += 1) { states = advanceDoors(states, [], STEP); seen.push(states[1].openness); }
  assert.equal(states[1].openness, 0);
  for (let i = 1; i < seen.length; i += 1) assert.ok(seen[i] <= seen[i - 1]);
  // Other doors were never touched.
  assert.equal(states[0].openness, 0);
});

test("returning during the hold or while closing re-opens the door", () => {
  const door = DOORS[4];
  const actor = player(corridorSpot(door));
  let states = run(closedStates(), [actor], 400);
  states = run(states, [], DOOR_HOLD_MS + 100);
  assert.ok(states[4].openness < 1 && states[4].openness > 0);
  const closing = states[4].openness;
  states = advanceDoors(states, [actor], STEP);
  assert.ok(states[4].openness > closing);
  assert.equal(states[4].holdMs, DOOR_HOLD_MS);
});

test("an occupied doorway never closes and is forced open immediately", () => {
  const door = DOORS[2];
  const inDoor = player({ x: centeredX(door), y: door.y + 2 });
  let states = run(openStates(), [inDoor], 5000);
  assert.equal(states[2].openness, 1);
  assert.equal(states[2].holdMs, DOOR_HOLD_MS);
  // Even a closed, hold-expired door snaps open around an occupant.
  states = advanceDoors(closedStates(), [inDoor], 1);
  assert.equal(states[2].openness, 1);
  states = advanceDoors(closedStates(), [inDoor], 1, true);
  assert.equal(states[2].openness, 1);
  // Occupants of one door do not hold others, and any actor in the list counts.
  assert.equal(states[0].openness, 0);
  const npc = { ...player({ x: centeredX(DOORS[0]), y: DOORS[0].y + 4 }), id: "npc" };
  states = advanceDoors(closedStates(), [inDoor, npc], 1);
  assert.equal(states[0].openness, 1);
  assert.equal(states[2].openness, 1);
  // Once they walk out, the hold applies before it closes.
  states = run(states, [], DOOR_HOLD_MS - STEP);
  assert.equal(states[2].openness, 1);
});

test("invalid, zero and negative elapsed make no progress; large elapsed is clamped", () => {
  const door = DOORS[3];
  const actor = player(corridorSpot(door));
  const closed = closedStates();
  for (const elapsed of [Number.NaN, -16, -Infinity, Infinity, 0, undefined, null, "50"]) {
    for (const reduced of [false, true]) {
      assert.deepEqual(advanceDoors(closed, [actor], elapsed, reduced), closed, String(elapsed));
    }
  }
  const half = closedStates().map((state) => ({ ...state, openness: 0.5, holdMs: 0 }));
  assert.deepEqual(advanceDoors(half, [], -5), half);
  const clamped = advanceDoors(closed, [actor], 10_000);
  assert.ok(Math.abs(clamped[3].openness - STEP / DOOR_OPEN_MS) < 1e-9);
  const slowed = advanceDoors(half, [], 10_000);
  assert.ok(Math.abs(slowed[3].openness - (0.5 - STEP / DOOR_OPEN_MS)) < 1e-9, "closes by one clamped frame only");
});

test("reduced motion snaps open, holds, then snaps closed once the hold expires", () => {
  const door = DOORS[5];
  const actor = player(corridorSpot(door));
  let states = advanceDoors(closedStates(), [actor], 1, true);
  assert.equal(states[5].openness, 1);
  assert.equal(states[5].holdMs, DOOR_HOLD_MS);
  states = advanceDoors(states, [], 100, true);
  assert.equal(states[5].openness, 1);
  assert.equal(states[5].holdMs, DOOR_HOLD_MS - 100);
  states = advanceDoors(states, [], DOOR_HOLD_MS, true);
  assert.equal(states[5].openness, 0);
  assert.equal(states[5].holdMs, 0);
  assert.equal(advanceDoors(states, [], 16, true)[5].openness, 0);
});

test("seated players freeze and keep every seat field and extra identity field", () => {
  const door = DOORS[0];
  const seat = { id: "cmd-armchair", phase: "seated", elapsed: 240 };
  const seated = { ...player(corridorSpot(door)), seat, id: "visitor", activity: "sit" };
  const result = stepThroughDoors(seated, { x: 1, y: -1 }, STEP, openStates());
  assert.equal(result, seated);
  assert.deepEqual(result.seat, seat);
});

test("extra actor identity and activity fields survive stepping", () => {
  const door = DOORS[1];
  const npc = { ...player(corridorSpot(door)), id: "npc-1", activity: "pacing", name: "Ada", pause: 3 };
  const moved = stepThroughDoors(npc, intoRoom(door), STEP, openStates());
  assert.equal(moved.id, "npc-1");
  assert.equal(moved.activity, "pacing");
  assert.equal(moved.name, "Ada");
  assert.equal(moved.pause, 3);
  assert.ok(moved.y < npc.y && moved.moving);
  assert.equal(npc.y, corridorSpot(door).y, "input untouched");
  const blocked = stepThroughDoors({ ...npc, y: door.y + door.height }, intoRoom(door), STEP, closedStates());
  assert.equal(blocked.id, "npc-1");
  assert.equal(blocked.activity, "pacing");
});

test("an actor already inside a closed doorway can always walk out and is never trapped", () => {
  for (const door of DOORS) {
    for (const dir of [intoRoom(door), outOfRoom(door)]) {
      let walker = player({ x: centeredX(door), y: door.y + (door.height - PLAYER_SIZE.height) / 2 });
      assert.equal(overlaps(doorBox(walker), door), true);
      const startY = walker.y;
      for (let i = 0; i < 30; i += 1) walker = stepThroughDoors(walker, dir, STEP, closedStates());
      assert.notEqual(walker.y, startY, `${door.room} escaped`);
      assert.equal(overlaps(doorBox(walker), door), false, "fully exited");
    }
    // And advanceDoors opens the occupied doorway at once.
    const inside = player({ x: centeredX(door), y: door.y });
    assert.equal(advanceDoors(closedStates(), [inside], 1)[DOORS.indexOf(door)].openness, 1);
  }
});

test("malformed or unknown door states are treated as closed, never as a bypass", () => {
  const door = DOORS[0];
  const bad = [undefined, null, 0, "open", {}, [], [null, 1, "x"],
    [{ room: "command", openness: "1" }], [{ room: "command", openness: Number.NaN }],
    [{ room: "command", openness: -4 }], [{ room: "ghost", openness: 1 }],
    [{ openness: 1 }], [{ room: "command" }]];
  for (const states of bad) {
    let walker = player(corridorSpot(door));
    for (let i = 0; i < 30; i += 1) walker = stepThroughDoors(walker, intoRoom(door), STEP, states);
    assert.equal(overlaps(doorBox(walker), door), false, JSON.stringify(states));
    assert.ok(normalizeDoorStates(states).every((state, i) => state.room === DOORS[i].room && state.openness === 0 && state.holdMs === 0));
    assert.deepEqual(advanceDoors(states, [], 1000).map((s) => s.openness), DOORS.map(() => 0));
  }
  const clamped = normalizeDoorStates([{ room: "command", openness: 7, holdMs: 99999 }, { room: "engineering", openness: 0.4, holdMs: -3 }]);
  assert.equal(clamped[0].openness, 1);
  assert.equal(clamped[0].holdMs, DOOR_HOLD_MS);
  assert.equal(clamped[1].holdMs, 0);
  // Malformed actors are ignored without throwing.
  assert.deepEqual(advanceDoors(createDoorStates(), [null, 5, {}, { x: Number.NaN, y: 0 }], STEP), createDoorStates());
  assert.deepEqual(advanceDoors(createDoorStates(), undefined, STEP), createDoorStates());
});

test("states matched by room, so reordered input still gates the right door", () => {
  const door = DOORS[1];
  const reordered = openStates().reverse();
  let walker = player(corridorSpot(door));
  for (let i = 0; i < 60; i += 1) walker = stepThroughDoors(walker, intoRoom(door), STEP, reordered);
  assert.ok(walker.y + PLAYER_SIZE.height <= door.y);
});

test("with every door open, stepThroughDoors matches stepPlayer exactly (world collisions intact)", () => {
  const states = openStates();
  const directions = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: -1 }, { x: 0, y: 0 }];
  for (const [i, direction] of directions.entries()) {
    let a = createPlayerState();
    let b = createPlayerState();
    for (let step = 0; step < 400; step += 1) {
      const dir = directions[(i + Math.floor(step / 25)) % directions.length];
      a = stepPlayer(a, dir, STEP);
      b = stepThroughDoors(b, dir, STEP, states);
      assert.deepEqual(b, a, `direction ${i}, step ${step}`);
    }
  }
});

test("walls beside the doors still block from the corridor, with doors open or closed", () => {
  for (const states of [openStates(), closedStates()]) {
    for (const door of DOORS) {
      // Aim 10px left of the doorway: the wall segment there must stop the player.
      let walker = player({ x: door.x - PLAYER_SIZE.width - 6, y: corridorSpot(door).y });
      for (let i = 0; i < 60; i += 1) walker = stepThroughDoors(walker, intoRoom(door), STEP, states);
      const wallSide = isTop(door) ? walker.y >= door.y + door.height : walker.y + PLAYER_SIZE.height <= door.y;
      assert.ok(wallSide, `${door.room} wall holds`);
    }
  }
});

test("closed doors do not stop corridor travel past them", () => {
  let walker = player({ x: 40, y: 180 });
  for (let i = 0; i < 100; i += 1) walker = stepThroughDoors(walker, { x: 1, y: 0 }, STEP, closedStates());
  assert.ok(walker.x > 500);
});

test("doorPanelRects slide two panels to the sides inside the door rectangle", () => {
  const door = DOORS[0];
  const closed = doorPanelRects(door, 0);
  assert.equal(closed.left.width + closed.right.width, door.width);
  assert.equal(closed.left.x, door.x);
  assert.equal(closed.right.x + closed.right.width, door.x + door.width);
  const half = doorPanelRects(door, 0.5);
  assert.equal(half.left.width, door.width / 4);
  assert.equal(half.right.x, door.x + door.width - door.width / 4);
  const open = doorPanelRects(door, 1);
  assert.equal(open.left.width, 0);
  assert.equal(open.right.width, 0);
  assert.equal(doorPanelRects(door, Number.NaN).left.width, door.width / 2);
  assert.equal(doorPanelRects(door, 9).left.width, 0);
});
