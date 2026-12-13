import AttendanceSession from "../models/AttendanceSession.js";
import CreditEntry from "../models/CreditEntry.js";
import Subject from "../models/Subject.js";
import { tally, monthlyBreakdown, summariseCredits } from "./logic.js";
import { dateStr, isMonth, isYear } from "../config.js";

const closedSessions = (student, datePrefix) => AttendanceSession
  .find({ course: student.course, batch: student.batch, status: "closed", date: { $regex: `^${datePrefix}` } })
  .populate("subject", "name code");

/** Monthly + yearly attendance for one student. Used by both the student and teacher sites. */
export async function attendanceSummary(student, { month, year } = {}) {
  const today = dateStr();
  year = isYear(year) ? year : today.slice(0, 4);
  month = isMonth(month) ? month : today.slice(0, 7);
  const yearSessions = await closedSessions(student, year);
  const monthSessions = yearSessions.filter(s => s.date.startsWith(month));
  return {
    month, year,
    monthly: tally(monthSessions, student._id),
    yearly: { ...tally(yearSessions, student._id), months: monthlyBreakdown(yearSessions, student._id, year) }
  };
}

export async function creditSummary(student) {
  const [subjects, entries] = await Promise.all([
    Subject.find({ course: student.course, batch: student.batch }).sort({ name: 1 }),
    CreditEntry.find({ student: student._id }).sort({ createdAt: -1 }).populate("subject", "name code").populate("by", "name")
  ]);
  return {
    ...summariseCredits(entries, subjects),
    history: entries.slice(0, 100).map(e => ({
      _id: e._id, type: e.type, points: e.points, reason: e.reason, source: e.source,
      subject: e.subject?.name || "", by: e.by?.name || (e.source === "auto-absent" ? "Automatic (absent)" : ""), at: e.createdAt
    }))
  };
}
