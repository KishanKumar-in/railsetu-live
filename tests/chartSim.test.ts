import assert from "node:assert/strict";
import test from "node:test";
import {
  CHART_CONFIRM_THRESHOLD,
  QUOTA_RELEASE_BERTHS,
  SIM_PHASE_FACTORS,
  SIM_STEP_OFFSET_HOURS,
  buildSimCheckpoints,
  journeyDepartureDate,
  simulateChart,
} from "../lib/chartSim";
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

test("WL 46 in 3A: movement is monotonic and still waitlisted through departure", () => {
  const sim = simulateChart(base);
  assert.equal(sim.prediction.percent, 30);
  assert.equal(sim.steps.length, 4);
  assert.deepEqual(sim.steps.map((step) => step.key), ["t24", "t12", "chart", "departure"]);
  const positions = sim.steps.map((step) => step.expectedWl);
  assert.deepEqual(positions, [40.6, 38.2, 34, 34]);
  for (let i = 1; i < positions.length; i += 1) {
    assert.ok(positions[i]! <= positions[i - 1]!, "expected WL must never increase");
  }
  assert.ok(sim.steps.every((step) => step.status === "WL"));
  assert.equal(sim.steps[2]!.displayWl, 34);
  assert.equal(sim.steps[2]!.quotaReleaseBerths, 6);
  assert.equal(sim.steps[0]!.quotaReleaseBerths, null);
  assert.equal(sim.steps[3]!.quotaReleaseBerths, null);
  assert.equal(sim.quotaReleaseBerths, QUOTA_RELEASE_BERTHS["3A"]);
  assert.equal(sim.chartExpectedWl, 34);
  assert.equal(sim.chartMovement, 12);
  assert.equal(sim.steps[3]!.gaugePercent, sim.prediction.percent);
  assert.ok(sim.steps[0]!.gaugePercent <= sim.prediction.percent);

  assert.equal(sim.bands.reduce((sum, band) => sum + band.share, 0), 100);
  const byKey = Object.fromEntries(sim.bands.map((band) => [band.key, band]));
  assert.equal(byKey.confirmed?.share, 30);
  assert.equal(byKey.rac?.share, 17);
  assert.equal(byKey.waitlist?.share, 53);
  assert.equal(byKey.confirmed?.confidence, "possible");
  assert.equal(byKey.waitlist?.confidence, "likely");
});

test("WL 2 in SL: expected position clears to zero and ends Confirmed", () => {
  const sim = simulateChart({ ...base, classCode: "SL", wlNumber: 2 });
  assert.equal(sim.prediction.percent, 96);
  assert.equal(sim.chartExpectedWl, 0);
  assert.deepEqual(sim.steps.map((step) => step.status), ["RAC", "RAC", "CONFIRMED", "CONFIRMED"]);
  assert.equal(sim.steps[2]!.displayWl, null);
  assert.equal(sim.steps[3]!.status, "CONFIRMED");
  assert.equal(sim.steps[3]!.gaugePercent, 96);
  assert.equal(sim.bands.reduce((sum, band) => sum + band.share, 0), 100);
  const confirmed = sim.bands.find((band) => band.key === "confirmed");
  assert.equal(confirmed?.share, 96);
  assert.equal(confirmed?.confidence, "likely");
  assert.equal(CHART_CONFIRM_THRESHOLD, 60);
});

test("RAC start stays RAC until chart time, becomes Confirmed, and never goes back to WL", () => {
  const sim = simulateChart({ ...base, statusType: "RAC", wlNumber: 4 });
  assert.ok(sim.prediction.percent >= 90);
  assert.deepEqual(sim.steps.map((step) => step.status), ["RAC", "RAC", "CONFIRMED", "CONFIRMED"]);
  assert.ok(sim.steps.every((step) => step.expectedWl === 0 && step.gaugePercent >= 40));
  assert.equal(sim.chartMovement, 0);
  const waitlistBand = sim.bands.find((band) => band.key === "waitlist");
  assert.equal(waitlistBand?.share, 0);
  assert.equal(sim.bands.find((band) => band.key === "confirmed")?.share, sim.prediction.percent);
  assert.equal(sim.bands.reduce((sum, band) => sum + band.share, 0), 100);
});

