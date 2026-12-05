// Kleine hulpfuncties voor de ophaalscripts: JSON ophalen met herhaalpogingen en een beperkt aantal gelijktijdige verzoeken.
export async function haalJson(url, { pogingen = 4, wacht = 1500 } = {}) {
  let fout;
  for (let i = 0; i < pogingen; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'navigation-rijnmond/1 (ophaalscript)' } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { fout = e; await new Promise(z => setTimeout(z, wacht * (i + 1))); }
  }
  throw new Error(`${url}: ${fout?.message}`);
}
export async function parallel(taken, n = 8) {
  const uit = new Array(taken.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < taken.length) { const k = i++; uit[k] = await taken[k](); } }));
  return uit;
}
