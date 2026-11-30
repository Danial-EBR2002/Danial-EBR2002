import test from "node:test";
import assert from "node:assert/strict";
import { FLOOR_STYLES, PALETTE, RUG_PALETTES, renderWorld } from "../src/renderer.js";
import { PALETTE as SPRITE_PALETTE } from "../src/sprite.js";
import { getEnvironment, NIGHT_ENVIRONMENT } from "../src/environment.js";
import { createDanial, danialAction } from "../src/danial.js";
import {
  CORRIDOR, DOORS, INTERACTABLES, PANEL_IDS, PONG_ARCADE, ROOMS, SCENERY, SOLID_OBJECTS, WALLS, WORLD, createPlayerState,
} from "../src/world.js";

function recordingContext() {
  const calls = [];
  const labels = [];
  const composites = [];
  const saved = [];
  const context = {
    fillStyle: "",
    globalCompositeOperation: "source-over",
    save() { saved.push(this.globalCompositeOperation); },
    restore() { this.globalCompositeOperation = saved.pop(); },
    fillRect(x, y, width, height) {
      calls.push([x, y, width, height, this.fillStyle]);
      composites.push(this.globalCompositeOperation);
    },
    strokeRect() {},
    fillText(value) {
      labels.push(value);
    },
  };
  return { context, calls, labels, composites };
}

function render(options = {}) {
  const { time = 0, reducedMotion = false, visited = new Set(), player = createPlayerState(300, 179), nearby = null, scene = {} } = options;
  const recorded = recordingContext();
  renderWorld(recorded.context, player, nearby, time, reducedMotion, visited, scene);
  return recorded;
}

const inside = (call, area) =>
  call[0] >= area.x && call[1] >= area.y && call[0] + call[2] <= area.x + area.width && call[1] + call[3] <= area.y + area.height;
const touches = (call, area) =>
  call[0] < area.x + area.width && call[0] + call[2] > area.x && call[1] < area.y + area.height && call[1] + call[3] > area.y;
// A region's artwork in local coordinates, so two copies can be compared.
const signature = (calls, area) => JSON.stringify(calls.filter((call) => inside(call, area))
  .map(([x, y, w, h, fill]) => [x - area.x, y - area.y, w, h, fill]));
const colorsIn = (calls, area) => new Set(calls.filter((call) => inside(call, area)).map((call) => call[4]));
const first = (list, predicate) => list.find(predicate);

test("idle sprite animates and reduced motion keeps it still", () => {
  // The sprite is the only thing painted with its own palette.
  const spriteColors = new Set(Object.values(SPRITE_PALETTE));
  const sprite = (recorded) => recorded.calls.filter((call) => spriteColors.has(call[4]));
  assert.ok(sprite(render()).length > 40, "the character is drawn");
  assert.notDeepEqual(sprite(render({ time: 0 })), sprite(render({ time: 1100 })));
  assert.deepEqual(sprite(render({ time: 0, reducedMotion: true })), sprite(render({ time: 1100, reducedMotion: true })));
  assert.deepEqual(render({ time: 0, reducedMotion: true }).calls, render({ time: 1100, reducedMotion: true }).calls);
});

test("the character carries a name tag and the file counter reflects opened stations", () => {
  const none = render();
  assert.ok(none.calls.some((call) => call[4] === PALETTE.nameTag && call[3] === 9), "name tag plate");
  assert.ok(none.labels.includes(`FILES 0/${PANEL_IDS.length}`));

  const all = render({ visited: new Set(PANEL_IDS) });
  assert.ok(all.labels.includes(`FILES ${PANEL_IDS.length}/${PANEL_IDS.length}`));
  // Each visited station adds a check mark on its marker.
  assert.ok(all.calls.length > none.calls.length);
});

test("walking leaves dust behind unless reduced motion is requested", () => {
  const walking = { ...createPlayerState(300, 179), moving: true };
  const idle = { ...walking, moving: false };
  const dust = (recorded) => recorded.calls.filter((call) => call[4].startsWith(PALETTE.dust));
  assert.ok(dust(render({ player: walking, time: 200 })).length > 0);
  assert.equal(dust(render({ player: idle, time: 200 })).length, 0);
  assert.equal(dust(render({ player: walking, time: 200, reducedMotion: true })).length, 0);
});

