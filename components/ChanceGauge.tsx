"use client";

import { useEffect, useState } from "react";

interface ChanceGaugeProps {
  percent: number;
  ariaLabel: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

const CX = 120;
const CY = 122;
const TRACK_RADIUS = 92;
const ZONE_RADIUS = 111;

function polar(radius: number, angleDegrees: number): { x: number; y: number } {
  const radians = (angleDegrees * Math.PI) / 180;
  return {
    x: CX + radius * Math.cos(radians),
    y: CY - radius * Math.sin(radians),
  };
}

function arcPath(radius: number, startDegrees: number, endDegrees: number): string {
  const start = polar(radius, startDegrees);
  const end = polar(radius, endDegrees);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function ChanceGauge({
  percent,
  ariaLabel,
  label,
  compact = false,
  className = "",
}: ChanceGaugeProps) {
  const clamped = clampPercent(percent);
  const [animatedPercent, setAnimatedPercent] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setAnimatedPercent(clamped));
    return () => window.cancelAnimationFrame(frame);
  }, [clamped]);

  const tone = clamped < 35 ? "danger" : clamped <= 70 ? "warning" : "success";
  const needleDegrees = (animatedPercent - 50) * 1.8;
  const zoneDangerEnd = 180 - 35 * 1.8; // 117°
  const zoneWarningEnd = 180 - 70 * 1.8; // 54°

  return (
    <div
      className={`gauge gauge--${tone} ${compact ? "gauge--compact" : ""} ${className}`.trim()}
      role="img"
      aria-label={ariaLabel}
    >
      <svg className="gauge__svg" viewBox="0 0 240 142" aria-hidden="true" focusable="false">
        <path
          d={arcPath(ZONE_RADIUS, 180, zoneDangerEnd)}
          fill="none"
          stroke="var(--danger)"
          strokeWidth="4"
          strokeLinecap="butt"
        />
        <path
          d={arcPath(ZONE_RADIUS, zoneDangerEnd, zoneWarningEnd)}
          fill="none"
          stroke="var(--warning-strong)"
          strokeWidth="4"
          strokeLinecap="butt"
        />
        <path
          d={arcPath(ZONE_RADIUS, zoneWarningEnd, 0)}
          fill="none"
          stroke="var(--success)"
          strokeWidth="4"
          strokeLinecap="butt"
        />

        <path
          d={arcPath(TRACK_RADIUS, 180, 0)}
          fill="none"
          stroke="var(--border)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          className="gauge__arc"
          d={arcPath(TRACK_RADIUS, 180, 0)}
          fill="none"
          stroke="var(--gauge-color)"
          strokeWidth="14"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - animatedPercent}
        />

        <g
          className="gauge__needle"
          style={{ transform: `rotate(${needleDegrees}deg)` }}
          aria-hidden="true"
        >
          <line x1={CX} y1={CY} x2={CX} y2={CY - 62} stroke="var(--ink)" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx={CX} cy={CY} r="8" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
          <circle cx={CX} cy={CY} r="2.5" fill="var(--ink)" />
        </g>
      </svg>

      <div className="gauge__readout" aria-hidden="true">
        <div className="gauge__percent tnum">
          {clamped}
          <span>%</span>
        </div>
        {label ? <div className="gauge__label">{label}</div> : null}
      </div>
    </div>
  );
}
