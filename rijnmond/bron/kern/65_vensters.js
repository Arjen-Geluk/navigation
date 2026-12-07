// Werkwijze versie 1.1 (ONTWERP §6, besluit 06-12-2026): dag kiezen → tijdvak dag ± 1 dag → lijst van gunstige
// vertrekvensters van 30 minuten, elk met een eigen route; schuif per 15 minuten; brugregel (< 50 cm speling bij hoogwater).

const VENSTER = 30 * MIN, SCHUIFSTAP = 15 * MIN, BRUGGRENS = 0.5;
// schuif op het tabblad Reisplan (07-12-2026): per 30 minuten, tot 4 uur eerder of later
const VERSCHUIF = 30 * MIN, VERSCHUIF_MAX = 8;
// vaarwegen met minstens 1 m kielspeling worden niet apart vermeld (07-12-2026)
const KIELSPELING = 1;

// Tijdvak: van 00:00 de dag vóór de gekozen dag tot 24:00 de dag erna (lokale tijd)
function tijdvak(dag) {
  const d0 = middernacht(dag);   // dag: elk tijdstip op de gekozen dag
  return { dag: d0, van: middernacht(d0 - 6 * UUR), tot: middernacht(d0 + 54 * UUR) };
}

// Reeks routes over het tijdvak (stap 30 min). De pagina rekent dezelfde reeks in stukjes (met pauzes), zie vensterReeksStap.
function vensterReeks(net, omg, schip, van, naar, tv, stap = VENSTER) {
  const uit = [];
  for (let t = tv.van; t < tv.tot; t += stap) uit.push(vensterReeksStap(net, omg, schip, van, naar, t));
  return uit;
}
function vensterReeksStap(net, omg, schip, van, naar, t) {
  const r = rekenRoute(net, omg, schip, van, naar, t, { maxDuur: 2 * DAG });
  return r.fout ? { vertrek: t, band: 'rood', fout: r.fout } : { vertrek: t, aankomst: r.aankomst, reistijd: r.reistijd, band: band(r), route: r };
}

// Gunstige vensters uit een reeks: per getij (±3 uur) de vertrektijd met de kortste reistijd, verfijnd op 15 min.
// Een venster is 30 min breed: [vertrek, vertrek + 30 min]. Elk venster heeft zijn eigen route.
function gunstigeVensters(net, omg, schip, van, naar, reeks, { omgeving = 3 * UUR, factor = 1.5 } = {}) {
  const ok = reeks.filter(x => x.route);
  if (!ok.length) return [];
  const kandidaten = ok.filter(x => !ok.some(y => y !== x && Math.abs(y.vertrek - x.vertrek) <= omgeving &&
    (y.reistijd < x.reistijd || (y.reistijd === x.reistijd && y.vertrek < x.vertrek))));
  const vensters = [];
  for (const k of kandidaten) {
    // verfijnen: 15 min eerder of later kan beter zijn
    let beste = k;
    for (const dt of [-SCHUIFSTAP, SCHUIFSTAP]) {
      const r = rekenRoute(net, omg, schip, van, naar, k.vertrek + dt, { maxDuur: 2 * DAG });
      if (!r.fout && r.reistijd < beste.reistijd) beste = { vertrek: r.vertrek, aankomst: r.aankomst, reistijd: r.reistijd, band: band(r), route: r };
    }
    vensters.push(beste);
  }
  const snelst = Math.min(...vensters.map(v => v.reistijd));
  return vensters.filter(v => v.reistijd <= snelst * factor).sort((a, b) => a.vertrek - b.vertrek).map(v => ({
    van: v.vertrek, tot: v.vertrek + VENSTER, vertrek: v.vertrek, aankomst: v.aankomst, reistijd: v.reistijd, route: v.route,
    band: v.reistijd > snelst * 1.15 && v.band === 'groen' ? 'oranje' : v.band, beste: v.reistijd === snelst,
    via: v.route.trajecten.filter(t => t.afst > 1500).map(t => t.naam), donker: v.route.trajecten.some(t => t.donker)
  }));
}
// alles in één keer (tests en Node)
function vertrekVensters(net, omg, schip, van, naar, dag) {
  const tv = tijdvak(dag), reeks = vensterReeks(net, omg, schip, van, naar, tv);
  return { tijdvak: tv, reeks, vensters: gunstigeVensters(net, omg, schip, van, naar, reeks) };
}

