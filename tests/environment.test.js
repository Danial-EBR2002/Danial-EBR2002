import test from "node:test";
import assert from "node:assert/strict";
import { getEnvironment, NIGHT_ENVIRONMENT } from "../src/environment.js";

const localTime = (hour, minute = 0, second = 0, ms = 0) => new Date(2026, 0, 15, hour, minute, second, ms);
const channels = (color) => color.slice(1).match(/../g).map((channel) => parseInt(channel, 16));

test("local dawn, day, dusk and night have distinct skies and ambient light", () => {
  const phases = [getEnvironment(localTime(6, 30)), getEnvironment(localTime(12)),
    getEnvironment(localTime(18)), getEnvironment(localTime(23))];
  assert.equal(new Set(phases.map((phase) => phase.skyDeep)).size, phases.length);
  assert.equal(new Set(phases.map((phase) => phase.ambient)).size, phases.length);
  const brightness = (phase) => channels(phase.ambient).reduce((sum, channel) => sum + channel, 0);
  assert.ok(brightness(phases[1]) > brightness(phases[0]), "daytime is brighter than dawn");
  assert.ok(brightness(phases[0]) > brightness(phases[3]), "dawn is brighter than night");
  assert.ok(brightness(phases[2]) > brightness(phases[3]), "dusk is brighter than night");
  assert.deepEqual(phases[3], NIGHT_ENVIRONMENT);
  assert.deepEqual(getEnvironment(localTime(0)), NIGHT_ENVIRONMENT);
});

test("colours interpolate between local keyframes instead of snapping on the hour", () => {
  const dawn = getEnvironment(localTime(6, 30));
  const day = getEnvironment(localTime(9));
  const halfway = getEnvironment(localTime(7, 45));
  for (const key of Object.keys(NIGHT_ENVIRONMENT)) {
    assert.deepEqual(channels(halfway[key]), channels(dawn[key]).map((channel, index) =>
      Math.round((channel + channels(day[key])[index]) / 2)), key);
  }
  for (const minute of [0, 300, 390, 540, 960, 1080, 1200, 1440]) {
    const before = getEnvironment(localTime(0, minute, 0, -1));
    const after = getEnvironment(localTime(0, minute));
    for (const key of Object.keys(NIGHT_ENVIRONMENT)) {
      assert.ok(channels(before[key]).every((value, index) => Math.abs(value - channels(after[key])[index]) <= 1),
        `${key} remains continuous at local minute ${minute}`);
    }
  }
});

test("every local minute yields bounded colours without modifying the date or palettes", () => {
  for (let minute = 0; minute < 24 * 60; minute += 1) {
    const date = localTime(0, minute);
    const timestamp = date.getTime();
    const environment = getEnvironment(date);
    assert.deepEqual(Object.keys(environment), Object.keys(NIGHT_ENVIRONMENT));
    assert.ok(Object.values(environment).every((color) => /^#[0-9a-f]{6}$/.test(color)));
    assert.ok(Object.isFrozen(environment));
    assert.equal(date.getTime(), timestamp);
    assert.deepEqual(environment, getEnvironment(date), "the same clock input has the same output");
  }
});

test("missing or invalid dates use the stable night fallback", () => {
  for (const value of [undefined, null, new Date(NaN), "no date", 0, {}]) {
    assert.equal(getEnvironment(value), NIGHT_ENVIRONMENT);
  }
});
