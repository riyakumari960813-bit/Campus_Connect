import Student from "../models/Student.js";
import AttendanceSession from "../models/AttendanceSession.js";
import CreditEntry from "../models/CreditEntry.js";
import { PENALTY_PER_ABSENCE } from "../config.js";

/**
 * Close a session: everybody who has no record is marked absent, and every absent
 * student gets penalty credits in that subject. Safe to call twice (only the first call acts).
 */
export async function closeSession(sessionId) {
  const now = new Date();
  const s = await AttendanceSession.findOneAndUpdate({ _id: sessionId, status: "open" }, { status: "closed", closedAt: now }, { new: false });
  if (!s) return false;
  const roll = await Student.find({ course: s.course, batch: s.batch, isActive: true }).select("_id");
  const known = new Set(s.records.map(r => String(r.student)));
  const missing = roll.filter(st => !known.has(String(st._id)));
  if (missing.length) {
    await AttendanceSession.updateOne({ _id: s._id }, { $push: { records: { $each: missing.map(st => ({ student: st._id, status: "absent", source: "auto", at: now })) } } });
  }
  const absentIds = [...missing.map(m => m._id), ...s.records.filter(r => r.status === "absent").map(r => r.student)];
  if (absentIds.length) {
    await CreditEntry.insertMany(absentIds.map(id => penaltyEntry(s, id)));
  }
  return true;
}

const penaltyEntry = (s, studentId) => ({
  student: studentId, subject: s.subject, type: "penalty", points: PENALTY_PER_ABSENCE,
  reason: `Absent on ${s.date}`, source: "auto-absent", session: s._id
});

/** Close every session whose time ran out. */
export async function sweepExpired() {
  const due = await AttendanceSession.find({ status: "open", closesAt: { $lte: new Date() } }).select("_id");
  for (const d of due) await closeSession(d._id);
}

/** Create or change one student's record in a session (teacher action) and keep penalties in sync. */
export async function setRecord(sessionId, studentId, status, source = "teacher") {
  const at = new Date();
  const res = await AttendanceSession.updateOne({ _id: sessionId, "records.student": studentId },
    { $set: { "records.$.status": status, "records.$.source": source, "records.$.at": at } });
  if (res.matchedCount === 0) {
    await AttendanceSession.updateOne({ _id: sessionId, "records.student": { $ne: studentId } },
      { $push: { records: { student: studentId, status, source, at } } });
  }
  const s = await AttendanceSession.findById(sessionId).select("status subject date");
  if (s.status !== "closed") return; // open session: penalties are applied when it closes
  const has = await CreditEntry.exists({ session: sessionId, student: studentId, source: "auto-absent" });
  if (status === "absent" && !has) await CreditEntry.create(penaltyEntry(s, studentId));
  if (status === "present" && has) await CreditEntry.deleteMany({ session: sessionId, student: studentId, source: "auto-absent" });
}
