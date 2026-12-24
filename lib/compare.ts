import {
  getAvailableClassesFromStation,
  type ClassCode,
  type QuotaCode,
  type RouteType,
  type Season,
  type StationCode,
  type Train,
} from "./data";
import {
  chanceForStatus,
  predict,
  type OfferChance,
} from "./predictor";

export type CompareSort = "chance" | "fare" | "value";

export interface CompareContext {
  daysLeft: number;
  quota: QuotaCode;
  routeType: RouteType;
  season: Season;
}

export interface CompareRow {
  classCode: ClassCode;
  fare: number;
  status: import("./data").BookingStatus;
  chance: OfferChance;
  /** Predictor expected movement per day for WL/RAC; null for AVL/REGRET. */
  movementPerDay: number | null;
  /** Predicted chance percentage points per ₹100 of fare. */
  valueScore: number;
  order: number;
}

/** Chance per ₹100 of fare, rounded to one decimal. Never hardcoded. */
export function valueScore(percent: number, fare: number): number {
  if (fare <= 0) return 0;
  return Math.round((percent / (fare / 100)) * 10) / 10;
}

/**
 * Every class the train sells from the chosen boarding station. AVL and REGRET
 * do not call predict() — they come back as "available" / "regret" labels.
 */
export function buildCompareRows(
  train: Train,
  station: StationCode,
  context: CompareContext,
): CompareRow[] {
  return getAvailableClassesFromStation(train, station).map(({ classCode, offer }, order) => {
    if (offer.status.type === "WL" || offer.status.type === "RAC") {
      const prediction = predict({
        statusType: offer.status.type,
        wlNumber: offer.status.number,
        classCode,
        daysLeft: context.daysLeft,
        quota: context.quota,
        routeType: context.routeType,
        season: context.season,
      });
      return {
        classCode,
        fare: offer.fare,
        status: offer.status,
        chance: { percent: prediction.percent, label: prediction.label },
        movementPerDay: prediction.expectedMovementPerDay,
        valueScore: valueScore(prediction.percent, offer.fare),
        order,
      };
    }
    const chance = chanceForStatus(offer.status, {
      classCode,
      daysLeft: context.daysLeft,
      quota: context.quota,
      routeType: context.routeType,
      season: context.season,
    });
    return {
      classCode,
      fare: offer.fare,
      status: offer.status,
      chance,
      movementPerDay: null,
      valueScore: valueScore(chance.percent, offer.fare),
      order,
    };
  });
}

export function sortCompareRows(rows: readonly CompareRow[], sort: CompareSort): CompareRow[] {
  const list = [...rows];
  switch (sort) {
    case "chance":
      return list.sort(
        (a, b) =>
          b.chance.percent - a.chance.percent ||
          a.fare - b.fare ||
          a.order - b.order,
      );
    case "fare":
      return list.sort(
        (a, b) =>
          a.fare - b.fare ||
          b.chance.percent - a.chance.percent ||
          a.order - b.order,
      );
    case "value":
      return list.sort(
        (a, b) =>
          b.valueScore - a.valueScore ||
          b.chance.percent - a.chance.percent ||
          a.fare - b.fare ||
          a.order - b.order,
      );
  }
}

/** Bookable = not REGRET. Tags are never placed on a class that cannot be booked. */
export function isBookable(row: CompareRow): boolean {
  return row.status.type !== "REGRET";
}

export function bestChanceRow(rows: readonly CompareRow[]): CompareRow | null {
  return (
    sortCompareRows(rows.filter(isBookable), "chance")[0] ?? null
  );
}

export function bestValueRow(rows: readonly CompareRow[]): CompareRow | null {
  return (
    sortCompareRows(rows.filter(isBookable), "value")[0] ?? null
  );
}

export interface CompareDelta {
  fareDelta: number;
  percentDelta: number;
  direction: "better" | "worse" | "same";
}

/** Delta of a candidate class against the currently selected predictor class. */
export function compareDelta(base: CompareRow, candidate: CompareRow): CompareDelta {
  const fareDelta = candidate.fare - base.fare;
  const percentDelta = candidate.chance.percent - base.chance.percent;
  const direction: CompareDelta["direction"] =
    percentDelta > 0 ? "better" : percentDelta < 0 ? "worse" : "same";
  return { fareDelta, percentDelta, direction };
}
