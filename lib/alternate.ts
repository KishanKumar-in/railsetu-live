import {
  distanceKm,
  getRoute,
  type BookingStatus,
  type ClassCode,
  type QuotaCode,
  type RouteType,
  type Season,
  type StationCode,
  type Train,
} from "./data";
import { chanceForStatus, type OfferChance, type PredictorInput } from "./predictor";

export interface AlternateContext {
  daysLeft: number;
  quota: QuotaCode;
  season: Season;
}

export interface AlternateRow {
  station: StationCode;
  departureTime: string;
  fare: number;
  status: BookingStatus;
  chance: OfferChance;
  distance: number | null;
  order: number;
}

export function defaultAlternateContext(): AlternateContext {
  return { daysLeft: 4, quota: "GN", season: "normal" };
}

/**
 * Chance for every boarding point where the demo train has an offer in this
 * class. Pure helper shared by the finder UI and the copy-summary text.
 */
export function getAlternateRows(
  train: Train,
  classCode: ClassCode,
  context: AlternateContext,
): AlternateRow[] {
  const route = getRoute(train.routeId);
  const input = {
    classCode,
    daysLeft: context.daysLeft,
    quota: context.quota,
    routeType: route.type,
    season: context.season,
  } satisfies Omit<PredictorInput, "statusType" | "wlNumber">;

  return train.stops.flatMap((stop, index) => {
    const offer = train.offers[classCode]?.[stop.station];
    if (!offer) return [];
    return [
      {
        station: stop.station,
        departureTime: stop.time,
        fare: offer.fare,
        status: offer.status,
        chance: chanceForStatus(offer.status, input),
        distance: distanceKm(stop.station, route.from),
        order: index,
      },
    ];
  });
}

export function getRouteTypeForTrain(train: Train): RouteType {
  return getRoute(train.routeId).type;
}

/** Best non-origin boarding point on this train in this class, if the train has one. */
export function getBestAlternateOption(
  train: Train,
  classCode: ClassCode,
  context: AlternateContext,
): (AlternateRow & { origin: StationCode }) | null {
  const route = getRoute(train.routeId);
  const rows = getAlternateRows(train, classCode, context);
  const others = rows
    .filter((row) => row.station !== route.from)
    .sort(
      (a, b) =>
        b.chance.percent - a.chance.percent ||
        (a.distance ?? Number.MAX_SAFE_INTEGER) - (b.distance ?? Number.MAX_SAFE_INTEGER) ||
        a.order - b.order,
    );
  const best = others[0];
  return best ? { ...best, origin: route.from } : null;
}

/**
 * True when some later boarding point has a strictly better predicted chance
 * than the route's origin for this train + class.
 */
export function hasAlternateImprovement(
  train: Train,
  classCode: ClassCode,
  context: AlternateContext,
): boolean {
  const route = getRoute(train.routeId);
  const rows = getAlternateRows(train, classCode, context);
  const origin = rows.find((row) => row.station === route.from);
  if (!origin) return false;
  return rows.some(
    (row) => row.station !== route.from && row.chance.percent > origin.chance.percent,
  );
}
