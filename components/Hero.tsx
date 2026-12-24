"use client";

import {
  HERO_ALTERNATE_STATION,
  HERO_ALTERNATE_WL,
  HERO_CLASS,
  HERO_DAYS_LEFT,
  HERO_TRAIN_NUMBER,
  HERO_WL,
  STATIONS,
  getTrainOrThrow,
  type StationCode,
} from "@/lib/data";
import { predict } from "@/lib/predictor";
import { chanceLabelText, verdictText } from "@/lib/display";
import { useApp } from "./Providers";
import { DemoBadge } from "./DemoBadge";
import { StatusPill } from "./StatusPill";
import { TrackLine, type TrackStation } from "./TrackLine";
import { ChanceGauge } from "./ChanceGauge";
import { IconArrowDown, IconArrowRight, IconCheck } from "./icons";

const HERO_ROUTE_STOPS: StationCode[] = ["NNA", "KIR", "NJP", "GHY", "DMV"];

const HERO_TRACK_STATIONS: TrackStation[] = HERO_ROUTE_STOPS.map((code) => ({
  code,
  name: STATIONS[code].name,
}));

export function Hero() {
  const { t } = useApp();
  const train = getTrainOrThrow(HERO_TRAIN_NUMBER);
  const directInput = {
    statusType: "WL" as const,
    wlNumber: HERO_WL,
    classCode: HERO_CLASS,
    daysLeft: HERO_DAYS_LEFT,
    quota: "GN" as const,
    routeType: "long" as const,
    season: "normal" as const,
  };
  const direct = predict(directInput);
  const alternate = predict({
    ...directInput,
    wlNumber: HERO_ALTERNATE_WL,
  });
  const directLabel = chanceLabelText(t, direct.label);
  const altLabel = chanceLabelText(t, alternate.label);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <div className="grid items-center gap-10 lg:grid-cols-[1.04fr_0.96fr] lg:gap-12">
          <div>
            <p className="eyebrow">{t("hero.eyebrow")}</p>
            <h1 id="hero-title" className="hero__title mt-3">
              <span className="block">{t("hero.titleLine1")}</span>
              <span className="block text-[var(--primary)]">{t("hero.titleLine2")}</span>
            </h1>
            <p className="hero__subtitle">{t("hero.subtitle")}</p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a href="#predictor" className="btn btn-primary w-full sm:w-auto">
                {t("hero.ctaPredict")}
                <IconArrowDown className="h-4 w-4" />
              </a>
              <a href="#alternate" className="btn btn-secondary w-full sm:w-auto">
                {t("hero.ctaAlternate")}
                <IconArrowRight className="h-4 w-4" />
              </a>
            </div>

            <ul className="hero__trust mt-6">
              {(["hero.trust1", "hero.trust2", "hero.trust3"] as const).map((key) => (
                <li key={key}>
                  <IconCheck className="h-4 w-4 text-[var(--success)]" />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="hero__visual">
            <article className="card ticket hero-ticket">
              <div className="ticket__stub">
                <span className="ticket__stub-label">{t("predictor.result.stubTrain")}</span>
                <span className="ticket__stub-number tnum">{train.number}</span>
                <span className="ticket__stub-class">{HERO_CLASS}</span>
                <span className="ticket__stub-mark" aria-hidden="true" />
              </div>

              <div className="ticket__main">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="eyebrow">{t("hero.sample.label")}</span>
                  <DemoBadge compact />
                </div>

                <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div>
                    <p className="font-display text-xl leading-tight text-[var(--ink)] sm:text-2xl">
                      {t("hero.sample.route")}
                    </p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {train.name} · {t("hero.sample.days")}
                    </p>
                  </div>
                  <StatusPill status={{ type: "WL", number: HERO_WL }} />
                </div>

                <TrackLine
                  stations={HERO_TRACK_STATIONS}
                  highlights={{
                    NNA: "board",
                    KIR: "best",
                    DMV: "dest",
                  }}
                  label={t("hero.trackAria")}
                  className="mt-5"
                />

                <div className="mt-5 grid items-center gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-5">
                  <ChanceGauge
                    percent={direct.percent}
                    label={directLabel}
                    ariaLabel={t("gauge.aria", { percent: direct.percent, label: directLabel })}
                    compact
                  />
                  <div>
                    <p className="eyebrow">{t("hero.sample.directLabel")}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                      {verdictText(t, direct)}
                    </p>
                  </div>
                </div>
              </div>
            </article>

            <a href="#alternate" className="hero-callout">
              <span className="hero-callout__icon" aria-hidden="true">
                <IconArrowRight className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="hero-callout__title block">
                  {t("hero.calloutTitle", {
                    wl: HERO_ALTERNATE_WL,
                    percent: alternate.percent,
                  })}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-[var(--muted)]">
                  {t("hero.calloutBody")}
                </span>
                <span className="hero-callout__link mt-2 inline-flex items-center gap-1.5">
                  {t("hero.calloutLink")}
                  <IconArrowRight className="h-4 w-4" />
                </span>
              </span>
              <span className="sr-only">
                {HERO_ALTERNATE_STATION} · {altLabel}
              </span>
            </a>
          </div>
        </div>

        <div className="hero__track-strip mt-10 sm:mt-12">
          <p className="hero__track-caption">{t("hero.trackCaption")}</p>
          <TrackLine
            stations={HERO_TRACK_STATIONS}
            highlights={{ NNA: "board", KIR: "best", DMV: "dest" }}
            label={t("hero.trackAria")}
            className="mt-4"
          />
        </div>
      </div>
    </section>
  );
}
