import React, { useEffect, useState } from "react";
import { Download, KeyRound, Pencil, Plus, Printer } from "lucide-react";
import api, { errMsg } from "../api";
import { ConfirmModal, GroupSelect, ManagementTabs, Modal, Msg, downloadCSV, getManagements, gkey, pctBadge, splitKey } from "../ui";

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

function Detail({ id, onClose }) {
  const [month, setMonth] = useState(thisMonth());
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [view, setView] = useState("monthly");

  useEffect(() => {
    setErr("");
    api.get(`/teacher/students/${id}`, { params: { month, year } })
      .then(r => setD(r.data))
      .catch(x => setErr(errMsg(x)));
  }, [id, month, year]);

  if (err && !d) return <Modal title="Student" onClose={onClose}><div className="alert err">{err}</div></Modal>;
  if (!d) return <Modal title="Student" onClose={onClose}><p className="muted">Loading…</p></Modal>;

  const { student: s, attendance: a, credits: c } = d;
  const t = view === "monthly" ? a.monthly : a.yearly;
  return (
    <Modal wide title={`${s.name} · ${s.rollNo}`} onClose={onClose}>
      <p className="muted small">
        College ID <b className="mono">{s.collegeId}</b> · {s.course} {s.batch}
        {s.management ? ` · ${s.management}` : ""}
        {s.gender ? ` · ${s.gender}` : ""}
      </p>
      <p className="muted small" style={{ marginTop: 4 }}>
        Portal email: {s.email}{s.gmail ? ` · Gmail: ${s.gmail}` : ""}{s.phone ? ` · Phone: ${s.phone}` : ""}
      </p>
      {err && <div className="alert err mt">{err}</div>}
      <div className="grid mt" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))" }}>
        <div className="stat"><b>{t.overall.total}</b><span>Total classes</span></div>
        <div className="stat good"><b>{t.overall.present}</b><span>Present</span></div>
        <div className="stat bad"><b>{t.overall.absent}</b><span>Absent</span></div>
        <div className="stat accent"><b>{t.overall.percentage ?? "—"}{t.overall.percentage != null && "%"}</b><span>Attendance</span></div>
        <div className="stat bad"><b>{c.totalPenalty}</b><span>Penalty credits</span></div>
        <div className="stat good"><b>{c.bonus}</b><span>Extra points</span></div>
      </div>
      <div className="sub">
        <button type="button" className={"pill" + (view === "monthly" ? " on" : "")} onClick={() => setView("monthly")}>Month</button>
        <button type="button" className={"pill" + (view === "yearly" ? " on" : "")} onClick={() => setView("yearly")}>Year</button>
      </div>
      {view === "monthly" ? (
        <div className="field" style={{ maxWidth: 200 }}><label>Month</label><input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></div>
      ) : (
        <div className="field" style={{ maxWidth: 200 }}><label>Year</label><input type="number" value={year} onChange={e => setYear(e.target.value)} /></div>
      )}
      <div className="tablewrap">
        <table>
          <thead><tr><th>Subject</th><th>Total</th><th>Present</th><th>Absent</th><th>%</th><th>Penalty credits</th></tr></thead>
          <tbody>
            {c.perSubject.map(cs => {
              const r = t.subjects.find(x => x.subjectId === cs.subjectId) || { total: 0, present: 0, absent: 0, percentage: null };
              return <tr key={cs.subjectId}><td>{cs.subject}</td><td>{r.total}</td><td>{r.present}</td><td>{r.absent}</td><td>{pctBadge(r.percentage)}</td><td>{cs.penalty}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      {view === "yearly" && (
        <div className="months mt">
          {a.yearly.months.map(m => (
            <div key={m.month}><span className="muted small">{m.month.slice(5)}/{m.month.slice(0, 4)}</span><b>{m.total ? m.percentage + "%" : "—"}</b><span className="small">{m.present}P · {m.absent}A</span></div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function Secret({ title, rows, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="alert info">Write this down or give it to the student now. The password is stored encrypted, so it cannot be shown again.</div>
      {rows.map(([k, v]) => <div className="field" key={k}><label>{k}</label><div className="cred">{v}</div></div>)}
    </Modal>
  );
}

function AddStudent({ meta, onClose, onDone }) {
  const first = meta.groups[0] ? gkey(meta.groups[0]) : "";
  const firstMgmt = meta.groups[0]?.management || "IT Management";
  const [f, setF] = useState({ name: "", gender: "", rollNo: "", collegeId: "", management: firstMgmt, email: "", gmail: "", phone: "", semester: "" });
  const [g, setG] = useState(first);
  const [msg, setMsg] = useState(null);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const managements = getManagements(meta);

  const onGroupChange = val => {
    setG(val);
    const matched = meta.groups.find(x => gkey(x) === val);
    if (matched?.management) setF(prev => ({ ...prev, management: matched.management }));
  };

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await api.post("/teacher/students", { ...f, ...splitKey(g) });
      setDone(data);
      onDone();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Secret title="Student added" onClose={onClose} rows={[["Name", done.student.name], ["College ID", done.student.collegeId], ["Login email", done.student.email], ["Password", done.password]]} />;

  return (
    <Modal title="Add student" onClose={onClose}>
      <form onSubmit={submit}>
        <Msg m={msg} />
        <div className="row">
          <div className="field"><label>Full name</label><input value={f.name} onChange={set("name")} required /></div>
          <div className="field" style={{ maxWidth: 160 }}>
            <label>Gender</label>
            <select value={f.gender} onChange={set("gender")}>
              <option value="">Select…</option>
              <option value="Girl">Girl</option>
              <option value="Boy">Boy</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>
        <div className="row">
          <div className="field"><label>Roll no</label><input value={f.rollNo} onChange={set("rollNo")} required /></div>
          <div className="field"><label>College ID</label><input value={f.collegeId} onChange={set("collegeId")} placeholder="e.g. 452-30399" required /></div>
        </div>
        <div className="row">
          <div className="field"><label>Portal email (login)</label><input type="email" value={f.email} onChange={set("email")} required /></div>
          <div className="field"><label>Gmail (personal)</label><input type="email" value={f.gmail} onChange={set("gmail")} placeholder="Optional" /></div>
        </div>
        <div className="row">
          <GroupSelect meta={meta} value={g} onChange={onGroupChange} />
          <div className="field">
            <label>Management sector</label>
            <select value={f.management} onChange={set("management")}>
              {managements.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div className="row">
          <div className="field"><label>Semester</label><input value={f.semester} onChange={set("semester")} /></div>
          <div className="field"><label>Phone</label><input value={f.phone} onChange={set("phone")} /></div>
        </div>
        <p className="muted small">A password is created automatically.</p>
        <button className="btn mt" disabled={!g || busy}>{busy ? "Adding…" : "Add student"}</button>
      </form>
    </Modal>
  );
}

function EditStudent({ student, meta, onClose, onDone }) {
  const [f, setF] = useState({
    name: student.name || "",
    gender: student.gender || "",
    rollNo: student.rollNo || "",
    collegeId: student.collegeId || "",
    management: student.management || "",
    email: student.email || "",
    gmail: student.gmail || "",
    semester: student.semester || "",
    phone: student.phone || ""
  });
  const [g, setG] = useState(gkey(student));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const managements = getManagements(meta);

  const onGroupChange = val => {
    setG(val);
    const matched = meta.groups.find(x => gkey(x) === val);
    if (matched?.management) setF(prev => ({ ...prev, management: matched.management }));
  };

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.patch(`/teacher/students/${student._id}`, { ...f, ...splitKey(g) });
      onDone();
      onClose();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Edit student · ${student.rollNo}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Msg m={msg} />
        <div className="row">
          <div className="field"><label>Full name</label><input value={f.name} onChange={set("name")} required /></div>
          <div className="field" style={{ maxWidth: 160 }}>
            <label>Gender</label>
            <select value={f.gender} onChange={set("gender")}>
              <option value="">Select…</option>
              <option value="Girl">Girl</option>
              <option value="Boy">Boy</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>
        <div className="row">
          <div className="field"><label>Roll no</label><input value={f.rollNo} onChange={set("rollNo")} required /></div>
          <div className="field"><label>College ID</label><input value={f.collegeId} onChange={set("collegeId")} required /></div>
        </div>
        <div className="row">
          <div className="field"><label>Portal email (login)</label><input type="email" value={f.email} onChange={set("email")} required /></div>
          <div className="field"><label>Gmail (personal)</label><input type="email" value={f.gmail} onChange={set("gmail")} /></div>
        </div>
        <div className="row">
          <GroupSelect meta={meta} value={g} onChange={onGroupChange} />
          <div className="field">
            <label>Management sector</label>
            <select value={f.management} onChange={set("management")}>
              <option value="">Select…</option>
              {managements.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div className="row">
          <div className="field"><label>Semester</label><input value={f.semester} onChange={set("semester")} /></div>
          <div className="field"><label>Phone</label><input value={f.phone} onChange={set("phone")} /></div>
        </div>
        <button className="btn mt" disabled={!g || busy}>{busy ? "Saving…" : "Save changes"}</button>
      </form>
    </Modal>
  );
}

function Slips({ list, onClose }) {
  return (
    <Modal wide title="Login slips" onClose={onClose}>
      <div className="noprint alert info">These are NEW passwords (old ones no longer work). Print the slips, or download the list, then hand them to students.</div>
      <div className="noprint" style={{ display: "flex", gap: 8 }}>
        <button type="button" className="btn sm" onClick={() => window.print()}><Printer size={14} /> Print</button>
        <button type="button" className="btn ghost sm" onClick={() => downloadCSV("student-logins.csv", [["Roll No", "Name", "College ID", "Course", "Batch", "Email", "Gmail", "Password"], ...list.map(s => [s.rollNo, s.name, s.collegeId, s.course, s.batch, s.email, s.gmail || "", s.password])])}>
          <Download size={14} /> Download CSV
        </button>
      </div>
      <div className="grid mt" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(250px,1fr))" }}>
        {list.map(s => (
          <div key={s._id} className="card" style={{ breakInside: "avoid", padding: 12 }}>
            <b>{s.name}</b>
            <div className="small muted">Roll {s.rollNo} · ID {s.collegeId} · {s.course} {s.batch}</div>
            <div className="small mt">Email: <b>{s.email}</b></div>
            <div className="small">Password: <b className="mono" style={{ fontSize: 15 }}>{s.password}</b></div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default function Students({ meta, reload }) {
  const [mgmt, setMgmt] = useState("");
  const [g, setG] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState(null);
  const [detail, setDetail] = useState(null);
  const [add, setAdd] = useState(false);
  const [edit, setEdit] = useState(null);
  const [secret, setSecret] = useState(null);
  const [slips, setSlips] = useState(null);
  const [confirmAct, setConfirmAct] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api.get("/teacher/students", { params: { ...splitKey(g), ...(mgmt ? { management: mgmt } : {}), q } })
      .then(r => setList(r.data))
      .catch(x => setMsg({ ok: false, t: errMsg(x) }));

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [mgmt, g, q]);

  async function doReset(s) {
    setBusy(true);
    try {
      const { data } = await api.post(`/teacher/students/${s._id}/reset-password`, {});
      setConfirmAct(null);
      setSecret({ title: "New password", rows: [["Name", s.name], ["College ID", s.collegeId], ["Login email", s.email], ["New password", data.password]] });
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
      setConfirmAct(null);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(s) {
    try {
      await api.patch(`/teacher/students/${s._id}`, { isActive: !s.isActive });
      load();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    }
  }

  async function doSlips() {
    setBusy(true);
    try {
      const { data } = await api.post("/teacher/students/credentials", splitKey(g));
      setConfirmAct(null);
      setSlips(data);
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
      setConfirmAct(null);
    } finally {
      setBusy(false);
    }
  }

  function requestSlips() {
    if (!g) return setMsg({ ok: false, t: "Choose a course & batch first before generating login slips." });
    const { course, batch } = splitKey(g);
    setConfirmAct({
      title: "Generate batch login slips",
      message: `This gives EVERY active student in ${course} · ${batch} a brand-new password (old passwords will stop working). Continue?`,
      confirmLabel: "Generate slips",
      danger: true,
      onConfirm: doSlips
    });
  }

  return (
    <>
      <div className="between">
        <h1>Students</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn ghost" onClick={requestSlips}><Printer size={16} /> Login slips for batch</button>
          <button type="button" className="btn" onClick={() => setAdd(true)}><Plus size={16} /> Add student</button>
        </div>
      </div>

      <div className="between mt">
        <ManagementTabs meta={meta} value={mgmt} onChange={v => { setMgmt(v); setG(""); }} />
        {list && <span className="muted small">{list.length} student(s)</span>}
      </div>

      <div className="row mt">
        <GroupSelect meta={meta} management={mgmt} value={g} onChange={setG} all />
        <div className="field">
          <label>Search by name, roll no, college ID, email, or Gmail</label>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Type to search…" />
        </div>
      </div>

      <Msg m={msg} />
      {!list ? <p className="muted">Loading…</p> : (
        <div className="tablewrap">
          <table>
            <thead><tr><th>Roll No</th><th>Name</th><th>College ID</th><th>Course · Sector</th><th>Portal Email &amp; Gmail</th><th></th></tr></thead>
            <tbody>
              {!list.length ? (
                <tr><td colSpan={6} className="muted center">No matching students found.</td></tr>
              ) : list.map(s => (
                <tr key={s._id} style={s.isActive ? null : { opacity: .55 }}>
                  <td className="mono">{s.rollNo}</td>
                  <td>
                    <b>{s.name}</b>
                    {s.gender && <div className="small muted">{s.gender}</div>}
                  </td>
                  <td className="mono">{s.collegeId}</td>
                  <td>
                    <div>{s.course} · {s.batch}</div>
                    {s.management && <div className="small muted">{s.management}</div>}
                  </td>
                  <td className="small">
                    <div>{s.email}</div>
                    {s.gmail && <div className="muted">{s.gmail}</div>}
                  </td>
                  <td className="right" style={{ whiteSpace: "nowrap" }}>
                    <button type="button" className="btn ghost sm" onClick={() => setDetail(s._id)}>Attendance</button>{" "}
                    <button type="button" className="btn ghost sm" onClick={() => setEdit(s)}><Pencil size={13} /> Edit</button>{" "}
                    <button
                      type="button"
                      className="btn ghost sm"
                      title="Reset password"
                      onClick={() => setConfirmAct({
                        title: "Reset student password",
                        message: `Reset password for ${s.name} (${s.collegeId})? Their old password will stop working immediately.`,
                        confirmLabel: "Reset password",
                        danger: true,
                        onConfirm: () => doReset(s)
                      })}
                    >
                      <KeyRound size={13} /> Reset
                    </button>{" "}
                    <button type="button" className="btn danger sm" onClick={() => toggle(s)}>{s.isActive ? "Disable" : "Enable"}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && <Detail id={detail} onClose={() => setDetail(null)} />}
      {add && <AddStudent meta={meta} onClose={() => setAdd(false)} onDone={() => { load(); reload?.(); }} />}
      {edit && <EditStudent student={edit} meta={meta} onClose={() => setEdit(null)} onDone={() => { load(); reload?.(); setMsg({ ok: true, t: "Student updated." }); }} />}
      {secret && <Secret {...secret} onClose={() => setSecret(null)} />}
      {slips && <Slips list={slips} onClose={() => setSlips(null)} />}
      {confirmAct && (
        <ConfirmModal
          title={confirmAct.title}
          message={confirmAct.message}
          confirmLabel={confirmAct.confirmLabel}
          danger={confirmAct.danger}
          busy={busy}
          onCancel={() => setConfirmAct(null)}
          onConfirm={confirmAct.onConfirm}
        />
      )}
    </>
  );
}
