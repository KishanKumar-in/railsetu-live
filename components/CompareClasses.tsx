"use client";

import { useState } from "react";
import {
  FULL_TRAIN_GROUPS,
  STATIONS,
  classCodesForTrain,
  getAvailableClassesFromStation,
  getRoute,
  getTrain,
  getTrainOrThrow,
  type QuotaCode,
  type Season,
  type StationCode,
  type Train,
} from "@/lib/data";
import {
  bestChanceRow,
  bestValueRow,
  buildCompareRows,
  compareDelta,
  isBookable,
  sortCompareRows,
  type CompareRow,
  type CompareSort,
} from "@/lib/compare";
import { chanceLabelText, classText, formatRupee, statusLabelText } from "@/lib/display";
import type { I18nKey } from "@/lib/i18n";
import type { ScenarioForm } from "@/lib/scenarios";
import { useApp } from "./Providers";
import { usePlan } from "./PlanProvider";
import { SectionHeading } from "./SectionHeading";
import { RoutePicker } from "./RoutePicker";
import { ScenarioBar } from "./ScenarioBar";
import { StatusPill } from "./StatusPill";
import { EmptyState } from "./EmptyState";
import { DemoBadge } from "./DemoBadge";
import { IconArrowRight, IconRoute, IconSplit } from "./icons";

const SORTS: CompareSort[] = ["chance", "fare", "value"];
const SORT_KEYS: Record<CompareSort, I18nKey> = {
  chance: "compare.sort.chance",
  fare: "compare.sort.fare",
  value: "compare.sort.value",
};
const QUOTA_CODES: QuotaCode[] = ["GN", "TQ", "PT", "LD", "SS"];
const SEASONS: Season[] = ["normal", "festival", "summer"];

function stationOptionsForTrain(train: Train): StationCode[] {
  return train.stops
    .map((stop) => stop.station)
    .filter((station) => getAvailableClassesFromStation(train, station).length > 0);
}

function defaultStationForTrain(train: Train): StationCode {
  const options = stationOptionsForTrain(train);
  const origin = getRoute(train.routeId).from;
  if (options.includes(origin)) return origin;
  return options[0] ?? train.stops[0]?.station ?? "NNA";
}

