import type { ClassCode } from "./data";
import { translate, type I18nKey } from "./i18n";
import { addIsoDays, getIstParts, istToUtcDate } from "./tatkal";
import { predict, type Prediction, type PredictorInput } from "./predictor";

/**
 * DEMO MODEL — illustrative expected-movement model shared by the chart
 * simulator and the waitlist movement timeline. It is derived only from the
 * existing predictor() output; it is not IRCTC chart data or a second
 * probability system.
 *
 * The simulator compresses the remaining wait for the chart into four steps:
 * T-24h, T-12h, T-4h (first chart preparation) and departure. Cancellations
 * cluster near chart time, so cumulative movement by each step is:
 *   45% by T-24h, 65% by T-12h, 100% by T-4h (chart), 100% at departure.
 * That means 35% of the chart-window movement happens between T-12h and the
 * chart, matching the illustrative "final-hours surge".
 *
 * Total movement by chart time is the predictor's expectedMovementPerDay ×
 * daysLeft, so the chart endpoint equals the predictor's projectedWl.
 */

export const SIM_STEP_KEYS = ["t24", "t12", "chart", "departure"] as const;
export type SimStepKey = (typeof SIM_STEP_KEYS)[number];

export const SIM_STEP_OFFSET_HOURS = [-24, -12, -4, 0] as const;
export const SIM_PHASE_FACTORS = [0.45, 0.65, 1, 1] as const;

/** A cleared WL pool becomes "Confirmed" at chart time only when the predictor says Likely or better. */
export const CHART_CONFIRM_THRESHOLD = 60;

/** Uncertainty band uses ±40% of the expected movement (fast = 1.4×, slow = 0.6×). */
export const FAST_CANCELLATION_FACTOR = 1.4;
export const SLOW_CANCELLATION_FACTOR = 0.6;

/**
 * DEMO ESTIMATE — unused quota berths (LD/SS/HO/etc.) that typically release
 * to the general waitlist at chart preparation, by class. Illustrative only.
 */
export const QUOTA_RELEASE_BERTHS: Record<ClassCode, number> = {
  SL: 24,
  "2S": 18,
  "3E": 6,
  "3A": 6,
  "2A": 3,
  "1A": 1,
  CC: 8,
  EC: 2,
};

export type SimStatus = "WL" | "RAC" | "CONFIRMED";

export interface ChartSimStep {
  index: number;
  key: SimStepKey;
  offsetHours: number;
  phaseFactor: number;
  movementSharePercent: number;
  /** Numeric expected WL position (0 when cleared or for RAC); never negative. */
  expectedWl: number;
  /** Display WL number while still waitlisted; null once out of the WL pool. */
  displayWl: number | null;
  status: SimStatus;
  /** Predictor percentage scaled by the cumulative phase factor; equals predictor.percent at chart/departure. */
  gaugePercent: number;
  quotaReleaseBerths: number | null;
  atUtc: string | null;
}

export type BandKey = "confirmed" | "rac" | "waitlist";
export type BandConfidence = "likely" | "possible" | "unlikely";

export interface OutcomeBand {
  key: BandKey;
  share: number;
  confidence: BandConfidence;
}

export interface ChartSimulation {
  prediction: Prediction;
  steps: ChartSimStep[];
  bands: OutcomeBand[];
  /** Expected WL at chart preparation (0 if cleared or RAC input). */
  chartExpectedWl: number;
  /** Total expected movement applied by chart preparation. */
  chartMovement: number;
  quotaReleaseBerths: number;
}

export interface SimCheckpoint {
  key: SimStepKey;
  offsetHours: number;
  atUtc: Date;
}

/** Step times for a given departure instant. */
export function buildSimCheckpoints(departure: Date): SimCheckpoint[] {
  return SIM_STEP_KEYS.map((key, index) => ({
    key,
    offsetHours: SIM_STEP_OFFSET_HOURS[index] ?? 0,
    atUtc: new Date(departure.getTime() + (SIM_STEP_OFFSET_HOURS[index] ?? 0) * 60 * 60 * 1000),
  }));
}

/** Build a journey departure instant from days left and an "HH:MM" IST departure time. */
export function journeyDepartureDate(
  daysLeft: number,
  departureTime: string,
  now: Date,
): Date {
  const journeyDateIso = addIsoDays(getIstParts(now).dateIso, Math.max(0, Math.round(daysLeft)));
  const [hour, minute] = departureTime.split(":").map(Number);
  return istToUtcDate(journeyDateIso, hour ?? 0, minute ?? 0);
}

