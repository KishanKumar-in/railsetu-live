"use client";

import { useState } from "react";
import type { ClassCode } from "@/lib/data";
import {
  TATKAL_AC_CLASSES,
  TATKAL_NON_AC_CLASSES,
  addIsoDays,
  formatIsoDate,
  formatIstClock,
  getCountdownTo,
  getIstParts,
  getNextOpening,
  getTatkalOpening,
} from "@/lib/tatkal";
import { generateIcs } from "@/lib/ics";
import { classText, countdownText } from "@/lib/display";
import type { I18nKey } from "@/lib/i18n";
import { useApp } from "./Providers";
import { useNowSeconds, useStoredBooleans } from "./clientHooks";
import { SectionHeading } from "./SectionHeading";
import { DemoBadge } from "./DemoBadge";
import { IconCheck, IconClock, IconDownload, IconInfo } from "./icons";

const CHECKLIST_KEY = "railsetu:tatkal-checklist";

const CHECKLIST_KEYS: I18nKey[] = [
  "tatkal.checklist.1",
  "tatkal.checklist.2",
  "tatkal.checklist.3",
  "tatkal.checklist.4",
  "tatkal.checklist.5",
];

function openingTimeLabel(hour: 10 | 11): string {
  return hour === 10 ? "10:00 AM" : "11:00 AM";
}

