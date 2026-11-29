import test from "node:test";
import assert from "node:assert/strict";
import {
  DANIAL_ACTIVITIES,
  DANIAL_POSES,
  advanceDanial,
  createDanial,
  danialAction,
  danialBox,
  danialSlotKey,
  getDanialActivity,
  getDanialGoal,
  getDanialNavigation,
  isDanialWorkTime,
  isDanialSleeping,
  startDanialConversation,
  endDanialConversation,
} from "../src/danial.js";
import {
  DOORS,
  PLAYER_SIZE,
  PLAYER_SPEED,
  ROOMS,
  SOLID_OBJECTS,
  SPAWN,
  canStandAt,
  stepPlayer,
} from "../src/world.js";

const SUNDAY = [2026, 10, 15]; // 15 Nov 2026 is a Sunday
const MONDAY = [2026, 10, 16];
const at = (day, h, m = 0, s = 0, ms = 0) => new Date(day[0], day[1], day[2], h, m, s, ms);
const MAX_STEP = PLAYER_SPEED * 0.05 + 1e-6;
const boom = () => { throw new Error("random must not be consumed"); };
const IDS = DANIAL_ACTIVITIES.map((item) => item.id);
const WANDER_IDS = DANIAL_ACTIVITIES.filter((item) => !item.work && !item.scheduledOnly).map((item) => item.id);
const dateFor = (id, day = SUNDAY) => at(day, id === "gaming-desk" ? 0 : id === "bedroom-bed" ? 2 : id === "csio-desk" ? 9 : 20, 5);

// A random value that makes getDanialActivity pick `target` at a night time.
function randomFor(target, previousId = "") {
  if (!WANDER_IDS.includes(target)) return boom;
  for (let step = 0; step < 10; step += 1) {
    const value = (step + 0.5) / 10;
    if (getDanialActivity(at(SUNDAY, 20), () => value, previousId).id === target) return () => value;
  }
  throw new Error(`no random value selects ${target}`);
}

const overlapsBox = (a, b) => a.x < b.x + b.width && a.x + PLAYER_SIZE.width > b.x && a.y < b.y + b.height && a.y + PLAYER_SIZE.height > b.y;

// Drives Danial in 50ms frames until he arrives; verifies every frame.
function walk(state, date, options = {}, maxFrames = 1200) {
  const frames = [];
  for (let frame = 0; frame < maxFrames && !state.arrived; frame += 1) {
    const next = advanceDanial(state, date, 50, options);
    assert.ok(canStandAt(next.x, next.y), `frame ${frame} stands inside geometry at ${next.x},${next.y}`);
    assert.ok(Math.hypot(next.x - state.x, next.y - state.y) <= MAX_STEP, `frame ${frame} does not teleport`);
    assert.equal(next.pose, next.arrived ? next.activity.animation : "walking");
    frames.push(next);
    state = next;
  }
  return { state, frames };
}

test("work hours are 08:00 inclusive to 15:00 exclusive on every day of the week", () => {
  for (const day of [SUNDAY, MONDAY]) {
    assert.equal(isDanialWorkTime(at(day, 7, 59, 59, 999)), false);
    assert.equal(isDanialWorkTime(at(day, 8, 0, 0, 0)), true);
    assert.equal(isDanialWorkTime(at(day, 14, 59, 59, 999)), true);
    assert.equal(isDanialWorkTime(at(day, 15, 0, 0, 0)), false);
    assert.equal(getDanialActivity(at(day, 8), boom).id, "csio-desk");
    assert.equal(getDanialActivity(at(day, 11, 30), boom).id, "csio-desk");
    assert.equal(getDanialActivity(at(day, 14, 59), boom).id, "csio-desk");
    assert.notEqual(getDanialActivity(at(day, 7, 59), () => 0).id, "csio-desk");
    assert.notEqual(getDanialActivity(at(day, 15, 0), () => 0.99).id, "csio-desk");
  }
});

