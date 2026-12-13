import { Router } from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";
import Subject from "../models/Subject.js";
import AttendanceSession from "../models/AttendanceSession.js";
import CreditEntry from "../models/CreditEntry.js";
import Exam from "../models/Exam.js";
import { protect } from "../middleware/auth.js";
import { closeSession, setRecord, sweepExpired } from "../services/attendance.js";
import { attendanceSummary, creditSummary } from "../services/studentData.js";
import { generatePassword } from "../services/passwords.js";
import { assignSeats } from "../services/logic.js";
import { dateStr } from "../config.js";

const r = Router();
r.use(protect("teacher"));
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const wrap = fn => (req, res, next) => fn(req, res).catch(e => e.code === 11000 ? next(bad("That roll no, college ID, email or code already exists.", 409)) : next(e));
for (const p of ["id", "studentId"]) r.param(p, (req, res, next, v) => mongoose.isValidObjectId(v) ? next() : res.status(404).json({ message: "Not found." }));

const pickStudent = s => ({ _id: s._id, name: s.name, gender: s.gender || "", rollNo: s.rollNo, collegeId: s.collegeId, management: s.management || "", email: s.email, gmail: s.gmail || "", course: s.course, batch: s.batch, semester: s.semester, phone: s.phone, isActive: s.isActive });
const rollSort = (a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true });

/* ---------- Me / dashboard / meta ---------- */
r.get("/me", (req, res) => {
  const t = req.user;
  res.json({ _id: t._id, teacherId: t.teacherId, name: t.name, department: t.department, email: t.email });
});

r.patch("/me", wrap(async (req, res) => {
  const allowed = ["name", "department", "email"];
  const upd = Object.fromEntries(Object.entries(req.body || {}).filter(([k]) => allowed.includes(k)));
  if (upd.name !== undefined && !String(upd.name).trim()) throw bad("Name is required.");
  if (upd.department !== undefined && !String(upd.department).trim()) throw bad("Management is required.");
  if (upd.email !== undefined && !String(upd.email).trim()) throw bad("Email is required.");
  const t = await Teacher.findByIdAndUpdate(req.user._id, upd, { new: true, runValidators: true });
  if (!t) throw bad("Teacher not found.", 404);
  res.json({ _id: t._id, teacherId: t.teacherId, name: t.name, department: t.department, email: t.email });
}));

r.get("/meta", wrap(async (_req, res) => {
  const [groups, subjects, allStudents] = await Promise.all([
    Student.aggregate([{ $match: { isActive: true } }, { $group: { _id: { course: "$course", batch: "$batch" }, students: { $sum: 1 } } }, { $sort: { "_id.course": 1, "_id.batch": 1 } }]),
    Subject.find().sort({ course: 1, batch: 1, name: 1 }),
    Student.find({ isActive: true }).select("course batch management")
  ]);
  const mgmtByGroup = new Map();
  for (const st of allStudents) {
    const k = `${st.course}|${st.batch}`;
    if (!mgmtByGroup.has(k) && st.management) mgmtByGroup.set(k, st.management);
  }
  res.json({
    groups: groups.map(g => ({
      course: g._id.course,
      batch: g._id.batch,
      students: g.students,
      management: mgmtByGroup.get(`${g._id.course}|${g._id.batch}`) || ""
    })),
    subjects
  });
}));

r.get("/dashboard", wrap(async (_req, res) => {
  await sweepExpired();
  const [students, open, today] = await Promise.all([
    Student.countDocuments({ isActive: true }),
    AttendanceSession.countDocuments({ status: "open" }),
    AttendanceSession.countDocuments({ date: dateStr() })
  ]);
  res.json({ students, openSessions: open, classesToday: today });
}));

/* ---------- Students ---------- */
r.get("/students", wrap(async (req, res) => {
  const { course, batch, management, q } = req.query;
  const f = {};
  if (course) f.course = String(course);
  if (batch) f.batch = String(batch);
  if (management) f.management = String(management);
  if (q) { const rx = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); f.$or = [{ name: rx }, { rollNo: rx }, { collegeId: rx }, { email: rx }, { gmail: rx }]; }
  const list = await Student.find(f);
  res.json(list.sort(rollSort).map(pickStudent));
}));

