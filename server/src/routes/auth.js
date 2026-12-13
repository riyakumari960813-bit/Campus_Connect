import { Router } from "express";
import rateLimit from "express-rate-limit";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";
import { protect, signToken } from "../middleware/auth.js";

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { message: "Too many attempts. Try again in a few minutes." } });
const BAD = "Wrong email or password.";

// Student site: login with email + password (given by the teacher)
r.post("/student/login", limiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: "Enter email and password." });
    const s = await Student.findOne({ email: String(email).trim().toLowerCase() }).select("+passwordHash");
    if (!s || !s.isActive || !(await s.checkPassword(String(password)))) return res.status(401).json({ message: BAD });
    res.json({ token: signToken(s, "student"), role: "student" });
  } catch (e) { next(e); }
});

// Teacher site: login with teacher ID or email + password
r.post("/teacher/login", limiter, async (req, res, next) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) return res.status(400).json({ message: "Enter teacher ID (or email) and password." });
    const id = String(identifier).trim();
    const t = await Teacher.findOne({ $or: [{ teacherId: id.toUpperCase() }, { email: id.toLowerCase() }] }).select("+passwordHash");
    if (!t || !t.isActive || !(await t.checkPassword(String(password)))) return res.status(401).json({ message: BAD });
    res.json({ token: signToken(t, "teacher"), role: "teacher" });
  } catch (e) { next(e); }
});

// Both sites: change own password
r.post("/change-password", protect("any"), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ message: "Fill in all fields." });
    if (String(newPassword).length < 8) return res.status(400).json({ message: "New password must be at least 8 characters." });
    const Model = req.role === "teacher" ? Teacher : Student;
    const u = await Model.findById(req.user._id).select("+passwordHash");
    if (!(await u.checkPassword(String(currentPassword)))) return res.status(401).json({ message: "Current password is wrong." });
    u.passwordHash = await Model.hash(String(newPassword));
    await u.save();
    res.json({ message: "Password changed." });
  } catch (e) { next(e); }
});

export default r;
