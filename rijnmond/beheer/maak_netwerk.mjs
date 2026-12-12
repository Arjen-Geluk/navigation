// Maakt het rekennetwerk van de vertrektool uit de ruwe VIN-gegevens (data/ruw/vin_*.json, zie haal_vin.mjs)
// en de rekenpunten van het RWS-model (gegevens/rmm_punten.json, zie haal_rmm_punten.mjs).
//
//   node beheer/maak_netwerk.mjs      schrijft gegevens/netwerk.json
//
// Opbouw:
//  - knopen: begin- en eindpunten van de vaarwegvakken (fairway) uit VIN; een vak dat midden op een ander vak
//    uitkomt, knipt dat andere vak daar in tweeën. Punten binnen 30 m worden één knoop.
//  - takken: stukken vaarweg tussen knopen, met lengte (m) en vereenvoudigde lijn.
//  - kunstwerken: bruggen (per doorvaartopening op die vaarweg) en sluizen, geplaatst op hun tak (op afstand vanaf het begin).
//  - stroompunten: elke ~250 m langs een tak het dichtstbijzijnde rekenpunt van het RWS-model met de richting
//    (+1 of −1: zelfde of tegengestelde richting als oplopende rivierkilometer, en de cosinus van de hoek).
//  - bodem: in de Biesbosch de bodemhoogte (NAP) uit de VIN-vaarwegdiepte.
import { readFileSync, writeFileSync } from 'node:fs';

// --nederland: heel Nederland (data/ruw/nederland/, zie haal_vin.mjs --nederland) zonder de vaarwegen op zee; uit gegevens/netwerk_nederland.json
const NEDERLAND = process.argv.includes('--nederland');
const ZEE = /Voorzorgsgebied|\bVSS\b|Vrije Sch|Vrijje|Two way Route|DW [Rr]oute|Junction|IJgeul|Oostgat|Noordzee(?!haven|kanaal)|NCP\b|Noord Hinder|Rijnveld|Helmveld|Bruine Bank|Schouwenbank|Eurogeul/i;
const lees = s => JSON.parse(readFileSync(new URL(NEDERLAND ? `../data/ruw/nederland/vin_${s}.json` : `../data/ruw/vin_${s}.json`, import.meta.url), 'utf8'));
const ruw = Object.fromEntries(['fairway', 'bridge', 'opening', 'lock', 'chamber', 'operatingtimes', 'radiocallinpoint', 'touristharbour', 'vinharbour', 'berth',
  'fairwaydepth', 'administration', 'vtssector'].map(s => { try { return [s, lees(s)]; } catch { return [s, { objecten: [] }]; } }));
const rmm = JSON.parse(readFileSync(new URL('../gegevens/rmm_punten.json', import.meta.url), 'utf8'));
if (NEDERLAND) ruw.fairway.objecten = ruw.fairway.objecten.filter(f => !ZEE.test(f.Name || ''));   // zeevaarwegen (VSS, voorzorgsgebieden, zeeroutes) horen niet in het netwerk

