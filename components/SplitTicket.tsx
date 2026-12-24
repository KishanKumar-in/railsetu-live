"use client";

import { useMemo, useState } from "react";
import {
  ROUTES,
  STATIONS,
  getRoute,
  type FullRouteId,
  type StationCode,
} from "@/lib/data";
import {
  SPLIT_BLUEPRINTS,
  getSplitComparison,
  getSplitItineraries,
  type SplitItinerary,
  type SplitLeg,
  type SplitPreference,
} from "@/lib/split";
import {
  arrivalDayTag,
  chanceLabelText,
  durationText,
  formatRupee,
  statusLabelText,
} from "@/lib/display";
import type { ScenarioForm } from "@/lib/scenarios";
import type { I18nKey } from "@/lib/i18n";
import { useApp } from "./Providers";
import { SectionHeading } from "./SectionHeading";
import { RoutePicker } from "./RoutePicker";
import { ScenarioBar } from "./ScenarioBar";
import { DemoBadge } from "./DemoBadge";
import { StatusPill } from "./StatusPill";
import { TrackLine } from "./TrackLine";
import { EmptyState } from "./EmptyState";
import {
  IconAlert,
  IconCheck,
  IconClock,
  IconInfo,
  IconSpark,
  IconSplit,
} from "./icons";

const PREFERENCES: SplitPreference[] = ["cheapest", "comfort", "fastest"];

const PREFERENCE_KEYS: Record<SplitPreference, I18nKey> = {
  cheapest: "split.pref.cheapest",
  comfort: "split.pref.comfort",
  fastest: "split.pref.fastest",
};

const REASON_KEYS: Record<SplitPreference, I18nKey> = {
  cheapest: "split.reason.cheapest",
  comfort: "split.reason.comfort",
  fastest: "split.reason.fastest",
};

const CONFIRMED_REASON_KEYS: Record<SplitPreference, I18nKey> = {
  cheapest: "split.reason.confirmed.cheapest",
  comfort: "split.reason.confirmed.comfort",
  fastest: "split.reason.confirmed.fastest",
};

function statusNumber(status: SplitLeg["status"]): number {
  return status.type === "WL" || status.type === "RAC" ? status.number : 0;
}

function SplitLegStub({ leg, label }: { leg: SplitLeg; label: string }) {
  const { t } = useApp();
  const fromStation = STATIONS[leg.from];
  const toStation = STATIONS[leg.to];
  const arrivalTag = arrivalDayTag(t, leg.arrivalDayOffset);

  return (
    <div className="card ticket split-leg">
      <div className="ticket__stub">
        <span className="ticket__stub-label">{label}</span>
        <span className="ticket__stub-number tnum">{leg.train.number}</span>
        <span className="ticket__stub-class">{leg.classCode}</span>
      </div>
      <div className="ticket__main">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div>
            <p className="font-semibold leading-snug text-[var(--ink)]">
              {fromStation.name} → {toStation.name}
            </p>
            <p className="mt-0.5 text-sm text-[var(--muted)]">
              {leg.train.number} {leg.train.name}
            </p>
          </div>
          <StatusPill status={leg.status} />
        </div>

        <div className="split-leg__times mt-3">
          <span>{t("split.dep", { time: leg.departureTime })}</span>
          <span className="tnum">{durationText(t, leg.durationMinutes)}</span>
          <span>
            {t("split.arr", { time: leg.arrivalTime })}
            {arrivalTag ? ` ${arrivalTag}` : null}
          </span>
        </div>

        <TrackLine
          stations={[
            { code: leg.from, name: fromStation.name },
            { code: leg.to, name: toStation.name },
          ]}
          highlights={{ [leg.from]: "board", [leg.to]: "dest" }}
          label={t("train.routeAria", {
            number: leg.train.number,
            from: fromStation.name,
            to: toStation.name,
          })}
          className="mt-3"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <span className="text-[var(--muted)]">
            {t("alternate.fare")}:{" "}
            <span className="tnum font-semibold text-[var(--ink)]">{formatRupee(leg.fare)}</span>
          </span>
          <span className="text-[var(--muted)]">
            {t("alternate.chance")}:{" "}
            <span className="tnum font-semibold text-[var(--ink)]">{leg.chance.percent}%</span>{" "}
            · {chanceLabelText(t, leg.chance.label)}
          </span>
        </div>
      </div>
    </div>
  );
}

