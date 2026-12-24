import {
  getOffer,
  getRoute,
  getStop,
  getTrainOrThrow,
  type BookingStatus,
  type ClassCode,
  type FullRouteId,
  type QuotaCode,
  type Season,
  type StationCode,
  type Train,
} from "./data";
import { chanceForStatus, type OfferChance } from "./predictor";

export type SplitPreference = "cheapest" | "comfort" | "fastest";
export type SplitOptionId =
  | "evening"
  | "morning"
  | "rajdhani"
  | "delhi-2s"
  | "delhi-cc"
  | "ambala-2s"
  | "ambala-cc"
  | "patna-2s"
  | "patna-cc"
  | "mumbai-2s"
  | "mumbai-cc"
  | "chennai-cc"
  | "chennai-sl";

export interface SplitLegBlueprint {
  trainNumber: string;
  from: StationCode;
  to: StationCode;
  classCode: ClassCode;
}

export interface SplitBlueprint {
  id: SplitOptionId;
  routeId: FullRouteId;
  first: SplitLegBlueprint;
  second: SplitLegBlueprint;
}

/** DEMO DATA — leg combinations built only from the trains in lib/data.ts. */
export const SPLIT_BLUEPRINTS: readonly SplitBlueprint[] = [
  {
    id: "evening",
    routeId: "nna-dmv",
    first: { trainNumber: "13164", from: "NNA", to: "KIR", classCode: "SL" },
    second: { trainNumber: "15945", from: "KIR", to: "DMV", classCode: "SL" },
  },
  {
    id: "morning",
    routeId: "nna-dmv",
    first: { trainNumber: "15654", from: "NNA", to: "KIR", classCode: "3A" },
    second: { trainNumber: "15910", from: "KIR", to: "DMV", classCode: "3A" },
  },
  {
    id: "rajdhani",
    routeId: "nna-dmv",
    first: { trainNumber: "13246", from: "NNA", to: "KIR", classCode: "3A" },
    second: { trainNumber: "12424", from: "KIR", to: "DMV", classCode: "2A" },
  },
  // Delhi → Chandigarh via Ambala (both legs confirmed in the demo snapshot)
  {
    id: "delhi-2s",
    routeId: "ndls-cdg",
    first: { trainNumber: "22477", from: "NDLS", to: "UMB", classCode: "CC" },
    second: { trainNumber: "22481", from: "UMB", to: "CDG", classCode: "2S" },
  },
  {
    id: "delhi-cc",
    routeId: "ndls-cdg",
    first: { trainNumber: "22477", from: "NDLS", to: "UMB", classCode: "CC" },
    second: { trainNumber: "22481", from: "UMB", to: "CDG", classCode: "CC" },
  },
  // Delhi → Ambala via Panipat
  {
    id: "ambala-2s",
    routeId: "ndls-umb",
    first: { trainNumber: "22483", from: "NDLS", to: "PNP", classCode: "2S" },
    second: { trainNumber: "22479", from: "PNP", to: "UMB", classCode: "2S" },
  },
  {
    id: "ambala-cc",
    routeId: "ndls-umb",
    first: { trainNumber: "22483", from: "NDLS", to: "PNP", classCode: "CC" },
    second: { trainNumber: "22479", from: "PNP", to: "UMB", classCode: "CC" },
  },
  // Patna → Howrah via Gaya (the 2S plan has a 40-minute layover, below the 45-minute buffer)
  {
    id: "patna-2s",
    routeId: "pnbe-hwh",
    first: { trainNumber: "13334", from: "PNBE", to: "GAYA", classCode: "2S" },
    second: { trainNumber: "12334", from: "GAYA", to: "HWH", classCode: "2S" },
  },
  {
    id: "patna-cc",
    routeId: "pnbe-hwh",
    first: { trainNumber: "13332", from: "PNBE", to: "GAYA", classCode: "CC" },
    second: { trainNumber: "12334", from: "GAYA", to: "HWH", classCode: "CC" },
  },
  // Mumbai → Pune via Kalyan
  {
    id: "mumbai-2s",
    routeId: "csmt-pune",
    first: { trainNumber: "12126", from: "CSMT", to: "KYN", classCode: "2S" },
    second: { trainNumber: "12123", from: "KYN", to: "PUNE", classCode: "2S" },
  },
  {
    id: "mumbai-cc",
    routeId: "csmt-pune",
    first: { trainNumber: "12126", from: "CSMT", to: "KYN", classCode: "CC" },
    second: { trainNumber: "12123", from: "KYN", to: "PUNE", classCode: "CC" },
  },
  // Bengaluru → Chennai via Jolarpettai (the CC plan has a 30-minute layover)
  {
    id: "chennai-cc",
    routeId: "sbc-mas",
    first: { trainNumber: "16060", from: "SBC", to: "JTJ", classCode: "CC" },
    second: { trainNumber: "12007", from: "JTJ", to: "MAS", classCode: "CC" },
  },
  {
    id: "chennai-sl",
    routeId: "sbc-mas",
    first: { trainNumber: "16062", from: "SBC", to: "JTJ", classCode: "SL" },
    second: { trainNumber: "12609", from: "JTJ", to: "MAS", classCode: "SL" },
  },
];