r.post("/students", wrap(async (req, res) => {
  const { name, gender, rollNo, collegeId, management, email, gmail, course, batch, semester, phone, password } = req.body || {};
  if (![name, rollNo, collegeId, email, course, batch].every(Boolean)) throw bad("Name, roll no, college ID, email, course and batch are required.");
  if (password && String(password).length < 8) throw bad("Password must be at least 8 characters.");
  const plain = password ? String(password) : generatePassword();
  const s = await Student.create({ name, gender, rollNo, collegeId, management, email, gmail, course, batch, semester, phone, passwordHash: await Student.hash(plain) });
  res.status(201).json({ student: pickStudent(s), password: plain });
}));

r.patch("/students/:id", wrap(async (req, res) => {
  const allowed = ["name", "gender", "rollNo", "collegeId", "management", "email", "gmail", "course", "batch", "semester", "phone", "isActive"];
  const upd = Object.fromEntries(Object.entries(req.body || {}).filter(([k]) => allowed.includes(k)));
  const s = await Student.findByIdAndUpdate(req.params.id, upd, { new: true, runValidators: true });
  if (!s) throw bad("Student not found.", 404);
  res.json(pickStudent(s));
}));

// Forgot password? Teacher sets a new one. The plain password is shown ONCE (only a hash is stored).
r.post("/students/:id/reset-password", wrap(async (req, res) => {
  const plain = req.body?.password ? String(req.body.password) : generatePassword();
  if (plain.length < 8) throw bad("Password must be at least 8 characters.");
  const s = await Student.findByIdAndUpdate(req.params.id, { passwordHash: await Student.hash(plain) }, { new: true });
  if (!s) throw bad("Student not found.", 404);
  res.json({ student: pickStudent(s), password: plain });
}));

// Print-ready login slips: gives NEW passwords to the chosen students (old ones stop working)
r.post("/students/credentials", wrap(async (req, res) => {
  const { ids, course, batch } = req.body || {};
  const f = { isActive: true };
  if (Array.isArray(ids) && ids.length) f._id = { $in: ids.filter(mongoose.isValidObjectId) };
  else if (course && batch) { f.course = course; f.batch = batch; }
  else throw bad("Choose students, or a course and batch.");
  const list = (await Student.find(f)).sort(rollSort);
  const out = [];
  for (const s of list) {
    const plain = generatePassword();
    await Student.updateOne({ _id: s._id }, { passwordHash: await Student.hash(plain) });
    out.push({ ...pickStudent(s), password: plain });
  }
  res.json(out);
}));

r.get("/students/:id", wrap(async (req, res) => {
  await sweepExpired();
  const s = await Student.findById(req.params.id);
  if (!s) throw bad("Student not found.", 404);
  res.json({ student: pickStudent(s), attendance: await attendanceSummary(s, req.query), credits: await creditSummary(s) });
}));

/* ---------- Subjects ---------- */
r.get("/subjects", wrap(async (_req, res) => res.json(await Subject.find().sort({ course: 1, batch: 1, name: 1 }))));
r.post("/subjects", wrap(async (req, res) => {
  const { name, code, course, batch } = req.body || {};
  if (![name, code, course, batch].every(Boolean)) throw bad("Name, code, course and batch are required.");
  res.status(201).json(await Subject.create({ name, code, course, batch, teacher: req.user._id }));
}));
r.patch("/subjects/:id", wrap(async (req, res) => {
  const upd = Object.fromEntries(Object.entries(req.body || {}).filter(([k]) => ["name", "code", "course", "batch"].includes(k)));
  if ((upd.name !== undefined && !String(upd.name).trim()) || (upd.code !== undefined && !String(upd.code).trim())) throw bad("Subject name and code are required.");
  const s = await Subject.findByIdAndUpdate(req.params.id, upd, { new: true, runValidators: true });
  if (!s) throw bad("Subject not found.", 404);
  res.json(s);
}));
r.delete("/subjects/:id", wrap(async (req, res) => {
  if (await AttendanceSession.exists({ subject: req.params.id })) throw bad("This subject already has attendance records and cannot be deleted.");
  await Subject.findByIdAndDelete(req.params.id);
  res.json({ message: "Subject deleted." });
}));

