import React from "react";
export const Pct = ({ v }) => v == null ? <span className="muted">—</span> : <span className={"badge " + (v >= 75 ? "good" : "bad")}>{v}%</span>;

export default function AttTable({ data, empty = "No classes recorded for this period." }) {
  if (!data.overall.total) return <div className="card muted">{empty}</div>;
  return (
    <>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))" }}>
        <div className="stat"><b>{data.overall.total}</b><span>Total classes</span></div>
        <div className="stat good"><b>{data.overall.present}</b><span>Present</span></div>
        <div className="stat bad"><b>{data.overall.absent}</b><span>Absent</span></div>
        <div className="stat accent"><b>{data.overall.percentage}%</b><span>Attendance</span></div>
      </div>
      <div className="tablewrap mt"><table>
        <thead><tr><th>Subject</th><th>Total</th><th>Present</th><th>Absent</th><th>%</th></tr></thead>
        <tbody>{data.subjects.map(s => <tr key={s.subjectId}><td>{s.subject}</td><td>{s.total}</td><td>{s.present}</td><td>{s.absent}</td><td><Pct v={s.percentage} /></td></tr>)}</tbody>
      </table></div>
    </>
  );
}
