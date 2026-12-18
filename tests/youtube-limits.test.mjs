// Every video's words fit what YouTube takes: a title of at most 100 characters, a description of at most 5000, and
// no "<" or ">" in either (YouTube refuses those). Eleven days in a row, so every theme comes up.
// Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { recipe, THEME_ORDER } from "../scripts/ambient/recipe.mjs";

const SHOP = "https://shop.example.com/orion";
const days = Array.from({ length: 11 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);

test("eleven days in a row bring up every theme", () => {
  assert.deepEqual(new Set(days.map((d) => recipe(d).key)), new Set(THEME_ORDER));
});

for (const day of days) {
  for (const hours of [10, 1]) {
    for (const shop of ["", SHOP]) {
      test(`${day}, ${hours} h, ${shop ? "with" : "without"} the shop link: title and description fit YouTube`, () => {
        const { key, title, description } = recipe(day, hours, shop);
        assert.ok(title.length <= 100, `${key} title is ${title.length} characters: ${title}`);
        assert.ok(description.length <= 5000, `${key} description is ${description.length} characters`);
        assert.doesNotMatch(title, /[<>]/, `${key} title has < or >`);
        assert.doesNotMatch(description, /[<>]/, `${key} description has < or >`);
        if (shop) assert.ok(description.includes(SHOP), `${key} description has the shop link`);
      });
    }
  }
}
