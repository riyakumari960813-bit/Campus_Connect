import React, { useState } from "react";
import { Pencil } from "lucide-react";
import api, { errMsg } from "../api";
import { Msg } from "../ui";

export default function Account({ me, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({ name: me.name || "", department: me.department || "", email: me.email || "" });
  const [pmsg, setPmsg] = useState(null);
  const [f, setF] = useState({ currentPassword: "", newPassword: "", confirm: "" }), [msg, setMsg] = useState(null);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const setP = k => e => setProfile({ ...profile, [k]: e.target.value });

  async function saveProfile(e) {
    e.preventDefault(); setPmsg(null);
    try {
      const { data } = await api.patch("/teacher/me", profile);
      onUpdate?.(data);
      setEditing(false);
      setPmsg({ ok: true, t: "Profile updated." });
    } catch (x) { setPmsg({ ok: false, t: errMsg(x) }); }
  }

  async function submit(e) {
    e.preventDefault();
    if (f.newPassword !== f.confirm) return setMsg({ ok: false, t: "New passwords do not match." });
    try { const { data } = await api.post("/auth/change-password", { currentPassword: f.currentPassword, newPassword: f.newPassword }); setMsg({ ok: true, t: data.message }); setF({ currentPassword: "", newPassword: "", confirm: "" }); }
    catch (x) { setMsg({ ok: false, t: errMsg(x) }); }
  }
  return (
    <>
      <h1>Account</h1>
      <div className="card mt">
        <Msg m={pmsg} />
        {!editing ? (
          <>
            <div className="between">
              <div className="grid" style={{ flex: 1, gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))" }}>
                {[["Teacher ID", me.teacherId], ["Name", me.name], ["Management", me.department], ["Email", me.email]].map(([k, v]) => <div key={k}><div className="muted small">{k}</div><b>{v}</b></div>)}
              </div>
              <button className="btn ghost sm" onClick={() => { setProfile({ name: me.name, department: me.department, email: me.email }); setEditing(true); setPmsg(null); }}><Pencil size={13} /> Edit profile</button>
            </div>
          </>
        ) : (
          <form onSubmit={saveProfile}>
            <div className="row">
              <div className="field"><label>Name</label><input value={profile.name} onChange={setP("name")} required /></div>
              <div className="field"><label>Management</label><input value={profile.department} onChange={setP("department")} required /></div>
              <div className="field"><label>Email</label><input type="email" value={profile.email} onChange={setP("email")} required /></div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn sm">Save profile</button>
              <button type="button" className="btn ghost sm" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </form>
        )}
      </div>
      <form className="card mt" style={{ maxWidth: 420 }} onSubmit={submit}>
        <h2>Change password</h2><div className="mt"><Msg m={msg} /></div>
        <div className="field"><label>Current password</label><input type="password" value={f.currentPassword} onChange={set("currentPassword")} required /></div>
        <div className="field"><label>New password (8+ characters)</label><input type="password" value={f.newPassword} onChange={set("newPassword")} minLength={8} required /></div>
        <div className="field"><label>Confirm new password</label><input type="password" value={f.confirm} onChange={set("confirm")} required /></div>
        <button className="btn">Save password</button>
      </form>
    </>
  );
}
