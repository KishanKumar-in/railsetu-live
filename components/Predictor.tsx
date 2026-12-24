"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  CLASS_CODES,
  DEMO_PNRS,
  STATIONS,
  TRAIN_GROUPS,
  classCodesForTrain,
  getDemoPnr,
  getRoute,
  getTrain,
  getTrainOrThrow,
  routeLabel,
  type ClassCode,
  type DemoPnr,
  type QuotaCode,
  type Season,
} from "@/lib/data";
import type { ScenarioForm } from "@/lib/scenarios";
import { predict, type Prediction } from "@/lib/predictor";
import {
  chanceLabelText,
  classText,
  factorText,
  statusLabelText,
  verdictText,
} from "@/lib/display";
import type { I18nKey } from "@/lib/i18n";
import { useApp } from "./Providers";
import { useIsHydrated } from "./clientHooks";
import { usePlan } from "./PlanProvider";
import { MovementChart } from "./MovementChart";
import { ScenarioBar } from "./ScenarioBar";
import { SectionHeading } from "./SectionHeading";
import { DemoBadge } from "./DemoBadge";
import { StatusPill } from "./StatusPill";
import { ChanceGauge } from "./ChanceGauge";
import { TrackLine } from "./TrackLine";
import { EmptyState } from "./EmptyState";
import {
  IconAlert,
  IconArrowRight,
  IconClock,
  IconDot,
  IconInfo,
  IconMinus,
  IconPlus,
  IconRoute,
  IconSplit,
  IconSpark,
} from "./icons";

type PredictorTab = "form" | "pnr";

