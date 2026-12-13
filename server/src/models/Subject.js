import mongoose from "mongoose";
import { createMemoryModel, withMemoryFallback } from "../db/inMemoryStore.js";

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  course: { type: String, required: true, trim: true },
  batch: { type: String, required: true, trim: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", default: null }
}, { timestamps: true });

const MongooseSubject = mongoose.model("Subject", schema);
const MemorySubject = createMemoryModel("Subject", {
  trim: ["name", "code", "course", "batch"],
  uppercase: ["code"],
  unique: ["code"],
  defaults: { teacher: null },
  refs: { teacher: "Teacher" }
});

export default withMemoryFallback(MongooseSubject, MemorySubject);
