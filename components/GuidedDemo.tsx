"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  HERO_CLASS,
  HERO_DAYS_LEFT,
  HERO_TRAIN_NUMBER,
  HERO_WL,
  STATIONS,
  getTrainOrThrow,
  type StationCode,
} from "@/lib/data";
import {
  chanceLabel,
  predict,
  type PredictorInput,
} from "@/lib/predictor";
import { getAlternateRows } from "@/lib/alternate";
import { simulateChart } from "@/lib/chartSim";
import {
  bestChanceRow,
  bestValueRow,
  buildCompareRows,
  sortCompareRows,
} from "@/lib/compare";
import { getSplitComparison, getSplitItineraries } from "@/lib/split";
import {
  encodeScenarioSearch,
  type ScenarioForm,
} from "@/lib/scenarios";
import { getCountdownTo, getNextOpening } from "@/lib/tatkal";
import {
  chanceLabelText,
  classText,
  countdownText,
  formatRupee,
  statusLabelText,
} from "@/lib/display";
import type { I18nKey, TranslationParams } from "@/lib/i18n";
import { useApp } from "./Providers";
import { useNowSeconds } from "./clientHooks";
import { DemoBadge } from "./DemoBadge";
import { StatusPill } from "./StatusPill";
import { TrackLine } from "./TrackLine";
import { ChanceGauge } from "./ChanceGauge";
import { MovementChart } from "./MovementChart";
import {
  IconArrowRight,
  IconBookmark,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconInfo,
  IconPause,
  IconPlay,
  IconReplay,
  IconSpark,
} from "./icons";

const STEP_KEYS = [
  { kicker: "demo.step1.kicker", title: "demo.step1.title", caption: "demo.step1.caption" },
  { kicker: "demo2.step2.kicker", title: "demo2.step2.title", caption: "demo2.step2.caption" },
  { kicker: "demo2.step3.kicker", title: "demo2.step3.title", caption: "demo2.step3.caption" },
  { kicker: "demo2.step4.kicker", title: "demo2.step4.title", caption: "demo2.step4.caption" },
  { kicker: "demo2.step5.kicker", title: "demo2.step5.title", caption: "demo2.step5.caption" },
  { kicker: "demo2.step6.kicker", title: "demo2.step6.title", caption: "demo2.step6.caption" },
  { kicker: "demo2.step7.kicker", title: "demo2.step7.title", caption: "demo2.step7.caption" },
  { kicker: "demo2.step8.kicker", title: "demo2.step8.title", caption: "demo2.step8.caption" },
] as const satisfies readonly { kicker: I18nKey; title: I18nKey; caption: I18nKey }[];

const LAST_INDEX = STEP_KEYS.length - 1;
const STEP_DURATION_MS = 8000;
const ROUTE_A_CODES: StationCode[] = ["NNA", "KIR", "NJP", "GHY", "DMV"];
const ROUTE_A_TRACK = ROUTE_A_CODES.map((code) => ({
  code,
  name: STATIONS[code].name,
}));
const DEMO_STEP_LABEL_KEYS: I18nKey[] = [
  "chart.sim.step.t24",
  "chart.sim.step.t12",
  "chart.sim.step.chart",
  "chart.sim.step.departure",
];
const BAND_LABEL_KEYS: Record<"confirmed" | "rac" | "waitlist", I18nKey> = {
  confirmed: "chart.sim.band.confirmed",
  rac: "chart.sim.band.rac",
  waitlist: "chart.sim.band.waitlist",
};
const CONFIDENCE_KEYS: Record<"likely" | "possible" | "unlikely", I18nKey> = {
  likely: "chart.sim.band.confidence.likely",
  possible: "chart.sim.band.confidence.possible",
  unlikely: "chart.sim.band.confidence.unlikely",
};

