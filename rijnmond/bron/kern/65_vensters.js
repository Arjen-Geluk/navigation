// Werkwijze versie 1.1 (ONTWERP §6, besluit 06-12-2026): dag kiezen → tijdvak dag ± 1 dag → lijst van gunstige
// vertrekvensters van 30 minuten, elk met een eigen route; schuif per 15 minuten; brugregel (< 50 cm speling bij hoogwater).

const VENSTER = 30 * MIN, SCHUIFSTAP = 15 * MIN, BRUGGRENS = 0.5;
// schuif op het tabblad Reisplan (07-12-2026): per 30 minuten eerder of later; sinds 09-12-2026 tot 12 uur (een heel
// getij, verzoek Arjen: langer door kunnen klikken), was 4 uur
const VERSCHUIF = 30 * MIN, VERSCHUIF_MAX = 24;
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
  return r.fout ? { vertrek: t, band: 'rood', fout: r.fout, hoogte: r.hoogte, gerekendeHoogte: r.gerekendeHoogte } : { vertrek: t, aankomst: r.aankomst, reistijd: r.reistijd, band: band(r), route: r };
}

// Gunstige vensters uit een reeks: per getij (±3 uur) de vertrektijd met de kortste reistijd, verfijnd op 15 min.
// Een venster is 30 min breed: [vertrek, vertrek + 30 min]. Elk venster heeft zijn eigen route.
// Randen (12-12-2026): de reeks loopt RAND door aan beide kanten van het tijdvak. Die vertrektijden worden nooit zelf een venster, maar
// tellen wel mee in de vergelijking: anders leek 00h00 of 23h45 het beste van een getij waarvan het echte beste net buiten het tijdvak
// ligt. Blijft er zo niets over, dan toch het beste binnen het tijdvak (nooit een lege lijst). Precies even snel (geen stroom onderweg):
// de tijd het dichtst bij de middag, niet de vroegste.
const RAND = 3 * UUR;
const vanMiddag = t => Math.abs(lokaal(t).minDag - 720);
function gunstigeVensters(net, omg, schip, van, naar, reeks, { omgeving = 3 * UUR, factor = 1.5, tv = null } = {}) {
  const ok = reeks.filter(x => x.route);
  if (!ok.length) return [];
  const sec = x => Math.round(x.reistijd / 1000), binnenTv = x => !tv || (x.vertrek >= tv.van && x.vertrek < tv.tot);
  const beter = (y, x) => sec(y) !== sec(x) ? sec(y) < sec(x) : vanMiddag(y.vertrek) !== vanMiddag(x.vertrek) ? vanMiddag(y.vertrek) < vanMiddag(x.vertrek) : y.vertrek < x.vertrek;
  const besteVan = lijst => lijst.filter(x => binnenTv(x) && !lijst.some(y => y !== x && Math.abs(y.vertrek - x.vertrek) <= omgeving && beter(y, x)));
  let kandidaten = besteVan(ok);
  if (!kandidaten.length) kandidaten = besteVan(ok.filter(binnenTv));
  const vensters = [];
  for (const k of kandidaten) {
    // verfijnen: 15 min eerder of later kan beter zijn
    let beste = k;
    for (const dt of [-SCHUIFSTAP, SCHUIFSTAP]) {
      const r = rekenRoute(net, omg, schip, van, naar, k.vertrek + dt, { maxDuur: 2 * DAG });
      if (!r.fout && binnenTv(r) &&   // verfijnen mag het tijdvak niet uit
        r.reistijd < beste.reistijd) beste = { vertrek: r.vertrek, aankomst: r.aankomst, reistijd: r.reistijd, band: band(r), route: r };
    }
    vensters.push(beste);
  }
  if (!vensters.length) return [];
  const snelst = Math.min(...vensters.map(v => v.reistijd));
  return vensters.filter(v => v.reistijd <= snelst * factor).sort((a, b) => a.vertrek - b.vertrek).map(v => ({
    van: v.vertrek, tot: v.vertrek + VENSTER, vertrek: v.vertrek, aankomst: v.aankomst, reistijd: v.reistijd, route: v.route,
    band: v.reistijd > snelst * 1.15 && v.band === 'groen' ? 'oranje' : v.band, beste: v.reistijd === snelst,
    via: viaNamen(v.route.trajecten), donker: v.route.trajecten.some(t => t.donker)
  }));
}
// alles in één keer (tests en Node)
function vertrekVensters(net, omg, schip, van, naar, dag) {
  const tv = tijdvak(dag), reeks = vensterReeks(net, omg, schip, van, naar, { van: tv.van - RAND, tot: tv.tot + RAND });
  return { tijdvak: tv, reeks: reeks.filter(x => x.vertrek >= tv.van && x.vertrek < tv.tot), vensters: gunstigeVensters(net, omg, schip, van, naar, reeks, { tv }) };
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
// Eerstvolgend hoogwater bij de brug na tijdstip t (verzoek Arjen 08-12-2026): de eerste top van de waterstand binnen
// 15 uur, in stappen van 10 minuten. Null als er geen waterstand is of geen top in die tijd.
function volgendHoogwater(net, omg, k, t) {
  let vorige = null, stijgt = false;
  for (let s = Math.ceil(t / STAP) * STAP; s <= t + 15 * UUR; s += STAP) {
    const w = waterOp(net, omg, k, s); if (!w) return null;
    if (vorige && w.h < vorige.h && stijgt) return vorige;
    if (vorige && w.h > vorige.h) stijgt = true;
    vorige = { ...w, t: s };
  }
  return null;
}
function brugRegel(net, omg, schip, g, tv) {
  if (g.soort === 'diepte') return g.status === 'past' && g.ruimte >= KIELSPELING ? { tonen: false, reden: 'diep' } : { tonen: true };
  if (g.soort !== 'brug') return { tonen: true };
  if (g.status === 'sluis') return { tonen: false, reden: 'sluis' };   // brug over een sluishoofd: gaat open met de schutting (staat bij de sluis)
  const k = net.kunstwerken.find(x => x.id === g.id), hRef = k?.hDicht ?? k?.hVast;
  const hw = k && hRef != null && g.status !== 'onbekend' ? hoogwaterBijBrug(net, omg, k, tv) : null;
  const speling = hw ? hRef - hw.h - schip.hoogte : null;
  // past de brug niet bij hoogwater: het tijdsvenster waarin de vaste doorvaarthoogte genoeg is, rond de passage
  const marge = k ? spelingBij(schip, k) : 0;
  const venster = speling != null && speling < marge ? passageVenster(net, omg, k, schip, g.tAan) : null;
  const hwNa = hw ? volgendHoogwater(net, omg, k, g.tAf ?? g.tAan) : null;
  const dvhNa = hwNa ? hRef - hwNa.h : null;
  // te laag bij het komende hoogwater (verzoek Arjen 08-12-2026): het eerstvolgende moment daarna dat de brug weer past
  const volgende = dvhNa != null && dvhNa < schip.hoogte + marge ? passageVenster(net, omg, k, schip, hwNa.t)?.van ?? null : null;
  const extra = speling != null ? { spelingHW: speling, hw, venster, hwNa, dvhNa, volgende } : {};
  if (['opening', 'getij', 'onbekend'].includes(g.status)) return { tonen: true, reden: g.status, ...extra };
  if (speling == null) return { tonen: true, reden: 'onbekend' };
  return { tonen: speling < BRUGGRENS + marge, reden: speling < BRUGGRENS + marge ? 'krap' : null, ...extra };
}
// Tijdsvenster waarin een brug zonder opening te passeren is (vrije hoogte ≥ doorvaarthoogte): het venster waar t in valt,
// anders het eerstvolgende (hoogstens 18 uur vooruit). { van, tot } of null; van/tot zijn begrensd op ±18 uur rond t.
function passageVenster(net, omg, k, schip, t) {
  const hRef = k.hDicht ?? k.hVast, H = schip.hoogte + spelingBij(schip, k), past = x => { const w = waterOp(net, omg, k, x); return w ? hRef - w.h >= H : null; };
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


// ---- vensterlijst per dag en dagdeel (verzoek Arjen 08-12-2026, schets akkoord) ----
// Dagdelen: nacht 00–04 (hoort bij de dag ervoor: "donderdagnacht"), vroeg 04–07, ochtend 07–12, middag 12–18, avond 18–24.
const DAGDELEN = [[0, 'nacht'], [4, 'vroeg'], [7, 'ochtend'], [12, 'middag'], [18, 'avond']];
function dagdeel(t) {
  const u = lokaal(t).u, deel = DAGDELEN.filter(([v]) => u >= v).pop()[1];
  const dag = deel === 'nacht' ? middernacht(middernacht(t) - 12 * UUR) : middernacht(t);
  return { dag, deel, sleutel: `${dag}|${deel}` };
}

// Licht en donker met de burgerlijke schemering (zon 6° onder de horizon), rond Rotterdam.
const SCHEMER = -6;
const schemerDonker = t => zonHoogte(t, LAT0, 4.5) < SCHEMER;
// eerstvolgende (richting 1) of vorige (richting −1) overgang tussen licht en donker vanaf t, op de minuut; null als er binnen 36 uur geen is
function schemerGrens(t, richting = 1) {
  const s0 = schemerDonker(t);
  for (let a = t, i = 0; i < 36 * 6; i++) {
    const b = a + richting * 10 * MIN;
    if (schemerDonker(b) !== s0) {
      let lo = a, hi = b;
      while (Math.abs(hi - lo) > MIN) { const m = (lo + hi) / 2; if (schemerDonker(m) === s0) lo = m; else hi = m; }
      return Math.round(hi / MIN) * MIN;
    }
    a = b;
  }
  return null;
}
// Vertrek in het donker: "donker tot" (het licht wordt na het vertrek). Aankomst in het donker: "licht tot" (het werd donker vóór de
// aankomst). Valt de hele tocht in één donker: alleen één van de twee — vertrek ’s middags of ’s avonds: licht tot; anders donker tot.
function lichtRegel(vertrek, aankomst) {
  const vd = schemerDonker(vertrek), ad = schemerDonker(aankomst);
  if (!vd && !ad) return [];
  const licht = vd ? schemerGrens(vertrek, 1) : null;
  if (vd && ad && (licht == null || licht > aankomst))
    return lokaal(vertrek).u >= 12 ? [{ soort: 'lichtTot', t: schemerGrens(vertrek, -1) }] : [{ soort: 'donkerTot', t: licht }];
  return [vd && { soort: 'donkerTot', t: licht }, ad && { soort: 'lichtTot', t: schemerGrens(aankomst, -1) }].filter(x => x && x.t != null);
}

// Vensters gegroepeerd per dagdeel, op volgorde van tijd. Alleen dagdelen met een venster (besluit Arjen 08-12-2026: geen
// lege dagdelen met "geen goed venster", zonder is de lijst duidelijker).
function vensterGroepen(vensters) {
  const groepen = new Map();
  vensters.forEach((v, i) => {
    const d = dagdeel(v.van);
    if (!groepen.has(d.sleutel)) groepen.set(d.sleutel, { ...d, t0: v.van, vensters: [] });
    groepen.get(d.sleutel).vensters.push(i);
  });
  return [...groepen.values()].sort((a, b) => a.t0 - b.t0);
}
