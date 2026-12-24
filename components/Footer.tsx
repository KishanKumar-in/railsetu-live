"use client";

import Link from "next/link";
import { useApp } from "./Providers";
import { IconInfo } from "./icons";

const FOOTER_LINKS = [
  { href: "/#predictor", key: "nav.predictor" },
  { href: "/#chart", key: "nav.chart" },
  { href: "/#alternate", key: "nav.alternate" },
  { href: "/#compare", key: "nav.compare" },
  { href: "/#split", key: "nav.split" },
  { href: "/#saved", key: "nav.saved" },
  { href: "/#tatkal", key: "nav.tatkal" },
  { href: "/#how", key: "nav.how" },
  { href: "/demo", key: "nav.demo" },
] as const;

export function Footer() {
  const { t } = useApp();

  return (
    <footer className="site-footer">
      <div className="mx-auto max-w-[1120px] px-4 py-10 sm:px-5 sm:py-12">
        <div className="grid gap-8 md:grid-cols-[1.35fr_0.8fr_1fr]">
          <div>
            <Link href="/" className="brand brand--footer">
              <span className="brand__text">
                <span className="brand__rail">Rail</span>
                <span>Setu</span>
                <span className="brand__live">
                  <span className="brand__dot" aria-hidden="true" />
                  {t("brand.live")}
                </span>
              </span>
              <span className="sr-only"> — {t("brand.homeSuffix")}</span>
            </Link>
            <p className="mt-4 max-w-[38ch] text-sm leading-relaxed text-[var(--muted)]">
              {t("footer.builtFor")}
            </p>
          </div>

          <div>
            <h2 className="footer-heading">{t("footer.explore")}</h2>
            <ul className="mt-3 space-y-1.5">
              {FOOTER_LINKS.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="footer-link">
                    {t(item.key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="footer-heading">{t("footer.transparency")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
              {t("footer.transparencyBody")}
            </p>
          </div>
        </div>

        <div className="footer-disclaimer mt-9">
          <IconInfo className="h-5 w-5 shrink-0 text-[var(--primary)]" />
          <p>{t("footer.disclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}