function useDemoNumbers() {
  return useMemo(() => {
    const train = getTrainOrThrow(HERO_TRAIN_NUMBER);
    const directInput: PredictorInput = {
      statusType: "WL",
      wlNumber: HERO_WL,
      classCode: HERO_CLASS,
      daysLeft: HERO_DAYS_LEFT,
      quota: "GN",
      routeType: "long",
      season: "normal",
    };
    const direct = predict(directInput);
    const kir = predict({ ...directInput, wlNumber: 7 });
    const altRows = getAlternateRows(train, HERO_CLASS, {
      daysLeft: HERO_DAYS_LEFT,
      quota: "GN",
      season: "normal",
    });
    const sim = simulateChart(directInput);
    const compareRows = buildCompareRows(train, "NNA", {
      daysLeft: HERO_DAYS_LEFT,
      quota: "GN",
      routeType: "long",
      season: "normal",
    });
    const bestChance = bestChanceRow(compareRows);
    const bestValue = bestValueRow(compareRows);
    const cheapest = getSplitItineraries("nna-dmv", "cheapest");
    const split = cheapest.find((item) => item.id === "evening") ?? cheapest[0] ?? null;
    const comparison = getSplitComparison("nna-dmv");
    const scenarioForm: ScenarioForm = {
      trainNumber: HERO_TRAIN_NUMBER,
      classCode: HERO_CLASS,
      statusType: "WL",
      wlNumber: HERO_WL,
      daysLeft: HERO_DAYS_LEFT,
      quota: "GN",
      routeType: "long",
      season: "normal",
    };
    const shareQuery = encodeScenarioSearch(scenarioForm);
    return {
      train,
      directInput,
      direct,
      kir,
      altRows,
      sim,
      compareRows,
      bestChance,
      bestValue,
      split,
      comparison,
      shareQuery,
    };
  }, []);
}

