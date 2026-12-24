// DEMO DATA — illustrative, modelled on real Dec 2026 checks; not live availability.
// Never present these numbers as live IRCTC availability or fares.

export type StationCode =
  | "NNA"
  | "KIR"
  | "NJP"
  | "GHY"
  | "DMV"
  | "KGG"
  | "BJU"
  | "NDLS"
  | "DLI"
  | "DEC"
  | "CDG"
  | "UMB"
  | "PNBE"
  | "GAYA"
  | "HWH"
  | "ASN"
  | "DHN"
  | "LKO"
  | "CNB"
  | "PRYJ"
  | "BSB"
  | "CSMT"
  | "PUNE"
  | "KYN"
  | "SBC"
  | "MAS"
  | "JTJ"
  | "PNP";

export type ClassCode = "SL" | "2S" | "3E" | "3A" | "2A" | "1A" | "CC" | "EC";

export type QuotaCode = "GN" | "TQ" | "PT" | "LD" | "SS";

export type RouteType = "long" | "short";

export type Season = "normal" | "festival" | "summer";

export type StatusType = "WL" | "RAC";

export type BookingStatus =
  | { type: "AVL"; number?: number }
  | { type: "WL"; number: number }
  | { type: "RAC"; number: number }
  | { type: "REGRET" };

export interface Station {
  code: StationCode;
  name: string;
  state: string;
}

export interface Route {
  id: RouteId;
  from: StationCode;
  to: StationCode;
  type: RouteType;
  isHop?: boolean;
}

export type FullRouteId =
  | "nna-dmv"
  | "ndls-cdg"
  | "ndls-umb"
  | "pnbe-hwh"
  | "csmt-pune"
  | "sbc-mas";
export type RouteId =
  | FullRouteId
  | "nna-kir"
  | "pnbe-gaya"
  | "csmt-kyn"
  | "sbc-jtj"
  | "umb-cdg"
  | "ndls-pnp";

export interface TrainStop {
  station: StationCode;
  /** Scheduled time at this stop, 24-hour "HH:MM". For the first stop this is departure, for the last it is arrival. */
  time: string;
  /** 0 for the starting day, 1 for the next day. */
  dayOffset?: number;
}

export interface ClassOffer {
  fare: number;
  status: BookingStatus;
}

export interface Train {
  number: string;
  name: string;
  routeId: RouteId;
  stops: TrainStop[];
  /** offers[class][boardingStation] = fare + booking status */
  offers: Partial<Record<ClassCode, Partial<Record<StationCode, ClassOffer>>>>;
  noteKey?: "fastChangingStatus";
}

export interface DemoPnr {
  pnr: string;
  trainNumber: string;
  classCode: ClassCode;
  status: BookingStatus;
  from: StationCode;
  to: StationCode;
  daysLeft: number;
  quota: QuotaCode;
  routeType: RouteType;
  season: Season;
}

export interface TrainGroup {
  routeId: RouteId;
  label: string;
  trains: Train[];
}

export const CLASS_CODES: readonly ClassCode[] = [
  "SL",
  "2S",
  "3E",
  "3A",
  "2A",
  "1A",
  "CC",
  "EC",
];

// ---------------------------------------------------------------------------
// Stations
// ---------------------------------------------------------------------------

