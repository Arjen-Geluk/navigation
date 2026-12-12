// Route en vaartijd: tijdsafhankelijke kortste-tijd-zoektocht (Dijkstra) over het netwerk.
// Per tak wordt in stapjes van hoogstens 250 m gevaren met snelheid door het water ± stroom langs de vaarweg;
// bij bruggen, sluizen en ondiepe takken (Biesbosch) wordt getoetst en zo nodig gewacht.

const SCHUTTIJD = 30 * MIN;        // aanname: gemiddelde schut- en wachttijd per sluis (pleziervaart)
const OPENINGSDUUR = 5 * MIN;      // aanname: tijd voor een brugopening
const CLUSTER_AFSTAND = 100;       // m: bruggen met dezelfde bedientijden zo dicht bij elkaar gaan samen open (Arjen 08-12-2026)
const MAX_WACHT = 18 * UUR;        // langer wachten bij één kunstwerk telt als "niet haalbaar"
const MAX_WACHT_SLUIS = 60 * UUR;  // bij sluizen wachten tot de volgende bediening, ook over een weekend heen
const MIN_SOG = 0.3;               // m/s: ondergrens snelheid over de grond (tegen sterke stroom in)
// Wissel van vaarweg (07-12-2026, verzoek Arjen): bij het kiezen van de route telt elke overgang naar een vaarweg met een andere
// naam als 2 minuten extra. Zo wint een zijtak die evenwijdig aan de hoofdvaarweg loopt (Rietbaan naast de Noord, Bakkerskil
// naast de Nieuwe Maas) alleen als hij echt sneller is; bij gelijkwaardige routes wordt het de route met de minste vaarwegen.
// De straf telt alleen bij de keuze; reistijd en aankomst blijven de echte tijden.
const WISSEL_STRAF = 2 * MIN;

function gestremd(omg, k, t) {
  for (const s of omg?.stremmingen || []) if ((s.kunstwerk === k.id || s.kunstwerk === k.vin) && t >= s.van && t < s.tot) return s;
  return null;
}

// Gaat deze brug mee met de opening die je net door bent? Alleen een buurbrug (≤ CLUSTER_AFSTAND) in hetzelfde bediencluster,
// direct na die brug. Bv. de Spoorbrug Dordrecht (ProRail) en de Verkeersbrug Dordrecht (Rijkswaterstaat), zo'n 50 m uit elkaar: ze
// gaan samen open, je wacht er geen uur tussen (Arjen 08-12-2026).
function meeMetOpening(k, vorige) {
  return !!(vorige && k.bt != null && vorige.bt === k.bt && k.ll && vorige.ll && afstand(naarXY(k.ll), naarXY(vorige.ll)) <= CLUSTER_AFSTAND);
}

// Schrikhoogte (verzoek Arjen 08-12-2026): de gewenste ruimte onder een brug, bij het schip apart op te geven voor stil water
// (vast peil, zoals kanalen) en getijdewater; aan te zetten op het tabblad Reis. schip.schrik = { stil, getij } in m.
// Stil water: hoogte t.o.v. kanaalpeil, of geen waterstand uit een getijstation of het model. Zonder schrik telt
// schip.speling (één waarde voor alle bruggen; tests en oudere aanroepen).
const stilWater = k => k.ref === 'KP' || (k.station == null && k.rmmH == null);
function spelingBij(schip, k) { return schip.schrik ? (stilWater(k) ? schip.schrik.stil : schip.schrik.getij) || 0 : schip.speling || 0; }
const spelingMax = schip => schip.schrik ? Math.max(schip.schrik.stil || 0, schip.schrik.getij || 0) : schip.speling || 0;

