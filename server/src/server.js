import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
dotenv.config();

import authRoutes from "./routes/auth.js";
import studentRoutes from "./routes/student.js";
import teacherRoutes from "./routes/teacher.js";
import { sweepExpired } from "./services/attendance.js";
import { enableInMemoryMode, seedInMemoryIfEmpty } from "./db/inMemoryStore.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const studentDist = path.join(rootDir, "student-portal/dist");
const teacherDist = path.join(rootDir, "teacher-portal/dist");

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, xFrameOptions: false }));
app.use(cors({ origin: process.env.CLIENT_ORIGINS ? process.env.CLIENT_ORIGINS.split(",").map(s => s.trim()) : true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api", (_req, res) => res.status(404).json({ message: "Not found." }));

const logoPath = [path.join(rootDir, "public/favicon.ico"), path.join(rootDir, "favicon.ico")].find(p => fs.existsSync(p));
if (logoPath) {
  app.get(["/favicon.ico", "/logo.jpg"], (_req, res) => {
    res.type("image/jpeg").sendFile(logoPath);
  });
}

if (fs.existsSync(studentDist)) {
  app.use("/student", express.static(studentDist));
  app.get(["/student", "/student/*"], (_req, res) => res.sendFile(path.join(studentDist, "index.html")));
}
if (fs.existsSync(teacherDist)) {
  app.use("/teacher", express.static(teacherDist));
  app.get(["/teacher", "/teacher/*"], (_req, res) => res.sendFile(path.join(teacherDist, "index.html")));
}

app.get("/", (_req, res) => {
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CampusConnect — Login</title>
  <link rel="icon" href="/favicon.ico" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root{
      --cobalt:#5281EB;--cobalt-d:#3B68D4;--sky:#83CDEB;--azure:#5BB8EB;--periwinkle:#C1C8E4;--amethyst:#8860CF;--amethyst-d:#6F49B5;
      --bg:#F7F9FC;--card:#FFFFFF;--surface-2:#F1F4FA;--ink:#141B2D;--muted:#52607A;--line:#DCE2F0;
      --bad:#DC2626;--bad-soft:#FEF2F2;
    }
    *{box-sizing:border-box}
    html,body{margin:0;padding:0}
    body{
      min-height:100vh;display:grid;place-items:center;padding:24px;
      background:
        radial-gradient(880px 420px at 8% 0%, rgba(131,205,235,0.24), transparent 60%),
        radial-gradient(760px 420px at 95% 15%, rgba(136,96,207,0.18), transparent 60%),
        var(--bg);
      color:var(--ink);
      font:14px/1.55 "Plus Jakarta Sans",system-ui,-apple-system,sans-serif;
      -webkit-font-smoothing:antialiased;
    }
    .loginbox{
      background:var(--card);width:min(100%,450px);padding:32px;
      border-radius:16px;border:1px solid var(--line);
      box-shadow:0 20px 48px -20px rgba(20,27,45,0.12);
    }
    .head{display:flex;align-items:center;gap:12px;margin-bottom:20px}
    .logo{
      width:48px;height:48px;border-radius:12px;flex-shrink:0;overflow:hidden;
      background:linear-gradient(135deg,var(--cobalt),var(--amethyst));
      color:#fff;display:grid;place-items:center;font-weight:700;font-size:18px;
      transition:background .15s ease;
    }
    .logo img{width:100%;height:100%;object-fit:cover;display:block}
    .head h1{margin:0;font-size:22px;font-weight:700;letter-spacing:-0.02em;line-height:1.2}
    .head p{margin:3px 0 0;font-size:13px;color:var(--muted)}
    .tabs{
      display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;margin-bottom:20px;
      background:var(--surface-2);border:1px solid var(--line);border-radius:10px;
    }
    .tab{
      border:0;background:transparent;border-radius:7px;padding:9px 12px;min-height:40px;
      font:inherit;font-weight:600;font-size:14px;color:var(--muted);cursor:pointer;
      white-space:nowrap;transition:background-color .15s ease,color .15s ease,box-shadow .15s ease;
    }
    .tab:hover{color:var(--ink)}
    .tab.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(20,27,45,0.08)}
    .tab.on.student{color:var(--cobalt-d)}
    .tab.on.teacher{color:var(--amethyst-d)}
    .field{margin-bottom:14px}
    label{display:block;font-size:13px;font-weight:600;color:var(--muted);margin-bottom:5px}
    input,select{
      width:100%;padding:9px 12px;min-height:42px;font:inherit;color:var(--ink);
      border:1px solid var(--line);border-radius:8px;background:#fff;
      transition:border-color .15s ease,box-shadow .15s ease;
    }
    select{
      appearance:none;padding-right:34px;cursor:pointer;
      background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2352607A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E");
      background-repeat:no-repeat;background-position:right 10px center;
    }
    input:focus,select:focus{outline:none;border-color:var(--cobalt);box-shadow:0 0 0 3px rgba(82,129,235,0.16)}
    body.teacher input:focus,body.teacher select:focus{border-color:var(--amethyst);box-shadow:0 0 0 3px rgba(136,96,207,0.16)}
    .pw-wrap{position:relative}
    .pw-wrap input{padding-right:64px}
    .pw-toggle{
      position:absolute;right:6px;top:50%;transform:translateY(-50%);
      border:0;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:600;
      padding:6px 8px;border-radius:6px;cursor:pointer;
    }
    .pw-toggle:hover{color:var(--ink);background:var(--surface-2)}
    .btn{
      width:100%;border:1px solid var(--cobalt);background:var(--cobalt);color:#fff;
      padding:10px 16px;min-height:44px;border-radius:8px;font:inherit;font-weight:600;font-size:14px;
      cursor:pointer;margin-top:6px;transition:background-color .15s ease,border-color .15s ease;
    }
    .btn:hover{background:var(--cobalt-d);border-color:var(--cobalt-d)}
    .btn:disabled{opacity:.55;cursor:not-allowed}
    body.teacher .btn{background:var(--amethyst);border-color:var(--amethyst)}
    body.teacher .btn:hover{background:var(--amethyst-d);border-color:var(--amethyst-d)}
    .alert{
      display:none;padding:10px 12px;border-radius:8px;font-size:13px;margin-bottom:14px;
      background:var(--bad-soft);color:var(--bad);border:1px solid #F7D4D4;
    }
    .alert.show{display:block}
    button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--cobalt);outline-offset:2px}
    @media(prefers-reduced-motion:reduce){*{transition:none!important}}
  </style>
</head>
<body class="student">
  <form class="loginbox" id="loginForm">
    <div class="head">
      <div class="logo" id="logoMark"><img src="/logo.jpg" alt="CampusConnect logo" referrerpolicy="no-referrer" onerror="this.style.display='none';this.parentNode.textContent='C';" /></div>
      <div>
        <h1>CampusConnect</h1>
        <p id="subTitle">Student &amp; Teacher Portal Login</p>
      </div>
    </div>

    <div class="tabs" role="tablist" aria-label="Choose portal">
      <button type="button" role="tab" aria-selected="true" class="tab student on" id="tabStudent">Student Login</button>
      <button type="button" role="tab" aria-selected="false" class="tab teacher" id="tabTeacher">Teacher Login</button>
    </div>

    <div class="alert" id="errBox" role="alert"></div>

    <div class="field">
      <label for="demoSelect">Quick demo login (optional)</label>
      <select id="demoSelect"></select>
    </div>

    <div class="field">
      <label for="idInput" id="idLabel">Student email</label>
      <input id="idInput" type="email" autocomplete="username" placeholder="e.g. ananya.sharma.24bca001@campus.edu" required autofocus />
    </div>

    <div class="field">
      <label for="pwInput">Password</label>
      <div class="pw-wrap">
        <input id="pwInput" type="password" autocomplete="current-password" placeholder="Enter your password" required />
        <button type="button" class="pw-toggle" id="pwToggle">Show</button>
      </div>
    </div>

    <button type="submit" class="btn" id="submitBtn">Log in as Student</button>
  </form>

  <script>
    const DEMOS = {
      student: [
        { label: "IT Student · Ananya Sharma (BCA · 452-30361)", id: "ananya.sharma.24bca001@campus.edu", pw: "e25B-mUbL" },
        { label: "IT Student · Myra Jha (B.Tech · 452-30371)", id: "myra.jha.24btech001@campus.edu", pw: "7JAr-J9bS" },
        { label: "Business Student · Kriti Yadav (B.Com · 315-20411)", id: "kriti.yadav.24bcom001@campus.edu", pw: "jA6R-SC8k" },
        { label: "Business Student · Abhishek Kapoor (BBA · 315-20418)", id: "abhishek.kapoor.24bba001@campus.edu", pw: "JL4a-4qkz" }
      ],
      teacher: [
        { label: "T001 · Dr. Meera Iyer (IT Management · C)", id: "T001", pw: "PHVH-S5P5" },
        { label: "T003 · Dr. Anjali Kulkarni (IT Management · DBMS)", id: "T003", pw: "5Mch-dhYm" },
        { label: "T012 · Prof. Rakesh Verma (Business Management · POM)", id: "T012", pw: "MhMY-d4Tg" },
        { label: "T017 · Dr. Pooja Bansal (Business Management · Finance)", id: "T017", pw: "NRZt-KYVs" }
      ]
    };

    let role = "student";
    const tabStudent = document.getElementById("tabStudent");
    const tabTeacher = document.getElementById("tabTeacher");
    const demoSelect = document.getElementById("demoSelect");
    const idLabel = document.getElementById("idLabel");
    const idInput = document.getElementById("idInput");
    const pwInput = document.getElementById("pwInput");
    const pwToggle = document.getElementById("pwToggle");
    const errBox = document.getElementById("errBox");
    const submitBtn = document.getElementById("submitBtn");
    const form = document.getElementById("loginForm");

    function showError(msg) {
      errBox.textContent = msg || "";
      errBox.classList.toggle("show", Boolean(msg));
    }

    function setRole(next) {
      role = next;
      document.body.className = next;
      tabStudent.classList.toggle("on", next === "student");
      tabTeacher.classList.toggle("on", next === "teacher");
      tabStudent.setAttribute("aria-selected", String(next === "student"));
      tabTeacher.setAttribute("aria-selected", String(next === "teacher"));

      idLabel.textContent = next === "student" ? "Student email" : "Teacher ID or email";
      idInput.type = next === "student" ? "email" : "text";
      idInput.placeholder = next === "student" ? "e.g. ananya.sharma.24bca001@campus.edu" : "e.g. T001 or meera.iyer@campus.edu";
      idInput.value = "";
      pwInput.value = "";
      submitBtn.textContent = next === "student" ? "Log in as Student" : "Log in as Teacher";
      showError("");

      demoSelect.innerHTML = '<option value="">Choose a sample ' + next + '…</option>' +
        DEMOS[next].map((d, i) => '<option value="' + i + '">' + d.label + '</option>').join("");
      demoSelect.value = "";
    }

    tabStudent.addEventListener("click", () => setRole("student"));
    tabTeacher.addEventListener("click", () => setRole("teacher"));

    demoSelect.addEventListener("change", () => {
      const item = DEMOS[role][demoSelect.value];
      if (!item) return;
      idInput.value = item.id;
      pwInput.value = item.pw;
      showError("");
    });

    pwToggle.addEventListener("click", () => {
      const hidden = pwInput.type === "password";
      pwInput.type = hidden ? "text" : "password";
      pwToggle.textContent = hidden ? "Hide" : "Show";
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError("");
      submitBtn.disabled = true;
      submitBtn.textContent = "Logging in…";
      try {
        const url = role === "student" ? "/api/auth/student/login" : "/api/auth/teacher/login";
        const payload = role === "student"
          ? { email: idInput.value.trim(), password: pwInput.value }
          : { identifier: idInput.value.trim(), password: pwInput.value };
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.token) {
          throw new Error(data.message || "Login failed. Check your credentials.");
        }
        if (role === "student") {
          localStorage.setItem("studentToken", data.token);
          window.location.href = "/student/";
        } else {
          localStorage.setItem("teacherToken", data.token);
          window.location.href = "/teacher/";
        }
      } catch (err) {
        showError(err.message || "Could not reach the server.");
        submitBtn.disabled = false;
        submitBtn.textContent = role === "student" ? "Log in as Student" : "Log in as Teacher";
      }
    });

    setRole("student");
  </script>
</body>
</html>`);
});

app.use((err, req, res, next) => {
  if (err.name === "MongooseError" || err.name === "MongoNetworkError" || (err.message && err.message.includes("buffering timed out"))) {
    console.warn("[AI Studio] Database offline — returning mock empty response");
    if (req.method === "GET") return res.json(req.path.endsWith("s") || req.path.endsWith("s/") || req.path.endsWith("/open") ? [] : {});
    return res.status(503).json({ message: "Service temporarily unavailable (database offline)" });
  }
  if (!err.status) console.error(err);
  if (err.name === "ValidationError") return res.status(400).json({ message: Object.values(err.errors)[0].message });
  res.status(err.status || 500).json({ message: err.status ? err.message : "Server error" });
});

mongoose.set("bufferCommands", false);
if (process.env.MONGODB_URI) {
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
    console.log("Connected to MongoDB.");
  } catch (e) {
    console.warn("MongoDB not connected — using in-memory store:", e.message);
    enableInMemoryMode();
    await seedInMemoryIfEmpty();
  }
} else {
  console.warn("MONGODB_URI not set — using seeded in-memory store.");
  enableInMemoryMode();
  await seedInMemoryIfEmpty();
}

const port = Number(process.env.PORT) || 3000;
app.listen(port, "0.0.0.0", () => console.log(`CampusConnect running on http://0.0.0.0:${port}`));
// Close attendance sessions whose time has run out (marks absentees, adds penalty credits)
setInterval(() => sweepExpired().catch(e => console.error("sweep failed", e.message)), 30000);
