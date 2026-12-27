// La zona di Scauri da cercare: dal Lido Aurora a Via Santa Reparata, tra il mare e la ferrovia
import fs from "node:fs";
export const AREA = { sud: 41.2410, nord: 41.2592, ovest: 13.7041, est: 13.7384 };
const FILE = "data/vie.json";
const pulita = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").replace(/\b(via|viale|piazza|piazzale|corso|largo|vicolo|traversa|contrada|strada|vico|dei|degli|delle|della|dello|del|di|d|dell|san|santa|sant|s|fratelli|f lli)\b/g, " ").replace(/\s+/g, " ").trim();
// Elenco delle vie da OpenStreetMap: si scarica una volta sola e resta salvato
export async function vie() {
  if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, "utf8"));
  const q = `[out:json][timeout:60];way[highway][name](41.225,13.680,41.300,13.800);out center;`;
  const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "user-agent": "CercaCasa-progetto-personale (+https://github.com/Angar72/cerca-casa)", "content-type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error("vie: stato " + r.status);
  const n = {};
  for (const w of (await r.json()).elements) {
    const k = pulita(w.tags.name), c = w.center; if (!k || !c) continue;
    const d = c.lat >= AREA.sud && c.lat <= AREA.nord && c.lon >= AREA.ovest && c.lon <= AREA.est;
    (n[k] ||= [0, 0])[d ? 0 : 1]++;
  }
  const o = { fonte: "Dati OpenStreetMap, licenza ODbL", vie: n };
  if (Object.keys(n).length < 30) throw new Error("vie: elenco troppo corto");
  fs.mkdirSync("data", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(o));
  console.log(`Vie scaricate: ${Object.keys(n).length}, dentro la zona: ${Object.values(n).filter(v => v[0]).length}`);
  return o;
}
// "si" = dentro, "no" = fuori, "forse" = via lunga, sconosciuta o non indicata
export function dove(x, elenco) {
  const v = pulita(x.v);
  if (/^lungomare/i.test(x.v)) return "si";
  const c = v && (elenco.vie[v] || Object.entries(elenco.vie).filter(([k]) => v.length > 4 && k.split(" ").includes(v.split(" ").pop()) && v.split(" ").pop().length > 4).map(e => e[1])[0]);
  if (c) return c[1] === 0 ? "si" : c[0] === 0 ? "no" : "forse";
  if (/tremensuoli|tufo|santa maria infante|pulcherini|marina|centro storico/i.test(x.q || "")) return "no";
  return x.z === "scauri" ? "forse" : "no";
}
