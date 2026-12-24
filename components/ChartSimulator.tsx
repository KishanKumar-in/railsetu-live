"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  DEFAULT_PREDICTOR_INPUT,
  STATIONS,
  getRoute,
  getTrain,
  getTrainOrThrow,
  type BookingStatus,
} from "@/lib/data";
import {
  journeyDepartureDate,
  simulateChart,
  type BandConfidence,
  type BandKey,
  type ChartSimStep,
} from "@/lib/chartSim";
import { chanceLabel } from "@/lib/predictor";
import { getIstParts } from "@/lib/tatkal";
import { formToPredictorInput, type ScenarioForm } from "@/lib/scenarios";
import {
  chanceLabelText,
  classText,
  statusLabelText,
} from "@/lib/display";
import type { I18nKey } from "@/lib/i18n";
import { useApp } from "./Providers";
import { usePlan } from "./PlanProvider";
import {
  useIsHydrated,
  usePrefersReducedMotion,
} from "./clientHooks";
import { SectionHeading } from "./SectionHeading";
import { DemoBadge } from "./DemoBadge";
import { StatusPill } from "./StatusPill";
import { ChanceGauge } from "./ChanceGauge";
import { MovementChart } from "./MovementChart";
import {
  IconChevronLeft,
  IconChevronRight,
  IconInfo,
  IconPause,
  IconPlay,
  IconReplay,
} from "./icons";

const LAST_STEP = 3;
const AUTO_ADVANCE_MS = 2500;
const STEP_KEY_KEYS: I18nKey[] = [
  "chart.sim.step.t24",
  "chart.sim.step.t12",
  "chart.sim.step.chart",
  "chart.sim.step.departure",
];
const BAND_LABEL_KEYS: Record<BandKey, I18nKey> = {
  confirmed: "chart.sim.band.confirmed",
  rac: "chart.sim.band.rac",
  waitlist: "chart.sim.band.waitlist",
};
const BAND_CONFIDENCE_KEYS: Record<BandConfidence, I18nKey> = {
  likely: "chart.sim.band.confidence.likely",
  possible: "chart.sim.band.confidence.possible",
  unlikely: "chart.sim.band.confidence.unlikely",
};

function landingExampleKey(form: ScenarioForm): string {
  return [
    form.trainNumber,
    form.classCode,
    form.statusType,
    form.wlNumber,
    form.daysLeft,
    form.quota,
    form.routeType,
    form.season,
  ].join("|");
}

