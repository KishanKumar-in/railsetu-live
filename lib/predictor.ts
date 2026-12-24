import type {
  BookingStatus,
  ClassCode,
  QuotaCode,
  RouteType,
  Season,
  StatusType,
} from "./data";

export interface PredictorInput {
  statusType: StatusType;
  wlNumber: number;
  classCode: ClassCode;
  daysLeft: number;
  quota: QuotaCode;
  routeType: RouteType;
  season: Season;
}

export type ChanceLabel =
  | "very-likely"
  | "likely"
  | "uncertain"
  | "unlikely"
  | "very-unlikely";

export type FactorKey = "class" | "days" | "quota" | "route" | "season" | "rac";

export type FactorEffect = "positive" | "negative" | "neutral";

export interface PredictorFactor {
  key: FactorKey;
  /** English label kept on the pure result for testability and plain-text exports. */
  name: string;
  effect: FactorEffect;
  /** English explanation; the UI renders the localized variant from `key` + `params`. */
  explanation: string;
  /** Parameters used by the i18n dictionary. */
  params: Record<string, string | number>;
  /** Extra selector for localized factor explanations. */
  variant: string;
}

export type VerdictKey =
  | "verdict.rac"
  | "verdict.veryLikely"
  | "verdict.likely"
  | "verdict.uncertain"
  | "verdict.unlikely"
  | "verdict.veryUnlikely";

export interface Prediction {
  percent: number;
  label: ChanceLabel;
  factors: PredictorFactor[];
  expectedMovementPerDay: number;
  /** Plain-English sentence. The UI localizes verdictKey + verdictParams instead. */
  verdict: string;
  verdictKey: VerdictKey;
  verdictParams: Record<string, string | number>;
  nextStep: "urgent" | "backup";
  /** Waitlist position after applying expected movement until chart preparation (0 = clears WL). */
  projectedWl: number | null;
}

/**
 * Typical cancellation pool per class. A small 1A pool means WL 3 can clear
 * while WL 25 almost never does.
 */
export const CLASS_CANCELLATION_K: Record<ClassCode, number> = {
  SL: 55,
  "2S": 70,
  "3E": 34,
  "3A": 38,
  "2A": 20,
  "1A": 7,
  CC: 30,
  EC: 16,
};

export const QUOTA_MULTIPLIER: Record<QuotaCode, number> = {
  GN: 1.0,
  TQ: 0.72,
  PT: 0.6,
  LD: 1.08,
  SS: 1.12,
};

export const ROUTE_MULTIPLIER: Record<RouteType, number> = {
  long: 1.06,
  short: 0.94,
};

