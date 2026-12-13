import React, { useEffect, useState } from "react";
import { ArrowLeft, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import api, { errMsg } from "../api";
import { ConfirmModal, GroupSelect, Modal, Msg, gkey, splitKey } from "../ui";

const emptyPaper = { subjectId: "", date: "", startTime: "10:00", endTime: "13:00", maxMarks: 100 };

function makeAutoPapers(subjects) {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  return subjects.map((s, idx) => {
    const d = new Date(start);
    d.setDate(start.getDate() + idx);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { subjectId: s._id, date: iso, startTime: "10:00", endTime: "13:00", maxMarks: 100 };
  });
}

function CreateExam({ meta, onClose, onDone }) {
  const [title, setTitle] = useState("");
  const [g, setG] = useState(meta.groups[0] ? gkey(meta.groups[0]) : "");
  const [papers, setPapers] = useState([{ ...emptyPaper }]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const subjects = meta.subjects.filter(s => `${s.course}|${s.batch}` === g);
  const upd = (i, k, v) => setPapers(p => p.map((x, j) => j === i ? { ...x, [k]: v } : x));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await api.post("/teacher/exams", { title, ...splitKey(g), papers });
      onDone(data.exam._id);
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal wide title="New exam" onClose={onClose}>
      <form onSubmit={submit}>
        <Msg m={msg} />
        <div className="row">
          <div className="field"><label>Exam name</label><input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Mid-Semester Exam" required /></div>
          <GroupSelect meta={meta} value={g} onChange={v => { setG(v); setPapers([{ ...emptyPaper }]); }} />
        </div>
        <div className="between">
          <h3>Exam plan (papers)</h3>
          <button
            type="button"
            className="btn ghost sm"
            disabled={!subjects.length}
            onClick={() => setPapers(makeAutoPapers(subjects))}
          >
            <Sparkles size={14} /> Fill all {subjects.length} course subjects
          </button>
        </div>
        {papers.map((p, i) => (
          <div className="row mt" key={i}>
            <div className="field">
              <label>Subject</label>
              <select value={p.subjectId} onChange={e => upd(i, "subjectId", e.target.value)} required>
                <option value="">Choose…</option>
                {subjects.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Date</label><input type="date" value={p.date} onChange={e => upd(i, "date", e.target.value)} required /></div>
            <div className="field"><label>Start</label><input type="time" value={p.startTime} onChange={e => upd(i, "startTime", e.target.value)} required /></div>
            <div className="field"><label>End</label><input type="time" value={p.endTime} onChange={e => upd(i, "endTime", e.target.value)} required /></div>
            <div className="field"><label>Max marks</label><input type="number" min={1} value={p.maxMarks} onChange={e => upd(i, "maxMarks", e.target.value)} required /></div>
            <div className="field auto"><button type="button" className="btn danger sm" disabled={papers.length === 1} onClick={() => setPapers(papers.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>
          </div>
        ))}
        <button type="button" className="btn ghost sm mt" onClick={() => setPapers([...papers, { ...emptyPaper }])}><Plus size={14} /> Add paper</button>
        <div className="mt2"><button className="btn" disabled={!g || busy}>{busy ? "Creating…" : "Create exam"}</button></div>
      </form>
    </Modal>
  );
}

function EditExam({ d, meta, onClose, onDone }) {
  const [title, setTitle] = useState(d.exam.title || "");
  const [papers, setPapers] = useState(
    d.exam.papers.length
      ? d.exam.papers.map(p => ({ subjectId: p.subjectId || "", date: p.date || "", startTime: p.startTime || "10:00", endTime: p.endTime || "13:00", maxMarks: p.maxMarks || 100 }))
      : [{ ...emptyPaper }]
  );
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const subjects = meta.subjects.filter(s => s.course === d.exam.course && s.batch === d.exam.batch);
  const upd = (i, k, v) => setPapers(p => p.map((x, j) => j === i ? { ...x, [k]: v } : x));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await api.patch(`/teacher/exams/${d.exam._id}`, { title, papers });
      onDone(data);
      onClose();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal wide title={`Edit exam · ${d.exam.course} ${d.exam.batch}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Msg m={msg} />
        <div className="field"><label>Exam name</label><input value={title} onChange={e => setTitle(e.target.value)} required /></div>
        <div className="between">
          <h3>Exam plan (papers)</h3>
          <button type="button" className="btn ghost sm" disabled={!subjects.length} onClick={() => setPapers(makeAutoPapers(subjects))}>
            <Sparkles size={14} /> Fill all {subjects.length} course subjects
          </button>
        </div>
        {papers.map((p, i) => (
          <div className="row mt" key={i}>
            <div className="field">
              <label>Subject</label>
              <select value={p.subjectId} onChange={e => upd(i, "subjectId", e.target.value)} required>
                <option value="">Choose…</option>
                {subjects.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Date</label><input type="date" value={p.date} onChange={e => upd(i, "date", e.target.value)} required /></div>
            <div className="field"><label>Start</label><input type="time" value={p.startTime} onChange={e => upd(i, "startTime", e.target.value)} required /></div>
            <div className="field"><label>End</label><input type="time" value={p.endTime} onChange={e => upd(i, "endTime", e.target.value)} required /></div>
            <div className="field"><label>Max marks</label><input type="number" min={1} value={p.maxMarks} onChange={e => upd(i, "maxMarks", e.target.value)} required /></div>
            <div className="field auto"><button type="button" className="btn danger sm" disabled={papers.length === 1} onClick={() => setPapers(papers.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>
          </div>
        ))}
        <button type="button" className="btn ghost sm mt" onClick={() => setPapers([...papers, { ...emptyPaper }])}><Plus size={14} /> Add paper</button>
        <div className="mt2"><button className="btn" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
      </form>
    </Modal>
  );
}

const seatText = s => s ? `${s.hall} · Row ${s.row} · Seat ${s.seat}` : "—";

function Seating({ d, set, say }) {
  const [halls, setHalls] = useState(d.exam.halls.length ? d.exam.halls : [{ name: "Hall A", rows: 5, seatsPerRow: 6 }]);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [busy, setBusy] = useState(false);

  const upd = (i, k, v) => setHalls(h => h.map((x, j) => j === i ? { ...x, [k]: v } : x));
  const cap = halls.reduce((n, h) => n + (Number(h.rows) || 0) * (Number(h.seatsPerRow) || 0), 0);

  async function doGen() {
    setBusy(true);
    try {
      const { data } = await api.post(`/teacher/exams/${d.exam._id}/seating/generate`, { halls });
      set(data);
      say({ ok: true, t: "Seating plan created in roll-number order." });
    } catch (x) {
      say({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
      setConfirmRegen(false);
    }
  }

  return (
    <>
      <p className="muted">Students are seated in roll-number order, hall by hall, row by row. Set your halls below.</p>
      {halls.map((h, i) => (
        <div className="row mt" key={i}>
          <div className="field"><label>Hall name</label><input value={h.name} onChange={e => upd(i, "name", e.target.value)} /></div>
          <div className="field"><label>Rows</label><input type="number" min={1} max={60} value={h.rows} onChange={e => upd(i, "rows", e.target.value)} /></div>
          <div className="field"><label>Seats per row</label><input type="number" min={1} max={60} value={h.seatsPerRow} onChange={e => upd(i, "seatsPerRow", e.target.value)} /></div>
          <div className="field auto"><button type="button" className="btn danger sm" disabled={halls.length === 1} onClick={() => setHalls(halls.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>
        </div>
      ))}
      <div className="between mt">
        <button type="button" className="btn ghost sm" onClick={() => setHalls([...halls, { name: `Hall ${String.fromCharCode(65 + halls.length)}`, rows: 5, seatsPerRow: 6 }])}><Plus size={14} /> Add hall</button>
        <span className="small muted">Capacity {cap} · Students {d.students.length}</span>
        <button type="button" className="btn" disabled={busy} onClick={() => (d.exam.halls.length ? setConfirmRegen(true) : doGen())}>
          {busy ? "Creating…" : d.exam.halls.length ? "Re-create seating plan" : "Create seating plan"}
        </button>
      </div>
      <div className="tablewrap mt">
        <table>
          <thead><tr><th>Roll No</th><th>Name</th><th>Seat</th></tr></thead>
          <tbody>{d.students.map(s => <tr key={s._id}><td className="mono">{s.rollNo}</td><td>{s.name}</td><td>{seatText(s.seat)}</td></tr>)}</tbody>
        </table>
      </div>
      {confirmRegen && (
        <ConfirmModal
          title="Replace seating plan"
          message="Create the seating plan again? The previous seat assignments for this exam will be replaced."
          confirmLabel="Re-create seating"
          danger
          busy={busy}
          onCancel={() => setConfirmRegen(false)}
          onConfirm={doGen}
        />
      )}
    </>
  );
}

function Admit({ d, set, say }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const post = async (path, body) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/teacher/exams/${d.exam._id}/${path}`, body);
      set(data);
    } catch (x) {
      say({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  };

  const term = q.trim().toLowerCase();
  const shown = term ? d.students.filter(s => s.name.toLowerCase().includes(term) || s.rollNo.toLowerCase().includes(term)) : d.students;

  return (
    <>
      <div className="card" style={{ background: "var(--accent-soft)", borderColor: "transparent" }}>
        <div className="between">
          <div>
            <b>Admit cards are {d.exam.admitCardsIssued ? "ISSUED" : "not issued"}</b>
            <p className="muted small">When issued, every student with a seat can download their admit card from the student portal.</p>
          </div>
          <button type="button" className={"btn" + (d.exam.admitCardsIssued ? " danger" : "")} disabled={busy} onClick={() => post("admit", { issued: !d.exam.admitCardsIssued })}>
            {d.exam.admitCardsIssued ? "Take back" : "Issue admit cards"}
          </button>
        </div>
      </div>
      <div className="between mt" style={{ alignItems: "flex-end" }}>
        <p className="muted small">Hold back an individual student's admit card if needed (e.g. short attendance or unpaid fees).</p>
        <div className="field" style={{ marginBottom: 0, minWidth: 240 }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search roll no or name…" />
        </div>
      </div>
      <div className="tablewrap mt">
        <table>
          <thead><tr><th>Roll No</th><th>Name</th><th>Seat</th><th>Admit card</th><th></th></tr></thead>
          <tbody>
            {shown.map(s => (
              <tr key={s._id}>
                <td className="mono">{s.rollNo}</td>
                <td>{s.name}</td>
                <td>{seatText(s.seat)}</td>
                <td>{s.withheld ? <span className="badge bad">withheld</span> : !s.seat ? <span className="badge warn">no seat</span> : d.exam.admitCardsIssued ? <span className="badge good">available</span> : <span className="badge">not issued</span>}</td>
                <td className="right">
                  <button type="button" className="btn ghost sm" disabled={busy} onClick={() => post("withhold", { studentId: s._id, withheld: !s.withheld })}>
                    {s.withheld ? "Release" : "Withhold"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Marks({ d, set, say }) {
  const [sid, setSid] = useState(d.exam.papers[0]?.subjectId || "");
  const [vals, setVals] = useState({});
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const paper = d.exam.papers.find(p => p.subjectId === sid);
  useEffect(() => {
    const v = {};
    d.marks.filter(m => m.subject === sid).forEach(m => { v[m.student] = m.obtained; });
    setVals(v);
  }, [sid, d.marks]);

  async function save() {
    setBusy(true);
    const entries = d.students.map(s => ({ studentId: s._id, subjectId: sid, obtained: vals[s._id] ?? "" }));
    try {
      const { data } = await api.put(`/teacher/exams/${d.exam._id}/marks`, { entries });
      set(data);
      say({ ok: true, t: "Marks saved." });
    } catch (x) {
      say({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    setBusy(true);
    try {
      const { data } = await api.post(`/teacher/exams/${d.exam._id}/results`, { published: !d.exam.resultsPublished });
      set(data);
    } catch (x) {
      say({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  const term = q.trim().toLowerCase();
  const shown = term ? d.students.filter(s => s.name.toLowerCase().includes(term) || s.rollNo.toLowerCase().includes(term)) : d.students;

  return (
    <>
      <div className="between">
        <div className="row" style={{ flex: 1 }}>
          <div className="field" style={{ minWidth: 240 }}>
            <label>Subject</label>
            <select value={sid} onChange={e => setSid(e.target.value)}>
              {d.exam.papers.map(p => <option key={p.subjectId} value={p.subjectId}>{p.subject} (out of {p.maxMarks})</option>)}
            </select>
          </div>
          <div className="field" style={{ minWidth: 200 }}>
            <label>Filter students</label>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Roll no or name…" />
          </div>
        </div>
        <button type="button" className={"btn" + (d.exam.resultsPublished ? " danger" : " ghost")} disabled={busy} onClick={publish}>
          {d.exam.resultsPublished ? "Hide results from students" : "Publish results to students"}
        </button>
      </div>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Roll No</th><th>Name</th><th style={{ width: 160 }}>Marks / {paper?.maxMarks}</th></tr></thead>
          <tbody>
            {shown.map(s => (
              <tr key={s._id}>
                <td className="mono">{s.rollNo}</td>
                <td>{s.name}</td>
                <td><input type="number" min={0} max={paper?.maxMarks} step="0.5" value={vals[s._id] ?? ""} onChange={e => setVals({ ...vals, [s._id]: e.target.value })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn mt" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save marks for this subject"}</button>
      <p className="muted small mt">Results are {d.exam.resultsPublished ? "VISIBLE" : "hidden"} to students.</p>
    </>
  );
}

function Plan({ d }) {
  return (
    <div className="tablewrap">
      <table>
        <thead><tr><th>Subject</th><th>Date</th><th>Time</th><th>Max marks</th></tr></thead>
        <tbody>
          {d.exam.papers.map((p, i) => (
            <tr key={i}>
              <td><b>{p.subject}</b> <span className="muted small mono">{p.code}</span></td>
              <td>{p.date}</td>
              <td>{p.startTime} – {p.endTime}</td>
              <td>{p.maxMarks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExamPage({ id, meta, back }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("plan");
  const [msg, setMsg] = useState(null);
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErr("");
    api.get(`/teacher/exams/${id}`)
      .then(r => setD(r.data))
      .catch(x => setErr(errMsg(x)));
  }, [id]);

  if (err && !d) {
    return (
      <>
        <button type="button" className="btn ghost sm" onClick={back}><ArrowLeft size={14} /> All exams</button>
        <div className="alert err mt">{err}</div>
      </>
    );
  }
  if (!d) return <p className="muted">Loading…</p>;

  const props = { d, set: setD, say: setMsg };

  async function del() {
    setBusy(true);
    try {
      await api.delete(`/teacher/exams/${id}`);
      back();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
      setConfirmDel(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn ghost sm" onClick={back}><ArrowLeft size={14} /> All exams</button>
      <div className="between mt">
        <div>
          <h1>{d.exam.title}</h1>
          <p className="muted">{d.exam.course} · {d.exam.batch} · {d.students.length} students</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn ghost sm" onClick={() => setEditing(true)}><Pencil size={14} /> Edit exam</button>
          <button type="button" className="btn danger sm" onClick={() => setConfirmDel(true)}>Delete exam</button>
        </div>
      </div>

      <div className="sub">
        {[["plan", "Exam plan"], ["seat", "Seating"], ["admit", "Admit cards"], ["marks", "Marks & results"]].map(([k, l]) => (
          <button key={k} type="button" className={"pill" + (tab === k ? " on" : "")} onClick={() => { setTab(k); setMsg(null); }}>{l}</button>
        ))}
      </div>
      <Msg m={msg} />
      {tab === "plan" && <Plan {...props} />}
      {tab === "seat" && <Seating {...props} />}
      {tab === "admit" && <Admit {...props} />}
      {tab === "marks" && <Marks {...props} />}
      {editing && <EditExam d={d} meta={meta} onClose={() => setEditing(false)} onDone={data => { setD(data); setMsg({ ok: true, t: "Exam updated." }); }} />}
      {confirmDel && (
        <ConfirmModal
          title="Delete exam"
          message={`Delete "${d.exam.title}", including its seating plan and all entered marks?`}
          confirmLabel="Delete exam"
          danger
          busy={busy}
          onCancel={() => setConfirmDel(false)}
          onConfirm={del}
        />
      )}
    </>
  );
}

export default function Exams({ meta }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const [create, setCreate] = useState(false);

  const load = () =>
    api.get("/teacher/exams")
      .then(r => { setList(r.data); setErr(""); })
      .catch(x => setErr(errMsg(x)));

  useEffect(() => { load(); }, [open]);

  if (open) return <ExamPage id={open} meta={meta} back={() => setOpen(null)} />;
  return (
    <>
      <div className="between">
        <h1>Exams</h1>
        <button type="button" className="btn" onClick={() => setCreate(true)}><Plus size={16} /> New exam</button>
      </div>
      <p className="muted">Create the exam plan, make the seating plan, issue admit cards, and enter marks.</p>
      {err && <div className="alert err mt">{err}</div>}
      {!list && !err ? <p className="muted mt">Loading…</p> : list && !list.length ? <div className="card muted mt">No exams yet. Click "New exam" to schedule one.</div> : list && (
        <div className="tablewrap mt">
          <table>
            <thead><tr><th>Exam</th><th>Course · Batch</th><th>Papers</th><th>Seated</th><th>Admit cards</th><th>Results</th><th></th></tr></thead>
            <tbody>
              {list.map(e => (
                <tr key={e._id}>
                  <td><b>{e.title}</b></td>
                  <td>{e.course} · {e.batch}</td>
                  <td>{e.papers}</td>
                  <td>{e.seated}</td>
                  <td><span className={"badge " + (e.admitCardsIssued ? "good" : "")}>{e.admitCardsIssued ? "issued" : "not issued"}</span></td>
                  <td><span className={"badge " + (e.resultsPublished ? "good" : "")}>{e.resultsPublished ? "published" : "hidden"}</span></td>
                  <td className="right"><button type="button" className="btn ghost sm" onClick={() => setOpen(e._id)}>Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {create && <CreateExam meta={meta} onClose={() => setCreate(false)} onDone={id => { setCreate(false); setOpen(id); }} />}
    </>
  );
}
