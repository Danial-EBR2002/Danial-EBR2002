import { DOORS, PLAYER_SIZE, MAX_FRAME_MS, INTERACT_REACH, stepPlayer } from "./world.js";

// Sliding doors. Pure state transitions: nothing here touches the DOM, the
// clock or the input layer. Door geometry comes from DOORS and actor geometry
// from PLAYER_SIZE, so the walls in world.js stay the single source of truth.
export const DOOR_OPEN_MS = 280;          // full close -> open (or back) travel time
export const DOOR_HOLD_MS = 600;          // stay open this long after the last actor leaves
export const DOOR_REACH = INTERACT_REACH; // vertical proximity (px) that triggers opening
export const DOOR_PASSABLE_OPENNESS = 0.98;

const clamp01 = (value) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

function closedState(door) {
  return { room: door.room, openness: 0, holdMs: 0 };
}

export function createDoorStates() {
  return DOORS.map(closedState);
}

// One entry per DOORS descriptor, in DOORS order. Missing, unknown or
// malformed entries become closed doors; values are clamped to valid ranges.
export function normalizeDoorStates(states) {
  const list = Array.isArray(states) ? states : [];
  return DOORS.map((door) => {
    const entry = list.find((item) => item && typeof item === "object" && item.room === door.room);
    if (!entry) return closedState(door);
    const holdMs = Number.isFinite(entry.holdMs) ? Math.min(DOOR_HOLD_MS, Math.max(0, entry.holdMs)) : 0;
    return { ...entry, room: door.room, openness: clamp01(entry.openness), holdMs };
  });
}

export function isDoorPassable(state) {
  return Number.isFinite(state?.openness) && state.openness >= DOOR_PASSABLE_OPENNESS;
}

// Two sliding panels inside the DOORS rectangle: each retracts toward its own
// jamb as `openness` rises. Panels have zero width once fully open.
export function doorPanelRects(door, openness) {
  const open = clamp01(openness);
  const half = door.width / 2;
  const width = half * (1 - open);
  return {
    left: { x: door.x, y: door.y, width, height: door.height },
    right: { x: door.x + door.width - width, y: door.y, width, height: door.height },
  };
}

function actorBox(actor) {
  if (!actor || typeof actor !== "object" || !Number.isFinite(actor.x) || !Number.isFinite(actor.y)) return null;
  return { x: actor.x, y: actor.y, width: PLAYER_SIZE.width, height: PLAYER_SIZE.height };
}

function overlapsRect(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y;
}

function nearDoor(box, door) {
  const horizontal = box.x < door.x + door.width && box.x + box.width > door.x;
  if (!horizontal) return false;
  const gapY = Math.max(door.y - (box.y + box.height), box.y - (door.y + door.height), 0);
  return gapY <= DOOR_REACH;
}

function actorList(actors) {
  const list = Array.isArray(actors) ? actors : actors ? [actors] : [];
  return list.map(actorBox).filter(Boolean);
}

// Advance every door by `elapsedMs`. Returns a new array; inputs are untouched.
// Invalid, zero or negative elapsed leaves the (normalized) states unchanged.
export function advanceDoors(states, actors, elapsedMs, reducedMotion = false) {
  const current = normalizeDoorStates(states);
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return current;
  const boxes = actorList(actors);
  const reduced = Boolean(reducedMotion);
  const dt = Math.min(elapsedMs, MAX_FRAME_MS);

  return current.map((state, index) => {
    const door = DOORS[index];
    // An occupied doorway never closes (and snaps open if it somehow is not).
    if (boxes.some((box) => overlapsRect(box, door))) {
      return { ...state, openness: 1, holdMs: DOOR_HOLD_MS };
    }
    if (boxes.some((box) => nearDoor(box, door))) {
      const openness = reduced ? 1 : Math.min(1, state.openness + dt / DOOR_OPEN_MS);
      return { ...state, openness, holdMs: DOOR_HOLD_MS };
    }
    if (reduced) {
      const holdMs = Math.max(0, state.holdMs - elapsedMs);
      return { ...state, openness: holdMs > 0 ? 1 : 0, holdMs };
    }
    // Nobody nearby: keep opening through the hold, then close gradually.
    const held = Math.min(dt, state.holdMs);
    let openness = state.holdMs > 0 ? Math.min(1, state.openness + held / DOOR_OPEN_MS) : state.openness;
    openness = Math.max(0, openness - (dt - held) / DOOR_OPEN_MS);
    return { ...state, openness, holdMs: state.holdMs - held };
  });
}

// Whether moving a player box from `from` to `to` crosses into a door that is
// not fully open. A box already inside the doorway may always move on, so an
// actor is never trapped.
function entersClosedDoor(from, to, gates) {
  return gates.some(({ door, passable }) =>
    !passable && overlapsRect(to, door) && !overlapsRect(from, door));
}

// stepPlayer with door gating. World collision (walls, furniture, bounds) is
// still decided by stepPlayer; this only vetoes entering a not-fully-open
// door, per axis so diagonal input slides along the door instead of through.
export function stepThroughDoors(player, direction, elapsedMs, states) {
  if (player?.seat) return player;
  const stepped = stepPlayer(player, direction, elapsedMs);
  const gates = normalizeDoorStates(states).map((state, index) => ({
    door: DOORS[index], passable: isDoorPassable(state),
  }));
  const boxAt = (x, y) => ({ x, y, width: PLAYER_SIZE.width, height: PLAYER_SIZE.height });

  let x = player.x;
  if (stepped.x !== x && !entersClosedDoor(boxAt(x, player.y), boxAt(stepped.x, player.y), gates)) x = stepped.x;
  let y = player.y;
  if (stepped.y !== y && !entersClosedDoor(boxAt(x, y), boxAt(x, stepped.y), gates)) y = stepped.y;

  return { ...player, x, y, direction: stepped.direction, moving: x !== player.x || y !== player.y };
}
