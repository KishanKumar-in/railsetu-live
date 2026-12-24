import assert from "node:assert/strict";
import test from "node:test";
import {
  bestChanceRow,
  bestValueRow,
  buildCompareRows,
  compareDelta,
  isBookable,
  sortCompareRows,
  valueScore,
} from "../lib/compare";
import { getAvailableClassesFromStation, getOffer, getTrainOrThrow } from "../lib/data";

const train = getTrainOrThrow("15934");
const context = { daysLeft: 4, quota: "GN" as const, routeType: "long" as const, season: "normal" as const };

test("every class offered at the default boarding station renders with correct statuses", () => {
  const rows = buildCompareRows(train, "NNA", context);
  assert.deepEqual(rows.map((row) => row.classCode), ["SL", "3A", "2A", "1A"]);
  const byClass = Object.fromEntries(rows.map((row) => [row.classCode, row]));

  assert.equal(byClass.SL?.status.type, "REGRET");
  assert.deepEqual(byClass.SL?.chance, { percent: 0, label: "regret" });
  assert.equal(byClass.SL?.movementPerDay, null);
  assert.equal(isBookable(byClass.SL!), false);

  assert.equal(byClass["3A"]?.status.type, "WL");
  assert.equal(byClass["3A"]?.chance.percent, 30);
  assert.equal(byClass["3A"]?.movementPerDay, 3);
  assert.equal(byClass["3A"]?.chance.label, "unlikely");

  assert.equal(byClass["2A"]?.status.type, "REGRET");
  assert.equal(byClass["2A"]?.movementPerDay, null);

  assert.equal(byClass["1A"]?.status.type, "WL");
  assert.equal(byClass["1A"]?.chance.percent, 65);
  assert.equal(byClass["1A"]?.movementPerDay, 1);
});

test("value metric is computed from chance per ₹100 and not hardcoded", () => {
  assert.equal(valueScore(30, 1270), 2.4);
  assert.equal(valueScore(65, 3005), 2.2);
  assert.equal(valueScore(100, 960), 10.4);
  assert.equal(valueScore(50, 0), 0);
  const rows = buildCompareRows(train, "NNA", context);
  for (const row of rows) {
    assert.equal(row.valueScore, valueScore(row.chance.percent, row.fare));
  }
  const changed = buildCompareRows(train, "NNA", { ...context, season: "festival" });
  const base3A = rows.find((row) => row.classCode === "3A")!;
  const festival3A = changed.find((row) => row.classCode === "3A")!;
  assert.ok(festival3A.chance.percent < base3A.chance.percent);
  assert.ok(festival3A.valueScore < base3A.valueScore);
});

test("sorting by chance, fare and value produces the correct orders", () => {
  const rows = buildCompareRows(train, "NNA", context);
  assert.deepEqual(sortCompareRows(rows, "chance").map((row) => row.classCode), ["1A", "3A", "SL", "2A"]);
  assert.deepEqual(sortCompareRows(rows, "fare").map((row) => row.classCode), ["SL", "3A", "2A", "1A"]);
  assert.deepEqual(sortCompareRows(rows, "value").map((row) => row.classCode), ["3A", "1A", "SL", "2A"]);
});

test("best chance and best value rows ignore REGRET classes", () => {
  const rows = buildCompareRows(train, "NNA", context);
  assert.equal(bestChanceRow(rows)?.classCode, "1A");
  assert.equal(bestValueRow(rows)?.classCode, "3A");
  assert.equal(bestChanceRow(rows)?.chance.percent, 65);
  assert.equal(isBookable(bestValueRow(rows)!), true);
});

test("boarding-station change updates fares and statuses from data and handles AVL without fake percentages", () => {
  const kirRows = buildCompareRows(train, "KIR", context);
  assert.deepEqual(kirRows.map((row) => row.classCode), ["SL", "3A", "2A", "1A"]);
  for (const row of kirRows) {
    const offer = getOffer(train, row.classCode, "KIR");
    assert.ok(offer);
    assert.equal(row.fare, offer.fare);
    assert.deepEqual(row.status, offer.status);
    assert.ok(row.chance.percent > 80);
  }
  const ghyRows = buildCompareRows(train, "GHY", context);
  assert.equal(ghyRows.length, 4);
  for (const row of ghyRows) {
    assert.equal(row.status.type, "AVL");
    assert.deepEqual(row.chance, { percent: 100, label: "available" });
    assert.equal(row.movementPerDay, null);
    assert.ok(row.valueScore > 0);
  }
  assert.equal(bestChanceRow(ghyRows)?.classCode, "SL");
  assert.equal(bestChanceRow(ghyRows)?.chance.label, "available");
});

test("compare delta against the selected predictor class is correct", () => {
  const rows = buildCompareRows(train, "NNA", context);
  const byClass = Object.fromEntries(rows.map((row) => [row.classCode, row]));
  const base3A = byClass["3A"]!;
  assert.deepEqual(compareDelta(base3A, byClass["2A"]!), {
    fareDelta: 530,
    percentDelta: -30,
    direction: "worse",
  });
  assert.deepEqual(compareDelta(base3A, byClass["1A"]!), {
    fareDelta: 1735,
    percentDelta: 35,
    direction: "better",
  });
  assert.deepEqual(compareDelta(base3A, base3A), {
    fareDelta: 0,
    percentDelta: 0,
    direction: "same",
  });
  const ghyRows = buildCompareRows(train, "GHY", context);
  assert.deepEqual(
    ghyRows.map((row) => row.classCode),
    getAvailableClassesFromStation(train, "GHY").map((item) => item.classCode),
  );
});