test("activity descriptors are frozen and expose renderer fields", () => {
  assert.ok(Object.isFrozen(DANIAL_ACTIVITIES));
  assert.equal(DANIAL_ACTIVITIES.length, 8);
  assert.deepEqual(DANIAL_ACTIVITIES.map((item) => [item.id, item.label, item.animation]), [
    ["csio-desk", "CSIO / planning", "typing"],
    ["developer-workstation", "Coding", "typing"],
    ["server-racks", "Checking servers", "inspecting"],
    ["corpus-bench", "Reading research", "reading"],
    ["project-kiosk", "Reviewing projects", "reading"],
    ["communication-console", "Coffee break", "coffee"],
    ["gaming-desk", "Playing games", "gaming"],
    ["bedroom-bed", "Sleeping until 07:00", "sleeping"],
  ]);
  assert.deepEqual(new Set(DANIAL_ACTIVITIES.map((item) => item.room)), new Set(ROOMS.map((room) => room.id)));
  for (const item of DANIAL_ACTIVITIES) {
    assert.ok(Object.isFrozen(item));
    assert.equal(item.stationId, item.id);
    assert.ok(["typing", "inspecting", "reading", "coffee", "gaming", "sleeping"].includes(item.animation));
    assert.ok(DANIAL_POSES.includes(item.animation));
    assert.deepEqual({ x: item.goal.x, y: item.goal.y }, getDanialGoal(item.id));
  }
  assert.ok(DANIAL_POSES.includes("walking"));
});

test("random choice never repeats the previous activity and never picks work off hours", () => {
  for (const previous of IDS) {
    const seen = new Set();
    for (let step = 0; step <= 100; step += 1) {
      const picked = getDanialActivity(at(SUNDAY, 21), () => step / 100, previous);
      assert.notEqual(picked.id, previous);
      assert.notEqual(picked.id, "csio-desk");
      seen.add(picked.id);
    }
    assert.equal(seen.size, WANDER_IDS.includes(previous) ? 4 : 5);
    assert.ok([...seen].every((id) => WANDER_IDS.includes(id)), "nighttime activities are scheduled-only");
  }
  // Out-of-range / invalid random values still select something valid.
  for (const value of [-1, 2, NaN, Infinity, undefined]) {
    assert.ok(IDS.includes(getDanialActivity(at(SUNDAY, 21), () => value).id));
  }
});

test("slot keys are calendar-based five minute slots", () => {
  assert.equal(danialSlotKey(at(SUNDAY, 20, 0)), danialSlotKey(at(SUNDAY, 20, 4, 59, 999)));
  assert.notEqual(danialSlotKey(at(SUNDAY, 20, 4, 59, 999)), danialSlotKey(at(SUNDAY, 20, 5)));
  assert.notEqual(danialSlotKey(at(SUNDAY, 20, 0)), danialSlotKey(at(MONDAY, 20, 0)));
  assert.equal(danialSlotKey(at(SUNDAY, 20, 5)), danialSlotKey(at(SUNDAY, 20, 9)));
  assert.equal(danialSlotKey(new Date(NaN)), "");
});

test("gaming is midnight–02:00 and sleeping is 02:00–07:00 in local time", () => {
  for (const day of [SUNDAY, MONDAY]) {
    for (const previous of IDS) {
      assert.equal(getDanialActivity(at(day, 0), boom, previous).id, "gaming-desk");
      assert.equal(getDanialActivity(at(day, 1, 59, 59, 999), boom, previous).id, "gaming-desk");
      assert.equal(getDanialActivity(at(day, 2), boom, previous).id, "bedroom-bed");
      assert.equal(getDanialActivity(at(day, 6, 59, 59, 999), boom, previous).id, "bedroom-bed");
    }
    for (const date of [at(day, 7), at(day, 7, 59, 59, 999), at(day, 15), at(day, 23, 59, 59, 999)]) {
      for (const random of [0, 0.25, 0.5, 0.75, 1]) assert.ok(WANDER_IDS.includes(getDanialActivity(date, () => random).id));
    }
  }
});

