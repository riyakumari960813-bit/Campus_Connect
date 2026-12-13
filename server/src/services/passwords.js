import crypto from "crypto";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; // no look-alike characters
export function generatePassword() {
  const p = Array.from({ length: 8 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
  return `${p.slice(0, 4)}-${p.slice(4)}`;
}
