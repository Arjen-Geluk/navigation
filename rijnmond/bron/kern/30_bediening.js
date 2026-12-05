// Bedientijden van bruggen en sluizen (VIN: OperatingTimes → perioden → regels).
// Een regel: van/tot in minuten na middernacht (lokale tijd), dagen als zeven tekens zo..za, feest = geldt op feestdagen,
// advies: null (bediend), VERZ (op verzoek), GEEN (niet bediend), RECR/BVAF/BERP/KONV/ZELF/OPEN (bijzondere vormen, gelden als bediend).
// Uitkomst: true (bediend), false (niet bediend), null (geen bedientijden bekend).

function inPeriode(mmdd, p) { return p.van <= p.tot ? mmdd >= p.van && mmdd <= p.tot : mmdd >= p.van || mmdd <= p.tot; }

function regelsOp(bt, t) {
  const l = lokaal(t), per = bt.perioden.find(p => inPeriode(l.mmdd, p));
  if (!per) return null;
  const feest = feestdagen(l.j).has(l.mmdd);
  let regels = per.regels.filter(r => r.dagen[l.wd] === '1' && (!feest || r.feest));
  if (feest) { const f = per.regels.filter(r => r.feest); if (f.length) regels = f; }
  return { regels, minDag: l.minDag, periode: per };
}

function bediend(net, btId, t) {
  const bt = btId != null ? net.bedientijden[btId] : null;
  if (!bt) return null;
  const r = regelsOp(bt, t); if (!r) return false;
  const tot = x => x.tot >= 1439 ? 1440 : x.tot;
  if (r.regels.some(x => x.advies === 'GEEN' && r.minDag >= x.van && r.minDag < tot(x))) return false;
  return r.regels.some(x => x.advies !== 'GEEN' && r.minDag >= x.van && r.minDag < tot(x));
}

// Eerste moment ≥ t waarop bediend wordt (stappen van 5 min, hoogstens 'max' ms vooruit); null als niet gevonden
function volgendeBediening(net, btId, t, max = 3 * DAG) {
  const b0 = bediend(net, btId, t); if (b0 === null) return null; if (b0) return t;
  const stap = 5 * MIN; let x = Math.ceil(t / stap) * stap;
  for (; x <= t + max; x += stap) if (bediend(net, btId, x)) return x;
  return null;
}
// Einde van het lopende bedieningsblok (voor "laatste invaart"), hoogstens 'max' vooruit
function eindeBediening(net, btId, t, max = DAG) {
  if (!bediend(net, btId, t)) return t;
  const stap = 5 * MIN; let x = Math.floor(t / stap) * stap + stap;
  for (; x <= t + max; x += stap) if (!bediend(net, btId, x)) return x;
  return null;
}

// Voormelding in minuten, gelezen uit de toelichting bij de bedientijden (bv. "30 minuten voormelding",
// "minimaal 2 uur van tevoren aanmelden"). Geen vermelding: 0 (aanvragen bij aankomst, via marifoon of telefoon).
function voormelding(net, btId, t) {
  const bt = btId != null ? net.bedientijden[btId] : null; if (!bt) return { min: 0, tekst: '' };
  const per = t != null ? regelsOp(bt, t)?.periode : null;
  const teksten = [bt.note, per?.note].filter(Boolean).join('\n');
  let min = 0, tekst = '';
  for (const m of teksten.matchAll(/(\d+)\s*(minuten|min|uur|uren)\s*(voormelding|van\s*te\s*voren|van\s*tevoren|vooraf)/gi)) {
    const v = +m[1] * (/uur|uren/i.test(m[2]) ? 60 : 1); if (v > min) { min = v; tekst = m[0]; }
  }
  for (const m of teksten.matchAll(/voormelding\s*(?:van\s*)?(\d+)\s*(minuten|min|uur)/gi)) {
    const v = +m[1] * (/uur/i.test(m[2]) ? 60 : 1); if (v > min) { min = v; tekst = m[0]; }
  }
  return { min, tekst };
}
