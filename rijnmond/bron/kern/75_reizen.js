// Reizen bewaren en de laatste invoer onthouden (gebruikersvragen 09-12-2026). Alles alleen in deze browser (localStorage
// 'rijnmond.reis' en 'rijnmond.reizen'); er gaat niets naar een server. Hier staan de regels zonder pagina, zodat de tests
// ermee kunnen rekenen; de pagina (ui/30_reis.js en ui/90_start.js) leest en zet de velden.
//
// Een reis: { van, naar, modus ('vensters' | 'vertrek' | 'aankomst'), dag ('2026-12-10'), tijdstip ('2026-12-10T14:30'),
//             vertrek (ms: het gekozen vertrek, venster plus schuif; alleen bij vertrekvensters), schip (id) }
// Een bewaarde reis heeft daarnaast { id, naam, bewaard (ms) }.

// ---- tijd in invoervelden (lokale tijd Europe/Amsterdam) ----
const _z2 = n => String(n).padStart(2, '0');
const naarInvoer = t => { const l = lokaal(t); return `${l.j}-${_z2(l.m)}-${_z2(l.d)}T${_z2(l.u)}:${_z2(l.min)}`; };
const uitInvoer = v => { const m = String(v ?? '').match(/(\d+)-(\d+)-(\d+)T(\d+):(\d+)/); return m ? lokaalNaarT(+m[1], +m[2], +m[3], +m[4] * 60 + +m[5]) : null; };
const datumUitInvoer = v => { const m = String(v ?? '').match(/(\d+)-(\d+)-(\d+)/); return m ? lokaalNaarT(+m[1], +m[2], +m[3], 0) : null; };
const dagInvoer = t => naarInvoer(t).slice(0, 10);

const REIS_MODI = ['vensters', 'vertrek', 'aankomst'];
const REIZEN_MAX = 30;
const tekstId = v => typeof v === 'string' && v.length < 80 ? v : null;

// alleen bekende velden, met het juiste soort; wat niet klopt valt weg (oude of beschadigde opslag)
function schoneReis(r) {
  if (!r || typeof r !== 'object') return null;
  const s = { van: tekstId(r.van), naar: tekstId(r.naar), modus: REIS_MODI.includes(r.modus) ? r.modus : 'vensters',
    dag: datumUitInvoer(r.dag) != null ? String(r.dag).slice(0, 10) : null, tijdstip: uitInvoer(r.tijdstip) != null ? String(r.tijdstip).slice(0, 16) : null,
    vertrek: Number.isFinite(r.vertrek) ? r.vertrek : null, schip: tekstId(r.schip) };
  if (r.id != null) { s.id = tekstId(r.id); s.naam = String(r.naam ?? '').slice(0, 60); s.bewaard = Number.isFinite(r.bewaard) ? r.bewaard : 0; }
  return s;
}
// de dag van een reis (middernacht, lokale tijd): bij vertrekvensters de gekozen dag, anders de dag van het tijdstip
function reisDag(r) {
  const t = r.modus === 'vensters' ? datumUitInvoer(r.dag) : uitInvoer(r.tijdstip);
  return t == null ? null : middernacht(t);
}
// voorbij: de dag ligt vóór vandaag; bij "vertrek op" en "aankomen vóór" ook een tijdstip van vandaag dat al geweest is
function reisVoorbij(r, nu) {
  const d = reisDag(r); if (d == null) return false;
  if (d < middernacht(nu)) return true;
  return r.modus !== 'vensters' && uitInvoer(r.tijdstip) < nu - 5 * MIN;
}
// dezelfde reis op een andere dag: dag, tijdstip en vertrek schuiven mee, met dezelfde klokkentijd
function reisOpDag(r, dagT) {
  const d0 = reisDag(r), d1 = middernacht(dagT), n = { ...r, dag: dagInvoer(d1) };
  const opNieuweDag = t => { if (t == null) return null; const l = lokaal(t), ln = lokaal(d1 + 12 * UUR); return lokaalNaarT(ln.j, ln.m, ln.d, l.minDag); };
  if (d0 == null) return n;
  if (r.tijdstip) { const t = uitInvoer(r.tijdstip), dd = Math.round((middernacht(t) - d0) / DAG), l = lokaal(t), ln = lokaal(d1 + (dd + 0.5) * DAG);
    n.tijdstip = naarInvoer(lokaalNaarT(ln.j, ln.m, ln.d, l.minDag)); }
  n.vertrek = r.vertrek != null && middernacht(r.vertrek) === d0 ? opNieuweDag(r.vertrek) : null;
  return n;
}
// korte naam voor een bewaarde reis: "Leuvehaven → Gouda"
const reisNaam = (vanNaam, naarNaam) => `${vanNaam || '?'} → ${naarNaam || '?'}`.slice(0, 60);

