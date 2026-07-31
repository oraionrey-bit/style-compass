import test from "node:test";
import assert from "node:assert/strict";
import { LOOKS } from "../src/data.js";
import { buildShareText, calculateProfile, topEntries } from "../src/scoring.js";

test("dataset has 48 unique looks and sixteen cells per board", () => {
  assert.equal(LOOKS.length, 48);
  assert.equal(new Set(LOOKS.map(({ id }) => id)).size, 48);
  for (const board of ["spectrum", "fit", "night"]) {
    const cells = LOOKS.filter((look) => look.board === board).map(({ cell }) => cell).sort((a, b) => a - b);
    assert.deepEqual(cells, Array.from({ length: 16 }, (_, index) => index));
  }
});

test("appeal and wearability are scored independently", () => {
  const sample = LOOKS.slice(0, 2);
  const answers = {
    [sample[0].id]: { appeal: "like", wear: "no", barriers: ["arms"] },
    [sample[1].id]: { appeal: "no", wear: "yes", barriers: [] },
  };
  const profile = calculateProfile(sample, answers, {});
  assert.equal(profile.completed, 2);
  assert.equal(profile.barriers[0].key, "arms");
  assert.equal(profile.aspirationGaps[0].score, 2);
});

test("habit rankings preserve frequency and share text is readable", () => {
  const profile = calculateProfile(LOOKS.slice(0, 1), {
    s01: { appeal: "like", wear: "yes", barriers: [] },
  }, { tee: 2, dress: 0, track_pants: 1 });
  assert.deepEqual(profile.actualHabits.map(({ key }) => key), ["tee", "track_pants", "dress"]);
  const text = buildShareText(profile, { styles: { sportif: "Modern sportif" }, garments: { tee: "Tees", track_pants: "Track pants" }, barriers: {} }, 48);
  assert.match(text, /Looks rated: 1\/48/);
  assert.match(text, /Modern sportif/);
  assert.match(text, /Tees/);
});

test("topEntries enforces a threshold", () => {
  assert.deepEqual(topEntries([{ key: "a", score: 2 }, { key: "b", score: 0.4 }], 3, 1), [{ key: "a", score: 2 }]);
});

