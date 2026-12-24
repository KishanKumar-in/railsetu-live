import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_SCENARIOS,
  addScenario,
  buildScenarioCopyText,
  buildShareUrl,
  compareScenarioSnapshots,
  createScenario,
  decodeScenarioSearch,
  deleteScenario,
  encodeScenarioSearch,
  formToPredictorInput,
  getScenarioFare,
  parseStoredScenarios,
  scenarioToForm,
  suggestScenarioName,
  type ScenarioDraft,
  type ScenarioForm,
  type ScenarioSnapshot,
} from "../lib/scenarios";
import { predict } from "../lib/predictor";
import { translate } from "../lib/i18n";
import type { TranslateFn } from "../lib/display";

const defaultForm: ScenarioForm = {
  trainNumber: "15934",
  classCode: "3A",
  statusType: "WL",
  wlNumber: 46,
  daysLeft: 4,
  quota: "GN",
  routeType: "long",
  season: "normal",
};

const tEn: TranslateFn = (key, params) => translate("en", key, params);
const tHi: TranslateFn = (key, params) => translate("hi", key, params);

function draft(overrides: Partial<ScenarioDraft> = {}): ScenarioDraft {
  return {
    ...defaultForm,
    name: "Test scenario",
    source: "predictor",
    ...overrides,
  };
}

function snapshotAt(index: number, overrides: Partial<ScenarioDraft> = {}): ScenarioSnapshot {
  return createScenario(draft({ name: `Scenario ${index}`, ...overrides }), {
    id: `id-${index}`,
    nowIso: new Date(Date.UTC(2026, 8, 1, 0, 0, index)).toISOString(),
  });
}

test("createScenario snapshots the predictor result and fare without changing the predictor", () => {
  const scenario = createScenario(draft(), {
    id: "abc",
    nowIso: "2026-09-01T10:00:00.000Z",
  });
  assert.equal(scenario.predictedPercent, predict(formToPredictorInput(defaultForm)).percent);
  assert.equal(scenario.predictedPercent, 30);
  assert.equal(scenario.predictedLabel, "unlikely");
  assert.equal(scenario.fare, 1270);
  assert.equal(scenario.source, "predictor");
  assert.equal(scenario.name, "Test scenario");
  assert.equal(MAX_SCENARIOS, 20);

  const rac = createScenario(
    draft({ statusType: "RAC", wlNumber: 12, trainNumber: "12011", classCode: "CC", routeType: "short", daysLeft: 1 }),
    { id: "rac", nowIso: "2026-09-01T10:00:00.000Z" },
  );
  assert.equal(rac.predictedPercent, 93);
  assert.equal(rac.fare, 840);

  const split = createScenario(draft({ name: "  Split plan  ", fare: 600 }), {
    id: "split",
    nowIso: "2026-09-01T10:00:00.000Z",
  });
  assert.equal(split.fare, 600);
  assert.equal(split.name, "Split plan");
  assert.equal(getScenarioFare({ ...defaultForm, trainNumber: "" }), null);
});

test("save/load form round-trip and delete return the removed snapshot", () => {
  const scenario = snapshotAt(1);
  assert.deepEqual(scenarioToForm(scenario), defaultForm);
  const removed = deleteScenario([scenario], scenario.id);
  assert.equal(removed.removed?.id, scenario.id);
  assert.deepEqual(removed.list, []);
  assert.equal(deleteScenario([], "missing").removed, null);
});

test("scenario list is capped at 20 with oldest-eviction reported", () => {
  let list: ScenarioSnapshot[] = [];
  for (let index = 0; index < 20; index += 1) {
    const result = addScenario(list, snapshotAt(index));
    assert.equal(result.evicted, null);
    list = result.list;
  }
  assert.equal(list.length, 20);
  const overflow = addScenario(list, snapshotAt(20));
  assert.equal(overflow.list.length, 20);
  assert.equal(overflow.evicted?.id, "id-0");
  assert.equal(overflow.list[0]?.id, "id-20");
  assert.ok(!overflow.list.some((item) => item.id === "id-0"));
  assert.ok(overflow.list.some((item) => item.id === "id-19"));
});

