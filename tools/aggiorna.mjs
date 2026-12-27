// Legge poche pagine di Caasa.it, con calma, e aggiorna data/case.json (cifrato)
import fs from "node:fs";
import { leggi, MAX } from "./leggi.mjs";
import { cifra, apri } from "./cifra.mjs";
import { vie, dove } from "./zona.mjs";
const CODICE = process.env.SITE_CODE || "", FILE = process.env.FILE || "data/case.json";
if (CODICE.trim().length < 8) { console.log("::error::Manca il codice SITE_CODE (almeno 8 caratteri) nei secrets del progetto"); process.exit(1); }
const BASE = process.env.BASE || "https://www.caasa.it", UA = "CercaCasa-progetto-personale (+https://github.com/Angar72/cerca-casa)";
const PAUSA = +(process.env.PAUSA ?? 75) * 1000, GIRO = Math.min(+(process.env.PAGINE || 1), 25);
const RICERCHE = ["latina/minturno-zona-scauri/appartamento", "roma/ciampino/appartamento", "latina/minturno-zona-scauri/casa-indipendente", "roma/ciampino/casa-indipendente"];
const dormi = ms => new Promise(r => setTimeout(r, ms));
const vuoto = { case: [], giri: {}, punto: { r: 0, pag: 1 } };
let st = vuoto, sale;
if (fs.existsSync(FILE)) { const j = JSON.parse(fs.readFileSync(FILE, "utf8")); sale = j.sale; try { st = await apri(j, CODICE); } catch { console.log("Codice cambiato: riparto da un elenco vuoto"); sale = undefined; } }
const oggi = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
let prima = true, stop = false, lette = 0, nuove = 0, ribassi = 0;

async function pagina(r, pag, ordine) {
  if (stop) return null;
  if (!prima) await dormi(PAUSA + Math.random() * 5000);
  prima = false;
  const url = `${BASE}/${r}/in-vendita.html?${pag > 1 ? `page=${pag}&` : ""}orderby=${ordine === "data" ? "DATE&orderdir=DESCENDING" : "PRICE&orderdir=ASCENDING"}`;
  {
    let res; try { res = await fetch(url, { headers: { "user-agent": UA, "accept-language": "it" }, signal: AbortSignal.timeout(40000) }); } catch (e) { console.log("Errore di rete:", e.message); return null; }
    // Il sito chiede di rallentare: mi fermo subito e riprendo al prossimo giro
    if (res.status === 429) { console.log("429: mi fermo, riprendo al prossimo giro"); stop = true; return null; }
    if (!res.ok) { console.log(`Stato ${res.status} per ${r} pagina ${pag}`); if (res.status === 403) stop = true; return null; }
    const o = leggi(await res.text()); console.log(`${r} ${ordine} pag. ${pag}: ${o.totali} annunci, ${o.case.length} adatti`);
    if (o.totali) lette++;
    return o;
  }
}
let elenco = { vie: {} }, fuori = 0;
try { elenco = await vie(); } catch (e) { console.log("Elenco vie non disponibile:", e.message); }
// Per Scauri tengo solo la zona scelta; se la via non basta a capirlo la casa resta, segnata "da verificare"
function inZona(x) {
  if (x.z === "ciampino") return x;
  const d = dove(x, elenco); if (d === "no") { fuori++; return null; }
  const y = { ...x, z: "scauri" }; if (d === "forse") y.w = 1; return y;
}
const parole = s => (s || "").toLowerCase().replace(/^(via|viale|piazza|corso|largo|vicolo)\s+/, "").replace(/[^a-zà-ù0-9]+/g, " ").trim();
const gemella = x => st.case.find(v => v.z === x.z && x.v && parole(v.v) === parole(x.v) && x.m && v.m === x.m && Math.abs(v.p - x.p) <= x.p * 0.03);
function unisci(lista, r) {
  const ora = Date.now();
  for (const x of lista.map(inZona).filter(Boolean)) {
    const v = st.case.find(c => c.id === x.id || c.alt?.includes(x.id)) || gemella(x);
    if (!v) { st.case.push({ ...x, r, s: ora, vista: ora }); nuove++; continue; }
    if (v.id !== x.id && !v.alt?.includes(x.id)) (v.alt ||= []).push(x.id);
    v.vista = ora;
    if (v.id !== x.id) { if (v.e === undefined && x.e !== undefined) v.e = x.e; continue; }
    if (x.p < v.p) { v.po = v.p; v.pd = ora; ribassi++; } else if (x.p > v.p) { delete v.po; delete v.pd; }
    const { s, po, pd, alt } = v; for (const k of Object.keys(v)) delete v[k];
    Object.assign(v, x, { r, s, vista: ora }, po ? { po, pd } : {}, alt ? { alt } : {});
  }
}
// Un passo del giro completo: una pagina per ricerca, a turno, dal prezzo più basso al massimo
async function passo() {
  const n = (st.turnoGiro ?? (st.punto?.pag > 1 ? 1 : 0)) % RICERCHE.length, r = RICERCHE[n], g = st.giri[r] ||= {};
  g.pag ||= st.punto?.r === n ? st.punto.pag : 1;
  if (g.pag === 1 || !g.inizio) g.inizio = Date.now();
  const o = await pagina(r, g.pag, "prezzo");
  if (!o) return false;
  unisci(o.case, r); st.turnoGiro = n + 1;
  if (o.totali < 10 || o.prezzi.some(p => p > MAX) || g.pag >= 15) {
    // Tolgo solo le case che non si vedono da due giri completi
    if (g.prec) { const k = st.case.length; st.case = st.case.filter(c => c.r !== r || c.vista >= g.prec); if (k - st.case.length) console.log(`Tolte ${k - st.case.length} case non più online`); }
    g.prec = g.inizio; g.pag = 1; if (st.punto?.r === n) delete st.punto;
  } else g.pag++;
  return true;
}
// Le novità: la prima pagina per data di una ricerca, a turno
async function novita() {
  const r = RICERCHE[(st.turno || 0) % RICERCHE.length], o = await pagina(r, 1, "data");
  if (!o) return false;
  unisci(o.case, r); st.turno = (st.turno || 0) + 1; return true;
}
// Il punto raggiunto resta salvato: ogni avvio legge una pagina e il successivo riprende da lì.
// Finché il primo giro non è completo leggo solo quello, poi alterno con le novità.
for (let i = 0; i < GIRO && !stop; i++) {
  const primo = !RICERCHE.every(r => st.giri[r]?.prec);
  if (!await (primo || (st.alterna = !st.alterna) ? passo() : novita())) break;
}
console.log(`Pagine lette ${lette}. Nuove ${nuove}, ribassate ${ribassi}, fuori zona ${fuori}, in elenco ${st.case.length}`);
if (!lette) { console.log("::warning::Il sito non ha dato pagine: elenco invariato, riprovo al prossimo giro"); process.exit(0); }
st.ora = Date.now(); st.oggi = oggi;
fs.mkdirSync("data", { recursive: true });
fs.writeFileSync(FILE, JSON.stringify(await cifra(st, CODICE, sale)));
