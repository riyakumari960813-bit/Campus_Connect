import React, { useEffect, useState } from "react";
import api from "../api";

export default function Dashboard({ me, go }) {
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/teacher/dashboard").then(r => setD(r.data)); }, []);
  return (
    <>
      <h1>Welcome, {me.name}</h1>
      <p className="muted">{me.teacherId} · {me.department}</p>
      {d && <div className="grid mt" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(190px,1fr))" }}>
        <div className="stat accent"><b>{d.students}</b><span>Active students</span></div>
        <div className="stat good"><b>{d.openSessions}</b><span>Attendance open now</span></div>
        <div className="stat"><b>{d.classesToday}</b><span>Classes opened today</span></div>
      </div>}
      <h2 className="mt2">What would you like to do?</h2>
      <div className="grid mt">
        {[["att", "Open attendance", "Start attendance for one or many subjects"], ["stu", "Students", "Add students, reset passwords, view attendance"], ["cred", "Credits & points", "Remove penalty credits, give extra points"], ["exam", "Exams", "Exam plan, seating, admit cards, marks"]].map(([k, t, s]) =>
          <button key={k} className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => go(k)}><h3>{t}</h3><p className="muted small">{s}</p></button>)}
      </div>
    </>
  );
}
