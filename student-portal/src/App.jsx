import React, { useEffect, useState } from "react";
import { GraduationCap, Home as HomeIcon, CalendarCheck, Award, FileText, UserCog, LogOut, PanelLeft, ArrowLeftRight, X } from "lucide-react";
import api, { TOKEN_KEY, errMsg } from "./api";
import Home from "./pages/Home";
import Attendance from "./pages/Attendance";
import Credits from "./pages/Credits";
import Exams from "./pages/Exams";
import Account from "./pages/Account";

const DEMO_STUDENTS = [
  { label: "IT Student · Ananya Sharma (BCA · 452-30361)", email: "ananya.sharma.24bca001@campus.edu", password: "e25B-mUbL" },
  { label: "IT Student · Myra Jha (B.Tech · 452-30371)", email: "myra.jha.24btech001@campus.edu", password: "7JAr-J9bS" },
  { label: "Business Student · Kriti Yadav (B.Com · 315-20411)", email: "kriti.yadav.24bcom001@campus.edu", password: "jA6R-SC8k" },
  { label: "Business Student · Abhishek Kapoor (BBA · 315-20418)", email: "abhishek.kapoor.24bba001@campus.edu", password: "JL4a-4qkz" }
];

function BrandLogo({ size = 18 }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <GraduationCap size={size} />;
  return <img src="/logo.jpg" alt="CampusConnect logo" className="brand-img" referrerPolicy="no-referrer" onError={() => setOk(false)} />;
}

function Login({ onDone }) {
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr("");
    try { const { data } = await api.post("/auth/student/login", { email, password }); localStorage.setItem(TOKEN_KEY, data.token); onDone(); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  }
  const pickDemo = idx => {
    const d = DEMO_STUDENTS[idx];
    if (!d) return;
    setEmail(d.email);
    setPassword(d.password);
    setErr("");
  };
  return (
    <div className="login"><form className="loginbox" onSubmit={submit}>
      <div className="logo"><BrandLogo size={22} /></div>
      <h1>Student Portal</h1>
      <p className="muted" style={{ margin: "6px 0 18px" }}>Log in with the email and password assigned by your college.</p>
      {err && <div className="alert err">{err}</div>}
      <div className="field">
        <label>Quick demo login (optional)</label>
        <select defaultValue="" onChange={e => pickDemo(e.target.value)}>
          <option value="">Choose a sample student…</option>
          {DEMO_STUDENTS.map((d, i) => <option key={d.email} value={i}>{d.label}</option>)}
        </select>
      </div>
      <div className="field"><label>Email</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} autoFocus required /></div>
      <div className="field"><label>Password</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></div>
      <button className="btn" style={{ width: "100%" }} disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      <div className="between mt" style={{ paddingTop: 14, borderTop: "1px solid var(--line)" }}>
        <span className="muted small">Need a password reset? Ask your teacher.</span>
        <a className="small" href="/teacher/">Teacher Portal &rarr;</a>
      </div>
    </form></div>
  );
}

const tabs = [["home", "Home", HomeIcon], ["attendance", "Attendance", CalendarCheck], ["credits", "Credits", Award], ["exams", "Exams", FileText], ["account", "Account", UserCog]];

export default function App() {
  const [me, setMe] = useState(null), [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY)), [tab, setTab] = useState("home");
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("studentSidebarCollapsed") === "1");
  const [mobileOpen, setMobileOpen] = useState(false);

  const load = () => {
    setLoading(true);
    api.get("/student/me")
      .then(r => {
        if (!r.data || typeof r.data !== "object" || !r.data._id) throw new Error("Invalid profile");
        setMe({ ...r.data, subjects: Array.isArray(r.data.subjects) ? r.data.subjects : [] });
      })
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  };
  useEffect(() => { if (localStorage.getItem(TOKEN_KEY)) load(); }, []);
  const logout = () => { localStorage.removeItem(TOKEN_KEY); setMe(null); };

  const toggleSidebar = () => {
    if (window.innerWidth < 960) {
      setMobileOpen(o => !o);
    } else {
      setCollapsed(c => {
        const next = !c;
        localStorage.setItem("studentSidebarCollapsed", next ? "1" : "0");
        return next;
      });
    }
  };

  const selectTab = k => {
    setTab(k);
    setMobileOpen(false);
  };

  if (loading) return <div className="login"><p className="muted">Loading…</p></div>;
  if (!me) return <Login onDone={load} />;
  const currentLabel = tabs.find(([k]) => k === tab)?.[1] || "Home";

  return (
    <div className={"shell" + (collapsed ? " collapsed" : "") + (mobileOpen ? " mobile-open" : "")}>
      <div className="side-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      <aside className="sidebar">
        <div className="between" style={{ gap: 8 }}>
          <div className="brand" style={{ flex: 1, minWidth: 0 }}>
            <span className="brand-mark"><BrandLogo size={17} /></span>
            <span className="brand-text">{me.collegeName}</span>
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
            <span>{me.rollNo} · {me.course}</span>
          </div>
          <a className="navbtn portal-switch" href="/teacher/" title="Switch to Teacher Portal">
            <ArrowLeftRight size={17} style={{ flexShrink: 0 }} />
            <span className="nav-label">Teacher Portal</span>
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
              <span className="top-title">Student Portal / {currentLabel}</span>
              <div className="top-brand-mobile">
                <span className="brand-mark" style={{ width: 28, height: 28 }}><BrandLogo size={15} /></span>
                <span>{currentLabel}</span>
              </div>
            </div>
            <button type="button" className="btn ghost sm" onClick={logout}><LogOut size={15} /> Log out</button>
          </div>
        </header>
        <main className="page">
          {tab === "home" && <Home me={me} goAttendance={() => selectTab("attendance")} />}
          {tab === "attendance" && <Attendance />}
          {tab === "credits" && <Credits />}
          {tab === "exams" && <Exams me={me} />}
          {tab === "account" && <Account />}
        </main>
      </div>
    </div>
  );
}