test("parseStoredScenarios handles malformed JSON and drops invalid entries safely", () => {
  assert.deepEqual(parseStoredScenarios(""), []);
  assert.deepEqual(parseStoredScenarios("{not json"), []);
  assert.deepEqual(parseStoredScenarios('{"not":"an array"}'), []);
  assert.deepEqual(parseStoredScenarios("[null, 3, \"x\", {\"id\":\"only\"}]"), []);
  const valid = snapshotAt(2);
  const invalid = [
    { ...valid, id: "bad-wl", wlNumber: 999 },
    { ...valid, id: "bad-train", trainNumber: "00000" },
    { ...valid, id: "bad-class", classCode: "XX" },
    { ...valid, id: "bad-status", statusType: "AVL" },
    { ...valid, id: "bad-percent", predictedPercent: 150 },
  ];
  const parsed = parseStoredScenarios(JSON.stringify([valid, ...invalid]));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0]?.id, valid.id);
  const roundTrip = parseStoredScenarios(JSON.stringify([valid]));
  assert.deepEqual(roundTrip[0], valid);
});

test("URL encode → decode round-trips every field for WL, RAC, zero days and any-train forms", () => {
  const forms: ScenarioForm[] = [
    defaultForm,
    {
      trainNumber: "12057",
      classCode: "CC",
      statusType: "RAC",
      wlNumber: 12,
      daysLeft: 0,
      quota: "PT",
      routeType: "short",
      season: "festival",
    },
    {
      trainNumber: "12609",
      classCode: "2A",
      statusType: "WL",
      wlNumber: 1,
      daysLeft: 30,
      quota: "SS",
      routeType: "long",
      season: "summer",
    },
    {
      trainNumber: "",
      classCode: "EC",
      statusType: "RAC",
      wlNumber: 300,
      daysLeft: 7,
      quota: "LD",
      routeType: "short",
      season: "normal",
    },
  ];
  for (const form of forms) {
    const query = encodeScenarioSearch(form);
    const params = new URLSearchParams(query);
    assert.equal(params.get("train"), form.trainNumber);
    assert.equal(params.get("class"), form.classCode);
    assert.equal(params.get("wl"), String(form.wlNumber));
    assert.equal(params.get("days"), String(form.daysLeft));
    assert.equal(params.get("quota"), form.quota);
    assert.equal(params.get("season"), form.season);
    assert.equal(params.get("routeType"), form.routeType);
    assert.equal(params.get("status"), form.statusType);

    const decoded = decodeScenarioSearch(`?${query}`, { ...defaultForm, trainNumber: "" });
    assert.equal(decoded.applied, true);
    assert.deepEqual(decoded.form, form);

    const url = buildShareUrl("https://railsetu.example", "/", form);
    assert.ok(url.startsWith("https://railsetu.example/?"));
    const fromUrl = decodeScenarioSearch(new URL(url).search, defaultForm);
    assert.deepEqual(fromUrl.form, form);
  }
});

