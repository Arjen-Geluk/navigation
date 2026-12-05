// Plannen: vertrekgrafiek (reistijd tegen vertrektijd), laatste vertrektijd en de planningsstand (kalender weken vooruit).

// Reeks vertrektijden: { vertrek, aankomst, reistijd, band: 'groen' | 'oranje' | 'rood', route }
function vertrekReeks(net, omg, schip, van, naar, start, uren = 24, stapMin = 15) {
  const uit = [];
  for (let t = start; t <= start + uren * UUR; t += stapMin * MIN) {
    const r = rekenRoute(net, omg, schip, van, naar, t);
    uit.push(r.fout ? { vertrek: t, band: 'rood', fout: r.fout } : { vertrek: t, aankomst: r.aankomst, reistijd: r.reistijd, band: band(r), route: r });
  }
  // groen = binnen 15% van de snelste reistijd in de reeks en zonder lange wachttijd; oranje = haalbaar maar langzamer of met opening
  const snelst = Math.min(...uit.filter(x => x.reistijd).map(x => x.reistijd));
  for (const x of uit) if (x.band === 'groen' && x.reistijd > snelst * 1.15) x.band = 'oranje';
  return uit;
}
function band(r) {
  if (r.gebeurtenissen.some(g => g.status === 'onbekend')) return 'oranje';
  if (r.openingen || r.wacht > 15 * MIN) return 'oranje';
  return 'groen';
}

// Laatste vertrektijd om vóór 'uiterlijk' aan te komen; zoekt terug vanaf 'uiterlijk' (hoogstens 'maxUren').
function laatsteVertrek(net, omg, schip, van, naar, uiterlijk, { maxUren = 36, vroegst = -Infinity } = {}) {
  const ok = t => { const r = rekenRoute(net, omg, schip, van, naar, t); return !r.fout && r.aankomst <= uiterlijk ? r : null; };
  let grof = null;
  for (let t = Math.floor(uiterlijk / (30 * MIN)) * 30 * MIN; t >= uiterlijk - maxUren * UUR && t >= vroegst; t -= 30 * MIN) {
    const r = ok(t); if (r) { grof = t; break; }
  }
  if (grof == null) return { fout: 'Geen vertrektijd gevonden waarmee je op tijd aankomt.' };
  let beste = grof, route = ok(grof);
  for (let t = grof + 5 * MIN; t < grof + 30 * MIN; t += 5 * MIN) { const r = ok(t); if (r) { beste = t; route = r; } }
  return { vertrek: beste, route, uiterlijk };
}

// Planningsstand: per dag het beste vertrek tussen 'vanUur' en 'totUur' (lokale tijd), stap 30 min.
// status: groen (haalbaar, geen opening, bij daglicht), oranje (haalbaar met opening/wachten/donker of zonder stroomgegevens), rood (niet haalbaar)
function planDag(net, omg, schip, van, naar, dagStart, { vanUur = 6, totUur = 20, stapMin = 30 } = {}) {
  const l = lokaal(dagStart), opties = [];
  for (let m = vanUur * 60; m <= totUur * 60; m += stapMin) {
    const t = lokaalNaarT(l.j, l.m, l.d, m), r = rekenRoute(net, omg, schip, van, naar, t, { maxDuur: DAG });
    if (!r.fout) opties.push(r);
  }
  if (!opties.length) return { dag: dagStart, status: 'rood' };
  // bij daglicht gaat voor; daarna de kortste reistijd
  const isD = o => o.trajecten.some(t => t.donker) ? 1 : 0;
  opties.sort((a, b) => isD(a) - isD(b) || a.reistijd - b.reistijd);
  const r = opties[0], donker = r.trajecten.some(t => t.donker), zonderStroom = (r.soorten.geen || 0) > 0.2 * r.afstand;
  const status = r.openingen || r.wacht > 30 * MIN || donker || zonderStroom || r.gebeurtenissen.some(g => g.status === 'onbekend') ? 'oranje' : 'groen';
  // venster: alle vertrektijden waarvan de reistijd binnen 10% van de beste ligt
  const goed = opties.filter(o => isD(o) === isD(r) && o.reistijd <= r.reistijd * 1.1).map(o => o.vertrek).sort((a, b) => a - b);
  return { dag: dagStart, status, route: r, venster: [goed[0], goed[goed.length - 1]], zonderStroom, opening: r.openingen > 0, donker };
}