// Brug passeren: { t (na de brug), item } of { fout }
function passeerBrug(net, omg, k, t, ctx, vorige = null) {
  // een brug past als vrije hoogte ≥ doorvaarthoogte + schrikhoogte; de getoonde ruimte blijft t.o.v. de doorvaarthoogte zelf
  const H0 = ctx.schip.hoogte, H = H0 == null ? null : H0 + spelingBij(ctx.schip, k), basis = { soort: 'brug', id: k.id, naam: k.naam, ll: k.ll, tAan: t, tel: k.tel, vhf: k.vhf, ref: k.ref, beheerder: k.beheerder };
  const st = gestremd(omg, k, t);
  if (st) { if (st.tot - t > MAX_WACHT) return { fout: `${k.naam}: gestremd (${st.tekst || 'stremming'})` }; t = st.tot; basis.stremming = st; }
  if (ctx.schip.breedte && k.openingen?.length && k.openingen.every(o => o.b != null) && Math.max(...k.openingen.map(o => o.b)) < ctx.schip.breedte)
    return { fout: `${k.naam}: doorvaartopening te smal (${komma(Math.max(...k.openingen.map(o => o.b)), 1)} m, schip ${komma(ctx.schip.breedte, 2)} m)` };
  const hRef = k.hDicht ?? k.hVast;
  if (hRef == null || H == null) return { t, item: { ...basis, tAf: t, status: 'onbekend', reden: 'geen hoogte bekend' } };
  if (k.ref !== 'NAP' && k.ref !== 'KP') return { t, item: { ...basis, tAf: t, status: 'onbekend', reden: 'referentievlak van de hoogte onbekend', hRef } };
  const w = waterOp(net, omg, k, t);
  if (!w) return { t, item: { ...basis, tAf: t, status: 'onbekend', reden: 'geen waterstand bekend', hRef } };
  if (k.bijSluis && k.beweegbaar && hRef - w.h < H && bediend(net, k.bt, t)) return { t, item: { ...basis, tAf: t, status: 'sluis', water: w, hRef, vrijNu: hRef - w.h } };
  const vrij = hRef - w.h;
  if (vrij >= H) return { t, item: { ...basis, tAf: t, status: 'past', ruimte: vrij - H0, vrij, water: w, hRef } };
  // zonder brugopening (verzoek Arjen 08-12-2026): een beweegbare brug telt als vaste brug en er wordt niet gewacht op
  // lager water. Past het schip er bij aankomst niet onder, dan is deze weg niet bruikbaar (de route zoekt een andere).
  if (ctx.schip.zonderOpening) {
    const fout = `${k.naam}: past niet zonder brugopening (doorvaarthoogte ${komma(vrij, 2)} m, nodig ${komma(H, 2)} m)`;
    if (ctx.hoogteStraf) return { t: t + HOOGTE_STRAF, item: { ...basis, tAf: t, status: 'tehoog', vrijNu: vrij, hRef, tekst: fout } };
    return { fout };
  }
  // a) wachten op lager water
  let tGetij = null, wGetij = null;
  if (w.soort !== 'peil' && w.soort !== 'aanname') for (let x = Math.ceil(t / STAP) * STAP; x <= t + MAX_WACHT; x += STAP) {
    const w2 = waterOp(net, omg, k, x); if (!w2) break;
    if (hRef - w2.h >= H) { tGetij = x; wGetij = w2; break; }
  }
  // b) opening binnen de bedientijd. De voormelding telt niet mee in de reistijd (besluit Arjen 07-12-2026): de schipper meldt
  //    op tijd aan; het reisplan toont wanneer aanvragen moet (aanvraagMoment), ook als dat vóór het vertrek ligt.
  let tOpen = null, vm = null, btOnbekend = false;
  const openPast = k.hOpen == null || k.hOpen - w.h >= H;
  if (k.beweegbaar && openPast) {
    const vroegst = t;
    const mee = meeMetOpening(k, vorige);
    const b = mee ? vroegst : volgendeBediening(net, k.bt, vroegst, MAX_WACHT);
    if (b === null && bediend(net, k.bt, vroegst) === null) { btOnbekend = true; tOpen = vroegst; }
    else if (b !== null) tOpen = b;
    // toelichting van de bedienregel die bij de opening geldt; gaat de brug mee met de opening van de buurbrug, dan geen eigen aanvraag
    vm = mee ? { min: 0, tekst: '', mee: vorige.naam } : voormelding(net, k.bt, tOpen ?? t);
  }
  const kies = [];
  if (tGetij != null) kies.push({ t: tGetij, status: 'getij', water: wGetij, ruimte: hRef - wGetij.h - H0 });
  if (tOpen != null) kies.push({ t: tOpen + OPENINGSDUUR, status: 'opening', tOpen, aanvragen: aanvraagMoment(vm, tOpen), voormelding: vm, btOnbekend, water: w });
  if (!kies.length) {
    const geen = k.beweegbaar ? geenBedieningReden(net, k.bt, t) : null;
    const fout = `${k.naam}: past niet (vrije hoogte ${komma(vrij, 2)} m, nodig ${komma(H, 2)} m) en ${geen ? 'gaat niet open: ' + geen.replace(/.$/, '') : `geen opening binnen ${MAX_WACHT / UUR} uur`}`;
    // bij het zoeken naar de beperkende bruggen: doorvaren met een straf, zodat de route zo min mogelijk te lage bruggen neemt
    if (ctx.hoogteStraf) return { t: t + HOOGTE_STRAF, item: { ...basis, tAf: t, status: 'tehoog', vrijNu: vrij, hRef, tekst: fout, geenBediening: geen } };
    return { fout };
  }
  kies.sort((a, b) => a.t - b.t);
  const c = kies[0];
  return { t: c.t, item: { ...basis, ...c, tAf: c.t, vrijNu: vrij, hRef, wacht: c.t - t } };
}