export function CompareClasses() {
  const { t } = useApp();
  const { form, updateForm } = usePlan();
  const train = getTrain(form.trainNumber) ?? getTrainOrThrow("15934");
  const stationOptions = stationOptionsForTrain(train);
  const defaultStation = defaultStationForTrain(train);

  const [prevTrainNumber, setPrevTrainNumber] = useState(train.number);
  const [selectedStation, setSelectedStation] = useState<StationCode>(defaultStation);
  if (prevTrainNumber !== train.number) {
    setPrevTrainNumber(train.number);
    setSelectedStation(defaultStation);
  }
  const activeStation = stationOptions.includes(selectedStation) ? selectedStation : defaultStation;
  const [sort, setSort] = useState<CompareSort>("chance");

  const rows = buildCompareRows(train, activeStation, {
    daysLeft: form.daysLeft,
    quota: form.quota,
    routeType: form.routeType,
    season: form.season,
  });
  const ordered = sortCompareRows(rows, sort);
  const bestChance = bestChanceRow(rows);
  const bestValue = bestValueRow(rows);
  const baseline = rows.find((row) => row.classCode === form.classCode) ?? null;

  const handleTrainChange = (value: string) => {
    const next = getTrain(value);
    if (!next) return;
    const offered = classCodesForTrain(next);
    const nextClass = offered.includes(form.classCode)
      ? form.classCode
      : offered.includes("3A")
        ? "3A"
        : (offered[0] ?? form.classCode);
    updateForm({ trainNumber: value, classCode: nextClass, routeType: getRoute(next.routeId).type });
  };

  const handleDaysChange = (raw: string) => {
    if (raw.trim() === "") return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      updateForm({ daysLeft: Math.min(30, Math.max(0, Math.round(parsed))) });
    }
  };

  const chanceCell = (row: CompareRow): string => {
    if (row.status.type === "AVL") return t("common.confirmed");
    if (row.status.type === "REGRET") return t("compare.cannotBook");
    return `${row.chance.percent}%`;
  };

  const rowVerdict = (row: CompareRow): string => {
    if (row.status.type === "AVL") return t("compare.verdict.available");
    if (row.status.type === "REGRET") return t("compare.verdict.regret");
    return t("compare.verdict.chance", {
      label: chanceLabelText(t, row.chance.label),
      percent: row.chance.percent,
    });
  };

  const baseChance = (row: CompareRow): string => {
    if (row.status.type === "AVL") return t("common.confirmed");
    if (row.status.type === "REGRET") return t("compare.cannotBook");
    return `${row.chance.percent}%`;
  };

  const farePhrase = (from: CompareRow, to: CompareRow): string => {
    const diff = to.fare - from.fare;
    if (diff > 0) return t("compare.fare.more", { amount: formatRupee(diff) });
    if (diff < 0) return t("compare.fare.less", { amount: formatRupee(-diff) });
    return t("compare.fare.same");
  };

  let summaryText: string | null = null;
  if (bestChance && bestValue) {
    if (!baseline) {
      summaryText = t("compare.summary.noBaseline", {
        bestChanceClass: bestChance.classCode,
        bestChancePercent: bestChance.chance.percent,
        bestValueClass: bestValue.classCode,
      });
    } else if (
      bestChance.classCode === baseline.classCode &&
      bestValue.classCode === baseline.classCode
    ) {
      summaryText = t("compare.summary.baselineBest", { classCode: baseline.classCode });
    } else if (bestValue.classCode === baseline.classCode) {
      summaryText = t("compare.summary.bestValueBaseline", {
        classCode: baseline.classCode,
        bestChanceClass: bestChance.classCode,
        bestChancePercent: bestChance.chance.percent,
        farePhrase: farePhrase(baseline, bestChance),
      });
    } else if (bestChance.classCode === baseline.classCode) {
      summaryText = t("compare.summary.bestChanceBaseline", {
        classCode: baseline.classCode,
        bestValueClass: bestValue.classCode,
        farePhrase: farePhrase(baseline, bestValue),
      });
    } else {
      summaryText = t("compare.summary.bestChanceOther", {
        bestChanceClass: bestChance.classCode,
        bestChancePercent: bestChance.chance.percent,
        farePhrase: farePhrase(baseline, bestChance),
        bestValueClass: bestValue.classCode,
      });
    }
  }

  const deltaLines =
    baseline === null
      ? []
      : rows
          .filter((row) => row.classCode !== baseline.classCode)
          .map((row) => {
            const delta = compareDelta(baseline, row);
            const fareSign = delta.fareDelta > 0 ? "+" : delta.fareDelta < 0 ? "−" : "";
            const directionKey: I18nKey =
              delta.direction === "better"
                ? "compare.direction.better"
                : delta.direction === "worse"
                  ? "compare.direction.worse"
                  : "compare.direction.same";
            return t("compare.deltaLine", {
              classCode: row.classCode,
              fareSign,
              fareDelta: formatRupee(Math.abs(delta.fareDelta)),
              rowStatus: statusLabelText(t, row.status),
              direction: t(directionKey),
              baseStatus: statusLabelText(t, baseline.status),
              baseChance: baseChance(baseline),
            });
          });

  const applyRowToPredictor = (row: CompareRow) => {
    if (row.status.type === "REGRET") return;
    const patch: Partial<ScenarioForm> = { classCode: row.classCode };
    if (row.status.type === "WL" || row.status.type === "RAC") {
      patch.statusType = row.status.type;
      patch.wlNumber = row.status.number;
    }
    updateForm(patch);
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      const target =
        document.getElementById("predictor-result") ?? document.getElementById("predictor");
      target?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    }, 60);
  };

  const stationInfo = STATIONS[activeStation];
  const showBelowSixty = bestChance !== null && bestChance.chance.percent < 60;

  return (
    <section id="compare" className="section" aria-labelledby="compare-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading
          id="compare-heading"
          eyebrow={t("compare.eyebrow")}
          title={t("compare.title")}
          description={t("compare.desc")}
        />

        <div className="card compare-controls mt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="field-help m-0">{t("compare.usingNote")}</p>
            <DemoBadge compact />
          </div>
          <div className="compare-controls__grid mt-4">
            <RoutePicker
              mode="train"
              idPrefix="compare"
              trainNumber={train.number}
              trainGroups={FULL_TRAIN_GROUPS}
              onTrainChange={handleTrainChange}
              trainLabel={t("compare.train.label")}
            />
            <div>
              <label htmlFor="compare-station" className="field-label">
                {t("compare.station.label")}
              </label>
              <select
                id="compare-station"
                className="input mt-2 w-full"
                value={activeStation}
                onChange={(event) => setSelectedStation(event.target.value as StationCode)}
              >
                {stationOptions.map((code) => (
                  <option key={code} value={code}>
                    {STATIONS[code].name} ({code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="compare-days" className="field-label">
                {t("compare.days.label")}
              </label>
              <input
                id="compare-days"
                className="input tnum mt-2 w-full"
                type="number"
                inputMode="numeric"
                min={0}
                max={30}
                step={1}
                value={form.daysLeft}
                onChange={(event) => handleDaysChange(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="compare-quota" className="field-label">
                {t("compare.quota.label")}
              </label>
              <select
                id="compare-quota"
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
              <label htmlFor="compare-season" className="field-label">
                {t("compare.season.label")}
              </label>
              <select
                id="compare-season"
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

          <div className="compare-sort mt-4">
            <span id="compare-sort-label" className="field-label">
              {t("compare.sort.label")}
            </span>
            <div
              className="segmented mt-2 sm:mt-0"
              role="group"
              aria-labelledby="compare-sort-label"
            >
              {SORTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`segmented__btn ${sort === item ? "is-active" : ""}`.trim()}
                  aria-pressed={sort === item}
                  onClick={() => setSort(item)}
                >
                  {t(SORT_KEYS[item])}
                </button>
              ))}
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="card mt-5 p-5">
            <EmptyState title={t("compare.empty.title")} body={t("compare.empty.body")} />
          </div>
        ) : (
          <div className="card compare-card mt-5">
            <div className="compare-summary">
              {summaryText ? <p className="compare-summary__text">{summaryText}</p> : null}
              {deltaLines.length > 0 ? (
                <ul className="compare-deltas">
                  {deltaLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
              {showBelowSixty ? (
                <div className="compare-links">
                  <p>{t("compare.links.becauseBestBelow")}</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <a href="#alternate" className="next-step-link">
                      <IconRoute className="h-4 w-4 shrink-0" />
                      <span>{t("compare.links.alternate")}</span>
                      <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                    </a>
                    <a href="#split" className="next-step-link">
                      <IconSplit className="h-4 w-4 shrink-0" />
                      <span>{t("compare.links.split")}</span>
                      <IconArrowRight className="ml-auto h-4 w-4 shrink-0" />
                    </a>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="compare-table-wrap">
              <table
                className="compare-table"
                aria-label={t("compare.table.aria", {
                  train: `${train.number} ${train.name}`,
                  station: stationInfo.name,
                })}
              >
                <thead>
                  <tr>
                    <th scope="col">{t("compare.col.class")}</th>
                    <th scope="col">{t("compare.col.fare")}</th>
                    <th scope="col">{t("compare.col.status")}</th>
                    <th scope="col">{t("compare.col.chance")}</th>
                    <th scope="col">{t("compare.col.movement")}</th>
                    <th scope="col">{t("compare.col.value")}</th>
                    <th scope="col">{t("compare.col.action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {ordered.map((row) => {
                    const isBestChance = bestChance?.classCode === row.classCode;
                    const isBestValue = bestValue?.classCode === row.classCode;
                    const bookable = isBookable(row);
                    const isAvail = row.status.type === "AVL";
                    const useLabel =
                      row.status.type === "REGRET"
                        ? t("compare.useDisabled")
                        : isAvail
                          ? t("compare.useClass", { classCode: row.classCode })
                          : t("compare.use");
                    return (
                      <tr
                        key={row.classCode}
                        className={`${isBestChance || isBestValue ? "is-highlight" : ""} ${
                          row.status.type === "REGRET" ? "is-regret" : ""
                        }`.trim()}
                      >
                        <th scope="row" data-label={t("compare.col.class")}>
                          <div className="compare-class">
                            <span className="compare-class__code">{row.classCode}</span>
                            <span className="compare-class__name">{classText(t, row.classCode)}</span>
                          </div>
                          {isBestChance || isBestValue ? (
                            <div className="compare-tags">
                              {isBestChance ? (
                                <span className="tag tag--best">{t("compare.tag.bestChance")}</span>
                              ) : null}
                              {isBestValue ? (
                                <span className="tag tag--value">{t("compare.tag.bestValue")}</span>
                              ) : null}
                            </div>
                          ) : null}
                          <p className="compare-row-verdict">{rowVerdict(row)}</p>
                        </th>
                        <td data-label={t("compare.col.fare")}>
                          <div className="compare-cell tnum">{formatRupee(row.fare)}</div>
                        </td>
                        <td data-label={t("compare.col.status")}>
                          <div className="compare-cell">
                            <StatusPill status={row.status} />
                          </div>
                        </td>
                        <td data-label={t("compare.col.chance")}>
                          <div className="compare-cell">
                            <strong className="compare-chance">{chanceCell(row)}</strong>
                            {row.status.type === "WL" || row.status.type === "RAC" ? (
                              <span className="compare-chance__label">
                                {chanceLabelText(t, row.chance.label)}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td data-label={t("compare.col.movement")}>
                          <div className="compare-cell tnum">
                            {row.movementPerDay === null
                              ? "—"
                              : t("compare.movement.perDay", { n: row.movementPerDay })}
                          </div>
                        </td>
                        <td data-label={t("compare.col.value")}>
                          <div className="compare-cell tnum">
                            {row.status.type === "REGRET"
                              ? "—"
                              : t("compare.valueScore", { score: row.valueScore.toFixed(1) })}
                          </div>
                        </td>
                        <td data-label={t("compare.col.action")}>
                          <div className="compare-cell compare-cell--action">
                            <button
                              type="button"
                              className="btn btn-secondary compare-use-btn"
                              disabled={!bookable}
                              title={isAvail ? t("compare.useClassHint") : undefined}
                              aria-label={
                                isAvail
                                  ? `${useLabel}. ${t("compare.useClassHint")}`
                                  : useLabel
                              }
                              onClick={() => applyRowToPredictor(row)}
                            >
                              {useLabel}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ScenarioBar source="compare" className="mt-4" />
          </div>
        )}
      </div>
    </section>
  );
}
