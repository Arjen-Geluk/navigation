// Privé-bestand maken uit een NLTides-export (gegevens met licentie, alleen voor thuisgebruik).
// Leest alle XML-bestanden in een map, en schrijft één JSON (formaat 'rijnmond-prive/1') met per punt:
//  - de reeks zelf (stroom per 10 min, astronomisch), en
//  - een fasetabel t.o.v. HW Hoek van Holland (stroomatlas-methode, ONTWERP §6c): per 10 min van −6 u tot +6 u de gemiddelde
//    stroom (u oost, v noord, kn) over alle getijden in de export, met het gemiddelde getijverschil waarbij hij geldt.
//    Daarmee rekent de pagina ook buiten de periode van de export (geschaald naar het getijverschil van die dag).
// Het astronomisch getij van Hoek van Holland komt van RWS (RWsOS, S_4).
//
//   node beheer/nltides.mjs [map] [uitvoer]
//   standaard: ../lokaal/rijnmond/nltides  →  ../lokaal/rijnmond/prive_rijnmond.json  (beide buiten git)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { laadKern } from '../tests/kern.mjs';

const K = laadKern(), MIN = 60000, UUR = 3600000, DAG = 86400000;
const map = resolve(process.argv[2] || new URL('../../lokaal/rijnmond/nltides', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const uit = resolve(process.argv[3] || join(map, '..', 'prive_rijnmond.json'));
const bestanden = readdirSync(map).filter(f => f.toLowerCase().endsWith('.xml')).sort();
if (!bestanden.length) { console.error(`geen XML-bestanden in ${map}`); process.exit(1); }
const prive = K.maakPrive(bestanden.map(f => readFileSync(join(map, f), 'utf8')));
console.log(`${prive.punten.length} punten, ${new Date(prive.van).toISOString()} – ${new Date(prive.tot).toISOString()}`);

// HW Hoek van Holland in de periode (plus een dag rondom)
const astro = await K.haalReeks('HOEK', 'S_4', 'WT', prive.van - DAG, prive.tot + DAG);
if (!astro) { console.error('astronomisch getij Hoek van Holland niet opgehaald'); process.exit(1); }
const hw = K.hwHoek({ stations: { HOEK: { astro } } });
const FASEN = Array.from({ length: 73 }, (_, i) => -360 + i * 10);   // minuten t.o.v. HW
const D2R = Math.PI / 180;
for (const p of prive.punten) {
  const som = FASEN.map(() => ({ u: 0, v: 0, n: 0 })); let verschil = 0, nHw = 0;
  for (const h of hw) {
    if (h.t - 6 * UUR < p.reeks.t0 || h.t + 6 * UUR > p.reeks.t0 + (p.reeks.kn.length - 1) * p.reeks.dt) continue;
    verschil += h.verschil; nHw++;
    FASEN.forEach((f, k) => {
      const x = (h.t + f * MIN - p.reeks.t0) / p.reeks.dt, i = Math.round(x);
      const kn = p.reeks.kn[i], b = p.reeks.dir[i] * D2R;
      som[k].u += kn * Math.sin(b); som[k].v += kn * Math.cos(b); som[k].n++;
    });
  }
  if (!nHw) { console.warn(`${p.id}: geen volledig getij in de export, geen fasetabel`); continue; }
  p.tabel = { fasen: FASEN, u: som.map(s => +(s.u / s.n).toFixed(3)), v: som.map(s => +(s.v / s.n).toFixed(3)), verschil: +(verschil / nHw).toFixed(3), getijden: nHw };
  console.log(`${p.id}: fasetabel uit ${nHw} getij(den), getijverschil HvH ${p.tabel.verschil.toFixed(2)} m`);
}
writeFileSync(uit, JSON.stringify(K.priveNaarJson(prive)));
console.log(`✓ ${uit}\n  Alleen voor eigen gebruik: niet committen, niet delen. In de pagina: Schip → Eigen stroomgegevens laden.`);
