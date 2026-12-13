import React, { useEffect, useState } from "react";
import api, { errMsg } from "../api";

export default function Credits() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api.get("/student/credits")
      .then(r => setD(r.data))
      .catch(x => setErr(errMsg(x)));
  }, []);
  if (err) return <div className="alert err">{err}</div>;
  if (!d) return <p className="muted">Loading…</p>;
  return (
    <>
      <h1>My credits</h1>
      <p className="muted">Each class you miss adds penalty credits in that subject. Only your teacher can remove them. Teachers can also give extra points for activities like festival participation.</p>
      <div className="grid mt" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))" }}>
        <div className="stat bad"><b>{d.totalPenalty}</b><span>Total penalty credits</span></div>
        <div className="stat good"><b>{d.bonus}</b><span>Extra points</span></div>
      </div>
      <h2 className="mt2">Penalty credits by subject</h2>
      <div className="tablewrap mt">
        <table>
          <thead><tr><th>Subject</th><th>Code</th><th>Penalty credits</th></tr></thead>
          <tbody>
            {d.perSubject.map(s => (
              <tr key={s.subjectId}>
                <td><b>{s.subject}</b></td>
                <td><span className="mono muted small">{s.code}</span></td>
                <td><span className={"badge " + (s.penalty ? "bad" : "good")}>{s.penalty}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt2">History</h2>
      {!d.history.length ? <div className="card muted mt">Nothing yet.</div> : (
        <div className="tablewrap mt">
          <table>
            <thead><tr><th>Date</th><th>What</th><th>Subject</th><th>Points</th><th>By</th></tr></thead>
            <tbody>
              {d.history.map(h => {
                const good = (h.type === "bonus") === (h.points > 0);
                return (
                  <tr key={h._id}>
                    <td>{new Date(h.at).toLocaleDateString()}</td>
                    <td>{h.type === "bonus" ? "Extra points" : "Penalty"}{h.reason ? ` — ${h.reason}` : ""}</td>
                    <td>{h.subject || "—"}</td>
                    <td><span className={"badge " + (good ? "good" : "bad")}>{h.points > 0 ? "+" : ""}{h.points}</span></td>
                    <td className="muted small">{h.by}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