export function Tatkal() {
  const { t, language } = useApp();
  const nowSeconds = useNowSeconds();
  const now = nowSeconds !== null ? new Date(nowSeconds * 1000) : null;
  const [selectedDate, setSelectedDate] = useState("");
  const [classCode, setClassCode] = useState<ClassCode>("3A");
  const [checks, toggleCheck] = useStoredBooleans(CHECKLIST_KEY, CHECKLIST_KEYS.length);

  const todayIso = now ? getIstParts(now).dateIso : "";
  const minDate = now ? addIsoDays(todayIso, 1) : "";
  const maxDate = now ? addIsoDays(todayIso, 31) : "";
  const requestedJourneyDate = selectedDate || minDate;
  const journeyDate =
    requestedJourneyDate && minDate && requestedJourneyDate < minDate
      ? minDate
      : requestedJourneyDate;

  const opening = journeyDate ? getTatkalOpening(journeyDate, classCode) : null;
  const countdown = now && opening ? getCountdownTo(now, opening.opensAtUtc) : null;
  const nextOpening =
    now && countdown?.status === "open" ? getNextOpening(now, classCode) : null;
  const nextCountdown =
    now && nextOpening ? getCountdownTo(now, nextOpening.opensAtUtc) : null;

  const openingDateText = opening
    ? formatIsoDate(opening.openingDateIso, language, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "—";
  const journeyDateText = journeyDate
    ? formatIsoDate(journeyDate, language, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "—";
  const timeLabel = opening ? openingTimeLabel(opening.openingHour) : "10:00 AM";
  const readinessText = opening
    ? t("tatkal.ready.value", { date: openingDateText, time: timeLabel })
    : "—";
  const clockText = now ? formatIstClock(now) : "--:--:--";
  const countdownDisplay = countdown ? countdownText(t, countdown) : "—";
  const nextCountdownDisplay = nextCountdown ? countdownText(t, nextCountdown) : "—";
  const nextJourneyDateText = nextOpening
    ? formatIsoDate(nextOpening.journeyDateIso, language, {
        weekday: "short",
        day: "numeric",
        month: "short",
      })
    : "";
  const status = countdown?.status ?? "countdown";

  const doneCount = checks.filter(Boolean).length;
  const progressPercent = Math.round((doneCount / CHECKLIST_KEYS.length) * 100);

  const handleJourneyDateChange = (value: string) => {
    if (!value) return;
    if (minDate && value < minDate) {
      setSelectedDate(minDate);
    } else if (maxDate && value > maxDate) {
      setSelectedDate(maxDate);
    } else {
      setSelectedDate(value);
    }
  };

  const handleReminderDownload = () => {
    if (!opening || !now) return;
    const opensAt = opening.opensAtUtc;
    const startUtc = new Date(opensAt.getTime() - 10 * 60 * 1000);
    const endUtc = new Date(opensAt.getTime() + 10 * 60 * 1000);
    const openDateInLocale = formatIsoDate(opening.openingDateIso, language, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const journeyInLocale = formatIsoDate(opening.journeyDateIso, language, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const title = t("tatkal.reminder.title", { classCode });
    const description = t("tatkal.reminder.desc", {
      time: openingTimeLabel(opening.openingHour),
      openDate: openDateInLocale,
      journeyDate: journeyInLocale,
    });
    const ics = generateIcs(
      {
        uid: `railsetu-tatkal-${opening.openingDateIso}-${opening.openingHour}-${classCode}@railsetu.local`,
        startUtc,
        endUtc,
        title,
        description,
        alarmDescription: title,
      },
      new Date(),
    );
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `railsetu-tatkal-${classCode.toLowerCase()}-${opening.openingDateIso}.ics`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section id="tatkal" className="section" aria-labelledby="tatkal-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading
          id="tatkal-heading"
          eyebrow={t("tatkal.eyebrow")}
          title={t("tatkal.title")}
          description={t("tatkal.desc")}
        />

        <div className="tatkal-grid mt-8">
          <div className="card tatkal-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="tatkal-clock">
                <IconClock className="h-4 w-4 text-[var(--primary)]" />
                <span className="tatkal-clock__label">{t("tatkal.istClock")}</span>
                <span className="tatkal-clock__time tnum" suppressHydrationWarning>
                  {clockText}
                </span>
                <span className="tatkal-clock__zone">IST</span>
              </div>
              <DemoBadge compact />
            </div>

            <div className="mt-5">
              <span id="tatkal-class-label" className="field-label">
                {t("tatkal.class.label")}
              </span>
              <div
                className="mt-2 space-y-3"
                role="group"
                aria-labelledby="tatkal-class-label"
              >
                <div>
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
                    <span className="tag tag--ac">{t("tatkal.badge.ac")}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {TATKAL_AC_CLASSES.map((code) => (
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
                <div>
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
                    <span className="tag tag--nonac">{t("tatkal.badge.nonAc")}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {TATKAL_NON_AC_CLASSES.map((code) => (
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

            <div className="mt-5">
              <label htmlFor="tatkal-journey-date" className="field-label">
                {t("tatkal.journey.label")}
              </label>
              <input
                id="tatkal-journey-date"
                className="input tnum mt-2 w-full"
                type="date"
                min={minDate || undefined}
                max={maxDate || undefined}
                value={journeyDate}
                disabled={!now}
                onChange={(event) => handleJourneyDateChange(event.target.value)}
              />
              <p className="field-help">{t("tatkal.journey.help")}</p>
            </div>

            <div className={`tatkal-target tatkal-target--${status}`}>
              <div className="tatkal-target__top">
                <div>
                  <p className="eyebrow">{t("tatkal.ready.label")}</p>
                  <p className="mt-1 font-display text-xl leading-snug text-[var(--ink)]">
                    {readinessText}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">{t("tatkal.ready.note")}</p>
                </div>
                <span className="tatkal-target__class tnum">{classCode}</span>
              </div>

              {status === "open" ? (
                <div className="mt-4 rounded-[10px] border border-[var(--success)] bg-[var(--surface)] p-4">
                  <p className="flex items-start gap-2 font-semibold text-[var(--success)]">
                    <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
                    <span>{t("tatkal.window.open")}</span>
                  </p>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {t("tatkal.window.openedAt", { time: timeLabel, date: openingDateText })}
                  </p>
                  <p className="mt-2 text-sm text-[var(--muted)]">{t("tatkal.window.pickLater")}</p>
                  {nextOpening && nextCountdown ? (
                    <p className="tatkal-next mt-3">
                      {t("tatkal.nextOpening", {
                        date: nextJourneyDateText,
                        countdown: nextCountdownDisplay,
                      })}
                    </p>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="mt-4 flex flex-wrap items-end justify-between gap-2">
                    <span className="field-label">{t("tatkal.window.opensIn")}</span>
                    <span
                      className="tatkal-countdown tnum"
                      role="timer"
                      aria-label={t("tatkal.countdown.aria", { countdown: countdownDisplay })}
                    >
                      {countdownDisplay}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    {status === "amber" ? t("tatkal.hint.amber") : t("tatkal.hint.normal")}
                  </p>
                </>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                className="btn btn-primary w-full sm:w-auto"
                onClick={handleReminderDownload}
                disabled={!opening || !now}
              >
                <IconDownload className="h-4 w-4" />
                {t("tatkal.addReminder")}
                <span className="sr-only">
                  {" "}
                  —{" "}
                  {t("tatkal.reminder.aria", {
                    date: openingDateText,
                    time: timeLabel,
                  })}
                </span>
              </button>
            </div>
            <p className="field-help mt-2">{t("tatkal.reminderNote")}</p>

            <p className="inline-note mt-4">
              {journeyDateText !== "—" ? `${t("tatkal.journey.label")}: ${journeyDateText}. ` : ""}
              {t("tatkal.demoNote")}
            </p>
          </div>

          <div className="card tatkal-side">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-display text-2xl leading-tight text-[var(--ink)]">
                {t("tatkal.checklist.title")}
              </h3>
              <span className="tag tag--you tnum">
                {t("tatkal.checklist.progress", { done: doneCount, total: CHECKLIST_KEYS.length })}
              </span>
            </div>

            <div
              className="tatkal-progress mt-4"
              role="progressbar"
              aria-label={t("tatkal.checklist.title")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
            >
              <span style={{ width: `${progressPercent}%` }} />
            </div>

            <ul className="check-list mt-4">
              {CHECKLIST_KEYS.map((key, index) => {
                const checked = checks[index] ?? false;
                return (
                  <li key={key}>
                    <label className="check-item">
                      <input
                        type="checkbox"
                        className="check-item__input"
                        checked={checked}
                        onChange={() => toggleCheck(index)}
                      />
                      <span className="check-item__box" aria-hidden="true">
                        {checked ? <IconCheck className="h-3.5 w-3.5" /> : null}
                      </span>
                      <span className="check-item__text">{t(key)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>

            <p className="inline-note mt-5">
              <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t("tatkal.journey.help")}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
