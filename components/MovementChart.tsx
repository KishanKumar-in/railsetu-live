"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import type { MovementPoint } from "@/lib/chartSim";
import {
  buildMovementSeries,
  movementSummaryText,
} from "@/lib/chartSim";
import type { PredictorInput } from "@/lib/predictor";
import { useApp } from "./Providers";
import { DemoBadge } from "./DemoBadge";
import { IconCheck } from "./icons";

interface MovementChartProps {
  input?: PredictorInput;
  confirmed?: boolean;
  className?: string;
}

const CHART_HEIGHT = 244;
const PAD_LEFT = 42;
const PAD_RIGHT = 16;
const PAD_TOP = 32;
const PAD_BOTTOM = 38;

function pointLabel(t: ReturnType<typeof useApp>["t"], point: MovementPoint): string {
  switch (point.label) {
    case "today":
      return t("chart.axis.today");
    case "day":
      return t("chart.axis.day", { n: point.labelParam ?? point.index });
    case "chartDay":
      return t("chart.axis.chartDay");
    case "t24":
      return t("chart.axis.t24");
    case "t12":
      return t("chart.axis.t12");
    case "chart":
      return t("chart.axis.chart");
    case "departure":
      return t("chart.axis.departure");
  }
}

function ceilWl(value: number): number {
  return Math.max(0, Math.ceil(value - 1e-9));
}

function tickIndices(length: number): number[] {
  if (length <= 7) return Array.from({ length }, (_, index) => index);
  const step = Math.max(1, Math.ceil((length - 1) / 4));
  const indices: number[] = [];
  for (let index = 0; index < length; index += step) indices.push(index);
  if (indices[indices.length - 1] !== length - 1) indices.push(length - 1);
  return indices;
}