test("nighttime slots stay at the same activity without random re-rolls", () => {
  for (const [start, end, id, pose] of [[0, 2, "gaming-desk", "gaming"], [2, 7, "bedroom-bed", "sleeping"]]) {
    let state = createDanial(at(SUNDAY, start), boom);
    const position = [state.x, state.y];
    for (let minute = start * 60; minute < end * 60; minute += 5) {
      state = advanceDanial(state, at(SUNDAY, 0, minute), 50, { random: boom });
      assert.equal(state.activity.id, id);
      assert.equal(state.pose, pose);
      assert.equal(state.arrived, true);
      assert.deepEqual([state.x, state.y], position);
    }
  }
});

test("midnight, bedtime and wake-up reroute on foot, including real sliding doors", async () => {
  const { advanceDoors, createDoorStates, stepThroughDoors } = await import("../src/doors.js");
  let state = createDanial(at(SUNDAY, 23, 55), randomFor("corpus-bench"));
  let doors = createDoorStates();
  let bedroomOpened = false;
  for (const [date, id] of [[at(MONDAY, 0), "gaming-desk"], [at(MONDAY, 2), "bedroom-bed"], [at(MONDAY, 7), "developer-workstation"]]) {
    const before = state;
    const options = { random: id === "developer-workstation" ? randomFor(id) : boom,
      move: (actor, direction, elapsed) => {
        doors = advanceDoors(doors, [actor], elapsed);
        bedroomOpened ||= doors.find((door) => door.room === "bedroom").openness === 1;
        return stepThroughDoors(actor, direction, elapsed, doors);
      } };
    state = advanceDanial(state, date, 0, options);
    assert.deepEqual([state.x, state.y], [before.x, before.y], "schedule changes do not jump");
    assert.equal(state.activity.id, id);
    assert.equal(state.pose, "walking", "the destination pose waits for arrival");
    state = walk(state, date, options).state;
    assert.equal(state.arrived, true, id);
    assert.equal(isDanialSleeping(state), id === "bedroom-bed");
  }
  assert.equal(bedroomOpened, true);
});

test("sleep interaction and collision follow the bed and cannot wake Danial", () => {
  const state = createDanial(at(SUNDAY, 3), boom);
  const bed = SOLID_OBJECTS.find((solid) => solid.id === "bedroom-bed");
  const action = danialAction(state);
  assert.equal(action.sleeping, true);
  assert.equal(action.actionLabel, "Sleeping until 07:00");
  assert.deepEqual(action.target, { x: bed.x, y: bed.y, width: bed.width, height: bed.height });
  assert.deepEqual(action.footprint, action.target);
  assert.equal(danialBox(state).y, bed.y, "no invisible body remains at the foot of the bed");
  assert.equal(startDanialConversation(state, { x: state.x + 20, y: state.y }), state);
  const awake = advanceDanial(state, at(SUNDAY, 7), 0, { random: () => 0 });
  assert.equal(danialAction(awake).sleeping, undefined);
  assert.equal(startDanialConversation(awake, { x: awake.x + 20, y: awake.y }).talking, true);
});