export function bandConfidence(share: number): BandConfidence {
  if (share >= 50) return "likely";
  if (share >= 20) return "possible";
  return "unlikely";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Deterministic expected-movement simulation across the four chart-window
 * steps, plus three outcome bands anchored to the predictor percentage.
 */
export function simulateChart(
  input: PredictorInput,
  departure: Date | null = null,
): ChartSimulation {
  const prediction = predict(input);
  const daysLeft = clamp(Math.round(input.daysLeft), 0, 30);
  const wlNumber = clamp(Math.round(input.wlNumber), 1, 300);
  const movementPerDay = prediction.expectedMovementPerDay;
  const chartMovement = input.statusType === "RAC" ? 0 : movementPerDay * daysLeft;
  const checkpoints = departure ? buildSimCheckpoints(departure) : null;

  const steps: ChartSimStep[] = SIM_STEP_KEYS.map((key, index) => {
    const phaseFactor = SIM_PHASE_FACTORS[index] ?? 1;
    const offsetHours = SIM_STEP_OFFSET_HOURS[index] ?? 0;
    const isChartOrLater = key === "chart" || key === "departure";
    const movement = chartMovement * phaseFactor;
    const expectedWl =
      input.statusType === "RAC" ? 0 : Math.max(0, wlNumber - movement);

    let status: SimStatus;
    if (input.statusType === "RAC") {
      status = isChartOrLater && prediction.percent >= CHART_CONFIRM_THRESHOLD
        ? "CONFIRMED"
        : "RAC";
    } else if (expectedWl > 0) {
      status = "WL";
    } else if (isChartOrLater && prediction.percent >= CHART_CONFIRM_THRESHOLD) {
      status = "CONFIRMED";
    } else {
      status = "RAC";
    }

    const gaugeFactor = key === "departure" ? 1 : phaseFactor;
    return {
      index,
      key,
      offsetHours,
      phaseFactor,
      movementSharePercent: Math.round(phaseFactor * 100),
      expectedWl,
      displayWl: status === "WL" ? Math.max(1, Math.ceil(expectedWl)) : null,
      status,
      gaugePercent: clamp(Math.round(prediction.percent * gaugeFactor), 0, 100),
      quotaReleaseBerths: key === "chart" ? QUOTA_RELEASE_BERTHS[input.classCode] : null,
      atUtc: checkpoints ? checkpoints[index]?.atUtc.toISOString() ?? null : null,
    };
  });

  const chartStep = steps[2];
  const chartExpectedWl = chartStep?.expectedWl ?? 0;

  const confirmedShare = clamp(Math.round(prediction.percent), 0, 100);
  const remaining = 100 - confirmedShare;
  let racShare = 0;
  let wlShare = 0;
  if (input.statusType === "RAC") {
    racShare = remaining;
    wlShare = 0;
  } else if (chartExpectedWl <= 0) {
    racShare = Math.round(remaining * 0.75);
    wlShare = remaining - racShare;
  } else {
    wlShare = Math.round(remaining * 0.75);
    racShare = remaining - wlShare;
  }

  const bands: OutcomeBand[] = [
    { key: "confirmed", share: confirmedShare, confidence: bandConfidence(confirmedShare) },
    { key: "rac", share: racShare, confidence: bandConfidence(racShare) },
    { key: "waitlist", share: wlShare, confidence: bandConfidence(wlShare) },
  ];

  return {
    prediction,
    steps,
    bands,
    chartExpectedWl,
    chartMovement,
    quotaReleaseBerths: QUOTA_RELEASE_BERTHS[input.classCode],
  };
}

// ---------------------------------------------------------------------------
// Movement timeline series (shared by MovementChart)
// ---------------------------------------------------------------------------

export type MovementPointLabel = "today" | "day" | "chartDay" | "t24" | "t12" | "chart" | "departure";

export interface MovementPoint {
  index: number;
  /** X coordinate in days or hours depending on xUnit. */
  x: number;
  label: MovementPointLabel;
  labelParam?: number;
  expectedWl: number;
  fastWl: number;
  slowWl: number;
}

export type MovementSeriesKind = "wl-daily" | "wl-hourly" | "rac";

export interface MovementSeries {
  kind: MovementSeriesKind;
  statusType: "WL" | "RAC";
  xUnit: "days" | "hours";
  points: MovementPoint[];
  wlNumber: number;
  daysLeft: number;
  percent: number;
  yMax: number;
  projectedWl: number;
  quotaReleaseBerths: number;
  summaryKey: I18nKey;
  summaryParams: Record<string, string | number>;
}

/**
 * Timeline data from today (day 0) to chart preparation. For 2+ days left it
 * uses daily points; for 0–1 days left it collapses to the four hourly
 * checkpoints (T-24h, T-12h, T-4h chart, departure) instead of one point.
 */
export function buildMovementSeries(input: PredictorInput): MovementSeries {
  const prediction = predict(input);
  const daysLeft = clamp(Math.round(input.daysLeft), 0, 30);
  const wlNumber = clamp(Math.round(input.wlNumber), 1, 300);
  const perDay = input.statusType === "RAC" ? 0 : prediction.expectedMovementPerDay;
  const quotaReleaseBerths = QUOTA_RELEASE_BERTHS[input.classCode];

  if (daysLeft >= 2) {
    const points: MovementPoint[] = [];
    for (let day = 0; day <= daysLeft; day += 1) {
      const movement = perDay * day;
      const expectedWl = input.statusType === "RAC" ? 0 : Math.max(0, wlNumber - movement);
      const fastWl = input.statusType === "RAC" ? 0 : Math.max(0, wlNumber - movement * FAST_CANCELLATION_FACTOR);
      const slowWl = input.statusType === "RAC" ? 0 : Math.max(0, wlNumber - movement * SLOW_CANCELLATION_FACTOR);
      const isLast = day === daysLeft;
      points.push({
        index: day,
        x: day,
        label: day === 0 ? "today" : isLast ? "chartDay" : "day",
        ...(day === 0 || isLast ? {} : { labelParam: day }),
        expectedWl,
        fastWl,
        slowWl,
      });
    }
    const projectedWl = input.statusType === "RAC"
      ? 0
      : Math.max(0, wlNumber - perDay * daysLeft);
    const summary = buildSeriesSummary(input.statusType, wlNumber, projectedWl, prediction.percent);
    return {
      kind: input.statusType === "RAC" ? "rac" : "wl-daily",
      statusType: input.statusType,
      xUnit: "days",
      points,
      wlNumber,
      daysLeft,
      percent: prediction.percent,
      yMax: input.statusType === "RAC" ? 1 : Math.max(1, wlNumber),
      projectedWl,
      quotaReleaseBerths,
      ...summary,
    };
  }

  const totalMovement = perDay * daysLeft;
  const hourlyKeys = ["t24", "t12", "chart", "departure"] as const;
  const points: MovementPoint[] = hourlyKeys.map((label, index) => {
    const factor = SIM_PHASE_FACTORS[index] ?? 1;
    const baseMovement = totalMovement * factor;
    const expectedWl = input.statusType === "RAC" ? 0 : Math.max(0, wlNumber - baseMovement);
    const fastWl = input.statusType === "RAC" ? 0 : Math.max(0, wlNumber - baseMovement * FAST_CANCELLATION_FACTOR);
    const slowWl = input.statusType === "RAC" ? 0 : Math.max(0, wlNumber - baseMovement * SLOW_CANCELLATION_FACTOR);
    return {
      index,
      x: SIM_STEP_OFFSET_HOURS[index] ?? 0,
      label,
      expectedWl,
      fastWl,
      slowWl,
    };
  });
  const projectedWl = input.statusType === "RAC"
    ? 0
    : Math.max(0, wlNumber - totalMovement);
  const summary = buildSeriesSummary(input.statusType, wlNumber, projectedWl, prediction.percent);
  return {
    kind: input.statusType === "RAC" ? "rac" : "wl-hourly",
    statusType: input.statusType,
    xUnit: "hours",
    points,
    wlNumber,
    daysLeft,
    percent: prediction.percent,
    yMax: input.statusType === "RAC" ? 1 : Math.max(1, wlNumber),
    projectedWl,
    quotaReleaseBerths,
    ...summary,
  };
}

function buildSeriesSummary(
  statusType: "WL" | "RAC",
  wlNumber: number,
  projectedWl: number,
  percent: number,
): Pick<MovementSeries, "summaryKey" | "summaryParams"> {
  if (statusType === "RAC") {
    return {
      summaryKey: "chart.summary.rac",
      summaryParams: { wl: wlNumber, percent },
    };
  }
  if (projectedWl <= 0) {
    return {
      summaryKey: "chart.summary.clears",
      summaryParams: { wl: wlNumber, percent },
    };
  }
  return {
    summaryKey: "chart.summary.wl",
    summaryParams: { wl: wlNumber, projected: projectedWl, percent },
  };
}

/** Localized text summary used visibly and as the screen-reader description. */
export function movementSummaryText(
  language: "en" | "hi",
  series: MovementSeries,
): string {
  const label = translate(
    language,
    `label.${chanceLabelKey(series.percent)}` as I18nKey,
  );
  return translate(language, series.summaryKey, {
    ...series.summaryParams,
    label,
  });
}

function chanceLabelKey(percent: number): string {
  if (percent >= 80) return "very-likely";
  if (percent >= 60) return "likely";
  if (percent >= 40) return "uncertain";
  if (percent >= 20) return "unlikely";
  return "very-unlikely";
}
