import { IconRoute } from "./icons";

interface EmptyStateProps {
  title: string;
  body: string;
}

export function EmptyState({ title, body }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon" aria-hidden="true">
        <IconRoute className="h-5 w-5" />
      </span>
      <div>
        <p className="font-semibold text-[var(--ink)]">{title}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">{body}</p>
      </div>
    </div>
  );
}