/* ---------- Attendance ---------- */
// Open attendance for one or MANY subjects (different courses / batches) in one go
r.post("/attendance/sessions", wrap(async (req, res) => {
  const { subjectIds, durationMinutes } = req.body || {};
  if (!Array.isArray(subjectIds) || !subjectIds.length) throw bad("Choose at least one subject.");
  const minutes = Math.min(180, Math.max(1, Number(durationMinutes) || 10));
  const subjects = await Subject.find({ _id: { $in: subjectIds.filter(mongoose.isValidObjectId) } });
  const created = [], skipped = [];
  for (const sub of subjects) {
    if (await AttendanceSession.exists({ subject: sub._id, status: "open" })) { skipped.push(`${sub.name} (${sub.course} ${sub.batch}) is already open`); continue; }
    created.push(await AttendanceSession.create({
      subject: sub._id, course: sub.course, batch: sub.batch, date: dateStr(),
      code: String(crypto.randomInt(1000, 10000)), openedBy: req.user._id,
      closesAt: new Date(Date.now() + minutes * 60000)
    }));
  }
  res.status(201).json({ created: created.length, skipped });
}));

r.get("/attendance/sessions", wrap(async (req, res) => {
  await sweepExpired();
  const f = {};
  if (req.query.status) f.status = String(req.query.status);
  if (req.query.date) f.date = String(req.query.date);
  if (req.query.subject && mongoose.isValidObjectId(req.query.subject)) f.subject = req.query.subject;
  const list = await AttendanceSession.find(f).populate("subject", "name code").sort({ openedAt: -1 }).limit(100);
  const counts = new Map();
  for (const s of list) {
    const k = `${s.course}|${s.batch}`;
    if (!counts.has(k)) counts.set(k, await Student.countDocuments({ course: s.course, batch: s.batch, isActive: true }));
  }
  res.json(list.map(s => ({
    _id: s._id, subject: s.subject?.name, code: s.subject?.code, course: s.course, batch: s.batch, date: s.date,
    attendanceCode: s.status === "open" ? s.code : null, status: s.status, openedAt: s.openedAt, closesAt: s.closesAt,
    present: s.records.filter(x => x.status === "present").length, enrolled: counts.get(`${s.course}|${s.batch}`)
  })));
}));

r.get("/attendance/sessions/:id", wrap(async (req, res) => {
  await sweepExpired();
  const s = await AttendanceSession.findById(req.params.id).populate("subject", "name code");
  if (!s) throw bad("Session not found.", 404);
  const roll = (await Student.find({ course: s.course, batch: s.batch, isActive: true })).sort(rollSort);
  const rec = new Map(s.records.map(x => [String(x.student), x]));
  res.json({
    session: { _id: s._id, subject: s.subject?.name, course: s.course, batch: s.batch, date: s.date, status: s.status, attendanceCode: s.status === "open" ? s.code : null, closesAt: s.closesAt },
    roster: roll.map(st => { const x = rec.get(String(st._id)); return { _id: st._id, name: st.name, rollNo: st.rollNo, collegeId: st.collegeId, status: x?.status || (s.status === "open" ? "pending" : "absent"), source: x?.source || null }; })
  });
}));

r.post("/attendance/sessions/:id/close", wrap(async (req, res) => {
  await closeSession(req.params.id);
  res.json({ message: "Attendance closed. Students who did not mark are now absent." });
}));

r.put("/attendance/sessions/:id/records/:studentId", wrap(async (req, res) => {
  const { status } = req.body || {};
  if (!["present", "absent"].includes(status)) throw bad("Status must be present or absent.");
  const s = await AttendanceSession.findById(req.params.id);
  if (!s) throw bad("Session not found.", 404);
  const st = await Student.findOne({ _id: req.params.studentId, course: s.course, batch: s.batch });
  if (!st) throw bad("This student is not in that class.", 404);
  await setRecord(s._id, st._id, status, "teacher");
  res.json({ message: "Saved." });
}));

// Mark everyone who has not marked yet (open session only)
r.post("/attendance/sessions/:id/mark-all", wrap(async (req, res) => {
  const status = req.body?.status === "absent" ? "absent" : "present";
  const s = await AttendanceSession.findById(req.params.id);
  if (!s) throw bad("Session not found.", 404);
  if (s.status !== "open") throw bad("Session is closed. Change students one by one.");
  const known = new Set(s.records.map(x => String(x.student)));
  const roll = await Student.find({ course: s.course, batch: s.batch, isActive: true }).select("_id");
  for (const st of roll) if (!known.has(String(st._id))) await setRecord(s._id, st._id, status, "teacher");
  res.json({ message: `Everyone else marked ${status}.` });
}));