function ItineraryCard({
  itinerary,
  index,
  preference,
}: {
  itinerary: SplitItinerary;
  index: number;
  preference: SplitPreference;
}) {
  const { t } = useApp();
  const recommended = index === 0;
  const optionId = itinerary.id;
  const title = t(`split.option.${optionId}.title` as I18nKey);
  const tag = t(`split.option.${optionId}.tag` as I18nKey);
  const connectionStation = STATIONS[itinerary.connectionStation];
  const arrivalTag = arrivalDayTag(t, itinerary.arrivalDayOffset);
  const worstNumber = statusNumber(itinerary.worstStatus);
  const allConfirmed = itinerary.worstStatus.type === "AVL";
  const reason = t(allConfirmed ? CONFIRMED_REASON_KEYS[preference] : REASON_KEYS[preference], {
    fare: formatRupee(itinerary.totalFare),
    wl: worstNumber || "—",
    arrival: itinerary.arrivalTime,
  });

  const allStops: { code: StationCode; name: string }[] = [
    { code: itinerary.firstLeg.from, name: STATIONS[itinerary.firstLeg.from].name },
    { code: itinerary.connectionStation, name: connectionStation.name },
    { code: itinerary.secondLeg.to, name: STATIONS[itinerary.secondLeg.to].name },
  ];
  const highlights: Partial<Record<string, "board" | "dest" | "best">> = {
    [itinerary.firstLeg.from]: "board",
    [itinerary.connectionStation]: "best",
    [itinerary.secondLeg.to]: "dest",
  };

  return (
    <li>
      <article
        className={`card split-card ${recommended ? "split-card--recommended" : ""}`.trim()}
        aria-label={`${t("split.option", { n: index + 1 })}: ${title}`}
      >
        <div className="split-card__head">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow">{t("split.option", { n: index + 1 })}</span>
              {recommended ? (
                <span className="tag tag--best">
                  <IconSpark className="h-3.5 w-3.5" />
                  {t("split.recommended")}
                </span>
              ) : null}
              <DemoBadge compact />
            </div>
            <h3 className="mt-1.5 font-display text-2xl leading-tight text-[var(--ink)]">
              {title}
            </h3>
            <p className="mt-1 text-sm text-[var(--muted)]">{tag}</p>
          </div>
          <div className="split-card__price">
            <span className="field-label">{t("split.total")}</span>
            <span className="split-card__fare tnum">{formatRupee(itinerary.totalFare)}</span>
          </div>
        </div>

        {recommended ? (
          <p className="split-reason">
            <IconCheck className="h-4 w-4 shrink-0" />
            <span>{reason}</span>
          </p>
        ) : null}

        <dl className="split-stats">
          <div>
            <dt>{t("split.totalTime")}</dt>
            <dd className="tnum">{durationText(t, itinerary.totalMinutes)}</dd>
          </div>
          <div>
            <dt>{t("split.arrival")}</dt>
            <dd>
              <span className="tnum">{itinerary.arrivalTime}</span>{" "}
              <span className="text-[var(--muted)]">
                {arrivalTag ?? t("split.sameDay")}
              </span>
            </dd>
          </div>
          <div>
            <dt>{t("split.overall")}</dt>
            <dd className="split-stats__status">
              <StatusPill status={itinerary.worstStatus} />
              <span className="text-sm text-[var(--muted)]">
                {allConfirmed
                  ? t("split.bothConfirmed")
                  : t("split.worstChance", { percent: itinerary.worstPercent })}
              </span>
            </dd>
          </div>
        </dl>

        <TrackLine
          stations={allStops}
          highlights={highlights}
          label={t("train.routeAria", {
            number: `${itinerary.firstLeg.train.number} + ${itinerary.secondLeg.train.number}`,
            from: STATIONS[itinerary.firstLeg.from].name,
            to: STATIONS[itinerary.secondLeg.to].name,
          })}
          className="mt-5"
        />

        <ol className="split-legs mt-4" aria-label={t("split.legs")}>
          <li>
            <SplitLegStub leg={itinerary.firstLeg} label={t("split.leg1")} />
          </li>
          <li className={`split-connection ${itinerary.hasShortLayover ? "split-connection--warn" : ""}`.trim()}>
            <span className="split-connection__rail" aria-hidden="true" />
            <div className="split-connection__body">
              <span className="split-connection__icon" aria-hidden="true">
                {itinerary.hasShortLayover ? (
                  <IconAlert className="h-4 w-4" />
                ) : (
                  <IconClock className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[var(--ink)]">
                  {t("split.connectAt", { station: connectionStation.name })}
                </p>
                <p className="text-sm text-[var(--muted)]">
                  {itinerary.hasShortLayover
                    ? t("split.layoverShort", {
                        station: connectionStation.code,
                        minutes: itinerary.layoverMinutes,
                      })
                    : `${t("split.layover", {
                        station: connectionStation.code,
                        minutes: itinerary.layoverMinutes,
                      })} · ${t("split.layoverOk")}`}
                </p>
              </div>
            </div>
          </li>
          <li>
            <SplitLegStub leg={itinerary.secondLeg} label={t("split.leg2")} />
          </li>
        </ol>
      </article>
    </li>
  );
}

export function SplitTicket() {
  const { t } = useApp();
  const splitRoutes = useMemo(
    () => ROUTES.filter((route) => SPLIT_BLUEPRINTS.some((blueprint) => blueprint.routeId === route.id)),
    [],
  );
  const [routeId, setRouteId] = useState<FullRouteId>("nna-dmv");
  const [preference, setPreference] = useState<SplitPreference>("cheapest");

  const itineraries = useMemo(
    () => getSplitItineraries(routeId, preference),
    [routeId, preference],
  );
  const itinerariesForScenario = useMemo(
    () => getSplitItineraries(routeId, "cheapest"),
    [routeId],
  );
  const comparison = useMemo(() => getSplitComparison(routeId), [routeId]);

  const splitStatusText = (status: SplitItinerary["worstStatus"]): string =>
    status.type === "AVL" ? t("common.confirmed") : statusLabelText(t, status);

  const splitWorstLeg = comparison
    ? comparison.split.worstLeg === "first"
      ? comparison.split.firstLeg
      : comparison.split.secondLeg
    : null;
  const compareText = comparison
    ? t("split.compare", {
        directClass: comparison.direct.classCode,
        fare: formatRupee(comparison.direct.fare),
        directStatus: splitStatusText(comparison.direct.status),
        percent: comparison.direct.chance.percent,
        splitClass: splitWorstLeg?.classCode ?? comparison.split.secondLeg.classCode,
        splitFare: formatRupee(comparison.split.totalFare),
        splitStatus: splitStatusText(comparison.split.worstStatus),
        splitPercent: comparison.split.worstPercent,
      })
    : null;

  const scenarioItinerary = itinerariesForScenario[0] ?? null;
  const scenarioLeg =
    scenarioItinerary && scenarioItinerary.worstStatus.type !== "AVL"
      ? scenarioItinerary.secondLeg
      : null;
  const splitScenarioForm: ScenarioForm | null =
    scenarioItinerary && scenarioLeg && (scenarioLeg.status.type === "WL" || scenarioLeg.status.type === "RAC")
      ? {
          trainNumber: scenarioLeg.train.number,
          classCode: scenarioLeg.classCode,
          statusType: scenarioLeg.status.type,
          wlNumber: scenarioLeg.status.number,
          daysLeft: 4,
          quota: "GN",
          routeType: getRoute(routeId).type,
          season: "normal",
        }
      : null;
  const splitSuggestedName =
    scenarioItinerary && scenarioLeg && splitScenarioForm
      ? t("scenario.splitName", {
          station: STATIONS[scenarioItinerary.connectionStation].name,
          train: scenarioLeg.train.number,
          classCode: scenarioLeg.classCode,
          status: `${splitScenarioForm.statusType}${splitScenarioForm.wlNumber}`,
        })
      : undefined;

  return (
    <section id="split" className="section" aria-labelledby="split-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading
          id="split-heading"
          eyebrow={t("split.eyebrow")}
          title={t("split.title")}
          description={t("split.desc")}
        />

        <div className="card split-controls mt-8">
          <div className="grid gap-4 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] md:items-start">
            <RoutePicker
              mode="route"
              idPrefix="split"
              routeId={routeId}
              routes={splitRoutes}
              onRouteChange={setRouteId}
              routeLabel={t("split.route.label")}
              routeHelp={t("split.route.onlyNote")}
            />

            <div>
              <span id="split-pref-label" className="field-label">
                {t("split.pref.label")}
              </span>
              <div
                className="segmented mt-2"
                role="group"
                aria-labelledby="split-pref-label"
              >
                {PREFERENCES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`segmented__btn ${preference === item ? "is-active" : ""}`.trim()}
                    aria-pressed={preference === item}
                    onClick={() => setPreference(item)}
                  >
                    {t(PREFERENCE_KEYS[item])}
                  </button>
                ))}
              </div>
              <p className="field-help">{t("split.pref.comfortHint")}</p>
            </div>
          </div>
        </div>

        {compareText ? (
          <div className="compare-banner mt-5" role="note" aria-label={t("split.compare.aria")}>
            <span className="compare-banner__icon" aria-hidden="true">
              <IconSplit className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">{t("split.direct.label")}</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--ink)] sm:text-base">
                {compareText}
              </p>
            </div>
          </div>
        ) : null}

        <p className="warning-banner mt-4">
          <IconInfo className="h-4 w-4 shrink-0" />
          <span>{t("split.warning")}</span>
        </p>

        {splitScenarioForm && splitScenarioForm.trainNumber ? (
          <ScenarioBar
            source="split"
            className="mt-4"
            override={{
              form: splitScenarioForm,
              fare: scenarioItinerary?.totalFare ?? null,
              suggestedName: splitSuggestedName,
            }}
          />
        ) : (
          <ScenarioBar source="split" className="mt-4" />
        )}

        {itineraries.length === 0 ? (
          <div className="card mt-5 p-5">
            <EmptyState title={t("split.empty.title")} body={t("split.empty.body")} />
          </div>
        ) : (
          <ol className="split-list mt-5" aria-label={t("split.cards.aria")}>
            {itineraries.map((itinerary, index) => (
              <ItineraryCard
                key={itinerary.id}
                itinerary={itinerary}
                index={index}
                preference={preference}
              />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
