"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_PREDICTOR_INPUT,
  classCodesForTrain,
  getTrain,
} from "@/lib/data";
import {
  decodeScenarioSearch,
  type ScenarioForm,
} from "@/lib/scenarios";

export const INITIAL_ACTIVE_FORM: ScenarioForm = { ...DEFAULT_PREDICTOR_INPUT };

export interface PlanContextValue {
  /** Shared active scenario used by Predictor, Chart simulator, Compare classes and ScenarioBar. */
  form: ScenarioForm;
  /** False until the user (or a link, saved scenario, PNR or compare action) changes the shared form. */
  touched: boolean;
  /** Increases whenever a scenario is loaded from a URL, saved list or external action. */
  loadNonce: number;
  updateForm: (patch: Partial<ScenarioForm>) => void;
  loadForm: (next: ScenarioForm) => void;
}

const PlanContext = createContext<PlanContextValue | null>(null);

function clampInteger(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function normalizeForm(next: ScenarioForm): ScenarioForm {
  let trainNumber = next.trainNumber;
  if (trainNumber && !getTrain(trainNumber)) trainNumber = "";

  let classCode = next.classCode;
  if (trainNumber) {
    const train = getTrain(trainNumber);
    if (train) {
      const offered = classCodesForTrain(train);
      if (!offered.includes(classCode)) {
        classCode = offered.includes("3A") ? "3A" : (offered[0] ?? classCode);
      }
    }
  }

  return {
    ...next,
    trainNumber,
    classCode,
    wlNumber: clampInteger(next.wlNumber, 1, 300, 1),
    daysLeft: clampInteger(next.daysLeft, 0, 30, 0),
  };
}

export function PlanProvider({ children }: { children: ReactNode }) {
  const [form, setForm] = useState<ScenarioForm>(INITIAL_ACTIVE_FORM);
  const [touched, setTouched] = useState(false);
  const [loadNonce, setLoadNonce] = useState(0);

  // Shared links: validate every field and apply only what is usable. Runs once
  // after hydration so server HTML and first client render stay identical.
  useEffect(() => {
    const parsed = decodeScenarioSearch(window.location.search, INITIAL_ACTIVE_FORM);
    if (!parsed.applied) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setForm(normalizeForm(parsed.form));
      setTouched(true);
      setLoadNonce((value) => value + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateForm = useCallback((patch: Partial<ScenarioForm>) => {
    setForm((prev) => normalizeForm({ ...prev, ...patch }));
    setTouched(true);
  }, []);

  const loadForm = useCallback((next: ScenarioForm) => {
    setForm(normalizeForm(next));
    setTouched(true);
    setLoadNonce((value) => value + 1);
  }, []);

  const value = useMemo<PlanContextValue>(
    () => ({ form, touched, loadNonce, updateForm, loadForm }),
    [form, touched, loadNonce, updateForm, loadForm],
  );

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan(): PlanContextValue {
  const context = useContext(PlanContext);
  if (!context) throw new Error("usePlan must be used inside PlanProvider");
  return context;
}
