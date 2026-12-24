"use client";

import { useEffect, useId, useState } from "react";
import type { ScenarioForm, ScenarioSource } from "@/lib/scenarios";
import {
  buildScenarioCopyText,
  buildShareUrl,
  suggestScenarioName,
} from "@/lib/scenarios";
import { useApp } from "./Providers";
import { usePlan } from "./PlanProvider";
import { useStoredScenarios } from "./clientHooks";
import { IconBookmark, IconCopy, IconShare } from "./icons";

interface ScenarioBarProps {
  source?: ScenarioSource;
  /** Optional override used by the split planner for a recommended leg. */
  override?: {
    form: ScenarioForm;
    fare?: number | null;
    suggestedName?: string;
  };
  className?: string;
}

type FeedbackKind = "saved" | "copied" | "copyFailed" | "linkCopied" | "linkFailed";

interface Feedback {
  kind: FeedbackKind;
  text: string;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ScenarioBar({ source = "predictor", override, className = "" }: ScenarioBarProps) {
  const { t } = useApp();
  const { form: activeForm } = usePlan();
  const { save } = useStoredScenarios();
  const form = override?.form ?? activeForm;

  const nameId = useId();
  const panelId = useId();
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [manualUrl, setManualUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!feedback || feedback.kind.endsWith("Failed")) return;
    const timer = window.setTimeout(() => setFeedback(null), 4500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const daysLabel =
    form.daysLeft === 1
      ? t("scenario.daysOne")
      : t("scenario.days", { days: form.daysLeft });
  const suggested =
    override?.suggestedName ??
    suggestScenarioName(form, daysLabel, t("scenario.anyTrain"));

  const openSave = () => {
    setName(suggested);
    setSaveOpen(true);
    setFeedback(null);
  };

  const handleSave = () => {
    const finalName = name.trim() || suggested;
    const result = save({
      ...form,
      name: finalName,
      source,
      ...(override?.fare !== undefined ? { fare: override.fare } : {}),
    });
    setSaveOpen(false);
    setFeedback({
      kind: "saved",
      text: result.evicted
        ? t("scenario.evicted", { name: result.evicted.name })
        : t("scenario.savedNote"),
    });
  };

  const handleShare = async () => {
    const origin = window.location.origin;
    const pathname = window.location.pathname === "/demo" ? "/" : window.location.pathname || "/";
    const url = buildShareUrl(origin, pathname, form);
    const ok = await copyToClipboard(url);
    if (ok) {
      setManualUrl(null);
      setFeedback({ kind: "linkCopied", text: t("scenario.linkCopied") });
    } else {
      setManualUrl(url);
      setFeedback({ kind: "linkFailed", text: t("scenario.linkFailed") });
    }
  };

  const handleCopySummary = async () => {
    const summary = buildScenarioCopyText(t, form);
    const ok = await copyToClipboard(summary);
    setFeedback(
      ok
        ? { kind: "copied", text: t("scenario.copied") }
        : { kind: "copyFailed", text: t("scenario.copyFailed") },
    );
  };

  return (
    <div className={`scenario-bar ${className}`.trim()}>
      <div className="scenario-bar__actions">
        <button
          type="button"
          className="btn btn-secondary scenario-bar__btn"
          onClick={() => (saveOpen ? setSaveOpen(false) : openSave())}
          aria-expanded={saveOpen}
          aria-controls={panelId}
        >
          <IconBookmark className="h-4 w-4" />
          {t("scenario.save")}
        </button>
        <button
          type="button"
          className="btn btn-secondary scenario-bar__btn"
          onClick={handleCopySummary}
        >
          <IconCopy className="h-4 w-4" />
          {t("scenario.copySummary")}
        </button>
        <button
          type="button"
          className="btn btn-secondary scenario-bar__btn"
          onClick={handleShare}
        >
          <IconShare className="h-4 w-4" />
          {t("scenario.share")}
        </button>
      </div>

      {saveOpen ? (
        <div id={panelId} className="scenario-bar__panel">
          <label htmlFor={nameId} className="field-label">
            {t("scenario.name.label")}
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id={nameId}
              className="input w-full"
              type="text"
              maxLength={60}
              value={name}
              placeholder={t("scenario.name.placeholder")}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleSave();
                }
              }}
            />
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary flex-1 sm:flex-none" onClick={handleSave}>
                {t("scenario.saveConfirm")}
              </button>
              <button
                type="button"
                className="btn btn-secondary flex-1 sm:flex-none"
                onClick={() => setSaveOpen(false)}
              >
                {t("scenario.cancel")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {feedback ? (
        <p
          className={`scenario-bar__feedback ${
            feedback.kind === "copyFailed" || feedback.kind === "linkFailed" ? "is-error" : ""
          }`.trim()}
          role="status"
          aria-live="polite"
        >
          {feedback.text}
        </p>
      ) : null}

      {manualUrl ? (
        <div className="mt-2">
          <label htmlFor={`${nameId}-link`} className="sr-only">
            {t("scenario.share")}
          </label>
          <input
            id={`${nameId}-link`}
            className="input tnum text-xs"
            type="text"
            readOnly
            value={manualUrl}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      ) : null}

      <p className="scenario-bar__privacy">{t("scenario.privacy")}</p>
    </div>
  );
}
