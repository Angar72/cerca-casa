// Trasforma una pagina di risultati di Caasa.it in un elenco di case
export const MAX = 200000;
const MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const NOMI = { agrave: "à", egrave: "è", eacute: "é", igrave: "ì", ograve: "ò", ugrave: "ù", euro: "€", nbsp: " ", amp: "&", quot: '"', apos: "'", rsquo: "'", lsquo: "'", sup2: "²", ndash: "-", hellip: "…", deg: "°", lt: " ", gt: " " };
const testo = s => s.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { const c = parseInt(n, x ? 16 : 10); return c > 31 && c < 0x10ffff ? String.fromCodePoint(c) : " "; })
  .replace(/&(\w+);/g, (m, n) => NOMI[n] ?? " ").replace(/\s+/g, " ").trim();
const numero = s => +s.replace(/\./g, "");
const taglia = (s, n) => s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s;

// Restituisce { totali, case, prezzi }: "prezzi" serve a capire quando fermarsi
export function leggi(html) {
  const pezzi = html.split(/<div[^>]*class="result-item(?=[ "])/).slice(1), viste = new Set(), out = [], prezzi = [];
  for (const h of pezzi) {
    const id = (/id="P?ID_(\d+)"/.exec(h) || [])[1];
    if (!id || viste.has(id)) continue;
    viste.add(id);
    const premium = /^[^>]*is-premium/.test(h);
    const campo = c => { const m = new RegExp(`class="result-item__${c}(?=[ "])`).exec(h); if (!m) return ""; const r = h.slice(m.index), f = r.slice(20).search(/class="result-item__(?!price-meter)/); return testo("<i " + (f < 0 ? r : r.slice(0, f + 20)).replace(/<[^>]*$/, "")); };
    const t = testo(h.slice(h.indexOf(">") + 1).replace(/<[^>]*$/, ""));
    const pr = /(\d{1,3}(?:\.\d{3})+)\s*€\s*\|\s*m²\s*(\d+)?/.exec(t);
    if (!pr) continue;
    const p = numero(pr[1]), m = +pr[2] || 0;
    if (!premium) prezzi.push(p);
    const titolo = campo("title").replace(/\s*PREMIUM\s*$/, ""), ag = campo("agency-info").replace(/^.*?Proposto da:\s*/i, "");
    const luogo = testo((/prezzo al m²:\s*[\d.]+\s*€\/m²\s*(.{0,90})/.exec(t) || [])[1] || "");
    const descr = t.slice(pr.index);
    const z = zona(luogo + " " + titolo) || zona(descr.slice(0, 700));
    if (!z || p > MAX || p < 10000) continue;
    const d0 = /(\d{1,2}) (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) (20\d\d)/.exec(t.slice(0, pr.index));
    const nota = titolo + " " + ag + " " + descr;
    if (asta(nota) || nonCasa(titolo, descr, m)) continue;
    const np = /nuda\s+prop/i.test(nota);
    if (np && z !== "ciampino") continue;
    const via = strada(titolo.replace(/\s*\((RM|LT)\)?/g, "")) || strada(luogo) || strada(descr.slice(0, 1500));
    const a = (/<a[^>]*href="(\/ClickTag\?[^"]+)"/.exec(h) || [])[1];
    if (!a) continue;
    const x = { id: "c" + id, z, p, t: tipo(titolo + " " + (/casa indipendente|attico/i.exec(descr.slice(0, 300)) || [""])[0]), v: via, u: "https://www.caasa.it" + a.replace(/&amp;/g, "&") };
    if (m) x.m = m;
    const asc = /\((con|senza) ascensore\)/i.exec(t);
    if (asc) x.e = asc[1].toLowerCase() === "con" ? 1 : 0;
    else if (/(senza|privo di|non dispone di|no|sprovvist[oa] di) ascensore/i.test(nota)) x.e = 0;
    else if (/(con|dotat[oaie] di|servit[oaie] da|provvist[oaie] di|munit[oaie] di)( un)? ascensore|ascensore:? s[iì]\b/i.test(nota)) x.e = 1;
    const pi = /piano:\s*(terra|seminterrato|rialzato|interrato|\d{1,2})/i.exec(t);
    if (pi) x.f = /\d/.test(pi[1]) ? pi[1] + "º piano" : /terra|rialzato/i.test(pi[1]) ? "Piano " + pi[1].toLowerCase() : "Seminterrato";
    if (np) x.np = 1;
    const q = (/^([^,]{3,30}),\s*(Minturno|Ciampino)/.exec(luogo) || [])[1];
    if (q && !/^(via|viale|piazza|piazzale|corso|largo|vicolo|traversa)/i.test(q)) x.q = q;
    if (ag) x.g = taglia(ag.split(/\s+(?:piano|bagni|C\.E\.|zona OMI|con|caminetto|cucina|angolo)\b/)[0], 50);
    if (d0) x.o = `${d0[3]}-${String(MESI.indexOf(d0[2]) + 1).padStart(2, "0")}-${d0[1].padStart(2, "0")}`;
    if (m && p / m < (z === "ciampino" ? 700 : 400)) x.n = "Prezzo insolito: chiedi se è un'abitazione intera";
    out.push(x);
  }
  return { totali: viste.size, case: out, prezzi };
}
// Nome della via: nel titolo, nel luogo o nella descrizione ("in Via della Masseria 12")
export function strada(s) {
  const P = "[A-ZÀ-Ù][A-Za-zà-ùÀ-Ù'.]*", C = "(?:d[aei]l?|dell[aeo]|dell'|degli|dei|di|e|[IVX]+|\\d+(?= [A-Za-z]))";
  const m = new RegExp(`(?:^|[\\s(,.])((?:[Vv]ia|VIA|[Vv]iale|VIALE|[Pp]iazza|PIAZZA|[Pp]iazzale|[Cc]orso|[Ll]argo|[Vv]icolo|[Tt]raversa|[Ll]ungomare|LUNGOMARE|[Cc]ontrada)(?: ${C})* ${P}(?:(?: ${C})* ${P}){0,3})`, "g");
  for (const x of s.matchAll(m)) {
    let v = x[1].replace(/\s+(Ciampino|CIAMPINO|Minturno|MINTURNO|Scauri|SCAURI|Rif|Proponiamo|In|Il|La|L|Un|Una|Vendita|Vendesi|A|Nel|Nella|Si|Con|Appartamento|Trilocale|Bilocale|PREMIUM)\b.*$/, "").replace(/\s+(proponiamo|vendesi|vendita|affitto|appartamento|proprio|zona|vicino|adiacente|centro)\b.*$/i, "").replace(/\.\s.*$/, "").replace(/(\s+\d+)+$/, "").replace(/[\s.'-]+$/, "").trim();
    if (v.split(" ").length < 2 || /^via (libera|mare|terra)\b/i.test(v)) continue;
    if (v === v.toUpperCase()) v = v.toLowerCase().replace(/(^|\s)(?!(?:di|del|della|dei|degli|da|delle)\b)([a-zà-ù])/g, (_, a, b) => a + b.toUpperCase());
    return v[0].toUpperCase() + v.slice(1);
  }
  return "";
}
function zona(s) {
  if (/scauri/i.test(s)) return "scauri";
  if (/minturno|tremensuoli/i.test(s)) return "minturno";
  if (/ciampino/i.test(s)) return "ciampino";
  return "";
}
const asta = s => /\bin asta\b|all'asta|\bast[ae] (giudiziari|immobiliar|del|telematic|florio|senza|con)|\baste\b|offerta minima|prezzo base|base d'asta|tribunale|esecuzione immobiliare|procedura esecutiva|usufrutto per|possibilit.{1,3} di assistenza per tutt/i.test(s);
function nonCasa(titolo, d, m) {
  const i = d.slice(0, 520);
  if (/\b(box|garage|posto auto|cantina|terreno|negozio|locale commerciale|ufficio|magazzino|capannone|laboratorio)\b.{0,12}in vendita/i.test(titolo)) return true;
  if (/^.{0,220}(vendita,?|vende|vendesi|proponiamo|propone)[^.]{0,90}\b(box auto|box|garage|posto auto|cantina|terreno|negozio|locale commerciale|ufficio)\b/i.test(i) && !/appartamento[^.]{0,60}(con|e) |locale|camer[ae]|cucina|soggiorno/i.test(i.replace(/^.{0,130}?\d€/, "").slice(80))) return true;
  return m > 0 && m < 30 && /\bbox\b|posto auto|garage|cantina|lastrico/i.test(i) && !/camera|cucina|angolo cottura|monolocale|bagn/i.test(i);
}
function tipo(s) {
  const T = [[/monolocale|mono e mini/i, "Monolocale"], [/bilocale|bivano/i, "Bilocale"], [/trilocale|trivano/i, "Trilocale"], [/quadrilocale|quadrivano/i, "Quadrilocale"], [/attico|mansarda/i, "Attico o mansarda"], [/villa|villetta/i, "Villa"], [/rustico|casale/i, "Rustico o casale"], [/casa indipendente|casa singola|terratetto/i, "Casa indipendente"], [/stabile/i, "Stabile"]];
  return (T.find(([r]) => r.test(s)) || [0, "Appartamento"])[1];
}
