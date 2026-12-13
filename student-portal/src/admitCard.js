import { jsPDF } from "jspdf";

// Draws the admit card as a one-page A4 PDF and downloads it.
export function downloadAdmitCard(d) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, L = 18, R = W - 18;
  doc.setDrawColor(40).setLineWidth(0.6).rect(10, 10, W - 20, 150);
  doc.setFont("helvetica", "bold").setFontSize(18).text(d.collegeName, W / 2, 24, { align: "center" });
  doc.setFontSize(13).text("ADMIT CARD", W / 2, 32, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(11).text(d.exam, W / 2, 39, { align: "center" });
  doc.line(L, 44, R, 44);

  const s = d.student;
  const info = [["Name", s.name], ["Roll No", s.rollNo], ["College ID", s.collegeId], ["Course", `${s.course} (${s.batch})`], ["Hall", d.seat.hall], ["Seat", `Row ${d.seat.row}, Seat ${d.seat.seat}`]];
  let y = 54;
  info.forEach(([k, v], i) => {
    const x = i % 2 === 0 ? L : 108;
    doc.setFont("helvetica", "bold").text(k + ":", x, y); doc.setFont("helvetica", "normal").text(String(v), x + 26, y);
    if (i % 2 === 1) y += 8;
  });

  y += 6;
  doc.setFont("helvetica", "bold").setFillColor(235, 238, 242).rect(L, y - 5, R - L, 8, "F");
  doc.text("Subject", L + 2, y); doc.text("Date", 105, y); doc.text("Time", 140, y);
  doc.setFont("helvetica", "normal");
  d.papers.forEach(p => { y += 8; doc.text(`${p.subject} (${p.code})`.slice(0, 48), L + 2, y); doc.text(p.date || "-", 105, y); doc.text(`${p.startTime || "-"} - ${p.endTime || "-"}`, 140, y); });

  y = 140;
  doc.line(L, y, L + 55, y); doc.line(R - 55, y, R, y);
  doc.setFontSize(9).text("Signature of student", L, y + 5); doc.text("Signature of controller", R - 55, y + 5);
  doc.setFontSize(9).text("Bring this card and your college ID to every paper.", W / 2, 155, { align: "center" });
  doc.save(`AdmitCard-${s.rollNo}.pdf`);
}
