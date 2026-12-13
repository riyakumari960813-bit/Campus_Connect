import React, { useState } from "react";
import api, { errMsg } from "../api";

export default function Account() {
  const [f, setF] = useState({ currentPassword: "", newPassword: "", confirm: "" }), [msg, setMsg] = useState(null);
  async function submit(e) {
    e.preventDefault();
    if (f.newPassword !== f.confirm) return setMsg({ ok: false, t: "New passwords do not match." });
    try { const { data } = await api.post("/auth/change-password", { currentPassword: f.currentPassword, newPassword: f.newPassword }); setMsg({ ok: true, t: data.message }); setF({ currentPassword: "", newPassword: "", confirm: "" }); }
    catch (x) { setMsg({ ok: false, t: errMsg(x) }); }
  }
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <h1>Account</h1>
      <form className="card mt" style={{ maxWidth: 420 }} onSubmit={submit}>
        <h2>Change password</h2>
        {msg && <div className={"alert mt " + (msg.ok ? "ok" : "err")}>{msg.t}</div>}
        <div className="field mt"><label>Current password</label><input type="password" value={f.currentPassword} onChange={set("currentPassword")} required /></div>
        <div className="field"><label>New password (8+ characters)</label><input type="password" value={f.newPassword} onChange={set("newPassword")} minLength={8} required /></div>
        <div className="field"><label>Confirm new password</label><input type="password" value={f.confirm} onChange={set("confirm")} required /></div>
        <button className="btn">Save password</button>
        <p className="muted small mt">Forgot it? Ask your teacher to reset it.</p>
      </form>
    </>
  );
}
