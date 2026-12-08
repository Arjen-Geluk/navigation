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

// Toelichting bij een regel "geen bediening" die op t geldt (bv. "Geen bediening i.v.m. werkzaamheden tot nader bericht."),
// anders null. Zo ziet de schipper waarom een brug niet opengaat (verzoek Arjen 08-12-2026, Merwedebrug Papendrecht).
function geenBedieningReden(net, btId, t) {
  const bt = btId != null ? net.bedientijden[btId] : null; if (!bt) return null;
  const r = regelsOp(bt, t); if (!r) return null;
  const tot = x => x.tot >= 1439 ? 1440 : x.tot;
  const g = r.regels.find(x => x.advies === 'GEEN' && x.note && r.minDag >= x.van && r.minDag < tot(x));
  return g ? g.note.trim() : null;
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

// Aanvraagtermijn (voormelding), gelezen uit de toelichting bij de bedientijden. Herkent onder meer
// "30 minuten voormelding", "minimaal 2 uur van tevoren aanmelden", "drie uur van tevoren", "2-uur tevoren", "een half uur
// van tevoren", "20 minuten vóór de verwachte passagetijd", "7 dagen van te voren", "1 maand van tevoren",
// "uiterlijk 1 dag vooraf, voor 16:00" en "op de voorafgaande werkdag tussen 09:00-16:00".
// Zinnen over bijzondere transporten tellen niet mee. Geen vermelding: 0 (aanvragen bij aankomst, via marifoon of telefoon).
// Uitkomst: { min (ongeveer, om te vergelijken), tekst, dagen?, voor? (minuten na middernacht), werkdag? }.
const _GETAL = { een: 1, 'één': 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, tien: 10, twaalf: 12, veertien: 14, half: 0.5, 'een half': 0.5 };
const _G = /(\d+(?:[.,]\d+)?|een half|een|één|twee|drie|vier|vijf|zes|zeven|acht|tien|twaalf|veertien|half)/.source;
const _E = /(minuten|minuut|min|uren|uur|werkdagen|werkdag|dagen|dag|weken|week|maanden|maand)/.source;
const _VOORAF = /(?:van\s*te\s*voren|tevoren|vooraf|voormelding|v[oó]{2}r\s+(?:de\s+)?(?:verwachte\s+)?(?:passage|aankomst|doorvaart))/.source;
const _RE_TERMIJN = new RegExp(`${_G}[\\s-]*${_E}\\s+${_VOORAF}`, 'gi');
const _RE_VOORMELDING = new RegExp(`voormelding\\s*(?:van\\s*)?${_G}[\\s-]*${_E}`, 'gi');
const _RE_WERKDAG = /(?:voorgaande|voorafgaande)\s+werkdag(?:[^.]{0,40}?\d{1,2}[:.]\d{2}\s*(?:-|–|tot)\s*(\d{1,2})[:.](\d{2}))?/gi;
function _termijn(getal, eenheid) {
  const n = _GETAL[getal.toLowerCase()] ?? parseFloat(getal.replace(',', '.')), e = eenheid.toLowerCase();
  if (/^min/.test(e)) return { min: n };
  if (/^u/.test(e)) return n >= 24 && n % 24 === 0 ? { min: n * 60, dagen: n / 24 } : { min: n * 60 };   // 24 uur = 1 dag (met een tijdstip erbij)
  if (/^werkdag/.test(e)) return { min: n * 1440, dagen: n, werkdag: true };
  if (/^dag/.test(e)) return { min: n * 1440, dagen: n };
  if (/^we/.test(e)) return { min: n * 7 * 1440, dagen: n * 7 };
  return { min: n * 30 * 1440, dagen: n * 30 };
}
function voormelding(net, btId, t) {
  const bt = btId != null ? net.bedientijden[btId] : null; if (!bt) return { min: 0, tekst: '' };
  const op = t != null ? regelsOp(bt, t) : null, per = op?.periode;
  // vaste opening (Arjen 08-12-2026): wisselen in deze periode vaste openingen en openingen op verzoek elkaar af (bv. de
  // Spoorbrug Dordrecht: overdag op vaste tijden, 's nachts op verzoek met 1 uur voormelding), dan geldt de voormelding
  // alleen voor een opening op verzoek. Bruggen die altijd op verzoek gaan (Nieuwe Leuvebrug) houden hun voormelding.
  if (op && per.regels.some(r => r.advies === 'VERZ') && per.regels.some(r => r.advies !== 'VERZ' && r.advies !== 'GEEN')) {
    const nu = op.regels.filter(r => r.advies !== 'GEEN' && op.minDag >= r.van && op.minDag < (r.tot >= 1439 ? 1440 : r.tot));
    if (nu.length && !nu.some(r => r.advies === 'VERZ')) return { min: 0, tekst: '', vast: true };
  }
  // ook de toelichting bij de bedienregel die op tijdstip t geldt (bv. "Alleen op afroep, 24-uur tevoren aanvragen")
  const regelNoten = (op?.regels || []).filter(r => r.note && op.minDag >= r.van && op.minDag < (r.tot >= 1439 ? 1440 : r.tot)).map(r => r.note);
  const zinnen = [...new Set([bt.note, per?.note, ...regelNoten].filter(Boolean))].join('\n').split(/(?<=(?<!\b(?:tel|nr|bgg|ca|o\.a|m\.u\.v))[.!?])\s+|\n/i)   // niet knippen na "tel." en dergelijke
    .map(z => z.trim()).filter(z => z && !/bijzondere\s+transport/i.test(z));
  // tekst: de hele zin uit de toelichting, zodat de schipper ziet hoe en waar aanvragen
  let best = { min: 0, tekst: '' };
  const neem = (v, z) => { if (v.min > best.min) best = { ...v, tekst: z.length > 160 ? z.slice(0, 157) + '…' : z }; };
  for (const z of zinnen) {
    for (const m of z.matchAll(_RE_TERMIJN)) {
      const v = _termijn(m[1], m[2]);
      if (v.dagen) { const u = z.slice(m.index + m[0].length).match(/^[^.]{0,20}?(?:\bvoor|v[oó]{2}r)\s+(\d{1,2})[:.](\d{2})/i); if (u) v.voor = +u[1] * 60 + +u[2]; }
      neem(v, z);
    }
    for (const m of z.matchAll(_RE_VOORMELDING)) neem(_termijn(m[1], m[2]), z);
    for (const m of z.matchAll(_RE_WERKDAG)) neem({ min: 1440, dagen: 1, werkdag: true, ...(m[1] != null ? { voor: +m[1] * 60 + +m[2] } : {}) }, z);
  }
  // op afroep zonder termijn (verzoek Arjen 08-12-2026): geen aanvraagmoment, wel een melding
  if (!best.min) { const z = zinnen.find(z => /afroep/i.test(z)); if (z) best = { min: 0, afroep: true, tekst: z.length > 160 ? z.slice(0, 157) + '…' : z }; }
  return best;
}
// Uiterste moment om een opening op tijdstip tOpen aan te vragen. Bij een termijn in dagen: zoveel (werk)dagen eerder,
// vóór het genoemde tijdstip (of op hetzelfde kloktijdstip als er geen tijd bij staat).
function aanvraagMoment(vm, tOpen) {
  if (!vm?.min) return tOpen;
  if (!vm.dagen) return tOpen - vm.min * MIN;
  let d = middernacht(tOpen);
  for (let i = 0; i < vm.dagen; ) {
    d = middernacht(d - 12 * UUR);
    const l = lokaal(d);
    if (!vm.werkdag || (l.wd !== 0 && l.wd !== 6 && !isFeestdag(d))) i++;
  }
  const l = lokaal(d);
  return lokaalNaarT(l.j, l.m, l.d, vm.voor ?? lokaal(tOpen).minDag);
}