// ---- vlakke coördinaten (m) rond 51,9 N ----
const LAT0 = 51.9, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 110574;
const xy = ([lo, la]) => [lo * KX, la * KY];
const ll = ([x, y]) => [+(x / KX).toFixed(6), +(y / KY).toFixed(6)];
const coords = g => [...g.matchAll(/(-?\d+\.\d+) (-?\d+\.\d+)/g)].map(m => [+m[1], +m[2]]);
const afst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function projectie(p, a, b) {   // op lijnstuk a-b: [afstand, fractie, punt]
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const f = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  const q = [a[0] + f * dx, a[1] + f * dy]; return [afst(p, q), f, q];
}
function opLijn(p, lijn) {     // dichtstbijzijnde punt op een polylijn: { d, s (afstand langs de lijn), i, q }
  let best = { d: Infinity }, s = 0;
  for (let i = 0; i < lijn.length - 1; i++) {
    const l = afst(lijn[i], lijn[i + 1]), [d, f, q] = projectie(p, lijn[i], lijn[i + 1]);
    if (d < best.d) best = { d, s: s + f * l, i, q }; s += l;
  }
  return best;
}
const lengte = lijn => lijn.slice(1).reduce((s, p, i) => s + afst(lijn[i], p), 0);
function puntOp(lijn, s) { for (let i = 0; i < lijn.length - 1; i++) { const l = afst(lijn[i], lijn[i + 1]); if (s <= l || i === lijn.length - 2) { const f = l ? Math.min(1, s / l) : 0; return [lijn[i][0] + f * (lijn[i + 1][0] - lijn[i][0]), lijn[i][1] + f * (lijn[i + 1][1] - lijn[i][1])]; } s -= l; } return lijn[lijn.length - 1]; }
function richtingOp(lijn, s) { const a = puntOp(lijn, Math.max(0, s - 30)), b = puntOp(lijn, s + 30); const l = afst(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
function vereenvoudig(lijn, tol = 6) {   // Douglas-Peucker
  if (lijn.length < 3) return lijn;
  let max = 0, k = 0; for (let i = 1; i < lijn.length - 1; i++) { const d = projectie(lijn[i], lijn[0], lijn[lijn.length - 1])[0]; if (d > max) { max = d; k = i; } }
  return max > tol ? [...vereenvoudig(lijn.slice(0, k + 1), tol).slice(0, -1), ...vereenvoudig(lijn.slice(k), tol)] : [lijn[0], lijn[lijn.length - 1]];
}

// ---- vaarwegvakken ----
const vakken = ruw.fairway.objecten.map(f => ({ id: f.Id, naam: f.Name, route: f.RouteId, km0: f.RouteKmBegin, km1: f.RouteKmEnd, lijn: coords(f.Geometry).map(xy) }))
  .filter(v => v.lijn.length >= 2 && lengte(v.lijn) > 1);
const vakVan = new Map(vakken.map(v => [v.id, v]));

// knippunten: eindpunt van vak A op (het midden van) vak B
const knip = new Map(vakken.map(v => [v.id, new Set([0, lengte(v.lijn)])]));
const verbindingen = [];   // korte verbindingsstukjes tussen een eindpunt en het punt op het andere vak
for (const a of vakken) for (const e of [a.lijn[0], a.lijn[a.lijn.length - 1]]) {
  for (const b of vakken) {
    if (b === a) continue;
    const p = opLijn(e, b.lijn); if (p.d > 50) continue;
    const L = lengte(b.lijn);
    if (p.s > 30 && p.s < L - 30) { knip.get(b.id).add(p.s); if (p.d > 2) verbindingen.push([e, p.q]); }
    else if (p.d > 30 && p.d <= 50) verbindingen.push([e, p.s <= 30 ? b.lijn[0] : b.lijn[b.lijn.length - 1]]);
  }
}
// takken maken
const stukken = [];
for (const v of vakken) {
  const sn = [...knip.get(v.id)].sort((a, b) => a - b).filter((s, i, A) => i === 0 || s - A[i - 1] > 5);
  for (let i = 0; i < sn.length - 1; i++) {
    const s0 = sn[i], s1 = sn[i + 1], lijn = [puntOp(v.lijn, s0)];
    let s = 0; for (let j = 0; j < v.lijn.length - 1; j++) { s += afst(v.lijn[j], v.lijn[j + 1]); if (s > s0 + 0.5 && s < s1 - 0.5) lijn.push(v.lijn[j + 1]); }
    lijn.push(puntOp(v.lijn, s1));
    stukken.push({ vak: v.id, s0, s1, lijn });
  }
}
for (const [a, b] of verbindingen) stukken.push({ vak: null, s0: 0, s1: afst(a, b), lijn: [a, b] });
// Oversteken over open water die in VIN ontbreken (besluit Arjen 08-12-2026). Uit de Leuvehaven loopt het enige VIN-vak
// onder het vaste noordelijke deel van de Erasmusbrug door (12,5 m); de rivier tussen Erasmusbrug en Willemsbrug is open
// water, dus een schip met staande mast steekt over naar de Koningshaven en gaat door de beweegbare Erasmusbrug Zuid.
const OVERSTEKEN = [
  { naam: 'Nieuwe Maas', van: [4.48616, 51.910335], naar: [4.492705, 51.909863] }   // monding Leuvehaven → monding Koningshaven
];
for (const o of OVERSTEKEN) { const a = xy(o.van), b = xy(o.naar); stukken.push({ vak: null, naam: o.naam, s0: 0, s1: afst(a, b), lijn: [a, b] }); }

// knopen: eindpunten binnen 30 m samenvoegen (raster van 30 m)
const knopen = [], raster = new Map();
function knoop(p) {
  const gx = Math.floor(p[0] / 30), gy = Math.floor(p[1] / 30);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const k of raster.get(`${gx + dx},${gy + dy}`) || []) if (afst(knopen[k].p, p) <= 30) return k;
  const k = knopen.length; knopen.push({ p }); const key = `${gx},${gy}`; (raster.get(key) || raster.set(key, []).get(key)).push(k); return k;
}
let takken = stukken.map(st => ({ ...st, a: knoop(st.lijn[0]), b: knoop(st.lijn[st.lijn.length - 1]), L: lengte(st.lijn) }))
  .filter(t => t.a !== t.b || t.L > 60);

// ---- kunstwerken ----
const ot = new Map(ruw.operatingtimes.objecten.map(o => [o.Id, o]));
const vhf = new Map(); for (const r of ruw.radiocallinpoint.objecten) if (r.ParentId) vhf.set(r.ParentId, [...new Set([...(vhf.get(r.ParentId) || []), ...(r.VhfChannels || [])])]);
const beheerder = new Map(ruw.administration.objecten.map(a => [a.Id, a.Name]));
function plaatsOpVak(p, vakId) {   // tak en afstand vanaf het begin van de tak
  let best = null;
  for (let ti = 0; ti < takken.length; ti++) {
    const t = takken[ti]; if (vakId != null && t.vak !== vakId) continue;
    const q = opLijn(p, t.lijn); if (!best || q.d < best.d) best = { tak: ti, s: q.s, d: q.d };
  }
  return best;
}
const BEWEEGBAAR = t => t && t !== 'VST';
const binnen = (plek) => ({ ...plek, s: Math.max(1, Math.min(takken[plek.tak].L - 1, plek.s)) });
const kunstwerken = [];
const openingen = ruw.opening.objecten;
for (const b of ruw.bridge.objecten) {
  const ops = openingen.filter(o => o.ParentId === b.Id);
  const perVak = new Map(); for (const o of ops) (perVak.get(o.FairwayId) || perVak.set(o.FairwayId, []).get(o.FairwayId)).push(o);
  if (!perVak.size) perVak.set(b.FairwayId, []);
  for (const [vakId, groep] of perVak) {
    if (!vakVan.has(vakId)) continue;
    const pt = xy(coords(groep[0]?.Geometry || b.Geometry)[0]); let plek = plaatsOpVak(pt, vakId);
    if (!plek || plek.d > 200) continue; plek = binnen(plek);
    const vast = groep.filter(o => !BEWEEGBAAR(o.Type)), beweeg = groep.filter(o => BEWEEGBAAR(o.Type));
    const hoogste = l => l.length ? Math.max(...l.map(o => o.HeightClosed ?? -99)) : null;
    const hDicht = hoogste(groep);
    kunstwerken.push({
      soort: 'brug', id: `b${b.Id}${perVak.size > 1 ? '_' + vakId : ''}`, vin: b.Id, naam: b.Name.replace(/\s+/g, ' ').trim(), plaats: b.City || '',
      tak: plek.tak, s: Math.round(plek.s), ll: ll(pt),
      ref: b.Referencelevel || null,                           // NAP of KP (kanaalpeil); bij onbekend: null
      mhw: b.MhwOffset ?? null,
      hVast: hoogste(vast),                                    // hoogste vaste opening, onderkant t.o.v. ref (m); null = geen
      hDicht: hDicht != null && hDicht > -99 ? hDicht : null,  // hoogste onderkant gesloten (ook beweegbaar dicht)
      beweegbaar: !!(b.CanOpen && beweeg.length),
      hOpen: beweeg.some(o => o.HeightOpened == null) ? null : (beweeg.length ? Math.max(...beweeg.map(o => o.HeightOpened)) : null),   // null = onbeperkt
      openingen: groep.map(o => ({ type: o.Type, h: o.HeightClosed ?? null, b: o.Width ?? null })),
      bt: b.OperatingTimesId ?? null, tel: b.PhoneNumber || null, vhf: vhf.get(b.Id) || [], beheerder: beheerder.get(b.AdministrationId) || null,
      opAfstand: !!b.IsRemoteControlled
    });
  }
}
for (const l of ruw.lock.objecten) {
  const ring = coords(l.Geometry).map(xy), c = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  let plek = plaatsOpVak(c, vakVan.has(l.FairwayId) ? l.FairwayId : null);
  if (!plek || plek.d > 400) continue; plek = binnen(plek);
  const kolken = ruw.chamber.objecten.filter(k => k.ParentId === l.Id).map(k => ({ naam: k.Name, l: k.Length ?? null, b: k.Width ?? k.GateWidth ?? null, note: k.Note || '' }));
  kunstwerken.push({ soort: 'sluis', id: `s${l.Id}`, vin: l.Id, naam: l.Name, plaats: l.City || '', tak: plek.tak, s: Math.round(plek.s), ll: ll(c),
    bt: l.OperatingTimesId ?? null, tel: l.PhoneNumber || null, vhf: vhf.get(l.Id) || [], beheerder: beheerder.get(l.AdministrationId) || null,
    kolken, refBeBu: l.ReferenceLevelBeBu || null, refBoBi: l.ReferenceLevelBoBi || null });
}

// ---- bedientijden (alleen de gebruikte) ----
const tijdVan = ms => { const m = Math.round((ms - 946681200000) / 60000); return Math.max(0, Math.min(1440, m)); };   // minuten na middernacht (lokale tijd)
const bedientijden = {};
for (const k of kunstwerken) if (k.bt && ot.has(k.bt)) {
  const o = ot.get(k.bt);
  bedientijden[k.bt] = { naam: o.Name, note: o.Note || '', perioden: (o.OperatingPeriods || []).map(p => ({ van: p.Start, tot: p.End, note: p.Note || '',
    regels: (p.OperatingRules || []).map(r => ({ van: tijdVan(r.From), tot: tijdVan(r.To) || 1440, dagen: [r.IsSunday, r.IsMonday, r.IsTuesday, r.IsWednesday, r.IsThursday, r.IsFriday, r.IsSaturday].map(x => x ? 1 : 0).join(''),
      feest: r.IsHoliday ? 1 : 0, advies: r.Recommendation || null, note: r.Note || '' })) })) };
}

// ---- stroompunten van het RWS-model ----
// Id's: CODE_km, en waar de rivier in geulen is verdeeld CODE_km_l / _m / _r (Hollandsch Diep, Haringvliet) of _N / _Z (Maas bij Linne).
// Elke geul is een eigen reeks; waar hij begint of eindigt sluit hij aan op de reeks zonder letter.
const RP = rmm.punten.map(p => { const m = p.id.match(/^(.*?)_(\d+(?:\.\d+)?)(?:_([lmrNZ]))?$/); return { ...p, water: p.naam.replace(/ km.*$/, ''), code: m ? m[1] + (m[3] ? '_' + m[3] : '') : p.id, hoofd: m ? m[1] : p.id, geul: m?.[3] || null, km: m ? +m[2] : 0, xy: xy([p.lon, p.lat]) }; });
const perCode = new Map(); for (const p of RP) (perCode.get(p.code) || perCode.set(p.code, new Map()).get(p.code)).set(p.km, p);
const opKm = (p, km) => {   // het volgende of vorige punt: in dezelfde geul, anders de rivier zonder geulen of (bij een splitsing) alle geulen
  const eigen = perCode.get(p.code).get(km); if (eigen) return [eigen];
  if (p.geul) return [perCode.get(p.hoofd)?.get(km)].filter(Boolean);
  return ['l', 'm', 'r', 'N', 'Z'].map(g => perCode.get(`${p.code}_${g}`)?.get(km)).filter(Boolean);
};
for (const p of RP) {   // richting van oplopende km
  const n = opKm(p, p.km + 1)[0], v = opKm(p, p.km - 1)[0];
  const [a, b] = n ? [p.xy, n.xy] : v ? [v.xy, p.xy] : [p.xy, p.xy]; const l = afst(a, b) || 1;
  p.dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
// Een tak krijgt alleen stroom als hij op de rivieras van het model ligt: binnen 300 m van het lijnstuk tussen twee
// opeenvolgende rekenpunten van dezelfde vaarweg en ongeveer evenwijdig. Op breed water (Hollandsch Diep, Haringvliet) ligt de vaargeul
// verder van die as: heet het rekenpunt naar hetzelfde water, dan mag het tot 1000 m.
const asStukken = [];
for (const p of RP) for (const n of opKm(p, p.km + 1)) asStukken.push([p, n]);
// Stil zijwater (besluit Arjen 12-12-2026): havens, voorhavens en sluizen, kanalen, plassen, dode armen en zijrivieren liggen vaak
// vlak naast en evenwijdig aan een rivier, maar daar staat de stroom van die rivier niet. Ze krijgen alleen stroom van een
// rekenpunt dat in dat water zelf ligt (zelfde naam, zoals de Waalhaven of het Hartelkanaal).
const STIL = /haven|havens|sluis|sluizen|toeloop|toeleiding|kanaal|vaart|plas\b|singel|werf|papier|beton|dutch harbour|gouden ham|hatenboer|doncker nack|oude bassin|dieze|oude ijssel|^roer$|ganzendiep|reevediep|rivierarm|^dode |oude maasje|vossegat|buizengat|spiegelwaal|^de wacht|mallegat|krabbegeul|rosandepolder|brielse meer|middenplaat|eiland van maurik/i;
const WEL_STROOM = /^Koningshaven$|^Hartelsluis$|Stuwkanaal|^Bijlandsch Kanaal|^Yangtzehaven$|^Pannerdensch Kanaal$/i;   // rivierarm, open verbinding of de rivier bij een stuw
const kaal = n => n.toLowerCase().replace(/prinses /g, 'pr').replace(/[^a-z0-9]/g, '').replace(/(.)\1/g, '$1');
const isStil = naam => STIL.test(naam) && !WEL_STROOM.test(naam);
function stroomPunt(p, r, naam) {   // beste rekenpunt voor plek p met vaarrichting r: [index, cos] of null
  let best = null; const stil = isStil(naam), nk = kaal(naam), woorden = ` ${naam.toLowerCase().replace('neder-rijn', 'nederrijn').replace(/[^a-z0-9]+/g, ' ')} `;
  for (const [a, b] of asStukken) {
    if (stil && !(STIL.test(a.water) && !/voorhaven|sluis/i.test(naam) && nk.includes(kaal(a.water)))) continue;
    const [d0, f] = projectie(p, a.xy, b.xy); if (d0 > 300 && !(d0 <= 1000 && !stil && woorden.includes(` ${a.water.toLowerCase()} `))) continue;
    const d = d0 > 300 ? d0 + 1000 : d0;   // een punt binnen 300 m gaat altijd voor
    const q = f < 0.5 ? a : b, c = r[0] * q.dir[0] + r[1] * q.dir[1];
    if (Math.abs(c) < 0.5) continue;
    if (!best || d < best.d) best = { i: RP.indexOf(q), c, d };
  }
  return best ? [best.i, +best.c.toFixed(2)] : null;
}
const takNaam = t => t.naam || (t.vak != null ? vakVan.get(t.vak)?.naam : null) || 'verbinding';
for (const t of takken) {
  const n = Math.max(1, Math.round(t.L / 250)); t.stroom = [];
  for (let k = 0; k < n; k++) { const s = (k + 0.5) * t.L / n; const sp = stroomPunt(puntOp(t.lijn, s), richtingOp(t.lijn, s), takNaam(t)); t.stroom.push(sp ? sp : 0); }
}
// In een haarspeldbocht snijdt de as van het model de bocht af en lijkt een vak tegen de rivier in te lopen: zo'n vak (schuin, en
// met een ander teken dan de rest van dezelfde rivier op die tak) wordt leeggemaakt en hieronder gevuld uit de buren.
for (const t of takken) {
  const som = new Map(); for (const e of t.stroom) if (e) som.set(RP[e[0]].hoofd, (som.get(RP[e[0]].hoofd) || 0) + Math.sign(e[1]));
  t.stroom = t.stroom.map(e => e && Math.abs(e[1]) < 0.6 && Math.sign(e[1]) * som.get(RP[e[0]].hoofd) < 0 ? 0 : e);
}
// Gaten op doorlopende vaarwegen dichten (vraag Arjen 12-12-2026): in een scherpe bocht, bij een splitsing, waar de as van het model
// meer dan 300 m van de vaargeul ligt of waar twee modellen op elkaar aansluiten, vindt een vak geen rekenpunt. Ligt er aan beide
// kanten wel stroom, dan krijgt het vak het dichtstbijzijnde rekenpunt van de buren. Een los eind (aan één kant stroom) blijft leeg,
// behalve de laatste 300 m tot een knoop. Nooit in stil zijwater. Aan een monding telt het teken van het eigen water, niet dat van de
// andere rivier (die stroomt er dwars op).
const GAT_MAX = 3000, GAT_VREEMD = 750, EIND_MAX = 300;
const perKnoop = new Map(); for (const t of takken) for (const k of new Set([t.a, t.b])) (perKnoop.get(k) || perKnoop.set(k, []).get(k)).push(t);
const om = (e, teken) => [e[0], teken * e[1]];
// rekenpunt van een buurtak bij knoop k, met het teken voor een vaart die bij k de tak t in gaat (positief = van a naar b)
function buurStroom(t, k, aanBegin) {
  const r = richtingOp(t.lijn, aanBegin ? 0 : t.L); let best = null;
  for (const u of perKnoop.get(k)) {
    if (u === t || isStil(takNaam(u)) || !u.stroom.length) continue;
    const bijA = u.a === k, e = bijA ? u.stroom[0] : u.stroom[u.stroom.length - 1]; if (!e) continue;
    const q = richtingOp(u.lijn, bijA ? 0 : u.L), recht = Math.abs(r[0] * q[0] + r[1] * q[1]) + (takNaam(u) === takNaam(t) ? 1 : 0);
    if (!best || recht > best.recht) best = { recht, zelfde: takNaam(u) === takNaam(t), e: om(e, bijA === aanBegin ? -1 : 1) };   // allebei vanaf k (of allebei naar k): omgekeerd
  }
  return best;
}
// loopt de vaarweg vanaf knoop k door, over vakken zonder stroom, tot een vak met stroom binnen rest meter?
function looptDoor(k, van, rest, naam) {
  const rij = [[k, van, rest]], gezien = new Set([van]);
  while (rij.length) {
    const [q, , m] = rij.shift();
    for (const u of perKnoop.get(q)) {
      if (gezien.has(u) || takNaam(u) !== naam) continue; gezien.add(u);
      const van0 = u.a === q ? u.stroom : [...u.stroom].reverse(), leeg = van0.findIndex(Boolean), L = (leeg < 0 ? van0.length : leeg) * u.L / van0.length;
      if (L > m) continue; if (leeg >= 0) return true;
      rij.push([u.a === q ? u.b : u.a, u, m - L]);
    }
  }
  return false;
}
const gevuld = new Map(), botst = [];
for (let ronde = 0, klaar = false; !klaar && ronde < 20; ronde++) {
  klaar = true;
  for (const t of takken) {
    if (isStil(takNaam(t)) || t.stroom.every(Boolean)) continue;
    const n = t.stroom.length, vak = t.L / n;
    for (let i = 0; i < n; i++) {
      if (t.stroom[i]) continue;
      let j = i; while (j + 1 < n && !t.stroom[j + 1]) j++;
      const vb = i > 0 ? { e: t.stroom[i - 1], zelfde: true } : buurStroom(t, t.a, true), nb = j < n - 1 ? { e: t.stroom[j + 1], zelfde: true } : buurStroom(t, t.b, false), m = (j - i + 1) * vak;
      let voor = vb?.e, na = nb?.e;
      if (voor && na && Math.sign(voor[1]) !== Math.sign(na[1]) && vb.zelfde !== nb.zelfde) { if (vb.zelfde) na = voor; else voor = na; }
      const zet = (k, e) => { t.stroom[k] = e; gevuld.set(takNaam(t), (gevuld.get(takNaam(t)) || 0) + vak); klaar = false; };
      if (voor && na) {
        if (Math.sign(voor[1]) !== Math.sign(na[1])) botst.push(`${takNaam(t)} (${Math.round(m)} m)`);
        else if (m <= (vb.zelfde || nb.zelfde ? GAT_MAX : GAT_VREEMD)) for (let k = i; k <= j; k++) zet(k, k - i <= j - k ? voor : na);
      } else if ((voor || na) && ((n > 1 && m <= EIND_MAX && (voor ? i > 0 : j < n - 1)) || ((voor ? vb : nb).zelfde && m <= GAT_MAX && looptDoor(voor ? t.b : t.a, t, GAT_MAX - m, takNaam(t))))) for (let k = i; k <= j; k++) zet(k, voor || na);
      i = j;
    }
  }
}
console.log('gaten gedicht (km): ' + [...gevuld].sort((a, b) => b[1] - a[1]).map(([n, m]) => `${n} ${(m / 1000).toFixed(1)}`).join(', '));
if (botst.length) console.log('niet gedicht, stroom van twee kanten botst: ' + [...new Set(botst)].join(', '));
for (const t of takken) if (t.stroom.every(x => x === 0)) t.stroom = [];

// ---- bodem in de Biesbosch (alleen daar telt diepgang mee) ----
const BIESBOSCH = [[4.70, 51.70], [4.93, 51.70], [4.93, 51.805], [4.70, 51.805]];
const inBiesbosch = ([lo, la]) => lo > 4.70 && lo < 4.93 && la > 51.70 && la < 51.805;
// vaarwegen in het Biesbosch-vlak waar altijd voldoende water staat: geen dieptetoets (besluit Arjen 08-12-2026)
const ALTIJD_DIEP = new Set(['Amer']);
const routeVak = new Map(); for (const v of vakken) (routeVak.get(v.route) || routeVak.set(v.route, []).get(v.route)).push(v);
for (const d of ruw.fairwaydepth.objecten) {
  if (d.ReferenceLevel !== 'NAP' || d.MinimalDepthUpperLimit == null) continue;
  const lijn = coords(d.Geometry); if (!lijn.some(inBiesbosch)) continue;
  for (const t of takken) {
    const v = vakVan.get(t.vak); if (!v || v.route !== d.RouteId || ALTIJD_DIEP.has(v.naam)) continue;
    const mid = ll(puntOp(t.lijn, t.L / 2)); if (!inBiesbosch(mid)) continue;
    // overlap in routekilometers
    const [a0, a1] = [Math.min(v.km0, v.km1), Math.max(v.km0, v.km1)], [d0, d1] = [Math.min(d.RouteKmBegin, d.RouteKmEnd), Math.max(d.RouteKmBegin, d.RouteKmEnd)];
    if (a1 < d0 || a0 > d1) continue;
    t.bodem = Math.max(t.bodem ?? -99, d.MinimalDepthUpperLimit);   // ondiepste bodem (m NAP)
  }
}

// ---- marifoonsectoren (VTS): uit te luisteren kanaal per tak ----
const inPoly = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const vts = ruw.vtssector.objecten.map(v => ({ naam: v.Name, kanaal: v.VhfChannel, ring: coords(v.Geometry).map(xy) }));
for (const t of takken) { const m = puntOp(t.lijn, t.L / 2); const k = vts.findIndex(v => inPoly(m, v.ring)); if (k >= 0) t.vts = k; }

// ---- rekenpunt voor de waterstand: bruggen t.o.v. NAP (binnen 2 km) en ondiepe takken in de Biesbosch (binnen 3 km) ----
const dichtstbij = (p, max) => { let bi = null, bd = max; RP.forEach((q, i) => { const d = afst(q.xy, p); if (d < bd) { bd = d; bi = i; } }); return bi; };
for (const k of kunstwerken) if (k.soort === 'brug' && k.ref === 'NAP') { const i = dichtstbij(xy(k.ll), 2000); if (i != null) k.rmmH = i; }
for (const t of takken) if (t.bodem != null) { const i = dichtstbij(puntOp(t.lijn, t.L / 2), 3000); if (i != null) t.rmmH = i; }
const rmmWater = [...new Set([...kunstwerken.map(k => k.rmmH), ...takken.map(t => t.rmmH)].filter(i => i != null))].sort((a, b) => a - b);

// ---- stuwen: knoop waar een bovenstrooms en een benedenstrooms stuwkanaal samenkomen (de stuw zelf).
// Aanname: de stuw is dicht (normale afvoer); doorvaren gaat via de sluis. De rekenkern vaart niet door deze knopen.
const stuwen = [];
knopen.forEach((k, i) => { const namen = takken.filter(t => t.a === i || t.b === i).map(t => vakVan.get(t.vak)?.naam || '');
  if (namen.some(n => /^Bovenstrooms Stuwkanaal/i.test(n)) && namen.some(n => /^Benedenstrooms Stuwkanaal/i.test(n))) stuwen.push(i); });

// havens, jachthavens en ligplaatsen (VIN, met de maximale lengte uit OpenStreetMap) zijn vervallen (besluit Arjen
// 08-12-2026): bestemmingen zijn de poorten, de plaatsen (gegevens/plaatsen.json) en punten op de kaart.

// ---- uitvoer ----
const uit = {
  formaat: 'rijnmond-netwerk/1',
  gemaakt: new Date().toISOString(),
  bron: { vin: { geogeneratie: ruw.fairway.geogeneratie, publicatie: ruw.fairway.publicatie, opgehaald: ruw.fairway.opgehaald },
    rmm: { run: rmm.run, opgehaald: rmm.opgehaald, aantal: rmm.aantal } },
  knopen: knopen.map(k => ll(k.p)),
  takken: takken.map(t => ({ a: t.a, b: t.b, L: Math.round(t.L), vak: t.vak, naam: t.naam || vakVan.get(t.vak)?.naam || 'verbinding',
    lijn: vereenvoudig(t.lijn).map(ll), stroom: t.stroom, ...(t.bodem != null ? { bodem: t.bodem } : {}), ...(t.vts != null ? { vts: t.vts } : {}), ...(t.rmmH != null ? { rmmH: t.rmmH } : {}) })),
  kunstwerken, bedientijden,
  rmm: RP.map(p => ({ id: p.id, naam: p.naam, ll: [p.lon, p.lat] })), rmmWater,
  stuwen, biesbosch: BIESBOSCH, vts: vts.map(v => ({ naam: v.naam, kanaal: v.kanaal }))
};
writeFileSync(new URL(NEDERLAND ? '../gegevens/netwerk_nederland.json' : '../gegevens/netwerk.json', import.meta.url), JSON.stringify(uit));
const kb = (JSON.stringify(uit).length / 1024).toFixed(0);
console.log(`stuwen ${stuwen.length} · knopen ${uit.knopen.length}, takken ${uit.takken.length}, bruggen ${kunstwerken.filter(k => k.soort === 'brug').length}, sluizen ${kunstwerken.filter(k => k.soort === 'sluis').length},`
  + ` bedientijden ${Object.keys(bedientijden).length}, takken met stroom ${uit.takken.filter(t => t.stroom.length).length}, met bodem ${uit.takken.filter(t => t.bodem != null).length} · ${kb} kB`);
