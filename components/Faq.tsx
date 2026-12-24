"use client";

import { SectionHeading } from "./SectionHeading";
import { useApp } from "./Providers";
import { IconChevronDown } from "./icons";

const FAQ_ITEMS = [
  { q: "faq.q1", a: "faq.a1" },
  { q: "faq.q2", a: "faq.a2" },
  { q: "faq.q3", a: "faq.a3" },
  { q: "faq.q4", a: "faq.a4" },
  { q: "faq.q5", a: "faq.a5" },
] as const;

export function Faq() {
  const { t } = useApp();

  return (
    <section id="faq" className="section" aria-labelledby="faq-heading">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-5">
        <SectionHeading id="faq-heading" eyebrow={t("faq.eyebrow")} title={t("faq.title")} />

        <div className="faq-list mt-7">
          {FAQ_ITEMS.map((item, index) => (
            <details key={item.q} className="faq-item" open={index === 0}>
              <summary className="faq-item__summary">
                <span>{t(item.q)}</span>
                <IconChevronDown className="faq-item__chevron h-5 w-5 shrink-0" />
              </summary>
              <p className="faq-item__answer">{t(item.a)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
