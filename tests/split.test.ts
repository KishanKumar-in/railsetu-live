import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SPLIT_CONTEXT,
  MIN_LAYOVER_MINUTES,
  SPLIT_BLUEPRINTS,
  arrivalMinutesFromDayStart,
  buildItinerary,
  comfortScore,
  getSplitComparison,
  getSplitItineraries,
} from "../lib/split";
import { getOffer, getTrainOrThrow } from "../lib/data";

function itinerary(id: "evening" | "morning" | "rajdhani") {
  const blueprint = SPLIT_BLUEPRINTS.find((item) => item.id === id);
  assert.ok(blueprint, `missing blueprint ${id}`);
  return buildItinerary(blueprint, DEFAULT_SPLIT_CONTEXT);
}

test("evening SL split totals ₹600 from its legs and has a 60-minute layover", () => {
  const plan = itinerary("evening");
  const leg1Offer = getOffer(getTrainOrThrow("13164"), "SL", "NNA");
  const leg2Offer = getOffer(getTrainOrThrow("15945"), "SL", "KIR");
  assert.ok(leg1Offer && leg2Offer);
  assert.equal(leg1Offer.fare, 150);
  assert.equal(leg2Offer.fare, 450);
  assert.equal(plan.firstLeg.fare + plan.secondLeg.fare, 600);
  assert.equal(plan.totalFare, 600);
  assert.equal(plan.layoverMinutes, 60);
  assert.equal(plan.worstStatus.type, "WL");
  assert.equal(plan.worstStatus.type === "WL" ? plan.worstStatus.number : -1, 2);
  assert.equal(plan.totalMinutes, (19 * 60 - (17 * 60 + 10)) + 60 + ((12 * 60 + 50 + 24 * 60) - 20 * 60));
});

test("morning 3A split totals ₹1,700 and keeps the WL 4 second leg as the worst leg", () => {
  const plan = itinerary("morning");
  assert.equal(plan.firstLeg.classCode, "3A");
  assert.equal(plan.secondLeg.classCode, "3A");
  assert.equal(plan.firstLeg.fare, 520);
  assert.equal(plan.secondLeg.fare, 1180);
  assert.equal(plan.totalFare, 1700);
  assert.equal(plan.layoverMinutes, 165);
  assert.equal(plan.worstStatus.type, "WL");
  assert.equal(plan.worstStatus.type === "WL" ? plan.worstStatus.number : -1, 4);
  assert.equal(plan.worstLeg, "second");
});

test("same-day Rajdhani split uses computed leg fares and arrives at 23:30", () => {
  const plan = itinerary("rajdhani");
  assert.equal(plan.firstLeg.fare + plan.secondLeg.fare, 3855);
  assert.equal(plan.totalFare, 3855);
  assert.equal(plan.layoverMinutes, 170);
  assert.equal(plan.arrivalTime, "23:30");
  assert.equal(plan.arrivalDayOffset, 0);
  assert.equal(plan.worstStatus.type, "WL");
  assert.equal(plan.worstStatus.type === "WL" ? plan.worstStatus.number : -1, 6);
});

test("totals are never hardcoded: changing the context changes chance but totals come from leg offers", () => {
  const blueprint = SPLIT_BLUEPRINTS.find((item) => item.id === "morning");
  assert.ok(blueprint);
  const plan = buildItinerary(blueprint, { daysLeft: 0, quota: "GN", season: "festival" });
  assert.equal(plan.totalFare, 1700);
  assert.ok(plan.worstPercent < itinerary("morning").worstPercent);
});

test("cheapest ranks evening first, comfort ranks morning 3A first, fastest ranks Rajdhani first", () => {
  const cheapest = getSplitItineraries("nna-dmv", "cheapest");
  const comfort = getSplitItineraries("nna-dmv", "comfort");
  const fastest = getSplitItineraries("nna-dmv", "fastest");
  assert.equal(cheapest.length, 3);
  assert.deepEqual(cheapest.map((plan) => plan.id), ["evening", "morning", "rajdhani"]);
  assert.deepEqual(comfort.map((plan) => plan.id), ["morning", "rajdhani", "evening"]);
  assert.deepEqual(fastest.map((plan) => plan.id), ["rajdhani", "morning", "evening"]);

  assert.ok(comfortScore(comfort[0]!) > comfortScore(comfort[1]!));
  assert.ok(arrivalMinutesFromDayStart(fastest[0]!) < arrivalMinutesFromDayStart(fastest[1]!));
  assert.equal(fastest[0]?.id, "rajdhani");
});

test("direct 1A gamble comparison is computed from data and predictor", () => {
  const comparison = getSplitComparison("nna-dmv");
  assert.ok(comparison);
  assert.equal(comparison.direct.fare, 3005);
  assert.equal(comparison.direct.status.type, "WL");
  assert.equal(comparison.direct.status.type === "WL" ? comparison.direct.status.number : -1, 2);
  assert.equal(comparison.split.totalFare, 600);
  assert.equal(comparison.split.worstStatus.type === "WL" ? comparison.split.worstStatus.number : -1, 2);
  assert.ok(comparison.split.worstPercent > comparison.direct.chance.percent);
  assert.equal(comparison.split.worstPercent, itinerary("evening").worstPercent);
});

test("layover threshold is 45 minutes: Phase 1 connections meet it and short new connections are flagged", () => {
  assert.equal(MIN_LAYOVER_MINUTES, 45);
  const phaseOneIds = new Set(["evening", "morning", "rajdhani"]);
  for (const blueprint of SPLIT_BLUEPRINTS) {
    const plan = buildItinerary(blueprint);
    assert.equal(plan.hasShortLayover, plan.layoverMinutes < 45);
    if (phaseOneIds.has(blueprint.id)) {
      assert.equal(plan.hasShortLayover, false, "the supplied Phase 1 connections all have >= 45 minutes");
    }
  }
  assert.ok(
    SPLIT_BLUEPRINTS.some((blueprint) => buildItinerary(blueprint).hasShortLayover),
    "Phase 2 adds at least one under-45-minute connection",
  );
});
