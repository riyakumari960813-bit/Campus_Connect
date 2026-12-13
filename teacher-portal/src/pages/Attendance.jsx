import React, { useEffect, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import api, { errMsg } from "../api";
import { ConfirmModal, GroupSelect, ManagementTabs, Modal, Msg, gkey, splitKey } from "../ui";

function Roster({ id, onClose, onChange }) {
  const [d, setD] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [msg, setMsg] = useState(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [confirmAct, setConfirmAct] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api.get(`/teacher/attendance/sessions/${id}`)
      .then(r => { setD(r.data); setLoadErr(""); })
      .catch(x => setLoadErr(errMsg(x)));

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [id]);

  const run = async fn => {
    setBusy(true);
    try {
      const { data } = await fn();
      setMsg({ ok: true, t: data.message || "Saved." });
      await load();
      onChange();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setBusy(false);
      setConfirmAct(null);
    }
  };

  const set = (sid, status) => run(() => api.put(`/teacher/attendance/sessions/${id}/records/${sid}`, { status }));

  if (loadErr && !d) {
    return (
      <Modal title="Attendance" onClose={onClose}>
        <div className="alert err">{loadErr}</div>
      </Modal>
    );
  }
  if (!d) return <Modal title="Attendance" onClose={onClose}><p className="muted">Loading…</p></Modal>;

  const { session: s, roster } = d;
  const open = s.status === "open";
  const count = k => roster.filter(r => r.status === k).length;
  const term = q.trim().toLowerCase();
  const shown = roster.filter(r => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (!term) return true;
    return [r.collegeId, r.rollNo, r.name, r._id].some(v => String(v || "").toLowerCase().includes(term));
  });

  return (
    <Modal wide title={`${s.subject} · ${s.course} ${s.batch} · ${s.date}`} onClose={onClose}>
      <Msg m={msg} />
      <div className="between">
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <span className={"badge " + (open ? "good" : "")}>{open ? "OPEN" : "Closed"}</span>
          {open && <span>Code to show in class: <b className="big" style={{ fontSize: 28, letterSpacing: 4 }}>{s.attendanceCode}</b></span>}
        </div>
        {open && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn ghost sm"
              disabled={busy || count("pending") === 0}
              onClick={() => setConfirmAct({
                title: "Mark remaining students present",
                message: `Mark all ${count("pending")} waiting student(s) as present for ${s.subject}?`,
                confirmLabel: "Mark rest present",
                danger: false,
                action: () => api.post(`/teacher/attendance/sessions/${id}/mark-all`, { status: "present" })
              })}
            >
              Mark rest present
            </button>
            <button
              type="button"
              className="btn sm"
              disabled={busy}
              onClick={() => setConfirmAct({
                title: "Close attendance session",
                message: "Close attendance now? Any student who has not marked yet will be recorded ABSENT and receive penalty credits.",
                confirmLabel: "Close attendance",
                danger: true,
                action: () => api.post(`/teacher/attendance/sessions/${id}/close`)
              })}
            >
              Close attendance
            </button>
          </div>
        )}
      </div>

      <p className="muted small mt">
        Present {count("present")} · Absent {count("absent")}
        {open ? ` · Waiting ${count("pending")}` : " · Changing a student after closing also updates their penalty credits."}
      </p>

      <div className="between mt" style={{ alignItems: "flex-end" }}>
        <div className="sub" style={{ margin: 0 }}>
          {[["all", `All (${roster.length})`], ["present", `Present (${count("present")})`], ["absent", `Absent (${count("absent")})`], ...(open ? [["pending", `Waiting (${count("pending")})`]] : [])].map(([k, label]) => (
            <button key={k} type="button" className={"pill" + (statusFilter === k ? " on" : "")} onClick={() => setStatusFilter(k)}>{label}</button>
          ))}
        </div>
        <div className="field" style={{ marginBottom: 0, minWidth: 260, flex: "1 1 260px", maxWidth: 380 }}>
          <label>Find student by ID, roll no, or name</label>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Type college ID, roll no, or name…" />
        </div>
      </div>

      <div className="tablewrap mt">
        <table>
          <thead><tr><th>Roll No</th><th>College ID</th><th>Name</th><th>Status</th><th className="right">Change</th></tr></thead>
          <tbody>
            {!shown.length ? (
              <tr><td colSpan={5} className="muted center">No matching student found.</td></tr>
            ) : shown.map(r => (
              <tr key={r._id}>
                <td>{r.rollNo}</td>
                <td>{r.collegeId}</td>
                <td><b>{r.name}</b></td>
                <td>
                  <span className={"badge " + (r.status === "present" ? "good" : r.status === "absent" ? "bad" : "warn")}>{r.status}</span>
                  {r.source === "teacher" && <span className="muted small"> by teacher</span>}
                </td>
                <td className="right" style={{ whiteSpace: "nowrap" }}>
                  <button type="button" className="btn ghost sm" disabled={busy || r.status === "present"} onClick={() => set(r._id, "present")}>Present</button>{" "}
                  <button type="button" className="btn danger sm" disabled={busy || r.status === "absent"} onClick={() => set(r._id, "absent")}>Absent</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {confirmAct && (
        <ConfirmModal
          title={confirmAct.title}
          message={confirmAct.message}
          confirmLabel={confirmAct.confirmLabel}
          danger={confirmAct.danger}
          busy={busy}
          onCancel={() => setConfirmAct(null)}
          onConfirm={() => run(confirmAct.action)}
        />
      )}
    </Modal>
  );
}

export default function Attendance({ meta }) {
  const [mgmt, setMgmt] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [subSearch, setSubSearch] = useState("");
  const [sel, setSel] = useState(new Set());
  const [mins, setMins] = useState(10);
  const [msg, setMsg] = useState(null);
  const [list, setList] = useState(null);
  const [listErr, setListErr] = useState("");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [view, setView] = useState(null);
  const [opening, setOpening] = useState(false);

  const load = () =>
    api.get("/teacher/attendance/sessions")
      .then(r => { setList(r.data); setListErr(""); })
      .catch(x => setListErr(errMsg(x)));

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  const { course: fCourse, batch: fBatch } = splitKey(groupFilter);
  const visibleGroups = meta.groups.filter(g => {
    if (mgmt && g.management !== mgmt) return false;
    if (fCourse && (g.course !== fCourse || g.batch !== fBatch)) return false;
    return true;
  });

  const qSub = subSearch.trim().toLowerCase();
  const visibleSubjects = visibleGroups.flatMap(g =>
    meta.subjects.filter(s => s.course === g.course && s.batch === g.batch && (!qSub || s.name.toLowerCase().includes(qSub) || s.code.toLowerCase().includes(qSub)))
  );

  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const selectShown = () => setSel(s => { const n = new Set(s); visibleSubjects.forEach(x => n.add(x._id)); return n; });
  const clearSelected = () => setSel(new Set());

  async function open() {
    setOpening(true);
    try {
      const { data } = await api.post("/teacher/attendance/sessions", { subjectIds: [...sel], durationMinutes: mins });
      setMsg({ ok: data.created > 0, t: `${data.created} attendance session(s) opened.${data.skipped.length ? " Skipped: " + data.skipped.join("; ") : ""}` });
      setSel(new Set());
      load();
    } catch (x) {
      setMsg({ ok: false, t: errMsg(x) });
    } finally {
      setOpening(false);
    }
  }

  const shownSessions = (list || []).filter(s => sessionFilter === "all" || s.status === sessionFilter);

  return (
    <>
      <h1>Attendance</h1>
      <p className="muted">Filter by management sector or course, pick one or more subjects, and open attendance with a 4-digit class code.</p>

      <div className="card mt">
        <Msg m={msg} />
        <div className="between" style={{ marginBottom: 14 }}>
          <ManagementTabs meta={meta} value={mgmt} onChange={v => { setMgmt(v); setGroupFilter(""); }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn ghost sm" disabled={!visibleSubjects.length} onClick={selectShown}>
              Select all shown ({visibleSubjects.length})
            </button>
            <button type="button" className="btn ghost sm" disabled={!sel.size} onClick={clearSelected}>
              Clear ({sel.size})
            </button>
          </div>
        </div>

        <div className="row">
          <GroupSelect meta={meta} management={mgmt} value={groupFilter} onChange={setGroupFilter} all label="Filter by course & batch" />
          <div className="field">
            <label>Filter subjects</label>
            <input value={subSearch} onChange={e => setSubSearch(e.target.value)} placeholder="Type subject name or code…" />
          </div>
        </div>

        {!visibleSubjects.length ? (
          <p className="muted small">No subjects match this filter.</p>
        ) : (
          visibleGroups.map(g => {
            const subs = meta.subjects.filter(s => s.course === g.course && s.batch === g.batch && (!qSub || s.name.toLowerCase().includes(qSub) || s.code.toLowerCase().includes(qSub)));
            if (!subs.length) return null;
            return (
              <div key={gkey(g)} style={{ paddingTop: 12, marginTop: 12, borderTop: "1px solid var(--line)" }}>
                <div className="between" style={{ marginBottom: 8 }}>
                  <span className="small" style={{ fontWeight: 700 }}>{g.course} · {g.batch} {g.management ? <span className="muted" style={{ fontWeight: 500 }}>({g.management})</span> : null}</span>
                  <span className="muted small">{g.students} students</span>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {subs.map(s => {
                    const active = sel.has(s._id);
                    return (
                      <button
                        key={s._id}
                        type="button"
                        aria-pressed={active}
                        className={"pill" + (active ? " on" : "")}
                        style={{ gap: 6 }}
                        onClick={() => toggle(s._id)}
                      >
                        {active && <Check size={14} />}
                        <span>{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}

        <div className="row mt" style={{ alignItems: "flex-end", paddingTop: 14, borderTop: "1px solid var(--line)" }}>
          <div className="field" style={{ maxWidth: 220, marginBottom: 0 }}>
            <label>Stays open for (minutes)</label>
            <input type="number" min={1} max={180} value={mins} onChange={e => setMins(e.target.value)} />
          </div>
          <div className="field auto" style={{ marginBottom: 0 }}>
            <button type="button" className="btn" disabled={!sel.size || opening} onClick={open}>
              {opening ? "Opening…" : `Open attendance (${sel.size})`}
            </button>
          </div>
        </div>
      </div>

      <div className="between mt2">
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h2>Recent classes</h2>
          <div className="sub" style={{ margin: 0 }}>
            {[["all", "All"], ["open", "Open only"], ["closed", "Closed"]].map(([k, label]) => (
              <button key={k} type="button" className={"pill" + (sessionFilter === k ? " on" : "")} onClick={() => setSessionFilter(k)}>{label}</button>
            ))}
          </div>
        </div>
        <button type="button" className="btn ghost sm" onClick={load}><RefreshCw size={14} /> Refresh</button>
      </div>

      {listErr && <div className="alert err mt">{listErr}</div>}
      {!list ? <p className="muted mt">Loading…</p> : !shownSessions.length ? <div className="card muted mt">No matching attendance sessions.</div> : (
        <div className="tablewrap mt">
          <table>
            <thead><tr><th>Date</th><th>Subject</th><th>Course · Batch</th><th>Present</th><th>Status</th><th>Code</th><th></th></tr></thead>
            <tbody>
              {shownSessions.map(s => (
                <tr key={s._id}>
                  <td>{s.date}</td>
                  <td><b>{s.subject}</b></td>
                  <td>{s.course} · {s.batch}</td>
                  <td>{s.present}/{s.enrolled}</td>
                  <td><span className={"badge " + (s.status === "open" ? "good" : "")}>{s.status}</span></td>
                  <td><b className="mono">{s.attendanceCode || "—"}</b></td>
                  <td className="right"><button type="button" className="btn ghost sm" onClick={() => setView(s._id)}>{s.status === "open" ? "Manage" : "View / edit"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view && <Roster id={view} onClose={() => { setView(null); load(); }} onChange={load} />}
    </>
  );
}
