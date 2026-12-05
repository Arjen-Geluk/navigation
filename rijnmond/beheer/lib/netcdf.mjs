// Minimale lezer voor NetCDF classic (CDF-1) en 64-bit offset (CDF-2), genoeg voor de Matroos-bestanden.
// Geeft { dims, attrs, vars: { naam: { dims, attrs, lees() } } }.
export function leesNetcdf(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 0;
  const u32 = () => { const v = dv.getUint32(p); p += 4; return v; };
  const naam = () => { const n = u32(); const s = buf.subarray(p, p + n).toString('utf8'); p += Math.ceil(n / 4) * 4; return s; };
  if (buf.subarray(0, 3).toString() !== 'CDF') throw new Error('geen NetCDF classic');
  const versie = buf[3]; p = 4;
  const offset = () => { if (versie === 2) { const hi = u32(), lo = u32(); return hi * 2 ** 32 + lo; } return u32(); };
  const numrecs = u32();
  const TYPES = { 1: [1, 'i8'], 2: [1, 'char'], 3: [2, 'i16'], 4: [4, 'i32'], 5: [4, 'f32'], 6: [8, 'f64'] };
  const waarden = (type, n) => {
    const [g, s] = TYPES[type]; const uit = [];
    if (s === 'char') { const t = buf.subarray(p, p + n).toString('utf8').replace(/\0+$/, ''); p += Math.ceil(n / 4) * 4; return t; }
    for (let i = 0; i < n; i++) { const o = p + i * g; uit.push(s === 'i8' ? dv.getInt8(o) : s === 'i16' ? dv.getInt16(o) : s === 'i32' ? dv.getInt32(o) : s === 'f32' ? dv.getFloat32(o) : dv.getFloat64(o)); }
    p += Math.ceil(n * g / 4) * 4; return uit;
  };
  const attrLijst = () => { const tag = u32(), n = u32(); const a = {}; if (!tag && !n) return a; for (let i = 0; i < n; i++) { const k = naam(), type = u32(), m = u32(); a[k] = waarden(type, m); } return a; };
  // dimensies
  let tag = u32(), n = u32(); const dims = [];
  for (let i = 0; i < n; i++) { const k = naam(), len = u32(); dims.push({ naam: k, len: len || numrecs, record: len === 0 }); }
  const attrs = attrLijst();
  tag = u32(); n = u32(); const vars = {};
  const recVars = [];
  for (let i = 0; i < n; i++) {
    const k = naam(), nd = u32(), vd = []; for (let j = 0; j < nd; j++) vd.push(u32());
    const va = attrLijst(), type = u32(), vsize = u32(), begin = offset();
    const v = { naam: k, dims: vd.map(d => dims[d].naam), shape: vd.map(d => dims[d].len), attrs: va, type, vsize, begin, record: vd.length && dims[vd[0]].record };
    vars[k] = v; if (v.record) recVars.push(v);
  }
  const recSize = recVars.length === 1 ? recVars[0].vsize : recVars.reduce((s, v) => s + v.vsize, 0);
  for (const v of Object.values(vars)) {
    v.lees = () => {
      const [g, s] = TYPES[v.type], totaal = v.shape.reduce((a, b) => a * b, 1), uit = s === 'f64' ? new Float64Array(totaal) : s === 'char' ? null : new Float32Array(totaal);
      if (s === 'char') return buf.subarray(v.begin, v.begin + totaal).toString('latin1');
      const get = o => s === 'i8' ? dv.getInt8(o) : s === 'i16' ? dv.getInt16(o) : s === 'i32' ? dv.getInt32(o) : s === 'f32' ? dv.getFloat32(o) : dv.getFloat64(o);
      if (!v.record) { for (let i = 0; i < totaal; i++) uit[i] = get(v.begin + i * g); return uit; }
      const perRec = totaal / numrecs;
      for (let r = 0; r < numrecs; r++) for (let i = 0; i < perRec; i++) uit[r * perRec + i] = get(v.begin + r * recSize + i * g);
      return uit;
    };
  }
  return { dims, attrs, vars, numrecs };
}