test("interior walls and doorways are drawn from the collision data", () => {
  const { calls } = render();
  for (const wall of WALLS) {
    assert.ok(calls.some((call) => call[0] === wall.x && call[1] === wall.y && call[2] === wall.width && call[3] === wall.height),
      "every wall rectangle is painted");
  }
  for (const door of DOORS) {
    assert.ok(calls.some((call) => call[0] === door.x && call[1] === door.y && call[2] === door.width && call[3] === door.height),
      `${door.room} door plate is painted`);
  }
});

test("the focused object gets a highlight and a key prompt, and stations show a check once opened", () => {
  const station = INTERACTABLES[0];
  const plain = render();
  const focused = render({ nearby: station });
  const gold = (recorded) => recorded.calls.filter((call) => call[4] === PALETTE.focus || call[4] === PALETTE.focusDim).length;
  assert.ok(gold(focused) > gold(plain), "corner brackets and key cap are drawn");

  const checked = render({ visited: new Set([station.panel]) });
  const white = (recorded) => recorded.calls.filter((call) => call[4] === PALETTE.white && call[2] === 1 && call[3] === 1).length;
  assert.ok(white(checked) > white(plain), "a visited station shows a check mark");
});

test("reduced motion freezes every ambient animation", () => {
  const still = (time) => render({ time, reducedMotion: true }).calls;
  assert.deepEqual(still(0), still(900));
  assert.deepEqual(still(0), still(37123));
  assert.notDeepEqual(render({ time: 0 }).calls, render({ time: 900 }).calls);

  // Lamps, window dust, server LEDs, door lamps, sconces and the SDN packet each
  // animate in their own region, and each region freezes under reduced motion.
  const byId = (id) => SCENERY.find((item) => item.id === id);
  const regions = {
    "floor lamp": byId("cmd-lamp"),
    "window light and dust": byId("eng-light"),
    "server rack LEDs": SOLID_OBJECTS.find((solid) => solid.id === "server-racks"),
    "SDN cabinet": { x: 140, y: 216, width: 40, height: 50 },
    "door lamp": DOORS[0],
    "wall sconce": byId("hall-sconce-a"),
    "wall dashboards": byId("infra-screens"),
  };
  for (const [name, region] of Object.entries(regions)) {
    const at = (time, reducedMotion) => render({ time, reducedMotion }).calls.filter((call) => touches(call, region));
    assert.notDeepEqual(at(0, false), at(700, false), `${name} animates`);
    assert.deepEqual(at(0, true), at(700, true), `${name} freezes under reduced motion`);
  }
});

test("rendering is deterministic and never touches Math.random", () => {
  const original = Math.random;
  Math.random = () => { throw new Error("art must be deterministic"); };
  try {
    const a = render({ time: 1234 }).calls;
    const b = render({ time: 1234 }).calls;
    assert.deepEqual(a, b);
  } finally {
    Math.random = original;
  }
});

test("every draw call sits on integer pixels inside the world", () => {
  for (const options of [{}, { time: 777 }, { reducedMotion: true }, { player: { ...createPlayerState(300, 179), moving: true }, time: 350 }]) {
    for (const [x, y, width, height, fill] of render(options).calls) {
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(width) && Number.isInteger(height),
        `fractional rect ${[x, y, width, height, fill]}`);
      assert.ok(width > 0 && height > 0, `empty rect ${[x, y, width, height, fill]}`);
      assert.ok(x >= -4 && y >= -8 && x + width <= WORLD.width + 4 && y + height <= WORLD.height + 4,
        `rect leaves the world ${[x, y, width, height, fill]}`);
    }
  }
});

