// Algemene hulpfuncties: eenheden, vlakke meetkunde, lokale tijd (Europe/Amsterdam), feestdagen en de zon.
const KN = 0.514444;                 // 1 knoop in m/s
const MIN = 60000, UUR = 3600000, DAG = 86400000;
const TZ = 'Europe/Amsterdam';
const D2R = Math.PI / 180;

// ---- meetkunde (vlak rond 51,9 N; ruim nauwkeurig genoeg voor afstanden van enkele tientallen km) ----
const LAT0 = 51.9, MX = 111320 * Math.cos(LAT0 * D2R), MY = 110574;
const naarXY = ([lon, lat]) => [lon * MX, lat * MY];
const naarLL = ([x, y]) => [x / MX, y / MY];
const afstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function opLijnstuk(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const f = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  const q = [a[0] + f * dx, a[1] + f * dy];
  return { d: afstand(p, q), f, q };
}

// ---- lokale tijd ----
const _delen = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' });
const _wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const _lokCache = new Map();
function lokaal(t) {   // { j, m, d, u, min, wd (0 = zondag), mmdd, minDag }
  const k = Math.floor(t / MIN); let r = _lokCache.get(k);
  if (r) return r;
  const p = Object.fromEntries(_delen.formatToParts(new Date(k * MIN)).map(x => [x.type, x.value]));
  const u = +p.hour % 24;
  r = { j: +p.year, m: +p.month, d: +p.day, u, min: +p.minute, wd: _wd[p.weekday], mmdd: p.month + p.day, minDag: u * 60 + +p.minute };
  if (_lokCache.size > 200000) _lokCache.clear();
  _lokCache.set(k, r); return r;
}
// UTC-tijdstip van een lokale datum en tijd (j, m, d, minuten na middernacht)
function lokaalNaarT(j, m, d, minDag = 0) {
  let t = Date.UTC(j, m - 1, d) + minDag * MIN - UUR;   // eerst uitgaan van UTC+1
  for (let i = 0; i < 3; i++) { const l = lokaal(t); const verschil = ((l.j - j) * 400 + (l.m - m) * 31 + (l.d - d)) * 1440 + (l.minDag - minDag); if (!verschil) break; t -= verschil * MIN; }
  return t;
}
const middernacht = t => { const l = lokaal(t); return lokaalNaarT(l.j, l.m, l.d, 0); };

// ---- Nederlandse feestdagen (zoals in bedieningsregelingen gebruikelijk) ----
function pasen(j) {   // Gregoriaans, anoniem algoritme
  const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const maand = Math.floor((h + l - 7 * m + 114) / 31), dag = ((h + l - 7 * m + 114) % 31) + 1; return [maand, dag];
}
const _feest = new Map();
function feestdagen(j) {
  if (_feest.has(j)) return _feest.get(j);
  const [pm, pd] = pasen(j), p = Date.UTC(j, pm - 1, pd), dag = n => { const x = new Date(p + n * DAG); return String(x.getUTCMonth() + 1).padStart(2, '0') + String(x.getUTCDate()).padStart(2, '0'); };
  const kd = new Date(Date.UTC(j, 3, 27)).getUTCDay() === 0 ? '0426' : '0427';
  const s = new Set(['0101', dag(0), dag(1), kd, dag(39), dag(49), dag(50), '1225', '1226']);
  if (j % 5 === 0) s.add('0505');
  _feest.set(j, s); return s;
}
const isFeestdag = t => { const l = lokaal(t); return feestdagen(l.j).has(l.mmdd); };

// ---- zon (voor daglicht) ----
function zonHoogte(t, lat, lon) {
  const d = t / DAG - 10957.5, g = (357.529 + 0.98560028 * d) * D2R, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D2R, e = (23.439 - 0.00000036 * d) * D2R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) * 15 * D2R, lha = gmst + lon * D2R - ra;
  return Math.asin(Math.sin(lat * D2R) * Math.sin(dec) + Math.cos(lat * D2R) * Math.cos(dec) * Math.cos(lha)) / D2R;
}
const isDonker = (t, lat = 51.9, lon = 4.5) => zonHoogte(t, lat, lon) < -0.833;   // na zonsondergang / voor zonsopkomst

// ---- weergave ----
// scheidingsteken van uur en minuut: ':' in de kern en de tests, de pagina zet 'h' ("02h15", overal gelijk, 09-12-2026)
let KLOK_TEKEN = ':';
function klok(t) { const l = lokaal(t); return String(l.u).padStart(2, '0') + KLOK_TEKEN + String(l.min).padStart(2, '0'); }
const DAGEN = { nl: ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
// vaste spaties: dag, datum en tijd breken niet over twee regels
function dagKlok(t, taal = 'nl') { const l = lokaal(t); return `${DAGEN[taal][l.wd]} ${l.d}-${l.m} ${klok(t)}`; }
function duurTekst(ms) { const m = Math.round(ms / MIN); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} u ${String(m % 60).padStart(2, '0')}`; }
const komma = (x, n = 1) => x.toFixed(n).replace('.', ',');
const isoUTC = t => new Date(t).toISOString().slice(0, 19) + 'Z';
