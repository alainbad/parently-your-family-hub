import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const exports = {};
vm.runInNewContext(
  ts.transpileModule(readFileSync(new URL("../src/lib/baby-stage.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
  { exports, require: createRequire(import.meta.url), Date },
);
const { ageLabel, ageInWeeks, stageHeroLine, resolveStageAnswers } = exports;
const today = new Date(2026, 11, 30, 12);

test("ages use calendar month and year anniversaries", () => {
  assert.equal(ageLabel("2026-09-30", today), "3 months old");
  assert.equal(ageLabel("2024-12-30", today), "2 years old");
  assert.equal(ageLabel("2024-12-31", today), "23 months old");
  assert.equal(ageLabel("2026-01-31", new Date(2026, 3, 30, 12)), "3 months old");
  assert.equal(ageLabel("2024-02-29", new Date(2026, 1, 28, 12)), "2 years old");
});

test("newborn labels retain days and weeks behavior", () => {
  assert.equal(ageLabel("2026-12-30", today), "Born this week");
  assert.equal(ageLabel("2026-12-23", today), "1 week old");
  assert.equal(ageLabel("2026-12-16", today), "2 weeks old");
});

test("calendar weeks do not lose a day across spring daylight saving", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    assert.equal(ageInWeeks("2026-03-08", new Date(2026, 2, 15)), 1);
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("invalid or future birth dates never produce misleading age labels", () => {
  for (const birthDate of ["not-a-date", "2026-02-30", "2030-01-01", "2026-13-01", "2026-2-1"]) {
    assert.equal(stageHeroLine("baby", null, birthDate, today), null);
  }
  assert.equal(stageHeroLine("pregnancy", "invalid", null, today), null);
  assert.equal(stageHeroLine("baby", null, null, today), null);
});

test("pregnancy shows its week without asserting development is on track", () => {
  const hero = stageHeroLine("pregnancy", "2027-05-19", null, today);
  assert.equal(hero.eyebrow, "Week 20");
  assert.doesNotMatch(hero.title, /on track|on schedule/i);
});

test("signed-in profiles never fall back to another local onboarding age", () => {
  const local = { stage: "baby", birthDate: "2026-09-30" };
  assert.equal(resolveStageAnswers(true, undefined, local), null);
  assert.equal(resolveStageAnswers(true, null, local), null);
  const resolved = resolveStageAnswers(
    true,
    { stage: "baby", birth_date: "2024-12-30", due_date: null },
    local,
  );
  assert.equal(resolved.birthDate, "2024-12-30");
  assert.equal(resolveStageAnswers(false, null, local).birthDate, local.birthDate);
});
