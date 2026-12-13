import React, { useEffect, useState } from "react";
import { School, LayoutDashboard, CalendarCheck, Users, Award, FileText, BookOpen, UserCog, LogOut, PanelLeft, ArrowLeftRight, X } from "lucide-react";
import api, { TOKEN_KEY, errMsg } from "./api";
import { useMeta } from "./ui";
import Dashboard from "./pages/Dashboard";
import Attendance from "./pages/Attendance";
import Students from "./pages/Students";
import Credits from "./pages/Credits";
import Exams from "./pages/Exams";
import Subjects from "./pages/Subjects";
import Account from "./pages/Account";

const DEMO_TEACHERS = [
  { label: "T001 · Dr. Meera Iyer (IT Management · C)", identifier: "T001", password: "PHVH-S5P5" },
  { label: "T003 · Dr. Anjali Kulkarni (IT Management · DBMS)", identifier: "T003", password: "5Mch-dhYm" },
  { label: "T012 · Prof. Rakesh Verma (Business Management · POM)", identifier: "T012", password: "MhMY-d4Tg" },
  { label: "T017 · Dr. Pooja Bansal (Business Management · Finance)", identifier: "T017", password: "NRZt-KYVs" }
];

function BrandLogo({ size = 18 }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <School size={size} />;
  return <img src="/logo.jpg" alt="CampusConnect logo" className="brand-img" referrerPolicy="no-referrer" onError={() => setOk(false)} />;
}

function Login({ onDone }) {
  const [identifier, setId] = useState(""), [password, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr("");
    try { const { data } = await api.post("/auth/teacher/login", { identifier, password }); localStorage.setItem(TOKEN_KEY, data.token); onDone(); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  }
  const pickDemo = idx => {
    const d = DEMO_TEACHERS[idx];
    if (!d) return;
    setId(d.identifier);
    setPw(d.password);
    setErr("");
  };
  return (
    <div className="login"><form className="loginbox" onSubmit={submit}>
      <div className="logo"><BrandLogo size={22} /></div>
      <h1>Teacher Portal</h1>
      <p className="muted" style={{ margin: "6px 0 18px" }}>Log in with your teacher ID (or email) and password.</p>
      {err && <div className="alert err">{err}</div>}
      <div className="field">
        <label>Quick demo login (optional)</label>
        <select defaultValue="" onChange={e => pickDemo(e.target.value)}>
          <option value="">Choose a sample teacher…</option>
          {DEMO_TEACHERS.map((d, i) => <option key={d.identifier} value={i}>{d.label}</option>)}
        </select>
      </div>
      <div className="field"><label>Teacher ID or email</label><input value={identifier} onChange={e => setId(e.target.value)} autoFocus required /></div>
      <div className="field"><label>Password</label><input type="password" value={password} onChange={e => setPw(e.target.value)} required /></div>
      <button className="btn" style={{ width: "100%" }} disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      <div className="between mt" style={{ paddingTop: 14, borderTop: "1px solid var(--line)" }}>
        <span className="muted small">Faculty &amp; administration access</span>
        <a className="small" href="/student/">Student Portal &rarr;</a>
      </div>
    </form></div>
  );
}

const tabs = [["dash", "Dashboard", LayoutDashboard], ["att", "Attendance", CalendarCheck], ["stu", "Students", Users], ["cred", "Credits", Award], ["exam", "Exams", FileText], ["sub", "Subjects", BookOpen], ["acc", "Account", UserCog]];

function Portal({ me, onUpdate, logout }) {
  const [tab, setTab] = useState("dash");
  const [meta, reloadMeta] = useMeta();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("teacherSidebarCollapsed") === "1");
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentLabel = tabs.find(([k]) => k === tab)?.[1] || "Dashboard";

  const toggleSidebar = () => {
    if (window.innerWidth < 960) {
      setMobileOpen(o => !o);
    } else {
      setCollapsed(c => {
        const next = !c;
        localStorage.setItem("teacherSidebarCollapsed", next ? "1" : "0");
        return next;
      });
    }
  };

  const selectTab = k => {
    setTab(k);
    setMobileOpen(false);
  };

  return (
    <div className={"shell" + (collapsed ? " collapsed" : "") + (mobileOpen ? " mobile-open" : "")}>
      <div className="side-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      <aside className="sidebar">
        <div className="between" style={{ gap: 8 }}>
          <div className="brand" style={{ flex: 1, minWidth: 0 }}>
            <span className="brand-mark"><BrandLogo size={17} /></span>
            <span className="brand-text">CampusConnect</span>
          </div>
          <button type="button" className="btn ghost sm mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>
        <nav className="sidenav">
          {tabs.map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              title={label}
              className={"navbtn" + (tab === k ? " on" : "")}
              onClick={() => selectTab(k)}
            >
              <Icon size={18} style={{ flexShrink: 0 }} />
              <span className="nav-label">{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidefoot">
          <div className="userchip">
            <b>{me.name}</b>
            <span>{me.teacherId}</span>
          </div>
          <a className="navbtn portal-switch" href="/student/" title="Switch to Student Portal">
            <ArrowLeftRight size={17} style={{ flexShrink: 0 }} />
            <span className="nav-label">Student Portal</span>
          </a>
        </div>
      </aside>
      <div className="workspace">
        <header className="top">
          <div className="in">
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <button
                type="button"
                className="btn ghost sm sidebar-toggle"
                onClick={toggleSidebar}
                aria-label="Toggle sidebar"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                <PanelLeft size={17} />
              </button>
              <span className="top-title">Teacher Portal / {currentLabel}</span>
              <div className="top-brand-mobile">
                <span className="brand-mark" style={{ width: 28, height: 28 }}><BrandLogo size={15} /></span>
                <span>{currentLabel}</span>
              </div>
            </div>
            <button type="button" className="btn ghost sm" onClick={logout}><LogOut size={15} /> Log out</button>
          </div>
        </header>
        <main className="page">
          {!meta ? <p className="muted">Loading…</p> : <>
            {tab === "dash" && <Dashboard me={me} go={selectTab} />}
            {tab === "att" && <Attendance meta={meta} />}
            {tab === "stu" && <Students meta={meta} reload={reloadMeta} />}
            {tab === "cred" && <Credits meta={meta} />}
            {tab === "exam" && <Exams meta={meta} />}
            {tab === "sub" && <Subjects meta={meta} reload={reloadMeta} />}
            {tab === "acc" && <Account me={me} onUpdate={onUpdate} />}
          </>}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [me, setMe] = useState(null), [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));
  const load = () => {
    setLoading(true);
    api.get("/teacher/me")
      .then(r => {
        if (!r.data || typeof r.data !== "object" || !r.data._id) throw new Error("Invalid session");
        setMe(r.data);
      })
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  };
  useEffect(() => { if (localStorage.getItem(TOKEN_KEY)) load(); }, []);
  if (loading) return <div className="login"><p className="muted">Loading…</p></div>;
  if (!me) return <Login onDone={load} />;
  return <Portal me={me} onUpdate={setMe} logout={() => { localStorage.removeItem(TOKEN_KEY); setMe(null); }} />;
}
