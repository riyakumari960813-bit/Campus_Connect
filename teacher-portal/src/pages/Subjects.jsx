import React, { useState } from "react";
import { Pencil } from "lucide-react";
import api, { errMsg } from "../api";
import { ConfirmModal, GroupSelect, ManagementTabs, Modal, Msg, gkey, splitKey } from "../ui";

function EditSubject({ subject, meta, onClose, onDone }) {
  const [g, setG] = useState(gkey(subject));
  const [name, setName] = useState(subject.name);
  const [code, setCode] = useState(subject.code);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.patch(`/teacher/subjects/${subject._id}`, { name, code, ...splitKey(g) });
      onDone();
      onClose();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Edit subject" onClose={onClose}>
      <form onSubmit={submit}>
        <Msg m={msg} />
        <GroupSelect meta={meta} value={g} onChange={setG} />
        <div className="field"><label>Subject name</label><input value={name} onChange={e => setName(e.target.value)} required /></div>
        <div className="field"><label>Code</label><input value={code} onChange={e => setCode(e.target.value)} required /></div>
        <button className="btn mt" disabled={!g || busy}>{busy ? "Saving…" : "Save changes"}</button>
      </form>
    </Modal>
  );
}

export default function Subjects({ meta, reload }) {
  const [g, setG] = useState(meta.groups[0] ? gkey(meta.groups[0]) : "");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState(null);
  const [edit, setEdit] = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const [mgmt, setMgmt] = useState("");
  const [filterGroup, setFilterGroup] = useState("");
  const [q, setQ] = useState("");

  async function add(e) {
    e.preventDefault();
    try {
      await api.post("/teacher/subjects", { name, code, ...splitKey(g) });
      setName("");
      setCode("");
      setMsg({ ok: true, t: "Subject added." });
      reload();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    }
  }

  async function confirmDelete() {
    if (!delTarget) return;
    setBusy(true);
    try {
      await api.delete(`/teacher/subjects/${delTarget._id}`);
      setMsg({ ok: true, t: `${delTarget.name} deleted.` });
      setDelTarget(null);
      reload();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
      setDelTarget(null);
    } finally {
      setBusy(false);
    }
  }

  const groupMgmt = new Map((meta.groups || []).map(x => [gkey(x), x.management || ""]));
  const { course: fCourse, batch: fBatch } = splitKey(filterGroup);
  const term = q.trim().toLowerCase();
  const shown = meta.subjects.filter(s => {
    if (mgmt && groupMgmt.get(gkey(s)) !== mgmt) return false;
    if (fCourse && (s.course !== fCourse || s.batch !== fBatch)) return false;
    if (term && !s.name.toLowerCase().includes(term) && !s.code.toLowerCase().includes(term) && !s.course.toLowerCase().includes(term)) return false;
    return true;
  });

  return (
    <>
      <h1>Subjects</h1>
      <p className="muted">Attendance and exams are managed per subject. Filter by sector or course below.</p>

      <form className="card mt" onSubmit={add}>
        <Msg m={msg} />
        <div className="row">
          <GroupSelect meta={meta} value={g} onChange={setG} label="Add to course & batch" />
          <div className="field"><label>Subject name</label><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Data Structures" required /></div>
          <div className="field"><label>Code</label><input value={code} onChange={e => setCode(e.target.value)} placeholder="e.g. BCA101" required /></div>
          <div className="field auto"><button className="btn">Add subject</button></div>
        </div>
      </form>

      <div className="between mt2">
        <ManagementTabs meta={meta} value={mgmt} onChange={v => { setMgmt(v); setFilterGroup(""); }} />
        <span className="muted small">{shown.length} subject(s)</span>
      </div>

      <div className="row mt">
        <GroupSelect meta={meta} management={mgmt} value={filterGroup} onChange={setFilterGroup} all label="Filter course & batch" />
        <div className="field">
          <label>Search subject or code</label>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Type subject name, code, or course…" />
        </div>
      </div>

      <div className="tablewrap">
        <table>
          <thead><tr><th>Course</th><th>Batch</th><th>Subject</th><th>Code</th><th></th></tr></thead>
          <tbody>
            {!shown.length ? (
              <tr><td colSpan={5} className="muted center">No matching subjects found.</td></tr>
            ) : shown.map(s => (
              <tr key={s._id}>
                <td><b>{s.course}</b></td>
                <td>{s.batch}</td>
                <td>{s.name}</td>
                <td><span className="mono muted small">{s.code}</span></td>
                <td className="right" style={{ whiteSpace: "nowrap" }}>
                  <button type="button" className="btn ghost sm" onClick={() => setEdit(s)}><Pencil size={13} /> Edit</button>{" "}
                  <button type="button" className="btn danger sm" onClick={() => setDelTarget(s)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && <EditSubject subject={edit} meta={meta} onClose={() => setEdit(null)} onDone={() => { reload(); setMsg({ ok: true, t: "Subject updated." }); }} />}
      {delTarget && (
        <ConfirmModal
          title="Delete subject"
          message={`Delete "${delTarget.name}" (${delTarget.course} ${delTarget.batch})? Subjects with attendance records cannot be deleted.`}
          confirmLabel="Delete subject"
          danger
          busy={busy}
          onCancel={() => setDelTarget(null)}
          onConfirm={confirmDelete}
        />
      )}
    </>
  );
}