test("each room has its own floor, painted inside the room", () => {
  const { calls } = render();
  const floors = ROOMS.map((room) => room.floor);
  assert.equal(new Set(floors).size, ROOMS.length, "no two rooms share a floor style");
  const tones = new Set();
  for (const room of ROOMS) {
    const style = FLOOR_STYLES[room.floor];
    const colors = room.floor === "tile" ? [style.green, style.cream, style.greenDark] : style.tones;
    for (const color of colors) {
      assert.ok(!tones.has(color), `${room.id} floor colour ${color} is unique`);
      tones.add(color);
    }
    const painted = calls.filter((call) => colors.includes(call[4]) && inside(call, room));
    assert.ok(painted.length > 30, `${room.id} floor is drawn (${painted.length} pieces)`);
  }
  assert.ok(calls.some((call) => call[4] === FLOOR_STYLES.hall.tones[0]), "the corridor has planks of its own");
});

test("only exterior windows show a skyline, while every window keeps its distinct shutters", () => {
  const { calls } = render();
  const curtain = { coral: PALETTE.coral, teal: PALETTE.teal, gold: PALETTE.gold };
  const windows = SCENERY.filter((item) => item.kind === "window");
  const seen = new Set();
  for (const item of windows) {
    const colors = colorsIn(calls, item);
    const exterior = ["cmd-window", "eng-window", "bed-window"].includes(item.id);
    for (const sky of [NIGHT_ENVIRONMENT.skyDeep, NIGHT_ENVIRONMENT.skyMid, NIGHT_ENVIRONMENT.skyLight, NIGHT_ENVIRONMENT.skyGlow]) {
      assert.equal(colors.has(sky), exterior, `${item.id} ${exterior ? "shows" : "must not show"} sky ${sky}`);
    }
    assert.equal(colors.has(NIGHT_ENVIRONMENT.city), exterior, `${item.id} only has city towers if it faces outside`);
    if (!exterior) assert.ok(colors.has(FLOOR_STYLES.hall.tones[0]), `${item.id} looks into the corridor`);
    assert.ok(colors.has(curtain[item.variant]), `${item.id} hangs ${item.variant} curtains`);
    assert.ok(colors.has(PALETTE.brass), `${item.id} has a curtain rod`);
    seen.add(item.variant);
  }
  assert.ok(seen.size >= 3, "windows use at least three curtain colours");
});

test("bookshelves are packed with coloured books and no two look alike", () => {
  const { calls } = render();
  const shelves = SCENERY.filter((item) => item.kind === "bookshelf");
  const signatures = new Set();
  for (const item of shelves) {
    const colors = colorsIn(calls, item);
    colors.delete(PALETTE.walnut); colors.delete(PALETTE.walnutDark); colors.delete(PALETTE.wood);
    assert.ok(colors.size >= 5, `${item.id} shows ${colors.size} book colours`);
    const books = calls.filter((call) => inside(call, item) && call[3] >= 4 && call[2] <= 4 && call[2] >= 2);
    assert.ok(books.length >= 8, `${item.id} holds ${books.length} books`);
    const pattern = signature(calls, item);
    assert.ok(!signatures.has(pattern), `${item.id} duplicates another shelf`);
    signatures.add(pattern);
  }
});

test("circuit floor panels lie under the furniture, each with its own pattern", () => {
  const { calls } = render();
  const rugs = SCENERY.filter((item) => item.kind === "rug");
  const signatures = new Set();
  for (const item of rugs) {
    const palette = RUG_PALETTES[item.variant];
    if (palette) {
      const colors = colorsIn(calls, { x: item.x - 2, y: item.y, width: item.width + 4, height: item.height });
      for (const color of [palette.border, palette.base, palette.stripe, palette.field, palette.accent]) {
        assert.ok(colors.has(color), `${item.id} weaves ${color}`);
      }
    }
    const pattern = signature(calls, { x: item.x - 2, y: item.y, width: item.width + 4, height: item.height });
    assert.ok(!signatures.has(pattern), `${item.id} duplicates another rug`);
    signatures.add(pattern);
  }
  // Rugs are floor art: they are painted before any wall slab or furniture.
  const rugIndex = calls.findIndex((call) => call[4] === RUG_PALETTES.coral.border);
  const slabIndex = calls.findIndex((call) => call[4] === PALETTE.walnutDark && call[3] === 3 && call[1] === 21);
  assert.ok(rugIndex >= 0 && slabIndex > rugIndex, "rugs are drawn beneath the walls");
});

