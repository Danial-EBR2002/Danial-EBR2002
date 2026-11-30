import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPortfolioUI } from "../src/ui.js";
import { GITHUB_PROFILE, PANELS, PROJECTS } from "../src/portfolio-data.js";
import { PANEL_IDS, PONG_ARCADE } from "../src/world.js";
import { DANIAL_TOPICS } from "../src/conversations.js";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// Deliberately small DOM adapter for controller tests. Browser layout, native
// dialog focus trapping, keyboard movement and touch input need browser QA.
class ElementStub {
  constructor(tag = "div", attributes = {}) {
    this.tag = tag;
    this.attributes = { ...attributes };
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    for (const [name, value] of Object.entries(attributes)) {
      if (name.startsWith("data-")) this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
    }
    this.style = {};
    this.hidden = Object.hasOwn(attributes, "hidden");
    this.open = false;
    this.scrollTop = 0;
    this.handlers = new Map();
    this.classList = {
      contains: (name) => this.className.split(/\s+/).includes(name),
      add: (name) => { if (!this.classList.contains(name)) this.className = `${this.className} ${name}`.trim(); },
      remove: (name) => { this.className = this.className.split(/\s+/).filter((value) => value !== name).join(" "); },
      toggle: (name, force) => force ? this.classList.add(name) : this.classList.remove(name),
    };
  }
  get className() { return this.attributes.class ?? ""; }
  set className(value) { this.attributes.class = value; }
  get textContent() { return (this.text ?? "") + this.children.map((child) => child.textContent).join(""); }
  set textContent(value) { this.text = value; this.children = []; }
  get isConnected() { return this === document.body || Boolean(this.parentElement?.isConnected); }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  append(...nodes) {
    for (const node of nodes) {
      if (node.tag === "fragment") this.append(...node.children);
      else { node.parentElement = this; this.children.push(node); }
    }
  }
  replaceChildren(...nodes) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.text = "";
    this.append(...nodes);
  }
  matches(selector) {
    if (selector.startsWith(".")) return this.classList.contains(selector.slice(1));
    const match = selector.match(/^(\w+)?\[([^=\]^]+)(\^?=)?["']?([^"'\]]*)["']?\]$/);
    if (match) {
      const [, tag, name, operator, value] = match;
      const actual = name.startsWith("data-") ? this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] : this.getAttribute(name);
      return (!tag || this.tag === tag) && actual !== null && actual !== undefined && (!operator || (operator === "^=" ? actual.startsWith(value) : actual === value));
    }
    return this.tag === selector;
  }
  querySelectorAll(selector) {
    return this.children.flatMap((child) => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null; }
  cloneNode(deep) {
    const clone = new ElementStub(this.tag, this.attributes);
    clone.dataset = { ...this.dataset };
    clone.text = this.text;
    if (deep) clone.append(...this.children.map((child) => child.cloneNode(true)));
    return clone;
  }
  addEventListener(type, handler) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(handler);
  }
  fire(type, event = {}) {
    const data = { target: this, preventDefault() { this.defaultPrevented = true; }, ...event };
    for (const handler of this.handlers.get(type) ?? []) handler(data);
    return data;
  }
  click() { this.fire("click"); }
  focus() { document.activeElement = this; }
  scrollIntoView(options) { this.scrolled = options; }
  showModal() { this.open = true; }
  close() { this.open = false; this.fire("close"); }
  getBoundingClientRect() { return { left: 10, top: 10, right: 600, bottom: 700 }; }
}

