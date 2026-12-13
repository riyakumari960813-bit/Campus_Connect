import mongoose from "mongoose";
import { createMemoryModel, withMemoryFallback } from "../db/inMemoryStore.js";

// Ledger of every change to a student's credits.
//  type "penalty": +points = penalty credits added (e.g. absent), -points = removed by a teacher
//  type "bonus"  : +points = extra points given,                  -points = taken back by a teacher
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", default: null },
  type: { type: String, enum: ["penalty", "bonus"], required: true },
  points: { type: Number, required: true },
  reason: { type: String, default: "" },
  source: { type: String, enum: ["auto-absent", "teacher"], required: true },
  session: { type: mongoose.Schema.Types.ObjectId, ref: "AttendanceSession", default: null },
  by: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", default: null }
}, { timestamps: true });
schema.index({ session: 1, student: 1 });

const MongooseCreditEntry = mongoose.model("CreditEntry", schema);
const MemoryCreditEntry = createMemoryModel("CreditEntry", {
  defaults: { subject: null, reason: "", session: null, by: null },
  refs: { student: "Student", subject: "Subject", session: "AttendanceSession", by: "Teacher" }
});

export default withMemoryFallback(MongooseCreditEntry, MemoryCreditEntry);