// ---- Mijn reizen: bewaren (nieuwste bovenaan, zelfde reis vervangt de oude), naam wijzigen, verwijderen ----
function maakBewaardeReis(invoer, nu, naam) {
  const r = schoneReis(invoer); if (!r?.van || !r?.naar) return null;
  return { ...r, id: 'r' + nu.toString(36), naam: String(naam || '').trim().slice(0, 60) || reisNaam(r.van, r.naar), bewaard: nu };
}
const zelfdeReis = (a, b) => ['van', 'naar', 'modus', 'dag', 'tijdstip', 'vertrek', 'schip'].every(k => (a[k] ?? null) === (b[k] ?? null));
function reizenMet(lijst, reis) {
  const oud = lijst.find(x => zelfdeReis(x, reis));
  const nieuw = oud ? { ...reis, id: oud.id, naam: oud.naam } : reis;
  return [nieuw, ...lijst.filter(x => x.id !== nieuw.id && x !== oud)].slice(0, REIZEN_MAX);
}
const reizenHernoemd = (lijst, id, naam) => { const n = String(naam ?? '').trim().slice(0, 60); return n ? lijst.map(x => x.id === id ? { ...x, naam: n } : x) : lijst; };
const reizenZonder = (lijst, id) => lijst.filter(x => x.id !== id);
const schoneReizen = v => (Array.isArray(v) ? v : []).map(schoneReis).filter(r => r?.id && r.van && r.naar).slice(0, REIZEN_MAX);

// ---- invoer bij het openen van de pagina ----
// Volgorde: een link met reisgegevens gaat voor op het bewaarde; anders de laatste invoer van deze browser; anders de
// standaard. Ligt de dag van de laatste invoer in het verleden, dan vandaag (met dezelfde klokkentijd als die nog komt)
// en voorbij = true, zodat de pagina dat kort meldt.
function herstelInvoer({ link = null, vorige = null, nu }) {
  const std = { van: null, naar: null, modus: 'vensters', dag: dagInvoer(nu), tijdstip: naarInvoer(nu + 3 * UUR), vertrek: null, schip: null };
  if (link?.get?.('van')) {
    const t = link.get('t'), dag = link.get('dag');
    return { ...std, van: link.get('van'), naar: link.get('naar') || null, modus: REIS_MODI.includes(link.get('modus')) ? link.get('modus') : 'vensters',
      dag: datumUitInvoer(dag) != null ? dag.slice(0, 10) : std.dag, tijdstip: uitInvoer(t) != null ? t.slice(0, 16) : std.tijdstip,
      vertrek: uitInvoer(link.get('vertrek')), bron: 'link', voorbij: false };
  }
  const v = schoneReis(vorige);
  if (!v) return { ...std, bron: 'standaard', voorbij: false };
  const r = { ...std, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)), bron: 'vorige', voorbij: false };
  if (reisVoorbij(r, nu)) {
    const n = reisOpDag(r, nu);
    if (n.tijdstip == null || uitInvoer(n.tijdstip) < nu) n.tijdstip = std.tijdstip;
    return { ...n, vertrek: null, bron: 'vorige', voorbij: true };
  }
  if (r.vertrek != null && r.vertrek < nu) r.vertrek = null;   // het gekozen vertrek is geweest: de pagina kiest opnieuw
  return r;
}