export function GuidedDemo() {
  const { t } = useApp();
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const nowSeconds = useNowSeconds();
  const clockNow = nowSeconds !== null ? new Date(nowSeconds * 1000) : null;

  const {
    directInput,
    direct,
    kir,
    altRows,
    sim,
    compareRows,
    bestChance,
    bestValue,
    split,
    comparison,
    shareQuery,
  } = useDemoNumbers();

  const directLabel = chanceLabelText(t, direct.label);
  const projected = direct.projectedWl ?? 34;
  const chartStep = sim.steps[2];
  const simPercent = chartStep?.gaugePercent ?? direct.percent;
  const simLabel = chanceLabelText(t, chanceLabel(simPercent));
  const chartPosition =
    chartStep?.status === "WL"
      ? t("chart.sim.position.wl", { n: chartStep.displayWl ?? projected })
      : chartStep?.status === "RAC"
        ? t("chart.sim.position.rac")
        : t("common.confirmed");
  const chartExplanation = t("chart.sim.explain.chart", {
    position: chartPosition,
    berths: chartStep?.quotaReleaseBerths ?? sim.quotaReleaseBerths,
    classCode: HERO_CLASS,
  });

  const compareSummary =
    bestChance && bestValue
      ? bestValue.classCode === HERO_CLASS && bestChance.classCode !== HERO_CLASS
        ? t("compare.summary.bestValueBaseline", {
            classCode: bestValue.classCode,
            bestChanceClass: bestChance.classCode,
            bestChancePercent: bestChance.chance.percent,
            farePhrase:
              bestChance.fare >= bestValue.fare
                ? t("compare.fare.more", { amount: formatRupee(bestChance.fare - bestValue.fare) })
                : t("compare.fare.less", { amount: formatRupee(bestValue.fare - bestChance.fare) }),
          })
        : t("compare.summary.baselineBest", { classCode: bestValue.classCode })
      : t("compare.summary.noBetter");

  const splitPercent = split?.worstPercent ?? 0;
  const splitWorstLeg =
    comparison && comparison.split.worstLeg === "first"
      ? comparison.split.firstLeg
      : comparison?.split.secondLeg;
  const splitCompareText = comparison
    ? t("split.compare", {
        directClass: comparison.direct.classCode,
        fare: formatRupee(comparison.direct.fare),
        directStatus:
          comparison.direct.status.type === "AVL"
            ? t("common.confirmed")
            : statusLabelText(t, comparison.direct.status),
        percent: comparison.direct.chance.percent,
        splitClass: splitWorstLeg?.classCode ?? comparison.split.secondLeg.classCode,
        splitFare: formatRupee(comparison.split.totalFare),
        splitStatus:
          comparison.split.worstStatus.type === "AVL"
            ? t("common.confirmed")
            : statusLabelText(t, comparison.split.worstStatus),
        splitPercent: comparison.split.worstPercent,
      })
    : null;

  const params: TranslationParams = {
    percent: direct.percent,
    kirPercent: kir.percent,
    splitPercent,
    directPercent: comparison?.direct.chance.percent ?? direct.percent,
    projected,
    label: directLabel,
    berths: sim.quotaReleaseBerths,
    bestChanceClass: bestChance?.classCode ?? "1A",
    bestValueClass: bestValue?.classCode ?? "3A",
    summary: compareSummary,
  };

  useEffect(() => {
    if (!playing || stepIndex >= LAST_INDEX) return;
    const timer = window.setTimeout(() => {
      const nextStep = stepIndex + 1;
      setStepIndex(nextStep);
      if (nextStep >= LAST_INDEX) setPlaying(false);
    }, STEP_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex]);

  const goToStep = useCallback((index: number) => {
    const next = Math.max(0, Math.min(LAST_INDEX, index));
    setStepIndex(next);
    if (next === LAST_INDEX) setPlaying(false);
  }, []);

  const goNext = useCallback(() => {
    if (stepIndex >= LAST_INDEX) return;
    const next = stepIndex + 1;
    setStepIndex(next);
    if (next === LAST_INDEX) setPlaying(false);
  }, [stepIndex]);

  const goBack = useCallback(() => {
    if (stepIndex <= 0) return;
    setStepIndex(stepIndex - 1);
  }, [stepIndex]);

  const togglePlayback = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (stepIndex === LAST_INDEX) {
      setStepIndex(0);
    }
    setPlaying(true);
  }, [playing, stepIndex]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goBack();
      } else if (event.key === " " || event.key === "Spacebar") {
        if (tag === "BUTTON" || tag === "A") return;
        event.preventDefault();
        togglePlayback();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goBack, goNext, togglePlayback]);

  const nextOpening = clockNow ? getNextOpening(clockNow, HERO_CLASS) : null;
  const nextCountdown =
    clockNow && nextOpening ? getCountdownTo(clockNow, nextOpening.opensAtUtc) : null;
  const demoCountdown = nextCountdown ? countdownText(t, nextCountdown) : "—";

  const splitFirst = split?.firstLeg;
  const splitSecond = split?.secondLeg;

  const step = STEP_KEYS[stepIndex] ?? STEP_KEYS[0];
  const atLast = stepIndex === LAST_INDEX;
  const playLabel = playing ? t("demo.pause") : atLast ? t("demo.replay") : t("demo.play");
  const PlayIcon = playing ? IconPause : atLast ? IconReplay : IconPlay;

  return (
    <div className="demo-page mx-auto max-w-[1040px] px-4 py-8 sm:px-5 sm:py-12">
      <div className="demo-intro">
        <p className="eyebrow">{t("demo.eyebrow")}</p>
        <h1 className="demo-title mt-2">{t("demo.title")}</h1>
        <p className="demo-desc mt-3">{t("demo.desc")}</p>
      </div>

      <div className="card demo-frame mt-7" role="region" aria-label={t("demo.stageAria")}>
        <div className="demo-topline">
          <DemoBadge compact />
          <span className="tnum text-xs font-semibold text-[var(--muted)]">
            {t("demo.stepLabel", { current: stepIndex + 1, total: STEP_KEYS.length })}
          </span>
        </div>

        <div className="demo-stage">
          <div key={stepIndex} className="demo-stage__content demo-step-enter">
            {stepIndex === 0 ? (
              <div className="demo-case">
                <div className="card ticket demo-mini-ticket">
                  <div className="ticket__stub">
                    <span className="ticket__stub-label">{t("predictor.result.stubTrain")}</span>
                    <span className="ticket__stub-number tnum">{HERO_TRAIN_NUMBER}</span>
                    <span className="ticket__stub-class">{HERO_CLASS}</span>
                  </div>
                  <div className="ticket__main">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="eyebrow">{t("hero.sample.label")}</p>
                        <p className="mt-1 font-display text-2xl leading-tight text-[var(--ink)]">
                          {t("hero.sample.route")}
                        </p>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          15934 Amritsar–New Tinsukia Exp
                        </p>
                      </div>
                      <StatusPill status={{ type: "WL", number: HERO_WL }} />
                    </div>
                    <TrackLine
                      stations={ROUTE_A_TRACK}
                      highlights={{ NNA: "board", DMV: "dest", KIR: "best" }}
                      label={t("hero.trackAria")}
                      className="mt-5"
                    />
                  </div>
                </div>
                <p className="inline-note mt-4">
                  <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong className="text-[var(--ink)]">{t("demo.step1.pnr")}</strong>
                    <br />
                    {t("demo.step1.fields")}
                  </span>
                </p>
              </div>
            ) : null}

            {stepIndex === 1 ? (
              <div className="demo-chart">
                <MovementChart input={directInput} />
                <p className="field-help mt-2">{t("demo2.step2.chartCaption")}</p>
              </div>
            ) : null}

            {stepIndex === 2 ? (
              <div className="demo-sim">
                <ol className="sim-stepper demo-sim__stepper" aria-hidden="true">
                  <span className="sim-stepper__rail" />
                  {sim.steps.map((item, index) => (
                    <li key={item.key} className="sim-stepper__item">
                      <span
                        className={`sim-step ${index === 2 ? "is-active" : index < 2 ? "is-done" : ""}`.trim()}
                      >
                        <span className="sim-step__dot" />
                        <span className="sim-step__label">
                          {t(DEMO_STEP_LABEL_KEYS[index] ?? "chart.sim.step.t24")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>

                <div className="card demo-sim__ticket mt-3">
                  <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="eyebrow">{t("chart.sim.stepLabel", { current: 3, total: 4 })}</span>
                        <StatusPill
                          status={{
                            type: "WL",
                            number: chartStep?.displayWl ?? projected,
                          }}
                          labelOverride={
                            chartStep?.status === "WL"
                              ? t("chart.sim.position.wl", {
                                  n: chartStep.displayWl ?? projected,
                                })
                              : chartPosition
                          }
                        />
                        <span className="tag tag--you">{t("chart.sim.position.wl", { n: projected })}</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                        {chartExplanation}
                      </p>
                    </div>
                    <ChanceGauge
                      percent={simPercent}
                      label={simLabel}
                      ariaLabel={t("gauge.aria", { percent: simPercent, label: simLabel })}
                      compact
                    />
                  </div>
                </div>

                <div className="demo-bands mt-3">
                  {sim.bands.map((band) => (
                    <div key={band.key} className={`sim-band sim-band--${band.key}`}>
                      <div className="sim-band__top">
                        <span className="sim-band__label">{t(BAND_LABEL_KEYS[band.key])}</span>
                        <span className="tag">{t(CONFIDENCE_KEYS[band.confidence])}</span>
                      </div>
                      <p className="sim-band__share tnum">{band.share}%</p>
                      <div className="sim-band__bar" aria-hidden="true">
                        <span style={{ width: `${band.share}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {stepIndex === 3 ? (
              <div className="demo-alt">
                <div className="demo-alt__head">
                  <h2 className="font-display text-2xl leading-tight text-[var(--ink)]">
                    {t("alternate.results.title")}
                  </h2>
                  <DemoBadge compact />
                </div>
                <ul className="demo-alt__list">
                  {altRows.map((row) => {
                    const station = STATIONS[row.station];
                    const isOrigin = row.station === "NNA";
                    const isFocus = row.station === "KIR";
                    return (
                      <li
                        key={row.station}
                        className={`demo-alt-row ${isFocus ? "is-focus" : ""}`.trim()}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[var(--ink)]">{station.name}</span>
                            <span className="alt-row__code">{station.code}</span>
                            {isOrigin ? (
                              <span className="tag tag--you">{t("alternate.you")}</span>
                            ) : null}
                            {isFocus ? (
                              <span className="tag tag--best">
                                <IconSpark className="h-3 w-3" />
                                {t("demo.step3.badgeNote")}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--muted)]">
                            {row.distance !== null
                              ? t("alternate.distanceAt", { km: row.distance })
                              : null}{" "}
                            · {t("alternate.departs", { time: row.departureTime })}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusPill status={row.status} />
                          <span className="w-14 text-right text-lg font-bold text-[var(--ink)] tnum">
                            {row.chance.percent}%
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="field-help mt-3">{t("alternate.results.caption")}</p>
              </div>
            ) : null}

            {stepIndex === 4 ? (
              <div className="demo-compare">
                <div className="demo-alt__head">
                  <h2 className="font-display text-2xl leading-tight text-[var(--ink)]">
                    {t("compare.title")}
                  </h2>
                  <DemoBadge compact />
                </div>
                <ul className="demo-compare__list mt-3">
                  {sortCompareRows(compareRows, "chance").map((row) => {
                    const isBestChance = bestChance?.classCode === row.classCode;
                    const isBestValue = bestValue?.classCode === row.classCode;
                    const chanceText =
                      row.status.type === "AVL"
                        ? t("common.confirmed")
                        : row.status.type === "REGRET"
                          ? t("compare.cannotBook")
                          : `${row.chance.percent}%`;
                    return (
                      <li
                        key={row.classCode}
                        className={`demo-compare-row ${isBestChance || isBestValue ? "is-best" : ""}`.trim()}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="compare-class__code">{row.classCode}</span>
                            <span className="text-xs text-[var(--muted)]">
                              {classText(t, row.classCode)}
                            </span>
                            {isBestChance ? (
                              <span className="tag tag--best">{t("compare.tag.bestChance")}</span>
                            ) : null}
                            {isBestValue ? (
                              <span className="tag tag--value">{t("compare.tag.bestValue")}</span>
                            ) : null}
                          </div>
                          {row.status.type === "WL" || row.status.type === "RAC" ? (
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              {t("compare.verdict.chance", {
                                label: chanceLabelText(t, row.chance.label),
                                percent: row.chance.percent,
                              })}
                            </p>
                          ) : (
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              {row.status.type === "AVL"
                                ? t("compare.verdict.available")
                                : t("compare.verdict.regret")}
                            </p>
                          )}
                        </div>
                        <div className="demo-compare-row__right">
                          <span className="font-semibold text-[var(--ink)] tnum">
                            {formatRupee(row.fare)}
                          </span>
                          <span className="flex items-center gap-2">
                            <StatusPill status={row.status} />
                            <span className="text-sm font-bold text-[var(--ink)] tnum">
                              {chanceText}
                            </span>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="field-help mt-3">{compareSummary}</p>
              </div>
            ) : null}

            {stepIndex === 5 ? (
              split && splitFirst && splitSecond ? (
                <div className="demo-split">
                  <div className="demo-split__head">
                    <div>
                      <p className="eyebrow">{t("split.total")}</p>
                      <p className="demo-big tnum">{formatRupee(split.totalFare)}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <StatusPill status={split.worstStatus} />
                      <span className="tag tag--best">
                        {t("split.worstChance", { percent: splitPercent })}
                      </span>
                    </div>
                  </div>

                  <div className="demo-split__legs">
                    <div className="demo-leg">
                      <span className="demo-leg__train tnum">{splitFirst.train.number}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[var(--ink)]">
                          {splitFirst.from} → {splitFirst.to}
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          {splitFirst.train.name} · {splitFirst.classCode} ·{" "}
                          {formatRupee(splitFirst.fare)}
                        </p>
                      </div>
                      <StatusPill status={splitFirst.status} />
                    </div>

                    <div className="demo-connection">
                      <span className="demo-connection__rail" aria-hidden="true" />
                      <span className="tag tag--you">
                        <IconClock className="h-3 w-3" />
                        {t("split.layover", {
                          station: split.connectionStation,
                          minutes: split.layoverMinutes,
                        })}
                      </span>
                    </div>

                    <div className="demo-leg">
                      <span className="demo-leg__train tnum">{splitSecond.train.number}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[var(--ink)]">
                          {splitSecond.from} → {splitSecond.to}
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          {splitSecond.train.name} · {splitSecond.classCode} ·{" "}
                          {formatRupee(splitSecond.fare)}
                        </p>
                      </div>
                      <StatusPill status={splitSecond.status} />
                    </div>
                  </div>

                  <p className="demo-split__direct">{splitCompareText}</p>
                </div>
              ) : (
                <p className="text-sm text-[var(--muted)]">{t("split.empty.body")}</p>
              )
            ) : null}

            {stepIndex === 6 ? (
              <div className="demo-save">
                <div className="card ticket demo-mini-ticket">
                  <div className="ticket__stub">
                    <span className="ticket__stub-label">{t("predictor.result.stubTrain")}</span>
                    <span className="ticket__stub-number tnum">{HERO_TRAIN_NUMBER}</span>
                    <span className="ticket__stub-rule" aria-hidden="true" />
                    <span className="ticket__stub-label">{t("predictor.result.stubClass")}</span>
                    <span className="ticket__stub-class">{HERO_CLASS}</span>
                  </div>
                  <div className="ticket__main">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="eyebrow">{t("demo2.step7.savedCard")}</p>
                        <p className="mt-1 font-display text-xl leading-tight text-[var(--ink)]">
                          {t("demo2.step8.savePreview")}
                        </p>
                      </div>
                      <DemoBadge compact />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <StatusPill status={{ type: "WL", number: HERO_WL }} />
                      <span className="tag">
                        {t("saved.snapshot")} · {direct.percent}%
                      </span>
                      <span className="tag tag--best">
                        <IconCheck className="h-3 w-3" />
                        {t("demo2.step7.savedCard")}
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="field-label">{t("demo2.step7.linkLabel")}</p>
                      <code className="share-preview mt-2">/?{shareQuery}</code>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="tag tag--you">
                        <IconBookmark className="h-3 w-3" />
                        {t("saved.badge")}
                      </span>
                      <span className="tag tag--best">
                        <IconCheck className="h-3 w-3" />
                        {t("demo2.step7.copied")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {stepIndex === 7 ? (
              <div className="demo-final">
                <div className="card demo-tatkal__count mb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-left">
                    <div>
                      <p className="eyebrow">{t("demo.step5.kicker")}</p>
                      <p className="mt-1 text-xs text-[var(--muted)]">{t("demo.step5.note")}</p>
                    </div>
                    <p
                      className="demo-countdown-value m-0 tnum"
                      role="timer"
                      aria-label={t("tatkal.countdown.aria", { countdown: demoCountdown })}
                    >
                      {demoCountdown}
                    </p>
                  </div>
                </div>

                <div className="demo-summary">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="eyebrow">{t("demo.step6.summaryTitle")}</p>
                    <span className="demo-summary__mark" aria-hidden="true">
                      <IconCheck className="h-5 w-5" />
                    </span>
                  </div>

                  <div className="demo-summary__grid mt-2">
                    <div className="summary-row">
                      <span className="summary-row__label">{t("demo.summary.direct")}</span>
                      <span className="summary-row__value tnum">
                        {t("demo.summary.directValue", { percent: direct.percent })}
                      </span>
                    </div>
                    <div className="summary-row summary-row--good">
                      <span className="summary-row__label">{t("demo.summary.alternate")}</span>
                      <span className="summary-row__value tnum">
                        {t("demo.summary.alternateValue", { percent: kir.percent })}
                      </span>
                    </div>
                    <div className="summary-row summary-row--good">
                      <span className="summary-row__label">{t("demo.summary.split")}</span>
                      <span className="summary-row__value tnum">
                        {t("demo.summary.splitValue", { percent: splitPercent })}
                      </span>
                    </div>
                    <div className="summary-row">
                      <span className="summary-row__label">{t("demo.summary.tatkal")}</span>
                      <span className="summary-row__value">{t("demo.summary.tatkalValue")}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <DemoBadge />
                    <div className="flex flex-wrap gap-2">
                      <Link href="/#predictor" className="btn btn-primary">
                        {t("demo.summary.tryIt")}
                        <IconArrowRight className="h-4 w-4" />
                      </Link>
                      <Link href="/" className="btn btn-secondary">
                        {t("demo.summary.backHome")}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="demo-caption" aria-live="polite" aria-atomic="true">
          <p className="eyebrow">{t(step.kicker)}</p>
          <h2 className="demo-caption__title mt-1">{t(step.title, params)}</h2>
          <p className="demo-caption__text mt-2">{t(step.caption, params)}</p>
        </div>

        <div className="demo-controls" role="group" aria-label={t("demo.controlsAria")}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={goBack}
            disabled={stepIndex === 0}
          >
            <IconChevronLeft className="h-4 w-4" />
            {t("demo.back")}
          </button>
          <button type="button" className="btn btn-primary" onClick={togglePlayback}>
            <PlayIcon className="h-4 w-4" />
            {playLabel}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={goNext}
            disabled={atLast}
          >
            {t("demo.next")}
            <IconChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="demo-progress" role="group" aria-label={t("demo.progressAria")}>
          {STEP_KEYS.map((item, index) => (
            <button
              key={item.kicker}
              type="button"
              className={`demo-dot ${index === stepIndex ? "is-active" : index < stepIndex ? "is-done" : ""}`.trim()}
              aria-label={t("demo.goToStep", { n: index + 1, title: t(item.title, params) })}
              aria-current={index === stepIndex ? "step" : undefined}
              onClick={() => goToStep(index)}
            >
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
