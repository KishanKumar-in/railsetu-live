"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "./Providers";
import { IconClose, IconMenu, IconMoon, IconSun } from "./icons";

const NAV_ITEMS = [
  { href: "/#predictor", key: "nav.predictor" },
  { href: "/#chart", key: "nav.chart" },
  { href: "/#alternate", key: "nav.alternate" },
  { href: "/#compare", key: "nav.compare" },
  { href: "/#split", key: "nav.split" },
  { href: "/#saved", key: "nav.saved" },
  { href: "/#tatkal", key: "nav.tatkal" },
  { href: "/#how", key: "nav.how" },
] as const;

function BrandMark() {
  return (
    <span className="brand__mark" aria-hidden="true">
      <svg viewBox="0 0 28 28" fill="none" focusable="false">
        <rect width="28" height="28" rx="7" fill="var(--primary)" />
        <path d="M6 16.5h16" stroke="var(--primary-ink)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="9.5" cy="16.5" r="2.2" fill="var(--primary-ink)" />
        <circle cx="18.5" cy="16.5" r="2" fill="var(--primary)" stroke="var(--primary-ink)" strokeWidth="1.6" />
        <path d="M14 10.5v12" stroke="var(--accent)" strokeWidth="1.8" strokeDasharray="2 2.4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function BrandText() {
  const { t } = useApp();
  return (
    <span className="brand__text">
      <span className="brand__rail">Rail</span>
      <span>Setu</span>
      <span className="brand__live">
        <span className="brand__dot" aria-hidden="true" />
        {t("brand.live")}
      </span>
    </span>
  );
}

export function Header() {
  const { t, language, setLanguage, theme, toggleTheme } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="mx-auto flex h-[68px] max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-5">
        <Link href="/" className="brand" onClick={closeMenu}>
          <BrandMark />
          <BrandText />
          <span className="sr-only"> — {t("brand.homeSuffix")}</span>
        </Link>

        <nav className="hidden items-center gap-0 xl:flex" aria-label={t("nav.label")}>
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="nav-link">
              {t(item.key)}
            </a>
          ))}
          <Link href="/demo" className="nav-link nav-link--demo">
            {t("nav.demo")}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="lang-toggle hidden xl:flex" role="group" aria-label={t("lang.label")}>
            <button
              type="button"
              lang="en"
              className={`lang-toggle__btn ${language === "en" ? "is-active" : ""}`.trim()}
              aria-pressed={language === "en"}
              onClick={() => setLanguage("en")}
            >
              EN
            </button>
            <button
              type="button"
              lang="hi"
              className={`lang-toggle__btn ${language === "hi" ? "is-active" : ""}`.trim()}
              aria-pressed={language === "hi"}
              onClick={() => setLanguage("hi")}
            >
              हिंदी
            </button>
          </div>

          <button
            type="button"
            className="icon-btn"
            aria-label={theme === "light" ? t("theme.toDark") : t("theme.toLight")}
            aria-pressed={theme === "dark"}
            onClick={toggleTheme}
          >
            {theme === "light" ? <IconMoon className="h-5 w-5" /> : <IconSun className="h-5 w-5" />}
          </button>

          <button
            type="button"
            className="icon-btn xl:hidden"
            aria-label={menuOpen ? t("nav.closeMenu") : t("nav.menu")}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <IconClose className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div id="mobile-menu" className="mobile-menu xl:hidden">
          <nav className="mobile-menu__nav" aria-label={t("nav.label")}>
            {NAV_ITEMS.map((item) => (
              <a key={item.href} href={item.href} className="mobile-menu__link" onClick={closeMenu}>
                {t(item.key)}
              </a>
            ))}
            <Link href="/demo" className="mobile-menu__link mobile-menu__link--demo" onClick={closeMenu}>
              {t("nav.demo")}
            </Link>
          </nav>
          <div className="mobile-menu__controls">
            <span className="field-label">{t("lang.label")}</span>
            <div className="lang-toggle flex" role="group" aria-label={t("lang.label")}>
              <button
                type="button"
                lang="en"
                className={`lang-toggle__btn ${language === "en" ? "is-active" : ""}`.trim()}
                aria-pressed={language === "en"}
                onClick={() => setLanguage("en")}
              >
                EN
              </button>
              <button
                type="button"
                lang="hi"
                className={`lang-toggle__btn ${language === "hi" ? "is-active" : ""}`.trim()}
                aria-pressed={language === "hi"}
                onClick={() => setLanguage("hi")}
              >
                हिंदी
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