test("potted plants come in three leaf shapes with terracotta pots", () => {
  const { calls } = render();
  const byVariant = new Map();
  for (const item of SCENERY.filter((entry) => entry.kind === "plant")) {
    const colors = colorsIn(calls, item);
    assert.ok(colors.has(PALETTE.terracotta), `${item.id} sits in a terracotta pot`);
    assert.ok(colors.has(PALETTE.leaf) || colors.has(PALETTE.leafDark), `${item.id} has leaves`);
    const pattern = signature(calls, item);
    if (!byVariant.has(item.variant)) byVariant.set(item.variant, new Set());
    byVariant.get(item.variant).add(pattern);
  }
  assert.deepEqual([...byVariant.keys()].sort(), ["fern", "monstera", "snake"]);
  const patterns = [...byVariant.values()].map((set) => [...set][0]);
  assert.equal(new Set(patterns).size, 3, "monstera, fern and snake plant are drawn differently");
});

test("props are depth-sorted against the player by their base line", () => {
  const plant = SCENERY.find((item) => item.id === "cmd-plant-big");
  const base = plant.solid.y + plant.solid.height;
  const rim = (call) => call[4] === PALETTE.terracotta && call[0] === plant.solid.x && call[1] === base - 10;
  const outline = (call) => call[4] === SPRITE_PALETTE.O;
  const order = (player) => {
    const { calls } = render({ player });
    return { sprite: calls.findIndex(outline), pot: calls.findIndex(rim) };
  };
  const behind = order(createPlayerState(plant.solid.x - 20, base - 40));
  assert.ok(behind.pot > behind.sprite && behind.sprite >= 0, "the plant covers a player standing behind it");
  const front = order(createPlayerState(plant.solid.x - 20, base + 4));
  assert.ok(front.sprite > front.pot && front.pot >= 0, "the player stands in front of the plant");
});

test("room signs are bitmap plaques with no anti-aliased text", () => {
  const { calls, labels } = render();
  for (const room of ROOMS) {
    const { sign } = room;
    assert.ok(calls.some((call) => call[0] === sign.x && call[1] === sign.y && call[2] === sign.width && call[3] === sign.height),
      `${room.id} plaque is painted`);
    const letters = calls.filter((call) => call[2] === 1 && call[3] === 1 && call[4] === PALETTE.creamLight && inside(call, sign));
    assert.ok(letters.length >= room.title.replace(/[ /]/g, "").length * 6, `${room.id} title is spelled in pixels`);
    assert.ok(!labels.includes(room.title), `${room.id} title is not canvas text`);
  }
});

test("every prop and station is painted inside its own sprite box", () => {
  const { calls } = render();
  for (const item of SCENERY.filter((entry) => entry.layer === "prop")) {
    const area = { x: item.x - 2, y: item.y - 8, width: item.width + 4, height: item.height + 12 };
    const painted = calls.filter((call) => touches(call, item) && inside(call, area));
    assert.ok(painted.length >= 8, `${item.id} has artwork (${painted.length})`);
  }
  for (const station of INTERACTABLES) {
    const painted = calls.filter((call) => inside(call, { x: station.target.x - 4, y: station.target.y - 4, width: station.target.width + 8, height: station.target.height + 8 }));
    assert.ok(painted.length >= 30, `${station.id} workstation is richly drawn (${painted.length})`);
  }
  assert.ok(first(calls, (call) => call[4] === PALETTE.amber), "amber lamp light is present");
});

test("occupied chairs draw behind the avatar and keep the interaction highlight", () => {
  const player = { ...createPlayerState(345,82), seat:{id:"eng-armchair",phase:"seated",elapsed:240} };
  const nearby = {id:"eng-armchair",kind:"seat",accent:"gold",target:{x:336,y:84,width:32,height:32}};
  const plain=render({player,reducedMotion:true}), focused=render({player,nearby,reducedMotion:true});
  assert.ok(focused.calls.length>plain.calls.length);
  const fabric=plain.calls.findIndex(c=>c[0]===337&&c[1]===84&&c[4]===PALETTE.tealDark);
  const head=plain.calls.findIndex(c=>c[4]===SPRITE_PALETTE.H&&c[0]>=340&&c[0]<365);
  assert.ok(fabric>=0&&head>fabric,"chair back stays behind the seated body");
  assert.deepEqual(render({player,reducedMotion:true,time:0}).calls,render({player,reducedMotion:true,time:800}).calls);
});

