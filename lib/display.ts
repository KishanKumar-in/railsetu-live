import type { BookingStatus, ClassCode } from "./data";
import type {
  ChanceLabel,
  FactorEffect,
  OfferChanceLabel,
  Prediction,
  PredictorFactor,
} from "./predictor";
import type { I18nKey, TranslationParams } from "./i18n";
import type { TatkalCountdown } from "./tatkal";

export type TranslateFn = (key: I18nKey, params?: TranslationParams) => string;

const CHANCE_LABEL_KEYS: Record<ChanceLabel, I18nKey> = {
  "very-likely": "label.very-likely",
  likely: "label.likely",
  uncertain: "label.uncertain",
  unlikely: "label.unlikely",
  "very-unlikely": "label.very-unlikely",
};

const OFFER_LABEL_KEYS: Record<OfferChanceLabel, I18nKey> = {
  ...CHANCE_LABEL_KEYS,
  available: "label.available",
  regret: "label.regret",
};

const EFFECT_KEYS: Record<FactorEffect, I18nKey> = {
  positive: "factor.effect.positive",
  negative: "factor.effect.negative",
  neutral: "factor.effect.neutral",
};

export function chanceLabelText(
  t: TranslateFn,
  label: ChanceLabel | OfferChanceLabel,
): string {
  return t(OFFER_LABEL_KEYS[label]);
}

export function classText(t: TranslateFn, classCode: ClassCode): string {
  return t(`class.${classCode}` as I18nKey);
}

export function statusLabelText(t: TranslateFn, status: BookingStatus): string {
  switch (status.type) {
    case "AVL":
      return status.number === undefined
        ? t("status.avl")
        : t("status.avlN", { n: status.number });
    case "WL":
      return t("status.wl", { n: status.number });
    case "RAC":
      return t("status.rac", { n: status.number });
    case "REGRET":
      return t("status.regret");
  }
}

export function verdictWhenText(t: TranslateFn, daysLeft: number): string {
  if (daysLeft === 0) return t("verdict.when.chartDay");
  if (daysLeft === 1) return t("verdict.when.oneDay");
  return t("verdict.when.nDays", { days: daysLeft });
}

export function verdictText(t: TranslateFn, prediction: Prediction): string {
  const days = Number(prediction.verdictParams.days ?? 0);
  return t(prediction.verdictKey, {
    ...prediction.verdictParams,
    when: verdictWhenText(t, days),
  });
}

export function factorText(
  t: TranslateFn,
  factor: PredictorFactor,
): { name: string; explanation: string; effectLabel: string } {
  return {
    name: t(`factor.${factor.key}.name` as I18nKey),
    explanation: t(`factor.${factor.key}.${factor.variant}` as I18nKey, factor.params),
    effectLabel: t(EFFECT_KEYS[factor.effect]),
  };
}

export function durationText(t: TranslateFn, totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0
    ? t("split.duration.hours", { h: hours })
    : t("split.duration.hoursMin", { h: hours, m: minutes });
}

export function durationParts(totalMinutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

export function arrivalDayTag(t: TranslateFn, dayOffset: number): string | null {
  if (dayOffset <= 0) return null;
  if (dayOffset === 1) return t("split.nextDayTag");
  return t("split.dayTwoTag");
}

export function formatRupee(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function countdownText(t: TranslateFn, countdown: TatkalCountdown): string {
  if (countdown.days > 0) {
    return t("tatkal.countdown.days", {
      d: countdown.days,
      h: countdown.hours,
      m: countdown.minutes,
      s: countdown.seconds,
    });
  }
  if (countdown.hours > 0) {
    return t("tatkal.countdown.hours", {
      h: countdown.hours,
      m: countdown.minutes,
      s: countdown.seconds,
    });
  }
  if (countdown.minutes > 0) {
    return t("tatkal.countdown.minutes", { m: countdown.minutes, s: countdown.seconds });
  }
  return t("tatkal.countdown.seconds", { s: countdown.seconds });
}