function fixture(t, callback, onWorldInteract) {
  const root = new ElementStub("document");
  const stack = [root];
  const markup = page.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "").replace(/<noscript>[\s\S]*?<\/noscript>/g, "");
  const voidTags = new Set(["meta", "link", "br", "hr", "img", "input"]);
  for (const token of markup.match(/<[^>]+>|[^<]+/g)) {
    if (token.startsWith("<!")) continue;
    if (token.startsWith("</")) { stack.pop(); continue; }
    if (!token.startsWith("<")) { stack.at(-1).append(Object.assign(new ElementStub("text"), { text: token })); continue; }
    const tag = token.match(/^<([\w-]+)/)[1];
    const attributes = {};
    for (const match of token.slice(tag.length + 1, -1).matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attributes[match[1]] = match[2] ?? "";
    const element = new ElementStub(tag, attributes);
    stack.at(-1).append(element);
    if (!voidTags.has(tag)) stack.push(element);
  }
  root.body = root.querySelector("body");
  root.activeElement = root.body;
  root.createElement = (tag) => new ElementStub(tag);
  root.createDocumentFragment = () => new ElementStub("fragment");
  root.getElementById = (id) => root.querySelectorAll("[id]").find((node) => node.getAttribute("id") === id) ?? null;
  const previous = { document: globalThis.document, HTMLElement: globalThis.HTMLElement, Element: globalThis.Element };
  Object.assign(globalThis, { document: root, HTMLElement: ElementStub, Element: ElementStub });
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
  });
  const ui = createPortfolioUI(callback, onWorldInteract);
  const get = (id) => root.getElementById(id);
  const click = (element) => root.fire("click", { target: element });
  return { ui, get, root, click };
}

test("mode buttons select one panel and notify consumers", (t) => {
  const modes = [];
  const { ui, get, root } = fixture(t, (mode) => modes.push(mode));
  get("quick-mode-button").fire("click");
  assert.equal(ui.getMode(), "quick");
  assert.equal(get("explore-mode").hidden, false, "the game remains visible behind its journal");
  assert.equal(get("quick-mode").hidden, false);
  assert.equal(get("quick-mode-button").getAttribute("aria-pressed"), "true");
  assert.equal(get("explore-mode-button").getAttribute("aria-pressed"), "false");
  assert.equal(root.body.dataset.navigationMode, "quick");
  get("explore-mode-button").fire("click");
  assert.equal(get("quick-mode").hidden, true);
  assert.deepEqual(modes, ["quick", "explore"]);
});

test("Pong has no global shortcut and cannot launch away from the bedroom PC", (t) => {
  const { ui, root, get, click } = fixture(t);
  assert.equal(root.querySelector("[data-open-arcade]"), null);
  const obsoleteShortcut = new ElementStub("button", { "data-open-arcade": "" });
  root.body.append(obsoleteShortcut);
  assert.notEqual(click(obsoleteShortcut).defaultPrevented, true, "the old global launch handler is removed");
  assert.equal(get("info-dialog").open, false);
  assert.equal(ui.getState().started, false);
  ui.enterWorld();
  assert.equal(ui.openNearby(), false);
  assert.equal(get("info-dialog").open, false);
  assert.equal(ui.getVisited().size, 0);
});

test("the bedroom PC cannot launch Pong from the start screen, journal or paused world", (t) => {
  const { ui, get } = fixture(t);
  ui.setNearby(PONG_ARCADE);
  assert.equal(ui.openNearby(), false);
  ui.enterWorld();
  ui.setMode("quick");
  assert.equal(ui.openNearby(), false);
  ui.enterWorld();
  ui.pauseWorld();
  assert.equal(ui.openNearby(), false);
  assert.equal(get("info-dialog").open, false);
  assert.equal(ui.getVisited().size, 0);
});