export interface SplitPredictionContext {
  daysLeft: number;
  quota: QuotaCode;
  season: Season;
}

export const DEFAULT_SPLIT_CONTEXT: SplitPredictionContext = {
  daysLeft: 4,
  quota: "GN",
  season: "normal",
};

export const MIN_LAYOVER_MINUTES = 45;

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  if (hours === undefined || minutes === undefined || Number.isNaN(hours) || Number.isNaN(minutes)) {
    throw new Error(`Invalid time: ${time}`);
  }
  return hours * 60 + minutes;
}

export interface SplitLeg {
  role: "first" | "second";
  train: Train;
  classCode: ClassCode;
  from: StationCode;
  to: StationCode;
  departureTime: string;
  arrivalTime: string;
  arrivalDayOffset: number;
  durationMinutes: number;
  fare: number;
  status: BookingStatus;
  chance: OfferChance;
}

export interface SplitItinerary {
  id: SplitOptionId;
  routeId: FullRouteId;
  firstLeg: SplitLeg;
  secondLeg: SplitLeg;
  connectionStation: StationCode;
  layoverMinutes: number;
  totalFare: number;
  totalMinutes: number;
  arrivalTime: string;
  arrivalDayOffset: number;
  worstLeg: "first" | "second";
  worstStatus: BookingStatus;
  worstChance: OfferChance;
  worstPercent: number;
  hasShortLayover: boolean;
}

function stopAbsoluteMinutes(train: Train, station: StationCode): number {
  const stop = getStop(train, station);
  if (!stop) throw new Error(`Train ${train.number} does not stop at ${station}`);
  return (stop.dayOffset ?? 0) * 24 * 60 + timeToMinutes(stop.time);
}

function buildLeg(
  role: "first" | "second",
  blueprint: SplitLegBlueprint,
  routeType: "long" | "short",
  context: SplitPredictionContext,
): SplitLeg {
  const train = getTrainOrThrow(blueprint.trainNumber);
  const offer = getOffer(train, blueprint.classCode, blueprint.from);
  if (!offer) {
    throw new Error(
      `Missing demo offer for train ${train.number}, class ${blueprint.classCode}, station ${blueprint.from}`,
    );
  }
  const fromStop = getStop(train, blueprint.from);
  const toStop = getStop(train, blueprint.to);
  if (!fromStop || !toStop) {
    throw new Error(`Train ${train.number} does not cover ${blueprint.from} → ${blueprint.to}`);
  }

  const departureAbs = stopAbsoluteMinutes(train, blueprint.from);
  const arrivalAbs = stopAbsoluteMinutes(train, blueprint.to);
  const durationMinutes = arrivalAbs - departureAbs;
  if (durationMinutes <= 0) {
    throw new Error(`Invalid duration for train ${train.number}`);
  }

  return {
    role,
    train,
    classCode: blueprint.classCode,
    from: blueprint.from,
    to: blueprint.to,
    departureTime: fromStop.time,
    arrivalTime: toStop.time,
    arrivalDayOffset: toStop.dayOffset ?? 0,
    durationMinutes,
    fare: offer.fare,
    status: offer.status,
    chance: chanceForStatus(offer.status, {
      classCode: blueprint.classCode,
      daysLeft: context.daysLeft,
      quota: context.quota,
      routeType,
      season: context.season,
    }),
  };
}

export function buildItinerary(
  blueprint: SplitBlueprint,
  context: SplitPredictionContext = DEFAULT_SPLIT_CONTEXT,
): SplitItinerary {
  const route = getRoute(blueprint.routeId);

  if (blueprint.first.to !== blueprint.second.from) {
    throw new Error(`Blueprint ${blueprint.id} has a mismatched connection station`);
  }
  if (blueprint.first.from !== route.from) {
    throw new Error(`Blueprint ${blueprint.id} does not start at the route origin`);
  }

  const firstLeg = buildLeg("first", blueprint.first, route.type, context);
  const secondLeg = buildLeg("second", blueprint.second, route.type, context);

  const firstArrivalAbs = stopAbsoluteMinutes(firstLeg.train, blueprint.first.to);
  let secondDepartureAbs = stopAbsoluteMinutes(secondLeg.train, blueprint.second.from);
  // The second train may leave after midnight relative to the first leg's clock.
  while (secondDepartureAbs < firstArrivalAbs) secondDepartureAbs += 24 * 60;
  const layoverMinutes = secondDepartureAbs - firstArrivalAbs;

  const worstLeg: "first" | "second" =
    firstLeg.chance.percent < secondLeg.chance.percent ||
    (firstLeg.chance.percent === secondLeg.chance.percent &&
      firstLeg.chance.label === "regret")
      ? "first"
      : "second";
  const worst = worstLeg === "first" ? firstLeg : secondLeg;

  return {
    id: blueprint.id,
    routeId: blueprint.routeId,
    firstLeg,
    secondLeg,
    connectionStation: blueprint.first.to,
    layoverMinutes,
    totalFare: firstLeg.fare + secondLeg.fare,
    totalMinutes: firstLeg.durationMinutes + layoverMinutes + secondLeg.durationMinutes,
    arrivalTime: secondLeg.arrivalTime,
    arrivalDayOffset: secondLeg.arrivalDayOffset,
    worstLeg,
    worstStatus: worst.status,
    worstChance: worst.chance,
    worstPercent: worst.chance.percent,
    hasShortLayover: layoverMinutes < MIN_LAYOVER_MINUTES,
  };
}

