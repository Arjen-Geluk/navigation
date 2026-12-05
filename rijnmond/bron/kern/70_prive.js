// Privé-laag: stroomgegevens met licentie (NLTides / HP33D van de Dienst der Hydrografie), alleen voor thuisgebruik.
// De pagina laadt ze in de browser van het toestel en bewaart ze daar; ze staan nooit in de openbare pagina of in git.
//
// Invoer:
//  - NLTides-export (File → Export): XML per punt, <Speed> in m/s, <Bearing> in graden (waarheen), <Time> in MET (UTC+1, geen zomertijd);
//  - of het privé-bestand van beheer/nltides.mjs (JSON, formaat 'rijnmond-prive/1'): per punt de reeks en/of een
//    fasetabel t.o.v. HW Hoek van Holland (stroomatlas-methode, ONTWERP §6c) met schaling naar het getijverschil.

function leesNltidesXml(tekst) {
  const tag = (s, n) => { const m = s.match(new RegExp(`<${n}[^>]*>([^<]*)</${n}>`)); return m ? m[1].trim() : null; };
  const id = tag(tekst, 'ID'), lat = +tag(tekst, 'Lat'), lon = +tag(tekst, 'Lon');
  if (!id || !isFinite(lat) || !isFinite(lon)) throw new Error('geen NLTides-export (ID, Lat of Lon ontbreekt)');
  const tz = tag(tekst, 'TimeZone') || 'MET';
  const verschuiving = /UTC|GMT/i.test(tz) ? 0 : UUR;   // MET = UTC+1 het hele jaar
  const tijden = [], kn = [], dir = [];
  for (const m of tekst.matchAll(/<Rate>([\s\S]*?)<\/Rate>/g)) {
    const t = tag(m[1], 'Time'), sp = +tag(m[1], 'Speed'), b = +tag(m[1], 'Bearing');
    const d = t.match(/(\d+)-(\d+)-(\d+)\s+(\d+):(\d+)/); if (!d) continue;
    tijden.push(Date.UTC(+d[3], +d[2] - 1, +d[1], +d[4], +d[5]) - verschuiving); kn.push(sp / KN); dir.push(b);
  }
  if (tijden.length < 2) throw new Error(`${id}: geen stroomwaarden`);
  const dt = tijden[1] - tijden[0];
  return { id, naam: tag(tekst, 'Name') || id, ll: [lon, lat], reeks: { t0: tijden[0], dt, kn: Float32Array.from(kn), dir: Float32Array.from(dir) } };
}

// privé-laag maken uit een lijst ingelezen bestanden (XML-teksten en/of JSON-objecten)
function maakPrive(invoer, bronTekst) {
  const punten = [];
  let bron = bronTekst || 'Stroomgegevens: NLTides (HP33D), © Dienst der Hydrografie';
  for (const x of invoer) {
    if (typeof x === 'string') punten.push(leesNltidesXml(x));
    else if (x?.formaat === 'rijnmond-prive/1') {
      bron = x.bron || bron;
      for (const p of x.punten) punten.push({ ...p, reeks: p.reeks ? { ...p.reeks, kn: Float32Array.from(p.reeks.kn), dir: Float32Array.from(p.reeks.dir) } : null });
    } else throw new Error('onbekend bestand');
  }
  const map = new Map(punten.map(p => [p.id, p]));   // dubbele punten: laatste wint
  const lijst = [...map.values()].map(p => ({ ...p, xy: naarXY(p.ll) }));
  const tijden = lijst.filter(p => p.reeks).map(p => [p.reeks.t0, p.reeks.t0 + (p.reeks.kn.length - 1) * p.reeks.dt]);
  return { formaat: 'rijnmond-prive/1', bron, punten: lijst, van: tijden.length ? Math.min(...tijden.map(x => x[0])) : null,
    tot: tijden.length ? Math.max(...tijden.map(x => x[1])) : null, cache: new Map() };
}
function priveNaarJson(p) {
  return { formaat: 'rijnmond-prive/1', bron: p.bron, punten: p.punten.map(q => ({ id: q.id, naam: q.naam, ll: q.ll, tabel: q.tabel || null,
    reeks: q.reeks ? { t0: q.reeks.t0, dt: q.reeks.dt, kn: Array.from(q.reeks.kn, v => Math.round(v * 1000) / 1000), dir: Array.from(q.reeks.dir, v => Math.round(v)) } : null })) };
}