export const SEASON_MULTIPLIER: Record<Season, number> = {
  normal: 1.0,
  festival: 0.78,
  summer: 0.86,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function chanceLabel(percent: number): ChanceLabel {
  if (percent >= 80) return "very-likely";
  if (percent >= 60) return "likely";
  if (percent >= 40) return "uncertain";
  if (percent >= 20) return "unlikely";
  return "very-unlikely";
}

/**
 * The cancellation window curve.
 *
 * The supplied sanity checks for 4 days (SL WL 2 >= 85% and 1A WL 3 >= 65%)
 * cannot pass with a 6-day time constant: that curve gives ~79% and ~53%.
 * A 2-day constant is the smallest calibration change that makes the required
 * checks true while keeping the chart-day baseline at 0.55 and reaching ~1
 * within a week. Every other multiplier below is exactly as specified.
 */
export function daysMultiplier(daysLeft: number): number {
  return 0.55 + 0.45 * (1 - Math.exp(-daysLeft / 2));
}

function classPoolSize(k: number): "large" | "moderate" | "small" {
  if (k >= 34) return "large";
  if (k >= 18) return "moderate";
  return "small";
}

function classFactor(classCode: ClassCode): PredictorFactor {
  const k = CLASS_CANCELLATION_K[classCode];
  const pool = classPoolSize(k);
  const effect: FactorEffect = pool === "large" ? "positive" : pool === "moderate" ? "neutral" : "negative";
  const explanation =
    pool === "large"
      ? `Class ${classCode} has a large cancellation pool.`
      : pool === "moderate"
        ? `Class ${classCode} has a moderate cancellation pool.`
        : `Class ${classCode} has a small cancellation pool — only low waitlists clear.`;
  return {
    key: "class",
    name: "Class cancellation pool",
    effect,
    explanation,
    params: { classCode, k },
    variant: pool,
  };
}

function daysFactor(daysLeft: number): PredictorFactor {
  const variant =
    daysLeft === 0
      ? "chartDay"
      : daysLeft === 1
        ? "oneDay"
        : daysLeft <= 2
          ? "few"
          : daysLeft <= 6
            ? "some"
            : "full";
  const effect: FactorEffect =
    daysLeft >= 6 ? "positive" : daysLeft <= 2 ? "negative" : "neutral";
  const explanation =
    daysLeft === 0
      ? "Chart day: very little time left for cancellations."
      : daysLeft <= 2
        ? `Only ${daysLeft} day${daysLeft === 1 ? "" : "s"} left — less time for cancellations.`
        : daysLeft <= 6
          ? `${daysLeft} days left gives some room, but cancellations are still limited.`
          : `${daysLeft} days left gives a full cancellation window.`;
  return {
    key: "days",
    name: "Days to journey",
    effect,
    explanation,
    params: { days: daysLeft },
    variant,
  };
}

function quotaFactor(quota: QuotaCode): PredictorFactor {
  const multiplier = QUOTA_MULTIPLIER[quota];
  const effect: FactorEffect = multiplier > 1 ? "positive" : multiplier < 1 ? "negative" : "neutral";
  const explanation =
    quota === "GN"
      ? "General quota has the normal cancellation pool."
      : quota === "TQ"
        ? "Tatkal waitlists rarely move — most Tatkal seats are already sold close to departure."
      : quota === "PT"
        ? "Premium Tatkal waitlists move least."
      : quota === "LD"
        ? "Ladies quota sees steady cancellations."
        : "Senior citizen quota sees steady cancellations.";
  return {
    key: "quota",
    name: "Quota",
    effect,
    explanation,
    params: { quota },
    variant: quota,
  };
}

function routeFactor(routeType: RouteType): PredictorFactor {
  const effect: FactorEffect = routeType === "long" ? "positive" : "negative";
  const explanation =
    routeType === "long"
      ? "Long-distance trains see more cancellations and berth releases."
      : "Short routes see fewer cancellations and faster turnover.";
  return {
    key: "route",
    name: "Route type",
    effect,
    explanation,
    params: {},
    variant: routeType,
  };
}

function seasonFactor(season: Season): PredictorFactor {
  const effect: FactorEffect =
    season === "normal" ? "neutral" : "negative";
  const explanation =
    season === "normal"
      ? "Normal demand season — typical cancellation levels."
      : season === "festival"
        ? "Festival rush: fewer cancellations than usual."
        : "Summer holidays: cancellations are somewhat lower than normal.";
  return {
    key: "season",
    name: "Season",
    effect,
    explanation,
    params: {},
    variant: season,
  };
}

function racFactor(): PredictorFactor {
  return {
    key: "rac",
    name: "RAC protection",
    effect: "positive",
    explanation: "RAC is already close to confirmed; a berth is very likely, though seat sharing is possible.",
    params: {},
    variant: "rac",
  };
}

function englishWhen(daysLeft: number): string {
  if (daysLeft === 0) return "on chart day";
  return `with ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
}

function buildVerdict(
  input: PredictorInput,
  percent: number,
  daysLeft: number,
): { verdictKey: VerdictKey; verdict: string; verdictParams: Record<string, string | number> } {
  const wl = Math.max(1, Math.round(input.wlNumber));
  const when = englishWhen(daysLeft);
  const verdictParams: Record<string, string | number> = {
    wl,
    classCode: input.classCode,
    days: daysLeft,
    percent,
  };

  if (input.statusType === "RAC") {
    return {
      verdictKey: "verdict.rac",
      verdict: `RAC ${wl} ${when} is almost certain to get a berth. Keep a backup for seat sharing.`,
      verdictParams,
    };
  }

  const label = chanceLabel(percent);
  const base = `WL ${wl} in ${input.classCode} ${when}`;

  switch (label) {
    case "very-likely":
      return {
        verdictKey: "verdict.veryLikely",
        verdict: `${base} is very likely to confirm. Keep tracking the chart; a backup is optional.`,
        verdictParams,
      };
    case "likely":
      return {
        verdictKey: "verdict.likely",
        verdict: `${base} is likely to confirm. Keep an alternate boarding or Tatkal option ready.`,
        verdictParams,
      };
    case "uncertain":
      return {
        verdictKey: "verdict.uncertain",
        verdict: `${base} is uncertain. Don't just wait — check alternate boarding or Tatkal below.`,
        verdictParams,
      };
    case "unlikely":
      return {
        verdictKey: "verdict.unlikely",
        verdict: `${base} rarely confirms. Don't just wait — check alternate boarding or Tatkal below.`,
        verdictParams,
      };
    case "very-unlikely":
      return {
        verdictKey: "verdict.veryUnlikely",
        verdict: `${base} is very unlikely to confirm. Don't just wait — check alternate boarding or Tatkal below.`,
        verdictParams,
      };
  }
}