// Vaarwegen voor "via": de stukken langer dan 1,5 km, zonder dezelfde naam twee keer achter elkaar; bij een korte tocht
// zonder zo'n stuk de langste vaarweg.
function viaNamen(trajecten) {
  const lang = trajecten.filter(t => t.afst > 1500).map(t => t.naam).filter((n, i, a) => n !== a[i - 1]);
  return lang.length || !trajecten.length ? lang : [trajecten.reduce((a, b) => b.afst > a.afst ? b : a).naam];
}

function passeerSluis(net, omg, k, t, ctx) {
  const basis = { soort: 'sluis', id: k.id, naam: k.naam, ll: k.ll, tAan: t, tel: k.tel, vhf: k.vhf, beheerder: k.beheerder, kolken: k.kolken };
  const st = gestremd(omg, k, t);
  if (st) { if (st.tot - t > MAX_WACHT) return { fout: `${k.naam}: gestremd (${st.tekst || 'stremming'})` }; t = st.tot; basis.stremming = st; }
  // kolkmaat (06-12-2026): een kolk past als lengte en breedte van het schip erin passen; onbekende maat = zelf controleren
  const L = ctx.schip.lengte, B = ctx.schip.breedte;
  if ((L || B) && k.kolken?.length) {
    const past = q => (!L || q.l == null || q.l >= L) && (!B || q.b == null || q.b >= B);
    const passend = k.kolken.filter(past);
    if (!passend.length) return { fout: `${k.naam}: schip past niet in de kolk (${k.kolken.map(q => `${q.l ?? '?'} × ${q.b ?? '?'} m`).join(', ')})` };
    basis.kolk = passend.find(q => q.l != null && q.b != null) || passend[0];
    if (basis.kolk.l == null || basis.kolk.b == null) basis.kolkOnbekend = true;
  }
  const nu = bediend(net, k.bt, t);
  if (nu === null) return { t: t + SCHUTTIJD, item: { ...basis, tAf: t + SCHUTTIJD, status: 'onbekend', reden: 'bedientijden onbekend' } };
  const b = nu ? t : volgendeBediening(net, k.bt, t, MAX_WACHT_SLUIS);
  if (b == null) return { fout: `${k.naam}: niet bediend binnen ${MAX_WACHT_SLUIS / UUR} uur` };
  const eind = eindeBediening(net, k.bt, b);
  return { t: b + SCHUTTIJD, item: { ...basis, tAf: b + SCHUTTIJD, status: b > t ? 'wachten' : 'bediend', tBediening: b, eindeBediening: eind, wacht: b - t } };
}

