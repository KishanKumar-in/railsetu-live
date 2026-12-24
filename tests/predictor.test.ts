import assert from "node:assert/strict";
import test from "node:test";
import {
  CLASS_CANCELLATION_K,
  chanceLabel,
  predict,
  type PredictorInput,
} from "../lib/predictor";
import type { ClassCode } from "../lib/data";

const base: PredictorInput = {
  statusType: "WL",
  wlNumber: 46,
  classCode: "3A",
  daysLeft: 4,
  quota: "GN",
  routeType: "long",
  season: "normal",
};

test("sanity: SL WL 2 at 4 days is at least 85%", () => {
  const result = predict({ ...base, classCode: "SL", wlNumber: 2 });
  assert.ok(result.percent >= 85, `expected >= 85, got ${result.percent}`);
});

test("sanity: 3A WL 46 at 4 days is between 15% and 30%", () => {
  const result = predict({ ...base, classCode: "3A", wlNumber: 46 });
  assert.ok(
    result.percent >= 15 && result.percent <= 30,
    `expected 15–30, got ${result.percent}`,
  );
});

test("sanity: 1A WL 3 at 4 days is at least 65%, and 1A WL 25 is below 15%", () => {
  const low = predict({ ...base, classCode: "1A", wlNumber: 3 });
  const high = predict({ ...base, classCode: "1A", wlNumber: 25 });
  assert.ok(low.percent >= 65, `expected >= 65, got ${low.percent}`);
  assert.ok(high.percent < 15, `expected < 15, got ${high.percent}`);
});

test("sanity: Tatkal WL 10 with 1 day left is lower than General quota", () => {
  const general = predict({ ...base, wlNumber: 10, daysLeft: 1, quota: "GN" });
  const tatkal = predict({ ...base, wlNumber: 10, daysLeft: 1, quota: "TQ" });
  assert.ok(
    tatkal.percent < general.percent,
    `Tatkal ${tatkal.percent}% should be lower than General ${general.percent}%`,
  );
});

test("sanity: RAC is treated as near-confirmed at every horizon", () => {
  for (const daysLeft of [0, 1, 4, 10, 30]) {
    const result = predict({ ...base, statusType: "RAC", wlNumber: 150, daysLeft });
    assert.ok(result.percent >= 90, `RAC with ${daysLeft} days gave ${result.percent}`);
    assert.ok(result.percent <= 97, `RAC exceeded cap: ${result.percent}`);
    assert.equal(result.nextStep, "backup");
    assert.equal(result.projectedWl, null);
  }
  assert.equal(predict({ ...base, statusType: "RAC", daysLeft: 0 }).percent, 92);
  assert.equal(predict({ ...base, statusType: "RAC", daysLeft: 4 }).percent, 96);
  assert.equal(predict({ ...base, statusType: "RAC", daysLeft: 10 }).percent, 97);
});

test("all classes and combinations stay within the 2–97 clamp", () => {
  const classes = Object.keys(CLASS_CANCELLATION_K) as ClassCode[];
  for (const classCode of classes) {
    for (const wlNumber of [1, 2, 46, 150, 300]) {
      for (const quota of ["GN", "TQ", "PT", "LD", "SS"] as const) {
        for (const routeType of ["long", "short"] as const) {
          for (const season of ["normal", "festival", "summer"] as const) {
            for (const daysLeft of [0, 1, 4, 15, 30]) {
              const value = predict({
                statusType: "WL",
                wlNumber,
                classCode,
                daysLeft,
                quota,
                routeType,
                season,
              }).percent;
              assert.ok(value >= 2 && value <= 97, `out of range: ${value}`);
              assert.ok(Number.isInteger(value));
            }
          }
        }
      }
    }
  }
});

test("label thresholds follow the specified bands", () => {
  assert.equal(chanceLabel(97), "very-likely");
  assert.equal(chanceLabel(80), "very-likely");
  assert.equal(chanceLabel(79), "likely");
  assert.equal(chanceLabel(60), "likely");
  assert.equal(chanceLabel(59), "uncertain");
  assert.equal(chanceLabel(40), "uncertain");
  assert.equal(chanceLabel(39), "unlikely");
  assert.equal(chanceLabel(20), "unlikely");
  assert.equal(chanceLabel(19), "very-unlikely");
});

test("factors move in the expected direction", () => {
  const normal = predict({ ...base, wlNumber: 12 });
  const tatkal = predict({ ...base, wlNumber: 12, quota: "TQ" });
  const premium = predict({ ...base, wlNumber: 12, quota: "PT" });
  const ladies = predict({ ...base, wlNumber: 12, quota: "LD" });
  const senior = predict({ ...base, wlNumber: 12, quota: "SS" });
  assert.ok(normal.percent > tatkal.percent);
  assert.ok(tatkal.percent > premium.percent);
  assert.ok(ladies.percent > normal.percent);
  assert.ok(senior.percent > normal.percent);

  const festival = predict({ ...base, wlNumber: 12, season: "festival" });
  const summer = predict({ ...base, wlNumber: 12, season: "summer" });
  assert.ok(festival.percent < normal.percent);
  assert.ok(summer.percent < normal.percent);

  const short = predict({ ...base, wlNumber: 12, routeType: "short" });
  assert.ok(short.percent < normal.percent);

  const chartDay = predict({ ...base, wlNumber: 12, daysLeft: 0 });
  const twelveDays = predict({ ...base, wlNumber: 12, daysLeft: 12 });
  assert.ok(chartDay.percent < normal.percent);
  assert.ok(twelveDays.percent > normal.percent);
});

test("prediction exposes explainable factors, movement and an urgent verdict below 60%", () => {
  const result = predict(base);
  assert.equal(result.factors.length, 5);
  assert.deepEqual(
    result.factors.map((factor) => factor.key),
    ["class", "days", "quota", "route", "season"],
  );
  assert.ok(result.factors.every((factor) => factor.explanation.length > 10));
  assert.equal(result.expectedMovementPerDay, Math.max(1, Math.round((38 * 0.09) * 1)));
  assert.equal(result.nextStep, "urgent");
  assert.match(result.verdict, /WL 46 in 3A/);
  assert.match(result.verdict, /Don't just wait/);
  assert.equal(result.verdictKey, "verdict.unlikely");
  assert.equal(result.projectedWl, 46 - result.expectedMovementPerDay * 4);

  const strong = predict({ ...base, classCode: "SL", wlNumber: 2 });
  assert.equal(strong.nextStep, "backup");
  assert.ok(["verdict.veryLikely", "verdict.likely"].includes(strong.verdictKey));
});

test("RAC adds the RAC factor and caps verdict wording", () => {
  const result = predict({ ...base, statusType: "RAC", wlNumber: 5 });
  assert.equal(result.factors.length, 6);
  assert.equal(result.factors[5]?.key, "rac");
  assert.equal(result.verdictKey, "verdict.rac");
  assert.equal(result.expectedMovementPerDay, 0);
});