const QUOTA_CODES: QuotaCode[] = ["GN", "TQ", "PT", "LD", "SS"];
const SEASONS: Season[] = ["normal", "festival", "summer"];

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function toPredictorInput(form: ScenarioForm) {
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

function pnrSampleSummary(t: ReturnType<typeof useApp>["t"], pnr: DemoPnr): string {
  const status =
    pnr.status.type === "AVL" ? t("common.confirmed") : statusLabelText(t, pnr.status);
  return `${pnr.trainNumber} · ${pnr.classCode} · ${status} · ${pnr.from} → ${pnr.to}`;
}

function PnrResultCard({
  pnr,
  loadedIntoForm,
}: {
  pnr: DemoPnr;
  loadedIntoForm: boolean;
}) {
  const { t } = useApp();
  const train = getTrainOrThrow(pnr.trainNumber);
  const status = pnr.status;

  let prediction: Prediction | null = null;
  if (status.type === "WL" || status.type === "RAC") {
    prediction = predict({
      statusType: status.type,
      wlNumber: status.number,
      classCode: pnr.classCode,
      daysLeft: pnr.daysLeft,
      quota: pnr.quota,
      routeType: pnr.routeType,
      season: pnr.season,
    });
  }

  const percent = prediction ? prediction.percent : 100;
  const label = prediction ? chanceLabelText(t, prediction.label) : t("common.confirmed");
  const fromIndex = train.stops.findIndex((stop) => stop.station === pnr.from);
  const toIndex = train.stops.findIndex((stop) => stop.station === pnr.to);
  const relevantStops =
    fromIndex >= 0 && toIndex >= fromIndex
      ? train.stops.slice(fromIndex, toIndex + 1)
      : train.stops;
  const routeStations = relevantStops.map((stop) => ({
    code: stop.station,
    name: STATIONS[stop.station].name,
  }));
  const routeText = `${STATIONS[pnr.from].name} → ${STATIONS[pnr.to].name}`;
  const journeyText =
    pnr.daysLeft === 1 ? t("pnr.journeyOne") : t("pnr.journey", { days: pnr.daysLeft });

  return (
    <article className="card ticket pnr-ticket" aria-live="polite" aria-label={t("pnr.resultAria")}>
      <div className="ticket__stub">
        <span className="ticket__stub-label">{t("pnr.stub")}</span>
        <span className="ticket__stub-number tnum">{pnr.pnr.slice(-4)}</span>
        <span className="ticket__stub-class">{t("common.demoBadgeShort")}</span>
      </div>
      <div className="ticket__main">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="eyebrow">{t("pnr.resultTitle")}</p>
            <p className="mt-1 font-display text-xl leading-tight text-[var(--ink)] sm:text-2xl">
              {routeText}
            </p>
          </div>
          <DemoBadge compact />
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          {train.number} {train.name} · {t("pnr.pnrLabel")}:{" "}
          <span className="tnum text-[var(--ink)]">{pnr.pnr}</span> · {pnr.classCode}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusPill status={pnr.status} />
          <span className="text-sm text-[var(--muted)]">{journeyText}</span>
        </div>

        <TrackLine
          stations={routeStations}
          highlights={{ [pnr.from]: "board", [pnr.to]: "dest" }}
          label={t("train.routeAria", {
            number: train.number,
            from: STATIONS[pnr.from].name,
            to: STATIONS[pnr.to].name,
          })}
          className="mt-4"
        />

        <div className="mt-4 grid items-center gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-5">
          <ChanceGauge
            percent={percent}
            label={label}
            ariaLabel={t("gauge.aria", { percent, label })}
            compact
          />
          <div>
            <p className="eyebrow">{t("pnr.statusFor")}</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
              {prediction ? verdictText(t, prediction) : t("pnr.confirmedInfo")}
            </p>
            {prediction && loadedIntoForm ? (
              <p className="inline-note mt-2">{t("pnr.loadedNote")}</p>
            ) : null}
          </div>
        </div>

        {prediction ? null : (
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <MovementChart confirmed />
          </div>
        )}
      </div>
    </article>
  );
}

export function Predictor() {
  const { t, language } = useApp();
  const { form, updateForm, loadNonce } = usePlan();
  const [committedForm, setCommittedForm] = useState<ScenarioForm>(form);
  const [prevWl, setPrevWl] = useState(form.wlNumber);
  const [positionText, setPositionText] = useState(String(form.wlNumber));
  if (prevWl !== form.wlNumber) {
    setPrevWl(form.wlNumber);
    setPositionText(String(form.wlNumber));
  }
  const [activeTab, setActiveTab] = useState<PredictorTab>("form");
  const hydrated = useIsHydrated();
  const today = hydrated ? new Date() : null;

  const [pnrInput, setPnrInput] = useState("");
  const [pnrResult, setPnrResult] = useState<DemoPnr | null>(null);
  const [pnrError, setPnrError] = useState(false);
  const [pnrLoaded, setPnrLoaded] = useState(false);

  const resultRef = useRef<HTMLElement | null>(null);
  const lastLoadRef = useRef(loadNonce);

  useEffect(() => {
    const timer = window.setTimeout(() => setCommittedForm(form), 180);
    return () => window.clearTimeout(timer);
  }, [form]);

  useEffect(() => {
    if (loadNonce === 0 || lastLoadRef.current === loadNonce) return;
    lastLoadRef.current = loadNonce;
    const timer = window.setTimeout(() => {
      setCommittedForm(form);
      // Instant jump: smooth scrolling can be cancelled by React layout shifts
      // when a distant saved scenario changes the predictor result height.
      resultRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [loadNonce, form]);

  const selectedTrain = form.trainNumber ? getTrain(form.trainNumber) : undefined;
  const selectedRoute = selectedTrain ? getRoute(selectedTrain.routeId) : undefined;
  const classOptions: ClassCode[] = selectedTrain
    ? classCodesForTrain(selectedTrain)
    : Array.from(CLASS_CODES);

  const prediction = useMemo(() => predict(toPredictorInput(committedForm)), [committedForm]);
  const resultLabel = chanceLabelText(t, prediction.label);

  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const journeyDateText = today
    ? new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(today.getFullYear(), today.getMonth(), today.getDate() + form.daysLeft))
    : "—";

  const handleTrainChange = (value: string) => {
    if (!value) {
      updateForm({ trainNumber: "" });
      return;
    }
    const train = getTrain(value);
    if (!train) {
      updateForm({ trainNumber: "" });
      return;
    }
    const classes = classCodesForTrain(train);
    const route = getRoute(train.routeId);
    const nextClass = classes.includes(form.classCode)
      ? form.classCode
      : classes.includes("3A")
        ? "3A"
        : (classes[0] ?? form.classCode);
    updateForm({ trainNumber: value, classCode: nextClass, routeType: route.type });
  };

  const handlePositionChange = (raw: string) => {
    setPositionText(raw);
    if (raw.trim() === "") return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      updateForm({ wlNumber: clampNumber(parsed, 1, 300) });
    }
  };

  const handlePositionBlur = () => {
    const parsed = Number(positionText);
    const next = clampNumber(Number.isFinite(parsed) ? parsed : 1, 1, 300);
    updateForm({ wlNumber: next });
    setPositionText(String(next));
  };

  const handleDaysChange = (raw: string) => {
    if (raw.trim() === "") return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      updateForm({ daysLeft: clampNumber(parsed, 0, 30) });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCommittedForm(form);
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const loadPnrIntoForm = (pnr: DemoPnr) => {
    if (pnr.status.type !== "WL" && pnr.status.type !== "RAC") return false;
    const next: ScenarioForm = {
      trainNumber: pnr.trainNumber,
      classCode: pnr.classCode,
      statusType: pnr.status.type,
      wlNumber: pnr.status.number,
      daysLeft: pnr.daysLeft,
      quota: pnr.quota,
      routeType: pnr.routeType,
      season: pnr.season,
    };
    updateForm(next);
    setCommittedForm(next);
    return true;
  };

  const lookupPnr = (value: string) => {
    const found = getDemoPnr(value);
    if (!found) {
      setPnrResult(null);
      setPnrLoaded(false);
      setPnrError(true);
      return;
    }
    setPnrInput(found.pnr);
    setPnrError(false);
    setPnrResult(found);
    setPnrLoaded(loadPnrIntoForm(found));
  };

  const handlePnrSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    lookupPnr(pnrInput);
  };

  const movementText =
    form.statusType === "RAC"
      ? t("predictor.result.movementRac")
      : prediction.projectedWl === 0
        ? t("predictor.result.movementClear", { perDay: prediction.expectedMovementPerDay })
        : t("predictor.result.movement", {
            perDay: prediction.expectedMovementPerDay,
            projected: prediction.projectedWl ?? form.wlNumber,
          });

  const positionLabel =
    form.statusType === "RAC" ? t("predictor.rac.label") : t("predictor.wl.label");

  return (
    <section id="predictor" className="section" aria-labelledby="predictor-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading
          id="predictor-heading"
          eyebrow={t("predictor.eyebrow")}
          title={t("predictor.title")}
          description={t("predictor.desc")}
        />

        <div className="predictor-grid mt-8">
          <div className="card predictor-form-card">
            <div className="predictor-tabs" role="group" aria-label={t("predictor.tabsAria")}>
              <button
                type="button"
                className={`predictor-tab ${activeTab === "form" ? "is-active" : ""}`.trim()}
                aria-pressed={activeTab === "form"}
                onClick={() => setActiveTab("form")}
              >
                {t("predictor.tab.form")}
              </button>
              <button
                type="button"
                className={`predictor-tab ${activeTab === "pnr" ? "is-active" : ""}`.trim()}
                aria-pressed={activeTab === "pnr"}
                onClick={() => setActiveTab("pnr")}
              >
                {t("predictor.tab.pnr")}
              </button>
            </div>

            {activeTab === "form" ? (
              <form className="predictor-form" onSubmit={handleSubmit} aria-label={t("predictor.tab.form")}>
                <div>
                  <label htmlFor="predictor-train" className="field-label">
                    {t("predictor.train.label")}
                  </label>
                  <select
                    id="predictor-train"
                    className="input mt-2 w-full"
                    value={form.trainNumber}
                    onChange={(event) => handleTrainChange(event.target.value)}
                  >
                    <option value="">{t("predictor.train.any")}</option>
                    {TRAIN_GROUPS.map((group) => (
                      <optgroup
                        key={group.routeId}
                        label={
                          group.routeId === "nna-kir"
                            ? `${t("predictor.train.shortHops")} · ${routeLabel(group.routeId)}`
                            : routeLabel(group.routeId)
                        }
                      >
                        {group.trains.map((train) => (
                          <option key={train.number} value={train.number}>
                            {train.number} · {train.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <p className="field-help">
                    {t("predictor.train.help")}
                    {selectedRoute ? (
                      <>
                        {" "}
                        <span className="font-semibold text-[var(--ink)]">
                          {t("predictor.route.prefix")}: {routeLabel(selectedRoute.id)}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>

                <div>
                  <span id="predictor-class-label" className="field-label">
                    {t("predictor.class.label")}
                  </span>
                  <div
                    className="mt-2 flex flex-wrap gap-2"
                    role="group"
                    aria-labelledby="predictor-class-label"
                  >
                    {classOptions.map((code) => (
                      <button
                        key={code}
                        type="button"
                        className={`choice-chip ${form.classCode === code ? "is-selected" : ""}`.trim()}
                        aria-pressed={form.classCode === code}
                        title={classText(t, code)}
                        onClick={() => updateForm({ classCode: code })}
                      >
                        {code}
                        <span className="sr-only"> — {classText(t, code)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span id="predictor-status-label" className="field-label">
                    {t("predictor.status.label")}
                  </span>
                  <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
                    <div
                      className="segmented"
                      role="group"
                      aria-labelledby="predictor-status-label"
                    >
                      <button
                        type="button"
                        className={`segmented__btn ${form.statusType === "WL" ? "is-active" : ""}`.trim()}
                        aria-pressed={form.statusType === "WL"}
                        onClick={() => updateForm({ statusType: "WL" })}
                      >
                        {t("predictor.status.WL")}
                      </button>
                      <button
                        type="button"
                        className={`segmented__btn ${form.statusType === "RAC" ? "is-active" : ""}`.trim()}
                        aria-pressed={form.statusType === "RAC"}
                        onClick={() => updateForm({ statusType: "RAC" })}
                      >
                        {t("predictor.status.RAC")}
                      </button>
                    </div>
                    <div>
                      <label htmlFor="predictor-position" className="sr-only">
                        {positionLabel}
                      </label>
                      <input
                        id="predictor-position"
                        className="input tnum w-full"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={300}
                        step={1}
                        value={positionText}
                        aria-label={positionLabel}
                        onChange={(event) => handlePositionChange(event.target.value)}
                        onBlur={handlePositionBlur}
                      />
                    </div>
                  </div>
                  <p className="field-help">{t("predictor.position.help")}</p>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="predictor-days-range" className="field-label">
                      {t("predictor.days.label")}
                    </label>
                    <span className="days-badge tnum">{form.daysLeft}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_88px] items-center gap-3">
                    <input
                      id="predictor-days-range"
                      className="range-input"
                      type="range"
                      min={0}
                      max={30}
                      step={1}
                      value={form.daysLeft}
                      aria-label={t("predictor.days.rangeAria")}
                      onChange={(event) => handleDaysChange(event.target.value)}
                    />
                    <input
                      id="predictor-days-number"
                      className="input tnum w-full"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={30}
                      step={1}
                      value={form.daysLeft}
                      aria-label={t("predictor.days.label")}
                      onChange={(event) => handleDaysChange(event.target.value)}
                    />
                  </div>
                  <p className="field-help">
                    {t("predictor.days.journeyDate", { date: journeyDateText })}
                    {form.daysLeft === 0 ? ` · ${t("predictor.days.chartToday")}` : null}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="predictor-quota" className="field-label">
                      {t("predictor.quota.label")}
                    </label>
                    <select
                      id="predictor-quota"
                      className="input mt-2 w-full"
                      value={form.quota}
                      onChange={(event) => updateForm({ quota: event.target.value as QuotaCode })}
                    >
                      {QUOTA_CODES.map((code) => (
                        <option key={code} value={code}>
                          {t(`quota.${code}` as I18nKey)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="predictor-season" className="field-label">
                      {t("predictor.season.label")}
                    </label>
                    <select
                      id="predictor-season"
                      className="input mt-2 w-full"
                      value={form.season}
                      onChange={(event) => updateForm({ season: event.target.value as Season })}
                    >
                      {SEASONS.map((season) => (
                        <option key={season} value={season}>
                          {t(`season.${season}` as I18nKey)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span id="predictor-routetype-label" className="field-label">
                    {t("predictor.routeType.label")}
                  </span>
                  <div
                    className="segmented mt-2"
                    role="group"
                    aria-labelledby="predictor-routetype-label"
                  >
                    <button
                      type="button"
                      className={`segmented__btn ${form.routeType === "long" ? "is-active" : ""}`.trim()}
                      aria-pressed={form.routeType === "long"}
                      onClick={() => updateForm({ routeType: "long" })}
                    >
                      {t("predictor.routeType.long")}
                    </button>
                    <button
                      type="button"
                      className={`segmented__btn ${form.routeType === "short" ? "is-active" : ""}`.trim()}
                      aria-pressed={form.routeType === "short"}
                      onClick={() => updateForm({ routeType: "short" })}
                    >
                      {t("predictor.routeType.short")}
                    </button>
                  </div>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn btn-primary w-full sm:w-auto">
                    {t("predictor.submit")}
                    <IconSpark className="h-4 w-4" />
                  </button>
                  <p className="field-help">{t("predictor.liveNote")}</p>
                </div>
              </form>
            ) : (
              <form className="predictor-form" onSubmit={handlePnrSubmit} aria-label={t("pnr.resultTitle")}>
                <p className="form-hint">
                  <IconInfo className="h-4 w-4 shrink-0" />
                  <span>{t("pnr.tabHint")}</span>
                </p>

                <div>
                  <label htmlFor="pnr-input" className="field-label">
                    {t("pnr.label")}
                  </label>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input
                      id="pnr-input"
                      className="input tnum w-full"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={10}
                      placeholder={t("pnr.placeholder")}
                      value={pnrInput}
                      aria-invalid={pnrError || undefined}
                      onChange={(event) =>
                        setPnrInput(event.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                    />
                    <button type="submit" className="btn btn-primary shrink-0">
                      {t("pnr.check")}
                    </button>
                  </div>
                  {pnrError ? (
                    <p className="form-error mt-2" role="alert">
                      <IconAlert className="h-4 w-4 shrink-0" />
                      <span>{t("pnr.invalid")}</span>
                    </p>
                  ) : null}
                </div>

                <div className="border-t border-[var(--border)] pt-4">
                  <p className="field-label">{t("pnr.samples")}</p>
                  <div className="mt-2 grid gap-2">
                    {DEMO_PNRS.map((sample) => {
                      const summary = pnrSampleSummary(t, sample);
                      return (
                        <button
                          key={sample.pnr}
                          type="button"
                          className="sample-pnr"
                          aria-label={t("pnr.sampleButtonAria", { pnr: sample.pnr, summary })}
                          onClick={() => lookupPnr(sample.pnr)}
                        >
                          <span className="sample-pnr__number tnum">{sample.pnr}</span>
                          <span className="sample-pnr__text">{summary}</span>
                          <IconArrowRight className="h-4 w-4 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </form>
            )}
          </div>

          <div className="predictor-result-col">
            {activeTab === "pnr" ? (
              pnrResult ? (
                <PnrResultCard pnr={pnrResult} loadedIntoForm={pnrLoaded} />
              ) : (
                <div className="card p-5 sm:p-6" aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="eyebrow">{t("pnr.resultTitle")}</p>
                    <DemoBadge compact />
                  </div>
                  <EmptyState title={t("pnr.emptyTitle")} body={t("pnr.emptyBody")} />
                </div>
              )
            ) : (
              <article
                id="predictor-result"
                ref={resultRef}
                className="card ticket predictor-ticket"
                aria-label={t("predictor.result.aria")}
              >
                <div className="ticket__stub">
                  <span className="ticket__stub-label">{t("predictor.result.stubTrain")}</span>
                  <span
                    className={`ticket__stub-number tnum ${
                      selectedTrain ? "" : "ticket__stub-number--any"
                    }`.trim()}
                  >
                    {selectedTrain ? selectedTrain.number : t("predictor.result.anyStub")}
                  </span>
                  <span className="ticket__stub-rule" aria-hidden="true" />
                  <span className="ticket__stub-label">{t("predictor.result.stubClass")}</span>
                  <span className="ticket__stub-class">{form.classCode}</span>
                </div>

                <div className="ticket__main">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="eyebrow">{t("predictor.result.title")}</p>
                      <p className="mt-1 font-display text-xl leading-tight text-[var(--ink)] sm:text-2xl">
                        {selectedTrain && selectedRoute
                          ? `${STATIONS[selectedRoute.from].name} → ${STATIONS[selectedRoute.to].name}`
                          : t("predictor.result.routeAny")}
                      </p>
                      {selectedTrain ? (
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {selectedTrain.number} {selectedTrain.name}
                        </p>
                      ) : null}
                    </div>
                    <DemoBadge compact />
                  </div>

                  <div className="result-summary mt-4" aria-live="polite" aria-atomic="true">
                    <ChanceGauge
                      percent={prediction.percent}
                      label={resultLabel}
                      ariaLabel={t("gauge.aria", { percent: prediction.percent, label: resultLabel })}
                    />
                    <p className="verdict mt-3">{verdictText(t, prediction)}</p>
                    <p className="movement mt-3">{movementText}</p>
                  </div>

                  <div className="mt-5 border-t border-[var(--border)] pt-4">
                    <h3 className="field-label">{t("predictor.result.factors")}</h3>
                    <ul className="factor-list mt-3">
                      {prediction.factors.map((factor) => {
                        const text = factorText(t, factor);
                        return (
                          <li key={factor.key} className={`factor factor--${factor.effect}`}>
                            <span className="factor__icon" aria-hidden="true">
                              {factor.effect === "positive" ? (
                                <IconPlus className="h-3.5 w-3.5" />
                              ) : factor.effect === "negative" ? (
                                <IconMinus className="h-3.5 w-3.5" />
                              ) : (
                                <IconDot className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="factor__name">
                                {text.name}
                                <span className="sr-only"> — {text.effectLabel}</span>
                              </p>
                              <p className="factor__text">{text.explanation}</p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="mt-5 border-t border-[var(--border)] pt-4">
                    <MovementChart input={toPredictorInput(committedForm)} />
                  </div>

                  <div
                    className={`next-steps mt-5 ${
                      prediction.nextStep === "urgent" ? "next-steps--urgent" : "next-steps--calm"
                    }`.trim()}
                  >
                    <p className="next-steps__title">
                      {prediction.nextStep === "urgent"
                        ? t("predictor.result.nextUrgent")
                        : t("predictor.result.nextBackup")}
                    </p>
                    {prediction.nextStep === "urgent" ? (
                      <div className="mt-3 grid gap-2">
                        <a href="#alternate" className="next-step-link">
                          <IconRoute className="h-4 w-4 shrink-0" />
                          <span>{t("predictor.result.nextAlternate")}</span>
                          <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                        </a>
                        <a href="#split" className="next-step-link">
                          <IconSplit className="h-4 w-4 shrink-0" />
                          <span>{t("predictor.result.nextSplit")}</span>
                          <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                        </a>
                        <a href="#tatkal" className="next-step-link">
                          <IconClock className="h-4 w-4 shrink-0" />
                          <span>{t("predictor.result.nextTatkal")}</span>
                          <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                        </a>
                      </div>
                    ) : (
                      <a href="#tatkal" className="next-step-link mt-3">
                        <IconClock className="h-4 w-4 shrink-0" />
                        <span>{t("predictor.result.nextTatkalBackup")}</span>
                        <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                      </a>
                    )}
                  </div>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <a href="#chart" className="next-step-link">
                      <IconClock className="h-4 w-4 shrink-0" />
                      <span>{t("predictor.result.whatIfChart")}</span>
                      <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                    </a>
                    <a href="#compare" className="next-step-link">
                      <IconSplit className="h-4 w-4 shrink-0" />
                      <span>{t("predictor.result.compareClasses")}</span>
                      <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                    </a>
                  </div>

                  <ScenarioBar source="predictor" />
                </div>
              </article>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
