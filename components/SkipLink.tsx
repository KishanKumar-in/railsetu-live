"use client";

import { useApp } from "./Providers";

export function SkipLink() {
  const { t } = useApp();
  return (
    <a className="skip-link" href="#main-content">
      {t("common.skipToContent")}
    </a>
  );
}
