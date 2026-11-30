import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { PROJECTS } from "../src/portfolio-data.js";
import { getWorldView } from "../src/office.js";
import { WORLD, createPlayerState } from "../src/world.js";
import { filterProjectCards, PROJECT_FILTERS, initPortfolio } from "../src/main.js";

const page = readFileSync(new URL("../portfolio.html", import.meta.url), "utf8");
const office = readFileSync(new URL("../office.html", import.meta.url), "utf8");
const game = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
const cards = () => [...page.matchAll(/data-project-card data-category="([^"]+)"/g)].map(([, category]) => ({ dataset: { category }, hidden: false }));

test("project filters show only matching cards and report actual visible counts", () => {
  const projects = cards();
  const expected = { all: 6, systems: 3, research: 1, experiments: 2 };
  for (const filter of PROJECT_FILTERS) {
    assert.deepEqual(filterProjectCards(projects, filter), { filter, visible: expected[filter] });
    assert.equal(projects.filter((card) => !card.hidden).length, expected[filter]);
    for (const card of projects) assert.equal(card.hidden, filter !== "all" && card.dataset.category !== filter);
  }
});

test("invalid filters restore all work, and empty collections are valid", () => {
  const projects = cards();
  filterProjectCards(projects, "research");
  assert.deepEqual(filterProjectCards(projects, "invalid"), { filter: "all", visible: 6 });
  assert.ok(projects.every((card) => !card.hidden));
  assert.deepEqual(filterProjectCards([], "systems"), { filter: "systems", visible: 0 });
});

test("the game is the homepage and the readable portfolio remains a separate intact experience", () => {
  assert.ok(!page.includes('id="game-canvas"'));
  assert.ok(!page.includes('id="info-dialog"'));
  assert.match(page, /Engineering\s*<br><em>with perspective/);
  assert.ok(page.includes('href="./index.html"'));
  assert.match(page, /<section class="hero wrap"[^>]*data-observed-section/);
  assert.ok(game.includes('id="game-canvas"'));
  assert.ok(game.includes('href="./office.css"'));
  assert.ok(game.includes('src="./src/office.js"'));
  assert.ok(game.includes('href="./portfolio.html"'));
  assert.ok(game.includes('id="start-screen"'));
  assert.ok(game.includes('id="quick-mode"'));
  assert.ok(!game.includes('class="hero"'));
  assert.match(office, /http-equiv="refresh" content="0;url=\.\/index.html"/);
  assert.match(office, /location\.search \+ location\.hash/);
  assert.ok(office.includes('href="./index.html"'));
});

test("all original project facts, technologies, URLs and internal notes survive statically", () => {
  assert.equal([...page.matchAll(/data-project-card /g)].length, PROJECTS.length);
  for (const project of PROJECTS) {
    assert.ok(page.includes(escape(project.title)), project.title);
    assert.ok(page.includes(escape(project.description)), project.title);
    for (const technology of project.technologies) assert.ok(page.includes(escape(technology)));
    if (project.url) assert.ok(page.includes(`href="${project.url}"`));
    else assert.ok(page.includes(escape(project.note)));
  }
  const internalCard = page.match(/<article[^>]*data-focus="vm-center"[\s\S]*?<\/article>/)[0];
  assert.ok(!internalCard.includes('class="project-link"'));
});

test("Jupiter ERP is a source-grounded, in-development systems project without an invented link", () => {
  const project = PROJECTS.find((entry) => entry.focus === "jupiter-erp");
  assert.ok(project);
  assert.equal(project.title, "Jupiter ERP & BI");
  assert.match(project.description, /MOBIC as a customizable base rather than a packaged product/);
  assert.match(project.description, /Module integration and deployment verification are ongoing/);
  assert.match(project.note, /Jupiter.*active development/);
  assert.equal(project.url, undefined);
  assert.equal(project.repository, undefined);
  assert.deepEqual(project.technologies, ["Next.js", "TypeScript", "Python", "FastAPI", "MySQL", "Docker"]);
  for (const document of [page, game]) {
    const card = document.match(/<article[^>]*data-focus="jupiter-erp"[\s\S]*?<\/article>/)?.[0];
    assert.ok(card);
    assert.ok(card.includes(escape(project.description)));
    assert.ok(card.includes(escape(project.note)));
    assert.doesNotMatch(card, /<a\b|href=/);
    if (document === page) assert.match(card, /data-category="systems"/);
  }
});

test("profile facts and confidential research boundaries remain in the initial document", () => {
  for (const fact of ["Chief Software &amp; Information Officer", "Jupiter", "Computer Engineering undergraduate", "Software-Defined Networking", "Research details remain confidential.", "The Impact of Linguistic Data and Corpus Tools on Teaching Lexically Ambiguous Words to Non-Persian Speakers", "danialebrazeh@gmail.com"]) {
    assert.ok(page.includes(fact), fact);
  }
  assert.ok(page.includes('data-focus="nlp"'));
  assert.ok(page.includes('data-focus="sdn"'));
});

