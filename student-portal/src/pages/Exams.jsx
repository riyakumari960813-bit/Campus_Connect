import React, { useEffect, useState } from "react";
import { Download, MapPin, X } from "lucide-react";
import api, { errMsg } from "../api";

const admitText = {
  "not-issued": "Admit card not issued yet",
  withheld: "Admit card withheld — meet your teacher",
  "no-seat": "Seat not assigned yet"
};

function SeatPlan({ exam, onClose }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api.get(`/student/exams/${exam._id}/seat-plan`)
      .then(r => setD(r.data))
      .catch(x => setErr(errMsg(x)));
  }, [exam._id]);
  const at = new Map((d?.seats || []).map(s => [`${s.row}-${s.seat}`, s]));
  return (
    <div className="modal wide" onClick={onClose}>
      <div className="card" onClick={e => e.stopPropagation()}>
        <div className="between">
          <h2>Seat plan — {exam.title}</h2>
          <button type="button" className="btn ghost sm" onClick={onClose}><X size={15} /></button>
        </div>
        {err ? <div className="alert err mt">{err}</div> : !d ? <p className="muted mt">Loading…</p> : !d.seat ? <p className="muted mt">Your seat has not been assigned yet.</p> : (
          <>
            <p className="mt"><b>{d.seat.hall}</b> · Row {d.seat.row} · Seat {d.seat.seat}</p>
            <p className="muted small">Seats are arranged by roll number. Yours is highlighted.</p>
            <div className="seatgrid mt" style={{ gridTemplateColumns: `repeat(${d.hall.seatsPerRow}, minmax(46px,1fr))` }}>
              {Array.from({ length: d.hall.rows * d.hall.seatsPerRow }, (_, i) => {
                const row = Math.floor(i / d.hall.seatsPerRow) + 1;
                const seat = (i % d.hall.seatsPerRow) + 1;
                const s = at.get(`${row}-${seat}`);
                return <div key={i} className={"seat" + (s?.mine ? " me" : "") + (!s ? " empty" : "")} title={`Row ${row}, Seat ${seat}`}>{s ? s.rollNo : "·"}</div>;
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Results({ exam, onClose }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api.get(`/student/exams/${exam._id}/results`)
      .then(r => setD(r.data))
      .catch(x => setErr(errMsg(x)));
  }, [exam._id]);
  return (
    <div className="modal" onClick={onClose}>
      <div className="card" onClick={e => e.stopPropagation()}>
        <div className="between">
          <h2>Marks — {exam.title}</h2>
          <button type="button" className="btn ghost sm" onClick={onClose}><X size={15} /></button>
        </div>
        {err ? <div className="alert err mt">{err}</div> : !d ? <p className="muted mt">Loading…</p> : !d.rows.length ? <p className="muted mt">No marks entered for you yet.</p> : (
          <>
            <div className="tablewrap mt">
              <table>
                <thead><tr><th>Subject</th><th>Marks</th><th>Out of</th></tr></thead>
                <tbody>{d.rows.map((r, i) => <tr key={i}><td>{r.subject}</td><td>{r.obtained}</td><td>{r.max}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="mt"><b>Total {d.obtained}/{d.max}</b> · {d.percentage}%</p>
          </>
        )}
      </div>
    </div>
  );
}

export default function Exams() {
  const [list, setList] = useState(null);
  const [seat, setSeat] = useState(null);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get("/student/exams")
      .then(r => setList(Array.isArray(r.data) ? r.data : []))
      .catch(x => { setErr(errMsg(x)); setList([]); });
  }, []);

  async function admit(e) {
    setErr("");
    try {
      const { data } = await api.get(`/student/exams/${e._id}/admit-card`);
      (await import("../admitCard")).downloadAdmitCard(data);
    } catch (x) {
      setErr(errMsg(x));
    }
  }

  if (!list) return <p className="muted">Loading…</p>;
  return (
    <>
      <h1>Exams</h1>
      <p className="muted">Exam plan, seat plan, admit card and marks.</p>
      {err && <div className="alert err mt">{err}</div>}
      {!list.length && <div className="card muted mt">No exams have been scheduled for you yet.</div>}
      {list.map(e => (
        <div className="card mt" key={e._id}>
          <div className="between">
            <h2>{e.title}</h2>
            {e.seat && <span className="badge accent">{e.seat.hall} · Row {e.seat.row} · Seat {e.seat.seat}</span>}
          </div>
          <div className="tablewrap mt">
            <table>
              <thead><tr><th>Subject</th><th>Date</th><th>Time</th></tr></thead>
              <tbody>
                {e.papers.map((p, i) => (
                  <tr key={i}>
                    <td><b>{p.subject}</b> <span className="muted small mono">{p.code}</span></td>
                    <td>{p.date || "—"}</td>
                    <td>{p.startTime || "—"} – {p.endTime || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row mt" style={{ alignItems: "center" }}>
            <div className="auto"><button type="button" className="btn ghost" disabled={!e.seatPublished} onClick={() => setSeat(e)}><MapPin size={16} /> Seat plan</button></div>
            <div className="auto"><button type="button" className="btn" disabled={e.admitCardStatus !== "ready"} onClick={() => admit(e)}><Download size={16} /> Admit card (PDF)</button></div>
            {e.resultsPublished && <div className="auto"><button type="button" className="btn ghost" onClick={() => setRes(e)}>View marks</button></div>}
            {e.admitCardStatus !== "ready" && <span className="muted small">{admitText[e.admitCardStatus]}</span>}
          </div>
        </div>
      ))}
      {seat && <SeatPlan exam={seat} onClose={() => setSeat(null)} />}
      {res && <Results exam={res} onClose={() => setRes(null)} />}
    </>
  );
}
