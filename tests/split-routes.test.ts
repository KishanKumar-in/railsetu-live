import assert from "node:assert/strict";
import test from "node:test";
import {
  SPLIT_BLUEPRINTS,
  arrivalMinutesFromDayStart,
  comfortScore,
  getSplitComparison,
  getSplitItineraries,
  type SplitPreference,
} from "../lib/split";
import { ROUTES, getOffer, getTrainOrThrow } from "../lib/data";
import { chanceForStatus } from "../lib/predictor";

const PREFERENCES: SplitPreference[] = ["cheapest", "comfort", "fastest"];

test("Naugachia → Dimapur keeps its Phase 1 plans, totals and preference order", () => {
  const expectedOrders: Record<SplitPreference, string[]> = {
    cheapest: ["evening", "morning", "rajdhani"],
    comfort: ["morning", "rajdhani", "evening"],
    fastest: ["rajdhani", "morning", "evening"],
  };
  for (const preference of PREFERENCES) {
    const plans = getSplitItineraries("nna-dmv", preference);
    assert.deepEqual(plans.map((plan) => plan.id), expectedOrders[preference]);
    const totals = Object.fromEntries(plans.map((plan) => [plan.id, plan.totalFare]));
    assert.deepEqual(totals, { evening: 600, morning: 1700, rajdhani: 3855 });
  }
  const evening = getSplitItineraries("nna-dmv", "cheapest").find((plan) => plan.id === "evening");
  assert.ok(evening);
  assert.equal(evening.layoverMinutes, 60);
  assert.equal(evening.worstPercent, 96);
  assert.equal(evening.worstStatus.type === "WL" ? evening.worstStatus.number : -1, 2);
  assert.equal(evening.hasShortLayover, false);
});

test("Phase 2 adds visible under-45-minute connections on Patna → Howrah and Bengaluru → Chennai", () => {
  const patna = getSplitItineraries("pnbe-hwh", "cheapest");
  const patna2s = patna.find((plan) => plan.id === "patna-2s");
  assert.ok(patna2s);
  assert.equal(patna2s.layoverMinutes, 40);
  assert.equal(patna2s.hasShortLayover, true);
  assert.equal(patna2s.totalFare, 300);
  assert.equal(patna.find((plan) => plan.id === "patna-cc")?.hasShortLayover, false);
  assert.equal(patna.find((plan) => plan.id === "patna-cc")?.layoverMinutes, 65);

  const chennai = getSplitItineraries("sbc-mas", "cheapest");
  const chennaiCc = chennai.find((plan) => plan.id === "chennai-cc");
  assert.ok(chennaiCc);
  assert.equal(chennaiCc.layoverMinutes, 30);
  assert.equal(chennaiCc.hasShortLayover, true);
  assert.equal(chennaiCc.totalFare, 820);
  const chennaiSl = chennai.find((plan) => plan.id === "chennai-sl");
  assert.ok(chennaiSl);
  assert.equal(chennaiSl.layoverMinutes, 65);
  assert.equal(chennaiSl.hasShortLayover, false);
  assert.equal(chennaiSl.totalFare, 390);
  assert.equal(chennaiSl.arrivalDayOffset, 1);
  assert.equal(chennaiSl.arrivalTime, "04:50");

  const flagged = SPLIT_BLUEPRINTS.filter((blueprint) => {
    const plans = getSplitItineraries(blueprint.routeId, "cheapest");
    return plans.some((plan) => plan.id === blueprint.id && plan.hasShortLayover);
  }).map((blueprint) => blueprint.id);
  assert.ok(flagged.includes("patna-2s"));
  assert.ok(flagged.includes("chennai-cc"));
});

test("every route and preference returns plans whose totals, worst legs and layovers compute from legs", () => {
  for (const route of ROUTES) {
    for (const preference of PREFERENCES) {
      const plans = getSplitItineraries(route.id, preference);
      assert.ok(plans.length >= 2, `${route.id} ${preference} should have at least 2 plans`);
      assert.equal(plans.length, SPLIT_BLUEPRINTS.filter((blueprint) => blueprint.routeId === route.id).length);
      for (const plan of plans) {
        assert.equal(plan.totalFare, plan.firstLeg.fare + plan.secondLeg.fare);
        assert.equal(plan.worstPercent, Math.min(plan.firstLeg.chance.percent, plan.secondLeg.chance.percent));
        assert.equal(plan.worstStatus, plan.worstLeg === "first" ? plan.firstLeg.status : plan.secondLeg.status);
        assert.equal(plan.hasShortLayover, plan.layoverMinutes < 45);
        assert.ok(plan.layoverMinutes >= 0);
        assert.equal(plan.totalMinutes, plan.firstLeg.durationMinutes + plan.layoverMinutes + plan.secondLeg.durationMinutes);
        for (const leg of [plan.firstLeg, plan.secondLeg]) {
          const offer = getOffer(leg.train, leg.classCode, leg.from);
          assert.ok(offer);
          assert.equal(leg.fare, offer.fare);
          assert.deepEqual(leg.status, offer.status);
        }
      }
    }
  }
});

test("sorting rules hold for every route: cheapest fare, highest comfort, earliest arrival", () => {
  for (const route of ROUTES) {
    const cheapest = getSplitItineraries(route.id, "cheapest");
    for (let i = 1; i < cheapest.length; i += 1) {
      assert.ok(cheapest[i - 1]!.totalFare <= cheapest[i]!.totalFare);
    }
    const comfort = getSplitItineraries(route.id, "comfort");
    for (let i = 1; i < comfort.length; i += 1) {
      assert.ok(comfortScore(comfort[i - 1]!) >= comfortScore(comfort[i]!));
    }
    const fastest = getSplitItineraries(route.id, "fastest");
    for (let i = 1; i < fastest.length; i += 1) {
      assert.ok(arrivalMinutesFromDayStart(fastest[i - 1]!) <= arrivalMinutesFromDayStart(fastest[i]!));
    }
  }
});

test("direct-versus-split comparison exists for every route and is computed from offers and the predictor", () => {
  const defaultComparison = getSplitComparison("nna-dmv");
  assert.ok(defaultComparison);
  assert.equal(defaultComparison.direct.classCode, "1A");
  assert.equal(defaultComparison.direct.fare, 3005);
  assert.deepEqual(defaultComparison.direct.status, { type: "WL", number: 2 });
  assert.equal(defaultComparison.direct.chance.percent, 75);
  assert.equal(defaultComparison.split.id, "evening");
  assert.equal(defaultComparison.split.totalFare, 600);
  assert.equal(defaultComparison.split.worstPercent, 96);

  for (const route of ROUTES) {
    const comparison = getSplitComparison(route.id);
    assert.ok(comparison, `${route.id} missing comparison`);
    const train = getTrainOrThrow(comparison.direct.train.number);
    const offer = getOffer(train, comparison.direct.classCode, route.from);
    assert.ok(offer);
    assert.equal(comparison.direct.fare, offer.fare);
    assert.deepEqual(comparison.direct.status, offer.status);
    assert.deepEqual(
      comparison.direct.chance,
      chanceForStatus(offer.status, {
        classCode: comparison.direct.classCode,
        daysLeft: 4,
        quota: "GN",
        routeType: route.type,
        season: "normal",
      }),
    );
    assert.equal(comparison.split.id, getSplitItineraries(route.id, "cheapest")[0]?.id);
    assert.ok(comparison.split.worstPercent > comparison.direct.chance.percent, route.id);
  }
});
