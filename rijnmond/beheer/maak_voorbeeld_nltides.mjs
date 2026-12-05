// Maakt een VERZONNEN voorbeeldbestand in het XML-formaat van de NLTides-export (File → Export), om de privé-laag te testen
// zonder gegevens met licentie. De waarden zijn bedacht (vaste afvoerstroom plus een kleine sinus), geen echte stroom.
//   node beheer/maak_voorbeeld_nltides.mjs  →  tests/voorbeeld_nltides/VOORBEELD01.xml
import { writeFileSync } from 'node:fs';
const punt = { id: 'VOORBEELD01', lat: 51.9640, lon: 5.2300 };   // Lek bij Culemborg (boven Hagestein, buiten het RWS-model)
const start = Date.UTC(2026, 11, 5, 0, 0) - 3600e3;              // 5-12-2026 00:00 MET
const regels = [];
for (let i = 0; i < 4 * 144; i++) {
  const t = new Date(start + i * 600e3 + 3600e3);                  // MET-klok
  const tekst = `${t.getUTCDate()}-${t.getUTCMonth() + 1}-${t.getUTCFullYear()} ${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`;
  const snelheid = 0.45 + 0.10 * Math.sin(2 * Math.PI * i / 74.5);  // m/s, verzonnen
  regels.push(`    <Rate>\n      <Time>${tekst}</Time>\n      <Speed>${snelheid.toFixed(4)}</Speed>\n      <Bearing>262</Bearing>\n    </Rate>`);
}
writeFileSync(new URL('../tests/voorbeeld_nltides/VOORBEELD01.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<!-- VERZONNEN voorbeeld in het formaat van de NLTides-export; geen echte stroomgegevens. -->
<Stream>
  <Info>
    <ID>${punt.id}</ID>
    <Name>${punt.lat},${punt.lon}</Name>
    <Lat>${punt.lat}</Lat>
    <Lon>${punt.lon}</Lon>
    <StartDate>5-12-2026</StartDate>
    <Duration units="days">4</Duration>
    <SampleRate units="minutes">10</SampleRate>
    <TimeZone>MET</TimeZone>
  </Info>
  <Rates>
${regels.join('\n')}
  </Rates>
</Stream>
`);
console.log('✓ tests/voorbeeld_nltides/VOORBEELD01.xml (verzonnen)');
