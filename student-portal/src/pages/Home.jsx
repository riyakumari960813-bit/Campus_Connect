import React from "react";
import { CalendarCheck } from "lucide-react";
import OpenClasses from "../components/OpenClasses";

export default function Home({ me, goAttendance }) {
  const rows = [
    ["Roll No", me.rollNo, true],
    ["College ID", me.collegeId, true],
    ["Course", me.course, false],
    ["Batch", me.batch, true],
    ...(me.management ? [["Management", me.management, false]] : []),
    ["Semester", me.semester || "—", false],
    ["Portal Email", me.email, false],
    ...(me.gmail ? [["Gmail", me.gmail, false]] : []),
    ...(me.gender ? [["Gender", me.gender, false]] : [])
  ];
  return (
    <>
      <h1>Welcome back, {me.name}</h1>
      <p className="muted small" style={{ marginTop: 4 }}>
        {me.course} · {me.batch}{me.management ? ` · ${me.management}` : ""} · {me.collegeName}
      </p>
      <div className="card mt">
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(190px,1fr))" }}>
          {rows.map(([k, v, isMono]) => (
            <div key={k}>
              <div className="muted small">{k}</div>
              <b className={isMono ? "mono" : ""} style={{ wordBreak: "break-all" }}>{v}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="between mt2">
        <div>
          <h2>Attendance open now</h2>
          <p className="muted small" style={{ marginTop: 4 }}>Enter the 4-digit code your teacher shows in class.</p>
        </div>
        {goAttendance && (
          <button type="button" className="btn ghost sm" onClick={goAttendance}>
            <CalendarCheck size={14} /> Full attendance record
          </button>
        )}
      </div>
      <div className="mt"><OpenClasses /></div>

      <h2 className="mt2">Enrolled subjects</h2>
      <div className="tablewrap mt">
        <table>
          <thead><tr><th>Subject</th><th className="right">Code</th></tr></thead>
          <tbody>
            {me.subjects.map(s => (
              <tr key={s._id}>
                <td><b>{s.name}</b></td>
                <td className="right"><span className="mono muted small">{s.code}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