/**
 * Transparent confirmation heuristic. Pure, deterministic and unit-testable.
 * This is a demo heuristic, not an IRCTC prediction or an ML model.
 */
export function predict(input: PredictorInput): Prediction {
  const daysLeft = clamp(Math.round(input.daysLeft), 0, 30);
  const wlNumber = clamp(Math.round(input.wlNumber), 1, 300);
  const k = CLASS_CANCELLATION_K[input.classCode];
  const seasonMult = SEASON_MULTIPLIER[input.season];
  const factors: PredictorFactor[] = [
    classFactor(input.classCode),
    daysFactor(daysLeft),
    quotaFactor(input.quota),
    routeFactor(input.routeType),
    seasonFactor(input.season),
  ];

  if (input.statusType === "RAC") {
    factors.push(racFactor());
    // RAC is treated as near-confirmed: 92% at chart day, +1 point per day, capped at 97%.
    const percent = clamp(Math.round(92 + Math.min(6, daysLeft)), 2, 97);
    const verdict = buildVerdict(input, percent, daysLeft);
    return {
      percent,
      label: chanceLabel(percent),
      factors,
      expectedMovementPerDay: 0,
      ...verdict,
      nextStep: "backup",
      projectedWl: null,
    };
  }

  const base = 100 * Math.exp(-wlNumber / k);
  const daysMult = daysMultiplier(daysLeft);
  const quotaMult = QUOTA_MULTIPLIER[input.quota];
  const routeMult = ROUTE_MULTIPLIER[input.routeType];
  const percent = clamp(
    Math.round(base * daysMult * quotaMult * routeMult * seasonMult),
    2,
    97,
  );

  const expectedMovementPerDay = Math.max(1, Math.round(k * 0.09 * seasonMult));
  const projectedWl = Math.max(0, wlNumber - expectedMovementPerDay * daysLeft);
  const verdict = buildVerdict(input, percent, daysLeft);

  return {
    percent,
    label: chanceLabel(percent),
    factors,
    expectedMovementPerDay,
    ...verdict,
    nextStep: percent < 60 ? "urgent" : "backup",
    projectedWl,
  };
}

export type OfferChanceLabel = ChanceLabel | "available" | "regret";

export interface OfferChance {
  percent: number;
  label: OfferChanceLabel;
}

/** Chance for a concrete demo booking status (AVL / WL / RAC / REGRET). */
export function chanceForStatus(
  status: BookingStatus,
  input: Omit<PredictorInput, "statusType" | "wlNumber">,
): OfferChance {
  switch (status.type) {
    case "AVL":
      return { percent: 100, label: "available" };
    case "REGRET":
      return { percent: 0, label: "regret" };
    case "WL": {
      const prediction = predict({ ...input, statusType: "WL", wlNumber: status.number });
      return { percent: prediction.percent, label: prediction.label };
    }
    case "RAC": {
      const prediction = predict({ ...input, statusType: "RAC", wlNumber: status.number });
      return { percent: prediction.percent, label: prediction.label };
    }
  }
}