test("navigation graph is finite, cached, and every goal is standable and reachable", () => {
  const graph = getDanialNavigation();
  assert.equal(graph, getDanialNavigation());
  assert.ok(graph.nodeCount > 500 && graph.nodeCount < 40000);
  assert.ok(graph.has(SPAWN.x, SPAWN.y));
  for (const node of graph.nodes()) assert.ok(canStandAt(node.x, node.y));
  for (const activity of DANIAL_ACTIVITIES) {
    const goal = getDanialGoal(activity.id);
    assert.ok(canStandAt(goal.x, goal.y), `${activity.id} goal is standable`);
    assert.ok(graph.has(goal.x, goal.y), `${activity.id} goal is on the lattice`);
    const route = graph.route(SPAWN, goal);
    assert.ok(route !== null && (route.length > 0 || (goal.x === SPAWN.x && goal.y === SPAWN.y)));
    const station = SOLID_OBJECTS.find((item) => item.id === activity.id);
    assert.equal(overlapsBox(goal, station), false);
    // The goal is in front of (or beside, if the front is blocked) the station.
    const gapX = Math.max(station.x - (goal.x + PLAYER_SIZE.width), goal.x - (station.x + station.width), 0);
    const gapY = Math.max(station.y - (goal.y + PLAYER_SIZE.height), goal.y - (station.y + station.height), 0);
    assert.ok(Math.hypot(gapX, gapY) <= 12, `${activity.id} goal is next to its station`);
  }
  // The ideal "front of station" point is used whenever the band is free.
  const desk = SOLID_OBJECTS.find((item) => item.id === "csio-desk");
  const deskGoal = getDanialGoal("csio-desk");
  assert.ok(Math.abs(deskGoal.x - (desk.x + desk.width / 2 - PLAYER_SIZE.width / 2)) <= 4);
  assert.ok(deskGoal.y >= desk.y + desk.height + 2 && deskGoal.y <= desk.y + desk.height + 6);
});

test("routes are cached and use straight corner waypoints through doors", () => {
  const graph = getDanialNavigation();
  const from = getDanialGoal("developer-workstation");
  const to = getDanialGoal("corpus-bench");
  const first = graph.routeIndices(graph.indexAt(from.x, from.y), graph.indexAt(to.x, to.y));
  assert.equal(first, graph.routeIndices(graph.indexAt(from.x, from.y), graph.indexAt(to.x, to.y)));
  assert.deepEqual({ x: first.at(-1).x, y: first.at(-1).y }, { x: to.x, y: to.y });
  assert.ok(first.length < 12, "corner waypoints, not one per lattice cell");
  // Walking the polyline must cross a door span in both horizontal walls.
  const crossed = new Set();
  let previous = from;
  for (const point of first) {
    for (const door of DOORS) {
      const cx = previous.x + PLAYER_SIZE.width / 2;
      if (cx >= door.x && cx <= door.x + door.width &&
          Math.min(previous.y, point.y) <= door.y && Math.max(previous.y, point.y) + PLAYER_SIZE.height >= door.y + door.height) {
        crossed.add(door.room);
      }
    }
    previous = point;
  }
  assert.ok(crossed.has("engineering") && crossed.has("research"), `crossed ${[...crossed]}`);
});

test("createDanial starts at the selected goal, already arrived", () => {
  const night = createDanial(at(SUNDAY, 22), randomFor("server-racks"));
  assert.equal(night.id, "danial");
  assert.equal(night.activity.id, "server-racks");
  assert.deepEqual({ x: night.x, y: night.y }, { x: night.goal.x, y: night.goal.y });
  assert.deepEqual(night.goal, { x: getDanialGoal("server-racks").x, y: getDanialGoal("server-racks").y });
  assert.ok(canStandAt(night.x, night.y));
  assert.equal(night.arrived, true);
  assert.equal(night.activityStarted, true);
  assert.equal(night.path.length, 0);
  assert.equal(night.moving, false);
  assert.equal(night.elapsed, 0);
  assert.equal(night.slot, danialSlotKey(at(SUNDAY, 22)));
  assert.equal(night.pose, "inspecting");
  assert.equal(night.displayLabel, "Checking servers");
  assert.ok(["up", "down", "left", "right"].includes(night.direction));

  const day = createDanial(at(MONDAY, 9), boom);
  assert.equal(day.activity.id, "csio-desk");
  assert.equal(day.pose, "typing");
  const weekendDay = createDanial(at(SUNDAY, 8), boom);
  assert.equal(weekendDay.activity.id, "csio-desk");
});