export const STATIONS: Record<StationCode, Station> = {
  NNA: { code: "NNA", name: "Naugachia", state: "Bihar" },
  KIR: { code: "KIR", name: "Katihar Jn", state: "Bihar" },
  NJP: { code: "NJP", name: "New Jalpaiguri", state: "West Bengal" },
  GHY: { code: "GHY", name: "Guwahati", state: "Assam" },
  DMV: { code: "DMV", name: "Dimapur", state: "Nagaland" },
  KGG: { code: "KGG", name: "Khagaria", state: "Bihar" },
  BJU: { code: "BJU", name: "Barauni Jn", state: "Bihar" },
  NDLS: { code: "NDLS", name: "New Delhi", state: "Delhi" },
  DLI: { code: "DLI", name: "Delhi", state: "Delhi" },
  DEC: { code: "DEC", name: "Delhi Cantt", state: "Delhi" },
  CDG: { code: "CDG", name: "Chandigarh", state: "Chandigarh" },
  UMB: { code: "UMB", name: "Ambala Cantt", state: "Haryana" },
  PNBE: { code: "PNBE", name: "Patna Jn", state: "Bihar" },
  GAYA: { code: "GAYA", name: "Gaya Jn", state: "Bihar" },
  HWH: { code: "HWH", name: "Howrah", state: "West Bengal" },
  ASN: { code: "ASN", name: "Asansol Jn", state: "West Bengal" },
  DHN: { code: "DHN", name: "Dhanbad Jn", state: "Jharkhand" },
  LKO: { code: "LKO", name: "Lucknow NR", state: "Uttar Pradesh" },
  CNB: { code: "CNB", name: "Kanpur Central", state: "Uttar Pradesh" },
  PRYJ: { code: "PRYJ", name: "Prayagraj Jn", state: "Uttar Pradesh" },
  BSB: { code: "BSB", name: "Varanasi Jn", state: "Uttar Pradesh" },
  CSMT: { code: "CSMT", name: "Mumbai CSMT", state: "Maharashtra" },
  PUNE: { code: "PUNE", name: "Pune Jn", state: "Maharashtra" },
  KYN: { code: "KYN", name: "Kalyan Jn", state: "Maharashtra" },
  SBC: { code: "SBC", name: "Bengaluru City", state: "Karnataka" },
  MAS: { code: "MAS", name: "Chennai Central", state: "Tamil Nadu" },
  JTJ: { code: "JTJ", name: "Jolarpettai", state: "Tamil Nadu" },
  PNP: { code: "PNP", name: "Panipat Jn", state: "Haryana" },
};

type CorridorId = "A" | "B" | "C" | "D" | "E" | "F";

/** Each station belongs to one demo rail corridor; distances are only computed inside a corridor. */
const CORRIDOR_OF: Partial<Record<StationCode, CorridorId>> = {
  NNA: "A", KIR: "A", NJP: "A", GHY: "A", DMV: "A",
  DEC: "B", NDLS: "B", PNP: "B", UMB: "B", CDG: "B",
  KGG: "C", BJU: "C", PNBE: "C", GAYA: "C", DHN: "C", ASN: "C", HWH: "C",
  CSMT: "D", KYN: "D", PUNE: "D",
  SBC: "E", JTJ: "E", MAS: "E",
  LKO: "F", CNB: "F", PRYJ: "F", BSB: "F",
};

/**
 * Rail-corridor distances in km, measured along each demo corridor from its
 * reference station. Corridor A: NNA 0 → KIR 51 → NJP 247 → GHY 658 → DMV 929.
 * Corridor B: DEC -12 → NDLS 0 → PNP 90 → UMB 198 → CDG 244.
 * Corridor C: KGG -95 → BJU -72 → PNBE 0 → GAYA 92 → DHN 257 → ASN 318 → HWH 518.
 * Corridor D: CSMT 0 → KYN 54 → PUNE 182. Corridor E: SBC 0 → JTJ 145 → MAS 358.
 * Corridor F: LKO 0 → CNB 72 → PRYJ 267 → BSB 387.
 */
export const CORRIDOR_KM: Partial<Record<StationCode, number>> = {
  NNA: 0, KIR: 51, NJP: 247, GHY: 658, DMV: 929,
  DEC: -12, NDLS: 0, PNP: 90, UMB: 198, CDG: 244,
  KGG: -95, BJU: -72, PNBE: 0, GAYA: 92, DHN: 257, ASN: 318, HWH: 518,
  CSMT: 0, KYN: 54, PUNE: 182,
  SBC: 0, JTJ: 145, MAS: 358,
  LKO: 0, CNB: 72, PRYJ: 267, BSB: 387,
};

