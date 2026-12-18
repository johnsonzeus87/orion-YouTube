// The day's recipe stays the day's recipe: same day, same mix; the eleven themes rotate; the shop line only for a real link.
// Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { recipe, THEME_ORDER, THEMES, audioGraph } from "../scripts/ambient/recipe.mjs";

test("the same day always gives the same recipe", () => {
  assert.deepEqual(recipe("2026-12-18"), recipe("2026-12-18"));
  assert.notDeepEqual(recipe("2026-12-18").layers, recipe("2026-12-19").layers);
});

test("eleven days in a row are eleven different sounds", () => {
  const keys = new Set();
  for (let d = 1; d <= 11; d++) keys.add(recipe(`2026-12-${String(d).padStart(2, "0")}`).key);
  assert.equal(keys.size, THEME_ORDER.length);
  for (const k of THEME_ORDER) assert.ok(THEMES[k], k);
});

test("the shop line shows only for a plain https link", () => {
  assert.match(recipe("2026-12-18", 10, "https://shop.example.com/orion").description, /shop\.example\.com/);
  assert.doesNotMatch(recipe("2026-12-18", 10, "javascript:alert(1)").description, /javascript/);
  assert.doesNotMatch(recipe("2026-12-18").description, /Shirts/);
});

test("a bad day is refused, and the length is in the title", () => {
  assert.throws(() => recipe("12/18/2026"));
  assert.match(recipe("2026-12-18", 1).title, /\| 1 Hour$/);
  assert.match(recipe("2026-12-18").title, /\| 10 Hours$/);
});

test("every theme makes an audio graph", () => {
  for (let d = 1; d <= 11; d++) assert.ok(audioGraph(recipe(`2026-12-${String(d).padStart(2, "0")}`)).length > 20);
});