export function ChartSimulator() {
  const { t } = useApp();
  const { form, touched } = usePlan();
  const hydrated = useIsHydrated();
  const reducedMotion = usePrefersReducedMotion();
  const now = hydrated ? new Date() : null;

  const landingKey = landingExampleKey({ ...DEFAULT_PREDICTOR_INPUT });
  const isLandingExample = !touched && landingExampleKey(form) === landingKey;
  const effectiveForm: ScenarioForm = isLandingExample ? { ...form, wlNumber: 12 } : form;
  const input = formToPredictorInput(effectiveForm);
  const train = getTrain(effectiveForm.trainNumber) ?? getTrainOrThrow("15934");
  const route = getRoute(train.routeId);
  const routeText = `${STATIONS[route.from].name} → ${STATIONS[route.to].name}`;
  const daysText =
    effectiveForm.daysLeft === 1
      ? t("saved.journeyOne")
      : t("saved.journeyDays", { days: effectiveForm.daysLeft });

  const departure =
    hydrated && now
      ? journeyDepartureDate(
          effectiveForm.daysLeft,
          train.stops[0]?.time ?? "12:00",
          now,
        )
      : null;
  const sim = simulateChart(input, departure);

  const [prevKey, setPrevKey] = useState(landingExampleKey(effectiveForm));
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [enteredView, setEnteredView] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const currentKey = landingExampleKey(effectiveForm);
  if (prevKey !== currentKey) {
    setPrevKey(currentKey);
    setStepIndex(0);
    setPlaying(true);
  }

  // Auto-play begins only when the simulator scrolls into view, so it has not
  // already finished while the visitor was reading the hero and predictor.
  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => {
        setEnteredView(true);
        setPlaying(true);
      });
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.2)) {
          setEnteredView(true);
          setPlaying(true);
          observer.disconnect();
        }
      },
      { threshold: [0.2] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !enteredView || reducedMotion || stepIndex >= LAST_STEP) return;
    const timer = window.setTimeout(() => {
      const next = stepIndex + 1;
      setStepIndex(next);
      if (next >= LAST_STEP) setPlaying(false);
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, enteredView, reducedMotion, stepIndex, currentKey]);

  const step: ChartSimStep = sim.steps[stepIndex] ?? sim.steps[0]!;
  const advancing = playing && enteredView && !reducedMotion && stepIndex < LAST_STEP;
  const atLast = stepIndex >= LAST_STEP;

  const goToStep = (index: number) => {
    setPlaying(false);
    setStepIndex(Math.min(LAST_STEP, Math.max(0, index)));
  };

  const togglePlayback = () => {
    if (reducedMotion) return;
    if (advancing) {
      setPlaying(false);
      return;
    }
    if (stepIndex >= LAST_STEP) setStepIndex(0);
    setEnteredView(true);
    setPlaying(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goToStep(stepIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goToStep(stepIndex - 1);
    }
  };

  const stepTime = (target: ChartSimStep): string | null => {
    if (!target.atUtc) return null;
    const parts = getIstParts(new Date(target.atUtc));
    return `${String(parts.day).padStart(2, "0")}/${String(parts.month).padStart(2, "0")} ${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
  };

  const positionText =
    step.status === "WL"
      ? t("chart.sim.position.wl", { n: step.displayWl ?? 1 })
      : step.status === "RAC"
        ? t("chart.sim.position.rac")
        : t("common.confirmed");

  let explanation: string;
  if (effectiveForm.statusType === "RAC") {
    explanation = t("chart.sim.explain.rac", {
      wl: effectiveForm.wlNumber,
      percent: sim.prediction.percent,
      position: positionText,
    });
  } else if (step.key === "t24") {
    explanation = t("chart.sim.explain.t24", {
      share: step.movementSharePercent,
      position: positionText,
    });
  } else if (step.key === "t12") {
    explanation = t("chart.sim.explain.t12", {
      share: step.movementSharePercent,
      position: positionText,
    });
  } else if (step.key === "chart") {
    explanation = t("chart.sim.explain.chart", {
      position: positionText,
      berths: step.quotaReleaseBerths ?? sim.quotaReleaseBerths,
      classCode: effectiveForm.classCode,
    });
  } else {
    explanation = t("chart.sim.explain.departure", { position: positionText });
  }

  const statusForStep: BookingStatus =
    step.status === "WL"
      ? { type: "WL", number: step.displayWl ?? 1 }
      : step.status === "RAC"
        ? { type: "RAC", number: 1 }
        : { type: "AVL", number: 1 };
  const pillOverride =
    step.status === "RAC"
      ? t("chart.sim.position.rac")
      : step.status === "CONFIRMED"
        ? t("common.confirmed")
        : undefined;

  const gaugeLabel = chanceLabelText(t, chanceLabel(step.gaugePercent));
  const playLabel = reducedMotion
    ? t("chart.sim.autoOff")
    : advancing
      ? t("chart.sim.pause")
      : atLast
        ? t("chart.sim.restart")
        : t("chart.sim.play");
  const PlayIcon = advancing ? IconPause : atLast ? IconReplay : IconPlay;
  const statusTextForInput =
    effectiveForm.statusType === "RAC"
      ? statusLabelText(t, { type: "RAC", number: effectiveForm.wlNumber })
      : statusLabelText(t, { type: "WL", number: effectiveForm.wlNumber });

  return (
    <section id="chart" ref={sectionRef} className="section" aria-labelledby="chart-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading
          id="chart-heading"
          eyebrow={t("chart.eyebrow")}
          title={t("chart.title")}
          description={t("chart.desc")}
        />

        {isLandingExample ? (
          <p className="chart-landing-note mt-5">
            <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t("chart.demoDefaultNote")}{" "}
              <a href="#predictor" className="chart-inline-link">
                {t("chart.editPredictor")}
              </a>
            </span>
          </p>
        ) : null}

        <div className="chart-sim-grid mt-6" onKeyDown={handleKeyDown}>
          <div className="card chart-sim-panel">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="eyebrow">{t("chart.usingInputs")}</p>
                <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
                  {train.number} {train.name}
                </p>
              </div>
              <DemoBadge compact />
            </div>

            <div className="sim-input-chips mt-3">
              <span className="tag tag--you">{effectiveForm.classCode} · {classText(t, effectiveForm.classCode)}</span>
              <span className="tag tag--you">{statusTextForInput}</span>
              <span className="tag">{daysText}</span>
              <span className="tag">{t(`quota.${effectiveForm.quota}` as I18nKey)}</span>
              <span className="tag">{t(`season.${effectiveForm.season}` as I18nKey)}</span>
            </div>

            <ol className="sim-stepper mt-5" aria-label={t("chart.eyebrow")}>
              <span className="sim-stepper__rail" aria-hidden="true" />
              {sim.steps.map((item, index) => {
                const time = stepTime(item);
                const isActive = index === stepIndex;
                const isDone = index < stepIndex;
                return (
                  <li key={item.key} className="sim-stepper__item">
                    <button
                      type="button"
                      className={`sim-step ${isActive ? "is-active" : ""} ${
                        isDone ? "is-done" : ""
                      }`.trim()}
                      aria-current={isActive ? "step" : undefined}
                      onClick={() => goToStep(index)}
                    >
                      <span className="sim-step__dot" aria-hidden="true" />
                      <span className="sim-step__label">
                        {t(STEP_KEY_KEYS[index] ?? "chart.sim.step.t24")}
                      </span>
                      {time ? <span className="sim-step__time tnum">{time}</span> : null}
                      {time ? <span className="sr-only"> IST</span> : null}
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="sim-controls mt-4" role="group" aria-label={t("chart.sim.stepLabel", { current: stepIndex + 1, total: sim.steps.length })}>
              <button
                type="button"
                className="btn btn-secondary sim-control-btn"
                onClick={() => goToStep(stepIndex - 1)}
                disabled={stepIndex === 0}
                aria-label={t("chart.sim.prev")}
              >
                <IconChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">{t("chart.sim.prev")}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary sim-control-btn"
                onClick={togglePlayback}
                disabled={reducedMotion}
                aria-label={playLabel}
                title={reducedMotion ? t("chart.sim.manualHint") : undefined}
              >
                <PlayIcon className="h-4 w-4" />
                <span>{playing && !reducedMotion ? t("chart.sim.pause") : reducedMotion ? t("chart.sim.play") : atLast ? t("chart.sim.restart") : t("chart.sim.play")}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary sim-control-btn"
                onClick={() => goToStep(stepIndex + 1)}
                disabled={atLast}
                aria-label={t("chart.sim.next")}
              >
                <span className="hidden sm:inline">{t("chart.sim.next")}</span>
                <IconChevronRight className="h-4 w-4" />
              </button>
            </div>

            {reducedMotion ? (
              <p className="field-help">{t("chart.sim.manualHint")}</p>
            ) : null}

            <p className="field-label mt-5">{t("chart.sim.currentPosition")}</p>
            <p className="sim-explain mt-2">{explanation}</p>
            <p className="sim-step-count mt-2 tnum">
              {t("chart.sim.stepLabel", { current: stepIndex + 1, total: sim.steps.length })}
            </p>

            <p className="inline-note mt-4">
              <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t("chart.sim.ruleNote")}</span>
            </p>
            <p className="inline-note mt-2">
              <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t("chart.sim.notIrctc")}</span>
            </p>
          </div>

          <div className="chart-sim-side">
            <article className="card ticket chart-ticket" aria-label={t("chart.eyebrow")}>
              <div className="ticket__stub">
                <span className="ticket__stub-label">{t("predictor.result.stubTrain")}</span>
                <span className="ticket__stub-number tnum">{train.number}</span>
                <span className="ticket__stub-rule" aria-hidden="true" />
                <span className="ticket__stub-label">{t("predictor.result.stubClass")}</span>
                <span className="ticket__stub-class">{effectiveForm.classCode}</span>
              </div>
              <div className="ticket__main">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="eyebrow">{t("chart.eyebrow")}</p>
                    <p className="mt-1 font-display text-xl leading-tight text-[var(--ink)] sm:text-2xl">
                      {routeText}
                    </p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {train.number} {train.name} · {daysText}
                    </p>
                  </div>
                  <DemoBadge compact />
                </div>

                <div className="chart-ticket-grid mt-4">
                  <div className="chart-ticket-status">
                    <div className="sim-pill-wrap">
                      <span
                        key={`${step.key}-${step.status}-${step.displayWl ?? ""}`}
                        className="sim-status-enter"
                      >
                        <StatusPill status={statusForStep} labelOverride={pillOverride} />
                      </span>
                    </div>
                    <p className="chart-ticket-position mt-3">
                      <span className="field-label">{t("chart.sim.currentPosition")}</span>
                      <span className="chart-ticket-position__value">{positionText}</span>
                    </p>
                    <p className="field-help mt-2">
                      {t("chart.sim.gaugeNote", { percent: sim.prediction.percent })}
                    </p>
                  </div>
                  <ChanceGauge
                    percent={step.gaugePercent}
                    label={gaugeLabel}
                    ariaLabel={t("gauge.aria", { percent: step.gaugePercent, label: gaugeLabel })}
                    compact
                  />
                </div>
              </div>
            </article>

            {atLast ? (
              <div className="card sim-outcomes mt-4">
                <h3 className="font-display text-xl leading-tight text-[var(--ink)]">
                  {t("chart.sim.outcomes.title")}
                </h3>
                <div className="sim-bands mt-3">
                  {sim.bands.map((band) => (
                    <div key={band.key} className={`sim-band sim-band--${band.key}`}>
                      <div className="sim-band__top">
                        <span className="sim-band__label">{t(BAND_LABEL_KEYS[band.key])}</span>
                        <span className="tag">{t(BAND_CONFIDENCE_KEYS[band.confidence])}</span>
                      </div>
                      <p className="sim-band__share tnum">{band.share}%</p>
                      <div className="sim-band__bar" aria-hidden="true">
                        <span style={{ width: `${band.share}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="field-help mt-3">{t("chart.sim.outcomes.note")}</p>
              </div>
            ) : null}

            <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {t("chart.sim.summaryAria", {
                current: stepIndex + 1,
                total: sim.steps.length,
                position: positionText,
                explanation,
              })}
            </p>
          </div>
        </div>

        {atLast ? (
          <div className="card sim-chart-reuse mt-5">
            <MovementChart input={input} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