test("a slot is stable: no re-roll, no random, and no calendar work until it ends", () => {
  let state = createDanial(at(SUNDAY, 20), randomFor("project-kiosk"));
  const start = state;
  let calendarCalls = 0;
  class SpyDate extends Date {
    getHours() { calendarCalls += 1; return super.getHours(); }
    getMinutes() { calendarCalls += 1; return super.getMinutes(); }
  }
  for (let ms = 0; ms < 5 * 60 * 1000; ms += 5000) {
    state = advanceDanial(state, new SpyDate(at(SUNDAY, 20).getTime() + ms + 4999 * (ms === 295000 ? 1 : 0)), 50, { random: boom });
    assert.equal(state.activity.id, "project-kiosk");
    assert.equal(state.slot, start.slot);
  }
  assert.equal(calendarCalls, 0);
  assert.equal(state.x, start.x);
  assert.equal(state.y, start.y);
});

test("a new slot picks a different activity and starts physically walking", () => {
  for (const previous of WANDER_IDS) {
    const start = createDanial(at(SUNDAY, 20), randomFor(previous));
    for (let step = 0; step <= 8; step += 1) {
      const value = step / 8;
      const next = advanceDanial(start, at(SUNDAY, 20, 5), 16, { random: () => value });
      assert.notEqual(next.activity.id, previous);
      assert.equal(next.slot, danialSlotKey(at(SUNDAY, 20, 5)));
      assert.equal(next.arrived, false);
      assert.equal(next.activityStarted, false);
      assert.equal(next.pose, "walking");
      assert.equal(next.displayLabel, "Walking");
      assert.ok(next.path.length > 0);
      assert.ok(Math.hypot(next.x - start.x, next.y - start.y) <= MAX_STEP, "no jump when schedule changes");
    }
  }
});

test("every pair of activities is reachable by real movement without teleport or wall crossing", () => {
  for (const from of IDS) {
    for (const to of IDS.filter((id) => id !== from)) {
      let state = createDanial(dateFor(from), randomFor(from));
      const date = dateFor(to, MONDAY);
      state = advanceDanial(state, date, 50, { random: randomFor(to, from) });
      const { state: end, frames } = walk(state, date);
      assert.equal(end.arrived, true, `${from} -> ${to}`);
      assert.deepEqual({ x: end.x, y: end.y }, end.goal);
      assert.equal(end.activity.id, to);
      assert.equal(end.pose, end.activity.animation);
      assert.ok(frames.length > 0 && frames.some((frame) => frame.moving));
    }
  }
});

test("08:00 sends Danial to the CSIO desk and 15:00 sends him away, on foot", () => {
  for (const from of WANDER_IDS) {
    let state = createDanial(at(SUNDAY, 7, 55), randomFor(from));
    state = advanceDanial(state, at(SUNDAY, 7, 59, 59, 999), 50, { random: boom });
    assert.equal(state.activity.id, from);
    assert.equal(state.arrived, true);
    state = advanceDanial(state, at(SUNDAY, 8, 0), 50, { random: boom });
    assert.equal(state.activity.id, "csio-desk");
    assert.equal(state.arrived, false);
    state = walk(state, at(SUNDAY, 8, 0)).state;
    assert.equal(state.arrived, true);
    assert.deepEqual({ x: state.x, y: state.y }, getDanialGoal("csio-desk"));
  }
  for (const to of WANDER_IDS) {
    let state = createDanial(at(MONDAY, 14, 55), boom);
    state = advanceDanial(state, at(MONDAY, 14, 59, 59, 999), 50, { random: boom });
    assert.equal(state.activity.id, "csio-desk");
    state = advanceDanial(state, at(MONDAY, 15, 0), 50, { random: randomFor(to) });
    assert.equal(state.activity.id, to);
    assert.equal(state.arrived, false);
    state = walk(state, at(MONDAY, 15, 0)).state;
    assert.equal(state.arrived, true);
  }
  // Same slot means the same decision, even after reaching the work hour.
  const work = createDanial(at(MONDAY, 8, 2), boom);
  assert.equal(advanceDanial(work, at(MONDAY, 8, 4, 59, 999), 50, { random: boom }).activity.id, "csio-desk");
});

