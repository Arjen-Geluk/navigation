// Mijn schepen en meenemen naar een ander apparaat (besluit Arjen 09-12-2026). Regels zonder pagina, zodat de tests ermee
// kunnen rekenen; de pagina (ui/80_schip.js) toont en bewaart. Alles alleen in de browser; de meeneemlink draagt de gegevens
// in het #-deel van de link, dat niet naar de server gaat.

// ---- korte schepenlijst ----
// Mijn schepen: zelf toegevoegd, of een schip uit de lijst dat je gekozen of ingevuld hebt (gebruikt). Andere schepen: de rest
// van de lijst, achter "Ander schip kiezen…". Verborgen: schepen uit de lijst die je uit je lijst hebt gehaald.
// Het gekozen schip staat altijd bij Mijn schepen.
function schepenIndeling(lijst, actief) {
  const mijn = [], ander = [], verborgen = [];
  for (const s of lijst) {
    if (!s.bekend || s.gebruikt || s.id === actief) mijn.push(s);
    else if (s.verborgen) verborgen.push(s);
    else ander.push(s);
  }
  return { mijn, ander, verborgen };
}

// ---- meeneemlink: schepen, en desgewenst eigen plekken en bewaarde reizen ----
const SCHIP_VELDEN = ['naam', 'hoogte', 'gestreken', 'diepgang', 'snelheid', 'eenheid', 'lengte', 'breedte', 'thuis', 'metGestreken', 'schrikStil', 'schrikGetij', 'metSchrik'];
const pakB64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const uitB64 = s => decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/'))));
const getal = v => v == null || v === '' || !Number.isFinite(+v) ? null : +v;
const zelfdeNaamK = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

function schoonSchip(s) {
  if (!s || typeof s !== 'object' || !String(s.naam ?? '').trim()) return null;
  const o = { id: tekstId(s.id), naam: String(s.naam).trim().slice(0, 40) };
  for (const k of ['hoogte', 'gestreken', 'diepgang', 'snelheid', 'lengte', 'breedte', 'schrikStil', 'schrikGetij']) o[k] = getal(s[k]);
  o.eenheid = s.eenheid === 'kmh' ? 'kmh' : 'kn';
  o.thuis = tekstId(s.thuis); o.metGestreken = !!s.metGestreken; o.metSchrik = !!s.metSchrik;
  return o;
}
function schoonPlek(p) {
  if (!p || !String(p.id ?? '').startsWith('e:') || !String(p.naam ?? '').trim() || !Array.isArray(p.ll) || p.ll.length !== 2 || !p.ll.every(Number.isFinite)) return null;
  return { id: String(p.id).slice(0, 40), naam: String(p.naam).trim().slice(0, 60), ll: [+p.ll[0], +p.ll[1]] };
}
// het pakket als tekst voor in de link: "#mee=…"
function maakMeeneemPakket({ schepen = [], plekken = [], reizen = [] }) {
  return pakB64(JSON.stringify({ v: 1, s: schepen.map(schoonSchip).filter(Boolean), p: plekken.map(schoonPlek).filter(Boolean), r: schoneReizen(reizen) }));
}
// terug uit de link; null als het geen geldig pakket is
function leesMeeneemPakket(tekst) {
  try {
    const o = JSON.parse(uitB64(tekst));
    if (o?.v !== 1) return null;
    const pak = { schepen: (o.s || []).map(schoonSchip).filter(Boolean).slice(0, 50), plekken: (o.p || []).map(schoonPlek).filter(Boolean).slice(0, 200), reizen: schoneReizen(o.r) };
    return pak.schepen.length || pak.plekken.length || pak.reizen.length ? pak : null;
  } catch { return null; }
}
// Samenvoegen met wat er in deze browser staat. Schepen op naam: hetzelfde schip wordt bijgewerkt (eigen id blijft), een nieuw
// komt erbij; plekken op id of op dezelfde plek; reizen krijgen de ids van hier en vervangen dezelfde reis. Alles wat meekomt
// staat daarna bij Mijn schepen.
function voegMeeneemPakketToe({ schepen, plekken, reizen }, pak, nieuwId) {
  const S2 = schepen.map(s => ({ ...s })), P2 = plekken.map(p => ({ ...p })), schipId = {}, plekId = {};
  let nieuweSchepen = 0, nieuwePlekken = 0;
  const zelfdePlek = (a, b) => Math.abs(a.ll[0] - b.ll[0]) < 1e-5 && Math.abs(a.ll[1] - b.ll[1]) < 1e-5;
  for (const p of pak.plekken) {
    const hier = P2.find(x => x.id === p.id) || P2.find(x => zelfdePlek(x, p));
    if (hier) { hier.naam = p.naam; hier.ll = p.ll; plekId[p.id] = hier.id; }
    else { P2.push({ ...p }); plekId[p.id] = p.id; nieuwePlekken++; }
  }
  const plek = id => plekId[id] ?? id;
  for (const s of pak.schepen) {
    const gegevens = Object.fromEntries(SCHIP_VELDEN.filter(k => k !== 'naam').map(k => [k, s[k]]));
    if (gegevens.thuis) gegevens.thuis = plek(gegevens.thuis);
    const hier = S2.find(x => zelfdeNaamK(x.naam, s.naam));
    if (hier) { Object.assign(hier, gegevens, { gebruikt: true, verborgen: false }); schipId[s.id] = hier.id; }
    else { const id = nieuwId(); S2.push({ id, naam: s.naam, ...gegevens, gebruikt: true }); schipId[s.id] = id; nieuweSchepen++; }
  }
  let R2 = reizen;
  for (const r of [...pak.reizen].reverse()) R2 = reizenMet(R2, { ...r, van: plek(r.van), naar: plek(r.naar), schip: schipId[r.schip] ?? null });
  return { schepen: S2, plekken: P2, reizen: R2, schipId, aantal: { schepen: pak.schepen.length, nieuweSchepen, plekken: pak.plekken.length, nieuwePlekken, reizen: pak.reizen.length } };
}