test("malformed URL params are ignored field by field and never throw", () => {
  const base = { ...defaultForm };
  const empty = decodeScenarioSearch("", base);
  assert.equal(empty.applied, false);
  assert.deepEqual(empty.form, base);

  const garbage = decodeScenarioSearch(
    "?train=99999&class=ZZ&status=XX&wl=abc&days=99&quota=QQ&routeType=??&season=winter&extra=%3Cscript%3E",
    base,
  );
  assert.equal(garbage.applied, false);
  assert.deepEqual(garbage.form, base);

  const tooBig = decodeScenarioSearch("?wl=9999&days=31&status=AVL", base);
  assert.equal(tooBig.applied, false);
  assert.deepEqual(tooBig.form, base);

  const partial = decodeScenarioSearch("?wl=46.5&days=-3&quota=LD", base);
  assert.equal(partial.applied, true);
  assert.equal(partial.form.quota, "LD");
  assert.equal(partial.form.wlNumber, 46);
  assert.equal(partial.form.daysLeft, 4);

  const scriptTrain = decodeScenarioSearch("?train=%3Cscript%3Ealert(1)%3C%2Fscript%3E", base);
  assert.equal(scriptTrain.applied, false);
  assert.equal(scriptTrain.form.trainNumber, "15934");

  const invalidClass = decodeScenarioSearch("?train=12057&class=3A", base);
  assert.equal(invalidClass.applied, true);
  assert.equal(invalidClass.form.trainNumber, "12057");
  assert.equal(invalidClass.form.classCode, "2S");
  assert.equal(invalidClass.form.routeType, "short");
  assert.equal(base.trainNumber, "15934", "base form is not mutated");
});

test("comparing two saved snapshots computes chance, fare and better scenario", () => {
  const first = createScenario(draft(), { id: "a", nowIso: "2026-09-01T10:00:00.000Z" });
  const second = createScenario(
    draft({ trainNumber: "15945", classCode: "SL", wlNumber: 2 }),
    { id: "b", nowIso: "2026-09-01T10:01:00.000Z" },
  );
  const comparison = compareScenarioSnapshots(first, second);
  assert.equal(comparison.percentDelta, 66);
  assert.equal(comparison.fareDelta, -785);
  assert.equal(comparison.better, "b");
  assert.equal(compareScenarioSnapshots(second, first).better, "a");

  const tie = compareScenarioSnapshots(first, first);
  assert.equal(tie.percentDelta, 0);
  assert.equal(tie.fareDelta, 0);
  assert.equal(tie.better, "tie");

  const noFare = compareScenarioSnapshots({ ...first, fare: null }, second);
  assert.equal(noFare.fareDelta, null);
});

test("copy summary includes percent, verdict, best alternate boarding and demo disclaimer in EN and HI", () => {
  const en = buildScenarioCopyText(tEn, defaultForm);
  assert.match(en, /15934/);
  assert.match(en, /WL 46/);
  assert.match(en, /30% \(Unlikely\)/);
  assert.match(en, /Don't just wait/);
  assert.match(en, /Best alternate boarding:/);
  assert.match(en, /GHY/);
  assert.match(en, /100% chance/);
  assert.match(en, /Demo data — not live IRCTC availability\./);

  const hi = buildScenarioCopyText(tHi, defaultForm);
  assert.match(hi, /15934/);
  assert.match(hi, /WL 46/);
  assert.match(hi, /30%/);
  assert.match(hi, /बेहतरीन दूसरा बोर्डिंग स्टेशन/);
  assert.match(hi, /GHY/);
  assert.match(hi, /डेमो डेटा — लाइव IRCTC उपलब्धता नहीं।/);
  assert.notEqual(en, hi);

  const anyTrain = buildScenarioCopyText(tEn, { ...defaultForm, trainNumber: "" });
  assert.match(anyTrain, /pick a train/);
  const noAlternate = buildScenarioCopyText(tEn, {
    ...defaultForm,
    trainNumber: "12011",
    classCode: "CC",
    wlNumber: 72,
    daysLeft: 4,
    routeType: "short",
  });
  assert.match(noAlternate, /no other boarding point/);
  assert.match(noAlternate, /Demo data/);
});

test("suggested scenario name follows the train/class/waitlist pattern", () => {
  assert.equal(suggestScenarioName(defaultForm, "4 days", "Any train"), "15934 3A WL46 — 4 days");
  assert.equal(
    suggestScenarioName({ ...defaultForm, trainNumber: "", statusType: "RAC", wlNumber: 7 }, "1 day", "Any train"),
    "Any train 3A RAC7 — 1 day",
  );
});