test("the bedroom PC opens Pong, pauses exploration and restores canvas focus", (t) => {
  const { ui, root, get } = fixture(t);
  ui.enterWorld();
  ui.setNearby(PONG_ARCADE);
  assert.match(get("interaction-prompt").textContent, /Play Pong on PC/);
  assert.equal(ui.openNearby(), true);
  assert.equal(get("info-dialog").open, true);
  assert.equal(get("info-dialog").classList.contains("is-arcade"), true);
  assert.equal(get("dialog-title").textContent, "Classic Pong");
  assert.equal(get("dialog-kicker").textContent, "BEDROOM PC / PLAYER VS COMPUTER");
  assert.equal(root.querySelector("[data-dialog-system-label]").textContent, "BEDROOM / GAMING");
  assert.equal(root.querySelector("[data-close-dialog]").getAttribute("aria-label"), "Leave bedroom PC");
  assert.ok(get("dialog-content").querySelector(".pong-canvas"));
  const mounted = get("dialog-content").querySelector(".pong-game");
  ui.openNearby();
  assert.equal(get("dialog-content").querySelector(".pong-game"), mounted, "duplicate activation does not reset a match");
  assert.equal(ui.isPlaying(), false);
  assert.equal(ui.getVisited().size, 0);
  get("info-dialog").close();
  assert.equal(ui.isPlaying(), true);
  assert.equal(root.activeElement, get("game-canvas"));
  assert.equal(get("info-dialog").classList.contains("is-arcade"), false);
  assert.equal(get("dialog-content").children.length, 0);
});

test("switching between arcade, files and conversation clears the previous presentation", (t) => {
  const { ui, get, root } = fixture(t);
  ui.enterWorld();
  ui.setNearby(PONG_ARCADE);
  ui.openConversation({ id: "danial", activity: { label: "Coding" } });
  ui.openNearby();
  assert.equal(root.body.classList.contains("has-conversation"), false);
  assert.equal(get("info-dialog").classList.contains("is-conversation"), false);
  assert.equal(get("info-dialog").getAttribute("lang"), "en");
  ui.openPanel("command-center");
  assert.equal(get("info-dialog").classList.contains("is-arcade"), false);
  assert.equal(get("dialog-content").querySelector(".pong-game"), null);
  assert.equal(ui.getVisited().size, 1);
  ui.openNearby();
  ui.openConversation({ id: "danial", activity: { label: "Coding" } });
  assert.equal(get("info-dialog").classList.contains("is-arcade"), false);
  assert.equal(get("info-dialog").classList.contains("is-conversation"), true);
});

test("enter workspace returns from file mode and focuses the real canvas", (t) => {
  const { ui, root, get, click } = fixture(t);
  ui.setMode("quick");
  const result = click(get("start-screen").querySelector("[data-enter-world]").children[0]);
  assert.equal(result.defaultPrevented, true);
  assert.equal(ui.getMode(), "explore");
  assert.equal(root.activeElement, get("game-canvas"));
  assert.equal(get("game-canvas").scrolled.block, "center");
});

test("every file opens with cloned content, no duplicate IDs, and restores focus", (t) => {
  const { ui, root, get } = fixture(t);
  const trigger = root.querySelector("[data-open-panel]");
  for (const [id, panel] of Object.entries(PANELS)) {
    assert.equal(ui.openPanel(id, trigger), true);
    assert.equal(get("info-dialog").open, true);
    assert.equal(get("dialog-title").textContent, panel.title);
    assert.ok(get("dialog-kicker").textContent.includes(panel.file));
    assert.ok(get("dialog-content").textContent.trim().length > 30);
    assert.equal(get("dialog-content").querySelectorAll("[id]").length, 0);
    assert.equal(root.body.classList.contains("has-open-file"), true);
    get("info-dialog").close();
    assert.equal(root.activeElement, trigger);
    assert.equal(get("dialog-content").children.length, 0);
    assert.equal(root.body.classList.contains("has-open-file"), false);
  }
});

test("directory and shortcut links prevent native jumps only when a file opens", (t) => {
  const { root, get, click } = fixture(t);
  for (const trigger of root.querySelectorAll("[data-open-panel]")) {
    assert.equal(click(trigger).defaultPrevented, true);
    assert.equal(get("dialog-title").textContent, PANELS[trigger.dataset.openPanel].title);
    get("info-dialog").close();
  }
});

