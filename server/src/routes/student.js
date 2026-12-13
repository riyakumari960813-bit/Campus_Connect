import { Router } from "express";
import AttendanceSession from "../models/AttendanceSession.js";
import Subject from "../models/Subject.js";
import Exam from "../models/Exam.js";
import { protect } from "../middleware/auth.js";
import { sweepExpired, closeSession } from "../services/attendance.js";
import { attendanceSummary, creditSummary } from "../services/studentData.js";
import { COLLEGE_NAME } from "../config.js";

const r = Router();
r.use(protect("student"));

const profile = s => ({ _id: s._id, name: s.name, gender: s.gender || "", rollNo: s.rollNo, collegeId: s.collegeId, management: s.management || "", email: s.email, gmail: s.gmail || "", course: s.course, batch: s.batch, semester: s.semester, phone: s.phone });

r.get("/me", async (req, res, next) => {
  try {
    const subjects = await Subject.find({ course: req.user.course, batch: req.user.batch }).sort({ name: 1 }).select("name code");
    res.json({ ...profile(req.user), collegeName: COLLEGE_NAME, subjects });
  } catch (e) { next(e); }
});

/* ---------- Attendance ---------- */
// Classes whose attendance the teacher has opened right now
r.get("/attendance/open", async (req, res, next) => {
  try {
    await sweepExpired();
    const list = await AttendanceSession.find({ course: req.user.course, batch: req.user.batch, status: "open" })
      .populate("subject", "name code").sort({ openedAt: -1 });
    res.json(list.map(s => {
      const mine = s.records.find(x => String(x.student) === String(req.user._id));
      return { _id: s._id, subject: s.subject?.name, code: s.subject?.code, date: s.date, closesAt: s.closesAt, marked: mine?.status || null };
    }));
  } catch (e) { next(e); }
});

r.post("/attendance/mark", async (req, res, next) => {
  try {
    const { sessionId, code } = req.body || {};
    if (!sessionId || !code) return res.status(400).json({ message: "Enter the attendance code shown by your teacher." });
    const s = await AttendanceSession.findById(sessionId).catch(() => null);
    if (!s || s.course !== req.user.course || s.batch !== req.user.batch) return res.status(404).json({ message: "Attendance session not found." });
    if (s.status !== "open" || s.closesAt <= new Date()) {
      await closeSession(s._id);
      return res.status(400).json({ message: "Attendance for this class is closed." });
    }
    if (String(code).trim() !== s.code) return res.status(400).json({ message: "Wrong attendance code." });
    const done = await AttendanceSession.updateOne(
      { _id: s._id, status: "open", closesAt: { $gt: new Date() }, "records.student": { $ne: req.user._id } },
      { $push: { records: { student: req.user._id, status: "present", source: "self", at: new Date() } } });
    if (!done.modifiedCount) return res.status(400).json({ message: "Your attendance is already recorded for this class." });
    res.json({ message: "Attendance marked present." });
  } catch (e) { next(e); }
});

r.get("/attendance/summary", async (req, res, next) => {
  try { await sweepExpired(); res.json(await attendanceSummary(req.user, req.query)); } catch (e) { next(e); }
});

/* ---------- Credits ---------- */
r.get("/credits", async (req, res, next) => {
  try { res.json(await creditSummary(req.user)); } catch (e) { next(e); }
});

/* ---------- Exams ---------- */
const mySeat = (exam, id) => exam.seating.find(x => String(x.student) === String(id)) || null;
const blocked = (exam, id) => exam.withheld.some(x => String(x) === String(id));

r.get("/exams", async (req, res, next) => {
  try {
    const exams = await Exam.find({ course: req.user.course, batch: req.user.batch }).populate("papers.subject", "name code").sort({ createdAt: -1 });
    res.json(exams.map(e => {
      const seat = mySeat(e, req.user._id);
      return {
        _id: e._id, title: e.title,
        papers: [...e.papers].sort((a, b) => (a.date || "").localeCompare(b.date || "")).map(p => ({ subject: p.subject?.name, code: p.subject?.code, date: p.date, startTime: p.startTime, endTime: p.endTime, maxMarks: p.maxMarks })),
        seat, seatPublished: !!seat,
        admitCardStatus: !e.admitCardsIssued ? "not-issued" : blocked(e, req.user._id) ? "withheld" : !seat ? "no-seat" : "ready",
        resultsPublished: e.resultsPublished
      };
    }));
  } catch (e) { next(e); }
});

// Seating chart of MY hall (roll numbers only)
r.get("/exams/:id/seat-plan", async (req, res, next) => {
  try {
    const e = await Exam.findOne({ _id: req.params.id, course: req.user.course, batch: req.user.batch }).populate("seating.student", "rollNo");
    if (!e) return res.status(404).json({ message: "Exam not found." });
    const mine = e.seating.find(x => String(x.student?._id) === String(req.user._id));
    if (!mine) return res.json({ seat: null });
    const hall = e.halls.find(h => h.name === mine.hall);
    res.json({
      seat: { hall: mine.hall, row: mine.row, seat: mine.seat },
      hall: { name: hall?.name || mine.hall, rows: hall?.rows || 0, seatsPerRow: hall?.seatsPerRow || 0 },
      seats: e.seating.filter(x => x.hall === mine.hall).map(x => ({ row: x.row, seat: x.seat, rollNo: x.student?.rollNo, mine: String(x.student?._id) === String(req.user._id) }))
    });
  } catch (e) { next(e); }
});

r.get("/exams/:id/admit-card", async (req, res, next) => {
  try {
    const e = await Exam.findOne({ _id: req.params.id, course: req.user.course, batch: req.user.batch }).populate("papers.subject", "name code");
    if (!e) return res.status(404).json({ message: "Exam not found." });
    if (!e.admitCardsIssued) return res.status(403).json({ message: "Admit card has not been issued yet." });
    if (blocked(e, req.user._id)) return res.status(403).json({ message: "Your admit card is withheld. Please meet your teacher." });
    const seat = mySeat(e, req.user._id);
    if (!seat) return res.status(403).json({ message: "Your seat is not assigned yet." });
    res.json({
      collegeName: COLLEGE_NAME, exam: e.title, student: profile(req.user), seat,
      papers: [...e.papers].sort((a, b) => (a.date || "").localeCompare(b.date || "")).map(p => ({ subject: p.subject?.name, code: p.subject?.code, date: p.date, startTime: p.startTime, endTime: p.endTime }))
    });
  } catch (e) { next(e); }
});

r.get("/exams/:id/results", async (req, res, next) => {
  try {
    const e = await Exam.findOne({ _id: req.params.id, course: req.user.course, batch: req.user.batch }).populate("marks.subject", "name code");
    if (!e) return res.status(404).json({ message: "Exam not found." });
    if (!e.resultsPublished) return res.status(403).json({ message: "Results are not published yet." });
    const rows = e.marks.filter(m => String(m.student) === String(req.user._id)).map(m => ({ subject: m.subject?.name, code: m.subject?.code, obtained: m.obtained, max: m.max }));
    const obtained = rows.reduce((n, x) => n + x.obtained, 0), max = rows.reduce((n, x) => n + x.max, 0);
    res.json({ exam: e.title, rows, obtained, max, percentage: max ? Math.round((obtained / max) * 1000) / 10 : null });
  } catch (e) { next(e); }
});

export default r;