test("cyberpunk decks stay dark and each room has a data-aligned neon rail", () => {
  const { calls } = render({ reducedMotion: true });
  const accents = { purple: PALETTE.magenta, cyan: PALETTE.cyan, green: PALETTE.sage, gold: PALETTE.gold };
  for (const room of ROOMS) {
    const floor = FLOOR_STYLES[room.floor];
    const tones = floor.tones ?? [floor.cream, floor.green, floor.greenDark];
    for (const color of tones) {
      const channels = color.match(/[a-f0-9]{2}/gi).map((value) => parseInt(value, 16));
      assert.ok(Math.max(...channels) < 100, `${room.id} has a dark floor, not a bright neon field`);
    }
    assert.ok(calls.some(([x, y, w, h, color]) => x === room.x + 5 && y === room.y + room.height - 5
      && w === room.width - 10 && h === 1 && color === accents[room.accent]), `${room.id} has a recessed rail`);
  }
});

test("night windows contain rain that freezes with reduced motion", () => {
  const windows = SCENERY.filter((item) => ["cmd-window", "eng-window", "bed-window"].includes(item.id));
  const rain = (options) => render(options).calls.filter((call) => call[4] === "rgba(145, 250, 255, .28)");
  const drops = rain({ time: 0 });
  assert.equal(drops.length, windows.length * 3);
  assert.ok(drops.every((drop) => windows.some((window) => inside(drop, window))));
  assert.notDeepEqual(drops, rain({ time: 450 }));
  assert.deepEqual(rain({ time: 0, reducedMotion: true }), rain({ time: 450, reducedMotion: true }));
});

test("corridor-facing glass has no outdoor shafts or animated weather at any time of day", () => {
  const interior = SCENERY.filter((item) => ["proj-window", "comm-window"].includes(item.id));
  const lights = SCENERY.filter((item) => ["proj-light", "comm-light"].includes(item.id));
  assert.equal(interior.length, 2);
  for (const hour of [6, 12, 18, 23]) {
    const environment = getEnvironment(new Date(2026, 0, 15, hour));
    const scene = { environment };
    const start = render({ scene, time: 0 }).calls;
    const later = render({ scene, time: 900 }).calls;
    for (const window of interior) {
      assert.equal(signature(start, window), signature(later, window), `${window.id} has no moving rain`);
      const colors = colorsIn(start, window);
      for (const key of ["skyDeep", "skyMid", "skyLight", "skyGlow", "city"]) {
        assert.ok(!colors.has(environment[key]), `${window.id} does not show ${key} at ${hour}`);
      }
    }
    for (const light of lights) {
      assert.ok(!start.some((call) => call[0] === light.x && call[1] === light.y && call[4] === `${environment.light}26`),
        `${light.id} cannot cast an outdoor shaft from the hallway`);
    }
    assert.ok(start.some((call) => call[4] === `${environment.light}26`), "exterior windows still cast light");
  }
});

test("wall-clock lighting colours the world and exterior sky beneath readable interaction markers", () => {
  const baseline = render({ reducedMotion: true }).calls;
  const variants = [];
  for (const [hour, minute] of [[6, 30], [12, 0], [18, 0]]) {
    const environment = getEnvironment(new Date(2026, 0, 15, hour, minute));
    const scene = { environment };
    const { calls, composites, context } = render({ scene, reducedMotion: true });
    variants.push(JSON.stringify(calls));
    const lighting = calls.findIndex(([x, y, width, height, fill]) => x === 0 && y === 0
      && width === WORLD.width && height === WORLD.height && fill === environment.ambient);
    assert.ok(lighting > 0, "the entire room environment receives daylight");
    assert.equal(composites[lighting], "soft-light");
    assert.ok(calls.findIndex((call) => call[4] === PALETTE.nameTag) > lighting, "name tags remain above the lighting");
    assert.ok(composites.slice(lighting + 1).every((mode) => mode === "source-over"));
    assert.equal(context.globalCompositeOperation, "source-over", "compositing state does not leak");
    for (const window of SCENERY.filter((item) => ["cmd-window", "eng-window"].includes(item.id))) {
      const colors = colorsIn(calls, window);
      for (const key of ["skyDeep", "skyMid", "skyLight", "skyGlow", "city"]) assert.ok(colors.has(environment[key]), key);
    }
    assert.deepEqual(calls, render({ scene, reducedMotion: true, time: 37123 }).calls,
      "reduced motion freezes animation without forcing the night palette");
  }
  assert.equal(new Set(variants).size, variants.length);
  assert.deepEqual(render({ scene: { environment: getEnvironment(new Date(2026, 0, 15, 23)) }, reducedMotion: true }).calls,
    baseline, "returning to night restores the original palette without shared-state leakage");
});

