import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createMemoryModel, withMemoryFallback } from "../db/inMemoryStore.js";

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  gender: { type: String, default: "" },
  rollNo: { type: String, required: true, unique: true, uppercase: true, trim: true },
  collegeId: { type: String, required: true, unique: true, uppercase: true, trim: true },
  management: { type: String, default: "" },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  gmail: { type: String, default: "", lowercase: true, trim: true },
  course: { type: String, required: true, trim: true },
  batch: { type: String, required: true, trim: true },
  semester: { type: String, default: "" },
  phone: { type: String, default: "" },
  passwordHash: { type: String, required: true, select: false },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
schema.methods.checkPassword = function (p) { return bcrypt.compare(p, this.passwordHash); };
schema.statics.hash = p => bcrypt.hash(p, 10);

const MongooseStudent = mongoose.model("Student", schema);
const MemoryStudent = createMemoryModel("Student", {
  trim: ["name", "rollNo", "collegeId", "email", "gmail", "course", "batch", "management"],
  uppercase: ["rollNo", "collegeId"],
  lowercase: ["email", "gmail"],
  unique: ["rollNo", "collegeId", "email"],
  hidden: ["passwordHash"],
  defaults: { gender: "", management: "", gmail: "", semester: "", phone: "", isActive: true },
  methods: { checkPassword(p) { return bcrypt.compare(p, this.passwordHash); } },
  statics: { hash: p => bcrypt.hash(p, 10) }
});

export default withMemoryFallback(MongooseStudent, MemoryStudent);
