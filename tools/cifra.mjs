// Gli annunci sono salvati cifrati: si aprono solo con il codice (SITE_CODE)
import { webcrypto as w } from "node:crypto";
const S = w.subtle, E = new TextEncoder(), D = new TextDecoder(), GIRI = 600000;
const a64 = u => Buffer.from(u).toString("base64"), da64 = s => new Uint8Array(Buffer.from(s, "base64"));
async function chiave(codice, sale) {
  const b = await S.importKey("raw", E.encode(codice.trim().toUpperCase()), "PBKDF2", false, ["deriveKey"]);
  return S.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sale, iterations: GIRI }, b, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function cifra(o, codice, sale) {
  const s = sale ? da64(sale) : w.getRandomValues(new Uint8Array(16)), iv = w.getRandomValues(new Uint8Array(12));
  return { giri: GIRI, sale: a64(s), iv: a64(iv), ct: a64(new Uint8Array(await S.encrypt({ name: "AES-GCM", iv }, await chiave(codice, s), E.encode(JSON.stringify(o))))) };
}
export async function apri(j, codice) {
  return JSON.parse(D.decode(await S.decrypt({ name: "AES-GCM", iv: da64(j.iv) }, await chiave(codice, da64(j.sale)), da64(j.ct))));
}
