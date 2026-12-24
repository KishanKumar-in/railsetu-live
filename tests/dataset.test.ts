import assert from "node:assert/strict";
import test from "node:test";
import {
  CLASS_CODES,
  DEMO_PNRS,
  FULL_TRAIN_GROUPS,
  ROUTES,
  STATIONS,
  TRAINS,
  classCodesForTrain,
  distanceKm,
  getAvailableClassesFromStation,
  getDemoPnr,
  getOffer,
  getStop,
  getTrain,
  type StationCode,
} from "../lib/data";
import { hasAlternateImprovement } from "../lib/alternate";
import { SPLIT_BLUEPRINTS, getSplitItineraries } from "../lib/split";

const NEW_ROUTES = ["pnbe-hwh", "csmt-pune", "sbc-mas"] as const;

test("dataset size and key Phase 1 values stay intact", () => {
  assert.ok(Object.keys(STATIONS).length >= 28);
  assert.equal(ROUTES.length, 6);
  assert.equal(TRAINS.length, 27);
  assert.equal(DEMO_PNRS.length, 5);

  const hero = getTrain("15934");
  assert.ok(hero);
  assert.deepEqual(getOffer(hero, "3A", "NNA"), { fare: 1270, status: { type: "WL", number: 46 } });
  assert.deepEqual(getOffer(hero, "3A", "KIR"), { fare: 1180, status: { type: "WL", number: 7 } });
  assert.deepEqual(getOffer(hero, "1A", "GHY"), { fare: 1290, status: { type: "AVL", number: 18 } });
  const avadh = getTrain("15910");
  assert.ok(avadh);
  assert.deepEqual(getOffer(avadh, "1A", "NNA"), { fare: 3005, status: { type: "WL", number: 2 } });
  const hop = getTrain("13164");
  assert.ok(hop);
  assert.deepEqual(getOffer(hop, "SL", "NNA"), { fare: 150, status: { type: "AVL", number: 195 } });
  const vande = getTrain("20977");
  assert.ok(vande);
  assert.deepEqual(getOffer(vande, "CC", "DEC"), { fare: 960, status: { type: "AVL", number: 1 } });
  assert.deepEqual(getDemoPnr("8642013579")?.status, { type: "WL", number: 46 });
  assert.deepEqual(getDemoPnr("1472583690")?.status, { type: "RAC", number: 4 });
});

test("every train stop, offer station, fare and status is valid", () => {
  for (const train of TRAINS) {
    assert.ok(train.stops.length >= 2, `${train.number} needs at least 2 stops`);
    const stopCodes = train.stops.map((stop) => stop.station);
    assert.equal(new Set(stopCodes).size, stopCodes.length, `${train.number} duplicate stop`);
    for (const stop of train.stops) {
      assert.ok(STATIONS[stop.station], `${train.number} unknown stop ${stop.station}`);
      assert.match(stop.time, /^([01]\d|2[0-3]):[0-5]\d$/, `${train.number} bad time ${stop.time}`);
      assert.ok((stop.dayOffset ?? 0) >= 0 && (stop.dayOffset ?? 0) <= 2);
    }
    const classes = classCodesForTrain(train);
    assert.ok(classes.length >= 1, `${train.number} has no classes`);
    assert.ok(getAvailableClassesFromStation(train, train.stops[0]!.station).length >= 1);
    for (const classCode of CLASS_CODES) {
      for (const [station, offer] of Object.entries(train.offers[classCode] ?? {})) {
        assert.ok(offer, `${train.number} ${classCode} ${station} empty offer`);
        assert.ok(stopCodes.includes(station as StationCode), `${train.number} offer at non-stop ${station}`);
        assert.ok(STATIONS[station as StationCode], `${train.number} offer at unknown station`);
        assert.ok(Number.isFinite(offer.fare) && offer.fare > 0);
        assert.ok(getStop(train, station as StationCode));
        const status = offer.status;
        if (status.type === "WL" || status.type === "RAC") {
          assert.ok(Number.isInteger(status.number) && status.number >= 1 && status.number <= 300);
        } else if (status.type === "AVL") {
          assert.ok(status.number === undefined || (Number.isInteger(status.number) && status.number >= 0));
        } else {
          assert.equal(status.type, "REGRET");
        }
      }
    }
  }
});

