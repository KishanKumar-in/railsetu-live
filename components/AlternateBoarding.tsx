"use client";

import { useMemo, useRef, useState } from "react";
import {
  HERO_DAYS_LEFT,
  ROUTES,
  STATIONS,
  TRAINS,
  classCodesForTrain,
  getRoute,
  getTrain,
  getTrainOrThrow,
  type BookingStatus,
  type ClassCode,
  type FullRouteId,
} from "@/lib/data";
import { getAlternateRows, type AlternateRow } from "@/lib/alternate";
import {
  chanceLabelText,
  classText,
  formatRupee,
} from "@/lib/display";
import { useApp } from "./Providers";
import { SectionHeading } from "./SectionHeading";
import { RoutePicker } from "./RoutePicker";
import { TrainCard } from "./TrainCard";
import { StatusPill } from "./StatusPill";
import { EmptyState } from "./EmptyState";
import { IconArrowRight, IconInfo, IconSpark } from "./icons";

function initialClassForTrain(trainNumber: string, preferred: ClassCode): ClassCode {
  const train = getTrain(trainNumber);
  if (!train) return preferred;
  const classes = classCodesForTrain(train);
  if (classes.includes(preferred)) return preferred;
  if (classes.includes("3A")) return "3A";
  return classes[0] ?? preferred;
}

function firstTrainForRoute(routeId: FullRouteId): string {
  return TRAINS.find((train) => train.routeId === routeId)?.number ?? "15934";
}

function statusTransitionText(
  t: ReturnType<typeof useApp>["t"],
  originStatus: BookingStatus,
  rowStatus: BookingStatus,
): string | null {
  if (originStatus.type === "WL" && rowStatus.type === "WL") {
    return t("alternate.delta", { from: originStatus.number, to: rowStatus.number });
  }
  if (originStatus.type === "WL" && rowStatus.type === "REGRET") {
    return t("alternate.deltaRegret", { from: originStatus.number });
  }
  if (originStatus.type === "REGRET" && rowStatus.type === "WL") {
    return t("alternate.deltaFromRegret", { to: rowStatus.number });
  }
  if (originStatus.type === "WL" && rowStatus.type === "AVL") {
    return t("alternate.deltaAvl", { from: originStatus.number });
  }
  return null;
}

