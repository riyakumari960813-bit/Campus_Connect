import mongoose from "mongoose";
import { createMemoryModel, withMemoryFallback } from "../db/inMemoryStore.js";

const { Schema } = mongoose;
const ref = (model, extra = {}) => ({ type: Schema.Types.ObjectId, ref: model, ...extra });
const sub = def => new Schema(def, { _id: false });

const schema = new Schema({
  title: { type: String, required: true, trim: true },
  course: { type: String, required: true },
  batch: { type: String, required: true },
  papers: [sub({ subject: ref("Subject", { required: true }), date: String, startTime: String, endTime: String, maxMarks: { type: Number, default: 100 } })],
  halls: [sub({ name: String, rows: Number, seatsPerRow: Number })],
  seating: [sub({ student: ref("Student"), hall: String, row: Number, seat: Number })],
  admitCardsIssued: { type: Boolean, default: false },
  withheld: [ref("Student")],                       // students whose admit card is held back
  marks: [sub({ student: ref("Student"), subject: ref("Subject"), obtained: Number, max: Number })],
  resultsPublished: { type: Boolean, default: false },
  createdBy: ref("Teacher")
}, { timestamps: true });

const MongooseExam = mongoose.model("Exam", schema);
const MemoryExam = createMemoryModel("Exam", {
  trim: ["title"],
  defaults: { papers: [], halls: [], seating: [], admitCardsIssued: false, withheld: [], marks: [], resultsPublished: false },
  refs: { "papers.subject": "Subject", "seating.student": "Student", "marks.subject": "Subject", "marks.student": "Student", createdBy: "Teacher" }
});

export default withMemoryFallback(MongooseExam, MemoryExam);
