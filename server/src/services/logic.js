// Pure functions (no database) so they are easy to test.

/** Count present/absent per subject for one student over a list of CLOSED sessions. */
export function tally(sessions, studentId) {
  const sid = String(studentId);
  const bySubject = new Map();
  const days = [];
  for (const s of sessions) {
    const rec = s.records.find(r => String(r.student) === sid);
    if (!rec) continue; // student was not on the roll for this class
    const key = String(s.subject._id || s.subject);
    if (!bySubject.has(key)) bySubject.set(key, { subjectId: key, subject: s.subject.name || "", code: s.subject.code || "", total: 0, present: 0, absent: 0 });
    const row = bySubject.get(key);
    row.total++; row[rec.status]++;
    days.push({ date: s.date, subject: s.subject.name || "", status: rec.status });
  }
  const subjects = [...bySubject.values()].map(r => ({ ...r, percentage: pct(r.present, r.total) }));
  const overall = subjects.reduce((a, r) => ({ total: a.total + r.total, present: a.present + r.present, absent: a.absent + r.absent }), { total: 0, present: 0, absent: 0 });
  overall.percentage = pct(overall.present, overall.total);
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { subjects, overall, days };
}
export const pct = (p, t) => (t ? Math.round((p / t) * 1000) / 10 : null);

/** Split a student's classes into 12 months of a year. */
export function monthlyBreakdown(sessions, studentId, year) {
  return Array.from({ length: 12 }, (_, i) => {
    const m = `${year}-${String(i + 1).padStart(2, "0")}`;
    const t = tally(sessions.filter(s => s.date.startsWith(m)), studentId).overall;
    return { month: m, ...t };
  });
}

/**
 * Seat students in roll-number order, hall by hall, row by row.
 * halls: [{name, rows, seatsPerRow}]. Throws if the halls are too small.
 */
export function assignSeats(students, halls) {
  const sorted = [...students].sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
  const capacity = halls.reduce((n, h) => n + h.rows * h.seatsPerRow, 0);
  if (capacity < sorted.length) {
    const err = new Error(`Halls hold ${capacity} seats but ${sorted.length} students need seats. Add more halls or seats.`);
    err.status = 400; throw err;
  }
  const out = []; let i = 0;
  for (const h of halls) for (let r = 1; r <= h.rows; r++) for (let s = 1; s <= h.seatsPerRow; s++) {
    if (i >= sorted.length) return out;
    out.push({ student: sorted[i++]._id, hall: h.name, row: r, seat: s });
  }
  return out;
}

/** Sum a ledger into per-subject penalty balances (never below 0) and a bonus total. */
export function summariseCredits(entries, subjects) {
  const penaltyBy = new Map(); let bonus = 0;
  for (const e of entries) {
    if (e.type === "bonus") bonus += e.points;
    else { const k = String(e.subject?._id || e.subject || "general"); penaltyBy.set(k, (penaltyBy.get(k) || 0) + e.points); }
  }
  const perSubject = subjects.map(s => ({ subjectId: String(s._id), subject: s.name, code: s.code, penalty: Math.max(0, penaltyBy.get(String(s._id)) || 0) }));
  return { perSubject, totalPenalty: perSubject.reduce((n, s) => n + s.penalty, 0), bonus: Math.max(0, bonus) };
}
