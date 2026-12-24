"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_PREDICTOR_INPUT,
  STATIONS,
  getRoute,
  getTrain,
} from "@/lib/data";
import {
  compareScenarioSnapshots,
  scenarioToForm,
  type ScenarioSnapshot,
} from "@/lib/scenarios";
import {
  chanceLabelText,
  formatRupee,
  statusLabelText,
} from "@/lib/display";
import { useApp } from "./Providers";
import { usePlan } from "./PlanProvider";
import { useStoredScenarios } from "./clientHooks";
import { SectionHeading } from "./SectionHeading";
import { DemoBadge } from "./DemoBadge";
import { StatusPill } from "./StatusPill";
import { EmptyState } from "./EmptyState";
import { IconBookmark, IconCheck, IconCompare, IconTrash } from "./icons";

function savedDateText(createdAt: string, language: "en" | "hi"): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return createdAt;
  return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function scenarioStatusLabel(
  t: ReturnType<typeof useApp>["t"],
  scenario: ScenarioSnapshot,
): string {
  return statusLabelText(
    t,
    scenario.statusType === "RAC"
      ? { type: "RAC", number: scenario.wlNumber }
      : { type: "WL", number: scenario.wlNumber },
  );
}

export function SavedScenarios() {
  const { t, language } = useApp();
  const { loadForm } = usePlan();
  const { scenarios, save, remove, restore } = useStoredScenarios();
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ScenarioSnapshot | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const selectedScenarios = compareIds
    .map((id) => scenarios.find((item) => item.id === id))
    .filter((item): item is ScenarioSnapshot => item !== undefined);
  const [scenarioA, scenarioB] = selectedScenarios;
  const comparison =
    scenarioA && scenarioB ? compareScenarioSnapshots(scenarioA, scenarioB) : null;

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1] ?? "", id].filter(Boolean);
      return [...prev, id];
    });
  };

  const handleLoad = (scenario: ScenarioSnapshot) => {
    loadForm(scenarioToForm(scenario));
  };

  const handleDelete = (id: string) => {
    const removed = remove(id);
    if (!removed) return;
    setCompareIds((prev) => prev.filter((item) => item !== id));
    setToast(removed);
  };

  const handleUndo = () => {
    if (!toast) return;
    const result = restore(toast);
    setToast(null);
    setNotice(
      result.evicted
        ? t("scenario.evicted", { name: result.evicted.name })
        : t("scenario.savedNote"),
    );
  };

  const handleSeed = () => {
    const result = save({
      ...DEFAULT_PREDICTOR_INPUT,
      name: t("saved.seedName"),
      source: "seed",
    });
    setNotice(
      result.evicted
        ? t("scenario.evicted", { name: result.evicted.name })
        : t("scenario.savedNote"),
    );
  };

  return (
    <section id="saved" className="section section--band" aria-labelledby="saved-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionHeading
            id="saved-heading"
            eyebrow={t("saved.eyebrow")}
            title={t("saved.title")}
            description={t("saved.desc")}
          />
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="tag tag--you tnum">
              {t("saved.count", { count: scenarios.length })}
            </span>
            <DemoBadge compact />
          </div>
        </div>

        <p className="saved-privacy mt-4">{t("scenario.privacy")}</p>

        {notice ? (
          <p className="scenario-bar__feedback mt-3" role="status" aria-live="polite">
            {notice}
          </p>
        ) : null}

        {scenarios.length === 0 ? (
          <div className="card saved-empty mt-5">
            <EmptyState title={t("saved.empty.title")} body={t("saved.empty.body")} />
            <button type="button" className="btn btn-primary mt-3" onClick={handleSeed}>
              <IconBookmark className="h-4 w-4" />
              {t("saved.seed")}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="field-help m-0">
                {compareIds.length === 1 ? t("saved.compareHint") : null}
              </p>
              {scenarios.length === 1 ? (
                <button type="button" className="btn btn-secondary" onClick={handleSeed}>
                  <IconBookmark className="h-4 w-4" />
                  {t("saved.seed")}
                </button>
              ) : null}
            </div>

            <ul className="saved-list mt-3" aria-label={t("saved.title")}>
              {scenarios.map((scenario) => {
                const train = scenario.trainNumber ? getTrain(scenario.trainNumber) : undefined;
                const route = train ? getRoute(train.routeId) : undefined;
                const title = train ? `${train.number} ${train.name}` : t("scenario.anyTrain");
                const routeText = route
                  ? `${STATIONS[route.from].name} → ${STATIONS[route.to].name}`
                  : t("predictor.result.routeAny");
                const selected = compareIds.includes(scenario.id);
                const status = scenarioStatusLabel(t, scenario);
                const daysText =
                  scenario.daysLeft === 1
                    ? t("saved.journeyOne")
                    : t("saved.journeyDays", { days: scenario.daysLeft });

                return (
                  <li key={scenario.id}>
                    <article
                      className={`card ticket saved-card ${selected ? "is-compare" : ""}`.trim()}
                    >
                      <div className="ticket__stub">
                        <span className="ticket__stub-label">{t("predictor.result.stubTrain")}</span>
                        <span className="ticket__stub-number tnum">
                          {train ? train.number : t("predictor.result.anyStub")}
                        </span>
                        <span className="ticket__stub-rule" aria-hidden="true" />
                        <span className="ticket__stub-label">{t("predictor.result.stubClass")}</span>
                        <span className="ticket__stub-class">{scenario.classCode}</span>
                      </div>
                      <div className="ticket__main">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="eyebrow">{t("saved.badge")}</p>
                            <h3 className="saved-card__name">{scenario.name}</h3>
                          </div>
                          <DemoBadge compact />
                        </div>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {title} · {routeText}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <StatusPill
                            status={
                              scenario.statusType === "RAC"
                                ? { type: "RAC", number: scenario.wlNumber }
                                : { type: "WL", number: scenario.wlNumber }
                            }
                          />
                          <span className="tag">{scenario.classCode}</span>
                          <span className="tag">{daysText}</span>
                          {scenario.fare !== null ? (
                            <span className="tag tag--you tnum">{formatRupee(scenario.fare)}</span>
                          ) : null}
                        </div>
                        <div className="saved-snapshot mt-3">
                          <span className="field-label">{t("saved.snapshot")}</span>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="saved-snapshot__percent tnum">
                              {scenario.predictedPercent}%
                            </span>
                            <span className="tag">{chanceLabelText(t, scenario.predictedLabel)}</span>
                            <span className="text-sm text-[var(--muted)]">{status}</span>
                          </div>
                        </div>
                        <p className="field-help">
                          {t("saved.savedOn", {
                            date: savedDateText(scenario.createdAt, language),
                          })}
                        </p>
                        <div className="saved-card__actions mt-3">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => handleLoad(scenario)}
                          >
                            {t("saved.load")}
                            <span className="sr-only"> {scenario.name}</span>
                          </button>
                          <button
                            type="button"
                            className={`btn btn-secondary ${selected ? "saved-compare-btn--on" : ""}`.trim()}
                            aria-pressed={selected}
                            onClick={() => toggleCompare(scenario.id)}
                          >
                            {selected ? <IconCheck className="h-4 w-4" /> : <IconCompare className="h-4 w-4" />}
                            {selected ? t("saved.compareSelected") : t("saved.compare")}
                            <span className="sr-only"> {scenario.name}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary saved-delete"
                            onClick={() => handleDelete(scenario.id)}
                          >
                            <IconTrash className="h-4 w-4" />
                            {t("saved.delete")}
                            <span className="sr-only"> {scenario.name}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>

            {scenarioA && scenarioB && comparison ? (
              <section className="card saved-compare mt-5" aria-label={t("saved.compareAria")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-2xl leading-tight text-[var(--ink)]">
                    {t("saved.compareTitle")}
                  </h3>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setCompareIds([])}
                  >
                    {t("saved.clearCompare")}
                  </button>
                </div>
                <div className="saved-compare__grid mt-4">
                  {[scenarioA, scenarioB].map((scenario) => {
                    const train = scenario.trainNumber ? getTrain(scenario.trainNumber) : undefined;
                    const route = train ? getRoute(train.routeId) : undefined;
                    return (
                      <div key={scenario.id} className="saved-compare__side">
                        <p className="field-label">{scenario.name}</p>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {train ? `${train.number} ${train.name}` : t("scenario.anyTrain")}
                          {route
                            ? ` · ${STATIONS[route.from].name} → ${STATIONS[route.to].name}`
                            : ""}
                        </p>
                        <p className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="tag">{scenario.classCode}</span>
                          <span className="tag">{scenarioStatusLabel(t, scenario)}</span>
                          {scenario.fare !== null ? (
                            <span className="tag tag--you tnum">{formatRupee(scenario.fare)}</span>
                          ) : null}
                        </p>
                        <p className="saved-snapshot__percent mt-2 tnum">
                          {scenario.predictedPercent}%
                        </p>
                      </div>
                    );
                  })}
                </div>
                <ul className="saved-compare__deltas mt-4">
                  <li>
                    {comparison.better === "tie"
                      ? t("saved.delta.chanceTie", { aPercent: scenarioA.predictedPercent })
                      : t("saved.delta.chance", {
                          aPercent: scenarioA.predictedPercent,
                          bPercent: scenarioB.predictedPercent,
                          betterName:
                            comparison.better === "b" ? scenarioB.name : scenarioA.name,
                          delta: Math.abs(comparison.percentDelta),
                        })}
                  </li>
                  <li>
                    {comparison.fareDelta === null ||
                    scenarioA.fare === null ||
                    scenarioB.fare === null
                      ? t("saved.delta.fareUnavailable")
                      : comparison.fareDelta === 0
                        ? t("saved.delta.fareTie", {
                            aFare: formatRupee(scenarioA.fare),
                            bFare: formatRupee(scenarioB.fare),
                          })
                        : t("saved.delta.fare", {
                            aFare: formatRupee(scenarioA.fare),
                            bFare: formatRupee(scenarioB.fare),
                            betterName:
                              comparison.fareDelta < 0 ? scenarioB.name : scenarioA.name,
                            delta: formatRupee(Math.abs(comparison.fareDelta)),
                          })}
                  </li>
                  <li>
                    {comparison.better === "tie"
                      ? t("saved.delta.verdictTie")
                      : t("saved.delta.verdict", {
                          name: comparison.better === "b" ? scenarioB.name : scenarioA.name,
                        })}
                  </li>
                </ul>
              </section>
            ) : null}
          </>
        )}

        {toast ? (
          <div className="undo-toast" role="status" aria-live="polite" aria-label={t("saved.undoToastAria")}>
            <span>{t("saved.deleted")}: {toast.name}</span>
            <button type="button" className="btn btn-secondary" onClick={handleUndo}>
              {t("saved.undo")}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
