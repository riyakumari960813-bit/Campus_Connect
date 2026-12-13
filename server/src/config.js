export const TZ = process.env.TIMEZONE || "Asia/Kolkata";
export const PENALTY_PER_ABSENCE = Number(process.env.PENALTY_PER_ABSENCE || 2);
export const COLLEGE_NAME = process.env.COLLEGE_NAME || "CampusConnect College";
export const JWT_SECRET =
  process.env.JWT_SECRET && !process.env.JWT_SECRET.includes("replace_with")
    ? process.env.JWT_SECRET
    : "campusconnect-dev-jwt-secret";

/** Today's date as YYYY-MM-DD in the college time zone. */
export function dateStr(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export const isMonth = v => /^\d{4}-(0[1-9]|1[0-2])$/.test(v || "");
export const isYear = v => /^\d{4}$/.test(v || "");