test("research and VM Center stations focus only the requested cloned topic", (t) => {
  const { ui, get, root } = fixture(t);
  for (const [id, topic] of [["research-lab", "nlp"], ["research-lab", "sdn"], ["quest-log", "vm-center"]]) {
    ui.openPanel(id, root.body, topic);
    const focused = get("dialog-content").querySelector(".is-focused");
    assert.equal(focused.dataset.focus, topic);
    assert.equal(focused.scrolled.block, "start");
    assert.equal(get(id).querySelector(".is-focused"), null);
    get("info-dialog").close();
  }
  assert.doesNotThrow(() => ui.openPanel("research-lab", root.body, '"] invalid ['));
  assert.equal(get("dialog-content").querySelector(".is-focused"), null);
});

test("six-file progress deduplicates shared stations and excludes the identity file", (t) => {
  const { ui, get, root } = fixture(t);
  ui.openPanel("player-profile");
  assert.equal(get("file-progress-count").textContent, "0 / 6");
  ui.openPanel("research-lab", root.body, "nlp");
  ui.openPanel("research-lab", root.body, "sdn");
  assert.equal(get("file-progress-count").textContent, "1 / 6");
  for (const id of PANEL_IDS) ui.openPanel(id);
  assert.equal(ui.getVisited().size, 6);
  assert.equal(get("file-progress-count").textContent, "6 / 6");
  assert.equal(get("file-progress-bar").style.width, "100%");
  assert.equal(get("file-progress-track").getAttribute("aria-valuenow"), "6");
  assert.match(get("screen-reader-status").textContent, /All six/);
  for (const trigger of root.querySelectorAll('[data-open-panel="research-lab"]')) {
    assert.ok(trigger.classList.contains("is-visited") || trigger.closest("li")?.classList.contains("is-visited"));
  }
});

test("project cards preserve public URLs, safe targets and the private project note", (t) => {
  const { get, ui } = fixture(t);
  const cards = get("project-grid").querySelectorAll("article");
  assert.equal(cards.length, PROJECTS.length);
  for (const [index, project] of PROJECTS.entries()) {
    assert.equal(cards[index].querySelector("h3").textContent, project.title);
    const link = cards[index].querySelector("a");
    if (project.url) {
      assert.equal(link.href, project.url);
      assert.equal(link.target, "_blank");
      assert.equal(link.rel, "noopener noreferrer");
    } else {
      assert.equal(link, null);
      assert.equal(cards[index].querySelector(".project-note").textContent, project.note);
    }
  }
  ui.openPanel("quest-log");
  assert.equal(get("dialog-content").querySelectorAll("article").length, PROJECTS.length);
});

test("unavailable files fall back safely without opening a dialog", (t) => {
  const { ui, get } = fixture(t);
  assert.equal(ui.openPanel("does-not-exist"), false);
  assert.equal(get("info-dialog").open, false);
  assert.match(get("game-status").textContent, /not available/);
  assert.equal(ui.getVisited().size, 0);
});

test("nearby interactions expose their topic and clear when leaving", (t) => {
  const { ui, get } = fixture(t);
  assert.equal(ui.openNearby(), false);
  ui.setNearby({ id: "sdn-board", panel: "research-lab", focus: "sdn", label: "SDN Network Board" });
  assert.equal(get("interaction-prompt").hidden, false);
  assert.match(get("interaction-prompt").textContent, /SDN Network Board/);
  assert.equal(ui.openNearby(), true);
  assert.equal(get("dialog-content").querySelector(".is-focused").dataset.focus, "sdn");
  get("info-dialog").close();
  ui.setNearby(null);
  assert.equal(get("interaction-prompt").hidden, true);
});

test("close control and outside clicks dismiss, inside padding does not", (t) => {
  const { ui, get, root, click } = fixture(t);
  ui.openPanel("player-profile");
  get("info-dialog").fire("click", { clientX: 20, clientY: 20 });
  assert.equal(get("info-dialog").open, true);
  get("info-dialog").fire("click", { clientX: 0, clientY: 0 });
  assert.equal(get("info-dialog").open, false);
  ui.openPanel("player-profile");
  click(root.querySelector("[data-close-dialog]"));
  assert.equal(get("info-dialog").open, false);
});