test("new station rail distances match the specified corridor model", () => {
  const pairs: Array<[StationCode, StationCode, number]> = [
    ["PNBE", "GAYA", 92],
    ["GAYA", "DHN", 165],
    ["DHN", "ASN", 61],
    ["ASN", "HWH", 200],
    ["LKO", "CNB", 72],
    ["CNB", "PRYJ", 195],
    ["PRYJ", "BSB", 120],
    ["CSMT", "KYN", 54],
    ["KYN", "PUNE", 128],
    ["SBC", "JTJ", 145],
    ["JTJ", "MAS", 213],
    ["BJU", "PNBE", 72],
    ["PNBE", "KGG", 95],
    ["NNA", "KIR", 51],
    ["KIR", "NJP", 196],
    ["NJP", "GHY", 411],
    ["GHY", "DMV", 271],
    ["NNA", "DMV", 929],
    ["NDLS", "CDG", 244],
    ["NDLS", "UMB", 198],
    ["UMB", "CDG", 46],
    ["NDLS", "PNP", 90],
  ];
  for (const [a, b, km] of pairs) {
    assert.equal(distanceKm(a, b), km, `${a}–${b}`);
    assert.equal(distanceKm(b, a), km, `${b}–${a}`);
  }
  assert.equal(distanceKm("NNA", "NNA"), 0);
  assert.equal(distanceKm("NNA", "PNBE"), null, "disjoint corridors have no distance");
  assert.equal(distanceKm("NNA", "DLI"), null);
});

test("every full route has an alternate-boarding improvement and a computable split", () => {
  for (const route of ROUTES) {
    const routeTrains = TRAINS.filter((train) => train.routeId === route.id);
    assert.ok(routeTrains.length >= 2, `${route.id} needs at least 2 trains`);

    let hasImprovement = false;
    for (const train of routeTrains) {
      for (const classCode of classCodesForTrain(train)) {
        if (
          hasAlternateImprovement(train, classCode, {
            daysLeft: 4,
            quota: "GN",
            season: "normal",
          })
        ) {
          hasImprovement = true;
        }
      }
    }
    assert.ok(hasImprovement, `${route.id} has no alternate-boarding improvement`);

    const cheapest = getSplitItineraries(route.id, "cheapest");
    assert.ok(cheapest.length >= 1, `${route.id} has no split itinerary`);
    for (const plan of cheapest) {
      assert.equal(plan.totalFare, plan.firstLeg.fare + plan.secondLeg.fare);
      assert.equal(plan.routeId, route.id);
      assert.ok(plan.layoverMinutes >= 0);
    }
  }
});

test("new routes cover REGRET and Available statuses and every split blueprint is valid", () => {
  for (const routeId of NEW_ROUTES) {
    const statuses = TRAINS.filter((train) => train.routeId === routeId).flatMap((train) =>
      Object.values(train.offers).flatMap((byStation) =>
        Object.values(byStation ?? {}).map((offer) => offer?.status.type),
      ),
    );
    assert.ok(statuses.includes("REGRET"), `${routeId} needs a REGRET offer`);
    assert.ok(statuses.includes("AVL"), `${routeId} needs an AVL offer`);
    assert.ok(statuses.includes("WL"), `${routeId} needs a WL offer`);
  }

  for (const blueprint of SPLIT_BLUEPRINTS) {
    assert.ok(ROUTES.some((route) => route.id === blueprint.routeId));
    assert.equal(blueprint.first.to, blueprint.second.from);
    const first = getTrain(blueprint.first.trainNumber);
    const second = getTrain(blueprint.second.trainNumber);
    assert.ok(first && second, blueprint.id);
    assert.ok(getOffer(first, blueprint.first.classCode, blueprint.first.from));
    assert.ok(getOffer(second, blueprint.second.classCode, blueprint.second.from));
  }
  assert.equal(FULL_TRAIN_GROUPS.some((group) => group.routeId === "nna-kir"), false);
});

test("original three demo PNRs are unchanged and all five are valid fake PNRs", () => {
  const originals = [
    ["8642013579", "15934", "3A", "NNA", "DMV"],
    ["8521479630", "15945", "SL", "KIR", "DMV"],
    ["7412589630", "20977", "CC", "DEC", "CDG"],
  ] as const;
  for (const [pnr, trainNumber, classCode, from, to] of originals) {
    const item = getDemoPnr(pnr);
    assert.ok(item);
    assert.equal(item.trainNumber, trainNumber);
    assert.equal(item.classCode, classCode);
    assert.equal(item.from, from);
    assert.equal(item.to, to);
  }
  for (const pnr of DEMO_PNRS) {
    assert.match(pnr.pnr, /^\d{10}$/);
    const train = getTrain(pnr.trainNumber);
    assert.ok(train);
    assert.ok(getStop(train, pnr.from));
    assert.ok(getStop(train, pnr.to));
    assert.ok(classCodesForTrain(train).includes(pnr.classCode));
    assert.ok(pnr.daysLeft >= 0 && pnr.daysLeft <= 30);
  }
  assert.ok(DEMO_PNRS.some((pnr) => pnr.status.type === "RAC"));
  assert.ok(DEMO_PNRS.some((pnr) => pnr.status.type === "WL"));
  assert.ok(DEMO_PNRS.some((pnr) => pnr.status.type === "AVL"));
  assert.equal(new Set(DEMO_PNRS.map((pnr) => pnr.pnr)).size, DEMO_PNRS.length);
});