test("changing the schedule mid-route reroutes from the current spot without a jump", () => {
  let state = createDanial(at(SUNDAY, 20), randomFor("developer-workstation"));
  state = advanceDanial(state, at(SUNDAY, 20, 5), 50, { random: randomFor("corpus-bench", "developer-workstation") });
  assert.equal(state.activity.id, "corpus-bench");
  let date = at(SUNDAY, 20, 5);
  for (let frame = 0; frame < 23; frame += 1) {
    const next = advanceDanial(state, date, 50);
    assert.ok(Math.hypot(next.x - state.x, next.y - state.y) <= MAX_STEP);
    state = next;
  }
  assert.equal(state.arrived, false);
  const midway = state;
  date = at(SUNDAY, 20, 10);
  state = advanceDanial(midway, date, 50, { random: randomFor("communication-console", "corpus-bench") });
  assert.equal(state.activity.id, "communication-console");
  assert.ok(Math.hypot(state.x - midway.x, state.y - midway.y) <= MAX_STEP);
  assert.ok(canStandAt(state.x, state.y));
  const done = walk(state, date).state;
  assert.equal(done.arrived, true);
  assert.deepEqual({ x: done.x, y: done.y }, getDanialGoal("communication-console"));
  // Back-and-forth reversing is safe too.
  let flip = advanceDanial(createDanial(at(SUNDAY, 20), randomFor("developer-workstation")), at(SUNDAY, 20, 5), 50, { random: randomFor("server-racks", "developer-workstation") });
  for (let frame = 0; frame < 6; frame += 1) flip = advanceDanial(flip, at(SUNDAY, 20, 5), 50);
  flip = advanceDanial(flip, at(SUNDAY, 20, 10), 50, { random: randomFor("developer-workstation", "server-racks") });
  assert.equal(walk(flip, at(SUNDAY, 20, 10)).state.arrived, true);
});

test("a visitor in the way pauses Danial, and he resumes when the visitor leaves", () => {
  let state = createDanial(at(SUNDAY, 20), randomFor("developer-workstation"));
  state = advanceDanial(state, at(SUNDAY, 20, 5), 50, { random: randomFor("corpus-bench", "developer-workstation") });
  const date = at(SUNDAY, 20, 5);
  for (let frame = 0; frame < 12; frame += 1) state = advanceDanial(state, date, 50);
  assert.equal(state.moving, true);
  assert.equal(state.arrived, false);
  const target = state.path[0];
  const heading = { x: Math.sign(target.x - state.x), y: Math.sign(target.y - state.y) };
  const visitor = { x: state.x + heading.x * (PLAYER_SIZE.width + 3), y: state.y + heading.y * (PLAYER_SIZE.height + 3) };
  const blocker = { ...visitor, direction: "down", moving: false };
  let before = state;
  let blockedFrames = 0;
  for (let frame = 0; frame < 120; frame += 1) {
    const next = advanceDanial(before, date, 50, { player: blocker });
    assert.equal(overlapsBox(next, blocker), false, "never overlaps the visitor");
    before = next;
    if (next.blocked === "player") {
      blockedFrames += 1;
      assert.equal(next.moving, false);
      assert.equal(next.arrived, false);
      assert.equal(next.pose, "walking");
    }
  }
  assert.ok(blockedFrames > 20, "stays paused while the visitor stays put");
  assert.ok(before.path.length > 0, "does not give up or arrive through the visitor");
  const resumed = walk(before, date, { player: { x: 0, y: 0 } }).state;
  assert.equal(resumed.arrived, true);
  assert.equal(resumed.blocked, null);
  const afterMove = advanceDanial(before, date, 50, { player: { x: -500, y: -500 } });
  assert.equal(afterMove.moving, true);
  assert.equal(afterMove.blocked, null);
});

