"use client";

import { useApp } from "./Providers";
import { IconInfo } from "./icons";

interface DemoBadgeProps {
  compact?: boolean;
  className?: string;
}

export function DemoBadge({ compact = false, className = "" }: DemoBadgeProps) {
  const { t } = useApp();
  const label = compact ? t("common.demoBadgeShort") : t("common.demoBadge");
  return (
    <span className={`demo-badge ${className}`.trim()}>
      <IconInfo className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