test("archive remains complete without scripts and native station destinations exist", (t) => {
  const { root, get } = fixture(t);
  const ids = root.querySelectorAll("[id]").map((node) => node.getAttribute("id"));
  assert.equal(new Set(ids).size, ids.length);
  for (const trigger of root.querySelectorAll("[data-open-panel]")) {
    assert.equal(trigger.tag, "a");
    assert.equal(trigger.getAttribute("href"), `#${trigger.dataset.openPanel}`);
    assert.ok(get(trigger.dataset.openPanel));
  }
  for (const project of PROJECTS) {
    const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
    assert.ok(page.includes(escape(project.title)));
    assert.ok(page.includes(escape(project.description)));
    for (const technology of project.technologies) assert.ok(page.includes(escape(technology)));
    if (project.note) assert.ok(page.includes(escape(project.note)));
    if (project.url) assert.ok(page.includes(project.url));
  }
  assert.match(page, /Research details remain confidential/);
  assert.ok(root.querySelectorAll("[data-profile-url]").every((link) => link.href === GITHUB_PROFILE));
});

test("the title screen starts and pauses without resetting discovery progress", (t) => {
  const { ui, root, get, click } = fixture(t);
  assert.equal(ui.isPlaying(), false);
  assert.equal(root.activeElement, get("start-screen").querySelector("[data-enter-world]"));
  assert.deepEqual(ui.getState(), { started: false, paused: true, mode: "explore" });
  click(get("start-screen").querySelector("[data-enter-world]"));
  assert.equal(ui.isPlaying(), true);
  assert.equal(get("start-screen").hidden, true);
  ui.openPanel("command-center");
  assert.equal(ui.isPlaying(), false);
  get("info-dialog").close();
  click(root.querySelector("[data-pause-world]"));
  assert.equal(ui.isPlaying(), false);
  assert.equal(get("start-screen").hidden, false);
  assert.equal(get("start-action").textContent, "Resume exploring");
  ui.enterWorld();
  assert.equal(ui.isPlaying(), true);
  assert.equal(ui.getVisited().size, 1);
});

test("journal shortcuts and Escape preserve the correct title or running state", (t) => {
  const { ui, root, get, click } = fixture(t);
  root.fire("keydown", { key: "j" });
  assert.equal(ui.getMode(), "quick");
  assert.equal(get("start-screen").hidden, true);
  root.fire("keydown", { key: "Escape" });
  assert.equal(ui.getMode(), "explore");
  assert.equal(get("start-screen").hidden, false);
  ui.enterWorld();
  root.fire("keydown", { key: "j" });
  click(root.querySelector("[data-close-journal]"));
  assert.equal(ui.isPlaying(), true);
  assert.equal(root.activeElement, get("game-canvas"));
  root.fire("keydown", { key: "Escape" });
  assert.equal(ui.getState().paused, true);
  root.fire("keydown", { key: "Escape" });
  assert.equal(ui.isPlaying(), true);
});

test("location feedback updates on room changes and quest copy follows actual progress", (t) => {
  const { ui, get } = fixture(t);
  ui.enterWorld();
  ui.setLocation({ title: "Research corner" });
  assert.equal(get("game-location").textContent, "Research corner");
  assert.match(get("game-status").textContent, /Research corner/);
  ui.setLocation(null);
  assert.equal(get("game-location").textContent, "District hallway");
  ui.openPanel("research-lab");
  assert.match(get("quest-message").textContent, /5 files left/);
  for (const id of PANEL_IDS) ui.openPanel(id);
  assert.match(get("quest-message").textContent, /All six discovered/);
});