// Een tak (of deel) varen van sA naar sB vanaf tijd t
function vaarTak(net, omg, tak, sA, sB, t, ctx) {
  const r = sB >= sA ? 1 : -1, Vs = ctx.schip.snelheid * KN, items = [], spoor = [];
  let s = sA, stroomSom = 0, afst = 0, soorten = {};
  // diepgang (alleen Biesbosch)
  if (tak.bodem != null && ctx.schip.diepgang) {
    const w = waterOp(net, omg, { rmmH: tak.rmmH, station: tak.station, ref: 'NAP' }, t);
    if (!w) items.push({ soort: 'diepte', naam: tak.naam, tAan: t, tAf: t, status: 'onbekend', bodem: tak.bodem });
    else {
      const diepte = w.h - tak.bodem;
      if (diepte < ctx.schip.diepgang) return { fout: `${tak.naam}: te weinig water (${komma(diepte, 2)} m, diepgang ${komma(ctx.schip.diepgang, 2)} m)`, ondiep: { tak: tak.i, naam: tak.naam, diepte, t } };
      items.push({ soort: 'diepte', naam: tak.naam, tAan: t, tAf: t, status: 'past', diepte, ruimte: diepte - ctx.schip.diepgang, water: w, bodem: tak.bodem });
    }
  }
  const kw = tak.kunstwerken.filter(k => r > 0 ? k.s > sA && k.s <= sB : k.s < sA && k.s >= sB);
  if (r < 0) kw.reverse();
  const doelen = [...kw.map(k => k.s), sB];
  let vorigeOpening = null;   // de brug die net voor ons openging (voor een buurbrug in hetzelfde cluster)
  spoor.push([t, puntOpTak(tak, s), 0]);
  for (let j = 0; j < doelen.length; j++) {
    const doel = doelen[j];
    while (Math.abs(doel - s) > 0.5) {
      const stap = Math.min(250, Math.abs(doel - s)), sm = s + r * stap / 2;
      const c = stroomOp(net, omg, tak, sm, t), cl = c.v * r;
      const sog = Math.max(MIN_SOG, Vs + cl);
      t += stap / sog * 1000; s += r * stap;
      stroomSom += cl * stap; afst += stap; soorten[c.soort] = (soorten[c.soort] || 0) + stap;
      if (c.na) soorten['na:verwachting'] = (soorten['na:verwachting'] || 0) + stap;   // verwachting afgelopen, geen atlas
      if (c.kwaliteit === ATLAS_GROF) soorten['grof:' + c.groep] = (soorten['grof:' + c.groep] || 0) + stap;
      if (c.kwaliteit === ATLAS_ONDERGRENS) soorten['onder:' + c.groep] = (soorten['onder:' + c.groep] || 0) + stap;
      spoor.push([t, puntOpTak(tak, s), cl]);
    }
    if (j < kw.length) {
      const k = kw[j], p = k.soort === 'brug' ? passeerBrug(net, omg, k, t, ctx, vorigeOpening) : passeerSluis(net, omg, k, t, ctx);
      if (p.fout) return { fout: p.fout };
      items.push(p.item); if (p.t > t) spoor.push([p.t, puntOpTak(tak, s), 0]); t = p.t;
      vorigeOpening = p.item.status === 'opening' ? k : null;
    }
  }
  return { t, items, spoor, afst, stroomSom, soorten };
}

// Geen route: is de hoogte de beperkende factor? (verzoek Arjen 08-12-2026) Opnieuw rekenen waarbij een te lage brug niet
// afsluit maar een straf van 6 uur geeft: de route met zo min mogelijk te lage bruggen. Die bruggen zijn de knelpunten
// (vast te laag, of geen opening binnen de wachttijd). Anders null.
const HOOGTE_STRAF = 6 * UUR;
function hoogteOorzaak(net, omg, schip, van, naar, vertrek, opties) {
  if (schip.hoogte == null || opties.hoogteStraf) return null;
  const z = rekenRoute(net, omg, schip, van, naar, vertrek, { ...opties, hoogteStraf: true, maxDuur: 10 * DAG });
  if (z.fout) return null;
  const bruggen = z.gebeurtenissen.filter(g => g.status === 'tehoog').map(g => ({ id: g.id, naam: g.naam, ll: g.ll, hoogte: g.hRef, tekst: g.tekst, geenBediening: g.geenBediening }));
  if (!bruggen.length) return null;
  const H = schip.hoogte + spelingMax(schip);
  return { fout: `Te hoog: de doorvaarthoogte (${komma(H, 2)} m) is de beperkende factor, bij ${bruggen.map(b => b.naam).join(', ')}`,
    redenen: bruggen.map(b => b.tekst), hoogte: bruggen, gerekendeHoogte: H, ondiep: [] };
}

