import type { ReactNode } from "react";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  id?: string;
  children?: ReactNode;
}

export function SectionHeading({ eyebrow, title, description, id, children }: SectionHeadingProps) {
  return (
    <div className="section-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {description ? <p className="section-desc">{description}</p> : null}
      {children}
    </div>
  );
}