test("a gated door (injected move) blocks without teleporting and resumes when opened", () => {
  let state = createDanial(at(SUNDAY, 20), randomFor("developer-workstation"));
  state = advanceDanial(state, at(SUNDAY, 20, 5), 50, { random: randomFor("corpus-bench", "developer-workstation") });
  const date = at(SUNDAY, 20, 5);
  const calls = [];
  let closed = false;
  const door = DOORS.find((item) => item.room === "engineering");
  const gate = (actor, direction, ms) => {
    calls.push({ direction, ms, extra: actor.extraField });
    const next = stepPlayer(actor, direction, ms);
    const body = { x: next.x, y: next.y, width: PLAYER_SIZE.width, height: PLAYER_SIZE.height };
    const inside = body.x < door.x + door.width && body.x + body.width > door.x && body.y < door.y + door.height && body.y + body.height > door.y;
    return closed && inside ? actor : next;
  };
  state = { ...state, extraField: "kept" };
  let stuckAt = null;
  for (let frame = 0; frame < 400 && !stuckAt; frame += 1) {
    closed = true;
    const next = advanceDanial(state, date, 50, { move: gate });
    assert.equal(next.extraField, "kept", "extra fields survive");
    if (next.blocked === "obstacle") stuckAt = next;
    state = next;
  }
  assert.ok(stuckAt, "reaches the closed door");
  assert.equal(stuckAt.moving, false);
  const frozen = { x: stuckAt.x, y: stuckAt.y };
  for (let frame = 0; frame < 10; frame += 1) state = advanceDanial(state, date, 50, { move: gate });
  assert.deepEqual({ x: state.x, y: state.y }, frozen);
  closed = false;
  const done = walk(state, date, { move: gate }).state;
  assert.equal(done.arrived, true);
  assert.equal(done.extraField, "kept");
  assert.ok(calls.every((call) => call.ms <= 50 + 1e-9 && Math.abs(call.direction.x) + Math.abs(call.direction.y) === 1));
});

test("elapsed time is clamped to 50ms and invalid values do not move him", () => {
  let state = createDanial(at(SUNDAY, 20), randomFor("developer-workstation"));
  state = advanceDanial(state, at(SUNDAY, 20, 5), 0, { random: randomFor("corpus-bench", "developer-workstation") });
  const date = at(SUNDAY, 20, 5);
  for (const bad of [NaN, -100, undefined, "fast", null]) {
    const next = advanceDanial(state, date, bad);
    assert.deepEqual([next.x, next.y, next.moving], [state.x, state.y, false], String(bad));
    assert.equal(next.elapsed, state.elapsed);
  }
  const moves = [];
  const recordingMove = (actor, direction, ms) => { moves.push(ms); return stepPlayer(actor, direction, ms); };
  for (const huge of [60, 1e9, Infinity]) {
    const next = advanceDanial(state, date, huge, { move: recordingMove });
    assert.ok(Math.hypot(next.x - state.x, next.y - state.y) <= MAX_STEP, `${huge} moves at most one frame`);
    assert.ok(next.elapsed - state.elapsed <= 50 + 1e-9);
  }
  assert.ok(moves.every((ms) => ms <= 50 + 1e-9));
});