test("chair actions use the world callback without opening or discovering files", (t) => {
  const actions=[];
  const {ui,get}=fixture(t,undefined,action=>{actions.push(action);return true;});
  const chair={id:"eng-armchair",kind:"seat",label:"Reading armchair",actionLabel:"Sit on reading armchair"};
  ui.setNearby(chair); assert.match(get("interaction-prompt").textContent,/Sit on reading armchair/);
  assert.equal(ui.openNearby(),true);assert.equal(actions.length,1);
  assert.equal(get("info-dialog").open,false);assert.equal(ui.getVisited().size,0);
  ui.setNearby({...chair,actionLabel:"Stand up"});assert.match(get("interaction-prompt").textContent,/Stand up/);
  assert.equal(ui.openNearby(),true);assert.equal(actions.length,2);
});

test("talking to Danial uses authored choices and discovers only an explicitly opened file", (t) => {
  const { ui, get, root } = fixture(t);
  ui.enterWorld();
  const danial = { id: "danial", arrived: true, activity: { label: "CSIO / planning" } };
  assert.equal(ui.openConversation(danial), true);
  assert.equal(get("info-dialog").classList.contains("is-conversation"), true);
  assert.equal(root.body.classList.contains("has-conversation"), true);
  assert.equal(get("info-dialog").getAttribute("lang"), "en");
  assert.equal(get("info-dialog").getAttribute("dir"), "ltr");
  assert.equal(get("dialog-content").querySelector("[data-dialogue-language]"), null);
  assert.equal(get("dialog-title").textContent, "Talk to Danial");
  assert.match(get("dialog-kicker").textContent, /AUTHORED/);
  assert.match(get("dialog-content").textContent, /logic, creativity and determination/);
  assert.equal(ui.isPlaying(), false);
  assert.equal(ui.getVisited().size, 0);
  const choices = get("dialog-content").querySelectorAll(".conversation-choice");
  assert.equal(choices.length, 5);
  const research = choices.find((choice) => choice.dataset.topic === "goals");
  research.fire("click");
  assert.match(get("dialog-content").querySelector(".conversation-reply").textContent, /confidential/);
  assert.equal(research.getAttribute("aria-pressed"), "true");
  assert.equal(choices.filter((choice) => choice.getAttribute("aria-pressed") === "true").length, 1);
  assert.equal(ui.getVisited().size, 0);
  get("dialog-content").querySelector(".conversation-file").fire("click");
  assert.equal(get("info-dialog").classList.contains("is-conversation"), false);
  assert.equal(root.body.classList.contains("has-conversation"), false);
  assert.equal(get("dialog-title").textContent, PANELS["research-lab"].title);
  assert.equal(get("dialog-content").querySelector(".is-focused").dataset.focus, "nlp");
  assert.equal(ui.getVisited().size, 1);
  get("info-dialog").close();
  assert.equal(root.activeElement, get("game-canvas"));
  assert.equal(ui.isPlaying(), true);
});

test("NPC actions dispatch without treating Danial as a portfolio file", (t) => {
  const calls = [];
  const { ui, get } = fixture(t, undefined, (action) => { calls.push(action); return true; });
  ui.setNearby({ id: "danial", kind: "npc", label: "Danial", actionLabel: "Talk to Danial" });
  assert.match(get("interaction-prompt").textContent, /Talk to Danial/);
  assert.match(get("game-status").textContent, /to talk/);
  assert.equal(ui.openNearby(), true);
  assert.equal(calls[0].kind, "npc");
  assert.equal(ui.getVisited().size, 0);
  assert.equal(get("info-dialog").open, false);
});

test("NPC presence reports traveling and the real local clock without changing discoveries", (t) => {
  const { ui, get } = fixture(t);
  const npc = { id: "danial", activity: { label: "Coding" }, arrived: false };
  const date = new Date(2026, 0, 2, 9, 30);
  ui.setDanial(npc, date);
  assert.match(get("danial-presence").textContent, /Heading to coding/);
  assert.match(get("world-clock").textContent, /LOCAL/);
  assert.equal(get("world-clock").getAttribute("datetime"), date.toISOString());
  assert.match(get("world-clock").getAttribute("title"), /08:00–15:00 daily/);
  ui.setDanial({ ...npc, arrived: true }, date);
  assert.equal(get("danial-presence").textContent, "Danial · Coding");
  assert.equal(ui.getVisited().size, 0);
  assert.equal(ui.openConversation({ id: "unknown" }), false);
});

