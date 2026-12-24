"use client";

import {
  ROUTES,
  STATIONS,
  TRAINS,
  getRoute,
  type FullRouteId,
  type Route,
  type TrainGroup,
} from "@/lib/data";
import { useApp } from "./Providers";

interface RoutePickerProps {
  mode: "route-train" | "route" | "train";
  idPrefix: string;
  routeId?: FullRouteId;
  trainNumber?: string;
  routes?: Array<Route & { id: FullRouteId }>;
  trainGroups?: TrainGroup[];
  onRouteChange?: (routeId: FullRouteId) => void;
  onTrainChange?: (trainNumber: string) => void;
  routeLabel?: string;
  trainLabel?: string;
  routeHelp?: string;
  trainHelp?: string;
  includeAny?: boolean;
  anyLabel?: string;
}

/**
 * Shared route/train selector used by Alternate boarding, Split ticket and
 * Compare classes. Returns bare field elements so each parent keeps its grid.
 */
export function RoutePicker({
  mode,
  idPrefix,
  routeId,
  trainNumber,
  routes = ROUTES,
  trainGroups,
  onRouteChange,
  onTrainChange,
  routeLabel = "",
  trainLabel = "",
  routeHelp,
  trainHelp,
  includeAny = false,
  anyLabel,
}: RoutePickerProps) {
  const { t } = useApp();
  const routeField = (
    <div key="route-field">
      <label htmlFor={`${idPrefix}-route`} className="field-label">
        {routeLabel}
      </label>
      <select
        id={`${idPrefix}-route`}
        className="input mt-2 w-full"
        value={routeId ?? ""}
        onChange={(event) => onRouteChange?.(event.target.value as FullRouteId)}
      >
        {routes.map((item) => (
          <option key={item.id} value={item.id}>
            {STATIONS[item.from].name} → {STATIONS[item.to].name}
          </option>
        ))}
      </select>
      {routeHelp ? <p className="field-help">{routeHelp}</p> : null}
    </div>
  );

  const trainField = (
    <div key="train-field">
      <label htmlFor={`${idPrefix}-train`} className="field-label">
        {trainLabel}
      </label>
      <select
        id={`${idPrefix}-train`}
        className="input mt-2 w-full"
        value={trainNumber ?? ""}
        onChange={(event) => onTrainChange?.(event.target.value)}
      >
        {includeAny ? <option value="">{anyLabel ?? ""}</option> : null}
        {mode === "route-train"
          ? TRAINS.filter((train) => train.routeId === routeId).map((train) => (
              <option key={train.number} value={train.number}>
                {train.number} · {train.name}
              </option>
            ))
          : (trainGroups ?? []).map((group) => (
              <optgroup
                key={group.routeId}
                label={
                  getRoute(group.routeId).isHop
                    ? `${t("predictor.train.shortHops")} · ${STATIONS[getRoute(group.routeId).from].name} → ${STATIONS[getRoute(group.routeId).to].name}`
                    : `${STATIONS[getRoute(group.routeId).from].name} → ${STATIONS[getRoute(group.routeId).to].name}`
                }
              >
                {group.trains.map((train) => (
                  <option key={train.number} value={train.number}>
                    {train.number} · {train.name}
                  </option>
                ))}
              </optgroup>
            ))}
      </select>
      {trainHelp ? <p className="field-help">{trainHelp}</p> : null}
    </div>
  );

  if (mode === "route") return routeField;
  if (mode === "train") return trainField;
  return (
    <>
      {routeField}
      {trainField}
    </>
  );
}