function classComfortRank(classCode: ClassCode): number {
  switch (classCode) {
    case "1A":
      return 6;
    case "EC":
      return 5;
    case "2A":
      return 4;
    case "3A":
    case "CC":
      return 3;
    case "3E":
      return 2;
    case "SL":
      return 1;
    case "2S":
      return 0;
  }
}

/** Comfort 3A prioritises 3A legs, then predicted chance, then lower fare. */
export function comfortScore(itinerary: SplitItinerary): number {
  const scoreLeg = (leg: SplitLeg): number =>
    leg.classCode === "3A" ? 4 : classComfortRank(leg.classCode) * 0.5;
  return scoreLeg(itinerary.firstLeg) + scoreLeg(itinerary.secondLeg);
}

export function arrivalMinutesFromDayStart(itinerary: SplitItinerary): number {
  return itinerary.arrivalDayOffset * 24 * 60 + timeToMinutes(itinerary.arrivalTime);
}

export function rankItineraries(
  itineraries: readonly SplitItinerary[],
  preference: SplitPreference,
): SplitItinerary[] {
  const list = [...itineraries];
  switch (preference) {
    case "cheapest":
      return list.sort(
        (a, b) =>
          a.totalFare - b.totalFare ||
          b.worstPercent - a.worstPercent ||
          a.totalMinutes - b.totalMinutes,
      );
    case "comfort":
      return list.sort(
        (a, b) =>
          comfortScore(b) - comfortScore(a) ||
          b.worstPercent - a.worstPercent ||
          a.totalFare - b.totalFare,
      );
    case "fastest":
      return list.sort(
        (a, b) =>
          arrivalMinutesFromDayStart(a) - arrivalMinutesFromDayStart(b) ||
          a.totalMinutes - b.totalMinutes ||
          b.worstPercent - a.worstPercent,
      );
  }
}

export function getSplitItineraries(
  routeId: FullRouteId,
  preference: SplitPreference,
  context: SplitPredictionContext = DEFAULT_SPLIT_CONTEXT,
): SplitItinerary[] {
  const itineraries = SPLIT_BLUEPRINTS.filter((blueprint) => blueprint.routeId === routeId).map(
    (blueprint) => buildItinerary(blueprint, context),
  );
  return rankItineraries(itineraries, preference);
}

export interface SplitComparison {
  routeId: FullRouteId;
  direct: {
    train: Train;
    classCode: ClassCode;
    fare: number;
    status: BookingStatus;
    chance: OfferChance;
  };
  split: SplitItinerary;
}

/** Direct "waitlist gamble" reference for each route; compared with its cheapest split plan. */
const DIRECT_COMPARISON_REFERENCE: Record<
  FullRouteId,
  { trainNumber: string; classCode: ClassCode; station: StationCode }
> = {
  "nna-dmv": { trainNumber: "15910", classCode: "1A", station: "NNA" },
  "ndls-cdg": { trainNumber: "12011", classCode: "CC", station: "NDLS" },
  "ndls-umb": { trainNumber: "22479", classCode: "CC", station: "NDLS" },
  "pnbe-hwh": { trainNumber: "12354", classCode: "2A", station: "PNBE" },
  "csmt-pune": { trainNumber: "12127", classCode: "EC", station: "CSMT" },
  "sbc-mas": { trainNumber: "12609", classCode: "2A", station: "SBC" },
};

/** Direct waitlist gamble vs the cheapest split plan for any route. All numbers computed from data. */
export function getSplitComparison(
  routeId: FullRouteId = "nna-dmv",
  context: SplitPredictionContext = DEFAULT_SPLIT_CONTEXT,
): SplitComparison | null {
  const reference = DIRECT_COMPARISON_REFERENCE[routeId];
  if (!reference) return null;
  const train = getTrainOrThrow(reference.trainNumber);
  const offer = getOffer(train, reference.classCode, reference.station);
  if (!offer) return null;
  const cheapest = getSplitItineraries(routeId, "cheapest", context)[0];
  if (!cheapest) return null;
  const route = getRoute(routeId);
  return {
    routeId,
    direct: {
      train,
      classCode: reference.classCode,
      fare: offer.fare,
      status: offer.status,
      chance: chanceForStatus(offer.status, {
        classCode: reference.classCode,
        daysLeft: context.daysLeft,
        quota: context.quota,
        routeType: route.type,
        season: context.season,
      }),
    },
    split: cheapest,
  };
}

export function durationHoursMinutes(totalMinutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}
