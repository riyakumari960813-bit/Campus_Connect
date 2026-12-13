import test from "node:test";
import assert from "node:assert/strict";
import { tally, monthlyBreakdown, assignSeats, summariseCredits, pct } from "../src/services/logic.js";

const sub = (id, name) => ({ _id: id, name, code: name });
const sess = (date, subject, recs) => ({ date, subject, records: recs.map(([student, status]) => ({ student, status })) });
const C = sub("c", "C"), D = sub("d", "DS");
const sessions = [
  sess("2026-11-02", C, [["s1", "present"], ["s2", "absent"]]),
  sess("2026-11-03", C, [["s1", "absent"], ["s2", "present"]]),
  sess("2026-11-03", D, [["s1", "present"], ["s2", "present"]]),
  sess("2026-12-01", D, [["s1", "present"]]),
  sess("2026-12-02", D, [["s2", "present"]])      // s1 not on roll -> not counted
];

test("percentage", () => { assert.equal(pct(2, 3), 66.7); assert.equal(pct(0, 0), null); });
test("tally per subject and overall", () => {
  const t = tally(sessions.slice(0, 3), "s1");
  assert.deepEqual(t.overall, { total: 3, present: 2, absent: 1, percentage: 66.7 });
  assert.equal(t.subjects.find(x => x.subject === "C").absent, 1);
});
test("student not on roll is not counted", () => assert.equal(tally(sessions, "s1").overall.total, 4));
test("monthly breakdown", () => {
  const m = monthlyBreakdown(sessions, "s1", "2026");
  assert.equal(m[10].total, 3); assert.equal(m[11].total, 1); assert.equal(m[0].total, 0);
});
test("seats go in roll-number order and fill halls", () => {
  const st = ["B10", "B2", "B1"].map(r => ({ _id: r, rollNo: r }));
  const seats = assignSeats(st, [{ name: "A", rows: 1, seatsPerRow: 2 }, { name: "B", rows: 1, seatsPerRow: 2 }]);
  assert.deepEqual(seats.map(s => [s.student, s.hall, s.row, s.seat]), [["B1", "A", 1, 1], ["B2", "A", 1, 2], ["B10", "B", 1, 1]]);
});
test("too few seats is rejected", () => assert.throws(() => assignSeats([{ _id: 1, rollNo: "1" }, { _id: 2, rollNo: "2" }], [{ name: "A", rows: 1, seatsPerRow: 1 }]), /hold 1 seats/));
test("credit summary: penalties per subject, floor at zero, bonus", () => {
  const subjects = [{ _id: "c", name: "C", code: "C" }, { _id: "d", name: "D", code: "D" }];
  const s = summariseCredits([
    { type: "penalty", subject: "c", points: 2 }, { type: "penalty", subject: "c", points: 2 }, { type: "penalty", subject: "c", points: -2 },
    { type: "penalty", subject: "d", points: 2 }, { type: "bonus", points: 5 }], subjects);
  assert.equal(s.perSubject[0].penalty, 2); assert.equal(s.perSubject[1].penalty, 2); assert.equal(s.totalPenalty, 4); assert.equal(s.bonus, 5);
});