/** Rail-approx distance in km between two demo stations, or null when no demo corridor connects them. */
export function distanceKm(a: StationCode, b: StationCode): number | null {
  if (a === b) return 0;
  const ca = CORRIDOR_OF[a];
  const cb = CORRIDOR_OF[b];
  const ka = CORRIDOR_KM[a];
  const kb = CORRIDOR_KM[b];
  if (!ca || !cb || ca !== cb || ka === undefined || kb === undefined) return null;
  return Math.abs(ka - kb);
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export const ROUTES: Array<Route & { id: FullRouteId }> = [
  { id: "nna-dmv", from: "NNA", to: "DMV", type: "long" },
  { id: "ndls-cdg", from: "NDLS", to: "CDG", type: "short" },
  { id: "ndls-umb", from: "NDLS", to: "UMB", type: "short" },
  { id: "pnbe-hwh", from: "PNBE", to: "HWH", type: "long" },
  { id: "csmt-pune", from: "CSMT", to: "PUNE", type: "short" },
  { id: "sbc-mas", from: "SBC", to: "MAS", type: "long" },
];

export const ALL_ROUTES: Route[] = [
  ...ROUTES,
  { id: "nna-kir", from: "NNA", to: "KIR", type: "short", isHop: true },
  { id: "pnbe-gaya", from: "PNBE", to: "GAYA", type: "short", isHop: true },
  { id: "csmt-kyn", from: "CSMT", to: "KYN", type: "short", isHop: true },
  { id: "sbc-jtj", from: "SBC", to: "JTJ", type: "short", isHop: true },
  { id: "umb-cdg", from: "UMB", to: "CDG", type: "short", isHop: true },
  { id: "ndls-pnp", from: "NDLS", to: "PNP", type: "short", isHop: true },
];

export function getRoute(routeId: RouteId): Route {
  const route = ALL_ROUTES.find((item) => item.id === routeId);
  if (!route) throw new Error(`Unknown route: ${routeId}`);
  return route;
}

export function routeLabel(routeId: RouteId): string {
  const route = getRoute(routeId);
  return `${STATIONS[route.from].name} → ${STATIONS[route.to].name}`;
}

// ---------------------------------------------------------------------------
// Status helpers (kept local to data construction)
// ---------------------------------------------------------------------------

const avl = (number?: number): BookingStatus => ({ type: "AVL", number });
const wl = (number: number): BookingStatus => ({ type: "WL", number });
const rac = (number: number): BookingStatus => ({ type: "RAC", number });
const regret = (): BookingStatus => ({ type: "REGRET" });
const offer = (fare: number, status: BookingStatus): ClassOffer => ({ fare, status });

// ---------------------------------------------------------------------------
// Trains
// ---------------------------------------------------------------------------

export const TRAINS: Train[] = [
  // Route A — Naugachia → Dimapur (the hero route)
  {
    number: "15934",
    name: "Amritsar–New Tinsukia Exp",
    routeId: "nna-dmv",
    stops: [
      { station: "NNA", time: "01:55" },
      { station: "KIR", time: "02:50" },
      { station: "NJP", time: "07:35" },
      { station: "GHY", time: "15:40" },
      { station: "DMV", time: "20:35" },
    ],
    offers: {
      SL: {
        NNA: offer(485, regret()),
        KIR: offer(450, wl(7)),
        NJP: offer(350, wl(7)),
        GHY: offer(205, avl(31)),
      },
      "3A": {
        NNA: offer(1270, wl(46)),
        KIR: offer(1180, wl(7)),
        NJP: offer(925, wl(7)),
        GHY: offer(565, avl(14)),
      },
      "2A": {
        NNA: offer(1800, regret()),
        KIR: offer(1670, wl(4)),
        NJP: offer(1270, wl(2)),
        GHY: offer(770, avl(5)),
      },
      "1A": {
        NNA: offer(3005, wl(3)),
        KIR: offer(2820, wl(1)),
        NJP: offer(2145, wl(1)),
        GHY: offer(1290, avl(18)),
      },
    },
  },
  {
    number: "15910",
    name: "Avadh Assam Exp",
    routeId: "nna-dmv",
    stops: [
      { station: "NNA", time: "11:02" },
      { station: "KIR", time: "12:55" },
      { station: "NJP", time: "16:45" },
      { station: "DMV", time: "06:00", dayOffset: 1 },
    ],
    offers: {
      SL: {
        NNA: offer(485, wl(50)),
        KIR: offer(450, wl(16)),
      },
      "3A": {
        NNA: offer(1270, wl(42)),
        KIR: offer(1180, wl(4)),
      },
      "2A": {
        NNA: offer(1800, regret()),
      },
      "1A": {
        NNA: offer(3005, wl(2)),
        KIR: offer(2820, wl(1)),
      },
    },
  },
  {
    number: "15945",
    name: "LTT–Dibrugarh Exp",
    routeId: "nna-dmv",
    stops: [
      { station: "NNA", time: "18:27" },
      { station: "KIR", time: "20:00" },
      { station: "DMV", time: "12:50", dayOffset: 1 },
    ],
    offers: {
      SL: {
        NNA: offer(485, regret()),
        KIR: offer(450, wl(2)),
      },
      "3A": {
        NNA: offer(1270, regret()),
        KIR: offer(1180, wl(5)),
      },
      "2A": {
        NNA: offer(1800, regret()),
        KIR: offer(1670, wl(2)),
      },
    },
  },
  {
    number: "12424",
    name: "Dibrugarh Rajdhani",
    routeId: "nna-dmv",
    stops: [
      { station: "NNA", time: "08:26" },
      { station: "KIR", time: "09:40" },
      { station: "DMV", time: "23:30" },
    ],
    offers: {
      "3A": {
        NNA: offer(2580, regret()),
      },
      "2A": {
        NNA: offer(3400, wl(14)),
        KIR: offer(3335, wl(6)),
      },
      "1A": {
        NNA: offer(4215, wl(3)),
        KIR: offer(4150, wl(1)),
      },
    },
  },
  {
    number: "20504",
    name: "Dibrugarh Rajdhani",
    routeId: "nna-dmv",
    stops: [
      { station: "KIR", time: "08:45" },
      { station: "DMV", time: "22:38" },
    ],
    offers: {
      "3A": { KIR: offer(2510, wl(12)) },
      "2A": { KIR: offer(3300, wl(6)) },
      "1A": { KIR: offer(4090, wl(2)) },
    },
  },

  // Route B — Delhi → Chandigarh
  {
    number: "20977",
    name: "Vande Bharat",
    routeId: "ndls-cdg",
    stops: [
      { station: "DEC", time: "11:35" },
      { station: "CDG", time: "14:45" },
    ],
    offers: {
      CC: { DEC: offer(960, avl(1)) },
      EC: { DEC: offer(1685, avl(16)) },
    },
    noteKey: "fastChangingStatus",
  },
  {
    number: "12011",
    name: "Kalka Shatabdi",
    routeId: "ndls-cdg",
    stops: [
      { station: "NDLS", time: "07:40" },
      { station: "CDG", time: "10:59" },
    ],
    offers: {
      CC: { NDLS: offer(840, wl(72)) },
      EC: { NDLS: offer(1295, wl(23)) },
    },
  },
  {
    number: "12057",
    name: "Jan Shatabdi",
    routeId: "ndls-cdg",
    stops: [
      { station: "NDLS", time: "14:35" },
      { station: "CDG", time: "18:47" },
    ],
    offers: {
      "2S": { NDLS: offer(160, wl(108)) },
      CC: { NDLS: offer(505, wl(40)) },
    },
  },

  // Route C — Delhi → Ambala (used in the "get to Ambala, then 46 km to Chandigarh" story)
  {
    number: "22477",
    name: "Ambala DEMO Express",
    routeId: "ndls-umb",
    stops: [
      { station: "NDLS", time: "15:00" },
      { station: "UMB", time: "17:12" },
    ],
    offers: {
      CC: { NDLS: offer(680, avl(8)) },
    },
  },

  // Short hops for split tickets (Naugachia → Katihar)
  {
    number: "13164",
    name: "Hate Bazare Exp",
    routeId: "nna-kir",
    stops: [
      { station: "NNA", time: "17:10" },
      { station: "KIR", time: "19:00" },
    ],
    offers: {
      SL: { NNA: offer(150, avl(195)) },
      "3A": { NNA: offer(520, avl(87)) },
    },
  },
  {
    number: "15654",
    name: "Amarnath Exp",
    routeId: "nna-kir",
    stops: [
      { station: "NNA", time: "07:48" },
      { station: "KIR", time: "10:10" },
    ],
    offers: {
      SL: { NNA: offer(150, avl(68)) },
      "3A": { NNA: offer(520, avl(60)) },
      "2A": { NNA: offer(725, avl(9)) },
    },
  },
  {
    number: "13246",
    name: "Capital Exp",
    routeId: "nna-kir",
    stops: [
      { station: "NNA", time: "04:56" },
      { station: "KIR", time: "06:50" },
    ],
    offers: {
      SL: { NNA: offer(150, avl(42)) },
      "3A": { NNA: offer(520, avl(6)) },
    },
  },

  // -------------------------------------------------------------------------
  // DEMO DATA — Phase 2 additions. Illustrative, modelled on real Dec 2026
  // checks; not live availability. Existing records above are unchanged.
  // -------------------------------------------------------------------------

  // Route B/C extension — Delhi → Chandigarh with an Ambala boarding point
  {
    number: "12013",
    name: "Delhi–Chandigarh DEMO Intercity",
    routeId: "ndls-cdg",
    stops: [
      { station: "NDLS", time: "15:40" },
      { station: "UMB", time: "18:05" },
      { station: "CDG", time: "19:25" },
    ],
    offers: {
      CC: { NDLS: offer(790, wl(44)), UMB: offer(340, wl(6)) },
      "2S": { NDLS: offer(175, wl(82)), UMB: offer(90, wl(9)) },
      EC: { NDLS: offer(1250, wl(21)), UMB: offer(620, wl(4)) },
    },
  },

  // Route C — Patna → Howrah
  {
    number: "12334",
    name: "Patna–Howrah Jan Shatabdi",
    routeId: "pnbe-hwh",
    stops: [
      { station: "PNBE", time: "06:10" },
      { station: "GAYA", time: "08:20" },
      { station: "DHN", time: "11:15" },
      { station: "ASN", time: "12:35" },
      { station: "HWH", time: "15:55" },
    ],
    offers: {
      CC: {
        PNBE: offer(690, wl(38)),
        GAYA: offer(610, wl(9)),
        DHN: offer(480, wl(4)),
        ASN: offer(310, avl(12)),
      },
      EC: {
        PNBE: offer(1280, wl(14)),
        GAYA: offer(1120, wl(3)),
        ASN: offer(690, avl(4)),
      },
      "2S": {
        PNBE: offer(245, wl(74)),
        GAYA: offer(205, wl(12)),
        DHN: offer(155, avl(22)),
        ASN: offer(95, avl(40)),
      },
    },
  },
  {
    number: "12354",
    name: "Patna–Howrah Express",
    routeId: "pnbe-hwh",
    stops: [
      { station: "PNBE", time: "21:05" },
      { station: "GAYA", time: "23:50" },
      { station: "DHN", time: "03:20", dayOffset: 1 },
      { station: "ASN", time: "05:10", dayOffset: 1 },
      { station: "HWH", time: "08:45", dayOffset: 1 },
    ],
    offers: {
      SL: {
        PNBE: offer(390, wl(52)),
        GAYA: offer(330, wl(11)),
        DHN: offer(240, wl(5)),
        ASN: offer(160, avl(18)),
      },
      "3A": {
        PNBE: offer(1040, regret()),
        GAYA: offer(880, wl(8)),
        DHN: offer(650, wl(3)),
        ASN: offer(430, avl(6)),
      },
      "2A": {
        PNBE: offer(1480, wl(19)),
        GAYA: offer(1260, wl(4)),
        DHN: offer(930, avl(3)),
      },
    },
  },
  {
    number: "13332",
    name: "Patna–Gaya Passenger",
    routeId: "pnbe-gaya",
    stops: [
      { station: "PNBE", time: "04:35" },
      { station: "GAYA", time: "07:15" },
    ],
    offers: {
      SL: { PNBE: offer(170, avl(64)) },
      "2S": { PNBE: offer(95, avl(110)) },
      CC: { PNBE: offer(330, avl(22)) },
    },
  },
  {
    number: "13334",
    name: "Patna–Gaya Fast Passenger",
    routeId: "pnbe-gaya",
    stops: [
      { station: "PNBE", time: "05:58" },
      { station: "GAYA", time: "07:40" },
    ],
    offers: {
      SL: { PNBE: offer(170, avl(40)) },
      "2S": { PNBE: offer(95, avl(84)) },
      CC: { PNBE: offer(330, avl(14)) },
    },
  },

  // Route D — Mumbai → Pune
  {
    number: "12123",
    name: "Deccan Queen",
    routeId: "csmt-pune",
    stops: [
      { station: "CSMT", time: "17:10" },
      { station: "KYN", time: "18:05" },
      { station: "PUNE", time: "20:25" },
    ],
    offers: {
      CC: { CSMT: offer(470, wl(34)), KYN: offer(385, wl(8)) },
      EC: { CSMT: offer(1105, wl(12)), KYN: offer(995, wl(3)) },
      "2S": { CSMT: offer(180, wl(88)), KYN: offer(135, wl(15)) },
    },
  },
  {
    number: "12127",
    name: "Mumbai–Pune Intercity Exp",
    routeId: "csmt-pune",
    stops: [
      { station: "CSMT", time: "06:40" },
      { station: "KYN", time: "07:35" },
      { station: "PUNE", time: "10:05" },
    ],
    offers: {
      CC: { CSMT: offer(410, wl(28)), KYN: offer(330, wl(5)) },
      EC: { CSMT: offer(980, wl(6)), KYN: offer(880, avl(2)) },
      SL: { CSMT: offer(290, wl(20)), KYN: offer(220, avl(9)) },
      "2S": { CSMT: offer(160, regret()), KYN: offer(120, avl(24)) },
    },
  },
  {
    number: "12126",
    name: "Mumbai–Kalyan Express",
    routeId: "csmt-kyn",
    stops: [
      { station: "CSMT", time: "16:10" },
      { station: "KYN", time: "17:10" },
    ],
    offers: {
      "2S": { CSMT: offer(85, avl(120)) },
      CC: { CSMT: offer(215, avl(35)) },
    },
  },

  // Route E — Bengaluru → Chennai
  {
    number: "12007",
    name: "Bengaluru–Chennai Shatabdi",
    routeId: "sbc-mas",
    stops: [
      { station: "SBC", time: "06:00" },
      { station: "JTJ", time: "07:55" },
      { station: "MAS", time: "10:20" },
    ],
    offers: {
      CC: { SBC: offer(815, wl(42)), JTJ: offer(540, wl(6)) },
      EC: { SBC: offer(1540, wl(15)), JTJ: offer(1180, wl(2)) },
    },
  },
  {
    number: "12609",
    name: "Bengaluru–Chennai Overnight Exp",
    routeId: "sbc-mas",
    stops: [
      { station: "SBC", time: "22:15" },
      { station: "JTJ", time: "00:55", dayOffset: 1 },
      { station: "MAS", time: "04:50", dayOffset: 1 },
    ],
    offers: {
      SL: { SBC: offer(340, wl(58)), JTJ: offer(250, wl(9)) },
      "3A": { SBC: offer(890, regret()), JTJ: offer(690, wl(4)) },
      "2A": { SBC: offer(1260, wl(17)), JTJ: offer(985, avl(5)) },
    },
  },
  {
    number: "16060",
    name: "Bengaluru–Jolarpettai Fast Passenger",
    routeId: "sbc-jtj",
    stops: [
      { station: "SBC", time: "04:55" },
      { station: "JTJ", time: "07:25" },
    ],
    offers: {
      "2S": { SBC: offer(110, avl(70)) },
      CC: { SBC: offer(280, avl(18)) },
    },
  },
  {
    number: "16062",
    name: "Bengaluru–Jolarpettai Passenger",
    routeId: "sbc-jtj",
    stops: [
      { station: "SBC", time: "21:00" },
      { station: "JTJ", time: "23:50" },
    ],
    offers: {
      SL: { SBC: offer(140, avl(40)) },
      "3A": { SBC: offer(390, avl(12)) },
    },
  },

  // Delhi → Ambala via Panipat and the short hops for Delhi split tickets
  {
    number: "22479",
    name: "Delhi–Ambala DEMO Express",
    routeId: "ndls-umb",
    stops: [
      { station: "NDLS", time: "09:15" },
      { station: "PNP", time: "10:40" },
      { station: "UMB", time: "12:50" },
    ],
    offers: {
      CC: { NDLS: offer(720, wl(36)), PNP: offer(310, wl(5)) },
      "2S": { NDLS: offer(170, wl(60)), PNP: offer(85, avl(22)) },
    },
  },
  {
    number: "22481",
    name: "Ambala–Chandigarh DEMO Passenger",
    routeId: "umb-cdg",
    stops: [
      { station: "UMB", time: "18:45" },
      { station: "CDG", time: "19:55" },
    ],
    offers: {
      "2S": { UMB: offer(95, avl(48)) },
      CC: { UMB: offer(260, avl(20)) },
    },
  },
  {
    number: "22483",
    name: "Delhi–Panipat DEMO Passenger",
    routeId: "ndls-pnp",
    stops: [
      { station: "NDLS", time: "07:10" },
      { station: "PNP", time: "08:45" },
    ],
    offers: {
      "2S": { NDLS: offer(85, avl(96)) },
      CC: { NDLS: offer(230, avl(28)) },
    },
  },
];

export const TRAIN_GROUPS: TrainGroup[] = [
  {
    routeId: "nna-dmv",
    label: "Naugachia → Dimapur",
    trains: TRAINS.filter((train) => train.routeId === "nna-dmv"),
  },
  {
    routeId: "ndls-cdg",
    label: "Delhi → Chandigarh",
    trains: TRAINS.filter((train) => train.routeId === "ndls-cdg"),
  },
  {
    routeId: "ndls-umb",
    label: "Delhi → Ambala",
    trains: TRAINS.filter((train) => train.routeId === "ndls-umb"),
  },
  {
    routeId: "pnbe-hwh",
    label: "Patna → Howrah",
    trains: TRAINS.filter((train) => train.routeId === "pnbe-hwh"),
  },
  {
    routeId: "csmt-pune",
    label: "Mumbai → Pune",
    trains: TRAINS.filter((train) => train.routeId === "csmt-pune"),
  },
  {
    routeId: "sbc-mas",
    label: "Bengaluru → Chennai",
    trains: TRAINS.filter((train) => train.routeId === "sbc-mas"),
  },
  {
    routeId: "nna-kir",
    label: "Short hops · Naugachia → Katihar",
    trains: TRAINS.filter((train) => train.routeId === "nna-kir"),
  },
  {
    routeId: "pnbe-gaya",
    label: "Short hops · Patna → Gaya",
    trains: TRAINS.filter((train) => train.routeId === "pnbe-gaya"),
  },
  {
    routeId: "csmt-kyn",
    label: "Short hops · Mumbai → Kalyan",
    trains: TRAINS.filter((train) => train.routeId === "csmt-kyn"),
  },
  {
    routeId: "sbc-jtj",
    label: "Short hops · Bengaluru → Jolarpettai",
    trains: TRAINS.filter((train) => train.routeId === "sbc-jtj"),
  },
  {
    routeId: "umb-cdg",
    label: "Short hops · Ambala → Chandigarh",
    trains: TRAINS.filter((train) => train.routeId === "umb-cdg"),
  },
  {
    routeId: "ndls-pnp",
    label: "Short hops · Delhi → Panipat",
    trains: TRAINS.filter((train) => train.routeId === "ndls-pnp"),
  },
];

/** Train groups for full-corridor pickers (excludes split-ticket-only hop services). */
export const FULL_TRAIN_GROUPS: TrainGroup[] = TRAIN_GROUPS.filter(
  (group) => group.trains.length > 0 && !getRouteLoose(group.routeId)?.isHop,
);

function getRouteLoose(routeId: RouteId): Route | undefined {
  return ALL_ROUTES.find((item) => item.id === routeId);
}

export function getTrain(number: string): Train | undefined {
  return TRAINS.find((train) => train.number === number);
}

export function getTrainOrThrow(number: string): Train {
  const train = getTrain(number);
  if (!train) throw new Error(`Unknown train: ${number}`);
  return train;
}

export function trainLabel(train: Train): string {
  return `${train.number} ${train.name}`;
}

export function getOffer(
  train: Train,
  classCode: ClassCode,
  station: StationCode,
): ClassOffer | undefined {
  return train.offers[classCode]?.[station];
}

export function classCodesForTrain(train: Train): ClassCode[] {
  return CLASS_CODES.filter((code) =>
    Object.values(train.offers[code] ?? {}).some((item) => item !== undefined),
  );
}

export function boardingStationsForClass(
  train: Train,
  classCode: ClassCode,
): StationCode[] {
  const offers = train.offers[classCode] ?? {};
  return train.stops
    .map((stop) => stop.station)
    .filter((station) => offers[station] !== undefined);
}

export function getStop(train: Train, station: StationCode): TrainStop | undefined {
  return train.stops.find((stop) => stop.station === station);
}

export function getAvailableClassesFromStation(
  train: Train,
  station: StationCode,
): { classCode: ClassCode; offer: ClassOffer }[] {
  return CLASS_CODES.flatMap((classCode) => {
    const item = train.offers[classCode]?.[station];
    return item ? [{ classCode, offer: item }] : [];
  });
}

// ---------------------------------------------------------------------------
// Predictor defaults and demo PNRs
// ---------------------------------------------------------------------------

export const DEFAULT_PREDICTOR_INPUT = {
  trainNumber: "15934",
  classCode: "3A" as ClassCode,
  statusType: "WL" as StatusType,
  wlNumber: 46,
  daysLeft: 4,
  quota: "GN" as QuotaCode,
  routeType: "long" as RouteType,
  season: "normal" as Season,
};

export const HERO_TRAIN_NUMBER = "15934";
export const HERO_CLASS: ClassCode = "3A";
export const HERO_WL = 46;
export const HERO_DAYS_LEFT = 4;
export const HERO_ALTERNATE_STATION: StationCode = "KIR";
export const HERO_ALTERNATE_WL = 7;

// DEMO DATA — fake PNRs for the secondary demo lookup. Never real passenger data.
export const DEMO_PNRS: DemoPnr[] = [
  {
    pnr: "8642013579",
    trainNumber: "15934",
    classCode: "3A",
    status: wl(46),
    from: "NNA",
    to: "DMV",
    daysLeft: 4,
    quota: "GN",
    routeType: "long",
    season: "normal",
  },
  {
    pnr: "8521479630",
    trainNumber: "15945",
    classCode: "SL",
    status: wl(2),
    from: "KIR",
    to: "DMV",
    daysLeft: 4,
    quota: "GN",
    routeType: "long",
    season: "normal",
  },
  {
    pnr: "7412589630",
    trainNumber: "20977",
    classCode: "CC",
    status: avl(1),
    from: "DEC",
    to: "CDG",
    daysLeft: 1,
    quota: "GN",
    routeType: "short",
    season: "normal",
  },
  {
    pnr: "9638527410",
    trainNumber: "12334",
    classCode: "CC",
    status: wl(38),
    from: "PNBE",
    to: "HWH",
    daysLeft: 3,
    quota: "GN",
    routeType: "long",
    season: "normal",
  },
  {
    pnr: "1472583690",
    trainNumber: "12609",
    classCode: "SL",
    status: rac(4),
    from: "SBC",
    to: "MAS",
    daysLeft: 2,
    quota: "GN",
    routeType: "long",
    season: "normal",
  },
];

export function getDemoPnr(pnr: string): DemoPnr | undefined {
  return DEMO_PNRS.find((item) => item.pnr === pnr.trim());
}