test("outcome bands always sum to 100 and stay within bounds for edge inputs", () => {
  for (const wlNumber of [1, 2, 12, 46, 150, 300]) {
    for (const classCode of ["SL", "2S", "3E", "3A", "2A", "1A", "CC", "EC"] as const) {
      for (const daysLeft of [0, 1, 4, 14, 30]) {
        for (const season of ["normal", "festival", "summer"] as const) {
          for (const statusType of ["WL", "RAC"] as const) {
            const sim = simulateChart({ ...base, wlNumber, classCode, daysLeft, season, statusType });
            const total = sim.bands.reduce((sum, band) => sum + band.share, 0);
            assert.equal(total, 100, `${wlNumber} ${classCode} ${daysLeft} ${season} ${statusType}`);
            assert.ok(sim.bands.every((band) => band.share >= 0 && band.share <= 100));
            assert.equal(sim.steps[3]!.gaugePercent, sim.prediction.percent >= 97 ? 97 : sim.prediction.percent);
            assert.ok(sim.steps.every((step) => step.expectedWl >= 0));
            for (let i = 1; i < sim.steps.length; i += 1) {
              assert.ok(sim.steps[i]!.expectedWl <= sim.steps[i - 1]!.expectedWl);
            }
          }
        }
      }
    }
  }
});

test("step checkpoints are exactly T-24h, T-12h, T-4h and departure for a given departure time", () => {
  const departure = new Date("2026-09-06T20:25:00.000Z");
  const checkpoints = buildSimCheckpoints(departure);
  assert.deepEqual(checkpoints.map((item) => item.key), ["t24", "t12", "chart", "departure"]);
  assert.deepEqual(checkpoints.map((item) => item.offsetHours), [-24, -12, -4, 0]);
  assert.equal(checkpoints[0]!.atUtc.toISOString(), "2026-09-05T20:25:00.000Z");
  assert.equal(checkpoints[1]!.atUtc.toISOString(), "2026-09-06T08:25:00.000Z");
  assert.equal(checkpoints[2]!.atUtc.toISOString(), "2026-09-06T16:25:00.000Z");
  assert.equal(checkpoints[3]!.atUtc.toISOString(), "2026-09-06T20:25:00.000Z");

  const sim = simulateChart(base, departure);
  assert.equal(sim.steps[0]!.atUtc, "2026-09-05T20:25:00.000Z");
  assert.equal(sim.steps[2]!.atUtc, "2026-09-06T16:25:00.000Z");
  assert.equal(sim.steps[3]!.atUtc, "2026-09-06T20:25:00.000Z");
  assert.equal(simulateChart(base).steps[0]!.atUtc, null);
});

test("journeyDepartureDate converts days left and IST departure time to UTC", () => {
  const now = new Date("2026-09-05T04:00:00.000Z"); // 09:30 IST on 5 Sep
  const departure = journeyDepartureDate(2, "01:55", now);
  assert.equal(departure.toISOString(), "2026-09-06T20:25:00.000Z"); // 01:55 IST on 7 Sep
  assert.deepEqual([...SIM_PHASE_FACTORS], [0.45, 0.65, 1, 1]);
  assert.deepEqual([...SIM_STEP_OFFSET_HOURS], [-24, -12, -4, 0]);
});

test("final gauge equals predictor percent and quota release is 3A = 6 berths", () => {
  for (const input of [
    base,
    { ...base, classCode: "SL" as const, wlNumber: 2 },
    { ...base, statusType: "RAC" as const },
    { ...base, classCode: "1A" as const, wlNumber: 3 },
  ]) {
    const sim = simulateChart(input);
    assert.equal(sim.steps[3]!.gaugePercent, sim.prediction.percent);
    assert.equal(sim.steps[2]!.quotaReleaseBerths, QUOTA_RELEASE_BERTHS[input.classCode]);
  }
  assert.equal(QUOTA_RELEASE_BERTHS["3A"], 6);
});