// Schuif: route bij vertrek = venster + n × 15 min
const schuifRoute = (net, omg, schip, van, naar, basis, n) => rekenRoute(net, omg, schip, van, naar, basis + n * SCHUIFSTAP, { maxDuur: 2 * DAG });

// Brugregel: een brug wordt vermeld als er een opening nodig is (of wachten op lager water, of gegevens onbekend), of als de
// speling bij het hoogste water in het tijdvak kleiner is dan 50 cm. Speling = onderkant − waterstand − doorvaarthoogte.
function hoogwaterBijBrug(net, omg, k, tv) {
  omg._hwBrug ||= new Map();
  const sleutel = `${k.id}|${tv.van}|${tv.tot}`;
  if (omg._hwBrug.has(sleutel)) return omg._hwBrug.get(sleutel);
  let max = null;
  for (let t = tv.van; t <= tv.tot; t += STAP) { const w = waterOp(net, omg, k, t); if (w && (!max || w.h > max.h)) max = { ...w, t }; }
  omg._hwBrug.set(sleutel, max); return max;
}
function brugRegel(net, omg, schip, g, tv) {
  if (g.soort === 'diepte') return g.status === 'past' && g.ruimte >= KIELSPELING ? { tonen: false, reden: 'diep' } : { tonen: true };
  if (g.soort !== 'brug') return { tonen: true };
  if (g.status === 'sluis') return { tonen: false, reden: 'sluis' };   // brug over een sluishoofd: gaat open met de schutting (staat bij de sluis)
  const k = net.kunstwerken.find(x => x.id === g.id), hRef = k?.hDicht ?? k?.hVast;
  const hw = k && hRef != null && g.status !== 'onbekend' ? hoogwaterBijBrug(net, omg, k, tv) : null;
  const speling = hw ? hRef - hw.h - schip.hoogte : null;
  // past de brug niet bij hoogwater: het tijdsvenster waarin de vaste doorvaarthoogte genoeg is, rond de passage
  const marge = schip.speling || 0;
  const venster = speling != null && speling < marge ? passageVenster(net, omg, k, schip, g.tAan) : null;
  const extra = speling != null ? { spelingHW: speling, hw, venster } : {};
  if (['opening', 'getij', 'onbekend'].includes(g.status)) return { tonen: true, reden: g.status, ...extra };
  if (speling == null) return { tonen: true, reden: 'onbekend' };
  return { tonen: speling < BRUGGRENS + marge, reden: speling < BRUGGRENS + marge ? 'krap' : null, ...extra };
}
// Tijdsvenster waarin een brug zonder opening te passeren is (vrije hoogte ≥ doorvaarthoogte): het venster waar t in valt,
// anders het eerstvolgende (hoogstens 18 uur vooruit). { van, tot } of null; van/tot zijn begrensd op ±18 uur rond t.
function passageVenster(net, omg, k, schip, t) {
  const hRef = k.hDicht ?? k.hVast, H = schip.hoogte + (schip.speling || 0), past = x => { const w = waterOp(net, omg, k, x); return w ? hRef - w.h >= H : null; };
  const t0 = Math.round(t / STAP) * STAP, grens = 18 * UUR;
  let a = null;
  for (let x = t0; x <= t0 + grens; x += STAP) { const p = past(x); if (p === null) return null; if (p) { a = x; break; } }
  if (a == null) return null;
  let van = a; if (a === t0) while (van - STAP >= t0 - grens && past(van - STAP)) van -= STAP;
  let tot = a; while (tot + STAP <= a + grens && past(tot + STAP)) tot += STAP;
  return { van, tot };
}
// gebeurtenissen van een route met de brugregel erbij
function relevanteGebeurtenissen(net, omg, schip, route, tv) {
  const uit = [], weg = [];
  for (const g of route.gebeurtenissen) { const b = brugRegel(net, omg, schip, g, tv); (b.tonen ? uit : weg).push({ ...g, regel: b }); }
  return { tonen: uit, verborgen: weg };
}

// Havenlijst gefilterd op de lengte van het schip (ONTWERP §4, 06-12-2026).
// Bekende maximale lengte: lengte ≤ max. Onbekend: jachthavens tot 20 m (aanname), overige havens en ligplaatsen altijd (zelf controleren).
const JACHTHAVEN_TOT = 20;
function havenPast(h, lengte) {
  if (!lengte) return true;
  if (h.maxL) return lengte <= h.maxL;
  return h.soort === 'jachthaven' ? lengte <= JACHTHAVEN_TOT : true;
}
