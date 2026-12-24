"use client";

import type { BookingStatus } from "@/lib/data";
import { statusLabelText } from "@/lib/display";
import { useApp } from "./Providers";

interface StatusPillProps {
  status: BookingStatus;
  className?: string;
  /** Optional text override, e.g. "Confirmed" or "RAC pool" in the chart simulator. */
  labelOverride?: string;
}

export function StatusPill({ status, className = "", labelOverride }: StatusPillProps) {
  const { t } = useApp();
  const variant = status.type.toLowerCase();
  return (
    <span className={`status-pill status-pill--${variant} ${className}`.trim()}>
      <span className="status-pill__mark" aria-hidden="true" />
      {labelOverride ?? statusLabelText(t, status)}
    </span>
  );
}