test("sleeping presence reports the wake time and does not open a conversation", (t) => {
  const { ui, get } = fixture(t);
  ui.enterWorld();
  const npc = { id: "danial", arrived: true, activity: { label: "Sleeping until 07:00", animation: "sleeping" } };
  ui.setNearby({ id: "danial", kind: "npc", sleeping: true, label: "Danial", actionLabel: "Sleeping until 07:00" });
  ui.setDanial(npc, new Date(2026, 0, 15, 3));
  assert.match(get("interaction-prompt").textContent, /Sleeping until 07:00/);
  assert.match(get("game-status").textContent, /Let him rest/);
  assert.doesNotMatch(get("game-status").textContent, /to talk/);
  assert.equal(get("danial-presence").textContent, "Danial · Sleeping until 07:00");
  assert.equal(ui.openConversation(npc), false);
  assert.equal(get("info-dialog").open, false);
  assert.equal(ui.isPlaying(), true);
  assert.equal(ui.getVisited().size, 0);
  assert.equal(ui.openConversation({ ...npc, arrived: false }), true, "still awake while walking to bed");
});

test("conversation goodbye restores canvas focus without discovering a file", (t) => {
  const { ui, get, root } = fixture(t);
  ui.enterWorld();
  ui.openConversation({ id: "danial", arrived: true, activity: { label: "Coffee break" } });
  get("dialog-content").querySelector(".conversation-goodbye").fire("click");
  assert.equal(get("info-dialog").open, false);
  assert.equal(get("info-dialog").classList.contains("is-conversation"), false);
  assert.equal(root.body.classList.contains("has-conversation"), false);
  assert.equal(root.activeElement, get("game-canvas"));
  assert.equal(ui.getVisited().size, 0);
});

test("game dialogue supports numbered responses, arrow selection and the file shortcut", (t) => {
  const { ui, get, root } = fixture(t);
  ui.enterWorld();
  ui.openConversation({ id: "danial", activity: { label: "CSIO / planning" }, arrived: true });
  const choices = get("dialog-content").querySelectorAll(".conversation-choice");
  assert.equal(root.activeElement, choices[0]);
  assert.equal(choices[0].getAttribute("aria-keyshortcuts"), "1");
  root.fire("keydown", { key: "ArrowDown" });
  assert.equal(root.activeElement, choices[1]);
  root.fire("keydown", { key: "ArrowUp" });
  assert.equal(root.activeElement, choices[0]);
  root.fire("keydown", { key: "ArrowUp" });
  assert.equal(root.activeElement, choices.at(-1));
  const selection = root.fire("keydown", { key: "4" });
  assert.equal(selection.defaultPrevented, true);
  assert.equal(choices[3].getAttribute("aria-pressed"), "true");
  assert.match(get("dialog-content").querySelector(".conversation-player-line").textContent, /YOU \/\/ What do you want to build at Jupiter/);
  assert.equal(ui.getVisited().size, 0);
  root.fire("keydown", { key: "f" });
  assert.equal(get("dialog-title").textContent, PANELS["command-center"].title);
  assert.equal(ui.getVisited().size, 1);
  assert.equal(get("info-dialog").classList.contains("is-conversation"), false);
});

test("dialogue shortcuts ignore modifiers, repetition and unavailable responses", (t) => {
  const { ui, get, root } = fixture(t);
  ui.openConversation({ id: "danial", arrived: true, activity: { label: "Reading" } });
  for (const event of [{ key: "9" }, { key: "f" }, { key: "1", ctrlKey: true }, { key: "1", repeat: true }]) {
    assert.equal(Boolean(root.fire("keydown", event).defaultPrevented), false);
  }
  assert.equal(get("dialog-content").querySelector(".conversation-file").hidden, true);
  assert.equal(ui.getVisited().size, 0);
});

