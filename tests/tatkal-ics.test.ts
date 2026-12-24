import assert from "node:assert/strict";
import test from "node:test";
import {
  addIsoDays,
  formatIstClock,
  getCountdownTo,
  getIstParts,
  getNextOpening,
  getTatkalOpening,
  istToUtcDate,
  splitCountdown,
} from "../lib/tatkal";
import {
  escapeIcsText,
  foldIcsLine,
  formatIcsUtc,
  generateIcs,
} from "../lib/ics";

test("IST parts convert UTC to Asia/Kolkata and format the wall clock", () => {
  const justBeforeTen = new Date("2026-09-05T04:29:30.000Z"); // 09:59:30 IST
  const parts = getIstParts(justBeforeTen);
  assert.equal(parts.dateIso, "2026-09-05");
  assert.equal(parts.hour, 9);
  assert.equal(parts.minute, 59);
  assert.equal(parts.time12, "09:59:30 AM");
  assert.equal(formatIstClock(justBeforeTen), "09:59:30 AM");

  const midnightIst = new Date("2026-09-04T18:30:00.000Z"); // 00:00 IST next day
  assert.equal(getIstParts(midnightIst).dateIso, "2026-09-05");
  assert.equal(getIstParts(midnightIst).time12, "12:00:00 AM");
});

test("date helpers roll over months and years without the local time zone", () => {
  assert.equal(addIsoDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addIsoDays("2026-03-01", -1), "2026-02-28");
  assert.equal(istToUtcDate("2026-09-05", 10).toISOString(), "2026-09-05T04:30:00.000Z");
  assert.equal(istToUtcDate("2026-09-05", 11).toISOString(), "2026-09-05T05:30:00.000Z");
});

test("Tatkal opens one day before the journey: AC at 10:00 IST, non-AC at 11:00 IST", () => {
  const ac = getTatkalOpening("2026-09-06", "3A");
  assert.equal(ac.openingDateIso, "2026-09-05");
  assert.equal(ac.openingHour, 10);
  assert.equal(ac.group, "AC");
  assert.equal(ac.opensAtUtc.toISOString(), "2026-09-05T04:30:00.000Z");

  const nonAc = getTatkalOpening("2026-09-06", "SL");
  assert.equal(nonAc.openingDateIso, "2026-09-05");
  assert.equal(nonAc.openingHour, 11);
  assert.equal(nonAc.group, "NON_AC");
  assert.equal(nonAc.opensAtUtc.toISOString(), "2026-09-05T05:30:00.000Z");

  for (const code of ["1A", "2A", "3A", "3E", "CC", "EC"] as const) {
    assert.equal(getTatkalOpening("2026-09-06", code).openingHour, 10, code);
  }
  for (const code of ["SL", "2S"] as const) {
    assert.equal(getTatkalOpening("2026-09-06", code).openingHour, 11, code);
  }
});

test("countdown status is normal, amber under 10 minutes, and open at the opening instant", () => {
  const opening = getTatkalOpening("2026-09-06", "3A");
  const opens = opening.opensAtUtc;

  const early = getCountdownTo(new Date(opens.getTime() - 11 * 60 * 1000), opens);
  assert.equal(early.status, "countdown");
  assert.equal(early.hours, 0);
  assert.equal(early.minutes, 11);
  assert.equal(early.seconds, 0);

  const amber = getCountdownTo(new Date(opens.getTime() - 9 * 60 * 1000 - 5000), opens);
  assert.equal(amber.status, "amber");
  assert.equal(amber.minutes, 9);
  assert.equal(amber.seconds, 5);
  assert.equal(
    amber.totalSeconds,
    amber.days * 86400 + amber.hours * 3600 + amber.minutes * 60 + amber.seconds,
  );

  const atOpening = getCountdownTo(opens, opens);
  assert.equal(atOpening.status, "open");
  assert.equal(atOpening.totalSeconds, 0);

  const after = getCountdownTo(new Date(opens.getTime() + 5000), opens);
  assert.equal(after.status, "open");
});

