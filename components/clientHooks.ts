"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  SCENARIOS_STORAGE_KEY,
  addScenario,
  createScenario,
  deleteScenario,
  parseStoredScenarios,
  type AddScenarioResult,
  type ScenarioDraft,
  type ScenarioSnapshot,
} from "@/lib/scenarios";

const noopSubscribe = () => () => {};

/** False during SSR and hydration, true once the browser has taken over. */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

// ---------------------------------------------------------------------------
// Shared one-second clock store (IST logic converts the instant separately).
// ---------------------------------------------------------------------------

let currentSecond: number | null = null;
const clockListeners = new Set<() => void>();
let clockIntervalId: number | null = null;

function emitClockTick() {
  const next = Math.floor(Date.now() / 1000);
  if (next !== currentSecond) {
    currentSecond = next;
    clockListeners.forEach((listener) => listener());
  }
}

function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  if (clockListeners.size === 1) {
    emitClockTick();
    clockIntervalId = window.setInterval(emitClockTick, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockIntervalId !== null) {
      window.clearInterval(clockIntervalId);
      clockIntervalId = null;
      currentSecond = null;
    }
  };
}

function getClockSnapshot(): number {
  if (currentSecond === null) {
    currentSecond = Math.floor(Date.now() / 1000);
  }
  return currentSecond;
}

function getClockServerSnapshot(): number {
  return 0;
}

/** Current Unix time in whole seconds, or null during SSR/hydration. */
export function useNowSeconds(): number | null {
  const seconds = useSyncExternalStore(
    subscribeClock,
    getClockSnapshot,
    getClockServerSnapshot,
  );
  return seconds === 0 ? null : seconds;
}

// ---------------------------------------------------------------------------
// LocalStorage-backed boolean list (Tatkal readiness checklist).
// ---------------------------------------------------------------------------

const STORAGE_CHANGE_EVENT = "railsetu:storage-changed";
const memoryStorage = new Map<string, string>();

function readStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return memoryStorage.get(key) ?? "";
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryStorage.set(key, value);
  }
}

function subscribeStorage(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  window.addEventListener(STORAGE_CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(STORAGE_CHANGE_EVENT, listener);
  };
}

function parseBooleanList(raw: string, length: number): boolean[] {
  if (!raw) return Array.from({ length }, () => false);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return Array.from({ length }, () => false);
    return Array.from({ length }, (_, index) => Boolean(parsed[index]));
  } catch {
    return Array.from({ length }, () => false);
  }
}

export function useStoredBooleans(
  key: string,
  length: number,
): [boolean[], (index: number) => void] {
  const raw = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(key),
    () => "",
  );
  const values = useMemo(() => parseBooleanList(raw, length), [raw, length]);

  const toggle = useCallback(
    (index: number) => {
      const current = parseBooleanList(readStorage(key), length);
      const next = current.map((value, itemIndex) => (itemIndex === index ? !value : value));
      writeStorage(key, JSON.stringify(next));
      window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
    },
    [key, length],
  );

  return [values, toggle];
}


// ---------------------------------------------------------------------------
// Reduced-motion preference
// ---------------------------------------------------------------------------

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(listener: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
}

// ---------------------------------------------------------------------------
// Saved scenarios (localStorage-backed, capped at 20)
// ---------------------------------------------------------------------------

function createScenarioId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `scn-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface StoredScenariosApi {
  scenarios: ScenarioSnapshot[];
  save: (draft: ScenarioDraft) => AddScenarioResult;
  remove: (id: string) => ScenarioSnapshot | null;
  restore: (scenario: ScenarioSnapshot) => AddScenarioResult;
}

export function useStoredScenarios(): StoredScenariosApi {
  const raw = useSyncExternalStore(
    subscribeStorage,
    () => readStorage(SCENARIOS_STORAGE_KEY),
    () => "",
  );
  const scenarios = useMemo(() => parseStoredScenarios(raw), [raw]);

  const persist = useCallback((next: ScenarioSnapshot[]) => {
    writeStorage(SCENARIOS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
  }, []);

  const save = useCallback(
    (draft: ScenarioDraft): AddScenarioResult => {
      const current = parseStoredScenarios(readStorage(SCENARIOS_STORAGE_KEY));
      const scenario = createScenario(draft, {
        id: createScenarioId(),
        nowIso: new Date().toISOString(),
      });
      const result = addScenario(current, scenario);
      persist(result.list);
      return result;
    },
    [persist],
  );

  const remove = useCallback(
    (id: string): ScenarioSnapshot | null => {
      const current = parseStoredScenarios(readStorage(SCENARIOS_STORAGE_KEY));
      const result = deleteScenario(current, id);
      persist(result.list);
      return result.removed;
    },
    [persist],
  );

  const restore = useCallback(
    (scenario: ScenarioSnapshot): AddScenarioResult => {
      const current = parseStoredScenarios(readStorage(SCENARIOS_STORAGE_KEY));
      const result = addScenario(current, scenario);
      persist(result.list);
      return result;
    },
    [persist],
  );

  return { scenarios, save, remove, restore };
}
