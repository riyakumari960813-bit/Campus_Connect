// Loads the 50 students, 3 teachers, and subjects. Safe to run again (existing records are skipped).
import mongoose from "mongoose";
import dotenv from "dotenv";
import fs from "fs";
dotenv.config();
import Student from "./models/Student.js";
import Teacher from "./models/Teacher.js";
import Subject from "./models/Subject.js";

const data = JSON.parse(fs.readFileSync(new URL("./data/seedData.json", import.meta.url), "utf8"));
await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/college_portal");
try {
  let t = 0, s = 0, sub = 0;
  for (const x of data.teachers) {
    if (await Teacher.exists({ teacherId: x.teacherId })) continue;
    const { password, passwordHash, ...rest } = x;
    await Teacher.create({ ...rest, passwordHash: passwordHash || await Teacher.hash(password) }); t++;
  }
  for (const x of data.students) {
    if (await Student.exists({ $or: [{ rollNo: x.rollNo }, { email: x.email }] })) continue;
    const { password, passwordHash, ...rest } = x;
    await Student.create({ ...rest, passwordHash: passwordHash || await Student.hash(password) }); s++;
  }
  const allTeachers = await Teacher.find({});
  const bySubject = new Map(allTeachers.map(t => [t.subject, t._id]));
  const fallbackTeacher = allTeachers[0]?._id || null;
  for (const g of data.groups) {
    const tag = (g.rollPrefix || g.course).replace(/[^A-Z0-9]/gi, "").toUpperCase();
    for (const [i, name] of data.subjects[g.course].entries()) {
      const code = `${tag}${g.code}-${101 + i}`;
      if (await Subject.exists({ code })) continue;
      await Subject.create({ name, code, course: g.course, batch: g.batch, teacher: bySubject.get(name) || fallbackTeacher }); sub++;
    }
  }
  console.log(`Added ${t} teachers, ${s} students, ${sub} subjects.`);
  console.log("Login lists: see the /credentials folder (students-login-list.csv, teachers-login-list.csv).");
} finally { await mongoose.disconnect(); }