/* ---------- Credits & extra points ---------- */
// type: "penalty" (needs a subject) or "bonus". Positive = add, negative = remove. Teacher only.
r.post("/credits", wrap(async (req, res) => {
  const { studentIds, subjectId, type, points, reason } = req.body || {};
  const pts = Number(points);
  if (!Array.isArray(studentIds) || !studentIds.length) throw bad("Choose at least one student.");
  if (!["penalty", "bonus"].includes(type)) throw bad("Type must be penalty or bonus.");
  if (!Number.isFinite(pts) || pts === 0 || Math.abs(pts) > 100) throw bad("Points must be a non-zero number up to 100.");
  if (type === "penalty" && !mongoose.isValidObjectId(subjectId)) throw bad("Choose the subject for penalty credits.");
  if (type === "bonus" && !String(reason || "").trim()) throw bad("Write the reason for the extra points (e.g. Festival participation).");
  const students = await Student.find({ _id: { $in: studentIds.filter(mongoose.isValidObjectId) } });
  const done = [], refused = [];
  for (const st of students) {
    if (pts < 0) { // can't take away more than the student has
      const sum = await creditSummary(st);
      const have = type === "bonus" ? sum.bonus : sum.perSubject.find(x => x.subjectId === String(subjectId))?.penalty || 0;
      if (-pts > have) { refused.push(`${st.name}: only ${have} to remove`); continue; }
    }
    await CreditEntry.create({ student: st._id, subject: type === "penalty" ? subjectId : null, type, points: pts, reason: String(reason || "").trim(), source: "teacher", by: req.user._id });
    done.push(st._id);
  }
  res.status(201).json({ updated: done.length, refused });
}));

/* ---------- Exams ---------- */
const examDetail = async id => {
  const e = await Exam.findById(id).populate("papers.subject", "name code");
  if (!e) throw bad("Exam not found.", 404);
  const students = (await Student.find({ course: e.course, batch: e.batch, isActive: true })).sort(rollSort);
  const seat = new Map(e.seating.map(x => [String(x.student), x]));
  const held = new Set(e.withheld.map(String));
  return {
    exam: { _id: e._id, title: e.title, course: e.course, batch: e.batch, halls: e.halls, admitCardsIssued: e.admitCardsIssued, resultsPublished: e.resultsPublished,
      papers: e.papers.map(p => ({ subjectId: p.subject?._id, subject: p.subject?.name, code: p.subject?.code, date: p.date, startTime: p.startTime, endTime: p.endTime, maxMarks: p.maxMarks })) },
    students: students.map(s => ({ _id: s._id, name: s.name, rollNo: s.rollNo, seat: seat.get(String(s._id)) ? { hall: seat.get(String(s._id)).hall, row: seat.get(String(s._id)).row, seat: seat.get(String(s._id)).seat } : null, withheld: held.has(String(s._id)) })),
    marks: e.marks.map(m => ({ student: m.student, subject: m.subject, obtained: m.obtained, max: m.max }))
  };
};
const cleanPapers = async (papers, course, batch) => {
  if (!Array.isArray(papers) || !papers.length) throw bad("Add at least one paper.");
  const ids = papers.map(p => p.subjectId);
  const ok = await Subject.countDocuments({ _id: { $in: ids.filter(mongoose.isValidObjectId) }, course, batch });
  if (ok !== new Set(ids.map(String)).size) throw bad("Every paper must use a subject of this course and batch.");
  return papers.map(p => ({ subject: p.subjectId, date: p.date, startTime: p.startTime, endTime: p.endTime, maxMarks: Number(p.maxMarks) || 100 }));
};
const cleanHalls = halls => {
  if (!Array.isArray(halls) || !halls.length) throw bad("Add at least one hall.");
  return halls.map(h => {
    const rows = Math.floor(Number(h.rows)), seatsPerRow = Math.floor(Number(h.seatsPerRow));
    if (!h.name || !(rows > 0) || !(seatsPerRow > 0) || rows > 60 || seatsPerRow > 60) throw bad("Each hall needs a name, rows and seats per row (1-60).");
    return { name: String(h.name).trim(), rows, seatsPerRow };
  });
};

