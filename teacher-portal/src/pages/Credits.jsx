import React, { useEffect, useState } from "react";
import api, { errMsg } from "../api";
import { GroupSelect, ManagementTabs, Msg, gkey, splitKey } from "../ui";

const MODES = {
  removePenalty: { label: "Remove penalty credits", type: "penalty", sign: -1, hint: "Reduce penalty credits from missed classes." },
  addPenalty: { label: "Add penalty credits", type: "penalty", sign: 1, hint: "Add penalty credits manually." },
  giveBonus: { label: "Give extra points", type: "bonus", sign: 1, hint: "Reward activity such as festival participation." },
  takeBonus: { label: "Take back extra points", type: "bonus", sign: -1, hint: "Remove extra points given earlier." }
};

export default function Credits({ meta }) {
  const [mgmt, setMgmt] = useState("");
  const [g, setG] = useState(meta.groups[0] ? gkey(meta.groups[0]) : "");
  const [students, setStudents] = useState([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(new Set());
  const [mode, setMode] = useState("removePenalty");
  const [subject, setSubject] = useState("");
  const [points, setPoints] = useState(2);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  const m = MODES[mode];
  const subjects = meta.subjects.filter(s => `${s.course}|${s.batch}` === g);

  useEffect(() => {
    if (!g) { setStudents([]); return; }
    api.get("/teacher/students", { params: splitKey(g) })
      .then(r => { setStudents(r.data.filter(s => s.isActive)); setSel(new Set()); })
      .catch(x => setMsg({ ok: false, t: errMsg(x) }));
    setSubject("");
  }, [g]);

  useEffect(() => {
    if (sel.size === 1) {
      api.get(`/teacher/students/${[...sel][0]}`)
        .then(r => setInfo(r.data))
        .catch(() => setInfo(null));
    } else {
      setInfo(null);
    }
  }, [sel, msg]);

  const handleMgmtChange = nextMgmt => {
    setMgmt(nextMgmt);
    const firstMatch = meta.groups.find(x => !nextMgmt || x.management === nextMgmt);
    if (firstMatch) setG(gkey(firstMatch));
  };

  const term = q.trim().toLowerCase();
  const shown = students.filter(s => `${s.name} ${s.rollNo} ${s.collegeId}`.toLowerCase().includes(term));
  const toggle = id => setSel(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/teacher/credits", {
        studentIds: [...sel],
        subjectId: m.type === "penalty" ? subject : undefined,
        type: m.type,
        points: m.sign * Math.abs(Number(points)),
        reason
      });
      setMsg({ ok: data.updated > 0, t: `${data.updated} student(s) updated.${data.refused.length ? " Not changed: " + data.refused.join("; ") : ""}` });
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Credits &amp; extra points</h1>
      <p className="muted">Each absence adds 2 penalty credits in that subject automatically. Only teachers can remove them or grant extra activity points.</p>

      <div className="mt">
        <ManagementTabs meta={meta} value={mgmt} onChange={handleMgmtChange} />
      </div>

      <div className="row mt" style={{ alignItems: "flex-start" }}>
        <div className="card" style={{ flex: "1 1 340px" }}>
          <GroupSelect meta={meta} management={mgmt} value={g} onChange={setG} />
          <div className="field"><label>Find student</label><input placeholder="Search by name, roll no, or ID…" value={q} onChange={e => setQ(e.target.value)} /></div>
          <div className="between small">
            <span className="muted"><b>{sel.size}</b> of {shown.length} selected</span>
            <span style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn ghost sm" disabled={!shown.length} onClick={() => setSel(new Set(shown.map(s => s._id)))}>Select all</button>
              <button type="button" className="btn ghost sm" disabled={!sel.size} onClick={() => setSel(new Set())}>Clear</button>
            </span>
          </div>
          <div style={{ maxHeight: 380, overflow: "auto", marginTop: 10, borderTop: "1px solid var(--line)" }}>
            {!shown.length ? (
              <p className="muted small mt">No students match this search.</p>
            ) : shown.map(s => {
              const checked = sel.has(s._id);
              return (
                <label
                  key={s._id}
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "center",
                    padding: "9px 8px",
                    margin: 0,
                    fontWeight: 400,
                    color: "inherit",
                    fontSize: 14,
                    cursor: "pointer",
                    borderBottom: "1px solid var(--line)",
                    background: checked ? "var(--accent-soft)" : "transparent"
                  }}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggle(s._id)} />
                  <b className="mono" style={{ minWidth: 84 }}>{s.rollNo}</b>
                  <span style={{ flex: 1 }}>{s.name}</span>
                  <span className="muted small mono">{s.collegeId}</span>
                </label>
              );
            })}
          </div>
        </div>

        <form className="card" style={{ flex: "1 1 340px" }} onSubmit={submit}>
          <Msg m={msg} />
          <div className="field">
            <label>Choose action</label>
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(175px,1fr))", gap: 8 }}>
              {Object.entries(MODES).map(([k, v]) => {
                const active = mode === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMode(k)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: "var(--r-sm)",
                      border: active ? "1.5px solid var(--accent)" : "1px solid var(--line)",
                      background: active ? "var(--accent-soft)" : "#fff",
                      color: active ? "var(--accent-d)" : "var(--ink)",
                      fontWeight: 600,
                      fontSize: 13
                    }}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
            <p className="muted small" style={{ marginTop: 8 }}>{m.hint}</p>
          </div>
          {m.type === "penalty" && (
            <div className="field">
              <label>Subject</label>
              <select value={subject} onChange={e => setSubject(e.target.value)} required>
                <option value="">Choose…</option>
                {subjects.map(s => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
          )}
          <div className="field"><label>Points</label><input type="number" min={1} max={100} value={points} onChange={e => setPoints(e.target.value)} required /></div>
          <div className="field">
            <label>Reason {m.type === "bonus" ? "(required, e.g. Festival participation)" : "(optional)"}</label>
            <input value={reason} onChange={e => setReason(e.target.value)} required={m.type === "bonus"} />
          </div>
          <button className="btn" disabled={!sel.size || busy}>{busy ? "Applying…" : `Apply to ${sel.size} student(s)`}</button>
          {info && (
            <div className="mt alert info" style={{ marginBottom: 0 }}>
              <b>{info.student.name}</b> currently has <b>{info.credits.totalPenalty}</b> penalty credits and <b>{info.credits.bonus}</b> extra points.
              <div className="small" style={{ marginTop: 4 }}>
                {info.credits.perSubject.filter(s => s.penalty).map(s => `${s.subject}: ${s.penalty}`).join(" · ") || "No penalty credits."}
              </div>
            </div>
          )}
        </form>
      </div>
    </>
  );
}