test("splitCountdown decomposes seconds", () => {
  assert.deepEqual(splitCountdown(3661), {
    totalSeconds: 3661,
    days: 0,
    hours: 1,
    minutes: 1,
    seconds: 1,
  });
  assert.deepEqual(splitCountdown(90061), {
    totalSeconds: 90061,
    days: 1,
    hours: 1,
    minutes: 1,
    seconds: 1,
  });
  assert.equal(splitCountdown(-5).totalSeconds, 0);
});

test("next opening rolls to tomorrow after today's window has opened", () => {
  const beforeTen = new Date("2026-09-05T04:00:00.000Z"); // 09:30 IST
  const nextBefore = getNextOpening(beforeTen, "3A");
  assert.equal(nextBefore.openingDateIso, "2026-09-05");
  assert.equal(nextBefore.journeyDateIso, "2026-09-06");
  assert.equal(nextBefore.opensAtUtc.toISOString(), "2026-09-05T04:30:00.000Z");

  const afterTen = new Date("2026-09-05T05:00:00.000Z"); // 10:30 IST
  const nextAfter = getNextOpening(afterTen, "3A");
  assert.equal(nextAfter.openingDateIso, "2026-09-06");
  assert.equal(nextAfter.journeyDateIso, "2026-09-07");
  assert.equal(nextAfter.opensAtUtc.toISOString(), "2026-09-06T04:30:00.000Z");
});

test("ICS timestamps, escaping and line folding follow RFC 5545 basics", () => {
  assert.equal(formatIcsUtc(new Date("2026-09-05T04:30:00.000Z")), "20260905T043000Z");
  assert.equal(escapeIcsText("Tatkal, 10:00; ready?\nYes"), "Tatkal\\, 10:00\\; ready?\\nYes");
  assert.equal(escapeIcsText("back\\slash"), "back\\\\slash");

  const longLine = `DESCRIPTION:${"क".repeat(40)}`;
  const folded = foldIcsLine(longLine);
  assert.ok(folded.length > 1);
  const encoder = new TextEncoder();
  for (const line of folded) {
    assert.ok(encoder.encode(line).length <= 75, "folded line exceeds 75 octets");
  }
  for (let index = 1; index < folded.length; index += 1) {
    assert.ok(folded[index]!.startsWith(" "), "continuation lines start with a space");
  }
  assert.equal(folded.map((line, index) => (index === 0 ? line : line.slice(1))).join(""), longLine);
});

test("generated ICS is a valid single-event calendar with a 10-minute reminder at opening", () => {
  const opensAt = getTatkalOpening("2026-09-06", "3A").opensAtUtc;
  const startUtc = new Date(opensAt.getTime() - 10 * 60 * 1000);
  const endUtc = new Date(opensAt.getTime() + 10 * 60 * 1000);
  const ics = generateIcs(
    {
      uid: "railsetu-test@railsetu.local",
      startUtc,
      endUtc,
      title: "Tatkal opens for 3A — RailSetu Live demo reminder",
      description: "Demo data, verify IRCTC rules; opens at 10:00 AM IST.",
      alarmDescription: "Tatkal opens in 10 minutes",
    },
    new Date("2026-09-04T10:00:00.000Z"),
  );

  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(ics.includes("\r\nVERSION:2.0\r\n"));
  assert.ok(ics.includes("\r\nBEGIN:VEVENT\r\n"));
  assert.ok(ics.includes("\r\nUID:railsetu-test@railsetu.local\r\n"));
  assert.ok(ics.includes("\r\nDTSTAMP:20260904T100000Z\r\n"));
  assert.ok(ics.includes("\r\nDTSTART:20260905T042000Z\r\n"));
  assert.ok(ics.includes("\r\nDTEND:20260905T044000Z\r\n"));
  assert.ok(ics.includes("\r\nBEGIN:VALARM\r\n"));
  assert.ok(ics.includes("\r\nTRIGGER:PT0S\r\n"));
  assert.ok(ics.includes("\r\nEND:VALARM\r\n"));
  assert.ok(ics.includes("SUMMARY:Tatkal opens for 3A"));
  assert.ok(!ics.includes("\n\n"));
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  assert.equal((ics.match(/END:VEVENT/g) ?? []).length, 1);
  assert.equal((ics.match(/BEGIN:VCALENDAR/g) ?? []).length, 1);
});
