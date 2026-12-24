import {
  CLASS_CODES,
  STATIONS,
  classCodesForTrain,
  getOffer,
  getRoute,
  getTrain,
  routeLabel,
  trainLabel,
  type ClassCode,
  type QuotaCode,
  type RouteType,
  type Season,
  type StatusType,
} from "./data";
import { predict, type ChanceLabel, type PredictorInput } from "./predictor";
import { getBestAlternateOption } from "./alternate";
import {
  chanceLabelText,
  statusLabelText,
  verdictText,
  verdictWhenText,
  type TranslateFn,
} from "./display";

export const SCENARIOS_STORAGE_KEY = "railsetu.scenarios.v1";
export const MAX_SCENARIOS = 20;

export interface ScenarioForm {
  trainNumber: string;
  classCode: ClassCode;
  statusType: StatusType;
  wlNumber: number;
  daysLeft: number;
  quota: QuotaCode;
  routeType: RouteType;
  season: Season;
}

export type ScenarioSource = "predictor" | "compare" | "split" | "seed";

export interface ScenarioDraft extends ScenarioForm {
  name: string;
  source?: ScenarioSource;
  /** Explicit fare for split-leg scenarios; otherwise the route-origin offer fare is used. */
  fare?: number | null;
}

export interface ScenarioSnapshot extends ScenarioForm {
  id: string;
  name: string;
  createdAt: string;
  predictedPercent: number;
  predictedLabel: ChanceLabel;
  fare: number | null;
  source: ScenarioSource;
}

export interface AddScenarioResult {
  list: ScenarioSnapshot[];
  evicted: ScenarioSnapshot | null;
}

const QUOTAS: readonly QuotaCode[] = ["GN", "TQ", "PT", "LD", "SS"];
const SEASONS: readonly Season[] = ["normal", "festival", "summer"];
const ROUTE_TYPES: readonly RouteType[] = ["long", "short"];
const STATUS_TYPES: readonly StatusType[] = ["WL", "RAC"];
const SOURCES: readonly ScenarioSource[] = ["predictor", "compare", "split", "seed"];

export function formToPredictorInput(form: ScenarioForm): PredictorInput {
  return {
    statusType: form.statusType,
    wlNumber: form.wlNumber,
    classCode: form.classCode,
    daysLeft: form.daysLeft,
    quota: form.quota,
    routeType: form.routeType,
    season: form.season,
  };
}

export function suggestScenarioName(
  form: ScenarioForm,
  daysLabel: string,
  anyTrainLabel: string,
): string {
  const train = form.trainNumber || anyTrainLabel;
  return `${train} ${form.classCode} ${form.statusType}${form.wlNumber} — ${daysLabel}`;
}

/** Fare at the route origin for the chosen train and class, if known in the demo data. */
export function getScenarioFare(form: ScenarioForm): number | null {
  if (!form.trainNumber) return null;
  const train = getTrain(form.trainNumber);
  if (!train) return null;
  const route = getRoute(train.routeId);
  return getOffer(train, form.classCode, route.from)?.fare ?? null;
}

export function createScenario(
  draft: ScenarioDraft,
  options: { id: string; nowIso: string },
): ScenarioSnapshot {
  const prediction = predict(formToPredictorInput(draft));
  const name = draft.name.trim().slice(0, 60) || "Scenario";
  return {
    id: options.id,
    name,
    createdAt: options.nowIso,
    trainNumber: draft.trainNumber,
    classCode: draft.classCode,
    statusType: draft.statusType,
    wlNumber: draft.wlNumber,
    daysLeft: draft.daysLeft,
    quota: draft.quota,
    routeType: draft.routeType,
    season: draft.season,
    predictedPercent: prediction.percent,
    predictedLabel: prediction.label,
    fare: draft.fare !== undefined ? draft.fare : getScenarioFare(draft),
    source: draft.source ?? "predictor",
  };
}

/** Add to the front, keep newest 20 by createdAt, and report the evicted oldest entry. */
export function addScenario(
  list: readonly ScenarioSnapshot[],
  scenario: ScenarioSnapshot,
): AddScenarioResult {
  const combined = [scenario, ...list.filter((item) => item.id !== scenario.id)].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const kept = combined.slice(0, MAX_SCENARIOS);
  const evicted = combined.length > MAX_SCENARIOS ? (combined[MAX_SCENARIOS] ?? null) : null;
  return { list: kept, evicted };
}