test("every conversation topic and control stays in English without a language selector", (t) => {
  const { ui, get, root } = fixture(t);
  ui.openConversation({ id: "danial", arrived: true, activity: { label: "Coding" } });
  assert.equal(get("info-dialog").getAttribute("lang"), "en");
  assert.equal(get("info-dialog").getAttribute("dir"), "ltr");
  assert.equal(get("dialog-content").querySelector("[data-dialogue-language]"), null);
  assert.equal(root.querySelector("[data-close-dialog]").getAttribute("aria-label"), "Close conversation");
  assert.equal(get("game-status").getAttribute("lang"), "en");
  assert.equal(get("screen-reader-status").getAttribute("lang"), "en");
  for (const [index, topic] of DANIAL_TOPICS.entries()) {
    const choice = get("dialog-content").querySelector(`[data-topic="${topic.id}"]`);
    assert.equal(choice.querySelector(".conversation-number").textContent, String(index + 1));
    choice.fire("click");
    assert.equal(get("dialog-content").querySelector(".conversation-reply").textContent, topic.answer);
    assert.equal(get("dialog-content").querySelector(".conversation-player-line").textContent, `YOU // ${topic.question}`);
    assert.equal(choice.getAttribute("aria-pressed"), "true");
    assert.equal(root.activeElement, choice);
    assert.doesNotMatch(get("info-dialog").textContent, /[\u0600-\u06ff]/);
  }
  assert.equal(ui.getVisited().size, 0);
  get("info-dialog").close();
  assert.equal(get("info-dialog").getAttribute("dir"), "ltr");
  assert.equal(get("info-dialog").getAttribute("lang"), "en");
  assert.equal(get("game-location").textContent, "District hallway");
  assert.equal(root.querySelector("[data-dialog-close-label]").textContent, "CLOSE");
  assert.match(get("game-status").textContent, /Session paused/);
});

test("personal answers hide stale links and accept Persian response keys", (t) => {
  const { ui, get, root } = fixture(t);
  ui.openConversation({ id: "danial", arrived: true, activity: { label: "CSIO / planning" } });
  root.fire("keydown", { key: "۴" });
  assert.equal(get("dialog-content").querySelector('[data-topic="work"]').getAttribute("aria-pressed"), "true");
  assert.equal(get("dialog-content").querySelector(".conversation-file").hidden, false);
  root.fire("keydown", { key: "٢" });
  assert.equal(get("dialog-content").querySelector('[data-topic="personality"]').getAttribute("aria-pressed"), "true");
  assert.equal(get("dialog-content").querySelector(".conversation-file").hidden, true);
  root.fire("keydown", { key: "f" });
  assert.equal(ui.getVisited().size, 0);
  root.fire("keydown", { key: "۴" });
  root.fire("keydown", { key: "ب", code: "KeyF" });
  assert.equal(get("dialog-title").textContent, PANELS["command-center"].title);
  assert.equal(get("info-dialog").getAttribute("lang"), "en");
  assert.equal(get("info-dialog").getAttribute("dir"), "ltr");
  assert.equal(ui.getVisited().size, 1);
});

test("reply scrolling keeps native arrow behavior and reopened dialogs remain English", (t) => {
  const { ui, get, root } = fixture(t);
  const actor = { id: "danial", arrived: true, activity: { label: "Coding" } };
  ui.openConversation(actor);
  const reply = get("dialog-content").querySelector(".conversation-reply");
  const event = root.fire("keydown", { key: "ArrowDown", target: reply });
  assert.equal(Boolean(event.defaultPrevented), false);

  get("info-dialog").close();
  ui.openConversation(actor);
  assert.equal(get("info-dialog").getAttribute("lang"), "en");
  assert.equal(get("info-dialog").getAttribute("dir"), "ltr");
  assert.match(get("dialog-content").querySelector(".conversation-reply").textContent, /Hey, I’m Danial/);
  assert.equal(get("dialog-content").querySelector("[data-dialogue-language]"), null);
});
