import assert from "node:assert/strict";
import test from "node:test";
import { buildMovementSeries, movementSummaryText } from "../lib/chartSim";
import type { PredictorInput } from "../lib/predictor";

const base: PredictorInput = {
  statusType: "WL",
  wlNumber: 46,
  classCode: "3A",
  daysLeft: 4,
  quota: "GN",
  routeType: "long",
  season: "normal",
};

test("series length and endpoints are correct for daysLeft 0, 1, 4, 14 and 30", () => {
  for (const daysLeft of [4, 14, 30]) {
    const series = buildMovementSeries({ ...base, daysLeft });
    assert.equal(series.kind, "wl-daily");
    assert.equal(series.xUnit, "days");
    assert.equal(series.points.length, daysLeft + 1);
    assert.equal(series.points[0]!.x, 0);
    assert.equal(series.points[0]!.label, "today");
    assert.equal(series.points[0]!.expectedWl, 46);
    assert.equal(series.points[series.points.length - 1]!.x, daysLeft);
    assert.equal(series.points[series.points.length - 1]!.label, "chartDay");
    assert.equal(series.points[series.points.length - 1]!.expectedWl, series.projectedWl);
  }
  for (const daysLeft of [0, 1]) {
    const series = buildMovementSeries({ ...base, daysLeft });
    assert.equal(series.kind, "wl-hourly");
    assert.equal(series.xUnit, "hours");
    assert.equal(series.points.length, 4);
    assert.deepEqual(series.points.map((point) => point.x), [-24, -12, -4, 0]);
    assert.deepEqual(series.points.map((point) => point.label), ["t24", "t12", "chart", "departure"]);
    assert.equal(series.points[3]!.expectedWl, series.projectedWl);
  }
});

test("band always contains the expected line and values are never negative", () => {
  for (const daysLeft of [0, 1, 2, 4, 14, 30]) {
    for (const wlNumber of [1, 12, 46, 300]) {
      for (const classCode of ["SL", "2S", "3A", "1A", "CC", "EC"] as const) {
        const series = buildMovementSeries({ ...base, daysLeft, wlNumber, classCode });
        for (const point of series.points) {
          assert.ok(point.expectedWl >= 0);
          assert.ok(point.fastWl >= 0);
          assert.ok(point.slowWl >= 0);
          assert.ok(point.fastWl <= point.expectedWl + 1e-9, `fast<=expected ${daysLeft} ${wlNumber}`);
          assert.ok(point.expectedWl <= point.slowWl + 1e-9, `expected<=slow ${daysLeft} ${wlNumber}`);
          assert.ok(point.slowWl <= wlNumber + 1e-9);
        }
        assert.ok(series.yMax >= Math.max(1, wlNumber));
      }
    }
  }
});

test("±40% movement band and endpoint match the predictor for WL 46 in 3A over 4 days", () => {
  const series = buildMovementSeries(base);
  assert.equal(series.percent, 30);
  assert.equal(series.projectedWl, 34);
  assert.equal(series.points[4]!.expectedWl, 34);
  const day2 = series.points[2]!;
  // movementPerDay = 3; day 2 expected movement = 6; fast = 6*1.4=8.4; slow = 6*0.6=3.6
  assert.equal(day2.expectedWl, 40);
  assert.equal(day2.fastWl, 37.6);
  assert.equal(day2.slowWl, 42.4);
  assert.equal(series.points[4]!.fastWl, 46 - 12 * 1.4);
  assert.equal(series.points[4]!.slowWl, 46 - 12 * 0.6);
});

test("RAC input yields the flat green RAC series", () => {
  for (const daysLeft of [0, 1, 4, 14]) {
    const series = buildMovementSeries({ ...base, statusType: "RAC", wlNumber: 12, daysLeft });
    assert.equal(series.kind, "rac");
    assert.equal(series.yMax, 1);
    assert.ok(series.points.every((point) => point.expectedWl === 0 && point.fastWl === 0 && point.slowWl === 0));
    assert.equal(series.points.length, daysLeft >= 2 ? daysLeft + 1 : 4);
    assert.equal(series.summaryKey, "chart.summary.rac");
  }
});

test("summary text is generated in English and Hindi for WL, clearing WL and RAC series", () => {
  const wlSeries = buildMovementSeries(base);
  const en = movementSummaryText("en", wlSeries);
  const hi = movementSummaryText("hi", wlSeries);
  assert.match(en, /WL 46/);
  assert.match(en, /WL 34/);
  assert.match(en, /30%/);
  assert.match(en, /Unlikely/);
  assert.match(hi, /WL 46/);
  assert.match(hi, /WL 34/);
  assert.match(hi, /30%/);
  assert.notEqual(en, hi);
  assert.match(hi, /[\u0900-\u097F]/);

  const clearsSeries = buildMovementSeries({ ...base, classCode: "SL", wlNumber: 2 });
  const clearsEn = movementSummaryText("en", clearsSeries);
  const clearsHi = movementSummaryText("hi", clearsSeries);
  assert.match(clearsEn, /RAC \/ Confirmed zone/);
  assert.match(clearsEn, /96%/);
  assert.match(clearsHi, /RAC \/ कन्फर्म/);
  assert.match(clearsHi, /96%/);

  const racSeries = buildMovementSeries({ ...base, statusType: "RAC", wlNumber: 12 });
  const racEn = movementSummaryText("en", racSeries);
  const racHi = movementSummaryText("hi", racSeries);
  assert.match(racEn, /RAC 12/);
  assert.match(racEn, /confirmed berth/);
  assert.match(racHi, /RAC 12/);
  assert.notEqual(racEn, racHi);
});