// Plek op het netwerk: { tak, s }
function rekenRoute(net, omg, schip, van, naar, vertrek, opties = {}) {
  const ctx = { schip, vertrek, hoogteStraf: !!opties.hoogteStraf };
  // toestand = knoop + naam van de vaarweg waarover je aankomt (nodig voor de wisselstraf: ook het terugdraaien uit een zijtak telt)
  const toestand = new Map(), klaar = new Set(), sleutel = (u, naam) => u + '' + naam;
  const straf = (naam, z) => z && z.naam !== naam ? WISSEL_STRAF : 0;
  const heap = [];
  const duw = (t, k) => { heap.push([t, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pak = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const zet = (u, naam, t, k, van, deel) => { const sl = sleutel(u, naam), oud = toestand.get(sl); if (oud && oud.k <= k) return; toestand.set(sl, { u, naam, t, k, van, deel }); duw(k, sl); };
  let best = null; const fouten = new Map(), ondiep = [];
  const noteerFout = f => { fouten.set(f.fout, (fouten.get(f.fout) || 0) + 1); if (f.ondiep) ondiep.push(f.ondiep); };
  const T0 = net.takken[van.tak], T1 = net.takken[naar.tak];
  if (van.tak === naar.tak) {
    const r = vaarTak(net, omg, T0, van.s, naar.s, vertrek, ctx);
    if (r.fout) noteerFout(r); else best = { t: r.t, k: r.t, delen: [{ tak: T0.i, sA: van.s, sB: naar.s, t0: vertrek, ...r }] };
  }
  for (const [knoop, sB] of [[T0.a, 0], [T0.b, T0.L]]) {
    const r = vaarTak(net, omg, T0, van.s, sB, vertrek, ctx);
    if (r.fout) { noteerFout(r); continue; }
    zet(knoop, T0.naam, r.t, r.t, null, { tak: T0.i, sA: van.s, sB, t0: vertrek, ...r });
  }
  const verboden = opties.verbodenTakken;
  while (heap.length) {
    const [k, sl] = pak(); if (klaar.has(sl)) continue; klaar.add(sl);
    const z = toestand.get(sl), u = z.u, t = z.t;
    if (best && k >= best.k) break;
    if (net.stuwen.has(u)) continue;   // niet door een (gesloten) stuw
    if (t - vertrek > (opties.maxDuur || 3 * DAG)) break;
    // naar de bestemming op de eigen tak
    if (u === T1.a || u === T1.b) {
      const sA = u === T1.a ? 0 : T1.L, r = vaarTak(net, omg, T1, sA, naar.s, t, ctx);
      if (r.fout) noteerFout(r);
      else { const kb = k + (r.t - t) + straf(T1.naam, z); if (!best || kb < best.k) best = { t: r.t, k: kb, eind: sl, laatste: { tak: T1.i, sA, sB: naar.s, t0: t, ...r } }; }
    }
    for (const ti of net.knopen[u].takken) {
      if (verboden?.has(ti)) continue;
      const tak = net.takken[ti], [sA, sB, v] = tak.a === u ? [0, tak.L, tak.b] : [tak.L, 0, tak.a];
      if (klaar.has(sleutel(v, tak.naam)) || z.deel?.tak === ti) continue;   // niet dezelfde tak terug
      const r = vaarTak(net, omg, tak, sA, sB, t, ctx);
      if (r.fout) { noteerFout(r); continue; }
      zet(v, tak.naam, r.t, k + (r.t - t) + straf(tak.naam, z), sl, { tak: ti, sA, sB, t0: t, ...r });
    }
  }
  if (!best) return hoogteOorzaak(net, omg, schip, van, naar, vertrek, opties) || { fout: 'Geen route gevonden', redenen: [...fouten.keys()].slice(0, 6), ondiep };
  let delen = best.delen;
  if (!delen) { delen = [best.laatste]; let sl = best.eind; while (sl != null) { const z = toestand.get(sl); delen.unshift(z.deel); sl = z.van; } }
  return maakReisplan(net, omg, schip, vertrek, best.t, delen, { ondiep });
}

// rivierkilometer bij een punt (dichtstbijzijnd RWS-rekenpunt binnen 1 km)
function rivierKm(net, xy) { let bi = -1, bd = 1000; net.rmmXY.forEach((p, i) => { const d = afstand(p, xy); if (d < bd) { bd = d; bi = i; } }); return bi >= 0 ? net.rmm[bi].naam : null; }

function maakReisplan(net, omg, schip, vertrek, aankomst, delen, extra = {}) {
  const trajecten = [], gebeurtenissen = [], spoor = [];
  for (const d of delen) {
    const tak = net.takken[d.tak], naam = tak.naam, vts = tak.vts != null ? net.vts[tak.vts] : null;
    const laatst = trajecten[trajecten.length - 1];
    if (laatst && laatst.naam === naam) { laatst.t1 = d.t; laatst.afst += d.afst; laatst.stroomSom += d.stroomSom; laatst.eindXY = puntOpTak(tak, d.sB); for (const [k, v] of Object.entries(d.soorten)) laatst.soorten[k] = (laatst.soorten[k] || 0) + v; }
    else trajecten.push({ naam, t0: d.t0, t1: d.t, afst: d.afst, stroomSom: d.stroomSom, soorten: { ...d.soorten }, beginXY: puntOpTak(tak, d.sA), eindXY: puntOpTak(tak, d.sB), vts: vts ? `${vts.naam}: VHF ${vts.kanaal}` : null });
    gebeurtenissen.push(...d.items);
    for (const p of d.spoor) spoor.push(p);
  }
  for (const tr of trajecten) {
    tr.stroomKn = tr.afst ? tr.stroomSom / tr.afst / KN : 0;
    tr.kmVan = rivierKm(net, tr.beginXY); tr.kmTot = rivierKm(net, tr.eindXY);
    tr.donker = isDonker(tr.t0) || isDonker(tr.t1);
    tr.kanalen = [...new Set([tr.vts, ...gebeurtenissen.filter(g => g.tAan >= tr.t0 && g.tAan <= tr.t1 && g.vhf?.length).map(g => `${g.naam}: VHF ${g.vhf.join('/')}`)].filter(Boolean))];
  }
  const afst = trajecten.reduce((s, x) => s + x.afst, 0);
  const soorten = {}; for (const tr of trajecten) for (const [k, v] of Object.entries(tr.soorten)) soorten[k] = (soorten[k] || 0) + v;
  const waarschuwingen = [];
  for (const g of gebeurtenissen) {
    if (g.status === 'onbekend') waarschuwingen.push(`${g.naam}: onbekend, zelf controleren (${g.reden || 'gegevens ontbreken'})`);
    if (g.btOnbekend) waarschuwingen.push(`${g.naam}: bedientijden onbekend, zelf controleren`);
    if (g.kolkOnbekend) waarschuwingen.push(`${g.naam}: kolkmaat onbekend, zelf controleren`);
    if (g.stremming) waarschuwingen.push(`${g.naam}: stremming ${g.stremming.tekst || ''}`.trim());
  }
  if (trajecten.some(t => t.donker)) waarschuwingen.push('Een deel van de reis valt in het donker.');
  const grof = Object.keys(soorten).filter(k => k.startsWith('grof:') && soorten[k] >= 500).map(k => k.slice(5));
  if (grof.length) waarschuwingen.push(`Stroom ${grof.join(', ')}: grove schatting (stroomatlas), kan 0,5–1 kn en tot een uur afwijken.`);
  const onder = Object.keys(soorten).filter(k => k.startsWith('onder:') && soorten[k] >= 500).map(k => k.slice(6));
  if (onder.length) waarschuwingen.push(`Stroom ${onder.join(', ')}: ondergrens uit de stroomatlas (getij bij lage rivierafvoer). Bij hogere afvoer stroomt het daar 0,5–1 kn of meer harder stroomafwaarts: stroomafwaarts ben je dan eerder, stroomopwaarts later.`);
  if ((soorten.geen || 0) > 0.2 * afst) waarschuwingen.push(`Voor ${Math.round(100 * soorten.geen / afst)}% van de afstand is geen stroming bekend (gerekend met 0).`);
  return { vertrek, aankomst, reistijd: aankomst - vertrek, afstand: afst, schip, trajecten, gebeurtenissen, spoor, waarschuwingen, soorten, verwachting: verwachtingEinde(net, omg, delen),
    openingen: gebeurtenissen.filter(g => g.status === 'opening').length, wacht: gebeurtenissen.reduce((s, g) => s + (g.wacht || 0), 0), ondiep: extra.ondiep || [] };
}

// Hoofdroute plus alternatieven: per vaarweg in het midden van de route wordt die vaarweg verboden en opnieuw gerekend.
function routeMetAlternatieven(net, omg, schip, van, naar, vertrek, opties = {}) {
  const hoofd = rekenRoute(net, omg, schip, van, naar, vertrek, opties);
  if (hoofd.fout) return { hoofd, alternatieven: [] };
  const namen = hoofd.trajecten.slice(1, -1).filter(t => t.afst > 1500).map(t => t.naam);
  const gezien = new Set([hoofd.trajecten.map(t => t.naam).join('|')]), alt = [];
  for (const naam of [...new Set(namen)]) {
    const verboden = new Set(net.takken.filter(t => t.naam === naam).map(t => t.i));
    const r = rekenRoute(net, omg, schip, van, naar, vertrek, { ...opties, verbodenTakken: verboden });
    if (r.fout) continue;
    const sleutel = r.trajecten.map(t => t.naam).join('|'); if (gezien.has(sleutel)) continue;
    gezien.add(sleutel); r.via = viaNamen(r.trajecten); r.zonder = naam; alt.push(r);
  }
  alt.sort((a, b) => a.aankomst - b.aankomst);
  hoofd.via = viaNamen(hoofd.trajecten);
  return { hoofd, alternatieven: alt.slice(0, 3) };
}
