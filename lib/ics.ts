export interface IcsEventInput {
  uid: string;
  startUtc: Date;
  endUtc: Date;
  title: string;
  description: string;
  location?: string;
  alarmDescription?: string;
}

/** Format a Date as an RFC 5545 UTC timestamp: YYYYMMDDTHHMMSSZ. */
export function formatIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n/g, "\\n")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Fold an iCalendar content line to at most 75 octets per RFC 5545 §3.1.
 * Continuation lines start with a single space. Iterating code points keeps
 * multi-byte UTF-8 characters and surrogate pairs intact.
 */
export function foldIcsLine(line: string): string[] {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = 75;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (bytes + charBytes > limit && current.length > 0) {
      lines.push(current);
      current = " ";
      bytes = 1;
      limit = 75;
    }
    current += char;
    bytes += charBytes;
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

/** Build a valid single-event VCALENDAR. The event time is supplied in UTC. */
export function generateIcs(input: IcsEventInput, now: Date = new Date()): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RailSetu Live//Demo Tatkal Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.uid}`,
    `DTSTAMP:${formatIcsUtc(now)}`,
    `DTSTART:${formatIcsUtc(input.startUtc)}`,
    `DTEND:${formatIcsUtc(input.endUtc)}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
  ];

  if (input.location) {
    lines.push(`LOCATION:${escapeIcsText(input.location)}`);
  }

  lines.push(
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(input.alarmDescription ?? input.title)}`,
    "TRIGGER:PT0S",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  );

  return lines.flatMap(foldIcsLine).join("\r\n") + "\r\n";
}
