import * as world from "./world.js";
import {
  PLAYER_SIZE,
  PLAYER_SPEED,
  ROOMS,
  SOLID_OBJECTS,
  SPAWN,
  WORLD,
  createPlayerState,
  stepPlayer,
} from "./world.js";

// Danial is the studio's resident NPC. He works at the CSIO desk from 08:00
// (inclusive) to 15:00 (exclusive) in the visitor's local time, every day.
// He games from midnight to 02:00, sleeps until 07:00, and otherwise wanders
// between five stations, re-picking once per five-minute calendar slot without
// repeating the activity he just did. The caller supplies the date, the random
// source and (optionally) the movement function, so tests are deterministic.

export const DANIAL_WORK_START_HOUR = 8;
export const DANIAL_WORK_END_HOUR = 15;
export const DANIAL_SLEEP_START_HOUR = 2;
export const DANIAL_WAKE_HOUR = 7;
export const DANIAL_SLOT_MINUTES = 5;
export const DANIAL_SLOT_MS = DANIAL_SLOT_MINUTES * 60 * 1000;
export const DANIAL_MAX_FRAME_MS = 50;
export const DANIAL_NAV_STEP = 4;

// Pose values the renderer can switch on. "walking" is used for every
// traveling state; the others (the descriptors' `animation`) only appear once
// Danial has arrived.
export const DANIAL_POSES = Object.freeze(["walking", "typing", "reading", "inspecting", "coffee", "gaming", "sleeping"]);

const ACTIVITY_DEFS = Object.freeze([
  { stationId: "csio-desk", label: "CSIO / planning", activity: "typing", work: true },
  { stationId: "developer-workstation", label: "Coding", activity: "typing", work: false },
  { stationId: "server-racks", label: "Checking servers", activity: "inspecting", work: false },
  { stationId: "corpus-bench", label: "Reading research", activity: "reading", work: false },
  { stationId: "project-kiosk", label: "Reviewing projects", activity: "reading", work: false },
  { stationId: "communication-console", label: "Coffee break", activity: "coffee", work: false },
  { stationId: "gaming-desk", label: "Playing games", activity: "gaming", work: false, scheduledOnly: true },
  { stationId: "bedroom-bed", label: "Sleeping until 07:00", activity: "sleeping", work: false, scheduledOnly: true },
]);

function stationById(id) {
  const station = SOLID_OBJECTS.find((item) => item.id === id);
  if (!station) throw new Error(`Danial: unknown station ${id}`);
  return station;
}

// The room an activity belongs to is whichever room contains the station.
function roomOf(station) {
  const cx = station.x + station.width / 2;
  const cy = station.y + station.height / 2;
  const found = ROOMS.find((room) => cx >= room.x && cx < room.x + room.width && cy >= room.y && cy < room.y + room.height);
  if (!found) throw new Error(`Danial: station ${station.id} is not inside a room`);
  return found;
}

export const DANIAL_ACTIVITIES = Object.freeze(ACTIVITY_DEFS.map((def) => {
  const station = stationById(def.stationId);
  const room = roomOf(station);
  const descriptor = {
    id: def.stationId,
    stationId: def.stationId,
    room: room.id,
    roomTitle: room.title,
    label: def.label,
    animation: def.activity,
    work: def.work,
    scheduledOnly: def.scheduledOnly ?? false,
  };
  // `goal` resolves lazily (it needs the navigation graph) and is
  // non-enumerable so spreading or deep-comparing descriptors stays cheap.
  Object.defineProperty(descriptor, "goal", {
    enumerable: false,
    get: () => getDanialGoal(def.stationId),
  });
  return Object.freeze(descriptor);
}));

const WORK_ACTIVITY = DANIAL_ACTIVITIES.find((item) => item.work);
const GAMING_ACTIVITY = DANIAL_ACTIVITIES.find((item) => item.animation === "gaming");
const SLEEP_ACTIVITY = DANIAL_ACTIVITIES.find((item) => item.animation === "sleeping");
const WANDER_ACTIVITIES = Object.freeze(DANIAL_ACTIVITIES.filter((item) => !item.work && !item.scheduledOnly));

// ---------------------------------------------------------------- schedule

function validDate(date) {
  return date instanceof Date && Number.isFinite(date.getTime());
}

function toDate(date) {
  if (validDate(date)) return date;
  const converted = new Date(date);
  return validDate(converted) ? converted : null;
}

// 08:00:00.000 <= local time < 15:00:00.000, any day of the week.
export function isDanialWorkTime(date) {
  const hour = toDate(date)?.getHours();
  return hour >= DANIAL_WORK_START_HOUR && hour < DANIAL_WORK_END_HOUR;
}

