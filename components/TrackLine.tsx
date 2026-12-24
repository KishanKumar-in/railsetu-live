import type { CSSProperties } from "react";

export type TrackHighlight = "board" | "dest" | "best";

export interface TrackStation {
  code: string;
  name: string;
}

interface TrackLineProps {
  stations: TrackStation[];
  highlights?: Partial<Record<string, TrackHighlight>>;
  label?: string;
  className?: string;
}

export function TrackLine({ stations, highlights = {}, label, className = "" }: TrackLineProps) {
  if (stations.length === 0) return null;
  const style = { "--track-count": stations.length } as CSSProperties;

  return (
    <div
      className={`track-line ${className}`.trim()}
      style={style}
      role="list"
      aria-label={label}
    >
      <span className="track-rail" aria-hidden="true" />
      {stations.map((station) => {
        const highlight = highlights[station.code] ?? "via";
        return (
          <div
            className="track-stop"
            role="listitem"
            key={station.code}
            title={`${station.code} · ${station.name}`}
          >
            <span className={`track-dot track-dot--${highlight}`} aria-hidden="true" />
            <span className="track-code" aria-hidden="true">
              {station.code}
            </span>
            <span className="sr-only">{station.name}</span>
          </div>
        );
      })}
    </div>
  );
}