test("sliding door leaves shrink inside their shared geometry while opening", () => {
  for (const door of DOORS) {
    const panels = (openness) => render({ scene: { doors: [{ room: door.room, openness }] } }).calls
      .filter((call) => inside(call, door) && call[1] === door.y + 5
        && call[3] === door.height - 6 && call[4] === PALETTE.woodDark);
    const closed = panels(0), half = panels(0.5), open = panels(1);
    assert.equal(closed.length, 2, door.room);
    assert.equal(half.length, 2, door.room);
    assert.equal(open.length, 0, door.room);
    assert.ok(half.every((call, index) => call[2] < closed[index][2]));
  }
});

test("visitor and Danial render separately with activity and conversation feedback", () => {
  const npc = { ...createPlayerState(85, 111), id: "danial", arrived: true, elapsed: 0,
    activity: { animation: "typing", label: "CSIO" } };
  const recorded = render({ scene: { danial: npc } });
  assert.equal(recorded.calls.filter((call) => call[4] === PALETTE.nameTag && call[3] === 9).length, 2);
  const activity = (animation, elapsed, reducedMotion = false) => render({ reducedMotion, time: elapsed,
    scene: { danial: { ...npc, elapsed, activity: { ...npc.activity, animation } } } }).calls;
  for (const animation of ["typing", "inspecting", "reading", "coffee", "gaming"]) {
    assert.notDeepEqual(activity(animation, 0), activity(animation, 500), `${animation} animates`);
    assert.deepEqual(activity(animation, 0, true), activity(animation, 500, true), `${animation} respects reduced motion`);
  }
  const reading = activity("reading", 0, true), coffee = activity("coffee", 0, true);
  assert.notDeepEqual(reading, coffee, "activities have different artwork");
});

test("Danial puts away his activity terminal while facing a conversation partner", () => {
  const npc = { ...createPlayerState(85, 111), id: "danial", arrived: true, elapsed: 0,
    activity: { animation: "typing", label: "CSIO" } };
  const terminalLine = (call) => call[0] === npc.x + 2 && call[1] === npc.y + 14
    && call[2] === 7 && call[3] === 1 && call[4] === PALETTE.cyan;
  assert.ok(render({ scene: { danial: npc }, reducedMotion: true }).calls.some(terminalLine));
  assert.equal(render({ scene: { danial: { ...npc, direction: "right", talking: true } }, reducedMotion: true }).calls.some(terminalLine), false);
});

