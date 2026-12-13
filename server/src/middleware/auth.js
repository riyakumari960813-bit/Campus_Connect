import jwt from "jsonwebtoken";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";
import { JWT_SECRET } from "../config.js";

export const signToken = (user, role) =>
  jwt.sign({ sub: user._id, role }, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "1d" });

/** Require a logged-in user of the given role ("student" | "teacher" | "any"). */
export const protect = (role = "any") => async (req, res, next) => {
  try {
    const h = req.headers.authorization || "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Please log in." });
    const p = jwt.verify(token, JWT_SECRET);
    if (role !== "any" && p.role !== role) return res.status(403).json({ message: "You do not have access to this area." });
    const Model = p.role === "teacher" ? Teacher : Student;
    const user = await Model.findById(p.sub);
    if (!user || !user.isActive) return res.status(401).json({ message: "Account not found or disabled." });
    req.user = user; req.role = p.role;
    next();
  } catch {
    res.status(401).json({ message: "Session expired. Please log in again." });
  }
};
