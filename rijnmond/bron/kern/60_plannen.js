// Plannen: reeks vertrektijden, band (groen / oranje / rood) en de laatste vertrektijd. Vertrekvensters: 65_vensters.js.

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