export function deleteScenario(
  list: readonly ScenarioSnapshot[],
  id: string,
): { list: ScenarioSnapshot[]; removed: ScenarioSnapshot | null } {
  const removed = list.find((item) => item.id === id) ?? null;
  return { list: list.filter((item) => item.id !== id), removed };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseScenario(value: unknown): ScenarioSnapshot | null {
  if (!isRecord(value)) return null;
  const {
    id,
    name,
    createdAt,
    trainNumber,
    classCode,
    statusType,
    wlNumber,
    daysLeft,
    quota,
    routeType,
    season,
    predictedPercent,
    predictedLabel,
    fare,
    source,
  } = value;

  if (!isString(id) || id.length === 0) return null;
  if (!isString(name) || name.trim().length === 0) return null;
  if (!isString(createdAt) || Number.isNaN(Date.parse(createdAt))) return null;
  if (!isString(trainNumber)) return null;
  if (trainNumber !== "" && !getTrain(trainNumber)) return null;
  if (!isString(classCode) || !CLASS_CODES.includes(classCode as ClassCode)) return null;
  if (!isString(statusType) || !STATUS_TYPES.includes(statusType as StatusType)) return null;
  if (!isFiniteNumber(wlNumber) || !Number.isInteger(wlNumber) || wlNumber < 1 || wlNumber > 300) return null;
  if (!isFiniteNumber(daysLeft) || !Number.isInteger(daysLeft) || daysLeft < 0 || daysLeft > 30) return null;
  if (!isString(quota) || !QUOTAS.includes(quota as QuotaCode)) return null;
  if (!isString(routeType) || !ROUTE_TYPES.includes(routeType as RouteType)) return null;
  if (!isString(season) || !SEASONS.includes(season as Season)) return null;
  if (!isFiniteNumber(predictedPercent) || predictedPercent < 0 || predictedPercent > 100) return null;
  const labels: readonly ChanceLabel[] = [
    "very-likely",
    "likely",
    "uncertain",
    "unlikely",
    "very-unlikely",
  ];
  if (!isString(predictedLabel) || !labels.includes(predictedLabel as ChanceLabel)) return null;
  if (fare !== null && (!isFiniteNumber(fare) || fare < 0)) return null;
  if (source !== undefined && (!isString(source) || !SOURCES.includes(source as ScenarioSource))) return null;

  return {
    id,
    name: name.slice(0, 60),
    createdAt,
    trainNumber,
    classCode: classCode as ClassCode,
    statusType: statusType as StatusType,
    wlNumber,
    daysLeft,
    quota: quota as QuotaCode,
    routeType: routeType as RouteType,
    season: season as Season,
    predictedPercent,
    predictedLabel: predictedLabel as ChanceLabel,
    fare: fare as number | null,
    source: (source as ScenarioSource | undefined) ?? "predictor",
  };
}

/** Parse localStorage JSON, dropping malformed entries and keeping newest 20. */
export function parseStoredScenarios(raw: string): ScenarioSnapshot[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map(parseScenario)
    .filter((item): item is ScenarioSnapshot => item !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_SCENARIOS);
}

export function scenarioToForm(scenario: ScenarioSnapshot): ScenarioForm {
  return {
    trainNumber: scenario.trainNumber,
    classCode: scenario.classCode,
    statusType: scenario.statusType,
    wlNumber: scenario.wlNumber,
    daysLeft: scenario.daysLeft,
    quota: scenario.quota,
    routeType: scenario.routeType,
    season: scenario.season,
  };
}

// ---------------------------------------------------------------------------
// URL sharing (pure)
// ---------------------------------------------------------------------------

export function encodeScenarioSearch(form: ScenarioForm): string {
  const params = new URLSearchParams();
  params.set("train", form.trainNumber);
  params.set("class", form.classCode);
  params.set("status", form.statusType);
  params.set("wl", String(form.wlNumber));
  params.set("days", String(form.daysLeft));
  params.set("quota", form.quota);
  params.set("routeType", form.routeType);
  params.set("season", form.season);
  return params.toString();
}

export function buildShareUrl(origin: string, pathname: string, form: ScenarioForm): string {
  const base = `${origin}${pathname === "" ? "/" : pathname}`;
  return `${base}?${encodeScenarioSearch(form)}`;
}

/**
 * Parse URL params. Unknown or malformed values are ignored one field at a
 * time; `applied` is false when the URL carried no usable scenario fields.
 */
export function decodeScenarioSearch(
  search: string,
  base: ScenarioForm,
): { form: ScenarioForm; applied: boolean } {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const next: ScenarioForm = { ...base };
  let applied = false;

  const rawTrain = params.get("train");
  if (rawTrain !== null) {
    if (rawTrain === "") {
      next.trainNumber = "";
      applied = true;
    } else {
      const train = getTrain(rawTrain);
      if (train) {
        next.trainNumber = train.number;
        next.routeType = getRoute(train.routeId).type;
        applied = true;
      }
    }
  }

  const rawClass = params.get("class");
  if (rawClass !== null && CLASS_CODES.includes(rawClass as ClassCode)) {
    next.classCode = rawClass as ClassCode;
    applied = true;
  }

  // Keep class and train consistent when a train is selected.
  if (next.trainNumber) {
    const train = getTrain(next.trainNumber);
    if (train) {
      const offered = classCodesForTrain(train);
      if (!offered.includes(next.classCode) && offered[0]) {
        next.classCode = offered.includes("3A") ? "3A" : offered[0];
      }
    }
  }

  const rawStatus = params.get("status");
  if (rawStatus !== null && STATUS_TYPES.includes(rawStatus.toUpperCase() as StatusType)) {
    next.statusType = rawStatus.toUpperCase() as StatusType;
    applied = true;
  }

  const rawWl = params.get("wl");
  if (rawWl !== null && /^\d+$/.test(rawWl)) {
    const wl = Number(rawWl);
    if (Number.isInteger(wl) && wl >= 1 && wl <= 300) {
      next.wlNumber = wl;
      applied = true;
    }
  }

  const rawDays = params.get("days");
  if (rawDays !== null && /^\d+$/.test(rawDays)) {
    const days = Number(rawDays);
    if (Number.isInteger(days) && days >= 0 && days <= 30) {
      next.daysLeft = days;
      applied = true;
    }
  }

  const rawQuota = params.get("quota");
  if (rawQuota !== null && QUOTAS.includes(rawQuota as QuotaCode)) {
    next.quota = rawQuota as QuotaCode;
    applied = true;
  }

  const rawRouteType = params.get("routeType");
  if (rawRouteType !== null && ROUTE_TYPES.includes(rawRouteType as RouteType)) {
    next.routeType = rawRouteType as RouteType;
    applied = true;
  }

  const rawSeason = params.get("season");
  if (rawSeason !== null && SEASONS.includes(rawSeason as Season)) {
    next.season = rawSeason as Season;
    applied = true;
  }

  return { form: next, applied };
}

// ---------------------------------------------------------------------------
// Compare two saved scenarios
// ---------------------------------------------------------------------------

export interface ScenarioComparison {
  percentDelta: number;
  fareDelta: number | null;
  better: "a" | "b" | "tie";
}

export function compareScenarioSnapshots(
  a: ScenarioSnapshot,
  b: ScenarioSnapshot,
): ScenarioComparison {
  const percentDelta = b.predictedPercent - a.predictedPercent;
  const fareDelta = a.fare !== null && b.fare !== null ? b.fare - a.fare : null;
  const better: ScenarioComparison["better"] =
    percentDelta > 0 ? "b" : percentDelta < 0 ? "a" : "tie";
  return { percentDelta, fareDelta, better };
}

// ---------------------------------------------------------------------------
// Copy summary text (shared by Predictor and ScenarioBar)
// ---------------------------------------------------------------------------

export function buildScenarioCopyText(t: TranslateFn, form: ScenarioForm): string {
  const prediction = predict(formToPredictorInput(form));
  const train = form.trainNumber ? getTrain(form.trainNumber) : undefined;
  const route = train ? getRoute(train.routeId) : undefined;

  const status = statusLabelText(
    t,
    form.statusType === "RAC"
      ? { type: "RAC", number: form.wlNumber }
      : { type: "WL", number: form.wlNumber },
  );
  const when = verdictWhenText(t, form.daysLeft);
  const label = chanceLabelText(t, prediction.label);

  let alternate: string;
  if (!train) {
    alternate = t("scenario.copy.alternate.pickTrain");
  } else {
    const best = getBestAlternateOption(train, form.classCode, {
      daysLeft: form.daysLeft,
      quota: form.quota,
      season: form.season,
    });
    alternate = best
      ? t("scenario.copy.alternate", {
          station: STATIONS[best.station].name,
          code: best.station,
          status: statusLabelText(t, best.status),
          percent: best.chance.percent,
        })
      : t("scenario.copy.alternate.none");
  }

  return t("scenario.copy.template", {
    train: train ? trainLabel(train) : t("predictor.train.any"),
    route: route
      ? routeLabel(route.id)
      : t("predictor.result.routeAny"),
    classCode: form.classCode,
    status,
    when,
    percent: prediction.percent,
    label,
    verdict: verdictText(t, prediction),
    alternate,
  });
}

export function validScenarioSources(): readonly ScenarioSource[] {
  return SOURCES;
}
