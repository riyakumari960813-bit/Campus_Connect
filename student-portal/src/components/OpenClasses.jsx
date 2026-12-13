import React, { useEffect, useState } from "react";
import api, { errMsg } from "../api";

function Countdown({ to, onEnd }) {
  const [left, setLeft] = useState(Math.max(0, Math.floor((new Date(to) - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setLeft(l => { const n = Math.max(0, Math.floor((new Date(to) - Date.now()) / 1000)); if (n === 0 && l > 0) onEnd?.(); return n; }), 1000);
    return () => clearInterval(t);
  }, [to]);
  return <span className="badge warn">{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")} left</span>;
}

function OpenClass({ c, reload }) {
  const [code, setCode] = useState(""), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
  async function mark(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { const { data } = await api.post("/student/attendance/mark", { sessionId: c._id, code }); setMsg({ ok: true, t: data.message }); reload(); }
    catch (x) { setMsg({ ok: false, t: errMsg(x) }); } finally { setBusy(false); }
  }
  return (
    <div className="card">
      <div className="between"><h3>{c.subject}</h3><Countdown to={c.closesAt} onEnd={reload} /></div>
      <p className="muted small">{c.code} · {c.date}</p>
      {c.marked ? <p className="mt"><span className={"badge " + (c.marked === "present" ? "good" : "bad")}>You are marked {c.marked}</span></p> : (
        <form onSubmit={mark} className="mt row" style={{ alignItems: "center" }}>
          <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="4-digit code" inputMode="numeric" required />
          <button className="btn auto" disabled={busy || code.length !== 4}>Mark present</button>
        </form>
      )}
      {msg && <div className={"alert mt " + (msg.ok ? "ok" : "err")} style={{ marginBottom: 0 }}>{msg.t}</div>}
    </div>
  );
}

export default function OpenClasses({ onChange }) {
  const [list, setList] = useState(null);
  const load = () => api.get("/student/attendance/open").then(r => { setList(Array.isArray(r.data) ? r.data : []); onChange?.(); }).catch(() => setList([]));
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  if (list === null) return <p className="muted">Loading…</p>;
  const items = Array.isArray(list) ? list : [];
  if (!items.length) return <div className="card muted">No class has attendance open right now.</div>;
  return <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))" }}>{items.map(c => <OpenClass key={c._id} c={c} reload={load} />)}</div>;
}
