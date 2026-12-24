"use client";

import {
  STATIONS,
  getAvailableClassesFromStation,
  type ClassCode,
  type StationCode,
  type Train,
} from "@/lib/data";
import {
  arrivalDayTag,
  classText,
  durationText,
  formatRupee,
} from "@/lib/display";
import { timeToMinutes } from "@/lib/split";
import { DemoBadge } from "./DemoBadge";
import { StatusPill } from "./StatusPill";
import { TrackLine } from "./TrackLine";
import { IconArrowRight } from "./icons";
import { useApp } from "./Providers";

interface TrainCardProps {
  train: Train;
  selectedClass: ClassCode;
  onSelectClass: (classCode: ClassCode) => void;
  actionLabel: string;
  onAction: () => void;
  routeOrigin?: StationCode;
  className?: string;
}

export function TrainCard({
  train,
  selectedClass,
  onSelectClass,
  actionLabel,
  onAction,
  routeOrigin,
  className = "",
}: TrainCardProps) {
  const { t } = useApp();
  const firstStop = train.stops[0];
  const lastStop = train.stops[train.stops.length - 1];
  if (!firstStop || !lastStop) return null;

  const from = firstStop.station;
  const to = lastStop.station;
  const fromStation = STATIONS[from];
  const toStation = STATIONS[to];
  const startMinutes = (firstStop.dayOffset ?? 0) * 24 * 60 + timeToMinutes(firstStop.time);
  const endMinutes = (lastStop.dayOffset ?? 0) * 24 * 60 + timeToMinutes(lastStop.time);
  const totalMinutes = endMinutes - startMinutes;
  const availableClasses = getAvailableClassesFromStation(train, from);
  const routeStations = train.stops.map((stop) => ({
    code: stop.station,
    name: STATIONS[stop.station].name,
  }));
  const arrivalTag = arrivalDayTag(t, lastStop.dayOffset ?? 0);
  const boardsOnly =
    routeOrigin !== undefined && routeOrigin !== from
      ? t("train.boardsOnly", { station: from })
      : null;

  return (
    <article className={`card ticket train-card ${className}`.trim()}>
      <div className="ticket__stub">
        <span className="ticket__stub-label">{t("predictor.result.stubTrain")}</span>
        <span className="ticket__stub-number tnum">{train.number}</span>
        <span className="ticket__stub-mark" aria-hidden="true" />
      </div>

      <div className="ticket__main">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div>
            <p className="eyebrow">{train.number}</p>
            <h3 className="font-display text-xl leading-tight text-[var(--ink)] sm:text-2xl">
              {train.name}
            </h3>
          </div>
          <DemoBadge compact />
        </div>

        <div className="train-times mt-4">
          <div className="train-times__stop">
            <span className="train-times__clock tnum">{firstStop.time}</span>
            <span className="train-times__name">{fromStation.name}</span>
            <span className="train-times__code">{fromStation.code}</span>
          </div>
          <div className="train-times__middle" aria-hidden="true">
            <span className="train-times__duration tnum">{durationText(t, totalMinutes)}</span>
            <span className="train-times__rule" />
            <span className="train-times__arrow">
              <IconArrowRight className="h-4 w-4" />
            </span>
          </div>
          <div className="train-times__stop train-times__stop--end">
            <span className="train-times__clock tnum">
              {lastStop.time}
              {arrivalTag ? <small>{arrivalTag}</small> : null}
            </span>
            <span className="train-times__name">{toStation.name}</span>
            <span className="train-times__code">{toStation.code}</span>
          </div>
        </div>

        <TrackLine
          stations={routeStations}
          highlights={{ [from]: "board", [to]: "dest" }}
          label={t("train.routeAria", {
            number: train.number,
            from: fromStation.name,
            to: toStation.name,
          })}
          className="mt-4"
        />

        {boardsOnly ? <p className="inline-note mt-3">{boardsOnly}</p> : null}
        {train.noteKey === "fastChangingStatus" ? (
          <p className="inline-note mt-3">{t("train.fastChanging")}</p>
        ) : null}

        <div className="mt-4">
          <p className="field-label">{t("train.classesFrom", { station: fromStation.code })}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {availableClasses.map(({ classCode, offer }) => {
              const selected = classCode === selectedClass;
              return (
                <button
                  key={classCode}
                  type="button"
                  className={`class-chip ${selected ? "class-chip--selected" : ""}`.trim()}
                  aria-pressed={selected}
                  title={classText(t, classCode)}
                  onClick={() => onSelectClass(classCode)}
                >
                  <span className="class-chip__code">{classCode}</span>
                  <span className="sr-only"> — {classText(t, classCode)}</span>
                  <span className="class-chip__fare tnum">{formatRupee(offer.fare)}</span>
                  <StatusPill status={offer.status} />
                  <span className="sr-only">. {t("train.class.selectAction")}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button type="button" className="btn btn-secondary mt-4 w-full sm:w-auto" onClick={onAction}>
          {actionLabel}
          <IconArrowRight className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}
