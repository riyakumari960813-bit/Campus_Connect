// Generates clean, multi-page A4 landscape PDF directories in credentials/ from src/data/seedData.json.
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const { jsPDF } = require(path.join(rootDir, "student-portal/node_modules/jspdf/dist/jspdf.node.min.js"));

const data = JSON.parse(fs.readFileSync(path.join(rootDir, "server/src/data/seedData.json"), "utf8"));
const outDir = path.join(rootDir, "credentials");
fs.mkdirSync(outDir, { recursive: true });

function renderTablePdf({ title, subtitle, accentRgb, columns, rows, outPath }) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = 297;
  const pageH = 210;
  const margin = 10;
  const rowH = 7.4;
  const headH = 8;

  const drawHeader = (pageNum) => {
    doc.setFillColor(...accentRgb);
    doc.rect(0, 0, pageW, 18, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold").setFontSize(13).text(title, margin, 8.5);
    doc.setFont("helvetica", "normal").setFontSize(8.5).text(subtitle, margin, 14);
    doc.text(`Page ${pageNum}`, pageW - margin, 11.5, { align: "right" });

    // Table column header
    const y = 22;
    doc.setFillColor(241, 244, 250);
    doc.rect(margin, y, pageW - margin * 2, headH, "F");
    doc.setDrawColor(215, 222, 238).setLineWidth(0.25);
    doc.line(margin, y + headH, pageW - margin, y + headH);

    doc.setTextColor(50, 62, 85);
    doc.setFont("helvetica", "bold").setFontSize(7.5);
    let x = margin + 1.5;
    for (const col of columns) {
      doc.text(col.label, x, y + 5.3);
      x += col.w;
    }
    return y + headH;
  };

  let pageNum = 1;
  let y = drawHeader(pageNum);

  rows.forEach((row, idx) => {
    if (y + rowH > pageH - 10) {
      doc.addPage();
      pageNum++;
      y = drawHeader(pageNum);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 253);
      doc.rect(margin, y, pageW - margin * 2, rowH, "F");
    }
    doc.setDrawColor(228, 233, 244).setLineWidth(0.15);
    doc.line(margin, y + rowH, pageW - margin, y + rowH);

    let x = margin + 1.5;
    for (let c = 0; c < columns.length; c++) {
      const col = columns[c];
      const text = String(row[c] ?? "");
      doc.setFont(col.mono ? "courier" : "helvetica", col.bold ? "bold" : "normal");
      doc.setFontSize(col.size || 7.2);
      doc.setTextColor(20, 27, 45);
      doc.text(doc.splitTextToSize(text, col.w - 2.5)[0] || "", x, y + 5);
      x += col.w;
    }
    y += rowH;
  });

  const buf = Buffer.from(doc.output("arraybuffer"));
  fs.writeFileSync(outPath, buf);
}

renderTablePdf({
  title: "CampusConnect — Teachers Directory & Login Credentials",
  subtitle: `${data.teachers.length} Faculty Members across IT Management & Business Management`,
  accentRgb: [136, 96, 207], // #8860CF
  columns: [
    { label: "ID", w: 14, mono: true, bold: true },
    { label: "Teacher Name", w: 42, bold: true },
    { label: "Management", w: 36 },
    { label: "Subject", w: 52 },
    { label: "Login Email", w: 55 },
    { label: "Gmail", w: 54 },
    { label: "Password", w: 24, mono: true, bold: true }
  ],
  rows: data.teachers.map(t => [
    t.teacherId,
    t.name,
    t.department,
    t.subject || "-",
    t.email,
    t.gmail || "-",
    t.password
  ]),
  outPath: path.join(outDir, "teachers-directory.pdf")
});

const girlsCount = data.students.filter(s => s.gender === "Girl").length;
const boysCount = data.students.filter(s => s.gender === "Boy").length;

renderTablePdf({
  title: "CampusConnect — Students Directory & Login Credentials",
  subtitle: `${data.students.length} Students (${girlsCount} Girls, ${boysCount} Boys) · IT Management (452-XXXXX) & Business Management (315-XXXXX)`,
  accentRgb: [82, 129, 235], // #5281EB
  columns: [
    { label: "Roll No", w: 20, mono: true, bold: true, size: 6.8 },
    { label: "College ID", w: 21, mono: true, bold: true, size: 6.8 },
    { label: "Student Name", w: 32, bold: true, size: 7 },
    { label: "Gender", w: 12, size: 6.8 },
    { label: "Course", w: 17, size: 6.8 },
    { label: "Management", w: 22, size: 6.6 },
    { label: "Login Email", w: 61, size: 6.7 },
    { label: "Gmail", w: 51, size: 6.7 },
    { label: "Password", w: 20, mono: true, bold: true, size: 6.8 },
    { label: "Phone", w: 21, mono: true, size: 6.8 }
  ],
  rows: data.students.map(s => [
    s.rollNo,
    s.collegeId,
    s.name,
    s.gender || "-",
    s.course,
    s.management === "IT Management" ? "IT Mgmt" : "Business Mgmt",
    s.email,
    s.gmail || "-",
    s.password,
    s.phone
  ]),
  outPath: path.join(outDir, "students-directory.pdf")
});

console.log("Generated credentials/teachers-directory.pdf and credentials/students-directory.pdf");
