import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import api from "./api";

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className={"modal" + (wide ? " wide" : "")} onClick={onClose}>
      <div className="card" onClick={e => e.stopPropagation()}>
        <div className="between"><h2>{title}</h2><button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close"><X size={15} /></button></div>
        <div className="mt">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel = "Confirm", danger, busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={busy ? () => {} : onCancel}>
      <p>{message}</p>
      <div className="mt2" style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className={"btn" + (danger ? " danger" : "")} disabled={busy} onClick={onConfirm}>
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export const Msg = ({ m }) => m ? <div className={"alert " + (m.ok ? "ok" : "err")}>{m.t}</div> : null;

/** Loads courses/batches and subjects once. */
export function useMeta() {
  const [meta, setMeta] = useState(null);
  const reload = () => api.get("/teacher/meta").then(r => {
    if (r.data && Array.isArray(r.data.groups) && Array.isArray(r.data.subjects)) setMeta(r.data);
  }).catch(() => {});
  useEffect(() => { reload(); }, []);
  return [meta, reload];
}

export const gkey = g => `${g.course}|${g.batch}`;

export function getManagements(meta) {
  const set = new Set(["IT Management", "Business Management"]);
  for (const g of meta?.groups || []) if (g.management) set.add(g.management);
  return [...set];
}

export function ManagementTabs({ meta, value, onChange }) {
  const options = getManagements(meta);
  return (
    <div className="sub" style={{ margin: 0 }}>
      <button type="button" className={"pill" + (!value ? " on" : "")} onClick={() => onChange("")}>All sectors</button>
      {options.map(m => (
        <button key={m} type="button" className={"pill" + (value === m ? " on" : "")} onClick={() => onChange(m)}>
          {m}
        </button>
      ))}
    </div>
  );
}

export function GroupSelect({ meta, value, onChange, all, management = "", label = "Course & batch" }) {
  const groups = (meta?.groups || []).filter(g => !management || g.management === management);
  return (
    <div className="field"><label>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {all && <option value="">{management ? `All ${management} courses` : "All courses & batches"}</option>}
        {!all && !value && <option value="">Choose…</option>}
        {groups.map(g => <option key={gkey(g)} value={gkey(g)}>{g.course} · {g.batch} ({g.students} students)</option>)}
      </select>
    </div>
  );
}

export const splitKey = k => { const [course, batch] = (k || "").split("|"); return { course, batch }; };
export const pctBadge = v => v == null ? <span className="muted">—</span> : <span className={"badge " + (v >= 75 ? "good" : "bad")}>{v}%</span>;
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export function downloadCSV(name, rows) {
  const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv" })); a.download = name; a.click();
}