export function AlternateBoarding() {
  const { t } = useApp();
  const [routeId, setRouteId] = useState<FullRouteId>("nna-dmv");
  const [trainNumber, setTrainNumber] = useState("15934");
  const [classCode, setClassCode] = useState<ClassCode>("3A");
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const route = getRoute(routeId);
  const train = getTrain(trainNumber) ?? getTrainOrThrow(firstTrainForRoute(routeId));
  const availableClasses = useMemo(() => classCodesForTrain(train), [train]);

  const handleRouteChange = (nextRouteId: FullRouteId) => {
    setRouteId(nextRouteId);
    const nextTrain = firstTrainForRoute(nextRouteId);
    setTrainNumber(nextTrain);
    setClassCode(initialClassForTrain(nextTrain, classCode));
  };

  const handleTrainChange = (nextTrainNumber: string) => {
    setTrainNumber(nextTrainNumber);
    setClassCode(initialClassForTrain(nextTrainNumber, classCode));
  };

  const rows = useMemo<AlternateRow[]>(
    () =>
      getAlternateRows(train, classCode, {
        daysLeft: HERO_DAYS_LEFT,
        quota: "GN",
        season: "normal",
      }),
    [classCode, train],
  );

  const originRow = rows.find((row) => row.station === route.from);

  // Rank by predicted chance, breaking ties by distance from the traveller's station.
  const ranked = [...rows].sort(
    (a, b) =>
      b.chance.percent - a.chance.percent ||
      (a.distance ?? Number.MAX_SAFE_INTEGER) - (b.distance ?? Number.MAX_SAFE_INTEGER) ||
      a.order - b.order,
  );
  const bestRow = ranked[0];
  const others = ranked.filter((row) => row.station !== route.from);
  const displayRows = originRow ? [originRow, ...others] : others;

  const scrollToResults = () => {
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultsRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <section id="alternate" className="section" aria-labelledby="alternate-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading
          id="alternate-heading"
          eyebrow={t("alternate.eyebrow")}
          title={t("alternate.title")}
          description={t("alternate.desc")}
        />

        <div className="card alt-controls mt-8" role="group" aria-label={t("alternate.controls.aria")}>
          <div className="grid gap-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)_minmax(0,1.25fr)] md:items-start">
            <RoutePicker
              mode="route-train"
              idPrefix="alt"
              routeId={routeId}
              trainNumber={train.number}
              routes={ROUTES}
              onRouteChange={handleRouteChange}
              onTrainChange={handleTrainChange}
              routeLabel={t("alternate.route.label")}
              trainLabel={t("alternate.train.label")}
            />

            <div>
              <span id="alt-class-label" className="field-label">
                {t("alternate.class.label")}
              </span>
              <div
                className="mt-2 flex flex-wrap gap-2"
                role="group"
                aria-labelledby="alt-class-label"
              >
                {availableClasses.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`choice-chip ${classCode === code ? "is-selected" : ""}`.trim()}
                    aria-pressed={classCode === code}
                    title={classText(t, code)}
                    onClick={() => setClassCode(code)}
                  >
                    {code}
                    <span className="sr-only"> — {classText(t, code)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="alt-layout mt-6">
          <div className="alt-side">
            <TrainCard
              train={train}
              selectedClass={classCode}
              onSelectClass={setClassCode}
              actionLabel={t("alternate.trainCard.action")}
              onAction={scrollToResults}
              routeOrigin={route.from}
            />
          </div>

          <div className="alt-main" ref={resultsRef}>
            <div className="alt-results-head">
              <div>
                <h3 className="font-display text-2xl leading-tight text-[var(--ink)]">
                  {t("alternate.results.title")}
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {t("alternate.results.caption")}
                </p>
              </div>
              <IconInfo className="hidden h-5 w-5 shrink-0 text-[var(--muted)] sm:block" />
            </div>

            {displayRows.length === 0 ? (
              <div className="card mt-4 p-5">
                <EmptyState
                  title={t("alternate.empty.title")}
                  body={t("alternate.empty.body")}
                />
              </div>
            ) : (
              <ul className="alt-list mt-4" aria-label={t("alternate.results.aria")}>
                {displayRows.map((row) => {
                  const station = STATIONS[row.station];
                  const isOrigin = row.station === route.from;
                  const isBest = bestRow?.station === row.station;
                  const delta = originRow
                    ? row.chance.percent - originRow.chance.percent
                    : null;
                  const deltaSign = delta === null ? "" : delta > 0 ? "+" : delta < 0 ? "−" : "";
                  const deltaAbs = delta === null ? 0 : Math.abs(delta);
                  const deltaTone = delta === null ? "neutral" : delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral";
                  const transition =
                    originRow && !isOrigin
                      ? statusTransitionText(t, originRow.status, row.status)
                      : null;

                  return (
                    <li
                      key={row.station}
                      className={`alt-row ${isBest ? "alt-row--best" : ""} ${
                        isOrigin ? "alt-row--you" : ""
                      }`.trim()}
                    >
                      <div className="alt-row__station">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="alt-row__name">{station.name}</span>
                          <span className="alt-row__code">{station.code}</span>
                          {isOrigin ? (
                            <span className="tag tag--you">{t("alternate.you")}</span>
                          ) : null}
                          {isBest ? (
                            <span className="tag tag--best">
                              <IconSpark className="h-3.5 w-3.5" />
                              {t("alternate.best")}
                            </span>
                          ) : null}
                        </div>
                        <p className="alt-row__meta">
                          {row.distance !== null ? (
                            <span>{t("alternate.distance", { km: row.distance })}</span>
                          ) : null}
                          <span>{t("alternate.departs", { time: row.departureTime })}</span>
                          <span>
                            {t("alternate.fare")}:{" "}
                            <span className="tnum font-semibold text-[var(--ink)]">
                              {formatRupee(row.fare)}
                            </span>
                          </span>
                        </p>
                      </div>

                      <div className="alt-row__status">
                        <StatusPill status={row.status} />
                        {transition ? (
                          <span className="alt-row__transition">{transition}</span>
                        ) : null}
                      </div>

                      <div className="alt-row__chance">
                        <div className="alt-row__score">
                          <span className="alt-row__percent tnum">{row.chance.percent}%</span>
                          <span className="alt-row__chancelabel">
                            {chanceLabelText(t, row.chance.label)}
                          </span>
                        </div>
                        {delta !== null && !isOrigin ? (
                          <span className={`delta-badge delta-badge--${deltaTone}`}>
                            {t("alternate.deltaChance", {
                              sign: deltaSign,
                              delta: deltaAbs,
                            })}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <aside className="why-box mt-4">
              <IconArrowRight className="hidden h-5 w-5 shrink-0 text-[var(--primary)] sm:block" />
              <div>
                <h3 className="why-box__title">{t("alternate.why.title")}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  {t("alternate.why.body")}
                </p>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
