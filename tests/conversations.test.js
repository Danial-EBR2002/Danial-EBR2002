import test from "node:test";
import assert from "node:assert/strict";
import { DANIAL_TOPICS, getDanialTopics, getDanialGreeting, getDanialActivityLabel, translateDialogue } from "../src/conversations.js";
import { PANELS } from "../src/portfolio-data.js";
import { actionAt, canStandAt, createPlayerState, findNearbyAction, SPAWN, SEATS, toggleSeat } from "../src/world.js";

const danial = {
  id: "danial", kind: "npc", label: "Danial", actionLabel: "Talk to Danial", accent: "cyan",
  target: { x: 85, y: 111, width: 14, height: 26 },
  footprint: { x: 85, y: 111, width: 14, height: 26 },
};

test("personal dialogue has five owner-authored topics and only relevant file links", () => {
  assert.deepEqual(DANIAL_TOPICS.map((topic) => topic.id), ["about", "personality", "interests", "work", "goals"]);
  assert.ok(Object.isFrozen(DANIAL_TOPICS));
  for (const topic of DANIAL_TOPICS) {
    assert.ok(Object.isFrozen(topic));
    assert.ok(Object.isFrozen(topic.fa));
    assert.ok(topic.question && topic.answer && topic.tag);
    if (topic.panel) assert.ok(PANELS[topic.panel] && topic.linkLabel, topic.id);
    else assert.equal(topic.linkLabel, undefined);
  }
  assert.match(DANIAL_TOPICS.find((topic) => topic.id === "interests").answer, /Dostoevsky/);
  assert.match(DANIAL_TOPICS.find((topic) => topic.id === "interests").answer, /jazz, hip-hop and R&B/);
  assert.match(DANIAL_TOPICS.find((topic) => topic.id === "personality").answer, /logic and emotion/);
  assert.match(DANIAL_TOPICS.find((topic) => topic.id === "work").answer, /AI agents/);
  assert.match(DANIAL_TOPICS.find((topic) => topic.id === "goals").answer, /ambitions is to become the CEO/);
  assert.match(DANIAL_TOPICS.find((topic) => topic.id === "goals").answer, /SDN research remain confidential/);
});

test("the supplied introduction replaces the generic schedule greeting", () => {
  const greeting = getDanialGreeting();
  assert.match(greeting, /Chief Software & Information Officer/);
  assert.match(greeting, /logic, creativity and determination/);
  assert.match(greeting, /What would you like to know/);
  assert.doesNotMatch(greeting, /I work at the CSIO desk from/);
  assert.match(getDanialGreeting(undefined, "fa"), /سلام، من دانیالم/);
});

test("both dialogue languages preserve topic identity and file destinations", () => {
  const english = getDanialTopics("en"), persian = getDanialTopics("fa");
  assert.equal(getDanialTopics(), english);
  assert.equal(getDanialTopics("unknown"), english);
  assert.ok(Object.isFrozen(persian));
  assert.equal(persian.length, english.length);
  for (const [index, topic] of persian.entries()) {
    assert.ok(Object.isFrozen(topic));
    assert.equal(topic.id, english[index].id);
    assert.equal(topic.panel, english[index].panel);
    assert.equal(topic.focus, english[index].focus);
    assert.match(topic.question, /[\u0600-\u06ff]/);
    assert.match(topic.answer, /[\u0600-\u06ff]/);
    assert.notEqual(topic.answer, english[index].answer);
    if (topic.panel) assert.match(topic.linkLabel, /[\u0600-\u06ff]/);
  }
  assert.equal(translateDialogue("en", "CHOOSE YOUR RESPONSE"), "CHOOSE YOUR RESPONSE");
  assert.match(translateDialogue("fa", "CHOOSE YOUR RESPONSE"), /پاسخت/);
  assert.equal(translateDialogue("fa", "Unknown copy"), "Unknown copy");
});

test("localized activity labels distinguish traveling from working", () => {
  const actor = { activity: { label: "Checking servers" }, arrived: false };
  assert.match(getDanialActivityLabel(actor), /On my way/);
  assert.equal(getDanialActivityLabel({ ...actor, arrived: true }), "Checking servers");
  assert.match(getDanialActivityLabel(actor, "fa"), /در راهِ بررسی سرورها/);
  assert.equal(getDanialActivityLabel({ ...actor, arrived: true }, "fa"), "بررسی سرورها");
});

test("NPC conversations win over their desk but still require nearby line of sight", () => {
  const visitor = { ...createPlayerState(102, 111), direction: "left" };
  assert.ok(canStandAt(visitor.x, visitor.y));
  assert.equal(findNearbyAction(visitor, [danial])?.id, "danial");
  assert.notEqual(findNearbyAction(createPlayerState(), [danial])?.id, "danial");
  assert.notEqual(findNearbyAction(createPlayerState(172, 179), [danial])?.id, "danial");
  assert.equal(actionAt(90, 120, [danial])?.id, "danial");
  assert.notEqual(actionAt(300, 180, [danial])?.id, "danial");
});

test("seated visitors keep their stand-up action even with Danial nearby", () => {
  const seat = SEATS.find((item) => item.id === "eng-armchair");
  const visitor = createPlayerState(320, 117);
  const seated = toggleSeat(visitor, seat);
  assert.ok(seated.seat);
  const actor = { ...danial, target: { ...danial.target, x: 321, y: 117 }, footprint: { ...danial.footprint, x: 321, y: 117 } };
  assert.equal(findNearbyAction(seated, [actor])?.kind, "seat");
});

test("navigation predicate rejects invalid coordinates and includes the full body", () => {
  assert.equal(canStandAt(SPAWN.x, SPAWN.y), true);
  assert.equal(canStandAt(48, 68), false, "CSIO desk");
  assert.equal(canStandAt(183, 110), false, "body intersects the divider");
  for (const [x, y] of [[NaN, 100], [100, Infinity], [-10, 100], [100, -10], [620, 370]]) {
    assert.equal(canStandAt(x, y), false);
  }
});