const pad = (value) => String(value).padStart(2, "0");

function slotBounds(date) {
  const minute = Math.floor(date.getMinutes() / DANIAL_SLOT_MINUTES) * DANIAL_SLOT_MINUTES;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), minute, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), minute + DANIAL_SLOT_MINUTES, 0, 0);
  const startMs = start.getTime();
  const endMs = end.getTime() > startMs ? end.getTime() : startMs + DANIAL_SLOT_MS;
  return {
    key: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T${pad(start.getHours())}:${pad(start.getMinutes())}`,
    startMs,
    endMs,
  };
}

// Local calendar key of the five-minute slot containing `date`.
export function danialSlotKey(date) {
  const valid = toDate(date);
  return valid ? slotBounds(valid).key : "";
}

function unitRandom(random) {
  const value = typeof random === "function" ? Number(random()) : NaN;
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 1 - Number.EPSILON);
}

// Fixed nighttime/work periods never consume random or exclude their current
// activity. Only the ordinary wandering slots avoid repeating `previousId`.
export function getDanialActivity(date, random = Math.random, previousId = "") {
  const hour = toDate(date)?.getHours();
  if (hour >= 0 && hour < DANIAL_SLEEP_START_HOUR) return GAMING_ACTIVITY;
  if (hour >= DANIAL_SLEEP_START_HOUR && hour < DANIAL_WAKE_HOUR) return SLEEP_ACTIVITY;
  if (isDanialWorkTime(date)) return WORK_ACTIVITY;
  const choices = WANDER_ACTIVITIES.filter((item) => item.id !== previousId);
  return choices[Math.floor(unitRandom(random) * choices.length)];
}

// -------------------------------------------------------------- navigation

const DIRECTIONS = Object.freeze([
  Object.freeze({ x: 1, y: 0 }),
  Object.freeze({ x: -1, y: 0 }),
  Object.freeze({ x: 0, y: 1 }),
  Object.freeze({ x: 0, y: -1 }),
]);
const EPSILON = 1e-6;

let graphCache = null;

export function clearDanialNavigationCache() {
  graphCache = null;
}

function buildGraph() {
  const canStandAt = world.canStandAt;
  if (typeof canStandAt !== "function") throw new Error("Danial: world.js must export canStandAt(x, y)");
  if (!canStandAt(SPAWN.x, SPAWN.y)) throw new Error("Danial: SPAWN is not standable");

  const step = DANIAL_NAV_STEP;
  const iMin = -Math.floor(SPAWN.x / step);
  const iMax = Math.floor((WORLD.width - SPAWN.x) / step);
  const jMin = -Math.floor(SPAWN.y / step);
  const jMax = Math.floor((WORLD.height - SPAWN.y) / step);
  const width = iMax - iMin + 1;
  const height = jMax - jMin + 1;
  const px = (i) => SPAWN.x + i * step;
  const py = (j) => SPAWN.y + j * step;
  const open = new Uint8Array(width * height);
  const seen = new Uint8Array(width * height);
  const indexOf = (i, j) => (j - jMin) * width + (i - iMin);
  const iOf = (index) => (index % width) + iMin;
  const jOf = (index) => Math.floor(index / width) + jMin;

  // Flood fill on the cardinal lattice. A whole-footprint check at each node
  // is enough for the edges: the footprint at any point between two adjacent
  // nodes lies inside the union of the footprints at those nodes.
  const queue = [indexOf(0, 0)];
  open[queue[0]] = 1;
  seen[queue[0]] = 1;
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head];
    const i = iOf(index);
    const j = jOf(index);
    for (const direction of DIRECTIONS) {
      const ni = i + direction.x;
      const nj = j + direction.y;
      if (ni < iMin || ni > iMax || nj < jMin || nj > jMax) continue;
      const next = indexOf(ni, nj);
      if (seen[next]) continue;
      seen[next] = 1;
      if (canStandAt(px(ni), py(nj))) {
        open[next] = 1;
        queue.push(next);
      }
    }
  }

  const graph = {
    step,
    nodeCount: queue.length,
    fields: new Map(),
    routes: new Map(),
    goals: new Map(),
  };

  // Nearest lattice node (open) at an exact world point, or -1.
  graph.indexAt = (x, y) => {
    const fi = (x - SPAWN.x) / step;
    const fj = (y - SPAWN.y) / step;
    const i = Math.round(fi);
    const j = Math.round(fj);
    if (Math.abs(fi - i) * step > EPSILON || Math.abs(fj - j) * step > EPSILON) return -1;
    if (i < iMin || i > iMax || j < jMin || j > jMax) return -1;
    const index = indexOf(i, j);
    return open[index] ? index : -1;
  };
  graph.has = (x, y) => graph.indexAt(x, y) >= 0;
  graph.point = (index) => ({ x: px(iOf(index)), y: py(jOf(index)) });
  graph.nodes = () => queue.map((index) => graph.point(index));

  graph.nearestIndex = (x, y) => {
    let best = -1;
    let bestScore = Infinity;
    for (const index of queue) {
      const score = Math.hypot(px(iOf(index)) - x, py(jOf(index)) - y);
      if (score < bestScore - EPSILON) { best = index; bestScore = score; }
    }
    return best;
  };

  // Distance (in lattice steps) from every node to `goalIndex`.
  graph.field = (goalIndex) => {
    let field = graph.fields.get(goalIndex);
    if (field) return field;
    field = new Int32Array(width * height).fill(-1);
    field[goalIndex] = 0;
    const pending = [goalIndex];
    for (let head = 0; head < pending.length; head += 1) {
      const index = pending[head];
      const i = iOf(index);
      const j = jOf(index);
      for (const direction of DIRECTIONS) {
        const ni = i + direction.x;
        const nj = j + direction.y;
        if (ni < iMin || ni > iMax || nj < jMin || nj > jMax) continue;
        const next = indexOf(ni, nj);
        if (!open[next] || field[next] >= 0) continue;
        field[next] = field[index] + 1;
        pending.push(next);
      }
    }
    graph.fields.set(goalIndex, field);
    return field;
  };

  // Shortest route as corner waypoints (the start node is excluded, the goal
  // is last). Equal-length choices prefer going straight to avoid staircases.
  graph.routeIndices = (fromIndex, goalIndex) => {
    const cacheKey = fromIndex * 1000003 + goalIndex;
    const cached = graph.routes.get(cacheKey);
    if (cached) return cached;
    const field = graph.field(goalIndex);
    const corners = [];
    if (fromIndex !== goalIndex && field[fromIndex] >= 0) {
      let index = fromIndex;
      let heading = null;
      while (index !== goalIndex) {
        const i = iOf(index);
        const j = jOf(index);
        const ordered = heading ? [heading, ...DIRECTIONS.filter((item) => item !== heading)] : DIRECTIONS;
        let chosen = null;
        for (const direction of ordered) {
          const ni = i + direction.x;
          const nj = j + direction.y;
          if (ni < iMin || ni > iMax || nj < jMin || nj > jMax) continue;
          const next = indexOf(ni, nj);
          if (open[next] && field[next] === field[index] - 1) { chosen = { direction, next }; break; }
        }
        if (heading && chosen.direction !== heading) corners.push(index);
        heading = chosen.direction;
        index = chosen.next;
      }
      corners.push(goalIndex);
    }
    const route = Object.freeze(corners.map((index) => Object.freeze(graph.point(index))));
    graph.routes.set(cacheKey, route);
    return route;
  };

  // The point in front of a station: its centre minus half the body width,
  // two pixels below it. Reachable nodes in the body-height band along the
  // station's front win; if that band is blocked or unreachable (e.g. the
  // corpus bench's front is walled in by props) the nearest reachable free
  // node is used instead.
  graph.goalFor = (activityId) => {
    const cached = graph.goals.get(activityId);
    if (cached) return cached;
    const station = stationById(activityId);
    const ideal = {
      x: station.x + station.width / 2 - PLAYER_SIZE.width / 2,
      y: station.y + station.height + 2,
    };
    let best = -1;
    let bestScore = Infinity;
    let fallback = -1;
    let fallbackScore = Infinity;
    for (const index of queue) {
      const x = px(iOf(index));
      const y = py(jOf(index));
      const score = Math.hypot(x - ideal.x, y - ideal.y);
      const inBand = y >= ideal.y - EPSILON && y <= ideal.y + PLAYER_SIZE.height &&
        x >= station.x - PLAYER_SIZE.width && x <= station.x + station.width;
      if (inBand && score < bestScore - EPSILON) { best = index; bestScore = score; }
      if (score < fallbackScore - EPSILON) { fallback = index; fallbackScore = score; }
    }
    const chosen = best >= 0 ? best : fallback;
    const goal = Object.freeze({ ...graph.point(chosen), index: chosen, stationId: activityId });
    graph.goals.set(activityId, goal);
    return goal;
  };

  graph.route = (from, to) => {
    const fromIndex = graph.indexAt(from.x, from.y);
    const toIndex = graph.indexAt(to.x, to.y);
    if (fromIndex < 0 || toIndex < 0) return null;
    return graph.routeIndices(fromIndex, toIndex).map((point) => ({ ...point }));
  };

  return graph;
}

// Built once from the static world geometry and reused for every route.
export function getDanialNavigation() {
  if (!graphCache) graphCache = buildGraph();
  return graphCache;
}

export function getDanialGoal(activityId) {
  const { x, y } = getDanialNavigation().goalFor(activityId);
  return { x, y };
}

// ------------------------------------------------------------- actor state

function clampElapsed(elapsedMs) {
  if (typeof elapsedMs !== "number" || Number.isNaN(elapsedMs)) return 0;
  return Math.min(Math.max(elapsedMs, 0), DANIAL_MAX_FRAME_MS);
}

function facingToward(from, station) {
  const dx = station.x + station.width / 2 - (from.x + PLAYER_SIZE.width / 2);
  const dy = station.y + station.height / 2 - (from.y + PLAYER_SIZE.height / 2);
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

// Derived presentation fields. `activity` is the scheduled destination; the
// renderer should read `pose`/`displayLabel`, which only show the activity
// once Danial has actually arrived.
function withStatus(state) {
  const traveling = state.path.length > 0;
  const arrived = !traveling && state.x === state.goal.x && state.y === state.goal.y;
  return {
    ...state,
    arrived,
    traveling,
    activityStarted: arrived,
    status: arrived ? "arrived" : "traveling",
    pose: arrived ? state.activity.animation : "walking",
    displayLabel: arrived ? state.activity.label : "Walking",
  };
}

export function isDanialSleeping(state) {
  return state?.arrived === true && state.activity?.animation === "sleeping";
}

function box(actor) {
  // While in bed the body/interaction is on the bed, not an invisible obstacle
  // on the safe floor position retained for navigation after waking.
  if (isDanialSleeping(actor)) return { ...stationById(actor.activity.id) };
  return { x: actor.x, y: actor.y, width: PLAYER_SIZE.width, height: PLAYER_SIZE.height };
}

function collides(actor, other, margin = 1) {
  return actor.x < other.x + PLAYER_SIZE.width + margin && actor.x + PLAYER_SIZE.width + margin > other.x &&
    actor.y < other.y + PLAYER_SIZE.height + margin && actor.y + PLAYER_SIZE.height + margin > other.y;
}

function centerDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Conversation turns the resident toward the visitor, without touching his
// position, route or schedule. Keep the original heading for the safe resume.
export function startDanialConversation(state, visitor) {
  if (isDanialSleeping(state)) return state;
  if (!Number.isFinite(visitor?.x) || !Number.isFinite(visitor?.y)) return state;
  const coincident = state.x === visitor.x && state.y === visitor.y;
  return {
    ...state,
    conversationDirection: state.conversationDirection ?? state.direction,
    talking: true,
    moving: false,
    direction: coincident ? state.direction : facingToward(state, box(visitor)),
  };
}

export function endDanialConversation(state) {
  if (!state.talking) return state;
  const { talking, conversationDirection, ...rest } = state;
  return { ...rest, direction: conversationDirection ?? state.direction, moving: false };
}

export function createDanial(date = new Date(), random = Math.random) {
  const valid = toDate(date) ?? new Date();
  const activity = getDanialActivity(valid, random, "");
  const goal = getDanialNavigation().goalFor(activity.id);
  const slot = slotBounds(valid);
  const base = createPlayerState(goal.x, goal.y);
  return withStatus({
    ...base,
    id: "danial",
    direction: facingToward(goal, stationById(activity.id)),
    activity,
    slot: slot.key,
    slotStartMs: slot.startMs,
    slotEndMs: slot.endMs,
    goal: { x: goal.x, y: goal.y },
    path: [],
    elapsed: 0,
    blocked: null,
  });
}

// Plan a route for `actor` to `goal`. Mid-segment actors finish walking to
// the next lattice node along their current heading first, so rerouting
// never jumps.
function planPath(actor, goal) {
  const graph = getDanialNavigation();
  let fromIndex = graph.indexAt(actor.x, actor.y);
  const prefix = [];
  if (fromIndex < 0) {
    const ahead = actor.path?.[0];
    let snapped = -1;
    if (ahead) {
      const dx = ahead.x - actor.x;
      const dy = ahead.y - actor.y;
      const step = graph.step;
      let x = actor.x;
      let y = actor.y;
      if (Math.abs(dx) > EPSILON) {
        const cells = (actor.x - SPAWN.x) / step;
        x = SPAWN.x + step * (dx > 0 ? Math.ceil(cells - EPSILON) : Math.floor(cells + EPSILON));
      } else if (Math.abs(dy) > EPSILON) {
        const cells = (actor.y - SPAWN.y) / step;
        y = SPAWN.y + step * (dy > 0 ? Math.ceil(cells - EPSILON) : Math.floor(cells + EPSILON));
      }
      snapped = graph.indexAt(x, y);
    }
    fromIndex = snapped >= 0 ? snapped : graph.nearestIndex(actor.x, actor.y);
    prefix.push({ ...graph.point(fromIndex) });
  }
  const route = graph.routeIndices(fromIndex, goal.index).map((point) => ({ ...point }));
  return [...prefix, ...route];
}

function reschedule(state, date, random) {
  const slot = slotBounds(date);
  const activity = getDanialActivity(date, random, state.activity.id);
  const base = { ...state, slot: slot.key, slotStartMs: slot.startMs, slotEndMs: slot.endMs };
  if (activity.id === state.activity.id) return base;
  const goal = getDanialNavigation().goalFor(activity.id);
  return withStatus({
    ...base,
    activity,
    goal: { x: goal.x, y: goal.y },
    path: planPath(state, goal),
    elapsed: 0,
    blocked: null,
  });
}

// Advance Danial by one frame. `date` is only inspected when it leaves the
// current slot (compared as a timestamp), so calling this every frame costs
// no calendar work. Returns a new state; the input is never mutated.
export function advanceDanial(state, date, elapsedMs, { player = null, move = stepPlayer, random = Math.random } = {}) {
  if (state.talking) return state;
  const dt = clampElapsed(elapsedMs);
  let current = state;

  const time = date instanceof Date ? date.getTime() : Number(date);
  if (Number.isFinite(time) && (time >= current.slotEndMs || time < current.slotStartMs)) {
    current = reschedule(current, date instanceof Date ? date : new Date(time), random);
  }

  // Self-heal: arrived state that is not standing on its goal gets a route.
  if (current.path.length === 0 && (current.x !== current.goal.x || current.y !== current.goal.y)) {
    const goal = getDanialNavigation().goalFor(current.activity.id);
    current = withStatus({ ...current, path: planPath(current, goal) });
  }

  let actor = { ...current, path: [...current.path] };
  let moved = false;
  let blocked = null;
  let remaining = dt;

  for (let guard = 0; remaining > EPSILON && actor.path.length > 0 && guard < 64; guard += 1) {
    const target = actor.path[0];
    const dx = target.x - actor.x;
    const dy = target.y - actor.y;
    const distance = Math.abs(dx) + Math.abs(dy);
    const direction = Math.abs(dx) > EPSILON
      ? { x: Math.sign(dx), y: 0 }
      : { x: 0, y: Math.sign(dy) };
    const stepMs = Math.min(remaining, distance / PLAYER_SPEED * 1000);
    const expected = PLAYER_SPEED * stepMs / 1000;

    const result = move(actor, direction, stepMs);
    const travelled = Math.abs(result.x - actor.x) + Math.abs(result.y - actor.y);
    if (travelled <= EPSILON) { blocked = "obstacle"; break; }

    if (player && collides(result, player) && centerDistance(result, player) <= centerDistance(actor, player)) {
      blocked = "player";
      break;
    }

    actor = { ...actor, ...result, path: actor.path };
    moved = true;
    if (travelled < expected - EPSILON) { blocked = "obstacle"; break; }
    remaining -= stepMs;
    if (Math.abs(target.x - actor.x) + Math.abs(target.y - actor.y) <= EPSILON) {
      actor.x = target.x;
      actor.y = target.y;
      actor.path = actor.path.slice(1);
    }
  }

  const arrivedNow = current.path.length > 0 && actor.path.length === 0;
  const station = stationById(actor.activity.id);
  const next = {
    ...actor,
    moving: moved,
    blocked,
    direction: arrivedNow ? facingToward(actor, station) : actor.direction,
    elapsed: arrivedNow ? 0 : current.elapsed + dt,
  };
  return withStatus(next);
}

// Interaction descriptor shaped like the stations and seats in world.js.
export function danialAction(state) {
  const { x, y, width, height } = box(state);
  const target = { x, y, width, height };
  const sleeping = isDanialSleeping(state);
  return {
    id: "danial",
    kind: "npc",
    label: "Danial",
    actionLabel: sleeping ? "Sleeping until 07:00" : "Talk to Danial",
    ...(sleeping ? { sleeping: true } : {}),
    accent: "cyan",
    target,
    footprint: { ...target },
  };
}

export { box as danialBox };
