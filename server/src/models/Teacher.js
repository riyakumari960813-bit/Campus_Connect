import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createMemoryModel, withMemoryFallback } from "../db/inMemoryStore.js";

const schema = new mongoose.Schema({
  teacherId: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  department: { type: String, required: true, trim: true }, // management sector (IT Management / Business Management)
  subject: { type: String, default: "", trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  gmail: { type: String, default: "", lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
schema.methods.checkPassword = function (p) { return bcrypt.compare(p, this.passwordHash); };
schema.statics.hash = p => bcrypt.hash(p, 10);

const MongooseTeacher = mongoose.model("Teacher", schema);
const MemoryTeacher = createMemoryModel("Teacher", {
  trim: ["teacherId", "name", "department", "subject", "email", "gmail"],
  uppercase: ["teacherId"],
  lowercase: ["email", "gmail"],
  unique: ["teacherId", "email"],
  hidden: ["passwordHash"],
  defaults: { subject: "", gmail: "", isActive: true },
  methods: { checkPassword(p) { return bcrypt.compare(p, this.passwordHash); } },
  statics: { hash: p => bcrypt.hash(p, 10) }
});

export default withMemoryFallback(MongooseTeacher, MemoryTeacher);
