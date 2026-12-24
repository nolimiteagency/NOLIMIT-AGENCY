import assert from "node:assert/strict";
import { test } from "node:test";
import { computeSlots, workWindows } from "../lib/slots";
import { toHHMM, toLocal, toUtc, weekday, startOfWeek } from "../lib/time";

const tz = "Europe/Paris", day = "2027-03-11"; // un jeudi
const at = (h: string) => toUtc(day, +h.slice(0, 2) * 60 + +h.slice(3), tz).getTime();
const run = (o: Partial<Parameters<typeof computeSlots>[0]>) =>
  computeSlots({
    day, tz, windows: workWindows({ starts: 540, ends: 1080, breakStart: 750, breakEnd: 810 }), appointments: [], blocks: [],
    duration: 60, buffer: 0, step: 30, earliest: 0, latest: Infinity, ...o,
  }).map((t) => toHHMM(toLocal(new Date(t), tz).minutes));

test("respecte les horaires et la pause", () => {
  const s = run({});
  assert.equal(s[0], "09:00");
  assert.ok(s.includes("11:30") && !s.includes("12:00"), "11:30 finit pile à la pause, 12:00 déborde");
  assert.ok(s.includes("13:30") && s.at(-1) === "17:00");
});
test("journée fermée : aucun créneau", () => assert.deepEqual(run({ windows: workWindows(null) }), []));
test("prestation plus longue que la plage", () => assert.deepEqual(run({ duration: 300 }), []));
test("un rendez-vous libère les créneaux qui le touchent sans le chevaucher", () => {
  const s = run({ appointments: [[at("10:00"), at("11:00")]] });
  assert.ok(s.includes("09:00") && s.includes("11:00"));
  for (const x of ["09:30", "10:00", "10:30"]) assert.ok(!s.includes(x), x);
});
test("battement exigé avant et après", () => {
  const s = run({ buffer: 15, step: 15, appointments: [[at("10:30"), at("11:15")]] }); // 10:30–11:00 + 15
  assert.ok(s.includes("09:15") && !s.includes("09:30"));
  assert.ok(s.includes("11:15") && !s.includes("11:00"));
});
test("créneau bloqué et délai minimum", () => {
  assert.ok(!run({ blocks: [[at("16:00"), at("18:00")]] }).includes("15:30"));
  assert.equal(run({ earliest: at("14:10") })[0], "14:30");
});
test("changement d'heure : 9 h reste 9 h", () => {
  assert.equal(toUtc("2027-03-27", 540, tz).toISOString(), "2027-03-27T08:00:00.000Z");
  assert.equal(toUtc("2027-03-28", 540, tz).toISOString(), "2027-03-28T07:00:00.000Z");
  assert.equal(toUtc("2027-10-31", 540, tz).toISOString(), "2027-10-31T08:00:00.000Z");
});
test("semaine ISO", () => {
  assert.equal(weekday("2027-03-14"), 7);
  assert.equal(startOfWeek("2027-03-14"), "2027-03-08");
});
