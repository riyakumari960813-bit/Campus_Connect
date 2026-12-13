// Generates src/data/seedData.json + separate credentials CSV files for students & teachers.
// Run: node server/scripts/generateSeedData.js
import crypto from "crypto";
import fs from "fs";

const girls = [
  "Ananya", "Diya", "Aanya", "Saanvi", "Ira", "Myra", "Kiara", "Riya",
  "Pooja", "Neha", "Priya", "Sneha", "Kavya", "Tanvi", "Meera", "Nisha",
  "Aditi", "Shreya", "Kriti", "Ishita", "Roshni", "Pallavi", "Swati", "Simran",
  "Nidhi", "Komal", "Sakshi", "Divya", "Tanya", "Shruti", "Bhavna", "Garima"
];
const boys = [
  "Aarav", "Vivaan", "Aditya", "Arjun", "Sai", "Krish", "Ishaan", "Rohan",
  "Kabir", "Dev", "Rahul", "Aman", "Nikhil", "Siddharth", "Varun", "Harsh",
  "Kunal", "Pranav", "Yash", "Gaurav", "Manish", "Abhishek", "Deepak", "Tushar",
  "Mohit", "Vivek", "Sahil", "Ankit", "Tarun", "Rajat", "Akash", "Kartik"
];
const last = [
  "Sharma", "Verma", "Singh", "Kumar", "Gupta", "Mishra", "Yadav", "Jha",
  "Patel", "Reddy", "Nair", "Das", "Roy", "Sinha", "Pandey", "Thakur",
  "Chauhan", "Joshi", "Iyer", "Khan", "Kapoor", "Bansal", "Kulkarni", "Saxena"
];

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
const pw = () => {
  const p = Array.from({ length: 8 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
  return `${p.slice(0, 4)}-${p.slice(4)}`;
};

// 2 Management sectors: IT Management (College ID prefix 452) & Business Management (College ID prefix 315)
// Total = 64 students (36 IT + 28 Business, balanced girls & boys)
const groups = [
  { course: "BCA", batch: "2024-2027", code: "24", rollPrefix: "BCA", management: "IT Management", idPrefix: "452", count: 10 },
  { course: "B.Tech", batch: "2024-2028", code: "24", rollPrefix: "BTECH", management: "IT Management", idPrefix: "452", count: 10 },
  { course: "MCA", batch: "2025-2027", code: "25", rollPrefix: "MCA", management: "IT Management", idPrefix: "452", count: 8 },
  { course: "BSc-IT", batch: "2024-2027", code: "24", rollPrefix: "BSCIT", management: "IT Management", idPrefix: "452", count: 8 },
  { course: "B.Com", batch: "2024-2027", code: "24", rollPrefix: "BCOM", management: "Business Management", idPrefix: "315", count: 7 },
  { course: "BBA", batch: "2024-2027", code: "24", rollPrefix: "BBA", management: "Business Management", idPrefix: "315", count: 7 },
  { course: "BBM", batch: "2024-2027", code: "24", rollPrefix: "BBM", management: "Business Management", idPrefix: "315", count: 7 },
  { course: "MBA", batch: "2025-2027", code: "25", rollPrefix: "MBA", management: "Business Management", idPrefix: "315", count: 7 }
];

const students = [];
const usedNames = new Set();
let gIdx = 0;
let bIdx = 0;
let itSerial = 30360; // First IT college ID = 452-30361
let bizSerial = 20410; // First Business college ID = 315-20411
let globalIdx = 0;

for (const g of groups) {
  for (let i = 1; i <= g.count; i++) {
    const isGirl = globalIdx % 2 === 0;
    let firstName;
    let lastName;
    let fullName;
    do {
      firstName = isGirl ? girls[gIdx % girls.length] : boys[bIdx % boys.length];
      lastName = last[(globalIdx * 5 + (isGirl ? gIdx : bIdx)) % last.length];
      fullName = `${firstName} ${lastName}`;
      if (isGirl) gIdx++;
      else bIdx++;
    } while (usedNames.has(fullName));
    usedNames.add(fullName);
    globalIdx++;

    const numPart = g.idPrefix === "452" ? ++itSerial : ++bizSerial;
    const collegeId = `${g.idPrefix}-${numPart}`;
    const rollNo = `${g.code}${g.rollPrefix}${String(i).padStart(3, "0")}`;
    const slug = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;

    students.push({
      name: fullName,
      gender: isGirl ? "Girl" : "Boy",
      rollNo,
      collegeId,
      management: g.management,
      email: `${slug}.${rollNo.toLowerCase()}@campus.edu`,
      gmail: `${slug}${String(numPart).slice(-3)}@gmail.com`,
      course: g.course,
      batch: g.batch,
      semester: g.code === "25" ? "1" : "3",
      phone: `98${String(10000000 + crypto.randomInt(89999999))}`,
      password: pw()
    });
  }
}

// 21 Teachers across IT Management (11) and Business Management (10) mapped to subjects
const teachers = [
  { teacherId: "T001", name: "Dr. Meera Iyer", department: "IT Management", subject: "Programming in C", email: "meera.iyer@campus.edu", gmail: "meera.iyer.faculty@gmail.com", password: pw() },
  { teacherId: "T002", name: "Prof. Vikram Nair", department: "IT Management", subject: "Data Structures & Algorithms", email: "vikram.nair@campus.edu", gmail: "vikram.nair.faculty@gmail.com", password: pw() },
  { teacherId: "T003", name: "Dr. Anjali Kulkarni", department: "IT Management", subject: "Database Management Systems", email: "anjali.kulkarni@campus.edu", gmail: "anjali.kulkarni.faculty@gmail.com", password: pw() },
  { teacherId: "T004", name: "Prof. Arvind Menon", department: "IT Management", subject: "Operating Systems", email: "arvind.menon@campus.edu", gmail: "arvind.menon.faculty@gmail.com", password: pw() },
  { teacherId: "T005", name: "Ms. Neha Deshmukh", department: "IT Management", subject: "Web Technologies", email: "neha.deshmukh@campus.edu", gmail: "neha.deshmukh.faculty@gmail.com", password: pw() },
  { teacherId: "T006", name: "Mr. Sandeep Joshi", department: "IT Management", subject: "Computer Networks", email: "sandeep.joshi@campus.edu", gmail: "sandeep.joshi.faculty@gmail.com", password: pw() },
  { teacherId: "T007", name: "Dr. Kavita Krishnan", department: "IT Management", subject: "Software Engineering", email: "kavita.krishnan@campus.edu", gmail: "kavita.krishnan.faculty@gmail.com", password: pw() },
  { teacherId: "T008", name: "Prof. Rohit Saxena", department: "IT Management", subject: "Python Programming", email: "rohit.saxena@campus.edu", gmail: "rohit.saxena.faculty@gmail.com", password: pw() },
  { teacherId: "T009", name: "Ms. Priya Chatterjee", department: "IT Management", subject: "Cloud Computing", email: "priya.chatterjee@campus.edu", gmail: "priya.chatterjee.faculty@gmail.com", password: pw() },
  { teacherId: "T010", name: "Dr. Harish Bhatia", department: "IT Management", subject: "Artificial Intelligence", email: "harish.bhatia@campus.edu", gmail: "harish.bhatia.faculty@gmail.com", password: pw() },
  { teacherId: "T011", name: "Mr. Karan Malhotra", department: "IT Management", subject: "Cybersecurity", email: "karan.malhotra@campus.edu", gmail: "karan.malhotra.faculty@gmail.com", password: pw() },
  { teacherId: "T012", name: "Prof. Rakesh Verma", department: "Business Management", subject: "Principles of Management", email: "rakesh.verma@campus.edu", gmail: "rakesh.verma.faculty@gmail.com", password: pw() },
  { teacherId: "T013", name: "Dr. Sunita Rao", department: "Business Management", subject: "Financial Accounting", email: "sunita.rao@campus.edu", gmail: "sunita.rao.faculty@gmail.com", password: pw() },
  { teacherId: "T014", name: "Prof. Ashok Agarwal", department: "Business Management", subject: "Business Economics", email: "ashok.agarwal@campus.edu", gmail: "ashok.agarwal.faculty@gmail.com", password: pw() },
  { teacherId: "T015", name: "Ms. Shalini Kapoor", department: "Business Management", subject: "Business Communication", email: "shalini.kapoor@campus.edu", gmail: "shalini.kapoor.faculty@gmail.com", password: pw() },
  { teacherId: "T016", name: "Mr. Manish Tiwari", department: "Business Management", subject: "Marketing Management", email: "manish.tiwari@campus.edu", gmail: "manish.tiwari.faculty@gmail.com", password: pw() },
  { teacherId: "T017", name: "Dr. Pooja Bansal", department: "Business Management", subject: "Corporate Finance", email: "pooja.bansal@campus.edu", gmail: "pooja.bansal.faculty@gmail.com", password: pw() },
  { teacherId: "T018", name: "Prof. Rajesh Khanna", department: "Business Management", subject: "Human Resource Management", email: "rajesh.khanna@campus.edu", gmail: "rajesh.khanna.faculty@gmail.com", password: pw() },
  { teacherId: "T019", name: "Ms. Divya Sengupta", department: "Business Management", subject: "Business Law & Ethics", email: "divya.sengupta@campus.edu", gmail: "divya.sengupta.faculty@gmail.com", password: pw() },
  { teacherId: "T020", name: "Dr. Nitin Kulkarni", department: "Business Management", subject: "Operations & Supply Chain", email: "nitin.kulkarni@campus.edu", gmail: "nitin.kulkarni.faculty@gmail.com", password: pw() },
  { teacherId: "T021", name: "Prof. Swati Mishra", department: "Business Management", subject: "Business Analytics", email: "swati.mishra@campus.edu", gmail: "swati.mishra.faculty@gmail.com", password: pw() }
];

const subjects = {
  BCA: ["Programming in C", "Data Structures & Algorithms", "Database Management Systems", "Web Technologies", "Business Communication"],
  "B.Tech": ["Programming in C", "Data Structures & Algorithms", "Operating Systems", "Computer Networks", "Software Engineering"],
  MCA: ["Database Management Systems", "Python Programming", "Cloud Computing", "Artificial Intelligence", "Cybersecurity"],
  "BSc-IT": ["Programming in C", "Web Technologies", "Computer Networks", "Python Programming", "Cybersecurity"],
  "B.Com": ["Financial Accounting", "Business Economics", "Corporate Finance", "Business Law & Ethics", "Business Communication"],
  BBA: ["Principles of Management", "Financial Accounting", "Business Economics", "Marketing Management", "Business Communication"],
  BBM: ["Principles of Management", "Marketing Management", "Human Resource Management", "Business Law & Ethics", "Operations & Supply Chain"],
  MBA: ["Corporate Finance", "Marketing Management", "Human Resource Management", "Operations & Supply Chain", "Business Analytics"]
};

fs.writeFileSync(
  new URL("../src/data/seedData.json", import.meta.url),
  JSON.stringify({ groups, teachers, subjects, students }, null, 2)
);

const csv = rows => rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n") + "\n";
fs.mkdirSync(new URL("../../credentials/", import.meta.url), { recursive: true });

fs.writeFileSync(
  new URL("../../credentials/students-login-list.csv", import.meta.url),
  csv([
    ["Roll No", "Name", "Gender", "College ID", "Management", "Course", "Batch", "Email (login)", "Gmail", "Password", "Phone"],
    ...students.map(s => [s.rollNo, s.name, s.gender, s.collegeId, s.management, s.course, s.batch, s.email, s.gmail, s.password, s.phone])
  ])
);

fs.writeFileSync(
  new URL("../../credentials/teachers-login-list.csv", import.meta.url),
  csv([
    ["Teacher ID", "Name", "Management", "Subject", "Email (login)", "Gmail", "Password"],
    ...teachers.map(t => [t.teacherId, t.name, t.department, t.subject, t.email, t.gmail, t.password])
  ])
);

console.log(`Generated ${students.length} students (${students.filter(s => s.gender === "Girl").length} girls, ${students.filter(s => s.gender === "Boy").length} boys) and ${teachers.length} teachers.`);