export function MovementChart({ input, confirmed = false, className = "" }: MovementChartProps) {
  const { t, language } = useApp();
  const summaryId = useId();
  const tooltipId = useId();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(600);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    let frame = 0;
    const update = () => {
      const next = Math.max(260, Math.round(element.getBoundingClientRect().width));
      setWidth((current) => (Math.abs(current - next) > 1 ? next : current));
    };
    frame = window.requestAnimationFrame(update);
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  if (confirmed) {
    return (
      <div className={`movement-chart movement-chart--confirmed ${className}`.trim()}>
        <div className="movement-chart__head">
          <div className="min-w-0">
            <p className="eyebrow">{t("chart.eyebrow")}</p>
            <h3 className="movement-chart__title">{t("predictor.result.timelineTitle")}</h3>
          </div>
          <DemoBadge compact />
        </div>
        <p className="movement-chart__confirmed">
          <IconCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>{t("chart.confirmed.title")}.</strong> {t("chart.confirmed.body")}
          </span>
        </p>
      </div>
    );
  }

  if (!input) return null;

  const series = buildMovementSeries(input);
  const summary = movementSummaryText(language, series);
  const n = series.points.length;
  const plotW = Math.max(40, width - PAD_LEFT - PAD_RIGHT);
  const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const yMax = series.yMax;
  const lineColor = series.kind === "rac" ? "var(--success)" : "var(--primary)";

  const xFor = (index: number): number =>
    n <= 1 ? PAD_LEFT + plotW / 2 : PAD_LEFT + (plotW * index) / (n - 1);
  const yFor = (value: number): number =>
    PAD_TOP + (Math.min(yMax, Math.max(0, value)) / yMax) * plotH;

  const expectedPath = series.points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${xFor(index).toFixed(2)} ${yFor(point.expectedWl).toFixed(2)}`)
    .join(" ");

  const bandPath =
    series.kind === "rac"
      ? ""
      : [
          ...series.points.map(
            (point, index) =>
              `${index === 0 ? "M" : "L"} ${xFor(index).toFixed(2)} ${yFor(point.slowWl).toFixed(2)}`,
          ),
          ...[...series.points].reverse().map(
            (point, reverseIndex) =>
              `L ${xFor(n - 1 - reverseIndex).toFixed(2)} ${yFor(point.fastWl).toFixed(2)}`,
          ),
        ].join(" ") + " Z";

  const midTick = Math.round(yMax / 2);
  const yTicks = Array.from(new Set([0, midTick, yMax])).filter((tick) => tick >= 0);
  const xTicks = tickIndices(n);
  const interactiveIndices =
    series.kind === "rac"
      ? Array.from(new Set([0, n - 1]))
      : series.points.map((_, index) => index);

  const activePoint =
    activeIndex !== null && activeIndex >= 0 && activeIndex < n
      ? series.points[activeIndex]
      : null;
  const activeLabel = activePoint ? pointLabel(t, activePoint) : "";
  const activeTooltip = activePoint
    ? series.kind === "rac"
      ? t("chart.tooltip.rac", { when: activeLabel, percent: series.percent })
      : t("chart.tooltip.wl", {
          when: activeLabel,
          expected: ceilWl(activePoint.expectedWl),
          low: ceilWl(activePoint.fastWl),
          high: ceilWl(activePoint.slowWl),
        })
    : "";

  const tooltipStyle: CSSProperties = {};
  if (activePoint && activeIndex !== null) {
    const leftPercent = Math.min(82, Math.max(18, (xFor(activeIndex) / width) * 100));
    const top = yFor(activePoint.expectedWl);
    const below = top < 62;
    tooltipStyle.left = `${leftPercent}%`;
    tooltipStyle.top = `${below ? top + 22 : top - 14}px`;
  }

  return (
    <figure
      className={`movement-chart ${className}`.trim()}
      aria-describedby={summaryId}
    >
      <figcaption className="movement-chart__head">
        <div className="min-w-0">
          <p className="eyebrow">{t("chart.eyebrow")}</p>
          <h3 className="movement-chart__title">{t("predictor.result.timelineTitle")}</h3>
          <p className="movement-chart__sub">{t("chart.movement.subtitle")}</p>
        </div>
        <DemoBadge compact />
      </figcaption>

      <div ref={wrapRef} className="movement-chart__canvas">
        <svg
          className="movement-chart__svg"
          width={width}
          height={CHART_HEIGHT}
          viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
          aria-hidden="true"
          focusable="false"
        >
          <rect
            x={PAD_LEFT}
            y={PAD_TOP}
            width={plotW}
            height={Math.max(14, plotH * 0.09)}
            fill="var(--success)"
            opacity="0.09"
          />

          {yTicks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={PAD_LEFT}
                  x2={PAD_LEFT + plotW}
                  y1={y}
                  y2={y}
                  stroke={tick === 0 ? "var(--success)" : "var(--border)"}
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? "4 4" : undefined}
                />
                <text x={PAD_LEFT - 8} y={y + 4} textAnchor="end" className="movement-chart__tick">
                  {tick}
                </text>
              </g>
            );
          })}

          <text
            x={PAD_LEFT + plotW}
            y={PAD_TOP - 10}
            textAnchor="end"
            className="movement-chart__zone-label"
          >
            {t("chart.zone.racConfirmed")}
          </text>

          {bandPath ? <path d={bandPath} fill="var(--accent)" opacity="0.18" /> : null}

          <path
            d={expectedPath}
            fill="none"
            stroke={lineColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {series.points.map((point, index) => {
            const cx = xFor(index);
            const cy = yFor(point.expectedWl);
            const isFirst = index === 0;
            const isLast = index === n - 1;
            if (isFirst) {
              return <circle key={index} cx={cx} cy={cy} r="4.8" fill={lineColor} />;
            }
            if (isLast) {
              return (
                <circle
                  key={index}
                  cx={cx}
                  cy={cy}
                  r="4.8"
                  fill="var(--surface)"
                  stroke={lineColor}
                  strokeWidth="2.6"
                />
              );
            }
            return (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r={n > 16 ? "2.4" : "3.2"}
                fill="var(--surface)"
                stroke={lineColor}
                strokeWidth="1.8"
              />
            );
          })}

          <line
            x1={PAD_LEFT}
            x2={PAD_LEFT + plotW}
            y1={PAD_TOP + plotH}
            y2={PAD_TOP + plotH}
            stroke="var(--border-strong)"
            strokeWidth="1"
          />

          {xTicks.map((index) => {
            const point = series.points[index];
            if (!point) return null;
            const anchor = index === 0 ? "start" : index === n - 1 ? "end" : "middle";
            return (
              <text
                key={index}
                x={xFor(index)}
                y={CHART_HEIGHT - 14}
                textAnchor={anchor}
                className="movement-chart__tick"
              >
                {pointLabel(t, point)}
              </text>
            );
          })}
        </svg>

        {interactiveIndices.map((index) => {
          const point = series.points[index];
          if (!point) return null;
          const label = pointLabel(t, point);
          const ariaLabel =
            series.kind === "rac"
              ? t("chart.pointAria.rac", { when: label, percent: series.percent })
              : t("chart.pointAria.wl", {
                  when: label,
                  expected: ceilWl(point.expectedWl),
                  low: ceilWl(point.fastWl),
                  high: ceilWl(point.slowWl),
                });
          return (
            <button
              key={index}
              type="button"
              className={`movement-chart__point ${activeIndex === index ? "is-active" : ""}`.trim()}
              style={{ left: `${xFor(index)}px`, top: `${yFor(point.expectedWl)}px` }}
              aria-label={ariaLabel}
              aria-describedby={activeIndex === index ? tooltipId : undefined}
              onMouseEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onClick={() => setActiveIndex(index)}
              onBlur={(event) => {
                const parent = event.currentTarget.parentElement;
                if (!parent || !parent.contains(event.relatedTarget as Node | null)) {
                  setActiveIndex((current) => (current === index ? null : current));
                }
              }}
            >
              <span className="sr-only">{ariaLabel}</span>
            </button>
          );
        })}

        {activePoint ? (
          <div
            id={tooltipId}
            role="tooltip"
            className={`movement-chart__tooltip ${
              yFor(activePoint.expectedWl) < 62 ? "is-below" : ""
            }`.trim()}
            style={tooltipStyle}
          >
            {activeTooltip}
          </div>
        ) : null}
      </div>

      <p id={summaryId} className="movement-chart__summary">
        {summary}
      </p>

      <div className="movement-chart__legend" aria-hidden="true">
        <span className="movement-chart__legend-item">
          <span
            className={`movement-chart__swatch ${
              series.kind === "rac"
                ? "movement-chart__swatch--rac"
                : "movement-chart__swatch--line"
            }`}
          />
          {t("chart.legend.expected")}
        </span>
        {series.kind === "rac" ? null : (
          <span className="movement-chart__legend-item">
            <span className="movement-chart__swatch movement-chart__swatch--band" />
            {t("chart.legend.band")}
          </span>
        )}
        <span className="movement-chart__legend-item">
          <span className="movement-chart__swatch movement-chart__swatch--zone" />
          {t("chart.legend.zone")}
        </span>
      </div>

    </figure>
  );
}