test("the bedroom renders gaming equipment and a sleeping owner on the mattress", () => {
  const bed = SOLID_OBJECTS.find((solid) => solid.id === "bedroom-bed");
  const game = createDanial(new Date(2026, 0, 15, 1));
  const sleeping = createDanial(new Date(2026, 0, 15, 3));
  const sleepingFrame = (elapsed, reducedMotion = false) => render({ time: elapsed, reducedMotion,
    scene: { danial: { ...sleeping, elapsed } } });
  const { calls } = sleepingFrame(0, true);
  const hair = calls.filter((call) => call[4] === SPRITE_PALETTE.H);
  assert.ok(hair.length > 20, "the owner keeps his recognizable pixel hair");
  assert.ok(hair.every((call) => inside(call, bed)), "sleeping head is on the pillow, not standing on the floor");
  assert.ok(!calls.some(([x, y, w, h, color]) => x === sleeping.x + 21 && y === sleeping.y - 8
    && w === 13 && h === 9 && color === PALETTE.walnutDark), "no talk bubble while sleeping");
  const pillow = calls.findIndex(([x, y, w, h, color]) => x === bed.x + 8 && y === bed.y + 4 && color === PALETTE.white);
  assert.ok(pillow >= 0 && calls.indexOf(hair[0]) > pillow, "the bed draws behind its occupant");
  assert.notDeepEqual(sleepingFrame(0).calls, sleepingFrame(1300).calls);
  assert.deepEqual(sleepingFrame(0, true).calls, sleepingFrame(1300, true).calls);
  const focused = render({ reducedMotion: true, scene: { danial: sleeping }, nearby: danialAction(sleeping) });
  assert.ok(focused.calls.length > calls.length, "sleep interaction highlights the bed");
  const gaming = render({ scene: { danial: game }, reducedMotion: true });
  assert.ok(gaming.calls.some(([x, y, w, h, color]) => x === game.x + 3 && y === game.y + 14
    && w === 3 && h === 1 && color === PALETTE.creamLight), "a gamepad, not a work terminal");
  for (const frame of [gaming, sleepingFrame(1300)]) {
    assert.ok(frame.calls.every(([x, y, w, h]) => [x, y, w, h].every(Number.isInteger)
      && x >= -4 && y >= -8 && x + w <= WORLD.width + 4 && y + h <= WORLD.height + 4));
  }
});

test("room service hatches and ambient floor bands stay within their source rooms", () => {
  const { calls } = render({ reducedMotion: true });
  const accents = { purple: PALETTE.magenta, cyan: PALETTE.cyan, green: PALETTE.sage, gold: PALETTE.gold };
  for (const room of ROOMS) {
    const hatch = calls.find(([x, y, w, h, color]) => x === room.x + room.width - 50
      && y === room.y + room.height - 23 && w === 34 && h === 13 && color === PALETTE.ink);
    assert.ok(hatch && inside(hatch, room), `${room.id} has an inset service hatch`);
    const bands = calls.filter((call) => ["06", "07", "08", "09"].some((alpha) => call[4] === `${accents[room.accent]}${alpha}`)
      && inside(call, room));
    assert.equal(bands.length, 4, `${room.id} has four contained light bands`);
    const furniture = calls.findIndex((call) => call[4] === PALETTE.terracotta);
    assert.ok(calls.indexOf(hatch) < furniture, "floor graphics stay behind props");
  }
});

test("the Pong desk shows paddles and an arcade interaction frame without a discovery", () => {
  const desk = PONG_ARCADE.footprint;
  const normal = render({ reducedMotion: true });
  for (const dx of [14, 48]) assert.ok(normal.calls.some(([x, , w, h, color]) =>
    x === desk.x + dx && w === 2 && h === 7 && color === PALETTE.white));
  const focused = render({ reducedMotion: true, nearby: PONG_ARCADE });
  assert.ok(focused.calls.some(([x, y, w, h, color]) => x === PONG_ARCADE.target.x - 3
    && y === PONG_ARCADE.target.y - 3 && w === 6 && h === 1 && color === PALETTE.focus));
  assert.deepEqual(render({ reducedMotion: true, time: 0 }).calls, render({ reducedMotion: true, time: 500 }).calls);
});

test("each doorway has a directional floor chevron on its corridor side", () => {
  const { calls } = render({ reducedMotion: true });
  for (const door of DOORS) {
    const cx = door.x + Math.floor(door.width / 2);
    const north = door.y < CORRIDOR.y;
    const y = north ? CORRIDOR.y + 3 : CORRIDOR.y + CORRIDOR.height - 7;
    for (let step = 0; step < 3; step += 1) {
      const chevron = calls.find((call) => call[0] === cx - step && call[1] === y + (north ? step : 2 - step)
        && call[2] === step * 2 + 1 && call[3] === 1);
      assert.ok(chevron && inside(chevron, CORRIDOR), `${door.room} arrow points toward its door`);
    }
  }
});
