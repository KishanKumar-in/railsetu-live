"use client";

import { SectionHeading } from "./SectionHeading";
import { useApp } from "./Providers";
import { IconInfo, IconSpark } from "./icons";

function TicketDiagram() {
  return (
    <svg viewBox="0 0 220 104" aria-hidden="true" focusable="false">
      <rect x="14" y="20" width="192" height="64" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <path d="M62 20v64" stroke="var(--border-strong)" strokeWidth="1.5" strokeDasharray="4 5" />
      <rect x="25" y="34" width="23" height="6" rx="3" fill="var(--primary)" />
      <rect x="25" y="48" width="16" height="4" rx="2" fill="var(--muted)" />
      <rect x="25" y="58" width="20" height="4" rx="2" fill="var(--muted)" />
      <path d="M82 46h104" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="88" cy="46" r="5" fill="var(--primary)" />
      <circle cx="140" cy="46" r="4.5" fill="var(--surface)" stroke="var(--muted)" strokeWidth="2" />
      <circle cx="186" cy="46" r="5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2.2" />
      <rect x="82" y="60" width="34" height="8" rx="4" fill="var(--warning-bg)" stroke="var(--warning-strong)" strokeWidth="1" />
      <rect x="122" y="60" width="28" height="8" rx="4" fill="var(--success-bg)" />
      <path d="M88 38v-8M88 62v8M186 38v-8M186 62v8" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function GaugeDiagram() {
  return (
    <svg viewBox="0 0 220 104" aria-hidden="true" focusable="false">
      <path d="M50 80a60 60 0 0 1 39-56.5" fill="none" stroke="var(--danger)" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
      <path d="M91 22.5A60 60 0 0 1 153 50" fill="none" stroke="var(--warning-strong)" strokeWidth="5" />
      <path d="M155 51a60 60 0 0 1-1 29" fill="none" stroke="var(--success)" strokeWidth="5" strokeLinecap="round" />
      <path d="M54 80h112" stroke="var(--border)" strokeWidth="2" strokeLinecap="round" />
      <g>
        <path d="M110 74V34" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" transform="rotate(24 110 74)" />
        <circle cx="110" cy="74" r="7" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2.5" />
        <circle cx="110" cy="74" r="2.5" fill="var(--ink)" />
      </g>
      <rect x="80" y="88" width="60" height="8" rx="4" fill="var(--success-bg)" />
    </svg>
  );
}

function SplitDiagram() {
  return (
    <svg viewBox="0 0 220 104" aria-hidden="true" focusable="false">
      <path d="M22 34h54c14 0 18 9 28 14h92" fill="none" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="26" cy="34" r="5" fill="var(--primary)" />
      <circle cx="110" cy="52" r="5" fill="var(--accent)" />
      <circle cx="194" cy="52" r="5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2.2" />
      <path d="M110 52v6" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      <rect x="24" y="68" width="76" height="24" rx="6" fill="var(--success-bg)" stroke="var(--success)" strokeWidth="1.2" />
      <rect x="118" y="68" width="78" height="24" rx="6" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.2" strokeDasharray="3 3" />
      <rect x="34" y="78" width="28" height="4" rx="2" fill="var(--success)" />
      <rect x="129" y="78" width="24" height="4" rx="2" fill="var(--muted)" />
      <path d="M100 80h14" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="2 3" strokeLinecap="round" />
    </svg>
  );
}

const STEP_KEYS = [
  {
    title: "how.step1.title",
    body: "how.step1.body",
    diagram: "how.diagram1",
    number: "01",
    Diagram: TicketDiagram,
  },
  {
    title: "how.step2.title",
    body: "how.step2.body",
    diagram: "how.diagram2",
    number: "02",
    Diagram: GaugeDiagram,
  },
  {
    title: "how.step3.title",
    body: "how.step3.body",
    diagram: "how.diagram3",
    number: "03",
    Diagram: SplitDiagram,
  },
] as const;

export function HowItWorks() {
  const { t } = useApp();

  return (
    <section id="how" className="section section--band" aria-labelledby="how-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading
          id="how-heading"
          eyebrow={t("how.eyebrow")}
          title={t("how.title")}
          description={t("how.desc")}
        />

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {STEP_KEYS.map((step) => {
            const Diagram = step.Diagram;
            return (
              <article key={step.number} className="card how-step">
                <div className="how-step__top">
                  <span className="how-step__number tnum" aria-hidden="true">
                    {step.number}
                  </span>
                  <div className="how-step__diagram" role="img" aria-label={t(step.diagram)}>
                    <Diagram />
                  </div>
                </div>
                <h3 className="mt-4 font-display text-xl leading-snug text-[var(--ink)]">
                  {t(step.title)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{t(step.body)}</p>
              </article>
            );
          })}
        </div>

        <div className="formula-box mt-6">
          <div className="formula-box__head">
            <div>
              <p className="eyebrow">{t("how.formula.badge")}</p>
              <h3 className="mt-1 font-display text-2xl leading-tight text-[var(--ink)] sm:text-3xl">
                {t("how.formula.title")}
              </h3>
            </div>
            <span className="formula-box__icon" aria-hidden="true">
              <IconSpark className="h-5 w-5" />
            </span>
          </div>

          <p className="mt-3 max-w-[78ch] text-[15px] leading-relaxed text-[var(--muted)]">
            {t("how.formula.lead")}
          </p>

          <p className="formula-equation mt-5">
            <code>{t("how.formula.equation")}</code>
          </p>

          <div className="formula-notes mt-5 grid gap-3 sm:grid-cols-3">
            <p>{t("how.formula.k")}</p>
            <p>{t("how.formula.days")}</p>
            <p>{t("how.formula.rac")}</p>
          </div>

          <div className="limits-box mt-5">
            <IconInfo className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]" />
            <div>
              <h4 className="font-semibold text-[var(--ink)]">{t("how.formula.limitsTitle")}</h4>
              <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                {t("how.formula.limits")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