r.get("/exams", wrap(async (_req, res) => {
  const list = await Exam.find().sort({ createdAt: -1 });
  res.json(list.map(e => ({ _id: e._id, title: e.title, course: e.course, batch: e.batch, papers: e.papers.length, seated: e.seating.length, admitCardsIssued: e.admitCardsIssued, resultsPublished: e.resultsPublished })));
}));
r.post("/exams", wrap(async (req, res) => {
  const { title, course, batch, papers } = req.body || {};
  if (![title, course, batch].every(Boolean)) throw bad("Title, course and batch are required.");
  const e = await Exam.create({ title, course, batch, papers: await cleanPapers(papers, course, batch), createdBy: req.user._id });
  res.status(201).json(await examDetail(e._id));
}));
r.get("/exams/:id", wrap(async (req, res) => res.json(await examDetail(req.params.id))));
r.patch("/exams/:id", wrap(async (req, res) => {
  const e = await Exam.findById(req.params.id);
  if (!e) throw bad("Exam not found.", 404);
  if (req.body.title) e.title = req.body.title;
  if (req.body.papers) e.papers = await cleanPapers(req.body.papers, e.course, e.batch);
  await e.save();
  res.json(await examDetail(e._id));
}));
r.delete("/exams/:id", wrap(async (req, res) => { await Exam.findByIdAndDelete(req.params.id); res.json({ message: "Exam deleted." }); }));

// Seat plan: students are seated by roll number, hall by hall, row by row
r.post("/exams/:id/seating/generate", wrap(async (req, res) => {
  const e = await Exam.findById(req.params.id);
  if (!e) throw bad("Exam not found.", 404);
  const halls = cleanHalls(req.body?.halls);
  const students = await Student.find({ course: e.course, batch: e.batch, isActive: true });
  e.seating = assignSeats(students, halls);
  e.halls = halls;
  await e.save();
  res.json(await examDetail(e._id));
}));

r.post("/exams/:id/admit", wrap(async (req, res) => {
  const e = await Exam.findById(req.params.id);
  if (!e) throw bad("Exam not found.", 404);
  if (req.body?.issued && !e.seating.length) throw bad("Create the seating plan before issuing admit cards.");
  e.admitCardsIssued = !!req.body?.issued;
  await e.save();
  res.json(await examDetail(e._id));
}));
r.post("/exams/:id/withhold", wrap(async (req, res) => {
  const { studentId, withheld } = req.body || {};
  if (!mongoose.isValidObjectId(studentId)) throw bad("Choose a student.");
  await Exam.updateOne({ _id: req.params.id }, withheld ? { $addToSet: { withheld: studentId } } : { $pull: { withheld: studentId } });
  res.json(await examDetail(req.params.id));
}));

r.put("/exams/:id/marks", wrap(async (req, res) => {
  const e = await Exam.findById(req.params.id);
  if (!e) throw bad("Exam not found.", 404);
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  for (const en of entries) {
    const paper = e.papers.find(p => String(p.subject) === String(en.subjectId));
    if (!paper) throw bad("Unknown subject for this exam.");
    if (en.obtained === "" || en.obtained === null || en.obtained === undefined) { // empty box = remove mark
      e.marks = e.marks.filter(m => !(String(m.student) === String(en.studentId) && String(m.subject) === String(en.subjectId)));
      continue;
    }
    const obtained = Number(en.obtained);
    if (!Number.isFinite(obtained) || obtained < 0 || obtained > paper.maxMarks) throw bad(`Marks must be between 0 and ${paper.maxMarks}.`);
    const cur = e.marks.find(m => String(m.student) === String(en.studentId) && String(m.subject) === String(en.subjectId));
    if (cur) cur.obtained = obtained; else e.marks.push({ student: en.studentId, subject: en.subjectId, obtained, max: paper.maxMarks });
  }
  await e.save();
  res.json(await examDetail(e._id));
}));
r.post("/exams/:id/results", wrap(async (req, res) => {
  await Exam.updateOne({ _id: req.params.id }, { resultsPublished: !!req.body?.published });
  res.json(await examDetail(req.params.id));
}));

export default r;