test("advanceDanial is pure and elapsed is a local animation clock", () => {
  const start = createDanial(at(SUNDAY, 20), randomFor("corpus-bench"));
  const snapshot = JSON.stringify(start);
  const idle = advanceDanial(start, at(SUNDAY, 20, 1), 30);
  assert.equal(JSON.stringify(start), snapshot);
  assert.notEqual(idle, start);
  assert.equal(idle.elapsed, 30);
  assert.equal(advanceDanial(idle, at(SUNDAY, 20, 2), 20).elapsed, 50);
  assert.equal(idle.moving, false);

  const leaving = advanceDanial(idle, at(SUNDAY, 20, 5), 50, { random: randomFor("server-racks", "corpus-bench") });
  const leavingSnapshot = JSON.stringify(leaving);
  advanceDanial(leaving, at(SUNDAY, 20, 5), 50);
  assert.equal(JSON.stringify(leaving), leavingSnapshot, "path array is not mutated");
  assert.equal(leaving.elapsed, 50, "walking clock restarts when travel starts");
  const done = walk(leaving, at(SUNDAY, 20, 5)).state;
  assert.equal(done.elapsed, 0, "activity clock restarts on arrival");
  assert.equal(advanceDanial(done, at(SUNDAY, 20, 6), 50).elapsed, 50);
});

test("danialAction describes the NPC for interaction and rendering", () => {
  const state = createDanial(at(SUNDAY, 20), randomFor("corpus-bench"));
  const action = danialAction(state);
  assert.deepEqual(action, {
    id: "danial",
    kind: "npc",
    label: "Danial",
    actionLabel: "Talk to Danial",
    accent: "cyan",
    target: { x: state.x, y: state.y, width: 14, height: 26 },
    footprint: { x: state.x, y: state.y, width: 14, height: 26 },
  });
  const moved = danialAction({ ...state, x: 100.5, y: 200.25 });
  assert.deepEqual(moved.target, { x: 100.5, y: 200.25, width: 14, height: 26 });
});

test("Danial faces the visitor in all four directions when a conversation starts", () => {
  const state = createDanial(at(SUNDAY, 9));
  const snapshot = JSON.stringify(state);
  for (const [dx, dy, direction] of [[-30, 0, "left"], [30, 0, "right"], [0, -30, "up"], [0, 30, "down"], [30, 5, "right"], [5, -30, "up"]]) {
    const talking = startDanialConversation(state, { x: state.x + dx, y: state.y + dy });
    assert.equal(talking.direction, direction);
    assert.equal(talking.talking, true);
    assert.equal(talking.moving, false);
    assert.deepEqual([talking.x, talking.y], [state.x, state.y]);
    assert.equal(JSON.stringify(state), snapshot, "starting a conversation does not mutate the routine");
    assert.deepEqual(endDanialConversation(talking), state);
  }
  assert.equal(startDanialConversation(state, { x: NaN, y: 0 }), state);
  assert.equal(startDanialConversation(state, null), state);
  assert.equal(startDanialConversation(state, state).direction, state.direction);
  assert.equal(endDanialConversation(state), state);
});

test("conversation freezes a walk and resumes the original path and heading", () => {
  const date = at(SUNDAY, 20, 5);
  const initial = createDanial(at(SUNDAY, 20), randomFor("developer-workstation"));
  const walking = advanceDanial(initial, date, 50, { random: randomFor("corpus-bench", initial.activity.id) });
  assert.equal(walking.moving, true);
  const visitor = { x: walking.x + 30, y: walking.y };
  const talking = startDanialConversation(walking, visitor);
  assert.equal(advanceDanial(talking, at(SUNDAY, 8), 50), talking, "neither walking nor rescheduling interrupts a conversation");
  const again = startDanialConversation(talking, { x: walking.x - 30, y: walking.y });
  assert.equal(again.direction, "left");
  const resumed = endDanialConversation(again);
  assert.equal(resumed.direction, walking.direction, "restore the original heading, not the previous conversation turn");
  assert.deepEqual(resumed.path, walking.path);
  assert.equal(resumed.activity, walking.activity);
  assert.equal(resumed.elapsed, walking.elapsed);
  assert.equal(resumed.talking, undefined);
  const next = advanceDanial(resumed, date, 50);
  assert.equal(next.moving, true);
  assert.notDeepEqual([next.x, next.y], [resumed.x, resumed.y]);
});
