import mongoose from "mongoose";
import { createMemoryModel, withMemoryFallback } from "../db/inMemoryStore.js";

const record = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  status: { type: String, enum: ["present", "absent"], required: true },
  source: { type: String, enum: ["self", "teacher", "auto"], required: true },
  at: { type: Date, default: Date.now }
}, { _id: false });
const schema = new mongoose.Schema({
  subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true },
  course: { type: String, required: true },
  batch: { type: String, required: true },
  date: { type: String, required: true },          // YYYY-MM-DD (college time zone)
  code: { type: String, required: true },          // short code the teacher shows in class
  openedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher" },
  openedAt: { type: Date, default: Date.now },
  closesAt: { type: Date, required: true },
  closedAt: { type: Date, default: null },
  status: { type: String, enum: ["open", "closed"], default: "open" },
  records: [record]
}, { timestamps: true });
schema.index({ course: 1, batch: 1, status: 1, date: 1 });

const MongooseAttendanceSession = mongoose.model("AttendanceSession", schema);
const MemoryAttendanceSession = createMemoryModel("AttendanceSession", {
  defaults: { openedAt: () => new Date(), closedAt: null, status: "open", records: [] },
  refs: { subject: "Subject", openedBy: "Teacher", "records.student": "Student" }
});

export default withMemoryFallback(MongooseAttendanceSession, MemoryAttendanceSession);