test("both portfolio views include homelabbing and server management as practical interests", () => {
  for (const document of [page, game]) {
    const expertise = document.match(/<section[^>]*id="tech-inventory"[\s\S]*?<\/section>/)?.[0];
    const research = document.match(/<section[^>]*id="research-lab"[\s\S]*?<\/section>/)?.[0];
    assert.ok(expertise);
    assert.ok(research);
    assert.match(expertise, /<h3>Homelabbing &amp; Server Management<\/h3>/);
    assert.match(research, /homelabbing and server management as hands-on engineering interests/);
    assert.match(research, /Research details remain confidential\./);
  }
});

test("anchors are unique, local routes exist, and external links have safe attributes", () => {
  for (const document of [page, game, office]) {
  const ids = [...document.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const match of document.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(match[1]), match[1]);
  for (const match of document.matchAll(/(?:href|src)="(\.\/[^"#]+)"/g)) assert.ok(existsSync(new URL(`../${match[1]}`, import.meta.url)), match[1]);
  for (const match of document.matchAll(/<a\b[^>]*href="https:\/\/[^>]*>/g)) {
    assert.ok(match[0].includes('target="_blank"'));
    assert.ok(match[0].includes('rel="noopener noreferrer"'));
  }
  }
});

test("progressive enhancement retains native menus and details with scripts off", () => {
  assert.match(page, /<details class="mobile-menu"/);
  assert.equal([...page.matchAll(/<details class="project-details">/g)].length, PROJECTS.length);
  assert.match(page, /id="project-filters"[^>]*hidden/);
  assert.ok(!page.includes("document.write"));
});

test("the static portfolio index links to the work, expertise and research landmarks in order", () => {
  const index = page.match(/<nav class="hero-index" aria-label="Portfolio index">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(index);
  const targets = [...index.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(targets, ["quest-log", "tech-inventory", "research-lab"]);
  for (const target of targets) assert.match(page, new RegExp(`<section[^>]*id="${target}"[^>]*aria-labelledby=`));
});

test("controller wires filter buttons, counts and selected state without dependencies", () => {
  const projects = cards();
  const buttons = PROJECT_FILTERS.map((filter) => ({ dataset: { projectFilter: filter }, attributes: {}, setAttribute(key, value) { this.attributes[key] = value; }, addEventListener(type, fn) { this[type] = fn; } }));
  const grid = { dataset: {} };
  const result = {};
  const filters = { hidden: true };
  const elements = { "project-grid": grid, "project-result": result, "project-filters": filters };
  const root = { getElementById: (id) => elements[id] ?? null, querySelectorAll: (selector) => selector === "[data-project-card]" ? projects : selector === "[data-project-filter]" ? buttons : [] };
  initPortfolio(root);
  assert.equal(filters.hidden, false);
  assert.equal(result.textContent, "6 projects / all work");
  buttons[2].click();
  assert.equal(grid.dataset.filter, "research");
  assert.equal(result.textContent, "1 project / research");
  assert.equal(buttons[2].attributes["aria-pressed"], "true");
  assert.equal(buttons[0].attributes["aria-pressed"], "false");
  buttons[0].click();
  assert.equal(projects.filter((card) => !card.hidden).length, 6);
});

test("game fallback contains the complete portfolio with scripts disabled", () => {
  for (const project of PROJECTS) {
    assert.ok(game.includes(escape(project.title)));
    assert.ok(game.includes(escape(project.description)));
    if (project.url) assert.ok(game.includes(`href="${project.url}"`));
    else assert.ok(game.includes(escape(project.note)));
  }
  assert.match(game, /<noscript>/);
  assert.match(game, /Research details remain confidential/);
  assert.match(game, /href="\.\/portfolio.html"/);
});


test("phone camera keeps native-sized pixels and follows the player within the world", () => {
  const phone = getWorldView(320, 460, createPlayerState());
  assert.ok(phone.width < WORLD.width / 2);
  assert.ok(phone.height >= 200);
  const tablet = getWorldView(736, 870, createPlayerState());
  assert.ok(tablet.width < WORLD.width, "portrait tablets also follow the player instead of letterboxing a small map");
  for (const player of [createPlayerState(26, 30), createPlayerState(), createPlayerState(590, 340), createPlayerState(773, 111)]) {
    const view = getWorldView(390, 500, player);
    assert.ok(view.x >= 0 && view.x + view.width <= WORLD.width);
    assert.ok(view.y >= 0 && view.y + view.height <= WORLD.height);
    assert.ok(player.x + 7 >= view.x && player.x + 7 <= view.x + view.width);
    assert.ok(player.y + 13 >= view.y && player.y + 13 <= view.y + view.height);
  }
});

test("desktop camera includes the complete studio and safely handles invalid viewport sizes", () => {
  const desktop = getWorldView(1440, 800, createPlayerState());
  assert.ok(desktop.width >= WORLD.width && desktop.height >= WORLD.height);
  assert.ok(desktop.x <= 0 && desktop.y <= 0);
  for (const [width, height] of [[0,0], [NaN,Infinity], [-1,-10]]) {
    const view = getWorldView(width,height,createPlayerState());
    assert.ok(Object.values(view).every(Number.isFinite));
    assert.ok(view.width > 0 && view.height > 0);
  }
});

test("cyberpunk presentation preserves the playable shell and readable fallback", () => {
  const styles = readFileSync(new URL("../office.css", import.meta.url), "utf8");
  assert.match(game, /data-theme="cyberpunk"/);
  assert.match(game, /<title>[^<]*Cyberpunk Pixel Portfolio<\/title>/);
  assert.match(game, /neon district/);
  assert.match(styles, /color-scheme:\s*dark/);
  assert.match(styles, /--cyan:\s*#[a-f0-9]{6}/i);
  assert.match(styles, /--magenta:\s*#[a-f0-9]{6}/i);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  for (const hook of ["game-canvas", "start-screen", "interaction-prompt", "quick-mode", "info-dialog", "file-progress-count"]) {
    assert.ok(game.includes(`id="${hook}"`), hook);
  }
  assert.ok(game.includes('data-interact'));
  assert.ok(game.includes('href="./portfolio.html"'));
});

test("game HUD and visitor controls have dedicated rows outside the canvas", () => {
  const styles = readFileSync(new URL("../office.css", import.meta.url), "utf8");
  assert.match(styles, /\.stage\s*\{[^}]*grid-template-rows:\s*auto minmax\(0,1fr\) auto/);
  assert.match(styles, /#game-canvas\s*\{[^}]*grid-row:\s*2/);
  assert.match(styles, /\.scene-hud\s*\{[^}]*grid-row:\s*1/);
  assert.match(styles, /\.scene-footer\s*\{[^}]*grid-row:\s*3/);
  assert.match(game, /class="scene-footer">[\s\S]*?id="player-portrait"[\s\S]*?data-pause-world/);
  assert.match(game, /class="welcome-route"/);
});

test("Pong has no global shortcut and keeps scoped responsive styles and checked local modules", () => {
  const styles = readFileSync(new URL("../office.css", import.meta.url), "utf8");
  const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.doesNotMatch(game, /data-open-arcade/);
  assert.match(styles, /\.pong-canvas\s*\{[^}]*image-rendering:\s*pixelated;[^}]*touch-action:\s*none/);
  assert.match(styles, /\.pixel-button\.pong-button\s*\{[^}]*min-height:\s*44px/);
  for (const name of ["pong.js", "pong-ui.js"]) {
    assert.ok(existsSync(new URL(`../src/${name}`, import.meta.url)));
    assert.ok(manifest.scripts.check.includes(`node --check src/${name}`));
  }
  assert.doesNotMatch(page, /data-open-arcade|pong-canvas/);
});

test("game dialogs use a locally hosted pixel font without changing the readable portfolio", () => {
  const styles = readFileSync(new URL("../office.css", import.meta.url), "utf8");
  const font = readFileSync(new URL("../assets/fonts/pixelify-sans.ttf", import.meta.url));
  const license = readFileSync(new URL("../assets/fonts/OFL.txt", import.meta.url), "utf8");
  assert.equal(font.readUInt32BE(0), 0x00010000, "the bundled asset is a TrueType font, not an error page");
  assert.match(license, /Pixelify Sans Project Authors/);
  assert.match(license, /SIL OPEN FONT LICENSE Version 1.1/);
  assert.match(styles, /@font-face\s*\{[^}]*font-family:\s*"Pixelify Sans";[^}]*src:\s*url\("\.\/assets\/fonts\/pixelify-sans\.ttf"\)[^}]*font-weight:\s*400 700;[^}]*font-display:\s*swap;/);
  assert.match(styles, /\.info-dialog\s*\{[^}]*--mono:\s*"Pixelify Sans"[^}]*font-family:\s*var\(--mono\)/);
  assert.match(styles, /\.conversation\s*\{[^}]*font:\s*18px\/1\.6 var\(--mono\)/);
  assert.match(styles, /\.pixel-button\.conversation-file\s*\{[^}]*font-size:\s*16px;/, "file actions must override the generic button's smaller text size");
  assert.match(styles, /\.info-dialog \.archive-panel__body\s*\{[^}]*font:\s*18px\/1\.6 var\(--mono\)/);
  assert.doesNotMatch(styles, /conversation-language|\[lang="fa"\]/);
  assert.doesNotMatch(styles.match(/:root\s*\{[^}]*\}/)?.[0] ?? "", /Pixelify Sans/);
  assert.doesNotMatch(readFileSync(new URL("../styles.css", import.meta.url), "utf8"), /Pixelify Sans/);
  assert.doesNotMatch(page, /pixelify-sans|office\.css/);
});