// HW-tijden en getijverschillen Hoek van Holland uit de astronomische reeks (stroomatlas-methode)
function hwHoek(omg) {
  if (omg._hw) return omg._hw;
  const r = omg?.stations?.HOEK?.astro; const hw = [];
  if (r) {
    const a = r.a, ext = [];
    for (let i = 2; i < a.length - 2; i++) {
      if (isNaN(a[i])) continue;
      if (a[i] >= a[i - 1] && a[i] > a[i + 1] && a[i] >= a[i - 2] && a[i] >= a[i + 2]) ext.push({ t: r.t0 + i * r.dt, h: a[i], hw: true });
      else if (a[i] <= a[i - 1] && a[i] < a[i + 1] && a[i] <= a[i - 2] && a[i] <= a[i + 2]) ext.push({ t: r.t0 + i * r.dt, h: a[i], hw: false });
    }
    // dubbele laagwaters (agger) bij Hoek van Holland: de kleine bult tussen de twee LW's is geen HW (minder dan 0,3 m boven
    // het hoogste van de twee LW's ernaast); daarna per getij alleen het laagste LW
    for (let i = 1; i < ext.length - 1; i++) if (ext[i].hw && !ext[i - 1].hw && !ext[i + 1].hw && ext[i].h - Math.max(ext[i - 1].h, ext[i + 1].h) < 0.3) { ext.splice(i, 1); i--; }
    const schoon = []; for (const e of ext) { const v = schoon[schoon.length - 1]; if (v && v.hw === e.hw) { if (e.hw ? e.h > v.h : e.h < v.h) schoon[schoon.length - 1] = e; } else schoon.push(e); }
    for (let i = 0; i < schoon.length; i++) if (schoon[i].hw) {
      const lw = [schoon[i - 1], schoon[i + 1]].filter(e => e && !e.hw).map(e => e.h);
      const verschil = lw.length ? schoon[i].h - lw.reduce((s, x) => s + x) / lw.length : 0;
      if (verschil >= 0.5) hw.push({ t: schoon[i].t, verschil });   // randgeval (bult aan het begin of eind van de reeks) overslaan
    }
  }
  omg._hw = hw; return hw;
}

// stroom (kn, richting waarheen) op een privé-punt op tijdstip t; null als niet beschikbaar
function privePuntStroom(omg, p, t) {
  if (p.reeks) {
    const x = (t - p.reeks.t0) / p.reeks.dt, i = Math.floor(x);
    if (i >= 0 && i < p.reeks.kn.length - 1) {
      const f = x - i, rad = b => b * D2R;
      const u = (1 - f) * p.reeks.kn[i] * Math.sin(rad(p.reeks.dir[i])) + f * p.reeks.kn[i + 1] * Math.sin(rad(p.reeks.dir[i + 1]));
      const v = (1 - f) * p.reeks.kn[i] * Math.cos(rad(p.reeks.dir[i])) + f * p.reeks.kn[i + 1] * Math.cos(rad(p.reeks.dir[i + 1]));
      return { u, v, soort: 'astronomisch', methode: 'reeks' };
    }
  }
  if (p.tabel) {   // fasetabel: { fasen: [min t.o.v. HW HvH], u: [kn], v: [kn], verschil: getijverschil HvH waarbij de tabel geldt }
    const hw = hwHoek(omg); if (!hw.length) return null;
    let lo = 0, hi = hw.length - 1; if (t < hw[0].t - 7 * UUR || t > hw[hi].t + 7 * UUR) return null;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (hw[m].t <= t) lo = m; else hi = m; }
    const h = Math.abs(t - hw[lo].t) <= Math.abs(t - hw[hi].t) ? hw[lo] : hw[hi];
    const fase = (t - h.t) / MIN, F = p.tabel.fasen;
    if (fase < F[0] || fase > F[F.length - 1]) return null;
    let k = 0; while (k < F.length - 2 && F[k + 1] < fase) k++;
    const w = (fase - F[k]) / ((F[k + 1] - F[k]) || 1), sc = h.verschil / p.tabel.verschil;
    return { u: (p.tabel.u[k] * (1 - w) + p.tabel.u[k + 1] * w) * sc, v: (p.tabel.v[k] * (1 - w) + p.tabel.v[k + 1] * w) * sc, soort: 'astronomisch', methode: 'stroomatlas' };
  }
  return null;
}

// stroom langs een tak uit de privé-laag (m/s, positief = richting a → b)
function priveStroom(net, prive, tak, s, t) {
  const n = Math.max(1, Math.round(tak.L / 250)), k = Math.min(n - 1, Math.floor(s / (tak.L / n))), sleutel = tak.i * 10000 + k;
  let p = prive.cache.get(sleutel);
  if (p === undefined) {
    const m = puntOpTak(tak, (k + 0.5) * tak.L / n); let best = null, bd = 2500;
    for (const q of prive.punten) { const d = afstand(q.xy, m); if (d < bd) { bd = d; best = q; } }
    p = best; prive.cache.set(sleutel, p);
  }
  if (!p) return null;
  const st = privePuntStroom(prive.omg || {}, p, t); if (!st) return null;
  const r = richtingOpTak(tak, s);
  return { v: (st.u * r[0] + st.v * r[1]) * KN, soort: 'astronomisch', bron: 'prive', methode: st.methode };
}
