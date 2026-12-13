# CampusConnect — Student Site + Teacher Site

Two separate websites that share one backend and one database (MongoDB):

| Part | Folder | Address |
|---|---|---|
| Backend API | `server/` | http://localhost:5000 |
| **Student site** | `student-portal/` | http://localhost:5173 |
| **Teacher site** | `teacher-portal/` | http://localhost:5174 |

## Setup (Windows / VS Code)
You need Node.js 20+ and MongoDB running locally (or a MongoDB Atlas connection string).

```powershell
# 1. Backend
cd server
copy .env.example .env          # then open .env and set JWT_SECRET to a long random text
npm.cmd install
npm.cmd run seed                # loads 50 students, 3 teachers and subjects
npm.cmd run dev                 # keep this terminal open

# 2. Student site (new terminal)
cd student-portal
npm.cmd install
npm.cmd run dev

# 3. Teacher site (new terminal)
cd teacher-portal
npm.cmd install
npm.cmd run dev
```
Make a JWT secret with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## Logins to hand out
Open the **`credentials/`** folder:
- `students-login-list.csv` — 50 students: roll no, name, college ID, course, batch, **email, password**, phone
- `teachers-login-list.csv` — 3 teachers: teacher ID, name, management, email, password

Students log in with **email + password**. Teachers log in with **teacher ID (or email) + password**.
Passwords are stored encrypted. If a student forgets theirs, the teacher opens **Students → Reset** and gives the new password shown on screen. **Students → Login slips for batch** prints/downloads fresh passwords for a whole batch.
Keep `credentials/` private and delete the CSVs after handing the passwords out.

The 50 sample students: BCA 2024-27 (20), BCA 2025-28 (10), BBA 2024-27 (20).

## Student site
- Login by email/password; **Home** shows name, roll no, course, college ID, batch, email.
- **Attendance**: when a teacher opens attendance for a subject, the student enters the 4-digit code shown in class. Monthly record (per subject: total / present / absent / %) and yearly record (totals + month-by-month).
- **Credits**: every absence adds **2 penalty credits** in that subject (change with `PENALTY_PER_ABSENCE` in `.env`). Only teachers can remove them. Teachers can also give **extra points** (e.g. festival participation). Full history is shown.
- **Exams**: exam plan, seat plan (by roll number, own seat highlighted), **admit card PDF** download (once the teacher issues it), marks (once published).

## Teacher site
- Own ID, name, management/department shown in Account.
- **Attendance**: open attendance for many subjects across courses/batches at once, set how long it stays open, show the code; mark/correct any student present/absent; close. Students who never marked become **absent** automatically (and get the penalty credits) when it closes or the time runs out.
- **Students**: filter by course/batch, search by name / roll no / college ID / email; add students; reset passwords; disable; see a student's monthly/yearly attendance and credits.
- **Credits**: remove or add penalty credits per subject; give or take back extra points (with reason), for one or many students.
- **Exams**: exam plan (papers, dates, times) → seating plan (halls/rows/seats, filled in roll-number order) → issue admit cards (or withhold for one student) → enter marks → publish results.
- **Subjects**: add subjects per course and batch.

## Rules built in
- A student can only mark attendance for their own course/batch, once per class, with the right code, while it is open.
- Teacher edits to a closed class keep the penalty credits in step (absent → +2; changed to present → that penalty is removed).
- Removing credits can never go below zero.
- Any teacher can manage every course/batch. "Management" is a label on the teacher's profile, not a permission limit.

## Tests
`cd server && npm test` checks the attendance %, month/year totals, seat order and credit maths.

## Before using it for real
Run behind HTTPS, use a strong `JWT_SECRET`, back up MongoDB, and delete the CSV password lists once handed out. There is no email-based "forgot password" — by design the teacher resets it.
