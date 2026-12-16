/* Administración juvenil — app para el ministerio de jóvenes de una iglesia.
   Todo se guarda en este dispositivo (localStorage). Respaldo en archivo desde Ajustes. */
'use strict';
const APPV = 34;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoy = () => { const d = new Date(); return iso(d); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIA = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const fFecha = s => { if(!s) return ''; const d = pd(s); return `${DIA[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; };
const fCorta = s => { if(!s) return ''; const d = pd(s); return `${d.getDate()} ${MES[d.getMonth()].slice(0,3)}`; };
const fHora = h => { if(!h) return ''; let [H, M] = h.split(':').map(Number); const ap = H >= 12 ? 'p. m.' : 'a. m.'; H = H % 12 || 12; return `${H}:${String(M).padStart(2,'0')} ${ap}`; };
const dias = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const money = n => (D.cfg.moneda || '$') + ' ' + (Math.round((+n || 0) * 100) / 100).toLocaleString('es', {minimumFractionDigits:0, maximumFractionDigits:2});
const edad = s => { if(!s || s.startsWith('1900')) return null; const b = pd(s), t = new Date(); let e = t.getFullYear() - b.getFullYear(); if(t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) e--; return e; };
const edadJ = j => { if(!j) return null; if(j.nac && !j.nac.startsWith('1900')) return edad(j.nac); if(j.edadN != null && j.edadN !== '' && j.edadF) return +j.edadN + Math.floor(dias(j.edadF, hoy()) / 365.25); return null; };
function nacDe(d, m, y, e){ // día, mes, año (opcional) y edad (opcional) → {nac, edadN, edadF}
  d = +d || 0; m = +m || 0; y = +y || 0; e = e === '' || e == null ? null : +e;
  if(d && m){
    if(!y && e != null){ const t = new Date(); y = t.getFullYear() - e - ((t.getMonth() + 1 < m || (t.getMonth() + 1 === m && t.getDate() < d)) ? 1 : 0); }
    return {nac:`${y || 1900}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, edadN:null, edadF:null};
  }
  return {nac:'', edadN:e, edadF:e != null ? hoy() : null};
}
const COLORS = ['#7c3aed','#db2777','#0891b2','#059669','#d97706','#4f46e5','#c026d3','#0d9488','#e11d48','#2563eb'];
const colorOf = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const ini = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();

/* ---------- Datos ---------- */
const LS = {get:k => { try{ return localStorage.getItem(k); }catch(e){ return null; } }, set:(k, v) => { try{ localStorage.setItem(k, v); }catch(e){} }, del:k => { try{ localStorage.removeItem(k); }catch(e){} }};
const ART = !!(window.claude && typeof window.claude.use === 'function'); // abierta como artefacto de Claude
const KEY = 'dj.datos';
const DEF = () => ({
  cfg:{grupo:'Administración juvenil', iglesia:'', moneda:'$', faltas:3,
    roles:['Dirige','Himno','Especial','Peticiones','Ofrenda','Anuncio','Predica'],
    tiposSab:['Culto misionero','Culto pro-recepción del Espíritu Santo','Culto evangelístico','Culto especial',''], porAseo:2,
    ministerios:['Alabanza','Ujieres','Danza','Multimedia','Evangelismo','Intercesión'],
    cargos:['Presidente','Vicepresidente','Secretario(a)','Tesorero(a)','Vocal']},
  jovenes:{}, reuniones:{}, eventos:{}, caja:{}, actas:{}, tareas:{}, visitas:{}, aseo:{}, semanas:{}, directiva:{}, sugerencias:{}, chat:{}, pres:{}
});
let D;
const ROL_VIEJO = {'Dirección':'Dirige','Alabanza':'Himno','Oración':'Peticiones','Predicación':'Predica'};
function migrarRoles(){ // pasa del orden de culto genérico al de la iglesia (una sola vez)
  if(D.cfg.ordenV) return; D.cfg.ordenV = 1;
  if(JSON.stringify(D.cfg.roles) === JSON.stringify(['Dirección','Alabanza','Oración','Lectura','Predicación','Ujieres'])){
    D.cfg.roles = DEF().cfg.roles;
    for(const k in D.jovenes){ const j = D.jovenes[k]; if(Array.isArray(j.roles)) j.roles = [...new Set(j.roles.map(r => ROL_VIEJO[r] || r).filter(r => D.cfg.roles.includes(r)))]; }
  }
}
const normJ = j => (j && (j.estado === 'Alejado' ? {...j, estado:'Inactivo'} : j.estado === 'Visitante' ? {...j, estado:'Nuevo'} : j));
try{ D = Object.assign(DEF(), JSON.parse(LS.get(KEY) || 'null') || {}); D.cfg = Object.assign(DEF().cfg, D.cfg); if(!Array.isArray(D.cfg.tiposSab)) D.cfg.tiposSab = DEF().cfg.tiposSab; for(const k in D.jovenes) D.jovenes[k] = normJ(D.jovenes[k]); migrarRoles(); if(D.cfg.grupo === "Ministerio Ad") D.cfg.grupo = "Administración juvenil"; }catch(e){ D = DEF(); }
const saveLocal = () => { try{ localStorage.setItem(KEY, JSON.stringify(D)); }catch(e){ if(!ART) toast('No se pudo guardar: memoria llena'); } };
const save = () => { registrar(); saveLocal(); if(typeof syncLater === 'function') syncLater(); };
const vals = o => Object.entries(o).map(([id, x]) => ({id, ...x}));
const J = () => vals(D.jovenes).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const jn = id => D.jovenes[id]?.nombre || '';
const corto = id => { const n = jn(id).split(/\s+/); return n.length > 1 ? n[0] + ' ' + n[1][0] + '.' : n[0]; };

/* ---------- Iconos ---------- */
const IC = {
  home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  door:'<path d="M3 11l9-7.5 9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3.2-6 6.5-6s6 2.4 6.5 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14c2.7.2 4.6 2.2 5 5"/>',
  check:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M8 13l3 3 5-6"/>',
  cal:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  cash:'<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M6 10v5M18 10v5"/>',
  doc:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/>',
  tasks:'<path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  chart:'<path d="M3 21h18"/><rect x="5" y="11" width="3" height="7"/><rect x="11" y="6" width="3" height="12"/><rect x="17" y="14" width="3" height="4"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  cake:'<path d="M4 21h16v-8H4z"/><path d="M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0M12 13V8M12 5.5c.8-.8.8-1.7 0-2.5-.8.8-.8 1.7 0 2.5z"/>',
  alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  wa:'<path d="M3 21l1.7-5A9 9 0 1 1 8 19.3z"/><path d="M9 9.5c.3 2.5 2.6 4.8 5.5 5.5l1.2-1.3-2-1-1 .8c-1-.5-1.8-1.3-2.3-2.3l.8-1-1-2z"/>',
  phone:'<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  back:'<path d="M15 18l-6-6 6-6"/>',
  wand:'<path d="M15 4V2M15 10V8M11 6H9M21 6h-2M18 3l-1 1M18 9l-1-1M3 21l11-11"/>',
  broom:'<path d="M19 3l-7 7"/><path d="M12.5 9.5l2 2c.8.8.8 2 0 2.8L13 15.8l-4.8-4.8 1.5-1.5c.8-.8 2-.8 2.8 0z"/><path d="M8.2 11L4 15.2c1 3 2.8 4.8 4.8 4.8L13 15.8"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
  download:'<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v4h16v-4"/>',
  print:'<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  clip:'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2.8h6V4M9 10h6M9 14h6M9 18h4"/>',
  heart:'<path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20z"/>',
  idea:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  send:'<path d="M4 12l16-8-6 16-3-7z"/><path d="M11 13l9-9"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  img:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 8"/>',
  star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'
};
const ic = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

/* ---------- Utilidades de interfaz ---------- */
/* Historial: quién cambió qué («Tesorero(a) Luis modificó…») */
const DEV = LS.get('dj.dev') || (() => { const d = uid(); LS.set('dj.dev', d); return d; })();
const VISTO0 = LS.get('dj.visto') || new Date().toISOString();
let LOGSNAP = null;
const miCargo = () => LS.get('dj.cargo') || '';
const quienTxt = (q, c) => [c, q].filter(Boolean).join(' ') || 'Alguien';
const quienYo = () => quienTxt(yoNombre(), miCargo());
const COLN = {jovenes:['la ficha de', 'jóvenes', 'users'], reuniones:['el culto', 'cultos', 'check'], eventos:['el evento', 'eventos', 'cal'], caja:['el movimiento de caja', 'movimientos de caja', 'cash'], actas:['el acta', 'actas', 'doc'], tareas:['la tarea', 'tareas', 'tasks'], visitas:['la visita a', 'visitas', 'door'], aseo:['el turno de aseo', 'turnos de aseo', 'broom'], semanas:['la semana juvenil', 'semanas juveniles', 'star'], cfg:['los ajustes del grupo', 'ajustes', 'gear'], directiva:['la directiva', 'directiva', 'users'], promesas:['las promesas misioneras', 'promesas', 'star'], sugerencias:['la sugerencia', 'sugerencias', 'idea']};
function mapaLog(){ const m = mapa(); for(const k in m) if(/^(cambios|chat|pres)~/.test(k)) delete m[k]; return m; }
function etiqueta(c, x){
  x = x || {};
  if(c === 'reuniones') return [x.tipo || 'Culto', x.fecha ? fFecha(x.fecha) : ''].filter(Boolean).join(' · ');
  if(c === 'caja') return [x.desc || x.cat || (x.tipo === 'in' ? 'Ingreso' : 'Gasto'), x.monto ? money(+x.monto) : ''].filter(Boolean).join(' · ');
  if(c === 'aseo') return [x.area, x.fecha ? fFecha(x.fecha) : ''].filter(Boolean).join(' · ');
  if(c === 'semanas') return x.lema || (x.anio ? String(x.anio) : '');
  if(SING.includes(c)) return '';
  return String(x.nombre || x.titulo || x.desc || x.texto || x.tema || x.fecha || '').slice(0, 60);
}
function frase(e){
  const n = COLN[e.col] || ['un registro', 'registros', 'list'], q = quienTxt(e.quien, e.cargo);
  const obj = e.n > 1 ? `${e.n} ${n[1]}` : e.que ? `${n[0]} «${e.que}»` : n[0];
  return `${q} ${e.acc} ${obj}`;
}
function registrar(){
  if(!LOGSNAP) return;
  const m = mapaLog(), ch = [];
  for(const k in m) if(LOGSNAP[k] !== m[k]) ch.push([k, k in LOGSNAP ? 'modificó' : 'agregó']);
  for(const k in LOGSNAP) if(!(k in m)) ch.push([k, 'borró']);
  if(!ch.length) return;
  const viejo = LOGSNAP; LOGSNAP = m;
  const g = {}; ch.forEach(([k, a]) => { const c = k.split('~')[0], gk = c + '|' + (SING.includes(c) ? 'modificó' : a); (g[gk] = g[gk] || []).push(k); });
  const t = new Date().toISOString(); D.cambios = D.cambios || {};
  const mios = vals(D.cambios).filter(e => e.dev === DEV).sort((a, b) => b.t.localeCompare(a.t));
  Object.entries(g).forEach(([gk, ks]) => {
    const [c, a] = gk.split('|'), k1 = ks.length === 1 ? ks[0] : '';
    let x = null; try{ x = JSON.parse(a === 'borró' ? viejo[ks[0]] : m[ks[0]]); }catch(e){}
    const que = k1 ? etiqueta(c, x) : '';
    // escribir varias veces en lo mismo (p. ej. marcar asistencia) se junta en una sola línea
    const p = k1 && mios.find(e => e.k === k1 && Date.now() - Date.parse(e.t) < 10 * 60e3);
    if(p && a !== 'borró' && p.acc !== 'borró'){ D.cambios[p.id] = {...D.cambios[p.id], t, que}; return; }
    D.cambios[uid()] = {t, quien:yoNombre(), cargo:miCargo(), dev:DEV, acc:a, col:c, n:ks.length, k:k1, que};
  });
  const todos = vals(D.cambios).sort((a, b) => b.t.localeCompare(a.t));
  todos.slice(300).forEach(e => delete D.cambios[e.id]);
}
let colaAv = [], tAv = null;
function avisoCambio(e){
  colaAv.push(e); clearTimeout(tAv);
  tAv = setTimeout(() => {
    const l = colaAv; colaAv = []; LS.set('dj.visto', new Date().toISOString());
    toast(l.length === 1 ? '🔔 ' + frase(l[0]) : `🔔 ${l.length} cambios nuevos de la directiva (Más → Historial de cambios)`);
  }, 900);
}
addEventListener('pagehide', () => LS.set('dj.visto', new Date().toISOString()));
document.addEventListener('visibilitychange', () => { if(document.hidden) LS.set('dj.visto', new Date().toISOString()); });
const hace = t => { const s = (Date.now() - Date.parse(t)) / 1000; if(s < 60) return 'hace un momento'; if(s < 3600) return `hace ${Math.floor(s / 60)} min`; if(s < 86400 && new Date(t).getDate() === new Date().getDate()) return 'hoy, ' + new Date(t).toLocaleTimeString('es', {hour:'numeric', minute:'2-digit'}); return fFecha(t.slice(0, 10)) + ', ' + new Date(t).toLocaleTimeString('es', {hour:'numeric', minute:'2-digit'}); };
const cambioItem = e => `<div class="item cmb">${ic((COLN[e.col] || [, , 'list'])[2])}<div class="tx"><b>${esc(frase(e))}</b><span>${e.dev === DEV ? 'Tú · ' : ''}${hace(e.t)}</span></div></div>`;

/* Logo, entrada con el nombre e instalación */
const LOGO_SVG = "<svg class=\"§c\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><defs><linearGradient id=\"§g\" gradientUnits=\"userSpaceOnUse\" x1=\"70\" y1=\"470\" x2=\"440\" y2=\"50\"><stop offset=\"0\" stop-color=\"#e8380d\"/><stop offset=\".55\" stop-color=\"#f26a0f\"/><stop offset=\"1\" stop-color=\"#ff9a00\"/></linearGradient></defs><rect width=\"512\" height=\"512\" rx=\"112\" fill=\"#8fd8fb\"/><g transform=\"translate(41.0 45.2) scale(0.84)\"><g fill=\"none\" stroke=\"url(#§g)\" stroke-width=\"14\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M244.2 53.9 L246.4 40.9 L265.6 40.9 L267.8 53.9 L273.2 56.1 L283.9 48.5 L297.5 62.1 L289.9 72.8 L292.1 78.2 L305.1 80.4 L305.1 99.6 L292.1 101.8 L289.9 107.2 L297.5 117.9 L283.9 131.5 L273.2 123.9 L267.8 126.1 L265.6 139.1 L246.4 139.1 L244.2 126.1 L238.8 123.9 L228.1 131.5 L214.5 117.9 L222.1 107.2 L219.9 101.8 L206.9 99.6 L206.9 80.4 L219.9 78.2 L222.1 72.8 L214.5 62.1 L228.1 48.5 L238.8 56.1Z\"/><circle cx=\"256\" cy=\"90\" r=\"16\"/><circle cx=\"178\" cy=\"160\" r=\"30\"/><path d=\"M114 262 A64 64 0 0 1 242 262Z\"/><circle cx=\"334\" cy=\"160\" r=\"30\"/><path d=\"M270 262 A64 64 0 0 1 398 262Z\"/><path d=\"M194 334 A62 62 0 0 1 318 334Z\" fill=\"#8fd8fb\"/><circle cx=\"256\" cy=\"232\" r=\"32\" fill=\"#8fd8fb\"/><path d=\"M100 412 L52 352 Q40 338 40 318 L40 214 Q40 186 68 186 Q96 186 96 214 L96 296 L110 286 Q128 276 146 292 L214 360 Q226 374 226 392 L226 412\" fill=\"#8fd8fb\"/><path d=\"M96 296 L96 312 Q96 326 108 338 L132 362\"/><rect x=\"92\" y=\"412\" width=\"140\" height=\"44\" rx=\"6\" fill=\"#8fd8fb\"/><path d=\"M412 412 L460 352 Q472 338 472 318 L472 214 Q472 186 444 186 Q416 186 416 214 L416 296 L402 286 Q384 276 366 292 L298 360 Q286 374 286 392 L286 412\" fill=\"#8fd8fb\"/><path d=\"M416 296 L416 312 Q416 326 404 338 L380 362\"/><rect x=\"280\" y=\"412\" width=\"140\" height=\"44\" rx=\"6\" fill=\"#8fd8fb\"/></g></g></svg>";
let nLogo = 0;
const logo = (c = '') => { const p = 'lg' + (++nLogo); return LOGO_SVG.replace(/§c/, c).replace(/§/g, p); };
const nomP = t => String(t || '').trim().replace(/\s+/g, ' ').split(' ').map(w => w ? w[0].toLocaleUpperCase('es') + w.slice(1) : w).join(' ');
const yoNombre = () => (LS.get('dj.yo') || '').trim();
const OTROS_CARGOS = ['Colaborador(a)'];
function pasoCargo(el, n){
  const cs = [...new Set([...(D.cfg.cargos || []), ...OTROS_CARGOS])];
  el.querySelector('.gbox').innerHTML = `${logo('glogo')}<h1>Hola, ${esc(n.split(' ')[0])} 👋</h1><p class="gsub">¿Qué cargo tienes en la directiva?</p>
  <form id="gc" autocomplete="off"><div class="gcargos">${cs.map(c => `<button type="button" class="gcar" data-c="${esc(c)}">${esc(c)}</button>`).join('')}<button type="button" class="gcar" data-c="__otro">Otro…</button></div>
  <input name="o" placeholder="Escribe tu cargo" maxlength="40" hidden>
  <button class="pri gbtn" type="submit">Ingresar</button><button type="button" class="gno" data-c="__no">No soy de la directiva</button></form>`;
  const f = $('#gc', el); let sel = '';
  $$('.gcar', f).forEach(b => b.onclick = () => { $$('.gcar', f).forEach(x => x.classList.toggle('on', x === b)); sel = b.dataset.c; f.o.hidden = sel !== '__otro'; if(sel === '__otro') f.o.focus(); });
  const fin = c => { LS.set('dj.cargo', c); el.classList.add('out'); document.body.classList.remove('gated'); setTimeout(() => el.remove(), 400); render(); toast('¡Bienvenido(a), ' + quienTxt(n.split(' ')[0], c) + '! 🙌'); };
  $('.gno', f).onclick = () => fin('');
  f.onsubmit = ev => { ev.preventDefault(); const c = sel === '__otro' ? nomP(f.o.value) : sel; if(!c){ toast('Elige tu cargo'); return; } fin(c); };
}
function entrada(){
  if((yoNombre() && LS.get('dj.cargo') !== null) || $('#gate')) return;
  const el = document.createElement('div'); el.id = 'gate';
  el.innerHTML = `<div class="gbox">${logo('glogo')}<h1>Administración juvenil</h1><p class="gsub">La app de la directiva de jóvenes</p>
  <form id="gf" autocomplete="off"><label class="f"><span>¿Cómo te llamas?</span><input name="n" placeholder="Escribe tu nombre" maxlength="40" autocapitalize="words" enterkeyhint="go"></label>
  <button class="pri gbtn" type="submit">Ingresar</button></form>
  <blockquote>«Ninguno tenga en poco tu juventud; pero sé ejemplo de los fieles en palabra, en conversación, en caridad, en espíritu, en fe, en limpieza.»<cite>1 Timoteo 4:12</cite></blockquote></div>`;
  document.body.appendChild(el); document.body.classList.add('gated');
  if(yoNombre()){ pasoCargo(el, yoNombre()); return; }
  const f = $('#gf', el); setTimeout(() => { try{ f.n.focus(); }catch(e){} }, 350);
  f.onsubmit = ev => {
    ev.preventDefault(); const n = nomP(f.n.value);
    if(!n){ f.n.focus(); f.n.classList.add('err'); toast('Escribe tu nombre para ingresar'); return; }
    LS.set('dj.yo', n); pasoCargo(el, n);
  };
}
function versoInicio(){ // versículo al abrir la app (toque o 4,5 s para seguir)
  if($('#verso')) return;
  const el = document.createElement('div'); el.id = 'verso'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Versículo');
  el.innerHTML = `<div class="vbox">${logo('glogo')}<blockquote>«Completad mi gozo, sintiendo lo mismo, teniendo el mismo amor, unánimes, sintiendo una misma cosa.»<cite>Filipenses 2:2</cite></blockquote><p class="vtoca">Toca para continuar</p></div>`;
  document.body.appendChild(el);
  let t; const fin = () => { clearTimeout(t); if(el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 400); };
  el.onclick = fin; t = setTimeout(fin, 4500);
}
function cambiarNombre(){
  const cs = [...new Set([...(D.cfg.cargos || []), ...OTROS_CARGOS, miCargo()])].filter(Boolean);
  form('Tu nombre y cargo', [{k:'n', label:'¿Cómo te llamas?', req:true, ph:'Escribe tu nombre'}, {k:'c', label:'Cargo en la directiva', type:'select', opts:[['', 'No soy de la directiva'], ...cs]}, {k:'t', label:'Tu celular (para que la directiva te llame por WhatsApp)', type:'tel', ph:'Con código de país, ej. +51 987 654 321'}], {n:yoNombre(), c:miCargo(), t:LS.get('dj.tel') || ''}, o => { LS.set('dj.yo', nomP(o.n)); LS.set('dj.cargo', o.c || ''); LS.set('dj.tel', String(o.t || '').trim()); latido(); toast('Listo, ' + quienTxt(nomP(o.n).split(' ')[0], o.c)); });
}
let instEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; if(['', '#inicio', '#mas'].includes(location.hash)) render(); });
window.addEventListener('appinstalled', () => { instEv = null; LS.set('dj.inst', '1'); toast('¡Listo! La app ya está en tu pantalla de inicio'); });
const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => { try{ return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }catch(e){ return false; } };
const puedeInstalar = () => !ART && !instalada() && location.protocol.startsWith('http');
function instalar(){
  if(instEv){ const e = instEv; e.prompt(); e.userChoice.then(r => { instEv = null; if(r.outcome === 'accepted') LS.set('dj.inst', '1'); render(); }).catch(() => {}); return; }
  const pasos = esIOS()
    ? ['Abre esta página en <b>Safari</b>.', 'Toca el botón <b>Compartir</b> (el cuadro con la flecha hacia arriba).', 'Elige <b>«Agregar a inicio»</b> y toca <b>Agregar</b>.']
    : ['Abre esta página en <b>Google Chrome</b>.', 'Toca el menú <b>⋮</b> (arriba a la derecha).', 'Elige <b>«Instalar app»</b> o <b>«Agregar a la pantalla principal»</b>.'];
  sheet(`<div class="inst">${logo('ilogo')}<h2>Instalar Administración juvenil</h2><p class="mute">Quedará en tu pantalla de inicio como cualquier app: se abre a pantalla completa y funciona sin internet.</p></div>
  <ol class="ipasos">${pasos.map(p => `<li>${p}</li>`).join('')}</ol><button class="pri" style="width:100%" data-ok>Entendido</button>`, el => { $('[data-ok]', el).onclick = closeSheet; });
}
function toast(t){ $$('.toast').forEach(x => x.remove()); const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 2600 + Math.min(3000, t.length * 30)); }
function sheet(html, onOpen){
  closeSheet();
  const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`;
  s.addEventListener('click', e => { if(e.target === s) closeSheet(); });
  document.body.appendChild(s); document.body.style.overflow = 'hidden';
  onOpen && onOpen(s.firstChild);
  const f = s.querySelector('input:not([type=checkbox]),textarea'); if(f && matchMedia('(min-width:700px)').matches) f.focus();
  return s.firstChild;
}
function closeSheet(){ const had = $$('.sheet').length; $$('.sheet').forEach(x => x.remove()); document.body.style.overflow = ''; if(had && SY.pend){ SY.pend = false; setTimeout(() => { if(!$('.sheet')) render(); }); } }
addEventListener('keydown', e => { if(e.key === 'Escape') closeSheet(); });
function confirmar(msg, ok, btn = 'Borrar'){
  sheet(`<h2>${esc(msg)}</h2><p class="mute">Esta acción no se puede deshacer.</p><div class="row end"><button data-x>Cancelar</button><button class="pri" data-ok style="background:var(--bad);border-color:var(--bad)">${esc(btn)}</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet; $('[data-ok]', el).onclick = () => { closeSheet(); ok(); };
  });
}
/* Formulario genérico: fields = [{k,label,type,opts,req,ph}] */
function form(title, fields, v, onSave, onDel){
  const fh = f => {
    const val = v[f.k] ?? f.def ?? '';
    const lab = `<span>${esc(f.label)}${f.req ? ' *' : ''}</span>`;
    if(f.type === 'select') return `<label class="f">${lab}<select name="${f.k}">${f.opts.map(o => { const [ov, ot] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(val) ? 'selected' : ''}>${esc(ot)}</option>`; }).join('')}</select></label>`;
    if(f.type === 'textarea') return `<label class="f">${lab}<textarea name="${f.k}" placeholder="${esc(f.ph || '')}">${esc(val)}</textarea></label>`;
    if(f.type === 'multi') return `<div class="f" style="margin-bottom:12px"><span class="small mute" style="font-weight:600;display:block;margin-bottom:6px">${esc(f.label)}</span><div class="chk">${f.opts.map(o => { const [ov, ot] = Array.isArray(o) ? o : [o, o]; return `<label><input type="checkbox" name="${f.k}" value="${esc(ov)}" ${(val || []).includes(ov) ? 'checked' : ''}>${esc(ot)}</label>`; }).join('') || '<span class="mute small">No hay opciones todavía.</span>'}</div></div>`;
    if(f.type === 'list') return `<label class="f">${lab}<input name="${f.k}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" list="dl-${f.k.replace(/\W/g, '_')}" autocomplete="off"><datalist id="dl-${f.k.replace(/\W/g, '_')}">${f.opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>`;
    if(f.type === 'bool') return `<div class="chk" style="margin-bottom:12px"><label><input type="checkbox" name="${f.k}" ${val ? 'checked' : ''}>${esc(f.label)}</label></div>`;
    return `<label class="f">${lab}<input name="${f.k}" type="${f.type || 'text'}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" ${f.type === 'number' ? 'inputmode="decimal" step="any"' : ''} ${f.type === 'tel' ? 'inputmode="tel"' : ''}></label>`;
  };
  const rows = []; for(let i = 0; i < fields.length; i++){ const f = fields[i]; if(f.half && fields[i+1]?.half){ rows.push(`<div class="grid">${fh(f)}${fh(fields[i+1])}</div>`); i++; } else rows.push(fh(f)); }
  sheet(`<h2>${esc(title)}</h2><form>${rows.join('')}<div class="row end" style="margin-top:6px">${onDel ? '<button type="button" class="bad" data-del style="margin-right:auto">Borrar</button>' : ''}<button type="button" data-x>Cancelar</button><button class="pri">Guardar</button></div></form>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    if(onDel) $('[data-del]', el).onclick = () => confirmar('¿Borrar este registro?', () => { onDel(); save(); render(); });
    $('form', el).onsubmit = e => {
      e.preventDefault(); const o = {};
      for(const f of fields){
        if(f.type === 'multi') o[f.k] = $$(`[name="${f.k}"]:checked`, el).map(x => x.value);
        else if(f.type === 'bool') o[f.k] = $(`[name="${f.k}"]`, el).checked;
        else { let x = $(`[name="${f.k}"]`, el).value.trim(); if(f.type === 'number') x = x === '' ? '' : +x.replace(',', '.'); o[f.k] = x; }
        if(f.req && (o[f.k] === '' || o[f.k] == null)){ toast(`Falta: ${f.label}`); return; }
      }
      const bad = fields.valid && fields.valid(o); if(bad){ toast(bad); return; }
      closeSheet(); onSave(o); save(); render();
    };
  });
}
function compartir(titulo, texto){
  sheet(`<h2>${esc(titulo)}</h2><pre class="share">${esc(texto)}</pre><div class="row end" style="margin-top:12px"><button data-c>Copiar</button>${navigator.share ? '<button data-s>' + ic('share') + ' Compartir</button>' : ''}<a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(texto)}">${ic('wa')} WhatsApp</a></div>`, el => {
    $('[data-c]', el).onclick = async () => { try{ await navigator.clipboard.writeText(texto); toast('Copiado'); }catch(e){ toast('No se pudo copiar'); } };
    const s = $('[data-s]', el); if(s) s.onclick = () => navigator.share({title:titulo, text:texto}).catch(() => {});
  });
}
const waLink = (tel, txt = '') => { let t = String(tel || '').replace(/[^\d+]/g, ''); if(t.startsWith('+')) t = t.slice(1); return `https://wa.me/${t}${txt ? '?text=' + encodeURIComponent(txt) : ''}`; };
const av = (n, s = 40) => `<span class="av" style="background:${colorOf(n)};width:${s}px;height:${s}px">${esc(ini(n))}</span>`;
const phd = (t, sub, acts = '') => `<div class="phd"><div class="phd-t"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="row phd-a">${acts}</div>` : ''}</div>`;
const kpis = l => `<div class="kpis">${l.map(([n, t, c]) => `<div class="${c || ''}"><b>${n}</b><span>${t}</span></div>`).join('')}</div>`;
const fbox = f => `<div class="fbox"><b>${pd(f).getDate()}</b><span>${MES[pd(f).getMonth()].slice(0, 3)}</span></div>`;
const grupoMes = l => { const m = []; l.forEach(x => { const k = x.fecha.slice(0, 7); let g = m.find(y => y[0] === k); if(!g) m.push(g = [k, []]); g[1].push(x); }); return m; };
const mesTit = ym => MES[+ym.slice(5, 7) - 1][0].toUpperCase() + MES[+ym.slice(5, 7) - 1].slice(1) + ' ' + ym.slice(0, 4);
const empty = (icon, t, btn) => `<div class="empty">${ic(icon)}<p>${t}</p>${btn || ''}</div>`;

/* ---------- Cálculos ---------- */
const reunionesOrd = () => vals(D.reuniones).sort((a, b) => b.fecha.localeCompare(a.fecha));
function faltasSeguidas(id){
  const j = D.jovenes[id]; let n = 0;
  for(const r of reunionesOrd()){ if(j.alta && r.fecha < j.alta) break; if((r.presentes || []).includes(id)) break; n++; }
  return n;
}
function ultimaAsist(id){ const r = reunionesOrd().find(r => (r.presentes || []).includes(id)); return r ? r.fecha : null; }
function enRiesgo(){ return J().filter(j => j.estado !== 'Inactivo' && D.reuniones && Object.keys(D.reuniones).length >= D.cfg.faltas && faltasSeguidas(j.id) >= D.cfg.faltas); }
function cumples(desde = 0, hasta = 7){
  const t = new Date(); t.setHours(0,0,0,0);
  return J().filter(j => j.nac).map(j => { const b = pd(j.nac); let n = new Date(t.getFullYear(), b.getMonth(), b.getDate()); if(n < t) n = new Date(t.getFullYear() + 1, b.getMonth(), b.getDate()); return {...j, prox:iso(n), en:Math.round((n - t) / 864e5), cumple:n.getFullYear() - b.getFullYear()}; })
    .filter(x => x.en >= desde && x.en <= hasta).sort((a, b) => a.en - b.en);
}
const proxEventos = () => vals(D.eventos).filter(e => e.fecha >= hoy() || (e.sinDia && e.fecha.slice(0, 7) >= hoy().slice(0, 7))).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
const tareasPend = () => vals(D.tareas).filter(t => !t.hecho).sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'));

/* ---------- Rutas ---------- */
const NAV = [['agenda','Programa','cal'],['jovenes','Jóvenes','users'],['asistencia','Cultos','check'],['ordenes','Órdenes','clip'],['aseo','Aseo','broom'],['visitas','Visitas','door'],['caja','Finanzas','cash']];
const NAV2 = [['chat','Chat de la directiva','chat'],['simpatizantes','Simpatizantes','heart'],['buzon','Buzón de la directiva','idea'],['semana','Semana juvenil','star'],['cumples','Cumpleaños','cake'],['servicio','Registro de servicio','chart'],['misiones','Ofrendas misioneras','star'],['directiva','Directiva y actas','users'],['tareas','Tareas','tasks'],['ajustes','Ajustes','gear']];
const SUB = {joven:'jovenes', reunion:'asistencia', evento:'agenda', rol:'ordenes', semana:'agenda', misiones:'caja'};
function route(){ const [r, id] = (location.hash.slice(1) || 'inicio').split('/'); return {r, id:id && decodeURIComponent(id)}; }
const go = h => { location.hash = h; };
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
function render(){
  const {r, id} = route(), V = $('#view'), act = SUB[r] || r;
  const bs = $('#bsearch'); if(bs) bs.onclick = buscar;
  $('#gname').textContent = 'Administración juvenil'; $('#gsub').textContent = [D.cfg.grupo, D.cfg.iglesia].filter(Boolean).filter((s, i, a) => a.indexOf(s) === i && s !== 'Administración juvenil').join(' · ') || 'Ministerio de jóvenes';
  const nl = ([k, t, i], c = '') => `<a href="#${k}" class="${c} ${act === k ? 'on' : ''}">${ic(i)}<span>${t}</span></a>`;
  $('#nav').innerHTML = nl(['inicio', 'Inicio', 'home'], 'dsk') + NAV.map(x => nl(x)).join('') + `<div class="xnav"><span class="nlab">Cronogramas y herramientas</span>${NAV2.map(x => nl(x)).join('')}</div>`;
  $('#fab').hidden = true;
  setTimeout(() => { ligero(); latido(); }, 0);
  (VIEWS[r] || VIEWS.inicio)(V, id);
}
const fab = fn => { const f = $('#fab'); f.hidden = false; f.onclick = fn; };

/* ---------- Vistas ---------- */
const VIEWS = {};

const QA = [['asis','check','Asistencia y ofrenda'],['orden','clip','Orden de culto'],['aseo','broom','Turno de aseo'],['visita','door','Programar visita'],['joven','users','Nuevo joven'],['simp','heart','Nuevo simpatizante'],['sug','idea','Sugerencia o novedad'],['in','cash','Ingreso o gasto']];
const qaRun = k => ({asis:nuevaReunion, orden:() => editOrden(), aseo:() => editAseo(), visita:() => editVisita(), joven:() => editJoven(), simp:() => editJoven(null, {simp:true}), sug:() => editSug(), in:() => go('caja')})[k]();
function pasos(){
  return [
    ['Nombre del grupo y de la iglesia', !!D.cfg.iglesia, editCfg],
    ['Cargar la lista de jóvenes', J().length >= 5, importarJovenes],
    ['Fechas de nacimiento (para los cumpleaños)', J().length > 0 && J().filter(j => j.nac).length >= J().length * .6, () => go('cumples')],
    ['Preparar el orden de culto del sábado', proxEventos().some(e => TIPOS.includes(e.tipo)), () => go('ordenes')],
    ['Compartir los datos con la directiva', enLinea(), () => go('ajustes')]
  ];
}
function bienvenida(V){
  V.innerHTML = `<div class="hero"><div class="logo-xl">${logo()}</div><h1>Bienvenidos a Administración juvenil</h1><p>Todo el trabajo del ministerio de jóvenes en un solo lugar: programación, jóvenes, cultos, visitas y finanzas.</p></div>
  <div class="steps">
    <button class="step" id="w1"><b>1</b><div><strong>Configura tu grupo</strong><span>Nombre del grupo, iglesia y moneda.</span></div></button>
    <button class="step" id="w2"><b>2</b><div><strong>Carga la lista de jóvenes</strong><span>Pégala desde Excel, Word, un PDF o WhatsApp. O agrégalos uno por uno.</span></div></button>
    <button class="step" id="w3"><b>3</b><div><strong>Prepara los cronogramas</strong><span>Órdenes de culto, aseo y visitas, listos para compartir por WhatsApp.</span></div></button>
  </div>
  ${puedeInstalar() ? `<div class="card instc" style="margin-top:14px">${logo('ilogo')}<div style="flex:1;min-width:0"><b>Instala la app en tu celular</b><div class="small mute">Ábrela desde tu pantalla de inicio, a pantalla completa y sin internet.</div><div class="row" style="margin-top:8px"><button class="pri sm" id="wIns">Instalar</button></div></div></div>` : ''}
  <div class="row" style="justify-content:center;margin-top:14px"><button id="demo">Ver con datos de ejemplo</button>${ART ? '' : '<button id="unir">Ya tengo grupo: unirme a la directiva</button>'}</div>
  <div class="feat">${[['cal', 'Programación anual', 'agenda'], ['users', 'Directorio de jóvenes', 'jovenes'], ['clip', 'Órdenes de culto', 'ordenes'], ['broom', 'Cronograma de aseo', 'aseo'], ['door', 'Cronograma de visitas', 'visitas'], ['heart', 'Simpatizantes', 'simpatizantes'], ['idea', 'Buzón de la directiva', 'buzon'], ['cash', 'Ofrendas y finanzas', 'caja']].map(([i, t, r]) => `<button type="button" data-ir="${r}">${ic(i)}<span>${t}</span></button>`).join('')}</div>
  <p class="small mute" style="text-align:center">${ART ? 'Los datos se comparten con quienes tengan acceso a esta página.' : 'Los datos se guardan en este celular. Luego puedes compartirlos con la directiva desde Ajustes.'}</p>`;
  const wi = $('#wIns'); if(wi) wi.onclick = instalar; $$('[data-ir]', V).forEach(b => b.onclick = () => go(b.dataset.ir)); $('#w1').onclick = editCfg; $('#w2').onclick = importarJovenes; $('#w3').onclick = () => go('ordenes'); $('#demo').onclick = demo; const u = $('#unir'); if(u) u.onclick = () => go('ajustes');
}
VIEWS.inicio = V => {
  const js = J(), act = js.filter(j => j.estado !== 'Inactivo').length, ult = reunionesOrd()[0];
  const ries = enRiesgo(), cu = cumples(0, 7), ev = proxEventos().slice(0, 4), ta = tareasPend().slice(0, 4);
  if(!js.length && !Object.keys(D.reuniones).length){ bienvenida(V); return; }
  const mesIni = hoy().slice(0, 8) + '01', rm = vals(D.reuniones).filter(r => r.fecha >= mesIni);
  const prom = rm.length ? Math.round(rm.reduce((s, r) => s + (r.presentes || []).length + (+r.visitas || 0), 0) / rm.length) : 0;
  const hr = new Date().getHours(), ps = pasos(), hechos = ps.filter(x => x[1]).length, verPasos = hechos < ps.length && LS.get('dj.pasos') !== '0';
  const fh = fFecha(hoy());
  const ultC = vals(D.cambios || {}).filter(e => e.dev !== DEV).sort((a, b) => b.t.localeCompare(a.t)).slice(0, 3);
  setTimeout(() => { const h = $('#hc'); if(h && ultC.length){ h.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b>Cambios de la directiva</b><button class="sm" onclick="go('cambios')">Ver todo</button></div><div class="list">${ultC.map(cambioItem).join('')}</div>`; h.hidden = false; } }, 0);
  setTimeout(() => { const a = $('#iIns'), b = $('#iOcu'); if(a) a.onclick = instalar; if(b) b.onclick = () => { LS.set('dj.instOcu', '1'); render(); }; }, 0);
  const yo = yoNombre().split(' ')[0], verInst = puedeInstalar() && LS.get('dj.instOcu') !== '1';
  V.innerHTML = `<div class="hello"><h1>${hr < 12 ? 'Buenos días' : hr < 19 ? 'Buenas tardes' : 'Buenas noches'}${yo ? ', ' + esc(yo) : ''}</h1><p class="mute">${fh[0].toUpperCase() + fh.slice(1)} de ${new Date().getFullYear()}</p></div>
  ${verInst ? `<div class="card instc">${logo('ilogo')}<div style="flex:1;min-width:0"><b>Instala la app en tu celular</b><div class="small mute">Ábrela desde tu pantalla de inicio, a pantalla completa y sin internet.</div><div class="row" style="margin-top:8px"><button class="pri sm" id="iIns">Instalar</button><button class="sm" id="iOcu">Ahora no</button></div></div></div>` : ''}
  ${enLinea() ? `<a class="card onl" href="#chat"><div style="flex:1;min-width:0"><div class="row" style="justify-content:space-between"><b>${ic('chat')} Directiva en la app</b><span class="btn sm">Abrir chat${chatNuevos() ? ` <span class="pill bad">${chatNuevos()}</span>` : ''}</span></div><div data-pres style="margin-top:8px">${presHtml()}</div></div></a>` : ''}
  <div class="card" id="hc" hidden></div>
  ${verPasos ? `<div class="card pasos"><div class="row" style="justify-content:space-between"><b>Primeros pasos · ${hechos} de ${ps.length}</b><button class="sm" id="pOcu">Ocultar</button></div><div class="bar" style="margin:8px 0 6px"><i style="width:${hechos / ps.length * 100}%"></i></div>${ps.map(([t, ok], i) => `<button class="paso ${ok ? 'ok' : ''}" data-paso="${i}"><span class="ck">${ok ? '✓' : i + 1}</span>${esc(t)}</button>`).join('')}</div>` : ''}
  <div class="grid g4" style="margin-bottom:12px">
    <button class="stat" onclick="go('jovenes')"><b>${act}</b><span>jóvenes activos de ${js.length}</span></button>
    <button class="stat" onclick="go('asistencia')"><b>${prom}</b><span>asistencia promedio del mes</span></button>
    <button class="stat" onclick="go('caja')"><b style="font-size:22px">${money(saldo())}</b><span>en caja · misiones ${money(saldo('misiones'))}</span></button>
    <button class="stat" onclick="go('tareas')"><b>${tareasPend().length}</b><span>tareas pendientes</span></button>
  </div>
  <div class="qa">${QA.map(([k, i, t]) => `<button data-qa="${k}">${ic(i)}<span>${t}</span></button>`).join('')}</div>
  ${(() => { const r = recordatorios(); return r.length ? `<div class="card" style="border-color:var(--warn);background:var(--warnb)"><div class="row" style="justify-content:space-between"><b class="row" style="gap:6px">${ic('bell')} Se acerca</b><a class="btn sm" href="#agenda">Programación</a></div>${r.map(e => `<div class="row" style="justify-content:space-between;border-top:1px solid rgba(0,0,0,.06);margin-top:8px;padding-top:8px;flex-wrap:nowrap"><a href="#evento/${e.id}" style="color:inherit;text-decoration:none;min-width:0;flex:1"><b style="display:block">${esc(e.titulo)}</b><span class="small mute">${cuandoTxt(e)}</span></a><div style="text-align:right;flex:none"><b style="display:block">${faltanTxt(faltan(e), e)}</b><button class="sm" data-rec="${e.id}" style="margin-top:4px">${ic('wa')} Recordar</button></div></div>`).join('')}</div>` : ''; })()}
  <div class="dash">
  ${(() => { const sab = sabados(hoy(), iso(new Date(Date.now() + 7 * 864e5)))[0]; if(!sab) return ''; const e = vals(D.eventos).find(x => x.fecha === sab && TIPOS.includes(x.tipo)), a = vals(D.aseo).find(x => x.fecha === sab);
    return `<section><h2>${ic('star')} ${sab === hoy() ? 'Hoy sábado' : 'Este sábado'} · ${fCorta(sab)}</h2><div class="card">${e ? `<a href="#evento/${e.id}" style="color:inherit;text-decoration:none"><b>${esc(e.titulo)}</b>${e.hora ? ' · ' + fHora(e.hora) : ''}<div class="small" style="margin-top:6px;line-height:1.6">${Object.entries(e.roles || {}).filter(([, v]) => rolNames(v)).map(([r, v]) => `<span class="mute">${esc(r)}:</span> ${esc(rolNames(v))}`).join('<br>')}</div></a>` : `<span class="mute">No hay orden de culto.</span> <a href="#ordenes">Preparar orden de culto</a>`}
    <div class="small" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)"><span class="mute">Aseo:</span> ${a ? esc(aseoNom(a).join(', ')) : '<a href="#aseo">sin asignar</a>'}</div></div></section>`; })()}
  ${(() => { const vs = visProg().filter(v => v.fecha <= iso(new Date(Date.now() + 7 * 864e5))); return vs.length ? `<section><div class="row" style="justify-content:space-between"><h2>${ic('door')} Visitas programadas</h2><a class="btn sm" href="#visitas">Cronograma</a></div><div class="list">${vs.slice(0, 5).map(visitaItem).join('')}</div></section>` : ''; })()}
  ${(() => { const n = vals(D.sugerencias).filter(x => x.estado === 'Nueva' || !x.estado); const u = vals(D.sugerencias).sort((a, b) => b.t.localeCompare(a.t)).slice(0, 2); return u.length ? `<section><div class="row" style="justify-content:space-between"><h2>${ic('idea')} Buzón de la directiva${n.length ? ` <span class="pill">${n.length} nuevas</span>` : ''}</h2><a class="btn sm" href="#buzon">Ver todo</a></div><div class="list">${u.map(sugItem).join('')}</div></section>` : ''; })()}
  ${ries.length ? `<section><div class="row" style="justify-content:space-between"><h2>${ic('alert')} Necesitan una visita</h2><a class="btn sm" href="#visitas">Ir a Visitas</a></div><p class="small mute" style="margin-top:-6px">Faltaron a las últimas ${D.cfg.faltas} reuniones o más.</p><div class="list">${ries.slice(0, 6).map(j => `<div class="item" onclick="go('joven/${j.id}')">${av(j.nombre)}<div class="tx"><b>${esc(j.nombre)}</b><span>${faltasSeguidas(j.id)} faltas seguidas${ultimaAsist(j.id) ? ' · vino por última vez el ' + fCorta(ultimaAsist(j.id)) : ''}</span></div>${j.tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(j.tel, `¡Hola ${j.nombre.split(' ')[0]}! Te hemos extrañado en el culto de jóvenes. ¿Cómo estás? Estamos orando por ti 🙏`)}">${ic('wa')}</a>` : ''}</div>`).join('')}</div></section>` : ''}
  ${cu.length ? `<section><div class="row" style="justify-content:space-between"><h2>${ic('cake')} Cumpleaños de esta semana</h2><a class="btn sm" href="#cumples">Ver todos</a></div><div class="list">${cu.map(j => `<div class="item" onclick="go('joven/${j.id}')">${av(j.nombre)}<div class="tx"><b>${esc(j.nombre)}</b><span>${j.en === 0 ? '¡Hoy!' : j.en === 1 ? 'Mañana' : fFecha(j.prox)}${j.nac.startsWith('1900') ? '' : ' · cumple ' + j.cumple}</span></div>${j.tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(j.tel, felicitar(j))}">${ic('wa')}</a>` : ''}</div>`).join('')}</div></section>` : ''}
  <section><div class="row" style="justify-content:space-between"><h2>${ic('cal')} Próximas actividades</h2><a class="btn sm" href="#agenda">Programación</a></div>
  ${ev.length ? `<div class="list">${ev.map(evItem).join('')}</div>` : `<div class="card mute small">No hay actividades próximas. <a href="#agenda">Abrir programación</a></div>`}</section>
  ${ta.length ? `<section><div class="row" style="justify-content:space-between"><h2>${ic('tasks')} Tareas pendientes</h2><a class="btn sm" href="#tareas">Ver todas</a></div><div class="list">${ta.map(taskRow).join('')}</div></section>` : ''}
  </div>
  ${ult ? `<p class="small mute">Última reunión: ${fFecha(ult.fecha)} (${(ult.presentes || []).length + (+ult.visitas || 0)} asistentes).</p>` : ''}`;
  $$('[data-qa]', V).forEach(b => b.onclick = () => qaRun(b.dataset.qa));
  $$('[data-paso]', V).forEach(b => b.onclick = () => ps[+b.dataset.paso][2]());
  const po = $('#pOcu'); if(po) po.onclick = () => { LS.set('dj.pasos', '0'); render(); };
  $$('[data-rec]', V).forEach(b => b.onclick = () => compartir('Recordatorio', recTexto({id:b.dataset.rec, ...D.eventos[b.dataset.rec]})));
  avisoCumples(); avisoEventos(); bindTasks(V); bindVisitas(V); bindSug(V);
};

/* Jóvenes */
const EST = ['Nuevo','Activo','Inactivo'];
const estPill = e => `<span class="pill ${e === 'Activo' ? 'ok' : e === 'Inactivo' ? 'bad' : ''}">${esc(e || 'Activo')}</span>`;
let fJ = {q:'', e:'Todos', c:''};
const CONDS = [['?', 'Sin registrar todavía'], ['b', 'Bautizado — aún no lleno del Espíritu Santo'], ['bl', 'Bautizado y lleno del Espíritu Santo'], ['s', 'Simpatizante (no bautizado)'], ['sl', 'Simpatizante lleno del Espíritu Santo']];
const sinCond = j => j.bautizado == null; // importados sin dato de condición espiritual
const esSimp = j => j.bautizado === false;
const condDe = j => sinCond(j) ? '?' : (j.bautizado ? 'b' : 's') + (j.espiritu ? 'l' : '');
const puede = j => !!(j && j.estado !== 'Inactivo' && (sinCond(j) || (j.bautizado && j.espiritu))); // solo bautizados y llenos del E. S. sirven
const sirve = j => !!(j.servidor && puede(j));
const porQueNo = j => !j.bautizado ? 'es simpatizante (no bautizado)' : !j.espiritu ? 'aún no ha recibido el Espíritu Santo' : 'está inactivo';
const condTxt = j => sinCond(j) ? 'Condición sin registrar' : j.bautizado ? (j.espiritu ? 'Bautizado y lleno del E. S.' : 'Bautizado, no lleno del E. S.') : (j.espiritu ? 'Simpatizante, lleno del E. S.' : 'Simpatizante');
const FCOND = [['ver', 'Por verificar', j => j.verificar], ['jov', 'Jóvenes', j => j.etapa !== 'Adolescente'], ['ado', 'Adolescentes', j => j.etapa === 'Adolescente'], ['cas', 'Casados', j => /casad/i.test(j.civil || '')], ['sol', 'Solteros', j => /solter/i.test(j.civil || '')], ['bau', 'Bautizados', j => j.bautizado], ['lle', 'Llenos del E. S.', j => j.espiritu], ['nol', 'No llenos', j => j.espiritu === false], ['sim', 'Simpatizantes', esSimp], ['sinc', 'Condición sin registrar', sinCond], ['ser', 'Servidores activos', sirve], ['nps', 'No pueden servir', j => !puede(j)]];
const normN = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
VIEWS.jovenes = V => {
  const all = J(), cE = e => all.filter(j => (j.estado || 'Activo') === e).length;
  fJ.o = fJ.o || 'nombre';
  const draw = () => {
    const q = normN(fJ.q);
    const fc = FCOND.find(x => x[0] === fJ.c);
    let l = all.filter(j => (fJ.e === 'Todos' || (j.estado || 'Activo') === fJ.e) && (!fc || fc[2](j)) && (!q || normN(j.nombre + ' ' + (j.tel || '') + ' ' + (j.ministerios || []).join(' ')).includes(q)));
    if(fJ.o === 'cumple'){ const c = Object.fromEntries(cumples(0, 366).map(x => [x.id, x.en])); l.sort((a, b) => (c[a.id] ?? 999) - (c[b.id] ?? 999)); }
    else if(fJ.o === 'edad') l.sort((a, b) => (b.nac && !b.nac.startsWith('1900') ? b.nac : '0').localeCompare(a.nac && !a.nac.startsWith('1900') ? a.nac : '0'));
    else if(fJ.o === 'reciente') l.sort((a, b) => (b.alta || '').localeCompare(a.alta || ''));
    $('#jn').textContent = l.length === all.length ? `${all.length} jóvenes` : `${l.length} de ${all.length}`;
    $('#jl').innerHTML = l.length ? `<div class="list">${l.map(j => `<div class="item" onclick="go('joven/${j.id}')">${av(j.nombre)}<div class="tx"><b>${esc(j.nombre)}</b><span>${[edadJ(j) != null ? edadJ(j) + ' años' : j.etapa === 'Adolescente' ? 'Adolescente' : '', condTxt(j), j.verificar ? '<b style="display:inline;color:var(--warn)">⚠ verificar</b>' : '', j.servidor ? '<b style="display:inline;font-weight:600;color:var(--ok)">Servidor</b>' : ''].filter(Boolean).join(' · ')}</span></div>${estPill(j.estado)}</div>`).join('')}</div>` : empty('users', all.length ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay jóvenes registrados.', all.length ? '' : '<div class="row" style="justify-content:center"><button class="pri" onclick="importarJovenes()">Importar lista</button><button onclick="editJoven()">Agregar uno</button></div>');
  };
  V.innerHTML = `<div class="ph"><h1>Jóvenes</h1><div class="row"><button class="sm" id="fmj">${ic('cake')} Cumpleaños y edades</button><button class="sm" id="cmj">${ic('heart')} Condición espiritual</button><button class="sm" id="imp">${ic('upload')} Importar</button><button class="sm" id="exp">${ic('download')} Exportar</button></div></div>
   <div class="mini">${[['Todos', all.length, 'Total'], ['Activo', cE('Activo'), 'Activos'], ['Nuevo', cE('Nuevo'), 'Nuevos'], ['Inactivo', cE('Inactivo'), 'Inactivos']].map(([e, n, l]) => `<button data-e="${e}" class="${fJ.e === e ? 'on' : ''}"><b>${n}</b><span>${l}</span></button>`).join('')}</div>
   ${all.filter(sinCond).length ? `<div class="card small" style="border-color:var(--warn);background:var(--warnb)"><b>${all.filter(sinCond).length} jóvenes no tienen registrada su condición espiritual</b> (bautizado, simpatizante, lleno del Espíritu Santo). Se necesita para el aseo, los órdenes de culto y la lista de simpatizantes. <button class="sm pri" onclick="condMasiva()" style="margin-top:6px">Marcar ahora</button></div>` : ''}
   <div class="tabs">${[['', 'Todos'], ...FCOND].map(([k, t, f]) => `<button class="${fJ.c === k ? 'on' : ''}" data-c="${k}">${t}${f ? ` <span class="mute">${all.filter(f).length}</span>` : ''}</button>`).join('')}</div>
   <div class="row" style="flex-wrap:nowrap;margin-bottom:10px"><input id="q" type="search" placeholder="Buscar por nombre, teléfono o ministerio" value="${esc(fJ.q)}" style="flex:1"><select id="ord" style="width:auto;flex:none" aria-label="Ordenar">${[['nombre', 'A–Z'], ['cumple', 'Cumpleaños'], ['edad', 'Edad'], ['reciente', 'Recientes']].map(([k, t]) => `<option value="${k}" ${fJ.o === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
   <div class="row small mute" style="justify-content:space-between;margin-bottom:8px"><span id="jn"></span><span><a href="#simpatizantes">Simpatizantes</a> · <a href="#cumples">Cumpleaños</a> · <a href="#servicio">Quién ha servido</a></span></div>
   <div id="jl"></div>`;
  $('#q').oninput = e => { fJ.q = e.target.value; draw(); };
  $('#ord').onchange = e => { fJ.o = e.target.value; draw(); };
  $$('[data-e]', V).forEach(b => b.onclick = () => { fJ.e = b.dataset.e; VIEWS.jovenes(V); });
  $$('[data-c]', V).forEach(b => b.onclick = () => { fJ.c = b.dataset.c; VIEWS.jovenes(V); });
  $('#imp').onclick = importarJovenes; $('#exp').onclick = exportarJovenes; $('#cmj').onclick = condMasiva; $('#fmj').onclick = () => fechasMasiva(false);
  draw(); fab(() => editJoven());
};

/* Importar jóvenes desde una lista pegada (Excel, Word, PDF, WhatsApp) o un archivo CSV */
const MESN = {ene:1, enero:1, feb:2, febrero:2, mar:3, marzo:3, abr:4, abril:4, may:5, mayo:5, jun:6, junio:6, jul:7, julio:7, ago:8, agosto:8, sep:9, sept:9, septiembre:9, setiembre:9, oct:10, octubre:10, nov:11, noviembre:11, dic:12, diciembre:12};
const RX_FECHA = /\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b|\b(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?\b|\b(\d{1,2})\s*(?:de\s+)?(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sept?(?:iembre)?|setiembre|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)\.?(?:\s*(?:de|del|,)?\s*(\d{4}))?\b/i;
function leerFecha(t){
  const m = String(t).match(RX_FECHA); if(!m) return null;
  let d, mo, y;
  if(m[1]){ y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if(m[4]){ d = +m[4]; mo = +m[5]; y = m[6] ? +m[6] : 1900; if(mo > 12 && d <= 12) [d, mo] = [mo, d]; if(!m[6] && !/[\/]/.test(m[0])) return null; }
  else { d = +m[7]; mo = MESN[m[8].toLowerCase().replace(/\.$/, '')] || MESN[m[8].toLowerCase().slice(0, 3)]; y = m[9] ? +m[9] : 1900; }
  if(y < 100){ const yy = new Date().getFullYear() % 100; y += y <= yy ? 2000 : 1900; }
  if(!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 1900 && y <= new Date().getFullYear())) return null;
  return {iso:`${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, txt:m[0]};
}
const RX_TEL = /(?:\+\s?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}/;
function leerTel(t){ const m = String(t).match(RX_TEL); if(!m) return null; const dg = m[0].replace(/\D/g, ''); if(dg.length < 7 || dg.length > 15) return null; return {tel:m[0].trim().replace(/\s+/g, ' '), txt:m[0]}; }
function leerEstado(t){ const x = normN(t); if(/\b(inactiv[oa]s?|alejad[oa]s?|retirad[oa]s?)\b/.test(x)) return 'Inactivo'; if(/\b(nuev[oa]s?|visitantes?|visita)\b/.test(x)) return 'Nuevo'; if(/\bactiv[oa]s?\b/.test(x)) return 'Activo'; return null; }
const COLK = [['_', /^(#|no\.?|n°|nro|item|edad.*)$/], ['etapa', /^(etapa|grupo|categoria)$/], ['civil', /estado civil|^civil$/], ['dia', /^dia( de nacimiento| cumple.*)?$/], ['mes', /^mes( de nacimiento| cumple.*)?$/], ['anio', /^ano( nac\.?| de nacimiento|$)/], ['nombre', /^(nombres?( y apellidos?| completo)?|joven|nombre del joven)$/], ['apellido', /^apellidos?$/], ['tel', /(tel|cel|movil|whats|numero|contacto)/], ['alta', /(en el grupo desde|llego al grupo|fecha de ingreso|^alta$)/], ['verificar', /verific/], ['roles', /puede servir/], ['nac', /(nac|cumple|fecha)/], ['cond', /condicion|vida espiritual/], ['estado', /^(estado|situacion)$/], ['bautizado', /bautiz/], ['espiritu', /(espiritu|lleno|e\.? ?s\.?$)/], ['simpatizante', /simpatiz/], ['servidor', /servidor/], ['ministerios', /(ministerio|area|servicio)/], ['notas', /(nota|observ|direcc|comentario)/]];
function csvSplit(l, sp){ const out = []; let cur = '', q = false; for(let i = 0; i < l.length; i++){ const ch = l[i]; if(q){ if(ch === '"'){ if(l[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += ch; } else if(ch === '"' && !cur.trim()) q = true; else if(ch === sp){ out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }
function partir(l){ const m = /^\ufeff?"[^"]*"(""[^"]*")*\s*([;,\t|])/.exec(l); if(m) return csvSplit(l.replace(/^\ufeff/, ''), m[2]);
  for(const sp of ['\t', ';', '|']) if(l.includes(sp)) return l.split(sp); if(/,/.test(l) && l.split(',').length >= 2 && !/\d{1,2}\s+de\s+\w+,\s*\d{4}/.test(l)) return l.split(','); if(/\s[-–]\s/.test(l)) return l.split(/\s+[-–]\s+/); if(/ {2,}/.test(l)) return l.split(/ {2,}/); return [l]; }
function parsearLista(txt){
  let lines = String(txt).replace(/^\ufeff/, '').replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean);
  let cols = null;
  for(let i = 0; i < Math.min(8, lines.length); i++){ const h = partir(lines[i]).map(x => normN(x.replace(/^\ufeff/, '').trim().replace(/^"|"$/g, '')));
    if(h.length > 1 && h.some(x => /^nombres?/.test(x) || x === 'joven')){ cols = h.map(x => { const c = (COLK.find(([, r]) => r.test(x)) || [null])[0]; return c === '_' ? null : c; }); lines = lines.slice(i + 1); break; } }
  const SIx = /^(s[ií]|x|✓|1|true|verdadero)$/i, NOx = /^(no|0|false|falso)$/i, SD = /^(sin dato|s\/d|sd|\?|no se sabe|por confirmar)$/i;
  const out = [];
  for(let l of lines){
    l = l.replace(/^\s*(?:\d{1,3}\s*[.)\-–]\s+|[•\-*–]\s+)/, '');
    const j = {}; const tk = partir(l).map(x => x.trim().replace(/^"|"$/g, ''));
    if(cols && tk.length > 1){
      const sd = [];
      tk.forEach((v, i) => { const c = cols[i]; v = v.trim(); if(!c || !v) return;
        if(SD.test(v)){ if(['bautizado', 'espiritu', 'servidor', 'simpatizante'].includes(c)) sd.push({bautizado:'bautizo', espiritu:'Espíritu Santo', servidor:'servidor', simpatizante:'simpatizante'}[c]); return; }
        if(c === 'dia'){ j._d = +v; return; } if(c === 'mes'){ j._m = MESN[normN(v)] || MESN[normN(v).slice(0, 3)] || +v || 0; return; } if(c === 'anio'){ j._y = +v; return; }
        if(c === 'etapa'){ j.etapa = /adolesc/i.test(v) ? 'Adolescente' : 'Joven'; return; } if(c === 'civil'){ j.civil = /casad/i.test(v) ? 'Casado/a' : /solter/i.test(v) ? 'Soltero/a' : /uni[oó]n/i.test(v) ? 'Unión libre' : /viud/i.test(v) ? 'Viudo/a' : /separ|divorc/i.test(v) ? 'Separado/a' : ''; return; }
        if(c === 'nac'){ const f = leerFecha(v); if(f) j.nac = f.iso; } else if(c === 'tel'){ const t = leerTel(v); if(t) j.tel = t.tel; } else if(c === 'estado') j.estado = leerEstado(v) || undefined; else if(c === 'bautizado' || c === 'espiritu' || c === 'servidor'){ if(SIx.test(v)) j[c] = true; else if(NOx.test(v)) j[c] = false; } else if(c === 'simpatizante'){ if(SIx.test(v)) j.bautizado = false; } else if(c === 'cond'){ const x = normN(v); if(/simpatiz/.test(x)) j.bautizado = false; if(/bautiz/.test(x)) j.bautizado = true; if(/llen[oa]/.test(x) && !/no llen[oa]/.test(x)) j.espiritu = true; if(/no llen[oa]/.test(x)) j.espiritu = false; } else if(c === 'alta'){ const f = leerFecha(v); if(f) j.alta = f.iso; } else if(c === 'verificar'){ if(SIx.test(v)) j.verificar = true; } else if(c === 'roles'){ const rs = v.split(/[,/]/).map(x => x.trim()).filter(x => D.cfg.roles.includes(x)); if(rs.length) j.roles = rs; } else if(c === 'ministerios') j.ministerios = v.split(/[,/]/).map(x => x.trim()).filter(Boolean); else if(c === 'apellido') j.apellido = v; else j[c] = v; });
      if(j.apellido){ j.nombre = ((j.nombre || '') + ' ' + j.apellido).trim(); delete j.apellido; }
      if(j._d && j._m && !j.nac){ const y = j._y > 1900 ? j._y : 1900; j.nac = `${y}-${String(j._m).padStart(2, '0')}-${String(j._d).padStart(2, '0')}`; } delete j._d; delete j._m; delete j._y;
      if(sd.length){ const ya = normN(j.notas || ''), nuevos = sd.filter(x => !ya.includes(normN('sin dato de ' + x))); if(nuevos.length) j.notas = [j.notas, 'Sin dato de ' + nuevos.join(', ')].filter(Boolean).join(' · '); j.verificar = true; }
      if(j.notas && /verific|confirmar|falta|sin dato|no est[aá]|aparece|asumi|¿/i.test(j.notas)) j.verificar = true;
    } else {
      let rest = tk.length > 1 ? tk : [l]; const txt = [];
      for(let v of rest){
        const f = leerFecha(v); if(f && !j.nac){ j.nac = f.iso; v = v.replace(f.txt, ' '); }
        const t = leerTel(v); if(t && !j.tel){ j.tel = t.tel; v = v.replace(t.txt, ' '); }
        if(/bautizad/i.test(v)){ j.bautizado = true; v = v.replace(/bautizad[oa]s?/i, ' '); }
        if(/simpatizante/i.test(v)){ j.bautizado = false; v = v.replace(/simpatizantes?/i, ' '); }
        if(/\bno\s+llen[oa]\b/i.test(v)){ j.espiritu = false; v = v.replace(/\bno\s+llen[oa]s?\b(\s+del?\s+(e\.?\s?s\.?|esp[ií]ritu(\s+santo)?))?/i, ' '); }
        else if(/\bllen[oa]\b/i.test(v)){ j.espiritu = true; v = v.replace(/\bllen[oa]s?\b(\s+del?\s+(e\.?\s?s\.?|esp[ií]ritu(\s+santo)?))?/i, ' '); }
        if(/servidor(a)?(\s+activ[oa])?/i.test(v)){ j.servidor = true; v = v.replace(/servidor(a|es)?(\s+activ[oa]s?)?/i, ' '); }
        const RXE = rest.length > 1 ? /^\s*((in)?activ[oa]s?|nuev[oa]s?|visitantes?|alejad[oa]s?|retirad[oa]s?)\s*$/i : /\s((in)?activ[oa]s?|nuev[oa]s?|visitantes?|alejad[oa]s?|retirad[oa]s?)\s*$/i;
        const me = v.match(RXE); if(me && !j.estado){ j.estado = leerEstado(me[1]); v = v.replace(RXE, ' '); }
        v = v.replace(/[()\[\]:,;]+/g, ' ').replace(/(^|\s)[-–|•]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); if(/[a-záéíóúñ]/i.test(v)) txt.push(v);
      }
      j.nombre = txt.shift() || ''; if(txt.length) j.notas = txt.join(' · ');
    }
    j.nombre = String(j.nombre || '').replace(/\s+/g, ' ').trim().replace(/(^|\s)(\p{Ll})/gu, (m, a, b) => j.nombre === j.nombre.toLowerCase() || j.nombre === j.nombre.toUpperCase() ? a + b.toUpperCase() : m);
    if(j.nombre === j.nombre.toUpperCase() && /[A-Z]/.test(j.nombre)) j.nombre = j.nombre.toLowerCase().replace(/(^|\s)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
    if(j.nombre.length >= 2 && !/^(nombre|total|lista|jovenes|jóvenes)\b|\(ejemplo\)/i.test(j.nombre)) out.push(j);
  }
  return out;
}
/* Texto de un PDF (con pdf.js, se carga solo al usarlo): arma renglones por altura y separa columnas con tabulador */
async function textoPDF(f){
  const pdfjs = await import('./pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.mjs', location.href).href;
  const doc = await pdfjs.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise, out = [];
  for(let p = 1; p <= doc.numPages; p++){
    const items = (await (await doc.getPage(p)).getTextContent()).items.filter(it => it.str && it.str.trim());
    const filas = [];
    for(const it of items){ const y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10;
      let f = filas.find(r => Math.abs(r.y - y) < h * 0.5); if(!f){ f = {y, its:[]}; filas.push(f); } f.its.push(it); }
    filas.sort((a, b) => b.y - a.y);
    for(const f of filas){ f.its.sort((a, b) => a.transform[4] - b.transform[4]); let l = '', fin = null;
      for(const it of f.its){ const x = it.transform[4], h = Math.abs(it.transform[3]) || 10;
        if(fin !== null) l += x - fin > h * 0.6 ? '\t' : (x - fin > h * 0.15 && !/\s$/.test(l) && !/^\s/.test(it.str) ? ' ' : '');
        l += it.str; fin = x + (it.width || 0); }
      out.push(l.replace(/ *\t */g, '\t').trim()); }
  }
  return out.join('\n');
}
function fechasMasiva(soloFaltan){
  const js = J().filter(j => j.estado !== 'Inactivo').filter(j => !soloFaltan || !j.nac || edadJ(j) == null).sort((a, b) => (!!a.nac - !!b.nac) || a.nombre.localeCompare(b.nombre, 'es'));
  if(!js.length){ toast('Todos tienen su cumpleaños y edad'); return; }
  const sel = (n, o, v) => `<select data-${n} style="min-height:38px;padding:4px 6px">${o.map(([k, t]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const DD = [['', 'Día'], ...Array.from({length:31}, (_, i) => [i + 1, i + 1])], MM = [['', 'Mes'], ...MES.map((m, i) => [i + 1, m.slice(0, 3)])];
  sheet(`<h2>Cumpleaños y edades</h2><p class="small mute" style="margin-top:0">Pon el día y el mes del cumpleaños de cada joven y cuántos años tiene. Con la edad, la app calcula el año de nacimiento.</p>
  <div class="tbl" style="max-height:60vh"><table><thead><tr><th>Joven</th><th>Día</th><th>Mes</th><th>Edad</th></tr></thead><tbody>${js.map(j => `<tr data-fj="${j.id}"><td style="vertical-align:middle"><b>${esc(j.nombre)}</b></td><td>${sel('fd', DD, j.nac ? +j.nac.slice(8, 10) : '')}</td><td>${sel('fm', MM, j.nac ? +j.nac.slice(5, 7) : '')}</td><td><input data-fe type="number" inputmode="numeric" min="5" max="99" value="${edadJ(j) ?? ''}" style="width:64px;min-height:38px;padding:4px 6px"></td></tr>`).join('')}</tbody></table></div>
  <div class="row end" style="margin-top:12px"><button data-x>Cancelar</button><button class="pri" data-g>Guardar</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('[data-g]', el).onclick = () => { let n = 0;
      $$('[data-fj]', el).forEach(tr => { const j = D.jovenes[tr.dataset.fj], d = $('[data-fd]', tr).value, m = $('[data-fm]', tr).value, e = $('[data-fe]', tr).value.trim();
        const y0 = j.nac && !j.nac.startsWith('1900') && +j.nac.slice(8, 10) === +d && +j.nac.slice(5, 7) === +m && (e === '' || edad(j.nac) === +e) ? j.nac.slice(0, 4) : '';
        const r = nacDe(d, m, y0, e); if(r.nac === (j.nac || '') && (r.edadN ?? null) === (j.edadN ?? null)) return;
        if(!r.nac && r.edadN == null && !j.nac && j.edadN == null) return;
        Object.assign(j, r); n++; });
      closeSheet(); save(); render(); toast(n ? `Datos guardados de ${n} joven(es)` : 'Sin cambios'); };
  });
}
function condMasiva(){
  const js = J().filter(j => j.estado !== 'Inactivo').sort((a, b) => sinCond(b) - sinCond(a) || a.nombre.localeCompare(b.nombre, 'es'));
  sheet(`<h2>Condición espiritual</h2><p class="small mute" style="margin-top:0">Marca a cada joven. Solo los bautizados hacen aseo y solo los bautizados y llenos del Espíritu Santo sirven en el culto.</p>
  <div class="tbl" style="max-height:58vh"><table><tbody>${js.map(j => `<tr><td style="vertical-align:middle"><b>${esc(j.nombre)}</b></td><td style="width:52%"><select data-cm="${j.id}" style="min-height:38px;padding:6px 8px">${CONDS.map(([k, t]) => `<option value="${k}" ${condDe(j) === k ? 'selected' : ''}>${esc(t.replace(' — aún', ', aún'))}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
  <div class="row end" style="margin-top:12px"><button data-x>Cancelar</button><button class="pri" data-g>Guardar</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('[data-g]', el).onclick = () => { let n = 0; $$('[data-cm]', el).forEach(sel => { const j = D.jovenes[sel.dataset.cm], c = sel.value; if(condDe(j) === c) return; n++;
      if(c === '?'){ j.bautizado = null; j.espiritu = null; } else { j.bautizado = c[0] === 'b'; j.espiritu = c.includes('l'); if(j.servidor && !(j.bautizado && j.espiritu)) j.servidor = false; } });
      closeSheet(); save(); render(); toast(n ? `Condición actualizada a ${n} joven(es)` : 'Sin cambios'); };
  });
}
function importarJovenes(){
  sheet(`<h2>Importar jóvenes</h2>
  <p class="small" style="margin-top:0">Copia la lista desde <b>Excel, Word, un PDF o WhatsApp</b> y pégala aquí: un joven por renglón, con su nombre y, si los tienes, el celular, la fecha de nacimiento y el estado, en cualquier orden. Si la primera fila tiene títulos (Nombre, Teléfono, Fecha de nacimiento…), se usan para reconocer cada columna.</p>
  <textarea id="imt" rows="8" placeholder="Juan Pérez    300 123 4567    12/03/2006&#10;María López, 3001234567, 5 de agosto de 2004, Activa&#10;Pedro Gómez - 15/09/2007 - nuevo"></textarea>
  <div class="row" style="margin:10px 0"><label class="btn sm">${ic('upload')} Subir archivo (PDF, CSV o TXT)<input type="file" id="imf" hidden></label><label class="small mute" style="display:flex;align-items:center;gap:6px">Estado si no dice: <select id="ime" style="width:auto;min-height:36px;padding:4px 8px">${EST.map(e => `<option ${e === 'Activo' ? 'selected' : ''}>${e}</option>`).join('')}</select></label></div>
  <p class="small mute">Puedes subir el PDF de la lista directamente (revisa el resultado antes de importar). ¿Tienes un Excel? Guárdalo como «CSV» o copia las celdas y pégalas arriba. Las fechas se leen como día/mes/año.</p>
  <div id="imp"></div>
  <div class="row end" style="margin-top:6px"><button data-x>Cancelar</button><button class="pri" id="imr">Revisar</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('#imf', el).onchange = async e => { const f = e.target.files[0]; if(!f) return; e.target.value = '';
      if(/^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name)){ $('#imp', el).innerHTML = '<p style="color:var(--bad)">Eso es una foto. Sube el PDF, un CSV o un TXT con la lista, o copia el texto y pégalo arriba.</p>'; return; }
      if(/\.(xlsx?|ods)$/i.test(f.name) || /spreadsheet|ms-excel/.test(f.type) && !/\.csv$/i.test(f.name)){ $('#imp', el).innerHTML = '<p style="color:var(--bad)">Ese es un archivo de Excel. Guárdalo como «CSV» o como PDF, o copia las celdas y pégalas arriba.</p>'; return; }
      if(/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)){
        $('#imp', el).innerHTML = '<p class="small mute">Leyendo el PDF…</p>';
        try{ const t = await textoPDF(f);
          if(!t.trim()){ $('#imp', el).innerHTML = '<p style="color:var(--bad)">Ese PDF no tiene texto (parece una foto o un escaneo). Copia la lista a mano o desde el archivo original.</p>'; return; }
          $('#imt', el).value = t;
        }catch(err){ console.error(err); $('#imp', el).innerHTML = '<p style="color:var(--bad)">No pude leer ese PDF. Ábrelo, copia el texto y pégalo arriba.</p>'; return; }
      } else $('#imt', el).value = await f.text();
      $('#imr', el).click(); };
    $('#imr', el).onclick = () => {
      const rows = parsearLista($('#imt', el).value), def = $('#ime', el).value, idx = Object.fromEntries(J().map(j => [normN(j.nombre), j.id]));
      if(!rows.length){ $('#imp', el).innerHTML = '<p style="color:var(--bad)">No encontré nombres en el texto. Revisa que haya un joven por renglón.</p>'; return; }
      rows.forEach(r => { r.ya = idx[normN(r.nombre)]; r.estado = r.estado || def; });
      const nn = rows.filter(r => !r.ya).length;
      $('#imp', el).innerHTML = `<div class="small" style="margin:6px 0"><b>${rows.length} jóvenes encontrados</b> · ${nn} nuevos · ${rows.length - nn} ya registrados (solo se completan los datos que falten). Desmarca los que no quieras.</div>
      <div class="tbl"><table><thead><tr><th></th><th>Nombre</th><th>Celular</th><th>Nacimiento</th><th>Estado</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.ya ? 'ya' : ''}"><td><input type="checkbox" data-ir="${i}" checked></td><td>${esc(r.nombre)}${r.ya ? ' <span class="pill">ya existe</span>' : ''}${r.notas ? `<div class="small mute">${esc(r.notas)}</div>` : ''}</td><td>${esc(r.tel || '—')}</td><td>${r.nac ? (r.nac.startsWith('1900') ? fCorta(r.nac) + ' <span class="mute">(sin año)</span>' : pd(r.nac).toLocaleDateString('es')) : '—'}</td><td>${esc(r.estado)}</td></tr>`).join('')}</tbody></table></div>`;
      const b = $('#imr', el); b.textContent = 'Importar'; b.onclick = () => {
        let n = 0, u = 0;
        $$('[data-ir]', el).filter(c => c.checked).forEach(c => { const r = rows[+c.dataset.ir], {ya} = r; delete r.ya;
          if(ya){ const j = D.jovenes[ya]; let ch = false; for(const k of ['tel', 'nac', 'notas', 'ministerios', 'etapa', 'civil']) if(r[k] && !(Array.isArray(j[k]) ? j[k].length : j[k])){ j[k] = r[k]; ch = true; } if(ch) u++; }
          else { D.jovenes[uid()] = {alta:hoy(), ...r}; idx[normN(r.nombre)] = 1; n++; } });
        closeSheet(); save(); render(); toast(`${n} jóvenes agregados${u ? ` y ${u} actualizados` : ''}`);
      };
    };
  });
}
function exportarJovenes(){
  const js = J(), si = x => x ? 'Sí' : '';
  sheet(`<h2>Exportar jóvenes</h2><p class="small mute" style="margin-top:0">${js.length} jóvenes en la base de datos.</p><div class="list">
    <button class="item" id="ex1">${ic('download')}<div class="tx"><b>Excel (CSV)</b><span>Todos los datos en una hoja de cálculo</span></div></button>
    <button class="item" id="ex2">${ic('print')}<div class="tx"><b>Imprimir o guardar PDF</b><span>Directorio con celular, cumpleaños y estado</span></div></button>
    <button class="item" id="ex3">${ic('wa')}<div class="tx"><b>Compartir lista</b><span>Texto para WhatsApp</span></div></button></div><div class="row end"><button data-x>Cerrar</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('#ex1', el).onclick = () => { const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const rows = [['Nombre', 'Celular', 'Fecha de nacimiento', 'Edad', 'Estado', 'Etapa', 'Estado civil', 'Bautizado', 'Lleno del Espíritu Santo', 'Simpatizante', 'Servidor activo', 'Ministerios', 'Puede servir en', 'En el grupo desde', 'Por verificar', 'Notas'], ...js.map(j => [j.nombre, j.tel, j.nac ? (j.nac.startsWith('1900') ? j.nac.slice(8) + '/' + j.nac.slice(5, 7) : j.nac.split('-').reverse().join('/')) : '', edadJ(j) ?? '', j.estado || 'Activo', j.etapa || 'Joven', j.civil || '', si(j.bautizado), si(j.espiritu), si(esSimp(j)), si(j.servidor), (j.ministerios || []).join(', '), (j.roles || []).join(', '), j.alta ? j.alta.split('-').reverse().join('/') : '', si(j.verificar), j.notas])];
      descargar(`jovenes-${hoy()}.csv`, new Blob(['﻿' + rows.map(r => r.map(q).join(';')).join('\r\n')], {type:'text/csv'}), 'Jóvenes'); closeSheet(); };
    $('#ex2', el).onclick = () => { closeSheet(); imprimirTabla(`Directorio de jóvenes — ${D.cfg.grupo}`, ['#', 'Nombre', 'Celular', 'Cumpleaños', 'Edad', 'Estado'], js.map((j, i) => [i + 1, j.nombre, j.tel || '', j.nac ? fCorta(j.nac) : '', edadJ(j) ?? '', j.estado || 'Activo'])); };
    $('#ex3', el).onclick = () => compartir('Jóvenes', `*${D.cfg.grupo}* — Jóvenes (${js.length})\n\n` + js.map((j, i) => `${i + 1}. ${j.nombre}${j.tel ? ' — ' + j.tel : ''}`).join('\n'));
  });
}
function imprimirTabla(t, head, rows){
  if(ART){ compartir(t, `*${t}*\n\n` + rows.map(r => r.slice(1).filter(x => x !== '').join(' · ')).join('\n')); return; }
  const w = window.open('', '_blank'); if(!w){ toast('Permite las ventanas emergentes para imprimir'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(t)}</title><style>body{font:13px/1.4 system-ui;margin:28px}h1{font-size:20px;margin:0 0 4px}p{color:#666;margin:0 0 14px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#e0f2fe}tr:nth-child(even) td{background:#fafafa}</style><h1>${esc(t)}</h1><p>${esc(D.cfg.iglesia || '')} · ${fFecha(hoy())} ${new Date().getFullYear()} · ${rows.length} registros</p><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><script>onload=()=>print()<\/script>`);
  w.document.close();
}

function editJoven(id, pre = {}){
  const j = id ? D.jovenes[id] : {estado:'Nuevo', alta:hoy(), pasoS:pre.simp ? SPASOS[0] : ''};
  form(id ? (j.bautizado ? 'Editar joven' : 'Editar simpatizante') : pre.simp ? 'Nuevo simpatizante' : 'Nuevo joven', [
    {k:'nombre', label:'Nombre completo', req:true},
    {k:'tel', label:'Celular (con código de país para WhatsApp)', type:'tel', ph:'+57 300 123 4567'},
    {k:'cd', label:'Cumpleaños: día', type:'select', opts:[['', '—'], ...Array.from({length:31}, (_, i) => String(i + 1))], half:true},
    {k:'cm', label:'Mes', type:'select', opts:[['', '—'], ...MES.map((m, i) => [String(i + 1), m[0].toUpperCase() + m.slice(1)])], half:true},
    {k:'cy', label:'Año de nacimiento (si lo sabes)', type:'number', half:true, ph:'Ej.: 2006'},
    {k:'ce', label:'¿Cuántos años tiene?', type:'number', half:true, ph:'Ej.: 17'},
    {k:'estado', label:'Estado', type:'select', opts:EST, half:true},
    {k:'etapa', label:'Etapa', type:'select', opts:['Joven', 'Adolescente'], half:true},
    {k:'civil', label:'Estado civil', type:'select', opts:[['', '—'], 'Soltero/a', 'Casado/a', 'Unión libre', 'Viudo/a', 'Separado/a'], half:true},
    {k:'cond', label:'Condición espiritual', type:'select', opts:CONDS},
    {k:'servidor', label:'Servidor activo (sirve en la iglesia)', type:'bool'},
    {k:'fbau', label:'Fecha de bautismo', type:'date', half:true},
    {k:'alta', label:'Llegó al grupo', type:'date', half:true},
    {k:'invito', label:'Invitado por', type:'list', opts:J().map(x => x.nombre), half:true, ph:'Quién lo trajo'},
    {k:'pasoS', label:'Seguimiento (simpatizantes)', type:'select', opts:[['', '—'], ...SPASOS], half:true},
    {k:'ministerios', label:'Ministerios', type:'multi', opts:D.cfg.ministerios},
    {k:'roles', label:'Puede servir en (solo si es bautizado y lleno del Espíritu Santo)', type:'multi', opts:D.cfg.roles},
    {k:'sinAseo', label:'No incluir en el aseo', type:'bool'},
    {k:'dir', label:'Dirección o barrio'},
    {k:'acudiente', label:'Padre, madre o acudiente (y teléfono)'},
    {k:'notas', label:'Notas y peticiones de oración', type:'textarea'},
    {k:'verificar', label:'Hay datos por verificar', type:'bool'}
  ], {...j, cond:j.nombre ? condDe(j) : pre.simp ? 's' : '?', ...(j.nac ? {cd:String(+j.nac.slice(8, 10)), cm:String(+j.nac.slice(5, 7)), cy:j.nac.startsWith('1900') ? '' : j.nac.slice(0, 4)} : {}), ce:edadJ(j) ?? ''}, o => { if(o.cy && (o.cy < 1920 || o.cy > new Date().getFullYear())){ toast('Revisa el año de nacimiento'); o.cy = ''; } Object.assign(o, nacDe(o.cd, o.cm, o.cy, o.ce)); delete o.cd; delete o.cm; delete o.cy; delete o.ce; const c = o.cond; delete o.cond; if(c === '?'){ o.bautizado = null; o.espiritu = null; } else { o.bautizado = c[0] === 'b'; o.espiritu = c.includes('l'); } if(o.servidor && !(o.bautizado && o.espiritu)){ o.servidor = false; toast('Solo los bautizados y llenos del Espíritu Santo pueden ser servidores'); } const k = id || uid(); D.jovenes[k] = {...(D.jovenes[k] || {}), ...o}; if(!id){ toast('Joven agregado'); } }, id ? () => { delete D.jovenes[id]; go('jovenes'); } : null);
}
VIEWS.joven = (V, id) => {
  const j = D.jovenes[id]; if(!j){ go('jovenes'); return; }
  const rs = reunionesOrd().filter(r => !j.alta || r.fecha >= j.alta), pres = rs.filter(r => (r.presentes || []).includes(id));
  const pct = rs.length ? Math.round(pres.length / rs.length * 100) : 0, fs = faltasSeguidas(id);
  const servi = vals(D.eventos).filter(e => Object.values(e.roles || {}).some(x => (Array.isArray(x) ? x : [x]).includes(id))).sort((a, b) => b.fecha.localeCompare(a.fecha));
  V.innerHTML = `<button class="sm" onclick="history.length > 1 ? history.back() : go('jovenes')">${ic('back')} Jóvenes</button>
  <div class="row" style="margin:14px 0">${av(j.nombre, 64)}<div style="flex:1;min-width:0"><h1 style="margin:0">${esc(j.nombre)}</h1><div class="row" style="gap:4px;margin-top:4px">${estPill(j.estado)}${sinCond(j) ? '<span class="pill warn">Condición espiritual sin registrar</span>' : (j.bautizado ? '<span class="pill ok">Bautizado</span>' : '<span class="pill warn">Simpatizante</span>') + (j.espiritu ? '<span class="pill ok">Lleno del Espíritu Santo</span>' : '<span class="pill">No lleno del E. S.</span>')}${sirve(j) ? '<span class="pill ok">Servidor activo</span>' : ''}${!puede(j) && j.estado !== 'Inactivo' ? `<span class="pill warn">No puede servir: ${porQueNo(j)}</span>` : ''}${j.etapa === 'Adolescente' ? '<span class="pill">Adolescente</span>' : ''}${j.civil ? `<span class="pill">${esc(j.civil)}</span>` : ''}${j.verificar ? '<span class="pill warn">⚠ Datos por verificar</span>' : ''}</div></div></div>
  <div class="row" style="margin-bottom:12px">${j.tel ? `<a class="btn pri" target="_blank" rel="noopener" href="${waLink(j.tel)}">${ic('wa')} WhatsApp</a><a class="btn" href="tel:${esc(j.tel.replace(/\s/g, ''))}">${ic('phone')} Llamar</a>` : ''}<button id="ed">Editar</button></div>
  <div class="grid" style="margin-bottom:12px"><div class="stat"><b>${pct}%</b><span>asistencia (${pres.length} de ${rs.length})</span></div><div class="stat"><b style="color:${fs >= D.cfg.faltas ? 'var(--bad)' : 'inherit'}">${fs}</b><span>faltas seguidas</span></div></div>
  <div class="card"><dl class="kv">
    ${j.nac ? `<dt>Nacimiento</dt><dd>${fFecha(j.nac).replace(/^\S+ /, '')}${j.nac.startsWith('1900') ? ' (año sin registrar)' : ` ${pd(j.nac).getFullYear()} (${edadJ(j)} años)`}</dd>` : ''}
    ${j.tel ? `<dt>Celular</dt><dd>${esc(j.tel)}</dd>` : ''}
    ${j.fbau ? `<dt>Bautismo</dt><dd>${fFecha(j.fbau)} ${pd(j.fbau).getFullYear()}</dd>` : ''}
    ${j.alta ? `<dt>En el grupo desde</dt><dd>${fCorta(j.alta)} ${pd(j.alta).getFullYear()}</dd>` : ''}
    ${(j.ministerios || []).length ? `<dt>Ministerios</dt><dd>${esc(j.ministerios.join(', '))}</dd>` : ''}
    ${(j.roles || []).length ? `<dt>Puede servir en</dt><dd>${esc(j.roles.join(', '))}</dd>` : ''}
    ${j.dir ? `<dt>Dirección</dt><dd>${esc(j.dir)}</dd>` : ''}
    ${j.acudiente ? `<dt>Acudiente</dt><dd>${esc(j.acudiente)}</dd>` : ''}
    ${j.invito ? `<dt>Invitado por</dt><dd>${esc(j.invito)}</dd>` : ''}
    ${!j.bautizado && j.pasoS ? `<dt>Seguimiento</dt><dd>${esc(j.pasoS)}</dd>` : ''}
  </dl>${j.notas ? `<p style="white-space:pre-wrap;margin:12px 0 0">${esc(j.notas)}</p>` : ''}</div>
  <h2>Últimas reuniones</h2>
  ${rs.length ? `<div class="card"><div class="row" style="gap:5px">${rs.slice(0, 16).reverse().map(r => `<span title="${fFecha(r.fecha)}" style="width:22px;height:22px;border-radius:6px;background:${(r.presentes || []).includes(id) ? 'var(--ok)' : 'var(--badb)'}"></span>`).join('')}</div><p class="small mute" style="margin:8px 0 0">Verde: asistió · Rosado: faltó (las más recientes a la derecha).</p></div>` : '<p class="mute small">Aún no hay reuniones registradas.</p>'}
  ${servi.length ? `<h2>Ha servido en</h2><div class="list">${servi.slice(0, 8).map(e => `<div class="item" onclick="go('evento/${e.id}')"><div class="tx"><b>${esc(e.titulo)}</b><span>${fFecha(e.fecha)} · ${esc(Object.entries(e.roles).filter(([, x]) => (Array.isArray(x) ? x : [x]).includes(id)).map(([r]) => r).join(', '))}</span></div></div>`).join('')}</div>` : ''}`;
  $('#ed').onclick = () => editJoven(id);
  const vs = vals(D.visitas).filter(v => v.jovenId === id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  V.insertAdjacentHTML('beforeend', `<div class="row" style="justify-content:space-between;margin-top:22px"><h2 style="margin:0">Visitas</h2><button class="sm" id="nvj">${ic('plus')} Registrar visita</button></div><div style="margin-top:10px">${vs.length ? `<div class="list">${vs.map(visitaItem).join('')}</div>` : '<p class="mute small">Aún no tiene visitas registradas.</p>'}</div>`);
  $('#nvj').onclick = () => editVisita(null, {nombre:j.nombre, tipo:j.estado === 'Nuevo' ? 'Joven nuevo' : 'Visita en casa'});
  bindVisitas(V);
};

/* Asistencia */
const TCULTO = ['Culto misionero','Culto pro-recepción del Espíritu Santo','Culto evangelístico','Culto especial'];
const TIPOS = ['Culto de jóvenes',...TCULTO,'Semana juvenil','Ensayo','Vigilia','Estudio bíblico','Actividad','Evangelismo','Retiro','Reunión especial'];
const nn = x => +x || 0;
const asisT = r => (r.presentes || []).length + nn(r.visitas);
function syncOfr(id){ // pasa las ofrendas del culto a la contabilidad (caja general y fondo misionero)
  const r = D.reuniones[id]; if(!r) return;
  const one = (f, val, cat, txt) => { const mov = vals(D.caja).find(m => m.reunion === id && fondo(m) === f);
    if(val > 0){ if(mov) Object.assign(D.caja[mov.id], {monto:val, fecha:r.fecha}); else D.caja[uid()] = {fecha:r.fecha, tipo:'in', monto:val, cat, fondo:f, desc:txt + ' ' + (r.tipo || 'culto').toLowerCase(), reunion:id}; }
    else if(mov) delete D.caja[mov.id]; };
  one('general', nn(r.ofrenda), 'Ofrenda', 'Ofrenda'); one('misiones', nn(r.ofMis), 'Ofrenda misionera', 'Ofrenda misionera');
}
function nuevaReunion(fecha){
  const f = fecha || hoy(), ev = vals(D.eventos).find(e => e.fecha === f && TIPOS.includes(e.tipo));
  const ya = vals(D.reuniones).find(r => r.fecha === f && (!ev || r.evento === ev.id || !r.evento));
  if(ya && !fecha){ go('reunion/' + ya.id); toast('Ya hay un culto registrado hoy: puedes seguir marcando asistencia'); return; }
  const tp = ev ? ev.tipo : pd(f).getDay() === 6 ? (tipoSab(f) || 'Culto de jóvenes') : 'Culto de jóvenes';
  form('Nuevo culto', [
    {k:'fecha', label:'Fecha', type:'date', def:f, req:true, half:true},
    {k:'tipo', label:'Tipo', type:'select', opts:[...new Set([tp, ...TIPOS])], def:tp, half:true},
    {k:'tema', label:'Tema o predicación', ph:'Ej.: La fe que mueve montañas', def:ev && ev.titulo !== ev.tipo ? ev.titulo : ''},
    {k:'predica', label:'Predicador', type:'list', opts:J().filter(puede).map(j => j.nombre), ph:'Joven o pastor invitado', def:ev ? rolNames(ev.roles?.[rolPredica(ev.roles)] || '') : ''},
    {k:'ofrenda', label:'Ofrenda del día', type:'number', half:true, ph:'Puedes ponerla después'},
    {k:'ofMis', label:'Ofrenda misionera', type:'number', half:true, ph:'0'}
  ], {}, o => { const id = uid(); D.reuniones[id] = {...o, presentes:[], visitas:0, evento:ev && ev.fecha === o.fecha ? ev.id : ''}; syncOfr(id); setTimeout(() => go('reunion/' + id)); });
  const fi = $('.sheet [name=fecha]'), ti = $('.sheet [name=tipo]');
  if(fi && ti) fi.onchange = () => { if(!fi.value) return; const e2 = vals(D.eventos).find(e => e.fecha === fi.value && TIPOS.includes(e.tipo)), t = e2 ? e2.tipo : pd(fi.value).getDay() === 6 ? tipoSab(fi.value) : ''; if(t){ if(![...ti.options].some(o => o.value === t)) ti.add(new Option(t, t)); ti.value = t; } };
}
let anioC = new Date().getFullYear();
function cultosTabla(rs){
  return {head:['Fecha', 'Tipo de culto', 'Tema', 'Predicador', 'Jóvenes', 'Visitas', 'Asistencia', 'Ofrenda', 'Ofrenda misionera'],
    rows:rs.map(r => [r.fecha.split('-').reverse().join('/'), r.tipo || '', r.tema || '', r.predica || '', (r.presentes || []).length, nn(r.visitas), asisT(r), nn(r.ofrenda), nn(r.ofMis)])};
}
function resumenMes(m, rs){
  const sum = f => rs.reduce((s, r) => s + f(r), 0);
  return `*${D.cfg.grupo}* — Cultos de ${MES[+m.slice(5) - 1]} ${m.slice(0, 4)}\n\n` + rs.slice().reverse().map(r => `📅 *${fFecha(r.fecha)}* — ${r.tipo}\n   👥 Asistencia: ${asisT(r)} · 💰 Ofrenda: ${money(nn(r.ofrenda))}${nn(r.ofMis) ? ' · 🌎 Misionera: ' + money(r.ofMis) : ''}`).join('\n\n') +
    `\n\n*Totales del mes*\n• Cultos: ${rs.length}\n• Asistencia promedio: ${rs.length ? Math.round(sum(asisT) / rs.length) : 0}\n• Ofrendas: ${money(sum(r => nn(r.ofrenda)))}\n• Ofrenda misionera: ${money(sum(r => nn(r.ofMis)))}`;
}
VIEWS.asistencia = V => {
  const all = reunionesOrd(), ra = all.filter(r => r.fecha.startsWith(anioC + '-')), sum = (l, f) => l.reduce((s, r) => s + f(r), 0);
  const mA = hoy().slice(0, 7), rm = all.filter(r => r.fecha.startsWith(mA)), last = all.slice(0, 12).reverse(), mx = Math.max(1, ...last.map(asisT));
  const anios = [...new Set([new Date().getFullYear(), ...all.map(r => +r.fecha.slice(0, 4))])].sort();
  const meses = [...new Set(ra.map(r => r.fecha.slice(0, 7)))].sort().reverse();
  const misMes = MES.map((_, i) => sum(ra.filter(r => +r.fecha.slice(5, 7) === i + 1), r => nn(r.ofMis)));
  let acc = 0; const misAcc = misMes.map(x => acc += x), misTot = acc, metaA = +D.cfg.metaMisA || 0;
  const hastaMes = anioC === new Date().getFullYear() ? new Date().getMonth() : 11;
  V.innerHTML = `<div class="ph"><h1>Cultos</h1><div class="row"><button class="sm" id="exc">${ic('download')} Exportar</button></div></div>
  <button class="pri" id="nr" style="width:100%;justify-content:center;margin-bottom:14px">${ic('plus')} Nuevo culto: asistencia y ofrenda</button>
  <div class="card"><b>Este mes · ${MES[new Date().getMonth()]}</b><div class="mini" style="margin:10px 0 0">
    <div><b>${rm.length}</b><span>cultos</span></div><div><b>${rm.length ? Math.round(sum(rm, asisT) / rm.length) : 0}</b><span>asistencia promedio</span></div>
    <div><b style="font-size:17px">${money(sum(rm, r => nn(r.ofrenda)))}</b><span>ofrendas</span></div><div><b style="font-size:17px">${money(sum(rm, r => nn(r.ofMis)))}</b><span>misionera</span></div></div></div>
  <div class="card mis"><div class="row" style="justify-content:space-between"><div><span class="small" style="opacity:.85">🌎 Ofrenda misionera ${anioC} · total que va</span><b style="display:block;font-size:30px;line-height:1.15">${money(misTot)}</b></div><a class="btn sm" href="#misiones" style="background:rgba(255,255,255,.18);color:#fff;border:0">Fondo: ${money(saldo('misiones'))}</a></div>
    ${metaA ? `<div class="bar" style="margin:10px 0 4px;background:rgba(255,255,255,.25)"><i style="width:${Math.min(100, misTot / metaA * 100)}%;background:#fff"></i></div><span class="small" style="opacity:.85">${Math.round(misTot / metaA * 100)}% de la meta anual (${money(metaA)})</span>` : ''}
    <div class="mtab">${MES.map((m, i) => i <= hastaMes || misMes[i] ? `<div class="${misMes[i] ? '' : 'z'}"><span>${m.slice(0, 3)}</span><b>${misMes[i] ? money(misMes[i]) : '—'}</b><i>${misAcc[i] ? money(misAcc[i]) : ''}</i></div>` : '').join('')}</div>
    <span class="small" style="opacity:.8">Arriba lo recogido cada mes; abajo, el total acumulado.</span></div>
  ${anios.length > 1 ? `<div class="tabs">${anios.map(a => `<button class="${a === anioC ? 'on' : ''}" data-an="${a}">${a}</button>`).join('')}</div>` : ''}
  ${ra.length ? `<div class="card small"><b>Año ${anioC}:</b> ${ra.length} cultos · asistencia promedio ${Math.round(sum(ra, asisT) / ra.length)} · ofrendas ${money(sum(ra, r => nn(r.ofrenda)))} · misionera ${money(misTot)}</div>` : ''}
  ${last.length > 1 && anioC === new Date().getFullYear() ? `<div class="card"><h3>Asistencia de los últimos ${last.length} cultos</h3><div class="chart" style="margin-top:22px">${last.map(r => `<div style="height:${asisT(r) / mx * 100}%" title="${fFecha(r.fecha)}"><span>${asisT(r)}</span></div>`).join('')}</div></div>` : ''}
  ${meses.length ? meses.map(m => { const l = ra.filter(r => r.fecha.startsWith(m));
    return `<div class="row" style="justify-content:space-between;margin-top:18px"><h2 style="margin:0">${capM(+m.slice(5) - 1)}</h2><button class="sm" data-shm="${m}">${ic('share')} Resumen</button></div>
    <p class="small mute" style="margin:4px 0 8px">${l.length} cultos · promedio ${Math.round(sum(l, asisT) / l.length)} personas · ofrendas <b style="color:var(--ink)">${money(sum(l, r => nn(r.ofrenda)))}</b> · misionera <b style="color:var(--ink)">${money(sum(l, r => nn(r.ofMis)))}</b></p>
    <div class="list">${l.map(r => `<div class="item" onclick="go('reunion/${r.id}')"><div style="width:40px;text-align:center;flex:none"><b style="font-size:20px;display:block;line-height:1">${pd(r.fecha).getDate()}</b><span class="tag">${DIA[pd(r.fecha).getDay()].slice(0, 3)}</span></div><div class="tx"><b>${esc(r.tipo || 'Culto')}</b><span>${[r.tema, r.predica ? 'Predicó: ' + r.predica : ''].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</span></div>
      <div class="cst"><span>👥 <b>${asisT(r)}</b></span><span>💰 <b>${nn(r.ofrenda) ? money(r.ofrenda) : '—'}</b></span>${nn(r.ofMis) ? `<span>🌎 <b>${money(r.ofMis)}</b></span>` : ''}</div></div>`).join('')}</div>`; }).join('')
    : empty('check', anioC === new Date().getFullYear() ? 'Aún no hay cultos registrados. Toca el botón para registrar la asistencia y la ofrenda del primero.' : `No hay cultos registrados en ${anioC}.`)}`;
  $('#nr').onclick = () => nuevaReunion();
  $$('[data-an]', V).forEach(b => b.onclick = () => { anioC = +b.dataset.an; VIEWS.asistencia(V); });
  $$('[data-shm]', V).forEach(b => b.onclick = () => compartir('Resumen de cultos', resumenMes(b.dataset.shm, ra.filter(r => r.fecha.startsWith(b.dataset.shm)))));
  $('#exc').onclick = () => { const t = cultosTabla(ra.slice().reverse()), tot = ['TOTAL', `${ra.length} cultos`, '', '', '', '', sum(ra, asisT), sum(ra, r => nn(r.ofrenda)), misTot];
    sheet(`<h2>Exportar cultos ${anioC}</h2><div class="list"><button class="item" id="c1">${ic('download')}<div class="tx"><b>Excel (CSV)</b><span>Fecha, tipo, asistencia, ofrenda y ofrenda misionera de cada culto</span></div></button><button class="item" id="c2">${ic('print')}<div class="tx"><b>Imprimir o guardar PDF</b><span>Tabla con totales</span></div></button></div><div class="row end"><button data-x>Cerrar</button></div>`, el => {
      $('[data-x]', el).onclick = closeSheet;
      $('#c1', el).onclick = () => { const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`; descargar(`cultos-${anioC}.csv`, new Blob(['﻿' + [t.head, ...t.rows, tot].map(r => r.map(q).join(';')).join('\r\n')], {type:'text/csv'}), 'Cultos'); closeSheet(); };
      $('#c2', el).onclick = () => { closeSheet(); imprimirTabla(`Cultos ${anioC} — ${D.cfg.grupo}`, t.head, [...t.rows.map(r => r.map((c, i) => i >= 7 ? money(c) : c)), tot.map((c, i) => i >= 7 ? money(c) : c)]); };
    }); };
};
VIEWS.reunion = (V, id) => {
  const r = D.reuniones[id]; if(!r){ go('asistencia'); return; }
  r.presentes = r.presentes || [];
  const js = J().filter(j => j.estado !== 'Inactivo' || r.presentes.includes(j.id));
  const alej = J().filter(j => j.estado === 'Inactivo' && !r.presentes.includes(j.id));
  const head = () => { $('#cnt').textContent = `${r.presentes.length} jóvenes + ${+r.visitas || 0} visitas = ${r.presentes.length + (+r.visitas || 0)}`; };
  V.innerHTML = `<button class="sm" onclick="go('asistencia')">${ic('back')} Cultos</button>
  <h1 style="margin-top:12px">${esc(r.tipo || 'Reunión')}</h1>
  <p class="mute" style="margin-top:-8px">${fFecha(r.fecha)}${r.tema ? ' · ' + esc(r.tema) : ''}${r.predica ? ' · Predicó: ' + esc(r.predica) : ''}</p>
  <div class="card" style="position:sticky;top:64px;z-index:3"><b id="cnt"></b><div class="row" style="margin-top:8px"><span class="small mute">Visitas sin registrar:</span><button class="sm" data-v="-1">−</button><b id="vis">${+r.visitas || 0}</b><button class="sm" data-v="1">+</button><button class="sm" id="nv">${ic('plus')} Registrar visita nueva</button></div></div>
  <div class="card"><b>💰 Ofrendas del día</b><div class="grid" style="margin-top:8px"><label class="f" style="margin:0"><span>Ofrenda</span><input id="of" type="number" inputmode="decimal" step="any" value="${esc(r.ofrenda ?? '')}" placeholder="0"></label><label class="f" style="margin:0"><span>Ofrenda misionera 🌎</span><input id="om" type="number" inputmode="decimal" step="any" value="${esc(r.ofMis || '')}" placeholder="0"></label></div><p class="small mute" style="margin:8px 0 0">Se guardan solas y pasan a Finanzas (la misionera, al fondo misionero).</p></div>
  <p class="small mute">Toca a cada joven presente.</p>
  ${js.length ? `<div class="att">${js.map(j => `<button data-j="${j.id}" class="${r.presentes.includes(j.id) ? 'on' : ''}">${av(j.nombre, 30)}<span>${esc(corto(j.id))}</span></button>`).join('')}</div>` : empty('users', 'No hay jóvenes registrados todavía.', '<button class="pri" onclick="editJoven()">Agregar joven</button>')}
  ${alej.length ? `<details style="margin-top:12px"><summary class="small mute">Mostrar inactivos (${alej.length})</summary><div class="att" style="margin-top:8px">${alej.map(j => `<button data-j="${j.id}">${av(j.nombre, 30)}<span>${esc(corto(j.id))}</span></button>`).join('')}</div></details>` : ''}
  <h2>Notas</h2>
  <label class="f"><span>Notas</span><textarea id="nt" placeholder="Testimonios, peticiones, decisiones por Cristo…">${esc(r.notas || '')}</textarea></label>
  <div class="row"><button class="pri" id="ok">Guardar</button><button id="sh">${ic('share')} Compartir resumen</button><button id="edr">Editar datos</button><button class="bad" id="del">Borrar</button></div>`;
  head();
  $$('[data-j]', V).forEach(b => b.onclick = () => {
    const k = b.dataset.j, i = r.presentes.indexOf(k);
    if(i >= 0) r.presentes.splice(i, 1); else { r.presentes.push(k); const j = D.jovenes[k]; if(j.estado === 'Inactivo' || j.estado === 'Nuevo'){ /* se mantiene, la directiva decide */ } }
    b.classList.toggle('on', i < 0); save(); head();
  });
  $$('[data-v]', V).forEach(b => b.onclick = () => { r.visitas = Math.max(0, (+r.visitas || 0) + +b.dataset.v); $('#vis').textContent = r.visitas; save(); head(); });
  $('#nv').onclick = () => form('Visita nueva', [{k:'nombre', label:'Nombre', req:true}, {k:'tel', label:'Celular', type:'tel'}, {k:'nac', label:'Fecha de nacimiento', type:'date'}, {k:'invito', label:'¿Quién lo invitó?'}],
    {}, o => { const k = uid(); D.jovenes[k] = {nombre:o.nombre, tel:o.tel, nac:o.nac, estado:'Nuevo', alta:r.fecha, notas:o.invito ? 'Invitado por ' + o.invito : ''}; r.presentes.push(k); toast('Visita registrada y marcada presente'); });
  const keep = () => { r.ofrenda = $('#of').value === '' ? '' : +$('#of').value.replace(',', '.'); r.ofMis = $('#om').value === '' ? '' : +$('#om').value.replace(',', '.'); r.notas = $('#nt').value; };
  ['#of', '#om'].forEach(s => $(s).onchange = () => { keep(); syncOfr(id); save(); toast('Ofrenda guardada'); });
  $('#ok').onclick = () => {
    keep(); syncOfr(id);
    save(); toast('Guardado' + (r.ofrenda > 0 || r.ofMis > 0 ? ' · ofrendas registradas en contabilidad' : '')); go('asistencia');
  };
  $('#sh').onclick = () => { keep(); save();
    const nuevos = r.presentes.filter(k => D.jovenes[k]?.estado === 'Nuevo' && D.jovenes[k]?.alta === r.fecha);
    compartir('Resumen de la reunión', `*${D.cfg.grupo}* — ${r.tipo || 'Reunión'}\n📅 ${fFecha(r.fecha)}\n${r.tema ? '📖 Tema: ' + r.tema + '\n' : ''}${r.predica ? '🎤 Predicó: ' + r.predica + '\n' : ''}👥 Asistencia: ${r.presentes.length + (+r.visitas || 0)}${nuevos.length || r.visitas ? ` (visitas: ${nuevos.length + (+r.visitas || 0)})` : ''}\n${r.ofrenda > 0 ? '💰 Ofrenda: ' + money(r.ofrenda) + '\n' : ''}${r.ofMis > 0 ? '🌎 Ofrenda misionera: ' + money(r.ofMis) + '\n' : ''}${r.notas ? '\n' + r.notas + '\n' : ''}\n¡Dios les bendiga! 🙌`); };
  $('#edr').onclick = () => form('Editar culto', [{k:'fecha', label:'Fecha', type:'date', req:true, half:true}, {k:'tipo', label:'Tipo', type:'select', opts:[...new Set([r.tipo, ...TIPOS])].filter(Boolean), half:true}, {k:'tema', label:'Tema'}, {k:'predica', label:'Predicador', type:'list', opts:J().filter(puede).map(j => j.nombre)}], r, o => { Object.assign(r, o); syncOfr(id); });
  $('#del').onclick = () => confirmar('¿Borrar esta reunión?', () => { vals(D.caja).filter(m => m.reunion === id).forEach(m => delete D.caja[m.id]); delete D.reuniones[id]; save(); go('asistencia'); });
};

/* Agenda y rol de servicio */
const EESP = ['Salida evangelística','Programa especial','Campaña','Confraternidad','Retiro','Vigilia','Ayuno','Paseo','Pro-fondos','Reunión de directiva'];
const ETIPOS = ['Culto de jóvenes',...TCULTO,'Semana juvenil','Salida evangelística','Programa especial','Campaña','Confraternidad','Paseo','Vigilia','Ayuno','Actividad','Evangelismo','Retiro','Ensayo','Pro-fondos','Reunión de directiva','Otro'];
function evItem(e){
  const d = pd(e.fecha), n = dias(hoy(), e.fecha), av = avisoDe(e), cerca = vigente(e) && !e.sinDia && av > 0 && n > 1 && n <= av;
  return `<div class="item" style="${vigente(e) ? '' : 'opacity:.55'}" onclick="go('evento/${e.id}')"><div style="width:44px;text-align:center;flex:none"><b style="font-size:20px;display:block;line-height:1">${e.sinDia ? '?' : d.getDate()}</b><span class="tag">${MES[d.getMonth()].slice(0,3)}</span></div><div class="tx"><b>${esc(e.titulo)}</b><span>${e.sinDia ? '<span style="color:var(--warn)">Día por definir</span>' : DIA[d.getDay()]}${!esCulto(e) && e.tipo ? ' · ' + esc(e.tipo) : ''}${e.hora && !e.sinDia ? ' · ' + fHora(e.hora) : ''}${e.resp ? ' · ' + esc(e.resp) : ''}${e.lugar ? ' · ' + esc(e.lugar) : ''}</span></div>${e.sinDia ? '' : n === 0 ? '<span class="pill ok">Hoy</span>' : n === 1 ? '<span class="pill warn">Mañana</span>' : cerca ? `<span class="pill warn">🔔 ${n} días</span>` : ''}</div>`;
}
let anioP = new Date().getFullYear(), mesP = -1;
const esCulto = e => !!e.semana || e.tipo === 'Culto de jóvenes' || TCULTO.includes(e.tipo);
const avisoDe = e => e.aviso != null && e.aviso !== '' ? +e.aviso : e.semana ? 15 : esCulto(e) ? 0 : 7;
const finMes = f => iso(new Date(pd(f).getFullYear(), pd(f).getMonth() + 1, 0));
const vigente = e => (e.sinDia ? finMes(e.fecha) : e.fecha) >= hoy();
const faltan = e => e.sinDia ? null : dias(hoy(), e.fecha);
const cuandoTxt = e => e.sinDia ? `${capM(pd(e.fecha).getMonth())} ${pd(e.fecha).getFullYear()} · día por definir` : `${fFecha(e.fecha)} ${pd(e.fecha).getFullYear()}${e.hora ? ' · ' + fHora(e.hora) : ''}`;
const faltanTxt = (n, e) => n == null ? (!e || e.fecha.slice(0, 7) <= hoy().slice(0, 7) ? 'Este mes · falta poner la fecha' : capM(pd(e.fecha).getMonth()) + ' · fecha por definir') : n === 0 ? '¡Es hoy!' : n === 1 ? '¡Es mañana!' : `Faltan ${n} días`;
function recordatorios(){ // eventos que ya entraron en su tiempo de aviso
  return vals(D.eventos).filter(e => vigente(e) && avisoDe(e) > 0).filter(e => e.sinDia ? e.fecha.slice(0, 7) <= hoy().slice(0, 7) || dias(hoy(), e.fecha) <= avisoDe(e) : dias(hoy(), e.fecha) <= avisoDe(e))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}
const recTexto = e => { const n = faltan(e); return `📣 *Recordatorio — ${D.cfg.grupo}*\n\nSe acerca: *${e.titulo}*\n📅 ${cuandoTxt(e)}${e.lugar ? '\n📍 ' + e.lugar : ''}${e.resp ? '\n👤 Responsable: ' + e.resp : ''}\n⏳ ${faltanTxt(n)}${e.desc ? '\n\n' + e.desc : ''}\n\n¡Prepárate y no faltes! 🙌`; };
function avisoEventos(){ // aviso al abrir la app (una vez al día por evento)
  const k = 'dj.evav', h = hoy(); let st = {}; try{ st = JSON.parse(LS.get(k) || '{}'); }catch(e){}
  if(st.d !== h) st = {d:h, ids:[]};
  const nuevos = recordatorios().filter(e => !st.ids.includes(e.id)); if(!nuevos.length) return;
  st.ids.push(...nuevos.map(e => e.id)); LS.set(k, JSON.stringify(st));
  const t = nuevos.map(e => `${e.titulo} (${faltanTxt(faltan(e), e).toLowerCase()})`).join(' · ');
  setTimeout(() => toast('🔔 Se acerca: ' + t), 2800);
  try{ if(!ART && 'Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification('🔔 Se acerca', {body:t, icon:'icon-192.png', tag:'ev-' + h})).catch(() => {}); }catch(e){}
}
function eventosICS(list){
  const st = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Administración juvenil//Programación//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + icsEsc('Programación ' + D.cfg.grupo)];
  const f8 = f => f.replace(/-/g, '');
  list.forEach(e => {
    const av = avisoDe(e) || 1, sig = iso(new Date(pd(e.fecha).getFullYear(), pd(e.fecha).getMonth(), pd(e.fecha).getDate() + 1));
    L.push('BEGIN:VEVENT', 'UID:ev-' + e.id + '@ministerio-ad', 'DTSTAMP:' + st);
    if(e.hora && !e.sinDia){ const [h, m] = e.hora.split(':'), fin = String(Math.min(23, +h + 2)).padStart(2, '0'); L.push(`DTSTART:${f8(e.fecha)}T${h}${m}00`, `DTEND:${f8(e.fecha)}T${fin}${m}00`); }
    else L.push('DTSTART;VALUE=DATE:' + f8(e.fecha), 'DTEND;VALUE=DATE:' + f8(sig));
    L.push('SUMMARY:' + icsEsc(e.titulo + (e.sinDia ? ' (fecha por definir)' : '')), 'DESCRIPTION:' + icsEsc([e.tipo, e.resp ? 'Responsable: ' + e.resp : '', e.desc || ''].filter(Boolean).join('\n')));
    if(e.lugar) L.push('LOCATION:' + icsEsc(e.lugar));
    const al = [...new Set([av, 1])].filter(x => x > 0);
    al.forEach(d => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-P${d}D`, 'DESCRIPTION:' + icsEsc(`Se acerca: ${e.titulo} (${d === 1 ? 'mañana' : 'en ' + d + ' días'})`), 'END:VALARM'));
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
/* Recordatorios en el calendario del celular: avisan aunque la app esté cerrada */
const CALT = [['ev', 'Actividades y eventos del año', 'cal'], ['or', 'Órdenes de culto (con quién participa)', 'clip'], ['as', 'Turnos de aseo', 'broom'], ['vi', 'Visitas programadas', 'door'], ['cu', 'Cumpleaños (cada año)', 'cake']];
const soyYo = x => { const y = normN(yoNombre()); if(!y) return false; const n = normN(x); return !!n && (n === y || n.includes(y) || (y.split(' ')[0].length > 2 && n.split(/[ ,y]+/).includes(y.split(' ')[0]) && n.includes(y.split(' ').slice(-1)[0]))); };
function calItems(tipos, mio){
  const L = [], h = hoy(), roles = e => ordRoles(e).filter(r => rolNames(e.roles?.[r])).map(r => `${r}: ${rolNames(e.roles[r])}`).join('\n');
  vals(D.eventos).filter(vigente).forEach(e => { const o = esOrden(e); if(!tipos.includes(o ? 'or' : 'ev')) return;
    const mis = o ? ordRoles(e).filter(r => soyYo(rolNames(e.roles?.[r]))) : []; if(mio && !(mis.length || soyYo(e.resp || ''))) return;
    L.push({uid:'ev-' + e.id, fecha:e.fecha, hora:e.sinDia ? '' : e.hora, titulo:(mis.length ? `Te toca ${mis.join(' y ')} · ` : '') + e.titulo + (e.sinDia ? ' (fecha por definir)' : ''), lugar:e.lugar, desc:[e.tipo, e.resp ? 'Responsable: ' + e.resp : '', o ? roles(e) : '', e.desc || ''].filter(Boolean).join('\n'), dias:[avisoDe(e), 1].filter(x => x > 0)}); });
  if(tipos.includes('as')) vals(D.aseo).filter(a => a.fecha >= h && (!mio || aseoNom(a).some(soyYo))).forEach(a => L.push({uid:'aseo-' + a.id, fecha:a.fecha, hora:a.hora, titulo:'🧹 Aseo: ' + aseoNom(a).join(', '), lugar:a.area, desc:a.notas || '', dias:[1]}));
  if(tipos.includes('vi')) visProg().filter(v => v.fecha >= h && (!mio || soyYo(v.encargado || ''))).forEach(v => L.push({uid:'vis-' + v.id, fecha:v.fecha, hora:v.hora, titulo:'🏠 Visita a ' + v.nombre, lugar:v.dir, desc:[v.encargado ? 'Van: ' + v.encargado : '', v.notas || ''].filter(Boolean).join('\n'), dias:[1]}));
  if(tipos.includes('cu') && !mio) J().filter(j => j.nac && j.estado !== 'Inactivo').forEach(j => L.push({uid:'cumple-' + j.id, fecha:j.nac, anual:true, titulo:'🎂 Cumpleaños de ' + j.nombre, desc:`Felicita a ${j.nombre}${j.tel ? ' (' + j.tel + ')' : ''}.`, dias:[1]}));
  return L;
}
function calICS(items){
  const st = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', f8 = f => f.replace(/-/g, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Administración juvenil//Recordatorios//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + icsEsc(D.cfg.grupo)];
  items.forEach(e => {
    L.push('BEGIN:VEVENT', 'UID:' + e.uid + '@ministerio-ad', 'DTSTAMP:' + st);
    if(e.hora){ const [hh, mm] = e.hora.split(':'), fin = String(Math.min(23, +hh + 2)).padStart(2, '0'); L.push(`DTSTART:${f8(e.fecha)}T${hh}${mm}00`, `DTEND:${f8(e.fecha)}T${fin}${mm}00`); }
    else { const d = pd(e.fecha); L.push('DTSTART;VALUE=DATE:' + f8(e.fecha), 'DTEND;VALUE=DATE:' + f8(iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)))); }
    if(e.anual) L.push('RRULE:FREQ=YEARLY', 'TRANSP:TRANSPARENT');
    L.push('SUMMARY:' + icsEsc(e.titulo)); if(e.desc) L.push('DESCRIPTION:' + icsEsc(e.desc)); if(e.lugar) L.push('LOCATION:' + icsEsc(e.lugar));
    const al = (d, txt) => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:' + d, 'DESCRIPTION:' + icsEsc(txt), 'END:VALARM');
    [...new Set(e.dias)].filter(x => x > 1).forEach(d => al(`-P${d}D`, `En ${d} días: ${e.titulo}`));
    if(e.hora){ al('-P1D', 'Mañana: ' + e.titulo); al('-PT2H', 'En 2 horas: ' + e.titulo); } else { al('-PT15H', 'Mañana: ' + e.titulo); al('PT8H', 'Hoy: ' + e.titulo); }
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
let calSel = null;
function calendarioTodo(pre){
  calSel = calSel || JSON.parse(LS.get('dj.calsel') || 'null') || {t:CALT.map(x => x[0]), mio:false};
  if(pre) calSel = {t:pre, mio:false};
  const cnt = t => calItems([t], calSel.mio).length;
  sheet(`<h2>Recordatorios en el calendario</h2><p class="small" style="margin-top:0">Se agregan al calendario de tu celular (Google Calendar, Calendario de iPhone…) con alarmas <b>el día anterior y el mismo día</b>. Avisan <b>aunque la app esté cerrada</b>.</p>
  <div class="chk" style="flex-direction:column;align-items:stretch;margin-bottom:10px">${CALT.map(([k, t]) => `<label><input type="checkbox" data-ct="${k}" ${calSel.t.includes(k) ? 'checked' : ''}>${t} <span class="mute" style="margin-left:auto">${cnt(k)}</span></label>`).join('')}</div>
  <div class="chk" style="margin-bottom:12px"><label><input type="checkbox" id="cmio" ${calSel.mio ? 'checked' : ''} ${yoNombre() ? '' : 'disabled'}>Solo donde aparezco yo (${esc(yoNombre() || 'sin nombre')})</label></div>
  <p class="small mute">Cuando cambien las fechas o los encargados, vuelve a tocar «Descargar»: se actualiza sin duplicar. Si ya lo hiciste antes, no hay que borrar nada.</p>
  <div class="row end"><button data-x>Cancelar</button><button class="pri" data-d>${ic('download')} Descargar y abrir</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $$('[data-ct]', el).forEach(c => c.onchange = () => { calSel.t = $$('[data-ct]:checked', el).map(x => x.dataset.ct); });
    $('#cmio', el).onchange = e => { calSel.mio = e.target.checked; closeSheet(); calendarioTodo(); };
    $('[data-d]', el).onclick = async () => { const it = calItems(calSel.t, calSel.mio); if(!it.length){ toast('No hay nada próximo para agregar con esa selección'); return; }
      LS.set('dj.calsel', JSON.stringify(calSel)); closeSheet();
      if(await descargar('recordatorios-' + normN(D.cfg.grupo).replace(/[^a-z0-9]+/g, '-').slice(0, 24) + '.ics', new Blob([calICS(it)], {type:'text/calendar'}), 'Recordatorios')) toast(`${it.length} recordatorios listos: abre el archivo y elige tu calendario para agregarlos`); };
  });
}
async function alCalendario(list, nombre){
  if(!list.length){ toast('No hay actividades próximas para agregar'); return; }
  if(await descargar(nombre, new Blob([eventosICS(list)], {type:'text/calendar'}), 'Programación')) toast(`${list.length} actividad(es) listas: abre el archivo para agregarlas al calendario con sus recordatorios`);
}
const capM = i => MES[i][0].toUpperCase() + MES[i].slice(1);
VIEWS.agenda = V => {
  const all = vals(D.eventos).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  const delAnio = all.filter(e => e.fecha.startsWith(String(anioP)));
  const porMes = MES.map((_, i) => delAnio.filter(e => +e.fecha.slice(5, 7) === i + 1));
  const prox = all.find(e => !e.sinDia && e.fecha >= hoy() && !esCulto(e)) || all.find(e => e.fecha >= hoy() && !e.sinDia);
  const recs = recordatorios();
  const meses = mesP >= 0 ? [mesP] : MES.map((_, i) => i).filter(i => porMes[i].length);
  V.innerHTML = `<h1>Programación anual</h1>
  ${prox ? `<div class="card" style="background:var(--pri);color:#fff;border:0;cursor:pointer" onclick="go('evento/${prox.id}')"><div class="row"><div style="width:56px;text-align:center;background:rgba(255,255,255,.15);border-radius:12px;padding:6px 0"><b style="font-size:24px;display:block;line-height:1">${pd(prox.fecha).getDate()}</b><span class="small">${MES[pd(prox.fecha).getMonth()].slice(0,3)}</span></div><div style="flex:1;min-width:0"><span class="small" style="opacity:.85">${faltanTxt(dias(hoy(), prox.fecha))} · Próxima actividad</span><b style="display:block;font-size:18px">${esc(prox.titulo)}</b><span class="small" style="opacity:.85">${DIA[pd(prox.fecha).getDay()]}${prox.hora ? ' · ' + fHora(prox.hora) : ''}${prox.resp ? ' · Responsable: ' + esc(prox.resp) : ''}</span></div></div></div>` : ''}
  ${(() => { const sm = vals(D.semanas).find(x => +x.anio === anioP); return sm ? `<a class="card" href="#semana/${sm.id}" style="display:block;text-decoration:none;color:inherit;border-color:var(--pri)"><div class="row">${ic('star')}<div style="flex:1;min-width:0"><b>Semana juvenil ${sm.anio}</b><div class="small mute">«${esc(sm.lema)}» · ${sm.lunes ? 'semana del ' + fCorta(sm.lunes) : '<b style="display:inline;color:var(--warn)">fecha por definir</b>'}</div></div></div></a>` : `<button class="sm" id="nsj" style="margin-bottom:12px">${ic('star')} Semana juvenil ${anioP}</button>`; })()}
  ${recs.length ? `<div class="card" style="border-color:var(--warn);background:var(--warnb)"><b>🔔 Se acerca</b>${recs.map(e => `<a href="#evento/${e.id}" style="display:flex;justify-content:space-between;gap:8px;color:inherit;text-decoration:none;padding:6px 0;border-top:1px solid rgba(0,0,0,.06);margin-top:6px"><span>${esc(e.titulo)}</span><b style="white-space:nowrap">${faltanTxt(faltan(e), e)}</b></a>`).join('')}</div>` : ''}
  <div class="row" style="margin-bottom:12px"><button class="pri" id="nesp">${ic('plus')} Evento del año</button><button id="ncul">${ic('plus')} Culto</button><button id="calx">${ic('bell')} Recordatorios en el celular</button></div>
  <div class="row" style="margin-bottom:8px"><button class="sm" id="ya" aria-label="Año anterior">${ic('back')}</button><b style="font-size:20px">${anioP}</b><button class="sm" id="ys" aria-label="Año siguiente" style="transform:scaleX(-1)">${ic('back')}</button><span class="mute small" style="margin-left:auto">${delAnio.filter(e => !esCulto(e)).length} eventos · ${delAnio.filter(esCulto).length} cultos</span><button class="sm" id="shA">${ic('share')} Año</button></div>
  <div class="tabs"><button class="${mesP === -1 ? 'on' : ''}" data-m="-1">Todo el año</button>${MES.map((m, i) => `<button class="${mesP === i ? 'on' : ''}" data-m="${i}">${capM(i).slice(0, 3)}${porMes[i].length ? ` <span class="mute">${porMes[i].length}</span>` : ''}</button>`).join('')}</div>
  ${!delAnio.length && mesP === -1 ? empty('cal', `Aún no hay eventos en ${anioP}. Apunta lo que harán en el año (por ejemplo, una salida evangelística en enero o un programa en febrero), aunque todavía no tengan la fecha exacta.`, '<button class="pri" id="nv0">Agregar evento</button>') :
    meses.map(i => `<div class="row" style="justify-content:space-between;margin-top:18px"><h2 style="margin:0">${capM(i)}</h2>${porMes[i].length ? `<button class="sm" data-sh="${i}">${ic('share')} Compartir</button>` : ''}</div>
      <div style="margin-top:8px">${porMes[i].length ? `<div class="list">${porMes[i].map(evItem).join('')}</div>` : '<div class="card mute small">Sin actividades este mes.</div>'}</div>`).join('')}
  <h2 style="margin-top:26px">Cronogramas</h2><div class="tiles">${[['ordenes', 'clip', 'Órdenes de culto', 'Quién dirige, himno, especial, predica…'], ['aseo', 'broom', 'Cronograma de aseo', 'Encargados de cada fecha'], ['visitas', 'door', 'Cronograma de visitas', 'A quién se visita y quién va']].map(([h, i, t, d]) => `<a class="tile" href="#${h}">${ic(i)}<b>${t}</b><span>${d}</span></a>`).join('')}</div>`;
  const nuevo = () => { const f = sabados(mesP >= 0 ? `${anioP}-${String(mesP + 1).padStart(2, '0')}-01` : hoy(), '9999')[0], tp = tipoSab(f) || 'Culto de jóvenes'; editEvento(null, {fecha:f, hora:'19:00', tipo:tp, titulo:tp}); };
  const nuevoEsp = () => editEvento(null, {especial:true, tipo:'Programa especial', fecha:'', mesP:'', aviso:7, titulo:''});
  fab(nuevoEsp); const n0 = $('#nv0'); if(n0) n0.onclick = nuevoEsp;
  $('#nesp').onclick = nuevoEsp; $('#ncul').onclick = nuevo;
  $('#calx').onclick = () => calendarioTodo();
  const nsj = $('#nsj'); if(nsj) nsj.onclick = () => { editSemana(); setTimeout(() => { const a = $('.sheet [name=anio]'); if(a) a.value = anioP; }, 30); };
  $('#ya').onclick = () => { anioP--; VIEWS.agenda(V); }; $('#ys').onclick = () => { anioP++; VIEWS.agenda(V); };
  $$('[data-m]', V).forEach(b => b.onclick = () => { mesP = +b.dataset.m; VIEWS.agenda(V); });
  const sa = $('#shA'); if(sa) sa.onclick = () => compartir('Programación anual', `*${D.cfg.grupo}${D.cfg.iglesia ? ' — ' + D.cfg.iglesia : ''}*\n📋 *Programación ${anioP}*\n` + MES.map((m, i) => { const l = porMes[i].filter(e => !esCulto(e)); return l.length ? `\n*${capM(i)}*\n` + l.map(e => `• ${e.sinDia ? '(fecha por definir)' : pd(e.fecha).getDate() + ' —'} ${e.titulo}`).join('\n') : ''; }).join('') + '\n\n¡Anótalo y participa! 🙌');
  $$('[data-sh]', V).forEach(b => b.onclick = () => { const i = +b.dataset.sh;
    compartir('Programación', `*${D.cfg.grupo}${D.cfg.iglesia ? ' — ' + D.cfg.iglesia : ''}*\n📋 Programación de ${MES[i]} ${anioP}\n\n` + porMes[i].map(e => e.sinDia ? `📅 *Fecha por definir*\n${e.titulo}` : evTexto(e)).join('\n\n') + '\n\n¡Te esperamos! 🙌'); });
};
const rolPredica = roles => Object.keys(roles || {}).find(r => /predic/i.test(r)) || D.cfg.roles.find(r => /predic/i.test(r)) || 'Predica';
const esInvitado = v => v && !D.jovenes[v];
const rolNames = x => (Array.isArray(x) ? x : [x]).filter(Boolean).map(v => D.jovenes[v] ? jn(v) : v).join(', ');
const evTexto = e => `📅 *${fFecha(e.fecha)}*${e.hora ? ' — ' + fHora(e.hora) : ''}\n${e.titulo}${e.lugar ? ' (' + e.lugar + ')' : ''}${e.resp ? '\n   • Responsable: ' + e.resp : ''}` + Object.entries(e.roles || {}).filter(([, v]) => rolNames(v)).map(([r, v]) => `\n   • ${r}: ${rolNames(v)}`).join('');
function editEvento(id, pre){
  const e = id ? D.eventos[id] : (pre || {fecha:hoy(), tipo:'Culto de jóvenes', titulo:'Culto de jóvenes'});
  const js = J().filter(j => j.estado !== 'Inactivo');
  const roleField = r => ({k:'r_' + r, label:r, type:'list', opts:js.filter(puede).sort((a, b) => ((b.roles || []).includes(r) - (a.roles || []).includes(r))).map(j => j.nombre), half:true, ph:/predic/i.test(r) ? 'Joven o pastor invitado' : 'Por asignar'});
  const v = {...e}; Object.entries(e.roles || {}).forEach(([r, x]) => v['r_' + r] = rolNames(x));
  const conOrden = !e.especial && (esCulto(e) || Object.keys(e.roles || {}).length > 0);
  const a0 = e.fecha ? pd(e.fecha).getFullYear() : new Date().getFullYear(), MESES = [a0, a0 + 1].flatMap(a => MES.map((m, i) => [`${a}-${String(i + 1).padStart(2, '0')}`, `${capM(i)} ${a}`]));
  if(e.sinDia){ v.mesP = e.fecha.slice(0, 7); v.fecha = ''; }
  v.aviso = String(avisoDe(e));
  const campos = [
    {k:'titulo', label:conOrden ? 'Título del culto' : 'Nombre del evento', req:true, ph:conOrden ? 'Ej.: Culto misionero' : 'Ej.: Salida evangelística, El noviazgo cristiano'},
    {k:'tipo', label:'Tipo', type:'select', opts:[...new Set([e.tipo, ...ETIPOS])].filter(Boolean), half:true},
    {k:'aviso', label:'Recordarme', type:'select', opts:[['0', 'No recordar'], ['1', '1 día antes'], ['3', '3 días antes'], ['7', '1 semana antes'], ['15', '15 días antes'], ['30', '1 mes antes']], half:true},
    {k:'fecha', label:'Fecha', type:'date', half:true},
    {k:'hora', label:'Hora', type:'time', half:true},
    {k:'mesP', label:'¿Aún no hay fecha? Elige solo el mes', type:'select', opts:[['', '— Ya tiene fecha —'], ...MESES]},
    {k:'lugar', label:'Lugar', half:true, ph:'Ej.: Parque central'},
    {k:'resp', label:'Responsable', type:'list', opts:J().map(j => j.nombre), ph:'Quién coordina', half:true},
    ...(conOrden ? D.cfg.roles.map(roleField) : []),
    {k:'desc', label:'Apuntes', type:'textarea', ph:'Qué preparar, materiales, invitados, costos, transporte, ideas…'}
  ];
  campos.valid = o => {
    if(!o.fecha && !o.mesP) return 'Pon la fecha, o al menos el mes';
    for(const r of conOrden ? D.cfg.roles : []){
      for(const x of String(o['r_' + r] || '').split(',').map(t => t.trim()).filter(Boolean)){
        const j = J().find(y => y.nombre.toLowerCase() === x.toLowerCase());
        if(j && !puede(j)) return `${j.nombre} no puede servir (${r}): ${porQueNo(j)}. Solo sirven los bautizados y llenos del Espíritu Santo.`;
      }
    }
    return null;
  };
  form(id ? (conOrden ? 'Editar orden de culto' : 'Editar evento') : (conOrden ? 'Nuevo orden de culto' : 'Nuevo evento del año'), campos, v, o => {
    if(o.fecha){ o.sinDia = false; } else { o.fecha = o.mesP + '-01'; o.sinDia = true; o.hora = ''; } delete o.mesP; o.aviso = +o.aviso;
    const roles = {}; D.cfg.roles.forEach(r => { const prev = e.roles && e.roles[r], t = o['r_' + r]; delete o['r_' + r];
      if(!t) return; if(prev && rolNames(prev) === t){ roles[r] = prev; return; }
      roles[r] = t.split(',').map(x => x.trim()).filter(Boolean).map(x => { const j = J().find(y => y.nombre.toLowerCase() === x.toLowerCase()); return j ? j.id : x; });
      if(roles[r].length === 1) roles[r] = roles[r][0]; });
    Object.entries(e.roles || {}).forEach(([r, x]) => { if(!D.cfg.roles.includes(r)) roles[r] = x; }); // turnos antiguos
    const k = id || uid(); D.eventos[k] = {...(D.eventos[k] || {}), ...o, roles};
  }, id ? () => { delete D.eventos[id]; go('agenda'); } : null);
}
VIEWS.evento = (V, id) => {
  const e = D.eventos[id]; if(!e){ go('agenda'); return; }
  const rs = Object.entries(e.roles || {}).filter(([, v]) => rolNames(v));
  V.innerHTML = `<button class="sm" onclick="go('${e.semana ? 'semana/' + e.semana : 'agenda'}')">${ic('back')} ${e.semana ? 'Semana juvenil' : 'Programación'}</button>
  <h1 style="margin-top:12px">${esc(e.titulo)}</h1>
  <p class="mute" style="margin-top:-8px">${cuandoTxt(e)}${e.lugar ? ' · ' + esc(e.lugar) : ''}</p>
  <span class="pill">${esc(e.tipo || '')}</span>${vigente(e) ? ` <span class="pill ${faltan(e) != null && faltan(e) <= Math.max(1, avisoDe(e)) ? 'warn' : ''}">⏳ ${faltanTxt(faltan(e), e)}</span>` : ''} <span class="pill">${avisoDe(e) ? '🔔 Aviso ' + (avisoDe(e) === 1 ? '1 día' : avisoDe(e) + ' días') + ' antes' : '🔕 Sin recordatorio'}</span>${e.resp ? `<p style="margin:10px 0 0"><span class="mute">Responsable:</span> <b>${esc(e.resp)}</b></p>` : ''}
  ${rs.length ? `<h2>Responsables</h2><div class="list">${rs.map(([r, v]) => { const ids = (Array.isArray(v) ? v : [v]).filter(Boolean); return `<div class="item" ${D.jovenes[ids[0]] ? `onclick="go('joven/${ids[0]}')"` : ''}>${av(rolNames(v))}<div class="tx"><b>${esc(rolNames(v))}</b><span>${esc(r)}${(Array.isArray(v) ? v : [v]).some(esInvitado) ? ' · invitado' : ''}</span></div>${ids.map(x => D.jovenes[x]?.tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(D.jovenes[x].tel, `¡Hola ${jn(x).split(' ')[0]}! Te recordamos que el ${fFecha(e.fecha)}${e.hora ? ' a las ' + fHora(e.hora) : ''} te toca *${r}* en ${e.titulo}. ¡Dios te bendiga! 🙏`)}" title="Recordar por WhatsApp">${ic('wa')}</a>` : '').join('')}</div>`; }).join('')}</div>` : ''}
  ${e.desc ? `<h2>Apuntes</h2><div class="card" style="white-space:pre-wrap">${esc(e.desc)}</div>` : ''}
  <div class="row" style="margin-top:12px"><button class="pri" id="ed">Editar</button><button id="sh">${ic('share')} Compartir</button>${vigente(e) ? `<button id="rec">${ic('bell')} Recordar al grupo</button><button id="cal1">${ic('cal')} Al calendario</button>` : ''}<button id="dup">Duplicar</button>${e.fecha <= hoy() ? `<button id="asi">${ic('check')} Tomar asistencia</button>` : ''}</div>`;
  $('#ed').onclick = () => editEvento(id);
  $('#sh').onclick = () => esOrden(e) ? compartirOrden(id) : compartir('Actividad', `*${D.cfg.grupo}*\n` + evTexto(e) + (e.desc ? '\n\n' + e.desc : ''));
  const rc = $('#rec'); if(rc) rc.onclick = () => compartir('Recordatorio', recTexto(e));
  const c1 = $('#cal1'); if(c1) c1.onclick = () => alCalendario([{id, ...e}], 'evento-' + (e.titulo || 'ministerio').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').slice(0, 30) + '.ics');
  $('#dup').onclick = () => { const k = uid(); D.eventos[k] = JSON.parse(JSON.stringify({...e, fecha:hoy()})); save(); go('evento/' + k); setTimeout(() => editEvento(k), 50); };
  const a = $('#asi'); if(a) a.onclick = () => { const ex = vals(D.reuniones).find(r => r.evento === id); if(ex){ go('reunion/' + ex.id); return; } const k = uid(); D.reuniones[k] = {fecha:e.fecha, tipo:TIPOS.includes(e.tipo) ? e.tipo : 'Actividad', tema:e.titulo === e.tipo ? '' : e.titulo, predica:rolNames(e.roles?.[rolPredica(e.roles)] || ''), presentes:[], visitas:0, ofrenda:'', evento:id}; save(); go('reunion/' + k); };
};
const semanaMes = f => Math.ceil(pd(f).getDate() / 7); // 1.º, 2.º… sábado del mes
const tipoSab = f => (D.cfg.tiposSab || [])[semanaMes(f) - 1] || '';
VIEWS.rol = () => go('ordenes');

const anios = l => [...new Set(l.map(x => x.fecha.slice(0, 4)))].sort().reverse();
const segTabs = (k, l) => `<div class="seg">${l.map(([v, t, n]) => `<button class="${k === v ? 'on' : ''}" data-sg2="${v}">${t}${n != null ? ` <span>${n}</span>` : ''}</button>`).join('')}</div>`;
let hO = {t:'prox', y:'', q:''}, hA = {t:'prox', y:'', q:''};
function histFiltro(l, h, txt){ const ys = anios(l); if(!h.y || !ys.includes(h.y)) h.y = ys[0] || ''; const q = normN(h.q); return {ys, l:l.filter(x => x.fecha.startsWith(h.y) && (!q || normN(txt(x)).includes(q)))}; }
const histBar = (h, ys, ph) => `<div class="row" style="flex-wrap:nowrap;margin-bottom:10px"><select data-hy style="width:auto;flex:none">${ys.map(y => `<option ${y === h.y ? 'selected' : ''}>${y}</option>`).join('')}</select><input data-hq type="search" placeholder="${ph}" value="${esc(h.q)}" style="flex:1"></div>`;
function bindHist(V, h, again){
  $$('[data-sg2]', V).forEach(b => b.onclick = () => { h.t = b.dataset.sg2; again(); });
  const y = $('[data-hy]', V); if(y) y.onchange = () => { h.y = y.value; again(); };
  const q = $('[data-hq]', V); if(q) q.oninput = () => { h.q = q.value; const p = q.selectionStart; again(); const i = $('[data-hq]', V); i.focus(); i.setSelectionRange(p, p); };
}
/* Órdenes de culto: se llenan a mano */
const esOrden = e => !e.especial && (esCulto(e) || Object.keys(e.roles || {}).some(r => rolNames(e.roles[r])));
const ordRoles = e => [...new Set([...D.cfg.roles, ...Object.keys(e.roles || {}).filter(r => rolNames(e.roles[r]))])];
const faltanRoles = e => D.cfg.roles.filter(r => !rolNames(e.roles?.[r]));
function editOrden(id){
  if(id){ editEvento(id); return; }
  const usadas = new Set(vals(D.eventos).filter(esOrden).map(e => e.fecha));
  const f = sabados(hoy(), '9999-12-31').find(x => !usadas.has(x)) || hoy(), tp = tipoSab(f) || 'Culto de jóvenes';
  editEvento(null, {fecha:f, hora:'19:00', tipo:tp, titulo:tp, aviso:0, roles:{}});
}
const ordenBloque = e => `📅 *${fFecha(e.fecha)}*${e.hora ? ' · ' + fHora(e.hora) : ''}\n*${e.titulo}*${e.lugar ? ' (' + e.lugar + ')' : ''}\n` + ordRoles(e).map((r, i) => `${i + 1}. ${r}: ${rolNames(e.roles?.[r]) || '—'}`).join('\n');
const ordenTexto = e => `*${D.cfg.grupo}*${D.cfg.iglesia ? ' — ' + D.cfg.iglesia : ''}\n📋 *ORDEN DE CULTO*\n\n${ordenBloque(e)}\n\nSi no puedes cumplir tu parte, avisa con tiempo a la directiva. ¡Dios les bendiga! 🙏`;
const ordCard = e => { const fr = faltanRoles(e);
  return `<div class="oc"><div class="och">${fbox(e.fecha)}<div class="tx"><b>${esc(e.titulo)}</b><span>${DIA[pd(e.fecha).getDay()]}${e.hora ? ' · ' + fHora(e.hora) : ''}${e.lugar ? ' · ' + esc(e.lugar) : ''}</span></div>${fr.length === D.cfg.roles.length ? '<span class="pill bad">Sin llenar</span>' : fr.length ? `<span class="pill warn">Faltan ${fr.length}</span>` : '<span class="pill ok">Completo</span>'}</div>
  <div class="ocr">${ordRoles(e).map((r, i) => { const n = rolNames(e.roles?.[r]); return `<div><span>${i + 1}. ${esc(r)}</span><b class="${n ? '' : 'vac'}">${esc(n || 'Por asignar')}</b></div>`; }).join('')}</div>
  <div class="ocf"><button class="sm pri" data-oe="${e.id}">${fr.length ? 'Llenar' : 'Editar'}</button><button class="sm" data-os="${e.id}">${ic('wa')} Compartir</button><a class="btn sm" href="#evento/${e.id}">Ver detalle</a></div></div>`; };
let verOrdPas = false;
function ordenImagen(e){ // imagen 1080×1350 para WhatsApp (grupo o estado)
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const F = (w, z) => `${w} ${z}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0c4a6e'); g.addColorStop(.55, '#0369a1'); g.addColorStop(1, '#0ea5e9'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.arc(W - 80, 120, 260, 0, 7); x.fill(); x.beginPath(); x.arc(60, H - 60, 200, 0, 7); x.fill();
  const fit = (t, w, z, peso) => { let s = z; x.font = F(peso, s); while(x.measureText(t).width > w && s > 22){ s -= 2; x.font = F(peso, s); } return s; };
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.8)'; fit(D.cfg.grupo + (D.cfg.iglesia ? ' · ' + D.cfg.iglesia : ''), W - 140, 34, 600); x.fillText(D.cfg.grupo + (D.cfg.iglesia ? ' · ' + D.cfg.iglesia : ''), W / 2, 110);
  x.fillStyle = '#fde68a'; x.font = F(800, 40); x.fillText('ORDEN DE CULTO', W / 2, 180);
  x.fillStyle = '#fff'; fit(e.titulo, W - 120, 68, 800); x.fillText(e.titulo, W / 2, 265);
  const fe = fFecha(e.fecha); x.font = F(500, 38); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText(fe[0].toUpperCase() + fe.slice(1) + (e.hora ? ' · ' + fHora(e.hora) : '') + (e.lugar ? ' · ' + e.lugar : ''), W / 2, 325);
  const rs = ordRoles(e), top = 390, bot = H - 190, rh = Math.min(120, (bot - top) / Math.max(rs.length, 1));
  x.fillStyle = 'rgba(255,255,255,.96)'; const R = 36; x.beginPath(); x.roundRect ? x.roundRect(60, top, W - 120, rh * rs.length + 30, R) : x.rect(60, top, W - 120, rh * rs.length + 30); x.fill();
  rs.forEach((r, i) => { const y = top + 15 + rh * i + rh / 2, n = rolNames(e.roles?.[r]) || 'Por asignar';
    if(i) { x.fillStyle = '#e0f2fe'; x.fillRect(100, top + 15 + rh * i, W - 200, 2); }
    x.textAlign = 'left'; x.fillStyle = '#0284c7'; x.font = F(800, 30); x.fillText(String(i + 1), 105, y + 11);
    x.fillStyle = '#5d7183'; x.font = F(600, 32); x.fillText(r, 160, y + 11);
    x.textAlign = 'right'; x.fillStyle = rolNames(e.roles?.[r]) ? '#0f2232' : '#b45309'; fit(n, W - 560, 38, 700); x.fillText(n, W - 105, y + 13); });
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.85)'; x.font = F(500, 30); x.fillText('Si no puedes cumplir tu parte, avisa con tiempo a la directiva.', W / 2, H - 95); x.fillStyle = '#fde68a'; x.font = F(700, 32); x.fillText('¡Dios les bendiga!', W / 2, H - 50);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
function compartirOrden(id){
  const e = {id, ...D.eventos[id]}, txt = ordenTexto(e), nom = 'orden-de-culto-' + e.fecha + '.png';
  sheet(`<h2>Compartir orden de culto</h2><p class="small mute" style="margin-top:0">${esc(e.titulo)} · ${fFecha(e.fecha)}${faltanRoles(e).length ? ` · <b style="color:var(--warn)">faltan ${faltanRoles(e).length} por asignar</b>` : ''}</p>
  <div class="list"><button class="item" data-o="img">${ic('star')}<div class="tx"><b>Como imagen</b><span>Lista para el grupo de WhatsApp o tu estado</span></div></button>
  <a class="item" data-o="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}" style="text-decoration:none">${ic('wa')}<div class="tx"><b>Texto por WhatsApp</b><span>El orden escrito, listo para enviar</span></div></a>
  <button class="item" data-o="cp">${ic('list')}<div class="tx"><b>Copiar el texto</b><span>Para pegarlo donde quieras</span></div></button>
  <button class="item" data-o="pr">${ic('print')}<div class="tx"><b>Imprimir o guardar PDF</b><span>Para el púlpito o la cartelera</span></div></button></div>
  <div id="oprev"></div><div class="row end"><button data-x>Cerrar</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('[data-o=cp]', el).onclick = async () => { try{ await navigator.clipboard.writeText(txt); toast('Texto copiado'); }catch(_){ compartir('Orden de culto', txt); } };
    $('[data-o=pr]', el).onclick = () => { closeSheet(); imprimirTabla(`Orden de culto — ${e.titulo}`, ['#', 'Parte', 'Encargado'], ordRoles(e).map((r, i) => [String(i + 1), r, rolNames(e.roles?.[r]) || ''])); };
    $('[data-o=img]', el).onclick = async () => { const b = await ordenImagen(e); if(!b){ toast('No se pudo crear la imagen'); return; }
      const f = new File([b], nom, {type:'image/png'});
      if(navigator.canShare && navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f], title:'Orden de culto'}); return; }catch(err){ if(err.name === 'AbortError') return; } }
      const u = URL.createObjectURL(b); $('#oprev', el).innerHTML = `<p class="small mute">Mantén presionada la imagen para guardarla o compartirla.</p><img src="${u}" alt="Orden de culto" style="width:100%;border-radius:14px;margin-bottom:10px"><a class="btn pri" download="${nom}" href="${u}">${ic('download')} Descargar imagen</a>`; };
  });
}
VIEWS.ordenes = V => {
  const all = vals(D.eventos).filter(esOrden).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  const fut = all.filter(e => e.fecha >= hoy()), pas = all.filter(e => e.fecha < hoy()).reverse(), inc = fut.filter(e => faltanRoles(e).length);
  V.innerHTML = phd('Órdenes de culto', 'Llena a mano el orden de cada culto y compártelo con los que participan.', `<button class="pri" id="no">${ic('plus')} Nuevo orden de culto</button>${fut.length ? `<button id="sho">${ic('share')} Compartir</button><button id="pro">${ic('print')} Imprimir</button><button onclick="calendarioTodo(['or'])">${ic('bell')} Al calendario</button>` : ''}`)
  + kpis([[fut.length, 'próximos cultos'], [inc.length, 'por completar', inc.length ? 'warn' : ''], [fut.filter(e => e.fecha.slice(0, 7) === hoy().slice(0, 7)).length, 'en este mes'], [pas.length, 'anteriores']])
  + segTabs(hO.t, [['prox', 'Próximos', fut.length], ['hist', 'Historial', pas.length]])
  + (hO.t === 'hist' ? (() => { const {ys, l} = histFiltro(pas, hO, e => e.titulo + ' ' + rolNames(Object.values(e.roles || {}).flat())); return pas.length ? histBar(hO, ys, 'Buscar por joven o culto') + `<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="small mute">${l.length} cultos en ${hO.y}</span><button class="sm" id="prh">${ic('print')} Imprimir historial</button></div>` + (l.length ? grupoMes(l).map(([m, g]) => `<h2>${mesTit(m)}</h2><div class="ocs">${g.map(ordCard).join('')}</div>`).join('') : '<p class="mute" style="text-align:center">Nada con esa búsqueda.</p>') : empty('clip', 'Aún no hay cultos pasados en el historial.', ''); })() : '')
  + (hO.t === 'hist' ? '' : `<p class="small mute nota">Orden: ${D.cfg.roles.map(esc).join(' · ')}. Solo sirven los bautizados y llenos del Espíritu Santo; en cada turno salen primero quienes lo tienen marcado en su ficha. En «Predica» también puedes escribir un pastor invitado.</p>`)
  + (hO.t === 'hist' ? '' : fut.length ? grupoMes(fut).map(([m, l]) => `<h2>${mesTit(m)}</h2><div class="ocs">${l.map(ordCard).join('')}</div>`).join('') : empty('clip', 'No hay órdenes de culto próximos. Crea el del próximo culto y escribe quién participa en cada parte.', '<button class="pri" id="no2">Crear orden de culto</button>'))
  ;
  fab(() => editOrden()); $('#no').onclick = () => editOrden(); const n2 = $('#no2'); if(n2) n2.onclick = () => editOrden();
  $$('[data-oe]', V).forEach(b => b.onclick = () => editOrden(b.dataset.oe));
  $$('[data-os]', V).forEach(b => b.onclick = () => compartirOrden(b.dataset.os));
  bindHist(V, hO, () => VIEWS.ordenes(V));
  const ph = $('#prh'); if(ph) ph.onclick = () => { const {l} = histFiltro(pas, hO, e => e.titulo + ' ' + rolNames(Object.values(e.roles || {}).flat())); imprimirTabla('Historial de órdenes de culto ' + hO.y, ['Fecha', 'Culto', ...D.cfg.roles], l.slice().reverse().map(e => [fCorta(e.fecha), e.titulo, ...D.cfg.roles.map(r => rolNames(e.roles?.[r]) || '')])); };
  const sh = $('#sho'); if(sh) sh.onclick = () => compartir('Órdenes de culto', `*${D.cfg.grupo}*${D.cfg.iglesia ? ' — ' + D.cfg.iglesia : ''}\n📋 *ÓRDENES DE CULTO*\n\n` + fut.slice(0, 8).map(ordenBloque).join('\n\n') + '\n\nSi no puedes cumplir tu parte, avisa con tiempo a la directiva. ¡Dios les bendiga! 🙏');
  const pr = $('#pro'); if(pr) pr.onclick = () => imprimirTabla('Órdenes de culto', ['Fecha', 'Culto', ...D.cfg.roles], fut.map(e => [fCorta(e.fecha) + (e.hora ? ' ' + fHora(e.hora) : ''), e.titulo, ...D.cfg.roles.map(r => rolNames(e.roles?.[r]) || '')]));
};

/* Semana juvenil: lema general, fecha que puede quedar por definir, cultos martes, jueves, sábado y domingo */
const DOFF = {1:0, 2:1, 3:2, 4:3, 5:4, 6:5, 0:6}; // desplazamiento desde el lunes
const lunesDe = f => { const d = pd(f); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
const fechaDia = (sm, dia) => { if(!sm.lunes) return ''; const d = pd(sm.lunes); d.setDate(d.getDate() + DOFF[dia]); return iso(d); };
const ordDias = ds => [...ds].map(Number).sort((a, b) => DOFF[a] - DOFF[b]);
const semanasOrd = () => vals(D.semanas).sort((a, b) => (b.anio - a.anio) || (b.lunes || '').localeCompare(a.lunes || ''));
const semActual = () => { const l = semanasOrd(); return l.find(x => !x.lunes || fechaDia(x, ordDias(x.dias).slice(-1)[0]) >= hoy()) || l[0]; };
function editSemana(id){
  const sm = id ? D.semanas[id] : {anio:new Date(Date.now() + 30 * 864e5).getFullYear(), dias:['2', '4', '6', '0'], hora:'19:00', cultos:{}};
  form(id ? 'Editar semana juvenil' : 'Nueva semana juvenil', [
    {k:'lema', label:'Lema general', req:true, ph:'Ej.: «Firmes y adelante»'},
    {k:'cita', label:'Versículo base (opcional)', ph:'Ej.: 1 Timoteo 4:12'},
    {k:'anio', label:'Año', type:'number', half:true},
    {k:'hora', label:'Hora de los cultos', type:'time', half:true},
    {k:'dias', label:'Días que nos tocan', type:'multi', opts:[1, 2, 3, 4, 5, 6, 0].map(i => [String(i), DIA[i]])},
    {k:'notas', label:'Notas', type:'textarea', ph:'Invitados, ofrendas, actividades especiales…'}
  ], {...sm, dias:(sm.dias || []).map(String)}, o => {
    if(!o.dias.length){ toast('Elige al menos un día'); return; }
    const k = id || uid(); D.semanas[k] = {...(D.semanas[k] || {}), ...o, anio:+o.anio || new Date().getFullYear(), cultos:(D.semanas[k] || {}).cultos || {}};
    if(id) sincSemana(k); toast('Semana juvenil guardada'); if(!id) setTimeout(() => go('semana'), 50);
  }, id ? () => { vals(D.eventos).filter(e => e.semana === id).forEach(e => delete D.eventos[e.id]); delete D.semanas[id]; } : null);
}
function editDiaSemana(id, dia){
  const sm = D.semanas[id], c = (sm.cultos || {})[dia] || {};
  form(`Culto del ${DIA[dia]}`, [
    {k:'tema', label:'Tema del día (opcional)', ph:'Subtema dentro del lema'},
    {k:'predica', label:'Predica', type:'list', opts:J().filter(puede).map(j => j.nombre), ph:'Joven o pastor invitado'},
    {k:'hora', label:'Hora', type:'time', def:sm.hora}
  ], c, o => { sm.cultos = sm.cultos || {}; sm.cultos[dia] = o; sincSemana(id); });
}
function sincSemana(id){ // mantiene los cultos de la programación al día con la semana
  const sm = D.semanas[id]; if(!sm) return;
  const evs = vals(D.eventos).filter(e => e.semana === id);
  if(!sm.lunes){ evs.forEach(e => delete D.eventos[e.id]); return; }
  const ds = ordDias(sm.dias), titulo = dia => `Semana Juvenil · ${(sm.cultos?.[dia]?.tema) || DIA[dia][0].toUpperCase() + DIA[dia].slice(1)}`;
  evs.filter(e => !ds.includes(+e.dia)).forEach(e => delete D.eventos[e.id]);
  const falta = ds.filter(d => !evs.some(e => +e.dia === d));
  const R = falta.map(() => ({})); // el orden de culto se llena a mano
  falta.forEach((d, i) => { const pr = rolPredica(R[i]), p = sm.cultos?.[d]?.predica; if(p){ const j = J().find(y => y.nombre.toLowerCase() === p.toLowerCase()); R[i][pr] = j ? j.id : p; } D.eventos[uid()] = {semana:id, dia:d, tipo:'Semana juvenil', lugar:'', roles:R[i]}; });
  vals(D.eventos).filter(e => e.semana === id).forEach(e => { const d = +e.dia, c = sm.cultos?.[d] || {}; Object.assign(D.eventos[e.id], {fecha:fechaDia(sm, d), hora:c.hora || sm.hora || '', titulo:titulo(d), desc:`Lema: ${sm.lema}${sm.cita ? ' (' + sm.cita + ')' : ''}`});
    if(c.predica){ const pr = rolPredica(e.roles), j = J().find(y => y.nombre.toLowerCase() === c.predica.toLowerCase()); D.eventos[e.id].roles = {...(e.roles || {}), [pr]:j ? j.id : c.predica}; } });
}
const semTexto = sm => `*${D.cfg.grupo}*\n🔥 *SEMANA JUVENIL ${sm.anio}*\n📖 Lema: «${sm.lema}»${sm.cita ? '\n' + sm.cita : ''}\n\n${sm.lunes ? '' : '📅 Fecha por definir\n\n'}` + ordDias(sm.dias).map(d => { const c = sm.cultos?.[d] || {}, e = vals(D.eventos).find(x => x.semana === sm.id && +x.dia === d);
  return `• *${DIA[d][0].toUpperCase() + DIA[d].slice(1)}${sm.lunes ? ' ' + pd(fechaDia(sm, d)).getDate() + ' de ' + MES[pd(fechaDia(sm, d)).getMonth()] : ''}*${(c.hora || sm.hora) ? ' — ' + fHora(c.hora || sm.hora) : ''}${c.tema ? '\n   ' + c.tema : ''}${e ? Object.entries(e.roles || {}).filter(([, v]) => rolNames(v)).map(([r, v]) => `\n   ${r}: ${rolNames(v)}`).join('') : c.predica ? '\n   Predica: ' + c.predica : ''}`; }).join('\n\n') + '\n\n¡No faltes! Invita a tus amigos 🙌';
VIEWS.semana = (V, sid) => {
  const sm = sid && D.semanas[sid] ? {id:sid, ...D.semanas[sid]} : semActual();
  if(!sm){ V.innerHTML = `<button class="sm" onclick="go('agenda')">${ic('back')} Programación</button><h1 style="margin-top:12px">Semana juvenil</h1>${empty('star', 'Crea la semana juvenil con su lema general. Puedes dejar la fecha por definir y ponerla cuando la iglesia la confirme.', '<button class="pri" id="ns">Crear semana juvenil</button>')}`; $('#ns').onclick = () => editSemana(); return; }
  const id = sm.id, ds = ordDias(sm.dias), otras = semanasOrd().filter(x => x.id !== id);
  const fin = sm.lunes ? fechaDia(sm, ds[ds.length - 1]) : '', ini = sm.lunes ? fechaDia(sm, ds[0]) : '';
  V.innerHTML = `<button class="sm" onclick="go('agenda')">${ic('back')} Programación</button>
  <div class="card" style="margin-top:12px;background:linear-gradient(135deg,#0284c7,#0ea5e9);color:#fff;border:0">
    <span class="small" style="opacity:.85;letter-spacing:.08em">SEMANA JUVENIL ${sm.anio}</span>
    <h1 style="margin:6px 0;color:#fff">«${esc(sm.lema)}»</h1>${sm.cita ? `<div style="opacity:.9">${esc(sm.cita)}</div>` : ''}
    <div style="margin-top:12px;padding:10px 12px;background:rgba(255,255,255,.15);border-radius:12px">📅 ${sm.lunes ? `Del ${DIA[pd(ini).getDay()]} ${fCorta(ini)} al ${DIA[pd(fin).getDay()]} ${fCorta(fin)} ${pd(fin).getFullYear()}` : '<b>Fecha por definir</b>'}</div></div>
  <div class="row" style="margin-bottom:6px"><button class="pri" id="fd">${ic('cal')} ${sm.lunes ? 'Cambiar fecha' : 'Definir fecha'}</button>${sm.lunes ? '<button id="qf">Quitar fecha</button>' : ''}<button id="es">Editar lema y días</button><button id="ss">${ic('share')} Compartir</button></div>
  ${sm.lunes ? '' : '<p class="small mute">Cuando sepan la fecha, tócala en «Definir fecha»: los cultos se agregan a la programación y a Órdenes de culto, listos para llenar.</p>'}
  <h2>Cultos de la semana</h2>
  <div class="list">${ds.map(d => { const c = sm.cultos?.[d] || {}, e = vals(D.eventos).find(x => x.semana === id && +x.dia === d), f = sm.lunes ? fechaDia(sm, d) : '';
    return `<div class="item" data-dia="${d}" style="align-items:flex-start"><div style="width:52px;text-align:center;flex:none"><b style="font-size:${f ? 20 : 14}px;display:block;line-height:1.1">${f ? pd(f).getDate() : DIA[d].slice(0, 3)}</b><span class="tag">${f ? MES[pd(f).getMonth()].slice(0, 3) : 'por def.'}</span></div><div class="tx"><b>${DIA[d][0].toUpperCase() + DIA[d].slice(1)}${c.tema ? ': ' + esc(c.tema) : ''}</b><span style="display:block">${fHora(c.hora || sm.hora || '') || ''}${c.predica && !e ? ' · Predica: ' + esc(c.predica) : ''}</span>${e ? `<span class="small" style="display:block;margin-top:4px;color:var(--ink);line-height:1.5">${Object.entries(e.roles || {}).filter(([, v]) => rolNames(v)).map(([r, v]) => `<span class="mute">${esc(r)}:</span> ${esc(rolNames(v))}`).join(' · ')}</span>` : ''}</div>${e ? `<button class="sm" data-ev="${e.id}">Orden</button>` : ''}</div>`; }).join('')}</div>
  <p class="small mute">Toca un día para ponerle tema, hora o predicador (por ejemplo, un pastor invitado).${sm.lunes ? ' Con «Orden» llenas el orden de culto.' : ''}</p>
  ${sm.notas ? `<div class="card" style="white-space:pre-wrap">${esc(sm.notas)}</div>` : ''}
  ${otras.length ? `<h2>Otras semanas juveniles</h2><div class="list">${otras.map(x => `<a class="item" href="#semana/${x.id}" style="text-decoration:none">${ic('star')}<div class="tx"><b>${x.anio} · «${esc(x.lema)}»</b><span>${x.lunes ? 'Semana del ' + fCorta(x.lunes) : 'Fecha por definir'}</span></div></a>`).join('')}</div>` : ''}
  <button class="sm" id="nsx" style="margin-top:14px">${ic('plus')} Nueva semana juvenil</button>`;
  $$('[data-dia]', V).forEach(b => b.onclick = () => editDiaSemana(id, +b.dataset.dia));
  $$('[data-ev]', V).forEach(b => b.onclick = e => { e.stopPropagation(); editEvento(b.dataset.ev); });
  $('#es').onclick = () => editSemana(id); $('#nsx').onclick = () => editSemana();
  $('#ss').onclick = () => compartir('Semana juvenil', semTexto(sm));
  const q = $('#qf'); if(q) q.onclick = () => confirmar('¿Quitar la fecha? Los cultos de esta semana se quitarán de la programación (el lema y los temas se conservan).', () => { D.semanas[id].lunes = ''; sincSemana(id); save(); render(); }, 'Quitar fecha');
  $('#fd').onclick = () => form('Fecha de la semana juvenil', [{k:'f', label:'Cualquier día de esa semana', type:'date', req:true, def:sm.lunes ? fechaDia(sm, ds[0]) : ''}], {}, o => {
    D.semanas[id].lunes = lunesDe(o.f); sincSemana(id);
    const ch = ds.map(d => fechaDia(D.semanas[id], d)).filter(f => vals(D.eventos).some(e => e.fecha === f && !e.semana && TIPOS.includes(e.tipo)));
    toast(ch.length ? `Fecha guardada. Ojo: ya había culto el ${ch.map(fCorta).join(', ')}; revisa la programación.` : 'Fecha guardada: los cultos ya están en la programación');
  });
};

/* Aseo de los sábados */
const sabados = (a, b) => { const r = []; const d = pd(a); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7)); for(; iso(d) <= b; d.setDate(d.getDate() + 7)) r.push(iso(d)); return r; };
const aseoJ = () => J().filter(j => j.estado !== 'Inactivo' && j.bautizado !== false && !j.sinAseo); // los simpatizantes no hacen aseo; los bautizados sí, aunque no sean llenos
const aseoNom = a => [...(a.personas || []).map(jn).filter(Boolean), ...String(a.otros || '').split(',').map(x => x.trim()).filter(Boolean)];
const aseoTexto = a => `🧹 *${fFecha(a.fecha)}*${a.hora ? ' · ' + fHora(a.hora) : ''}: ${aseoNom(a).join(', ') || '—'}${a.area ? ' (' + a.area + ')' : ''}`;
function editAseo(id, pre = {}){
  const usadas = new Set(vals(D.aseo).map(a => a.fecha));
  const a = id ? D.aseo[id] : {fecha:sabados(hoy(), '9999-12-31').find(f => !usadas.has(f)) || hoy(), personas:[], ...pre};
  const ops = aseoJ(); (a.personas || []).forEach(k => { if(D.jovenes[k] && !ops.some(j => j.id === k)) ops.push({id:k, ...D.jovenes[k]}); });
  const campos = [
    {k:'fecha', label:'Fecha', type:'date', req:true, half:true},
    {k:'hora', label:'Hora (opcional)', type:'time', half:true},
    {k:'area', label:'Área o tarea (opcional)', ph:'Templo, baños, patio…'},
    {k:'personas', label:ops.length ? `Encargados: toca los nombres (${ops.length} disponibles)` : 'Encargados: no hay jóvenes bautizados para elegir. Escríbelos abajo o marca su condición espiritual en Jóvenes.', type:'multi', opts:ops.map(j => [j.id, j.nombre])},
    {k:'otros', label:'Otros encargados (escribe los nombres, separados por coma)', ph:'Ej.: Hna. Rosa, Pedro'},
    {k:'notas', label:'Indicaciones (opcional)', type:'textarea', ph:'Materiales, llaves, a qué hora llegar…'},
    {k:'hecho', label:'Aseo realizado', type:'bool'}
  ];
  campos.valid = o => o.personas.length || o.otros ? null : 'Toca al menos un nombre o escríbelo en «Otros encargados»';
  form(id ? 'Turno de aseo' : 'Nuevo turno de aseo', campos, a, o => { D.aseo[id || uid()] = {...(D.aseo[id] || {}), ...o}; toast(id ? 'Turno guardado' : 'Turno agregado al cronograma'); }, id ? () => delete D.aseo[id] : null);
}
let verAseoPas = false;
VIEWS.aseo = V => {
  const all = vals(D.aseo).sort((a, b) => a.fecha.localeCompare(b.fecha)), fut = all.filter(a => a.fecha >= hoy()), pas = all.filter(a => a.fecha < hoy()).reverse();
  const cnt = {}; all.filter(a => a.fecha.startsWith(hoy().slice(0, 4))).forEach(a => (a.personas || []).forEach(k => cnt[k] = (cnt[k] || 0) + 1));
  const sinT = aseoJ().filter(j => !cnt[j.id]);
  const fila = a => `<div class="item" data-as="${a.id}" style="align-items:flex-start">${fbox(a.fecha)}<div class="tx"><b>${esc(aseoNom(a).join(', ')) || '—'}</b><span>${DIA[pd(a.fecha).getDay()]}${a.hora ? ' · ' + fHora(a.hora) : ''}${a.area ? ' · ' + esc(a.area) : ''}</span>${a.notas ? `<span style="display:block">${esc(a.notas)}</span>` : ''}</div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><button class="sm pill ${a.hecho ? 'ok' : a.fecha < hoy() ? 'bad' : ''}" data-ah="${a.id}" style="min-height:30px;border:0">${a.hecho ? '✓ Hecho' : a.fecha < hoy() ? 'No marcado' : 'Pendiente'}</button>${a.fecha >= hoy() ? `<div class="row" style="gap:4px">${(a.personas || []).filter(k => D.jovenes[k]?.tel).map(k => `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" title="Recordar a ${esc(jn(k))}" href="${waLink(D.jovenes[k].tel, `¡Hola ${jn(k).split(' ')[0]}! Te recordamos que el ${fFecha(a.fecha)}${a.hora ? ' a las ' + fHora(a.hora) : ''} te toca el *aseo*${a.area ? ' (' + a.area + ')' : ''}. ¡Dios te bendiga! 🙏`)}">${ic('wa')}</a>`).join('')}</div>` : ''}</div></div>`;
  V.innerHTML = phd('Cronograma de aseo', 'Asigna a mano quién hace el aseo en cada fecha y compártelo con el grupo.', `<button class="pri" id="na">${ic('plus')} Nuevo turno</button>${fut.length ? `<button id="sha">${ic('share')} Compartir</button><button id="pra">${ic('print')} Imprimir</button><button onclick="calendarioTodo(['as'])">${ic('bell')} Al calendario</button>` : ''}`)
  + kpis([[fut.length, 'próximos turnos'], [pas.filter(a => !a.hecho).length, 'sin marcar como hechos', pas.some(a => !a.hecho) ? 'warn' : ''], [aseoJ().length, 'pueden hacer aseo'], [sinT.length, 'sin turno este año']])
  + segTabs(hA.t, [['prox', 'Próximos', fut.length], ['hist', 'Historial', pas.length]])
  + (hA.t === 'hist' ? (() => { const {ys, l} = histFiltro(pas, hA, a => aseoNom(a).join(' ') + ' ' + (a.area || '')); return pas.length ? histBar(hA, ys, 'Buscar por joven o área') + `<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="small mute">${l.length} turnos en ${hA.y} · ${l.filter(a => a.hecho).length} hechos</span><button class="sm" id="pah">${ic('print')} Imprimir historial</button></div>` + (l.length ? grupoMes(l).map(([m, g]) => `<h2>${mesTit(m)}</h2><div class="list">${g.map(fila).join('')}</div>`).join('') : '<p class="mute" style="text-align:center">Nada con esa búsqueda.</p>') : empty('broom', 'Aún no hay turnos pasados en el historial.', ''); })() : '')
  + (hA.t !== 'hist' && J().some(sinCond) ? `<div class="card small" style="border-color:var(--warn);background:var(--warnb)">${J().filter(sinCond).length} jóvenes no tienen registrada su condición espiritual; mientras tanto aparecen para elegir. <button class="sm pri" onclick="condMasiva()" style="margin-top:6px">Marcar condición espiritual</button></div>` : '')
  + (hA.t === 'hist' ? '' : fut.length ? grupoMes(fut).map(([m, l]) => `<h2>${mesTit(m)}</h2><div class="list">${l.map(fila).join('')}</div>`).join('') : empty('broom', 'No hay turnos de aseo próximos. Agrega cada fecha y elige a los encargados.', '<button class="pri" id="na2">Agregar turno</button>'))
  + (hA.t !== 'hist' && sinT.length && aseoJ().length ? `<div class="card small"><b>Aún no han tenido turno este año (${sinT.length}):</b> ${sinT.map(j => esc(j.nombre)).join(', ')}</div>` : '')
  + (hA.t === 'hist' ? '' : `<p class="small mute nota">Hacen aseo los bautizados (llenos o no del Espíritu Santo); los simpatizantes no. Para sacar a alguien, marca «No incluir en el aseo» en su ficha.</p>`);
  fab(() => editAseo()); $('#na').onclick = () => editAseo(); const n2 = $('#na2'); if(n2) n2.onclick = () => editAseo();
  $$('[data-as]', V).forEach(b => b.onclick = () => editAseo(b.dataset.as));
  $$('[data-ah]', V).forEach(b => b.onclick = e => { e.stopPropagation(); const a = D.aseo[b.dataset.ah]; a.hecho = !a.hecho; save(); render(); });
  bindHist(V, hA, () => VIEWS.aseo(V));
  const ph = $('#pah'); if(ph) ph.onclick = () => { const {l} = histFiltro(pas, hA, a => aseoNom(a).join(' ') + ' ' + (a.area || '')); imprimirTabla('Historial de aseo ' + hA.y, ['Fecha', 'Encargados', 'Área', 'Realizado'], l.slice().reverse().map(a => [fFecha(a.fecha), aseoNom(a).join(', '), a.area || '', a.hecho ? 'Sí' : 'No'])); };
  const sh = $('#sha'); if(sh) sh.onclick = () => compartir('Cronograma de aseo', `*${D.cfg.grupo}* — Cronograma de aseo\n\n${fut.map(aseoTexto).join('\n')}\n\nSi no puedes en tu fecha, cambia con otro joven y avisa a la directiva. ¡Gracias por servir! 🙌`);
  const pa = $('#pra'); if(pa) pa.onclick = () => imprimirTabla('Cronograma de aseo', ['Fecha', 'Encargados', 'Área', 'Indicaciones'], fut.map(a => [fFecha(a.fecha) + (a.hora ? ' ' + fHora(a.hora) : ''), aseoNom(a).join(', '), a.area || '', a.notas || '']));
};

/* Registro de servicio: quién ha servido y en qué */
function servicios(){ // [{fecha, rol, quien, ev}]
  const r = [];
  vals(D.eventos).forEach(e => Object.entries(e.roles || {}).forEach(([rol, x]) => (Array.isArray(x) ? x : [x]).filter(Boolean).forEach(q => r.push({fecha:e.fecha, rol, quien:q, ev:e.id, titulo:e.titulo}))));
  vals(D.aseo).forEach(a => (a.personas || []).forEach(q => r.push({fecha:a.fecha, rol:'Aseo', quien:q, aseo:a.id})));
  return r.sort((a, b) => b.fecha.localeCompare(a.fecha));
}
let perServ = 'anio';
VIEWS.servicio = V => {
  const t = new Date(), desde = perServ === 'anio' ? t.getFullYear() + '-01-01' : perServ === '3m' ? iso(new Date(t.getFullYear(), t.getMonth() - 3, t.getDate())) : '0000';
  const all = servicios(), hechos = all.filter(x => x.fecha <= hoy() && x.fecha >= desde), prox = all.filter(x => x.fecha > hoy()).reverse();
  const roles = [...new Set([...D.cfg.roles, ...hechos.map(x => x.rol)])].filter(r => hechos.some(x => x.rol === r));
  const filas = J().filter(j => j.estado !== 'Inactivo').map(j => { const m = hechos.filter(x => x.quien === j.id); const c = {}; m.forEach(x => c[x.rol] = (c[x.rol] || 0) + 1); return {j, n:m.length, c, ult:m[0]?.fecha, prox:prox.find(x => x.quien === j.id)}; }).sort((a, b) => a.n - b.n || (a.ult || '').localeCompare(b.ult || ''));
  const inv = hechos.filter(x => !D.jovenes[x.quien]);
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button>
  <h1 style="margin-top:12px">Registro de servicio</h1>
  <p class="mute" style="margin-top:-6px">Quién ha servido, en qué y cuándo (según los órdenes de culto y el cronograma de aseo). Arriba, quien menos ha servido.</p>
  <div class="tabs">${[['anio', 'Este año'], ['3m', 'Últimos 3 meses'], ['todo', 'Todo']].map(([k, l]) => `<button class="${perServ === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
  <div class="grid g4" style="margin-bottom:12px"><div class="stat"><b>${hechos.filter(x => D.jovenes[x.quien]).length}</b><span>servicios de jóvenes</span></div><div class="stat"><b>${filas.filter(f => f.n).length}</b><span>jóvenes han servido</span></div><div class="stat"><b>${filas.filter(f => !f.n).length}</b><span>aún no han servido</span></div><div class="stat"><b>${new Set(inv.map(x => x.quien)).size}</b><span>pastores / invitados</span></div></div>
  ${filas.length ? `<div class="list">${filas.map(f => `<div class="item" onclick="go('joven/${f.j.id}')" style="align-items:flex-start">${av(f.j.nombre)}<div class="tx"><b>${esc(f.j.nombre)} <span class="mute" style="font-weight:500">· ${f.n} ${f.n === 1 ? 'vez' : 'veces'}</span></b><span>${f.n ? `Última vez: ${fCorta(f.ult)}` : '<span style="color:var(--warn)">No ha servido en este período</span>'}${f.prox ? ` · Próximo: ${esc(f.prox.rol)} el ${fCorta(f.prox.fecha)}` : ''}</span>${f.n ? `<span style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px">${Object.entries(f.c).map(([r, n]) => `<span class="pill">${esc(r)} ${n}</span>`).join('')}</span>` : ''}</div></div>`).join('')}</div>` : empty('users', 'Registra jóvenes y llena los órdenes de culto para ver aquí quién va sirviendo.', '')}
  ${roles.length ? `<h2>Por turno</h2><div class="card small">${roles.map(r => { const m = hechos.filter(x => x.rol === r); const c = {}; m.forEach(x => c[x.quien] = (c[x.quien] || 0) + 1); return `<p style="margin:0 0 8px"><b>${esc(r)}</b> (${m.length}): ${Object.entries(c).sort((a, b) => b[1] - a[1]).map(([q, n]) => `${esc(rolNames(q))}${n > 1 ? ' ×' + n : ''}`).join(', ')}</p>`; }).join('')}</div>` : ''}
  ${inv.length ? `<h2>Pastores e invitados</h2><div class="list">${inv.map(x => `<div class="item" onclick="go('evento/${x.ev}')"><div class="tx"><b>${esc(x.quien)}</b><span>${fFecha(x.fecha)} · ${esc(x.rol)} · ${esc(x.titulo || '')}</span></div></div>`).join('')}</div>` : ''}
  ${hechos.length ? `<h2>Bitácora</h2><div class="list">${hechos.slice(0, 60).map(x => `<div class="item" ${x.ev ? `onclick="go('evento/${x.ev}')"` : ''}><div style="width:44px;text-align:center;flex:none"><b style="font-size:18px;display:block;line-height:1">${pd(x.fecha).getDate()}</b><span class="tag">${MES[pd(x.fecha).getMonth()].slice(0,3)}</span></div><div class="tx"><b>${esc(rolNames(x.quien))}</b><span>${esc(x.rol)}${x.titulo ? ' · ' + esc(x.titulo) : ''}</span></div></div>`).join('')}</div>` : ''}
  <div class="row" style="margin-top:14px"><button id="shs">${ic('share')} Compartir resumen</button></div>`;
  $$('[data-p]', V).forEach(b => b.onclick = () => { perServ = b.dataset.p; VIEWS.servicio(V); });
  $('#shs').onclick = () => compartir('Registro de servicio', `*${D.cfg.grupo}* — Registro de servicio (${perServ === 'anio' ? 'año ' + t.getFullYear() : perServ === '3m' ? 'últimos 3 meses' : 'todo'})\n\n` + filas.slice().reverse().map(f => `• ${f.j.nombre}: ${f.n ? Object.entries(f.c).map(([r, n]) => `${r} ${n}`).join(', ') : 'aún no ha servido'}`).join('\n'));
};

/* Cumpleaños */
const icsEsc = x => String(x).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
async function descargar(name, blob, titulo){
  if(ART){ try{ const dl = await window.claude.use('downloads'); if(dl){ await dl.save({filename:name, data:blob}); return true; } }catch(e){ if(e && e.code === 'declined') return false; } toast('Aquí no se pudo descargar el archivo.'); return false; }
  const file = new File([blob], name, {type:blob.type});
  if(navigator.canShare && navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file], title:titulo || name}); return true; }catch(e){ if(e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return true;
}
function cumplesICS(){
  const js = J().filter(j => j.nac && j.estado !== 'Inactivo'), st = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Administración juvenil//Cumpleaños//ES','CALSCALE:GREGORIAN','X-WR-CALNAME:Cumpleaños ' + icsEsc(D.cfg.grupo)];
  js.forEach(j => { const d = j.nac.replace(/-/g, '');
    L.push('BEGIN:VEVENT', 'UID:cumple-' + j.id + '@ministerio-ad', 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + d, 'RRULE:FREQ=YEARLY', 'SUMMARY:' + icsEsc('🎂 Cumpleaños de ' + j.nombre),
      'DESCRIPTION:' + icsEsc(`Felicita a ${j.nombre}${j.tel ? ' (' + j.tel + ')' : ''} de parte de ${D.cfg.grupo}.`), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15H', 'DESCRIPTION:' + icsEsc('Mañana cumple años ' + j.nombre), 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT8H', 'DESCRIPTION:' + icsEsc('Hoy cumple años ' + j.nombre), 'END:VALARM', 'END:VEVENT'); });
  L.push('END:VCALENDAR'); return {n:js.length, txt:L.join('\r\n')};
}
const felicitar = j => `¡Feliz cumpleaños, ${j.nombre.split(' ')[0]}! 🎉 Que el Señor te bendiga grandemente en este nuevo año de vida. Con cariño, ${D.cfg.grupo}.`;
function avisoCumples(){ // recordatorio al abrir la app (una vez al día)
  if(LS.get('dj.cuav') === hoy()) return; const h = cumples(0, 1); if(!h.length) return; LS.set('dj.cuav', hoy());
  const t = h.map(j => `${j.nombre}${j.en === 0 ? ' (¡hoy!)' : ' (mañana)'}`).join(', ');
  toast('🎂 Cumpleaños: ' + t);
  try{ if(!ART && 'Notification' in window && Notification.permission === 'granted'){ const n = () => new Notification('🎂 Cumpleaños', {body:t, icon:'icon-192.png', tag:'cumple-' + hoy()}); navigator.serviceWorker?.ready ? navigator.serviceWorker.ready.then(r => r.showNotification('🎂 Cumpleaños', {body:t, icon:'icon-192.png', tag:'cumple-' + hoy()})).catch(n) : n(); } }catch(e){}
}
VIEWS.cumples = V => {
  const js = J().filter(j => j.estado !== 'Inactivo'), con = cumples(0, 366).filter(j => j.estado !== 'Inactivo').sort((a, b) => a.en - b.en), sin = js.filter(j => !j.nac);
  const m0 = new Date().getMonth(), porMes = MES.map((_, i) => con.filter(j => pd(j.nac).getMonth() === i).sort((a, b) => pd(a.nac).getDate() - pd(b.nac).getDate()));
  const fila = j => `<div class="item" onclick="go('joven/${j.id}')">${av(j.nombre)}<div class="tx"><b>${esc(j.nombre)}</b><span>${pd(j.nac).getDate()} de ${MES[pd(j.nac).getMonth()]}${j.nac.startsWith('1900') ? '' : ' · cumple ' + j.cumple}${j.en === 0 ? ' · <b style="display:inline;color:var(--pri)">¡HOY!</b>' : j.en === 1 ? ' · mañana' : j.en <= 30 ? ` · en ${j.en} días` : ''}</span></div>${j.tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(j.tel, felicitar(j))}" title="Felicitar por WhatsApp">${ic('wa')}</a>` : ''}</div>`;
  const pr = con.filter(j => j.en <= 30), perm = !ART && 'Notification' in window ? Notification.permission : 'na';
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button>
  <h1 style="margin-top:12px">Cumpleaños</h1>
  <div class="card" style="background:linear-gradient(135deg,var(--soft),var(--card))"><div class="row">${ic('bell')}<div style="flex:1;min-width:190px"><b>Recordatorios</b><div class="small mute">Agrega todos los cumpleaños al calendario de tu celular: te avisará el día anterior y el mismo día, cada año. La app también te avisa al abrirla.</div></div></div>
    <div class="row" style="margin-top:10px"><button class="pri" onclick="fechasMasiva(false)">${ic('cake')} Ingresar cumpleaños y edades</button><button id="ics">${ic('cal')} Agregar al calendario</button>${perm === 'default' ? `<button id="ntf">${ic('bell')} Activar avisos</button>` : ''}<button id="shm">${ic('share')} Cumpleañeros del mes</button></div></div>
  <h2>Próximos 30 días</h2>
  ${pr.length ? `<div class="list">${pr.map(fila).join('')}</div>` : '<div class="card mute small">Nadie cumple años en los próximos 30 días.</div>'}
  ${MES.map((_, k) => (m0 + k) % 12).filter(i => porMes[i].length).map(i => `<h2>${capM(i)} <span class="mute" style="font-weight:500">(${porMes[i].length})</span></h2><div class="list">${porMes[i].map(fila).join('')}</div>`).join('')}
  ${sin.length ? `<div class="card small" style="margin-top:14px"><button class="sm pri" onclick="fechasMasiva(true)" style="margin-bottom:6px">Completar los que faltan</button><br>Falta la fecha de nacimiento de ${sin.length}: ${sin.map(j => `<a href="#joven/${j.id}">${esc(j.nombre)}</a>`).join(', ')}.</div>` : ''}`;
  $('#ics').onclick = () => calendarioTodo(['cu']); const ics0 = async () => { const c = cumplesICS(); if(!c.n){ toast('Nadie tiene fecha de nacimiento registrada'); return; } if(await descargar('cumpleanos-ministerio-ad.ics', new Blob([c.txt], {type:'text/calendar'}), 'Cumpleaños')) toast(`${c.n} cumpleaños listos: abre el archivo para agregarlos al calendario`); };
  const nt = $('#ntf'); if(nt) nt.onclick = async () => { try{ const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Avisos activados' : 'No se activaron los avisos'); }catch(e){} render(); };
  $('#shm').onclick = () => compartir('Cumpleañeros', `*${D.cfg.grupo}*\n🎂 Cumpleañeros de ${MES[m0]}\n\n${porMes[m0].length ? porMes[m0].map(j => `• ${pd(j.nac).getDate()} — ${j.nombre}`).join('\n') : 'Este mes no hay cumpleañeros.'}\n\n¡Felicidades! Dios les bendiga 🙌`);
};

/* Visitas: cronograma (programadas) e historial */
const VTIPOS = ['Visita en casa','Joven nuevo','Simpatizante','Llamada','Hospital','Otro'];
let fV = {q:'', f:'Todas', t:'cron'};
const visProg = () => vals(D.visitas).filter(v => v.estado !== 'Hecho').sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
function editVisita(id, pre = {}){
  const v = id ? D.visitas[id] : {tipo:'Visita en casa', fecha:hoy(), estado:'Pendiente', ...pre};
  const nombres = J().map(j => j.nombre), dir = [...new Set(Object.values(D.directiva))].filter(k => D.jovenes[k]).map(jn);
  form(id ? 'Editar visita' : 'Programar visita', [
    {k:'nombre', label:'Persona a visitar', type:'list', opts:nombres, req:true, ph:'Escribe o elige del directorio'},
    {k:'tipo', label:'Tipo', type:'select', opts:[...new Set([v.tipo, ...VTIPOS])].filter(Boolean), half:true},
    {k:'estado', label:'Estado', type:'select', opts:[['Pendiente', 'Programada'], ['Hecho', 'Realizada']], half:true},
    {k:'fecha', label:'Fecha', type:'date', req:true, half:true},
    {k:'hora', label:'Hora', type:'time', half:true},
    {k:'dir', label:'Dirección o lugar', ph:'Si la ficha tiene dirección, se toma de ahí'},
    {k:'encargado', label:'Quiénes van', type:'list', opts:[...new Set([...dir, ...nombres])], ph:'Ej.: Luis y María'},
    {k:'notas', label:'Notas', type:'textarea', ph:'Motivo, cómo está, peticiones de oración, próximos pasos…'}
  ], v, o => {
    const j = J().find(x => x.nombre.toLowerCase() === o.nombre.trim().toLowerCase());
    if(!o.dir && j && j.dir) o.dir = j.dir;
    const k = id || uid(); D.visitas[k] = {...(D.visitas[k] || {}), ...o, nombre:o.nombre.trim(), jovenId:j ? j.id : ''};
    toast(o.estado === 'Hecho' ? 'Visita registrada' : 'Visita programada');
  }, id ? () => delete D.visitas[id] : null);
}
const visitaItem = v => { const tel = v.jovenId && D.jovenes[v.jovenId]?.tel, atr = v.estado !== 'Hecho' && v.fecha < hoy();
  return `<div class="item" data-vi="${v.id}" style="align-items:flex-start">${fbox(v.fecha)}<div class="tx"><b>${esc(v.nombre)}</b><span>${[DIA[pd(v.fecha).getDay()] + (v.fecha.slice(0, 4) !== hoy().slice(0, 4) ? ' ' + v.fecha.slice(0, 4) : '') + (v.hora ? ' · ' + fHora(v.hora) : ''), esc(v.tipo || ''), v.encargado ? 'Van: ' + esc(v.encargado) : ''].filter(Boolean).join(' · ')}</span>${v.dir ? `<span style="display:block">${esc(v.dir)}</span>` : ''}${v.notas ? `<span style="display:block;color:var(--ink);margin-top:2px">${esc(v.notas.length > 140 ? v.notas.slice(0, 140) + '…' : v.notas)}</span>` : ''}</div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><button class="sm pill ${v.estado === 'Hecho' ? 'ok' : atr ? 'bad' : 'warn'}" data-ve="${v.id}" style="min-height:30px;border:0" title="${v.estado === 'Hecho' ? 'Marcar como programada' : 'Marcar como realizada'}">${v.estado === 'Hecho' ? '✓ Realizada' : atr ? 'Atrasada' : 'Programada'}</button>${tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(tel)}" aria-label="WhatsApp">${ic('wa')}</a>` : ''}</div></div>`; };
function bindVisitas(V){
  $$('[data-vi]', V).forEach(b => b.onclick = () => editVisita(b.dataset.vi));
  $$('[data-ve]', V).forEach(b => b.onclick = e => { e.stopPropagation(); const v = D.visitas[b.dataset.ve]; v.estado = v.estado === 'Hecho' ? 'Pendiente' : 'Hecho'; save(); toast(v.estado === 'Hecho' ? 'Visita realizada' : 'Visita programada de nuevo'); render(); });
}
const visTexto = l => `*${D.cfg.grupo}* — Cronograma de visitas\n\n` + l.map(v => `📅 *${fFecha(v.fecha)}*${v.hora ? ' · ' + fHora(v.hora) : ''}\n🏠 Visitar a: ${v.nombre}${v.dir ? ' (' + v.dir + ')' : ''}${v.encargado ? '\n👥 Van: ' + v.encargado : ''}`).join('\n\n') + '\n\nOremos por cada visita. ¡Dios les bendiga! 🙏';
VIEWS.visitas = V => {
  const vs = vals(D.visitas), prog = visProg(), hech = vs.filter(v => v.estado === 'Hecho').sort((a, b) => b.fecha.localeCompare(a.fecha));
  const en7 = iso(new Date(Date.now() + 7 * 864e5)), hace30 = iso(new Date(Date.now() - 30 * 864e5));
  const atr = prog.filter(v => v.fecha < hoy()), sem = prog.filter(v => v.fecha >= hoy() && v.fecha <= en7), luego = prog.filter(v => v.fecha > en7);
  const tiene = j => vs.some(v => v.jovenId === j.id && (v.estado !== 'Hecho' || v.fecha >= hace30));
  const sinVisita = J().filter(j => j.estado === 'Nuevo' && !vs.some(v => v.jovenId === j.id));
  const ries = enRiesgo().filter(j => !tiene(j) && !sinVisita.includes(j));
  const simp = J().filter(j => esSimp(j) && j.estado !== 'Inactivo' && !tiene(j) && !sinVisita.includes(j) && !ries.includes(j));
  const nSug = sinVisita.length + ries.length + simp.length;
  const chips = (t, d, l, tipo) => l.length ? `<div class="card"><b>${t} (${l.length})</b><p class="small mute" style="margin:2px 0 10px">${d}</p><div class="row">${l.map(j => `<button class="sm" data-nv="${j.id}" data-t="${tipo}">${av(j.nombre, 26)} ${esc(j.nombre)}</button>`).join('')}</div></div>` : '';
  let body = '';
  if(fV.t === 'cron') body = prog.length ? [['Atrasadas', atr], ['Próximos 7 días', sem], ['Más adelante', luego]].filter(([, l]) => l.length).map(([t, l]) => `<h2>${t} <span class="mute" style="font-weight:500">(${l.length})</span></h2><div class="list">${l.map(visitaItem).join('')}</div>`).join('')
    : empty('door', 'No hay visitas programadas. Programa a quién van a visitar, la fecha y quiénes irán.', '<button class="pri" id="nv1">Programar visita</button>');
  else if(fV.t === 'sug') body = nSug ? chips('Jóvenes nuevos sin visitar', 'Toca un nombre para programar su visita.', sinVisita, 'Joven nuevo') + chips(`Faltaron a ${D.cfg.faltas} reuniones o más`, 'No tienen visita programada ni reciente.', ries, 'Visita en casa') + chips('Simpatizantes sin visita en 30 días', 'Dales seguimiento hasta el bautismo.', simp, 'Simpatizante') : empty('door', 'Por ahora nadie necesita visita: todos tienen una programada o reciente.', '');
  else { const ys = anios(hech); if(!fV.y || !ys.includes(fV.y)) fV.y = ys[0] || ''; const q = normN(fV.q), l = hech.filter(v => v.fecha.startsWith(fV.y) && (fV.f === 'Todas' || v.tipo === fV.f) && (!q || normN(`${v.nombre} ${v.encargado || ''} ${v.notas || ''}`).includes(q)));
    body = !hech.length ? empty('door', 'Aún no hay visitas realizadas. Cuando hagan una, márcala como realizada y quedará aquí.', '') : `<div class="row" style="flex-wrap:nowrap;margin-bottom:10px"><select id="vy" style="width:auto;flex:none">${ys.map(y => `<option ${y === fV.y ? 'selected' : ''}>${y}</option>`).join('')}</select><input id="vq" type="search" placeholder="Buscar por persona, quién fue o notas" value="${esc(fV.q)}" style="flex:1"></div><div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="small mute">${l.length} visitas en ${fV.y}</span><button class="sm" id="pvh">${ic('print')} Imprimir historial</button></div><div class="tabs">${['Todas', ...VTIPOS].map(t => `<button class="${fV.f === t ? 'on' : ''}" data-f="${t}">${t}</button>`).join('')}</div>` + (l.length ? `<div class="list">${l.map(visitaItem).join('')}</div>` : '<p class="mute" style="text-align:center">No hay visitas realizadas con ese filtro.</p>'); }
  V.innerHTML = phd('Visitas', 'Cronograma de a quién se visita, cuándo y quiénes van. Al terminar, márcala como realizada.', `<button class="pri" id="nv">${ic('plus')} Programar visita</button>${prog.length ? `<button id="shv">${ic('share')} Compartir</button><button id="prv">${ic('print')} Imprimir</button><button onclick="calendarioTodo(['vi'])">${ic('bell')} Al calendario</button>` : ''}`)
  + kpis([[prog.length, 'programadas'], [atr.length, 'atrasadas', atr.length ? 'bad' : ''], [hech.filter(v => v.fecha.slice(0, 7) === hoy().slice(0, 7)).length, 'realizadas este mes'], [nSug, 'por visitar', nSug ? 'warn' : '']])
  + `<div class="seg">${[['cron', 'Cronograma', prog.length], ['sug', 'Por visitar', nSug], ['hist', 'Historial', hech.length]].map(([k, t, n]) => `<button class="${fV.t === k ? 'on' : ''}" data-vt="${k}">${t} <span>${n}</span></button>`).join('')}</div>` + body;
  fab(() => editVisita()); $('#nv').onclick = () => editVisita(); const n1 = $('#nv1'); if(n1) n1.onclick = () => editVisita();
  $$('[data-vt]', V).forEach(b => b.onclick = () => { fV.t = b.dataset.vt; VIEWS.visitas(V); });
  const vq = $('#vq'); if(vq) vq.oninput = e => { fV.q = e.target.value; const p = e.target.selectionStart; VIEWS.visitas(V); const i = $('#vq'); i.focus(); i.setSelectionRange(p, p); };
  $$('[data-f]', V).forEach(b => b.onclick = () => { fV.f = b.dataset.f; VIEWS.visitas(V); });
  const vy = $('#vy'); if(vy) vy.onchange = () => { fV.y = vy.value; VIEWS.visitas(V); };
  const pvh = $('#pvh'); if(pvh) pvh.onclick = () => imprimirTabla('Historial de visitas ' + fV.y, ['Fecha', 'Persona', 'Tipo', 'Quiénes fueron', 'Notas'], hech.filter(v => v.fecha.startsWith(fV.y)).reverse().map(v => [fFecha(v.fecha), v.nombre, v.tipo || '', v.encargado || '', v.notas || '']));
  $$('[data-nv]', V).forEach(b => b.onclick = () => editVisita(null, {nombre:jn(b.dataset.nv), tipo:b.dataset.t, dir:D.jovenes[b.dataset.nv]?.dir || '', fecha:sabados(hoy(), '9999-12-31')[0]}));
  const sh = $('#shv'); if(sh) sh.onclick = () => compartir('Cronograma de visitas', visTexto(prog.filter(v => v.fecha >= hoy())));
  const pr = $('#prv'); if(pr) pr.onclick = () => imprimirTabla('Cronograma de visitas', ['Fecha', 'Hora', 'Persona', 'Dirección', 'Quiénes van', 'Tipo'], prog.map(v => [fFecha(v.fecha), v.hora ? fHora(v.hora) : '', v.nombre, v.dir || '', v.encargado || '', v.tipo || '']));
  bindVisitas(V);
};

/* Simpatizantes: seguimiento hasta el bautismo */
const SPASOS = ['Primer contacto','Visitado','Estudios bíblicos','Preparándose para el bautismo','Listo para bautizarse'];
let fS = {p:'', q:''};
const pctAsis = j => { const rs = reunionesOrd().filter(r => !j.alta || r.fecha >= j.alta); return rs.length ? Math.round(rs.filter(r => (r.presentes || []).includes(j.id)).length / rs.length * 100) : null; };
const ultVisita = j => vals(D.visitas).filter(v => v.jovenId === j.id && v.estado === 'Hecho').sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
VIEWS.simpatizantes = V => {
  const all = J().filter(esSimp), act = all.filter(j => j.estado !== 'Inactivo'), hace30 = iso(new Date(Date.now() - 30 * 864e5));
  const prox = j => visProg().find(v => v.jovenId === j.id);
  const sinV = act.filter(j => { const u = ultVisita(j); return (!u || u.fecha < hace30) && !prox(j); });
  const q = normN(fS.q), l = all.filter(j => (!fS.p || (fS.p === '-' ? !j.pasoS : j.pasoS === fS.p)) && (!q || normN(j.nombre + ' ' + (j.invito || '') + ' ' + (j.tel || '')).includes(q)));
  const fila = j => { const u = ultVisita(j), p = prox(j), pa = pctAsis(j);
    return `<div class="item" onclick="go('joven/${j.id}')" style="align-items:flex-start">${av(j.nombre)}<div class="tx"><b>${esc(j.nombre)}</b><span>${[j.pasoS ? `<b style="display:inline;color:var(--pri2);font-weight:600">${esc(j.pasoS)}</b>` : 'Sin seguimiento', j.espiritu ? 'Lleno del E. S.' : '', j.invito ? 'Invitado por ' + esc(j.invito) : '', pa != null ? `Asistencia ${pa}%` : ''].filter(Boolean).join(' · ')}</span><span style="display:block">${p ? `Visita programada: ${fCorta(p.fecha)}` : u ? `Última visita: ${fCorta(u.fecha)}` : '<span style="color:var(--warn)">Sin visitas</span>'}</span></div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">${estPill(j.estado)}<div class="row" style="gap:4px"><button class="btn sm" data-sv="${j.id}" title="Programar visita">${ic('door')}</button>${j.tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(j.tel)}" aria-label="WhatsApp">${ic('wa')}</a>` : ''}</div></div></div>`; };
  V.innerHTML = phd('Simpatizantes', 'Personas que asisten y aún no se han bautizado. Dales seguimiento hasta el bautismo.', `<button class="pri" id="ns">${ic('plus')} Nuevo simpatizante</button>${all.length ? `<button id="shs">${ic('share')} Compartir</button><button id="prs">${ic('print')} Imprimir</button>` : ''}`)
  + kpis([[act.length, 'simpatizantes activos'], [act.filter(j => j.espiritu).length, 'llenos del E. S.'], [sinV.length, 'sin visita en 30 días', sinV.length ? 'warn' : ''], [act.filter(j => /bautiz/i.test(j.pasoS || '')).length, 'rumbo al bautismo', 'ok']])
  + `<div class="tabs"><button class="${!fS.p ? 'on' : ''}" data-p="">Todos <span class="mute">${all.length}</span></button>${SPASOS.map(p => `<button class="${fS.p === p ? 'on' : ''}" data-p="${p}">${p} <span class="mute">${all.filter(j => j.pasoS === p).length}</span></button>`).join('')}<button class="${fS.p === '-' ? 'on' : ''}" data-p="-">Sin seguimiento <span class="mute">${all.filter(j => !j.pasoS).length}</span></button></div>
  <input class="search" id="sq" type="search" placeholder="Buscar por nombre, teléfono o quién lo invitó" value="${esc(fS.q)}">
  <div id="sl">${l.length ? `<div class="list">${l.map(fila).join('')}</div>` : empty('heart', all.length ? 'Nadie coincide con el filtro.' : 'Aún no hay simpatizantes. Agrega a quienes asisten y no se han bautizado para darles seguimiento.', all.length ? '' : '<button class="pri" id="ns2">Agregar simpatizante</button>')}</div>
  <p class="small mute nota">Cuando alguien se bautice, edita su ficha y cambia la condición espiritual: pasará a la lista de jóvenes bautizados. Los simpatizantes no sirven en el culto ni hacen aseo.</p>`;
  const nuevo = () => editJoven(null, {simp:true}); fab(nuevo); $('#ns').onclick = nuevo; const n2 = $('#ns2'); if(n2) n2.onclick = nuevo;
  $$('[data-p]', V).forEach(b => b.onclick = () => { fS.p = b.dataset.p; VIEWS.simpatizantes(V); });
  $('#sq').oninput = e => { fS.q = e.target.value; const p = e.target.selectionStart; VIEWS.simpatizantes(V); const i = $('#sq'); i.focus(); i.setSelectionRange(p, p); };
  $$('[data-sv]', V).forEach(b => b.onclick = e => { e.stopPropagation(); const j = D.jovenes[b.dataset.sv]; editVisita(null, {nombre:j.nombre, tipo:'Simpatizante', dir:j.dir || ''}); });
  const sh = $('#shs'); if(sh) sh.onclick = () => compartir('Simpatizantes', `*${D.cfg.grupo}* — Simpatizantes (${act.length})\n\n` + act.map(j => `• ${j.nombre}${j.pasoS ? ' — ' + j.pasoS : ''}`).join('\n') + '\n\nOremos por cada uno 🙏');
  const pr = $('#prs'); if(pr) pr.onclick = () => imprimirTabla('Simpatizantes', ['Nombre', 'Celular', 'Seguimiento', 'Invitado por', 'Asistencia', 'Última visita', 'Estado'], all.map(j => [j.nombre, j.tel || '', j.pasoS || '', j.invito || '', pctAsis(j) != null ? pctAsis(j) + '%' : '', ultVisita(j) ? fCorta(ultVisita(j).fecha) : '', j.estado || '']));
};

/* Buzón de la directiva: sugerencias y novedades de cada integrante */
const STIPOS = ['Sugerencia','Novedad','Propuesta de actividad','Petición de oración'];
const SEST = ['Nueva','En revisión','Aprobada','Realizada','Descartada'];
const sEstCls = e => ({Aprobada:'ok', Realizada:'ok', Descartada:'bad', 'En revisión':'warn'})[e] || '';
let fB = 'abiertas';
function editSug(id){
  const x = id ? D.sugerencias[id] : {tipo:'Sugerencia'};
  form(id ? 'Editar' : 'Nueva sugerencia o novedad', [
    {k:'tipo', label:'Tipo', type:'select', opts:STIPOS},
    {k:'titulo', label:'Asunto', req:true, ph:'Ej.: Hacer un paseo en enero'},
    {k:'texto', label:'Detalle', type:'textarea', ph:'Cuéntale a la directiva tu idea o lo que pasó…'}
  ], x, o => { if(id) Object.assign(D.sugerencias[id], o); else { D.sugerencias[uid()] = {...o, estado:'Nueva', autor:yoNombre() || 'Alguien', cargo:miCargo(), t:new Date().toISOString(), coms:[]}; toast('Enviado a la directiva'); if(route().r !== 'buzon') setTimeout(() => go('buzon'), 50); } }, id ? () => delete D.sugerencias[id] : null);
}
const sugItem = x => `<div class="item" data-sg="${x.id}" style="align-items:flex-start">${av(x.autor || '?', 36)}<div class="tx"><b>${esc(x.titulo || '')}</b><span>${esc(x.tipo || '')} · ${esc(quienTxt(x.autor, x.cargo))} · ${fCorta((x.t || '').slice(0, 10))}${(x.coms || []).length ? ` · ${x.coms.length} ${x.coms.length === 1 ? 'comentario' : 'comentarios'}` : ''}</span>${x.texto ? `<span style="display:block;color:var(--ink);margin-top:2px">${esc(x.texto.length > 120 ? x.texto.slice(0, 120) + '…' : x.texto)}</span>` : ''}</div><span class="pill ${sEstCls(x.estado)}">${esc(x.estado || 'Nueva')}</span></div>`;
function bindSug(V){ $$('[data-sg]', V).forEach(b => b.onclick = () => verSug(b.dataset.sg)); }
function verSug(id){
  const x = D.sugerencias[id]; if(!x) return;
  sheet(`<span class="pill">${esc(x.tipo)}</span><h2 style="margin:8px 0 2px">${esc(x.titulo)}</h2><p class="small mute" style="margin:0 0 12px">${esc(quienTxt(x.autor, x.cargo))} · ${fFecha(x.t.slice(0, 10))} ${x.t.slice(0, 4)}</p>${x.texto ? `<div class="card" style="white-space:pre-wrap">${esc(x.texto)}</div>` : ''}
  <div class="small mute" style="font-weight:600;margin:12px 0 6px">Estado</div><div class="chk">${SEST.map(e => `<label><input type="radio" name="se" value="${e}" ${(x.estado || 'Nueva') === e ? 'checked' : ''}>${e}</label>`).join('')}</div>
  <div class="small mute" style="font-weight:600;margin:16px 0 6px">Comentarios de la directiva</div>
  ${(x.coms || []).map(c => `<div class="com"><div><b>${esc(quienTxt(c.autor, c.cargo))}</b> <span class="mute small">· ${fCorta(c.t.slice(0, 10))}</span></div><div style="white-space:pre-wrap">${esc(c.txt)}</div></div>`).join('') || '<p class="small mute" style="margin:0">Aún no hay comentarios.</p>'}
  <textarea id="sc" rows="2" placeholder="Escribe tu opinión…" style="margin-top:10px;min-height:64px"></textarea>
  <div class="row end" style="margin-top:10px"><button data-e style="margin-right:auto">Editar</button><button data-x>Cerrar</button><button class="pri" data-c>${ic('chat')} Comentar</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('[data-e]', el).onclick = () => { closeSheet(); editSug(id); };
    $$('[name=se]', el).forEach(r => r.onchange = () => { D.sugerencias[id].estado = r.value; save(); render(); toast('Estado: ' + r.value); });
    $('[data-c]', el).onclick = () => { const t = $('#sc', el).value.trim(); if(!t){ toast('Escribe un comentario'); return; } const y = D.sugerencias[id]; y.coms = [...(y.coms || []), {autor:yoNombre() || 'Alguien', cargo:miCargo(), t:new Date().toISOString(), txt:t}]; save(); closeSheet(); render(); verSug(id); };
  });
}
VIEWS.buzon = V => {
  const all = vals(D.sugerencias).sort((a, b) => (b.t || '').localeCompare(a.t || ''));
  const abiertas = all.filter(x => !['Realizada', 'Descartada'].includes(x.estado));
  const l = fB === 'abiertas' ? abiertas : fB === 'todas' ? all : all.filter(x => x.tipo === fB || x.estado === fB);
  V.innerHTML = phd('Buzón de la directiva', 'Cada integrante deja aquí sus sugerencias, novedades o propuestas. La directiva comenta y decide.', `<button class="pri" id="nsg">${ic('plus')} Nueva sugerencia o novedad</button>`)
  + kpis([[all.filter(x => !x.estado || x.estado === 'Nueva').length, 'nuevas', 'warn'], [all.filter(x => x.estado === 'En revisión').length, 'en revisión'], [all.filter(x => x.estado === 'Aprobada').length, 'aprobadas', 'ok'], [all.filter(x => x.estado === 'Realizada').length, 'realizadas']])
  + `<div class="tabs">${[['abiertas', 'Abiertas'], ['todas', 'Todas'], ...STIPOS.map(t => [t, t]), ['Aprobada', 'Aprobadas'], ['Realizada', 'Realizadas'], ['Descartada', 'Descartadas']].map(([k, t]) => `<button class="${fB === k ? 'on' : ''}" data-b="${k}">${t}</button>`).join('')}</div>`
  + (l.length ? `<div class="list">${l.map(sugItem).join('')}</div>` : empty('idea', all.length ? 'No hay nada con ese filtro.' : 'El buzón está vacío. Deja la primera sugerencia o novedad para la directiva.', all.length ? '' : '<button class="pri" id="nsg2">Escribir sugerencia</button>'))
  + `<p class="small mute nota">Se firma como <b>${esc(quienYo())}</b>. ${enLinea() ? 'Lo verá toda la directiva en sus celulares.' : 'Para que lo vea toda la directiva, conecten los celulares en Ajustes.'}</p>`;
  fab(() => editSug()); $('#nsg').onclick = () => editSug(); const n2 = $('#nsg2'); if(n2) n2.onclick = () => editSug();
  $$('[data-b]', V).forEach(b => b.onclick = () => { fB = b.dataset.b; VIEWS.buzon(V); });
  bindSug(V);
};

/* Chat de la directiva y estado en línea */
const EN_LINEA_MS = 150e3;
const presLista = () => vals(D.pres || {}).filter(p => p.n).sort((a, b) => (b.t || '').localeCompare(a.t || ''));
const activo = p => p && !p.off && Date.now() - new Date(p.t).getTime() < EN_LINEA_MS;
const haceTxt = t => { const m = Math.round((Date.now() - new Date(t).getTime()) / 6e4); return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `el ${fCorta(t.slice(0, 10))}`; };
const enLineaAhora = () => { const v = {}; presLista().filter(activo).forEach(p => { const k = normN(p.n); if(!v[k]) v[k] = p; }); return Object.values(v); };
function latido(off){
  if(!enLinea() || !yoNombre()) return;
  D.pres = D.pres || {}; const p = D.pres[DEV] || {};
  const tel = LS.get('dj.tel') || '';
  if(!off && p.n === yoNombre() && p.c === miCargo() && (p.tel || '') === tel && !p.off && Date.now() - new Date(p.t).getTime() < 60e3) return;
  D.pres[DEV] = {n:yoNombre(), c:miCargo(), t:new Date().toISOString(), ...(tel ? {tel} : {}), ...(off ? {off:true} : {})};
  saveLocal(); if(typeof syncPush === 'function'){ if(off) syncPush(); else syncLater(); }
}
setInterval(() => { if(document.visibilityState === 'visible') latido(); ligero(); }, 30e3);
document.addEventListener('visibilitychange', () => latido(document.visibilityState !== 'visible'));
addEventListener('pagehide', () => latido(true));
const chatVisto = () => LS.get('dj.chatv') || VISTO0;
const chatNuevos = () => vals(D.chat || {}).filter(m => m.dev !== DEV && m.t > chatVisto()).length;
function avisoChat(m){ toast(`💬 ${m.de}: ${m.txt.length > 80 ? m.txt.slice(0, 80) + '…' : m.txt}`);
  try{ if(!ART && document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification('💬 ' + m.de, {body:m.txt, icon:'icon-192.png', tag:'chat'})).catch(() => {}); }catch(e){} }
function ligero(){ // actualiza la insignia del chat, el estado en línea y la conversación abierta sin recargar la pantalla
  const b = $('#chatN'); if(b){ const n = chatNuevos(); b.textContent = n > 9 ? '9+' : n; b.hidden = !n; }
  const on = enLineaAhora(), pe = $('#presN'); if(pe){ pe.textContent = on.length; pe.hidden = !on.length || !enLinea(); }
  $$('[data-pres]').forEach(el => el.innerHTML = presHtml());
  if(route().r === 'chat') chatPinta();
}
const presHtml = () => { const on = enLineaAhora(), vis = new Set(on.map(p => normN(p.n))), otros = []; presLista().forEach(p => { const k = normN(p.n); if(!vis.has(k)){ vis.add(k); otros.push(p); } });
  return on.length || otros.length ? `<div class="pres">${on.map(p => `<span class="pon" title="En línea" ${llAttr(p.n, p.c)}>${av(p.n, 26)}<i></i><b>${esc(p.n.split(' ')[0])}</b>${p.c ? `<small>${esc(p.c)}</small>` : ''}</span>`).join('')}${otros.slice(0, 8).map(p => `<span class="poff" ${llAttr(p.n, p.c)}>${av(p.n, 26)}<b>${esc(p.n.split(' ')[0])}</b><small>${haceTxt(p.t)}</small></span>`).join('')}</div>` : '<p class="small mute" style="margin:0">Nadie más se ha conectado todavía.</p>'; };
let chatBorr = '';
function chatPinta(){
  const box = $('#chm'); if(!box) return;
  const ms = vals(D.chat || {}).sort((a, b) => a.t.localeCompare(b.t)).slice(-200);
  const pe0 = $('#chp'); if(pe0) pe0.innerHTML = presHtml();
  const sig = ms.map(m => m.id).join() + hoy(); if(box.dataset.sig === sig){ medPoner(box); return; } // nada nuevo: no se repinta (así no se corta un audio)
  const abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 80 || !box.dataset.ok;
  let dia = '';
  box.innerHTML = ms.length ? ms.map(m => { const d = m.t.slice(0, 10), mio = m.dev === DEV, sep = d !== dia ? (dia = d, `<div class="chd">${d === hoy() ? 'Hoy' : fFecha(d)}</div>`) : '';
    return sep + `<div class="msg ${mio ? 'mio' : ''}">${mio ? '' : `<b ${llAttr(m.de, m.c)}>${esc(quienTxt(m.de, m.c))}</b>`}${m.mid ? `<div class="mmed ${m.tipo}" data-mid="${esc(m.mid)}"></div>${m.cap ? `<div>${esc(m.cap)}</div>` : ''}` : `<div>${esc(m.txt)}</div>`}<time>${new Date(m.t).toLocaleTimeString('es', {hour:'numeric', minute:'2-digit'})}</time>${mio ? `<button class="mdel" data-md="${m.id}" aria-label="Borrar mensaje">×</button>` : ''}</div>`; }).join('')
    : '<p class="small mute" style="text-align:center;margin:40px 0">Aún no hay mensajes. Escribe el primero.</p>';
  box.dataset.ok = '1'; box.dataset.sig = sig; medPoner(box); if(abajo) box.scrollTop = box.scrollHeight;
  $$('.msg.mio', box).forEach(x => x.onclick = () => x.classList.toggle('sel'));
  $$('[data-md]', box).forEach(x => x.onclick = ev => { ev.stopPropagation(); confirmar('¿Borrar este mensaje para todos?', () => { medBorrar(D.chat[x.dataset.md]); delete D.chat[x.dataset.md]; save(); }, 'Borrar'); });
  LS.set('dj.chatv', new Date().toISOString()); const b = $('#chatN'); if(b) b.hidden = true;
}
/* Llamar por WhatsApp o teléfono a alguien de la directiva */
const llAttr = (n, c) => n && normN(n) !== normN(yoNombre()) ? `data-ll="${esc(n)}" data-llc="${esc(c || '')}" role="button" tabindex="0"` : '';
function telDe(n){
  const k = normN(n), p = presLista().find(p => normN(p.n) === k && p.tel); if(p) return p.tel;
  const j = J().find(j => j.tel && normN(j.nombre) === k) || J().find(j => j.tel && normN(j.nombre).startsWith(k + ' '));
  return j ? j.tel : '';
}
function llamarA(n, c){
  const tel = telDe(n);
  sheet(`<div class="llh">${av(n, 64)}<h2>${esc(n)}</h2>${c ? `<p class="mute">${esc(c)}</p>` : ''}</div>
  ${tel ? `<div class="list" style="margin-top:14px"><a class="item" target="_blank" rel="noopener" href="${waLink(tel)}" style="text-decoration:none">${ic('wa')}<div class="tx"><b>Llamar por WhatsApp</b><span>Se abre su chat de WhatsApp: toca el teléfono 📞 de arriba para llamar.</span></div></a>
  <a class="item" href="tel:${esc(tel.replace(/[^\d+]/g, ''))}" style="text-decoration:none">${ic('phone')}<div class="tx"><b>Llamada normal</b><span>${esc(tel)}</span></div></a></div>`
  : `<p class="mute" style="text-align:center;margin-top:14px">Todavía no tenemos su número de celular. Pídele que lo ponga en <b>Más → Tu nombre</b>, o agrégalo en su ficha de joven.</p>`}
  <button style="width:100%;margin-top:12px" data-x>Cerrar</button>`, el => { $('[data-x]', el).onclick = closeSheet; });
}
document.addEventListener('click', e => { const t = e.target.closest('[data-ll]'); if(t){ e.preventDefault(); e.stopPropagation(); llamarA(t.dataset.ll, t.dataset.llc); } });
document.addEventListener('keydown', e => { if(e.key === 'Enter'){ const t = e.target.closest?.('[data-ll]'); if(t) llamarA(t.dataset.ll, t.dataset.llc); } });

/* Fotos y audios del chat: se guardan aparte, en grupos/{código}/m/{id} (en partes de 700 KB), no en la memoria del celular */
const MED = new Map(), MEDEL = new Map(), MEDP = 700000;
const puedeMed = () => !ART && !!(SY.db && SY.gid);
function medSubir(mid, url, tipo){
  MED.set(mid, Promise.resolve(url));
  const {writeBatch, doc} = SY.fb, b = writeBatch(SY.db), n = Math.ceil(url.length / MEDP);
  for(let i = 0; i < n; i++) b.set(doc(SY.db, 'grupos', SY.gid, 'm', mid + '_' + i), {d:url.slice(i * MEDP, (i + 1) * MEDP)});
  b.set(doc(SY.db, 'grupos', SY.gid, 'm', mid), {n, tipo, t:new Date().toISOString()});
  b.commit().catch(e => { console.warn(e); toast('No se pudo subir el archivo'); });
  return n;
}
function medUno(id){ // espera a que exista el documento (puede llegar unos segundos después del mensaje)
  return new Promise((res, rej) => { let u = null, ok = false; const fin = () => { if(u) u(); };
    const to = setTimeout(() => { if(!ok){ fin(); rej(new Error('no llegó')); } }, 120e3);
    u = SY.fb.onSnapshot(SY.fb.doc(SY.db, 'grupos', SY.gid, 'm', id), s => { if(s.exists() && !ok){ ok = true; clearTimeout(to); setTimeout(fin, 0); res(s.data()); } }, e => { clearTimeout(to); rej(e); }); });
}
function medCargar(mid){
  if(!MED.has(mid)) MED.set(mid, (async () => { const h = await medUno(mid); const ps = await Promise.all(Array.from({length:h.n}, (_, i) => medUno(mid + '_' + i))); return ps.map(p => p.d).join(''); })().catch(e => { MED.delete(mid); throw e; }));
  return MED.get(mid);
}
function medBorrar(m){
  if(!m || !m.mid) return; MED.delete(m.mid); MEDEL.delete(m.mid);
  if(!puedeMed()) return;
  const {writeBatch, doc} = SY.fb, b = writeBatch(SY.db);
  b.delete(doc(SY.db, 'grupos', SY.gid, 'm', m.mid)); for(let i = 0; i < (m.n || 1); i++) b.delete(doc(SY.db, 'grupos', SY.gid, 'm', m.mid + '_' + i));
  b.commit().catch(e => console.warn(e));
}
const durTxt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function medPoner(box){ // pone la foto o el audio de cada mensaje; los elementos se reutilizan para no cortar un audio que suena
  $$('.mmed[data-mid]', box).forEach(ph => {
    const mid = ph.dataset.mid, m = vals(D.chat || {}).find(x => x.mid === mid); if(!m) return;
    let el = MEDEL.get(mid);
    if(!el){
      el = document.createElement('div'); el.className = 'mbody ' + m.tipo; MEDEL.set(mid, el);
      if(m.tipo === 'img'){ el.innerHTML = `<div class="mimg" style="aspect-ratio:${m.w || 4}/${m.h || 3}"><span class="mload">Cargando foto…</span></div>`; }
      else el.innerHTML = `<div class="maud"><span class="mload">${ic('mic')} Cargando audio${m.dur ? ' (' + durTxt(m.dur) + ')' : ''}…</span></div>`;
      if(!puedeMed() && !MED.has(mid)){ $('.mload', el).textContent = 'Conéctate al grupo para verlo'; MEDEL.delete(mid); }
      else medCargar(mid).then(async url => {
        if(m.tipo === 'img'){ const w = $('.mimg', el); w.innerHTML = `<img alt="Foto de ${esc(m.de)}" src="${url}">`; w.onclick = ev => { ev.stopPropagation(); verFoto(url, m); }; }
        else { const bl = await (await fetch(url)).blob(), u = URL.createObjectURL(bl);
          $('.maud', el).innerHTML = `<audio controls preload="metadata" src="${u}"></audio>${m.dur ? `<small>${ic('mic')} ${durTxt(m.dur)}</small>` : ''}`;
          const a = $('audio', el); a.onplay = () => $$('audio').forEach(o => { if(o !== a) o.pause(); }); }
      }).catch(() => { const l = $('.mload', el); if(l) l.textContent = m.tipo === 'img' ? 'No se pudo cargar la foto' : 'No se pudo cargar el audio'; MEDEL.delete(mid); });
    }
    ph.replaceWith(el);
  });
}
function verFoto(url, m){
  const o = document.createElement('div'); o.className = 'fview';
  o.innerHTML = `<img src="${url}" alt=""><div class="fvbar"><span>${esc(quienTxt(m.de, m.c))} · ${new Date(m.t).toLocaleString('es', {day:'numeric', month:'short', hour:'numeric', minute:'2-digit'})}</span><a class="btn sm" download="foto-${m.t.slice(0, 10)}.jpg" href="${url}">${ic('download')} Guardar</a><button class="sm" aria-label="Cerrar">✕</button></div>`;
  document.body.appendChild(o); const cerrar = () => o.remove();
  o.onclick = e => { if(!e.target.closest('a')) cerrar(); };
}
async function fotoComprimir(file){
  const u = URL.createObjectURL(file);
  try{
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
    let max = 1280, q = .72, url = '', w = 0, h = 0;
    for(let k = 0; k < 7; k++){
      const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); w = Math.round(im.naturalWidth * s); h = Math.round(im.naturalHeight * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      url = c.toDataURL('image/jpeg', q); if(url.length < 450000) break; max = Math.round(max * .82); q = Math.max(.5, q - .06);
    }
    return {url, w, h};
  } finally { URL.revokeObjectURL(u); }
}
const blobURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
function recortarChat(){ const ks = vals(D.chat).sort((a, b) => a.t.localeCompare(b.t)); ks.slice(0, Math.max(0, ks.length - 400)).forEach(m => { medBorrar(m); delete D.chat[m.id]; }); }
function enviarMedia(x, url, cap){
  if(!puedeMed()){ toast('Sin conexión con el grupo: no se puede enviar'); return; }
  const mid = uid() + uid(), n = medSubir(mid, url, x.tipo);
  D.chat[uid()] = {de:yoNombre() || 'Alguien', c:miCargo(), dev:DEV, t:new Date().toISOString(), txt:cap || (x.tipo === 'img' ? '📷 Foto' : '🎤 Audio' + (x.dur ? ' (' + durTxt(x.dur) + ')' : '')), mid, n, ...x, ...(cap ? {cap} : {})};
  recortarChat(); save(); chatPinta(); const b = $('#chm'); if(b) b.scrollTop = b.scrollHeight;
}
let REC = null;
const REC_MAX = 180;
async function grabar(){
  if(REC) return;
  if(!puedeMed()){ toast('Sin conexión con el grupo: no se puede enviar'); return; }
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder){ toast('Este navegador no permite grabar audio. Abre la app en Chrome (Android) o Safari (iPhone).'); return; }
  let st; try{ st = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true}}); }catch(e){ toast('Permite el micrófono para grabar audios'); return; }
  const mime = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => { try{ return MediaRecorder.isTypeSupported(t); }catch(e){ return false; } }) || '';
  let r; try{ r = new MediaRecorder(st, {...(mime ? {mimeType:mime} : {}), audioBitsPerSecond:32000}); }catch(e){ r = new MediaRecorder(st); }
  const parts = [], rec = REC = {r, st, t0:Date.now(), cancel:false};
  r.ondataavailable = e => { if(e.data && e.data.size) parts.push(e.data); };
  r.onstop = async () => {
    st.getTracks().forEach(t => t.stop()); clearInterval(rec.iv); if(REC === rec) REC = null; pintaRec();
    if(rec.cancel) return;
    const dur = Math.round((Date.now() - rec.t0) / 1000); if(dur < 1){ toast('El audio es muy corto'); return; }
    const blob = new Blob(parts, {type:r.mimeType || mime || 'audio/webm'});
    if(blob.size > 3.4e6){ toast('El audio quedó muy pesado, graba uno más corto'); return; }
    enviarMedia({tipo:'aud', dur}, await blobURL(blob));
  };
  r.start(1000);
  rec.iv = setInterval(() => { if((Date.now() - rec.t0) / 1000 >= REC_MAX){ toast('Máximo 3 minutos por audio'); r.stop(); } else pintaRec(); }, 250);
  pintaRec();
}
function pararRec(cancel){ if(!REC) return; REC.cancel = !!cancel; try{ REC.r.stop(); }catch(e){ REC.st.getTracks().forEach(t => t.stop()); clearInterval(REC.iv); REC = null; pintaRec(); } }
function pintaRec(){
  const f = $('#chf');
  if(!f){ if(REC) pararRec(true); return; }
  f.classList.toggle('rec', !!REC);
  if(REC){ const t = $('#rect'); if(t) t.textContent = durTxt((Date.now() - REC.t0) / 1000); }
}
addEventListener('hashchange', () => { if(REC && route().r !== 'chat') pararRec(true); });
VIEWS.chat = V => {
  const ok = enLinea();
  V.innerHTML = phd('Chat de la directiva', ok ? 'Conversen entre los integrantes de la directiva. Arriba ves quién está activo en la app ahora.' : '') +
    (ok ? `${!ART && 'Notification' in window && Notification.permission === 'default' ? `<div class="card small row" style="flex-wrap:nowrap;border-color:var(--pri2)">${ic('bell')}<span style="flex:1">Activa los avisos para enterarte de los mensajes cuando la app esté abierta en segundo plano.</span><button class="sm pri" id="cntf">Activar</button></div>` : ''}<div class="card" style="padding:10px 12px"><div class="small mute" style="font-weight:600;margin-bottom:6px">Estado en la app</div><div id="chp"></div></div>
    <div class="chat"><div id="chm" class="chm"></div><form id="chf" class="chf">${puedeMed() ? `<button type="button" class="chb" id="chi" aria-label="Enviar foto">${ic('img')}</button><input type="file" id="chif" hidden>` : ''}<textarea id="cht" rows="1" placeholder="Escribe un mensaje…" maxlength="2000"></textarea>${puedeMed() ? `<button type="button" class="pri chmic" id="chmic" aria-label="Grabar audio">${ic('mic')}</button>` : ''}<button class="pri chsend" aria-label="Enviar">${ic('send')}</button>
    <div class="recb"><button type="button" class="sm" id="recx">Cancelar</button><span class="recp"><i></i>Grabando <b id="rect">0:00</b></span><button type="button" class="pri" id="recok" aria-label="Enviar audio">${ic('send')}</button></div></form></div>
    ${puedeMed() ? `<p class="small mute nota">Puedes mandar fotos y audios (hasta 3 min). Toca el nombre de alguien para llamarle por WhatsApp.${LS.get('dj.tel') || telDe(yoNombre()) ? '' : ' <a href="#" id="chtel">Pon tu número</a> para que también te puedan llamar.'}</p>` : ''}`
    : `<div class="card">${ic('chat')}<p><b>Para chatear, conecten los celulares de la directiva.</b> Ve a Ajustes → «Compartir entre celulares», creen un grupo y que cada integrante entre con el mismo código y contraseña. Así también verán quién está activo en la app.</p><a class="btn pri" href="#ajustes">Ir a Ajustes</a></div>`);
  if(!ok) return;
  const t = $('#cht'); t.value = chatBorr;
  const crece = () => { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; $('#chf').classList.toggle('txt', !!t.value.trim()); };
  t.oninput = () => { chatBorr = t.value; crece(); };
  const fi = $('#chif');
  if(fi){
    $('#chi').onclick = () => fi.click();
    fi.onchange = async () => { const f = fi.files[0]; fi.value = ''; if(!f) return;
      if(!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name)){ toast('Elige una foto o imagen'); return; }
      toast('Preparando la foto…');
      try{ const r = await fotoComprimir(f), cap = t.value.trim(); chatBorr = ''; t.value = ''; crece(); enviarMedia({tipo:'img', w:r.w, h:r.h}, r.url, cap); }
      catch(e){ console.warn(e); toast('No se pudo abrir esa imagen'); } };
    $('#chmic').onclick = () => grabar(); $('#recx').onclick = () => pararRec(true); $('#recok').onclick = () => pararRec(false);
  }
  const ct = $('#chtel'); if(ct) ct.onclick = e => { e.preventDefault(); cambiarNombre(); };
  t.onkeydown = e => { if(e.key === 'Enter' && !e.shiftKey && matchMedia('(hover:hover)').matches){ e.preventDefault(); $('#chf').requestSubmit(); } };
  $('#chf').onsubmit = e => { e.preventDefault(); const x = t.value.trim(); if(!x) return;
    D.chat[uid()] = {de:yoNombre() || 'Alguien', c:miCargo(), dev:DEV, t:new Date().toISOString(), txt:x};
    recortarChat();
    chatBorr = ''; t.value = ''; crece(); save(); chatPinta(); const b = $('#chm'); b.scrollTop = b.scrollHeight; t.focus(); };
  const nf = $('#cntf'); if(nf) nf.onclick = async () => { try{ const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Avisos activados' : 'No se activaron los avisos'); }catch(e){} VIEWS.chat(V); };
  latido(); chatPinta(); crece(); pintaRec();
};

/* Búsqueda general */
function buscar(){
  const pag = [['inicio', 'Inicio'], ...NAV.map(([k, t]) => [k, t]), ...NAV2.map(([k, t]) => [k, t])];
  sheet(`<input id="bq" type="search" placeholder="Buscar jóvenes, actividades, visitas, movimientos…" autocomplete="off"><div id="br" style="margin-top:12px"></div>`, el => {
    const i = $('#bq', el); setTimeout(() => i.focus(), 50);
    const res = () => { const q = normN(i.value); if(q.length < 2){ $('#br', el).innerHTML = '<p class="small mute">Escribe al menos 2 letras.</p>'; return; }
      const has = x => normN(x).includes(q), g = [];
      const add = (t, l) => { if(l.length) g.push(`<h3 class="small mute" style="margin:12px 0 6px">${t}</h3><div class="list">${l.slice(0, 8).join('')}</div>`); };
      const it = (h, a, b, c = '') => `<a class="item" href="#${h}" data-go style="text-decoration:none">${c}<div class="tx"><b>${esc(a)}</b><span>${esc(b)}</span></div></a>`;
      add('Secciones', pag.filter(([, t]) => has(t)).map(([k, t]) => it(k, t, 'Abrir')));
      add('Jóvenes', J().filter(j => has(j.nombre + ' ' + (j.tel || ''))).map(j => it('joven/' + j.id, j.nombre, [j.estado, j.tel].filter(Boolean).join(' · '), av(j.nombre, 34))));
      add('Actividades', vals(D.eventos).filter(e => has(e.titulo + ' ' + (e.resp || '') + ' ' + rolNames(Object.values(e.roles || {}).flat()))).sort((a, b) => b.fecha.localeCompare(a.fecha)).map(e => it('evento/' + e.id, e.titulo, fFecha(e.fecha) + ' ' + pd(e.fecha).getFullYear())));
      add('Visitas', vals(D.visitas).filter(v => has(v.nombre + ' ' + (v.notas || '') + ' ' + (v.encargado || ''))).map(v => it('visitas', v.nombre, `${v.tipo} · ${fCorta(v.fecha)} · ${v.estado}`)));
      add('Finanzas', vals(D.caja).filter(m => has((m.desc || '') + ' ' + m.cat)).sort((a, b) => b.fecha.localeCompare(a.fecha)).map(m => it('caja', m.desc || m.cat, `${m.tipo === 'in' ? 'Ingreso' : 'Gasto'} ${money(m.monto)} · ${fCorta(m.fecha)}`)));
      add('Cultos', vals(D.reuniones).filter(r => has((r.tema || '') + ' ' + (r.predica || '') + ' ' + r.tipo)).sort((a, b) => b.fecha.localeCompare(a.fecha)).map(r => it('reunion/' + r.id, r.tema || r.tipo, fFecha(r.fecha) + (r.predica ? ' · ' + r.predica : ''))));
      $('#br', el).innerHTML = g.join('') || '<p class="mute">Sin resultados.</p>';
      $$('[data-go]', el).forEach(a => a.onclick = () => closeSheet());
    };
    i.oninput = res; res();
  });
}

/* Más */
VIEWS.mas = V => {
  const g = (t, l) => `<h2 class="sec">${t}</h2><div class="list">${l.map(([h, i, tt, st]) => `<a class="item" href="#${h}" style="text-decoration:none">${ic(i)}<div class="tx"><b>${tt}</b><span>${st}</span></div></a>`).join('')}</div>`;
  const pa = vals(D.aseo).filter(x => x.fecha >= hoy()).sort((x, y) => x.fecha.localeCompare(y.fecha))[0], po = vals(D.eventos).filter(e => esOrden(e) && e.fecha >= hoy()).sort((x, y) => x.fecha.localeCompare(y.fecha))[0];
  const sn = vals(D.sugerencias).filter(x => !x.estado || x.estado === 'Nueva').length;
  V.innerHTML = `<h1>Más</h1>
  <div class="card yo"><div class="avt">${esc((yoNombre() || '?')[0].toUpperCase())}</div><div style="flex:1;min-width:0"><b>${esc(yoNombre() || 'Sin nombre')}</b><div class="small mute">${esc([miCargo(), D.cfg.grupo].filter(Boolean).join(' · '))}</div></div><button class="sm" id="cNom">Cambiar</button></div>
  ${puedeInstalar() ? `<button class="card instb" id="mIns">${logo('ilogo')}<div style="flex:1;text-align:left"><b>Instalar la app</b><div class="small mute">Tenla en tu pantalla de inicio</div></div>${ic('download')}</button>` : ''}
  ${g('Avisos', [['', 'bell', 'Recordatorios en el calendario', 'Avisan aunque la app esté cerrada: actividades, órdenes, aseo, visitas y cumpleaños']]).replace('href="#"', 'href="javascript:calendarioTodo()"')}
  ${g('Cronogramas', [
    ['ordenes', 'clip', 'Órdenes de culto', po ? `Próximo: ${po.titulo} · ${fCorta(po.fecha)}${faltanRoles(po).length ? ' · faltan ' + faltanRoles(po).length : ''}` : 'Quién dirige, himno, especial, predica…'],
    ['aseo', 'broom', 'Cronograma de aseo', pa ? `Próximo: ${fCorta(pa.fecha)} · ${aseoNom(pa).join(', ')}` : 'Encargados del aseo en cada fecha'],
    ['visitas', 'door', 'Cronograma de visitas', `${visProg().length} programadas`],
    ['agenda', 'cal', 'Programación anual', 'Eventos y actividades del año'],
    ['semana', 'star', 'Semana juvenil', (() => { const sm = semActual(); return sm ? `«${sm.lema}» · ${sm.lunes ? 'semana del ' + fCorta(sm.lunes) : 'fecha por definir'}` : 'Lema general y cultos de la semana'; })()]])}
  ${g('Personas', [
    ['jovenes', 'users', 'Jóvenes', `${J().length} registrados · importar o exportar la lista`],
    ['simpatizantes', 'heart', 'Simpatizantes', `${J().filter(j => esSimp(j) && j.estado !== 'Inactivo').length} activos · seguimiento hasta el bautismo`],
    ['cumples', 'cake', 'Cumpleaños', `${cumples(0, 30).length} en los próximos 30 días`],
    ['servicio', 'chart', 'Registro de servicio', 'Quién ha servido y en qué']])}
  ${g('Directiva', [
    ['chat', 'chat', 'Chat de la directiva', enLinea() ? (() => { const n = enLineaAhora().length; return `${n} ${n === 1 ? 'persona activa' : 'personas activas'} en la app${chatNuevos() ? ' · ' + chatNuevos() + ' mensajes nuevos' : ''}`; })() : 'Conecten los celulares para chatear'],
    ['buzon', 'idea', 'Buzón de la directiva', sn ? `${sn} ${sn === 1 ? 'novedad o sugerencia nueva' : 'novedades o sugerencias nuevas'}` : 'Sugerencias y novedades de los integrantes'],
    ['directiva', 'users', 'Directiva y actas', 'Cargos, reuniones y acuerdos'],
    ['tareas', 'tasks', 'Tareas', `${tareasPend().length} pendientes`],
    ['cambios', 'list', 'Historial de cambios', (() => { const u = vals(D.cambios || {}).sort((a, b) => b.t.localeCompare(a.t))[0]; return u ? 'Último: ' + frase(u) : 'Quién agregó o modificó cada cosa'; })()]])}
  ${g('Finanzas', [
    ['caja', 'cash', 'Ofrendas y finanzas', `Caja: ${money(saldo())}`],
    ['misiones', 'star', 'Ofrendas misioneras', `Fondo misionero: ${money(saldo('misiones'))}`]])}
  ${g('Configuración', [
    ['ajustes', 'gear', 'Ajustes, compartir y respaldo', SY.aready ? 'Datos compartidos en línea' : syncInfo() ? 'Conectado al grupo «' + syncInfo().gid + '»' : 'Comparte los datos entre los celulares de la directiva']])}
  <p class="small mute" style="text-align:center;margin-top:18px">Administración juvenil · versión ${APPV}<br>${ART ? 'Los datos se comparten con quienes tengan acceso a esta página.' : enLinea() ? 'Datos compartidos con la directiva.' : 'Tus datos se guardan en este dispositivo.'}</p>`;
  $('#cNom', V).onclick = cambiarNombre; const mi = $('#mIns', V); if(mi) mi.onclick = instalar;
};

/* Contabilidad: dos fondos (General y Misiones), libro diario, estado mensual, gastos de directiva y presupuesto */
const FONDOS = {general:'Caja general', misiones:'Fondo misionero'};
const CAT = {
  general:{in:['Ofrenda','Venta / pro-fondos','Donación','Cuota','Otro ingreso'], out:['Gastos de directiva','Refrigerio','Materiales','Transporte','Decoración','Ayuda social','Evento','Otro gasto']},
  misiones:{in:['Ofrenda misionera','Promesa misionera','Actividad misionera','Otro ingreso misionero'], out:['Envío a misiones','Apoyo a misionero','Viaje misionero','Otro gasto misionero']}
};
const fondo = m => m.fondo || 'general';
const cuenta = m => !(m.tipo === 'out' && m.reemb === 'pendiente'); // un gasto por reembolsar aún no sale de caja
const signo = m => (m.tipo === 'in' ? 1 : -1) * (+m.monto || 0);
const movs = f => vals(D.caja).filter(m => fondo(m) === f);
const ef = m => (m.tipo === 'out' && m.reemb === 'hecho' && m.freemb) ? m.freemb : m.fecha; // fecha en que el dinero sale de caja
const saldoAl = (f, antes) => movs(f).filter(m => cuenta(m) && (!antes || ef(m) < antes)).reduce((s, m) => s + signo(m), 0);
const saldo = (f = 'general') => saldoAl(f);
const porReemb = () => vals(D.caja).filter(m => m.tipo === 'out' && m.reemb === 'pendiente');
const mesTxt = m => m === 'todo' ? 'Todo el historial' : MES[+m.slice(5) - 1][0].toUpperCase() + MES[+m.slice(5) - 1].slice(1) + ' ' + m.slice(0, 4);
function estado(f, m){
  const inM = d => m === 'todo' || d.startsWith(m);
  const l = movs(f).filter(x => cuenta(x) ? inM(ef(x)) : inM(x.fecha));
  const ini = m === 'todo' ? 0 : saldoAl(f, m + '-01');
  const ing = {}, gas = {}; let ti = 0, tg = 0, pend = 0;
  l.forEach(x => { const v = +x.monto || 0;
    if(x.tipo === 'in'){ ing[x.cat] = (ing[x.cat] || 0) + v; ti += v; }
    else if(!cuenta(x)) pend += v;
    else { const k = x.cat + (x.reemb === 'hecho' && x.freemb && !inM(x.fecha) ? ' (reembolso)' : ''); gas[k] = (gas[k] || 0) + v; tg += v; } });
  return {ini, ing, gas, ti, tg, pend, fin:ini + ti - tg, l};
}
function estadoTexto(m){
  const b = f => { const e = estado(f, m); return `*${FONDOS[f].toUpperCase()}*\n${m !== 'todo' ? `Saldo inicial: ${money(e.ini)}\n` : ''}\n➕ Ingresos: ${money(e.ti)}\n${Object.entries(e.ing).map(([k, v]) => `   • ${k}: ${money(v)}`).join('\n') || '   —'}\n\n➖ Gastos: ${money(e.tg)}\n${Object.entries(e.gas).filter(([, v]) => v).map(([k, v]) => `   • ${k}: ${money(v)}`).join('\n') || '   —'}\n${e.pend ? `\n⏳ Por reembolsar: ${money(e.pend)}\n` : ''}\n💰 *Saldo ${m === 'todo' ? 'actual' : 'final'}: ${money(e.fin)}*`; };
  const deudas = porReemb();
  return `*${D.cfg.grupo}${D.cfg.iglesia ? ' — ' + D.cfg.iglesia : ''}*\n📒 Estado financiero · ${mesTxt(m)}\n\n${b('general')}\n\n${b('misiones')}${deudas.length ? `\n\n*Cuentas por pagar (reembolsos a la directiva)*\n${deudas.map(x => `• ${x.pagadoPor ? jn(x.pagadoPor) : 'Sin nombre'}: ${money(x.monto)} — ${x.desc || x.cat} (${fCorta(x.fecha)})`).join('\n')}` : ''}${D.directiva['Tesorero(a)'] ? `\n\nTesorería: ${jn(D.directiva['Tesorero(a)'])}` : ''}`;
}
const movItem = (m, sal) => `<div class="item" data-m="${m.id}"><div class="tx"><b>${esc(m.desc || m.cat)}</b><span>${fCorta(m.fecha)} · ${esc(m.cat)}${m.joven ? ' · ' + esc(jn(m.joven)) : ''}${m.pagadoPor ? ' · pagó ' + esc(jn(m.pagadoPor)) : ''}${m.comp ? ' · comp. ' + esc(m.comp) : ''}${m.reemb === 'pendiente' ? ' · <b style="display:inline;color:var(--warn)">por reembolsar</b>' : m.reemb === 'hecho' ? ' · reembolsado' : ''}</span></div><div style="text-align:right"><span class="amt ${m.tipo}">${m.tipo === 'in' ? '+' : '−'}${money(m.monto)}</span>${sal != null ? `<div class="tag">${money(sal)}</div>` : ''}</div></div>`;
let fC = hoy().slice(0, 7), fF = 'general', fT = 'resumen';
VIEWS.caja = V => {
  const meses = [...new Set([hoy().slice(0, 7), ...vals(D.caja).map(m => m.fecha.slice(0, 7))])].sort().reverse();
  const e = estado(fF, fC), deudas = porReemb();
  V.innerHTML = `<h1>Ofrendas y finanzas</h1>
  <div class="stat" style="margin-bottom:10px;cursor:default;background:var(--pri);color:#fff;border:0"><span style="color:#fff;opacity:.85">Saldo total (caja general + fondo misionero)</span><b style="font-size:30px">${money(saldo('general') + saldo('misiones'))}</b></div>
  <div class="grid" style="margin-bottom:10px">${Object.entries(FONDOS).map(([k, n]) => `<button class="stat" data-f="${k}" style="${fF === k ? 'border-color:var(--pri2);outline:2px solid var(--pri2)' : ''}"><span>${n}</span><b style="font-size:21px;color:${saldo(k) < 0 ? 'var(--bad)' : 'inherit'}">${money(saldo(k))}</b></button>`).join('')}</div>
  ${deudas.length ? `<div class="card small" style="border-color:var(--warn)">⏳ Hay ${money(deudas.reduce((s, x) => s + +x.monto, 0))} por reembolsar a miembros de la directiva. <a href="#" id="vd">Ver</a></div>` : ''}
  <div class="row" style="margin-bottom:10px"><button class="pri" data-t="in">${ic('plus')} Ingreso</button><button data-t="out">${ic('plus')} Gasto</button><select id="mes" style="width:auto;flex:1;min-width:140px">${meses.map(m => `<option value="${m}" ${m === fC ? 'selected' : ''}>${mesTxt(m)}</option>`).join('')}<option value="todo" ${fC === 'todo' ? 'selected' : ''}>Todo</option></select></div>
  <div class="tabs">${[['resumen','Resumen'],['diario','Libro diario'],['directiva','Gastos de directiva'],['presu','Presupuesto']].map(([k, t]) => `<button class="${fT === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>
  <div id="ct"></div>`;
  $$('[data-f]', V).forEach(b => b.onclick = () => { fF = b.dataset.f; VIEWS.caja(V); });
  $$('[data-tab]', V).forEach(b => b.onclick = () => { fT = b.dataset.tab; VIEWS.caja(V); });
  $$('[data-t]', V).forEach(b => b.onclick = () => editMov(null, b.dataset.t, fF));
  $('#mes').onchange = ev => { fC = ev.target.value; VIEWS.caja(V); };
  const vd = $('#vd'); if(vd) vd.onclick = ev => { ev.preventDefault(); fT = 'directiva'; fF = 'general'; VIEWS.caja(V); };
  const C = $('#ct');
  if(fT === 'resumen'){
    const rows = (o, cls) => Object.entries(o).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="row" style="justify-content:space-between;padding:4px 0"><span>${esc(k)}</span><span class="amt ${cls}">${money(v)}</span></div>`).join('') || '<p class="mute small" style="margin:4px 0">Sin movimientos.</p>';
    C.innerHTML = `<div class="card"><h3>${FONDOS[fF]} · ${mesTxt(fC)}</h3>
      ${fC !== 'todo' ? `<div class="row" style="justify-content:space-between;margin-top:10px"><span class="mute">Saldo inicial</span><b>${money(e.ini)}</b></div>` : ''}
      <h3 style="margin-top:14px;color:var(--ok)">Ingresos · ${money(e.ti)}</h3>${rows(e.ing, 'in')}
      <h3 style="margin-top:14px;color:var(--bad)">Gastos · ${money(e.tg)}</h3>${rows(e.gas, 'out')}
      ${e.pend ? `<div class="row" style="justify-content:space-between;margin-top:10px"><span style="color:var(--warn)">Por reembolsar (aún no sale de caja)</span><b>${money(e.pend)}</b></div>` : ''}
      <div class="row" style="justify-content:space-between;margin-top:14px;padding-top:10px;border-top:1px solid var(--line)"><b>Saldo ${fC === 'todo' ? 'actual' : 'final'}</b><b style="font-size:20px">${money(e.fin)}</b></div></div>
      <div class="row"><button id="sh">${ic('share')} Compartir estado financiero</button><button id="pr">Imprimir / PDF</button></div>`;
    $('#sh').onclick = () => compartir('Estado financiero', estadoTexto(fC));
    $('#pr').onclick = () => imprimir('Estado financiero ' + mesTxt(fC), estadoTexto(fC));
  } else if(fT === 'diario'){
    const l = [...e.l].sort((a, b) => ef(a).localeCompare(ef(b))); let s = e.ini;
    const it = l.map(m => { if(cuenta(m)) s += signo(m); return movItem(m, cuenta(m) ? s : null); }).reverse();
    C.innerHTML = l.length ? `<p class="small mute">Más recientes arriba. Debajo de cada monto, el saldo después del movimiento.${fC !== 'todo' ? ' Saldo inicial del mes: ' + money(e.ini) + '.' : ''}</p><div class="list">${it.join('')}</div>` : empty('cash', 'No hay movimientos en este período.');
  } else if(fT === 'directiva'){
    const g = vals(D.caja).filter(m => m.tipo === 'out' && (m.cat === 'Gastos de directiva' || m.pagadoPor) && (fC === 'todo' || m.fecha.startsWith(fC) || m.reemb === 'pendiente')).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const porP = {}; deudas.forEach(x => { const k = x.pagadoPor || ''; porP[k] = (porP[k] || 0) + +x.monto; });
    C.innerHTML = `<p class="small mute">Gastos hechos por la directiva. Si alguien pagó de su bolsillo, márcalo «por reembolsar»: no se descuenta de la caja hasta que se le devuelva el dinero.</p>
      ${Object.keys(porP).length ? `<h2>Cuentas por pagar</h2><div class="list">${Object.entries(porP).map(([k, v]) => `<div class="item" style="cursor:default">${av(jn(k) || '?')}<div class="tx"><b>${esc(jn(k) || 'Sin nombre')}</b><span>Se le debe ${money(v)}</span></div><button class="sm pri" data-rb="${esc(k)}">Reembolsar</button></div>`).join('')}</div>` : ''}
      <button class="pri" id="ng" style="margin:6px 0 12px">${ic('plus')} Gasto de directiva</button>
      ${g.length ? `<div class="list">${g.map(m => movItem(m)).join('')}</div>` : empty('cash', 'No hay gastos de directiva en este período.')}`;
    $('#ng').onclick = () => editMov(null, 'out', 'general', {cat:'Gastos de directiva'});
    $$('[data-rb]', C).forEach(b => b.onclick = () => { const k = b.dataset.rb, l = deudas.filter(x => (x.pagadoPor || '') === k), tot = l.reduce((s, x) => s + +x.monto, 0);
      confirmar(`¿Reembolsar ${money(tot)} a ${jn(k) || 'esta persona'}?`, () => { l.forEach(x => { D.caja[x.id].reemb = 'hecho'; D.caja[x.id].freemb = hoy(); }); save(); toast('Reembolso registrado'); render(); }, 'Reembolsar'); });
  } else {
    const P = D.cfg.presu || {}, m = fC === 'todo' ? hoy().slice(0, 7) : fC, cats = CAT.general.out;
    const gm = {}; vals(D.caja).filter(x => fondo(x) === 'general' && x.tipo === 'out' && x.fecha.startsWith(m)).forEach(x => gm[x.cat] = (gm[x.cat] || 0) + +x.monto);
    const tp = cats.reduce((s, c) => s + (+P[c] || 0), 0), tg = cats.reduce((s, c) => s + (gm[c] || 0), 0);
    C.innerHTML = `<p class="small mute">Presupuesto mensual de gastos de la caja general · ${mesTxt(m)}</p>
      ${tp ? `<div class="card">${[...cats.filter(c => P[c] || gm[c]), 'TOTAL'].map(c => { const p = c === 'TOTAL' ? tp : +P[c] || 0, g = c === 'TOTAL' ? tg : gm[c] || 0, pc = p ? Math.min(100, g / p * 100) : 100; return `<div style="margin:10px 0"><div class="row" style="justify-content:space-between"><span>${c === 'TOTAL' ? '<b>Total</b>' : esc(c)}</span><span class="small">${money(g)} de ${money(p)}</span></div><div class="bar"><i style="width:${pc}%;background:${g > p ? 'var(--bad)' : pc > 80 ? 'var(--warn)' : 'var(--ok)'}"></i></div></div>`; }).join('')}</div>` : empty('chart', 'Aún no hay presupuesto. Define cuánto pueden gastar al mes en cada categoría.')}
      <button class="pri" id="ep">Editar presupuesto</button>`;
    $('#ep').onclick = () => form('Presupuesto mensual', cats.map(c => ({k:c, label:c, type:'number', half:true})), P, o => { D.cfg.presu = Object.fromEntries(Object.entries(o).filter(([, v]) => +v > 0)); });
  }
  $$('[data-m]', V).forEach(b => b.onclick = () => editMov(b.dataset.m));
};
function editMov(id, tipo, f = 'general', pre = {}){
  const m = id ? D.caja[id] : {tipo, fondo:f, fecha:hoy(), cat:CAT[f][tipo][0], reemb:'', ...pre};
  const F = fondo(m), out = m.tipo === 'out';
  const dir = [...new Set(Object.values(D.directiva))].filter(k => D.jovenes[k]);
  const pers = [...dir, ...J().map(j => j.id).filter(k => !dir.includes(k))].map(k => [k, jn(k) + (dir.includes(k) ? ' (directiva)' : '')]);
  form(id ? 'Editar movimiento' : (out ? 'Nuevo gasto' : 'Nuevo ingreso') + ' · ' + FONDOS[F], [
    {k:'monto', label:'Monto', type:'number', req:true, half:true},
    {k:'fecha', label:'Fecha', type:'date', req:true, half:true},
    {k:'fondo', label:'Fondo', type:'select', opts:Object.entries(FONDOS), half:true},
    {k:'cat', label:'Categoría', type:'select', opts:[...CAT.general[m.tipo], ...CAT.misiones[m.tipo]], half:true},
    {k:'desc', label:'Descripción', ph:out ? 'Ej.: Pasajes para la convención' : 'Ej.: Venta de empanadas'},
    ...(out ? [
      {k:'pagadoPor', label:'¿Quién hizo el gasto?', type:'select', opts:[['', '— Tesorería —'], ...pers]},
      {k:'reemb', label:'¿Cómo se pagó?', type:'select', opts:[['', 'De la caja'], ['pendiente', 'Lo pagó de su bolsillo: por reembolsar'], ['hecho', 'Ya se le reembolsó']]},
      {k:'comp', label:'N.º de factura o comprobante', half:true},
      {k:'aprob', label:'Aprobado por', half:true}
    ] : [
      {k:'joven', label:'¿Quién lo dio? (opcional)', type:'select', opts:[['', '— General / anónimo —'], ...J().map(j => [j.id, j.nombre])]},
      {k:'resp', label:'Recibido por'}
    ])
  ], m, o => {
    if(!(o.monto > 0)){ toast('El monto debe ser mayor que cero'); return; }
    if(CAT.misiones[m.tipo].includes(o.cat)) o.fondo = 'misiones'; else if(o.fondo === 'misiones' && CAT.general[m.tipo].includes(o.cat)) o.cat = CAT.misiones[m.tipo][0];
    if(o.reemb === 'hecho' && !m.freemb) o.freemb = hoy();
    const k = id || uid(); D.caja[k] = {...(D.caja[k] || {}), ...o, tipo:m.tipo};
  }, id ? () => delete D.caja[id] : null);
}

/* Ofrendas misioneras */
VIEWS.misiones = V => {
  const m = hoy().slice(0, 7), ms = movs('misiones');
  const mesIn = ms.filter(x => x.tipo === 'in' && x.fecha.startsWith(m)).reduce((s, x) => s + +x.monto, 0);
  const anio = ms.filter(x => x.tipo === 'in' && x.fecha.startsWith(m.slice(0, 4))).reduce((s, x) => s + +x.monto, 0);
  const env = ms.filter(x => x.tipo === 'out' && x.fecha.startsWith(m.slice(0, 4))).reduce((s, x) => s + +x.monto, 0);
  const meta = +D.cfg.metaMis || 0, metaA = +D.cfg.metaMisA || 0, prom = D.promesas || {};
  const dio = k => ms.filter(x => x.tipo === 'in' && x.joven === k && x.fecha.startsWith(m)).reduce((s, x) => s + +x.monto, 0);
  const pj = J().filter(j => +prom[j.id] > 0);
  const recientes = [...ms].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 15);
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button>
  <h1 style="margin-top:12px">Ofrendas misioneras</h1>
  <div class="card" style="background:linear-gradient(135deg,#0e7490,#0284c7);color:#fff;border:0"><span style="opacity:.85">Fondo misionero</span><b style="display:block;font-size:30px">${money(saldo('misiones'))}</b><span class="small" style="opacity:.85">Recogido en ${m.slice(0, 4)}: ${money(anio)} · Enviado: ${money(env)}</span></div>
  ${meta ? `<div class="card"><div class="row" style="justify-content:space-between"><b>Meta de ${MES[+m.slice(5) - 1]}</b><span>${money(mesIn)} de ${money(meta)}</span></div><div class="bar" style="margin-top:8px;height:12px"><i style="width:${Math.min(100, mesIn / meta * 100)}%;background:var(--ok)"></i></div>${metaA ? `<div class="row" style="justify-content:space-between;margin-top:12px"><b>Meta del año</b><span>${money(anio)} de ${money(metaA)}</span></div><div class="bar" style="margin-top:8px;height:12px"><i style="width:${Math.min(100, anio / metaA * 100)}%"></i></div>` : ''}</div>` : ''}
  <div class="row" style="margin-bottom:12px"><button class="pri" id="ap">${ic('plus')} Registrar ofrenda</button><button id="en">Envío a misiones</button><button id="mt">Metas y promesas</button><button id="rp">${ic('share')} Reporte</button></div>
  ${pj.length ? `<h2>Promesas de fe de ${MES[+m.slice(5) - 1]}</h2><div class="list">${pj.map(j => { const d = dio(j.id), p = +prom[j.id]; return `<div class="item" data-ap="${j.id}">${av(j.nombre)}<div class="tx"><b>${esc(j.nombre)}</b><span>Promesa ${money(p)} · ha dado ${money(d)}</span><div class="bar" style="margin-top:4px"><i style="width:${Math.min(100, d / p * 100)}%;background:${d >= p ? 'var(--ok)' : 'var(--pri2)'}"></i></div></div>${d >= p ? '<span class="pill ok">Cumplida</span>' : '<span class="pill warn">Pendiente</span>'}</div>`; }).join('')}</div>` : ''}
  <h2>Movimientos recientes</h2>
  ${recientes.length ? `<div class="list">${recientes.map(x => movItem(x)).join('')}</div>` : empty('star', 'Aún no hay ofrendas misioneras. Regístralas aquí o en la asistencia de cada culto.')}`;
  $('#ap').onclick = () => editMov(null, 'in', 'misiones');
  $('#en').onclick = () => editMov(null, 'out', 'misiones');
  $$('[data-ap]', V).forEach(b => b.onclick = () => editMov(null, 'in', 'misiones', {cat:'Promesa misionera', joven:b.dataset.ap}));
  $$('[data-m]', V).forEach(b => b.onclick = () => editMov(b.dataset.m));
  $('#mt').onclick = () => {
    const js = J().filter(j => j.estado !== 'Inactivo');
    form('Metas y promesas misioneras', [
      {k:'metaMis', label:'Meta mensual', type:'number', half:true}, {k:'metaMisA', label:'Meta anual', type:'number', half:true},
      ...js.map(j => ({k:'p_' + j.id, label:'Promesa mensual de ' + j.nombre, type:'number', half:true}))
    ], {metaMis:D.cfg.metaMis || '', metaMisA:D.cfg.metaMisA || '', ...Object.fromEntries(Object.entries(prom).map(([k, v]) => ['p_' + k, v]))}, o => {
      D.cfg.metaMis = +o.metaMis || 0; D.cfg.metaMisA = +o.metaMisA || 0;
      D.promesas = Object.fromEntries(js.map(j => [j.id, +o['p_' + j.id] || 0]).filter(([, v]) => v > 0));
    });
  };
  $('#rp').onclick = () => compartir('Reporte misionero', `*${D.cfg.grupo}* — Ofrendas misioneras 🌎\n🗓️ ${mesTxt(m)}\n\nRecogido este mes: ${money(mesIn)}${meta ? ` de ${money(meta)} (${Math.round(mesIn / meta * 100)}%)` : ''}\nRecogido en ${m.slice(0, 4)}: ${money(anio)}${metaA ? ` de ${money(metaA)}` : ''}\nEnviado a misiones en ${m.slice(0, 4)}: ${money(env)}\n\n💰 *Fondo misionero: ${money(saldo('misiones'))}*${pj.length ? `\n\nPromesas cumplidas este mes: ${pj.filter(j => dio(j.id) >= +prom[j.id]).length} de ${pj.length}` : ''}\n\n«Id por todo el mundo y predicad el evangelio a toda criatura» (Marcos 16:15) 🙏`);
};

/* Directiva, actas */
VIEWS.directiva = V => {
  const acts = vals(D.actas).sort((a, b) => b.fecha.localeCompare(a.fecha));
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button>
  <h1 style="margin-top:12px">Directiva</h1>
  <div class="list">${D.cfg.cargos.map(c => { const k = D.directiva[c], j = D.jovenes[k]; return `<div class="item" data-c="${esc(c)}">${j ? av(j.nombre) : `<span class="av" style="background:var(--line);color:var(--mute)">?</span>`}<div class="tx"><b>${j ? esc(j.nombre) : '<span class="mute">Sin asignar</span>'}</b><span>${esc(c)}</span></div>${j?.tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(j.tel)}">${ic('wa')}</a>` : ''}</div>`; }).join('')}</div>
  <div class="row" style="margin-bottom:6px"><button id="sd">${ic('share')} Compartir directiva</button></div>
  <h2>Actas de reuniones</h2>
  <button class="pri" id="na">${ic('plus')} Nueva acta</button>
  ${acts.length ? `<div class="list" style="margin-top:12px">${acts.map(a => `<div class="item" data-a="${a.id}">${ic('doc')}<div class="tx"><b>${esc(a.titulo || 'Reunión de directiva')}</b><span>${fFecha(a.fecha)} · ${(a.acuerdos || '').split('\n').filter(Boolean).length} acuerdos</span></div></div>`).join('')}</div>` : empty('doc', 'Aún no hay actas.')}`;
  $$('[data-c]', V).forEach(b => b.onclick = () => form(b.dataset.c, [{k:'j', label:'¿Quién ocupa el cargo?', type:'select', opts:[['', '— Sin asignar —'], ...J().map(j => [j.id, j.nombre])]}], {j:D.directiva[b.dataset.c] || ''}, o => { if(o.j) D.directiva[b.dataset.c] = o.j; else delete D.directiva[b.dataset.c]; }));
  $('#sd').onclick = () => compartir('Directiva', `*Directiva de ${D.cfg.grupo}*${D.cfg.iglesia ? '\n' + D.cfg.iglesia : ''}\n\n` + D.cfg.cargos.filter(c => D.directiva[c]).map(c => `• ${c}: ${jn(D.directiva[c])}`).join('\n'));
  $('#na').onclick = () => editActa();
  $$('[data-a]', V).forEach(b => b.onclick = () => verActa(b.dataset.a));
};
function editActa(id){
  const a = id ? D.actas[id] : {fecha:hoy(), titulo:'Reunión de directiva', asist:Object.values(D.directiva)};
  const dirIds = [...new Set([...Object.values(D.directiva), ...(a.asist || [])])].filter(k => D.jovenes[k]);
  const opts = (dirIds.length ? dirIds : J().map(j => j.id)).map(k => [k, jn(k)]);
  form(id ? 'Editar acta' : 'Nueva acta', [
    {k:'titulo', label:'Título', req:true},
    {k:'fecha', label:'Fecha', type:'date', req:true},
    {k:'asist', label:'Asistentes', type:'multi', opts},
    {k:'temas', label:'Temas tratados', type:'textarea', ph:'Un tema por línea'},
    {k:'acuerdos', label:'Acuerdos', type:'textarea', ph:'Un acuerdo por línea'},
    {k:'mkTareas', label:'Crear una tarea por cada acuerdo nuevo', type:'bool', def:!id}
  ], a, o => {
    const k = id || uid(); const prev = (D.actas[k]?.acuerdos || '').split('\n').map(s => s.trim());
    if(o.mkTareas) (o.acuerdos || '').split('\n').map(s => s.trim()).filter(s => s && !prev.includes(s)).forEach(s => D.tareas[uid()] = {txt:s, resp:'', fecha:'', hecho:false, acta:k});
    delete o.mkTareas; D.actas[k] = {...(D.actas[k] || {}), ...o};
  }, id ? () => delete D.actas[id] : null);
}
function actaTexto(a){
  const ls = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
  return `*ACTA — ${a.titulo}*\n${D.cfg.grupo}${D.cfg.iglesia ? ' · ' + D.cfg.iglesia : ''}\n📅 ${fFecha(a.fecha)} ${pd(a.fecha).getFullYear()}\n\n*Asistentes:* ${(a.asist || []).map(jn).filter(Boolean).join(', ') || '—'}\n\n*Temas tratados:*\n${ls(a.temas).map((x, i) => `${i + 1}. ${x}`).join('\n') || '—'}\n\n*Acuerdos:*\n${ls(a.acuerdos).map((x, i) => `${i + 1}. ${x}`).join('\n') || '—'}`;
}
function verActa(id){
  const a = D.actas[id];
  sheet(`<h2>${esc(a.titulo)}</h2><pre class="share">${esc(actaTexto(a))}</pre><div class="row end" style="margin-top:12px"><button data-e>Editar</button><button data-p>Imprimir</button><button class="pri" data-s>${ic('share')} Compartir</button></div>`, el => {
    $('[data-e]', el).onclick = () => editActa(id);
    $('[data-s]', el).onclick = () => compartir('Acta', actaTexto(a));
    $('[data-p]', el).onclick = () => imprimir(a.titulo, actaTexto(a));
  });
}
function imprimir(t, txt){
  if(ART){ compartir(t, txt); return; }
  const w = window.open('', '_blank'); if(!w){ toast('Permite las ventanas emergentes para imprimir'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(t)}</title><body style="font:15px/1.6 system-ui;max-width:700px;margin:40px auto;padding:0 20px;white-space:pre-wrap">${esc(txt).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')}<script>onload=()=>print()<\/script>`);
  w.document.close();
}

/* Tareas */
function taskRow(t){
  const late = t.fecha && t.fecha < hoy() && !t.hecho;
  return `<div class="task ${t.hecho ? 'done' : ''}"><input type="checkbox" data-tk="${t.id}" ${t.hecho ? 'checked' : ''} aria-label="Hecha"><div class="t" data-te="${t.id}">${esc(t.txt)}<div class="small mute">${[t.resp ? jn(t.resp) || t.resp : '', t.fecha ? (late ? '<span style="color:var(--bad)">vencida ' + fCorta(t.fecha) + '</span>' : 'para el ' + fCorta(t.fecha)) : ''].filter(Boolean).join(' · ')}</div></div></div>`;
}
function bindTasks(V){
  $$('[data-tk]', V).forEach(c => c.onchange = () => { D.tareas[c.dataset.tk].hecho = c.checked; save(); setTimeout(render, 250); });
  $$('[data-te]', V).forEach(c => c.onclick = () => editTarea(c.dataset.te));
}
function editTarea(id){
  const t = id ? D.tareas[id] : {hecho:false};
  form(id ? 'Editar tarea' : 'Nueva tarea', [
    {k:'txt', label:'¿Qué hay que hacer?', req:true},
    {k:'resp', label:'Responsable', type:'select', opts:[['', '— Nadie todavía —'], ...J().map(j => [j.id, j.nombre])], half:true},
    {k:'fecha', label:'Fecha límite', type:'date', half:true}
  ], t, o => { const k = id || uid(); D.tareas[k] = {...(D.tareas[k] || {hecho:false}), ...o}; }, id ? () => delete D.tareas[id] : null);
}
VIEWS.tareas = V => {
  const p = tareasPend(), h = vals(D.tareas).filter(t => t.hecho).reverse();
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button><h1 style="margin-top:12px">Tareas</h1>
  ${p.length ? `<div class="list">${p.map(taskRow).join('')}</div>` : empty('tasks', '¡Todo al día! No hay tareas pendientes.')}
  ${p.length ? `<button id="rec" style="margin-bottom:12px">${ic('share')} Enviar recordatorio de tareas</button>` : ''}
  ${h.length ? `<details><summary class="mute">Hechas (${h.length})</summary><div class="list" style="margin-top:8px">${h.map(taskRow).join('')}</div></details>` : ''}`;
  bindTasks(V); fab(() => editTarea());
  const r = $('#rec'); if(r) r.onclick = () => compartir('Tareas pendientes', `*${D.cfg.grupo}* — Tareas pendientes de la directiva\n\n` + p.map(t => `☐ ${t.txt}${t.resp ? ' — ' + (jn(t.resp) || t.resp) : ''}${t.fecha ? ' (para el ' + fCorta(t.fecha) + ')' : ''}`).join('\n'));
};


/* Ajustes */
function editCfg(){
  form('Mi grupo', [
    {k:'grupo', label:'Nombre del grupo de jóvenes', req:true, ph:'Ej.: Jóvenes Embajadores de Cristo'},
    {k:'iglesia', label:'Iglesia', ph:'Ej.: Iglesia Pentecostal Unida, sede central'},
    {k:'moneda', label:'Símbolo de moneda', half:true},
    {k:'faltas', label:'Avisar después de … faltas seguidas', type:'number', half:true},
    {k:'roles', label:'Orden de culto (turnos, separados por coma)'},
    ...[0, 1, 2, 3, 4].map(i => ({k:'ts' + i, label:`Culto del ${i + 1}.º sábado (vacío = sin culto)`, def:(D.cfg.tiposSab || [])[i] || ''})),
    {k:'ministerios', label:'Ministerios (separados por coma)'},
    {k:'cargos', label:'Cargos de la directiva (separados por coma)'}
  ], {...D.cfg, roles:D.cfg.roles.join(', '), ministerios:D.cfg.ministerios.join(', '), cargos:D.cfg.cargos.join(', ')}, o => {
    const sp = s => [...new Set(String(s).split(',').map(x => x.trim()).filter(Boolean))];
    const ts = [0, 1, 2, 3, 4].map(i => { const x = o['ts' + i]; delete o['ts' + i]; return x; });
    Object.assign(D.cfg, o, {tiposSab:ts, faltas:Math.max(1, +o.faltas || 3), roles:sp(o.roles), ministerios:sp(o.ministerios), cargos:sp(o.cargos)});
  });
}
VIEWS.ajustes = V => {
  const n = JSON.stringify(D).length;
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button><h1 style="margin-top:12px">Ajustes</h1>
  <div class="card"><dl class="kv"><dt>Grupo</dt><dd>${esc(D.cfg.grupo)}</dd><dt>Iglesia</dt><dd>${esc(D.cfg.iglesia || '—')}</dd><dt>Orden de culto</dt><dd>${esc(D.cfg.roles.join(', '))}</dd><dt>Sábados</dt><dd>${(D.cfg.tiposSab || []).map((x, i) => `${i + 1}.º ${esc(x || 'sin culto')}`).join('<br>')}</dd><dt>Ministerios</dt><dd>${esc(D.cfg.ministerios.join(', '))}</dd><dt>Cargos</dt><dd>${esc(D.cfg.cargos.join(', '))}</dd></dl><button style="margin-top:12px" id="cf">${ic('gear')} Editar</button></div>
  <h2 id="compartir">Compartir entre celulares</h2>
  ${vistaSync()}
  <h2>Respaldo</h2>
  <div class="card"><p class="small" style="margin-top:0">${enLinea() ? 'Tus datos están en línea y en este celular' : 'Tus datos viven solo en este dispositivo'} (${Math.ceil(n / 1024)} KB). Descarga un respaldo cada semana y guárdalo en Drive o envíatelo por WhatsApp. Con el mismo archivo puedes pasar todo al celular de otro miembro de la directiva.</p>
  <p class="small mute">Último respaldo: ${LS.get('dj.bk') ? fFecha(LS.get('dj.bk')) : 'nunca'}</p>
  <div class="row"><button class="pri" id="ex">Descargar respaldo</button><label class="btn">Restaurar respaldo<input type="file" id="im" accept=".json,application/json" hidden></label></div></div>
  <h2>Zona de peligro</h2>
  <div class="card"><button class="bad" id="rs">Borrar todos los datos</button></div>`;
  $('#cf').onclick = editCfg; bindSync(V);
  $('#ex').onclick = async () => {
    const name = `directiva-joven-${hoy()}.json`, blob = new Blob([JSON.stringify({app:'directiva-joven', v:1, fecha:hoy(), datos:D}, null, 1)], {type:'application/json'});
    const file = new File([blob], name, {type:'application/json'});
    if(ART){ if(await descargar(name, blob)){ LS.set('dj.bk', hoy()); render(); } return; }
    if(navigator.canShare && navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file], title:'Respaldo Administración juvenil'}); LS.set('dj.bk', hoy()); render(); return; }catch(e){ if(e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); LS.set('dj.bk', hoy()); setTimeout(render, 300);
  };
  $('#im').onchange = async e => {
    const f = e.target.files[0]; if(!f) return;
    try{ const o = JSON.parse(await f.text()), d = o.datos || o; if(!d.cfg || !d.jovenes) throw 0;
      confirmar(enLinea() ? '¿Reemplazar los datos de TODA la directiva con este respaldo?' : '¿Reemplazar los datos actuales con el respaldo?', () => { D = Object.assign(DEF(), d); D.cfg = Object.assign(DEF().cfg, d.cfg); save(); toast('Respaldo restaurado'); go('inicio'); }, 'Restaurar');
    }catch(err){ toast('El archivo no es un respaldo válido'); }
  };
  $('#rs').onclick = () => confirmar(enLinea() ? '¿Borrar todos los datos de la directiva? Se borrarán en todos los celulares conectados.' : '¿Borrar todos los datos de este dispositivo?', () => { D = DEF(); save(); go('inicio'); });
};

/* Datos de ejemplo */
function demo(){
  const nombres = ['Andrés Gómez','Valentina Ruiz','Samuel Ortiz','Daniela Castro','Juan David Pérez','Mariana López','Santiago Rojas','Isabella Moreno','Esteban Vargas','Laura Jiménez','Felipe Herrera','Sara Medina','Camilo Torres','Natalia Ríos','Mateo Salazar','Gabriela Peña'];
  const t = new Date(), ids = [];
  D = DEF(); D.cfg.ordenV = 1; D.cfg.grupo = 'Jóvenes Embajadores'; D.cfg.iglesia = 'Iglesia de ejemplo';
  nombres.forEach((n, i) => {
    const id = uid() + i; ids.push(id);
    const nac = new Date(t.getFullYear() - 15 - (i % 10), (t.getMonth() + (i === 2 ? 0 : i)) % 12, i === 2 ? Math.min(28, t.getDate() + 2) : 3 + i);
    D.jovenes[id] = {nombre:n, tel:'+57 300 000 00' + String(i).padStart(2, '0'), nac:iso(nac), estado:i > 13 ? 'Nuevo' : i === 11 ? 'Inactivo' : 'Activo', bautizado:i % 3 !== 0, espiritu:i % 3 !== 0 && i % 2 === 0, servidor:i < 10 && i !== 4, alta:iso(new Date(t.getFullYear() - 1, 0, 10)),
      ministerios:[D.cfg.ministerios[i % 6]], roles:D.cfg.roles.filter((_, k) => (i + k) % 3 === 0)};
  });
  for(let w = 8; w >= 1; w--){
    const d = new Date(t); d.setDate(d.getDate() - ((d.getDay() + 1) % 7) - (w - 1) * 7); if(d > t) continue;
    const pres = ids.filter((_, i) => i !== 11 && !(i === 4 && w <= 4) && ((i + w) % 5 !== 0));
    const id = uid() + w; D.reuniones[id] = {fecha:iso(d), tipo:'Culto de jóvenes', tema:['Firmes en la fe','El Dios único','Jóvenes de oración','La santidad','Nacer del agua y del Espíritu','El fruto del Espíritu','Ser luz','Fieles en lo poco'][w - 1], predica:nombres[w], presentes:pres, visitas:w % 3, ofrenda:40 + w * 5};
    D.reuniones[id].tipo = tipoSab(iso(d)) || 'Culto especial'; if(semanaMes(iso(d)) === 1) D.reuniones[id].ofMis = 60 + w * 4;
    syncOfr(id);
  }
  D.caja[uid()] = {fecha:hoy(), tipo:'out', monto:35, cat:'Refrigerio', desc:'Refrigerio vigilia'};
  D.caja[uid()] = {fecha:hoy(), tipo:'out', monto:60, cat:'Gastos de directiva', desc:'Pasajes reunión de líderes', pagadoPor:ids[0], reemb:'pendiente', comp:'0012'};
  D.caja[uid()] = {fecha:hoy(), tipo:'out', monto:25, cat:'Gastos de directiva', desc:'Papelería para actas', pagadoPor:ids[3], comp:'A-88'};
  D.cfg.metaMis = 200; D.cfg.metaMisA = 2400; D.promesas = {[ids[0]]:20, [ids[1]]:15, [ids[5]]:10, [ids[6]]:20};
  D.caja[uid()] = {fecha:hoy(), tipo:'in', monto:20, cat:'Promesa misionera', fondo:'misiones', desc:'Promesa de fe', joven:ids[0]};
  D.caja[uid()] = {fecha:hoy(), tipo:'in', monto:5, cat:'Promesa misionera', fondo:'misiones', desc:'Promesa de fe', joven:ids[1]};
  D.caja[uid()] = {fecha:iso(new Date(t.getFullYear(), t.getMonth() - 1, 15)), tipo:'out', monto:150, cat:'Envío a misiones', fondo:'misiones', desc:'Envío a la obra misionera'};
  D.caja[uid()] = {fecha:iso(new Date(t.getFullYear(), t.getMonth() - 1, 8)), tipo:'in', monto:310, cat:'Ofrenda misionera', fondo:'misiones', desc:'Domingo misionero'};
  D.caja[uid()] = {fecha:hoy(), tipo:'in', monto:120, cat:'Venta / pro-fondos', desc:'Venta de empanadas'};
  D.directiva = {'Presidente':ids[0], 'Vicepresidente':ids[1], 'Secretario(a)':ids[3], 'Tesorero(a)':ids[5], 'Vocal':ids[6]};
  const n2 = new Date(t); n2.setDate(t.getDate() + 6);
  D.eventos[uid()] = {fecha:iso(n2), hora:'20:00', titulo:'Vigilia de jóvenes', tipo:'Vigilia', lugar:'Templo', resp:nombres[0], roles:{'Dirige':ids[0], 'Himno':ids[1], 'Predica':ids[6]}, desc:'Traer Biblia y cobija.'};
  sabados(iso(new Date(t.getFullYear(), t.getMonth(), 1)), iso(new Date(t.getFullYear(), t.getMonth() + 1, 0))).forEach((f, i) => { const tp = tipoSab(f); if(!tp) return;
    D.eventos[uid()] = {fecha:f, hora:'19:00', titulo:tp, tipo:tp, lugar:'', roles:Object.fromEntries(D.cfg.roles.map((r, k) => [r, /predic/i.test(r) && i === 1 ? 'Pastor Daniel Mora (invitado)' : ids[(i * 3 + k) % 10]]))};
    D.aseo[uid()] = {fecha:f, personas:[ids[(i * 2) % 14], ids[(i * 2 + 1) % 14]], hecho:f < hoy()}; });
  const a1 = t.getFullYear() + 1;
  D.eventos[uid()] = {fecha:`${a1}-01-01`, sinDia:true, titulo:'Salida evangelística en las calles', tipo:'Salida evangelística', aviso:15, resp:nombres[2], lugar:'Centro de la ciudad', desc:'Llevar folletos y Biblias. Ensayar coros y testimonios.', roles:{}};
  D.eventos[uid()] = {fecha:`${a1}-02-14`, hora:'18:00', titulo:'Programa: El noviazgo cristiano', tipo:'Programa especial', aviso:30, resp:nombres[1], lugar:'Templo', desc:'Invitar a un pastor para la enseñanza. Preparar dramatización.', roles:{}};
  D.eventos[uid()] = {fecha:iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 5)), hora:'08:00', titulo:'Ayuno de jóvenes', tipo:'Ayuno', aviso:7, lugar:'Templo', roles:{}};
  D.visitas[uid()] = {tipo:'Joven nuevo', nombre:nombres[14], jovenId:ids[14], fecha:hoy(), encargado:nombres[0], notas:'Vino invitado por Samuel. Quiere bautizarse.', estado:'Hecho'};
  D.visitas[uid()] = {tipo:'Visita en casa', nombre:nombres[11], jovenId:ids[11], fecha:hoy(), encargado:nombres[1], notas:'Ha faltado varias semanas. Orar por su familia.', estado:'Pendiente'};
  ids.forEach((id, i) => { const j = D.jovenes[id]; if(!j.bautizado){ j.pasoS = SPASOS[i % SPASOS.length]; j.invito = nombres[(i + 1) % 6]; j.servidor = false; j.dir = 'Barrio Centro, calle ' + (10 + i); } });
  D.visitas[uid()] = {tipo:'Simpatizante', nombre:nombres[3], jovenId:ids[3], fecha:iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 2)), hora:'16:00', dir:'Barrio Centro, calle 13', encargado:nombres[0] + ' y ' + nombres[1], notas:'Llevar una Biblia de regalo.', estado:'Pendiente'};
  D.visitas[uid()] = {tipo:'Joven nuevo', nombre:nombres[15], jovenId:ids[15], fecha:iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 9)), hora:'17:30', encargado:nombres[5], estado:'Pendiente'};
  const tn = new Date(Date.now() - 2 * 864e5).toISOString();
  D.sugerencias[uid()] = {tipo:'Propuesta de actividad', titulo:'Paseo de integración en enero', texto:'Propongo un paseo al río con los jóvenes nuevos y simpatizantes, para que se integren.', estado:'En revisión', autor:nombres[1].split(' ')[0], cargo:'Vicepresidente', t:tn, coms:[{autor:nombres[5].split(' ')[0], cargo:'Tesorero(a)', t:new Date().toISOString(), txt:'Me parece bien. Podemos hacer una venta de empanadas para el transporte.'}]};
  D.sugerencias[uid()] = {tipo:'Novedad', titulo:'Dos jóvenes nuevos llegaron el sábado', texto:'Vinieron invitados por Samuel. Hay que programarles visita.', estado:'Nueva', autor:nombres[3].split(' ')[0], cargo:'Secretario(a)', t:new Date().toISOString(), coms:[]};
  const ac = uid(); D.actas[ac] = {fecha:hoy(), titulo:'Reunión de directiva', asist:[ids[0], ids[1], ids[3], ids[5]], temas:'Planeación de la vigilia\nVisitas a jóvenes alejados', acuerdos:'Comprar refrigerio para la vigilia\nVisitar a Sara Medina esta semana'};
  D.tareas[uid()] = {txt:'Comprar refrigerio para la vigilia', resp:ids[5], fecha:iso(n2), hecho:false, acta:ac};
  D.tareas[uid()] = {txt:'Visitar a Sara Medina esta semana', resp:ids[0], fecha:iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 3)), hecho:false, acta:ac};
  save(); toast(enLinea() ? 'Datos de ejemplo cargados (se ven en todos los celulares). Puedes borrarlos en Ajustes.' : 'Datos de ejemplo cargados. Puedes borrarlos en Ajustes.'); render();
}

/* ---------- Sincronización entre celulares (Firebase) ----------
   Cada grupo es una cuenta (código@directiva-joven.app) con contraseña compartida por la directiva.
   Datos en grupos/{código}/d/{clave}: un documento por registro. Gana el último cambio. */
const FB_CONFIG = {apiKey:'AIzaSyAucjHv-RrruCv4BvCUPvW_gfkdqalh0_A', authDomain:'directiva-joven-1667.firebaseapp.com', projectId:'directiva-joven-1667', storageBucket:'directiva-joven-1667.firebasestorage.app', messagingSenderId:'3511411168', appId:'1:3511411168:web:d102668bafc843787d4b85'};
const EMU = LS.get('dj.emu') === '1';
const FBC = EMU ? {apiKey:'demo-key', authDomain:'localhost', projectId:'demo-dj', appId:'demo'} : FB_CONFIG;
const DOMINIO = '@directiva-joven.app';
const COLS = ['jovenes','reuniones','eventos','caja','actas','tareas','visitas','aseo','semanas','sugerencias','cambios','chat','pres'], SING = ['cfg','directiva','promesas'];
const SY = {fb:null, auth:null, db:null, gid:null, unsub:null, estado:'off', snap:{}, t:null, pend:false, adb:null, aready:false, q:{}, ro:false};
const enLinea = () => SY.aready || !!syncInfo();
try{ SY.snap = JSON.parse(LS.get('dj.snap') || '{}'); }catch(e){}
const syncInfo = () => { try{ return JSON.parse(LS.get('dj.sync') || 'null'); }catch(e){ return null; } };
const limpio = x => JSON.parse(JSON.stringify(x ?? null));
function mapa(){
  const m = {};
  COLS.forEach(c => Object.entries(D[c] || {}).forEach(([id, x]) => m[c + '~' + id] = JSON.stringify(x)));
  SING.forEach(k => { if(D[k] != null) m[k] = JSON.stringify(D[k]); });
  return m;
}
function aplicar(k, x){
  const i = k.indexOf('~');
  if(i < 0){ if(SING.includes(k)){ if(x == null) D[k] = DEF()[k]; else D[k] = k === 'cfg' ? Object.assign(DEF().cfg, x) : x; if(LOGSNAP) LOGSNAP[k] = JSON.stringify(D[k]); } return; }
  const c = k.slice(0, i), id = k.slice(i + 1); if(!COLS.includes(c)) return;
  D[c] = D[c] || {}; if(x == null) delete D[c][id]; else D[c][id] = c === 'jovenes' ? normJ(x) : x;
  if(c === 'cambios'){ if(x && x.dev !== DEV && x.t > VISTO0) avisoCambio(x); return; }
  if(c === 'chat'){ if(x && x.dev !== DEV && x.t > VISTO0 && route().r !== 'chat') avisoChat(x); return; }
  if(c === 'pres') return;
  if(LOGSNAP){ if(x == null) delete LOGSNAP[k]; else LOGSNAP[k] = JSON.stringify(D[c][id]); }
}
const guardaSnap = () => { try{ localStorage.setItem('dj.snap', JSON.stringify(SY.snap)); }catch(e){} };
function syncLater(){ if(!SY.gid && !SY.aready) return; clearTimeout(SY.t); SY.t = setTimeout(syncPush, 350); }
function artWrite(k, v){
  const r = SY.adb.doc('d/' + k), por = quienYo();
  SY.q[k] = (SY.q[k] || Promise.resolve()).then(() => v == null ? r.delete() : r.set({x:JSON.parse(v), _por:por}))
    .catch(e => { console.warn(e); estadoSync('error'); if(e && e.code === 'invalid_argument' && !SY.ro){ SY.ro = true; toast('Solo puedes ver los datos: pide acceso de Colaborador para editar.'); } });
}
async function syncPush(){
  if(SY.adb){
    if(!SY.aready) return;
    const m = mapa(), ch = [];
    for(const k in m) if(SY.snap[k] !== m[k]) ch.push([k, m[k]]);
    for(const k in SY.snap) if(!(k in m)) ch.push([k, null]);
    ch.forEach(([k, v]) => { artWrite(k, v); if(v == null) delete SY.snap[k]; else SY.snap[k] = v; });
    if(ch.length) guardaSnap();
    return;
  }
  if(!SY.db || !SY.gid) return;
  const m = mapa(), ch = [];
  for(const k in m) if(SY.snap[k] !== m[k]) ch.push([k, m[k]]);
  for(const k in SY.snap) if(!(k in m)) ch.push([k, null]);
  if(!ch.length) return;
  const {writeBatch, doc, serverTimestamp} = SY.fb, por = quienYo();
  for(let i = 0; i < ch.length; i += 400){
    const b = writeBatch(SY.db);
    ch.slice(i, i + 400).forEach(([k, v]) => { const r = doc(SY.db, 'grupos', SY.gid, 'd', k); if(v == null) b.delete(r); else b.set(r, {x:JSON.parse(v), _t:serverTimestamp(), _por:por}); });
    b.commit().catch(e => { console.warn(e); estadoSync('error'); });
  }
  ch.forEach(([k, v]) => { if(v == null) delete SY.snap[k]; else SY.snap[k] = v; });
  guardaSnap();
}
function estadoSync(s){ SY.estado = s; const el = $('#sdot'); if(el){ el.className = 'sdot ' + s; el.title = {ok:'Sincronizado', pend:'Guardando cambios…', offline:'Sin conexión: se sincroniza al volver', error:'Error de sincronización', login:'Vuelve a entrar al grupo'}[s] || ''; } const t = $('#syTxt'); if(t) t.textContent = el ? el.title : ''; }
async function cargarFB(){
  if(SY.fb) return true;
  if(!FBC) return false;
  SY.fb = await import('./fb.js?v=' + APPV);
  const app = SY.fb.initializeApp(FBC);
  SY.auth = SY.fb.getAuth(app);
  SY.db = SY.fb.initializeFirestore(app, {localCache:SY.fb.persistentLocalCache({tabManager:SY.fb.persistentMultipleTabManager()})});
  if(EMU){ SY.fb.connectAuthEmulator(SY.auth, 'http://127.0.0.1:9099', {disableWarnings:true}); SY.fb.connectFirestoreEmulator(SY.db, '127.0.0.1', 8085); }
  return true;
}
function escuchar(){
  if(SY.unsub) SY.unsub();
  const {collection, onSnapshot} = SY.fb;
  SY.unsub = onSnapshot(collection(SY.db, 'grupos', SY.gid, 'd'), {includeMetadataChanges:true}, qs => {
    let cambio = false, lig = false;
    qs.docChanges().forEach(c => {
      if(c.doc.metadata.hasPendingWrites) return;
      const k = c.doc.id;
      if(c.type === 'removed'){ if(k in SY.snap){ delete SY.snap[k]; aplicar(k, null); if(/^(chat|pres)~/.test(k)) lig = true; else cambio = true; } return; }
      const x = c.doc.data().x, j = JSON.stringify(x);
      if(SY.snap[k] !== j){ SY.snap[k] = j; aplicar(k, x); if(/^(chat|pres)~/.test(k)) lig = true; else cambio = true; }
    });
    estadoSync(qs.metadata.hasPendingWrites ? 'pend' : qs.metadata.fromCache ? 'offline' : 'ok');
    if(cambio){ guardaSnap(); saveLocal(); if($('.sheet') || document.activeElement?.matches('input,textarea,select')) SY.pend = true; else render(); }
    else if(lig){ guardaSnap(); saveLocal(); ligero(); }
  }, e => { console.warn(e); estadoSync(e.code === 'permission-denied' ? 'login' : 'error'); });
}
async function iniciarArtefacto(){
  let db = null; try{ db = await window.claude.use('db'); }catch(e){}
  if(!db) return;
  SY.adb = db; estadoSync('offline');
  const refresca = () => { if($('.sheet') || document.activeElement?.matches('input,textarea,select')) SY.pend = true; else render(); };
  db.collection('d').onSnapshot(qs => {
    if(!SY.aready){
      if(qs.metadata.fromCache) return; // esperar la respuesta del servidor antes de escribir nada
      const srv = {}; qs.docs.forEach(d => { if(d.exists) srv[d.id] = JSON.stringify(d.data().x); });
      if(!Object.keys(srv).length){ SY.snap = {}; }
      else if(!Object.keys(SY.snap).length){ D = DEF(); for(const k in srv){ SY.snap[k] = srv[k]; aplicar(k, JSON.parse(srv[k])); } }
      else {
        const loc = mapa();
        for(const k in srv) if(SY.snap[k] !== srv[k]){ if(loc[k] === SY.snap[k]) aplicar(k, JSON.parse(srv[k])); SY.snap[k] = srv[k]; }
        for(const k in SY.snap) if(!(k in srv)){ if(loc[k] === SY.snap[k]) aplicar(k, null); delete SY.snap[k]; }
      }
      SY.aready = true; LOGSNAP = mapaLog(); guardaSnap(); saveLocal(); syncPush(); estadoSync('ok'); refresca(); return;
    }
    let cambio = false, lig = false;
    qs.docChanges().forEach(c => {
      if(c.doc.metadata.hasPendingWrites) return;
      const k = c.doc.id;
      if(c.type === 'removed'){ if(k in SY.snap){ delete SY.snap[k]; aplicar(k, null); if(/^(chat|pres)~/.test(k)) lig = true; else cambio = true; } return; }
      const x = c.doc.data().x, j = JSON.stringify(x);
      if(SY.snap[k] !== j){ SY.snap[k] = j; aplicar(k, x); if(/^(chat|pres)~/.test(k)) lig = true; else cambio = true; }
    });
    estadoSync(qs.metadata.hasPendingWrites ? 'pend' : qs.metadata.fromCache ? 'offline' : 'ok');
    if(cambio){ guardaSnap(); saveLocal(); refresca(); }
    else if(lig){ guardaSnap(); saveLocal(); ligero(); }
  }, e => { console.warn(e); estadoSync('error'); });
}
async function iniciarSync(){
  if(ART){ iniciarArtefacto(); return; }
  const s = syncInfo(); if(!s) return;
  try{ if(!await cargarFB()) return; }catch(e){ estadoSync('offline'); return; }
  SY.gid = s.gid; estadoSync('offline');
  const u = await new Promise(r => { const off = SY.fb.onAuthStateChanged(SY.auth, x => { off(); r(x); }); });
  if(!u || u.email !== s.gid + DOMINIO){ estadoSync('login'); return; }
  await syncPush(); escuchar();
}
const normCod = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const errTxt = e => ({'auth/email-already-in-use':'Ese código de grupo ya existe. Elige otro, o usa «Unirme a un grupo».', 'auth/invalid-credential':'Código o contraseña incorrectos.', 'auth/wrong-password':'Contraseña incorrecta.', 'auth/user-not-found':'No existe un grupo con ese código.', 'auth/weak-password':'La contraseña debe tener al menos 6 caracteres.', 'auth/network-request-failed':'Sin conexión a Internet. Inténtalo cuando tengas señal.', 'auth/too-many-requests':'Demasiados intentos. Espera unos minutos.'}[e?.code] || 'No se pudo conectar: ' + (e?.code || e?.message || e));
async function conectar(modo, cod, pass, yo){
  const gid = normCod(cod);
  if(gid.length < 4){ toast('El código debe tener al menos 4 letras o números'); return false; }
  if(String(pass).length < 6){ toast('La contraseña debe tener al menos 6 caracteres'); return false; }
  try{
    if(!await cargarFB()){ toast('El servidor todavía no está configurado'); return false; }
    const em = gid + DOMINIO;
    if(modo === 'crear') await SY.fb.createUserWithEmailAndPassword(SY.auth, em, pass);
    else await SY.fb.signInWithEmailAndPassword(SY.auth, em, pass);
    SY.gid = gid; LS.set('dj.sync', JSON.stringify({gid, desde:hoy()})); LS.set('dj.yo', yo || '');
    if(modo === 'crear'){ SY.snap = {}; await syncPush(); }
    else {
      const qs = await SY.fb.getDocsFromServer(SY.fb.collection(SY.db, 'grupos', gid, 'd'));
      const local = D; D = DEF(); SY.snap = {};
      qs.forEach(d => { const x = d.data().x; SY.snap[d.id] = JSON.stringify(x); aplicar(d.id, x); });
      if(qs.empty){ D = local; SY.snap = {}; await syncPush(); }
      LOGSNAP = mapaLog(); guardaSnap(); saveLocal();
    }
    escuchar(); estadoSync('ok'); return true;
  }catch(e){ console.warn(e); toast(errTxt(e)); return false; }
}
async function desconectar(borrarLocal){
  try{ if(SY.unsub) SY.unsub(); if(SY.auth) await SY.fb.signOut(SY.auth); }catch(e){}
  SY.unsub = null; SY.gid = null; SY.snap = {}; LS.del('dj.sync'); LS.del('dj.snap'); estadoSync('off');
  if(borrarLocal){ D = DEF(); LOGSNAP = mapaLog(); saveLocal(); }
}
function vistaSync(){
  if(ART){
    if(!SY.adb) return `<div class="card"><p style="margin:0">Los datos se guardan en este dispositivo. Para compartirlos entre celulares, abre esta página con tu cuenta de Claude.</p></div>`;
    return `<div class="card"><div><b>Datos compartidos en línea</b><div class="small"><span class="sdot ${SY.estado}" style="position:static;display:inline-block;margin-right:6px"></span><span id="syTxt">${esc({ok:'Sincronizado', pend:'Guardando cambios…', offline:'Conectando…', error:'Error de sincronización'}[SY.estado] || 'Conectando…')}</span></div></div>
      <p class="small">Todas las personas con quienes compartas esta página como <b>Colaborador</b> (menú <b>Compartir</b> de Claude) ven y editan los mismos datos, al instante, desde su celular o computador. Por privacidad, quien no sea Colaborador no ve los datos de los jóvenes ni de la caja.</p>
      <label class="f" style="margin:0"><span>Tu nombre (para saber quién hizo cada cambio)</span><input id="syYo" value="${esc(LS.get('dj.yo') || '')}" placeholder="Ej.: Mariana"></label></div>`;
  }
  const s = syncInfo();
  if(!FBC) return `<div class="card"><p style="margin-top:0">Para compartir los datos entre los celulares de la directiva, la app necesita conectarse a su servidor. <b>Todavía no está configurado.</b></p><p class="small mute" style="margin-bottom:0">Mientras tanto, puedes pasar los datos con «Descargar respaldo» y «Restaurar respaldo».</p></div>`;
  if(!s) return `<div class="card"><p style="margin-top:0">Conecta los celulares de toda la directiva para que vean y editen <b>los mismos datos</b>: lo que uno anota aparece en los demás al instante. Funciona sin señal y se sincroniza cuando vuelve.</p>
    <p class="small mute">Una persona crea el grupo en línea y comparte el <b>código</b> y la <b>contraseña</b> con el resto de la directiva.</p>
    <div class="row"><button class="pri" id="syC">Crear grupo en línea</button><button id="syU">Unirme a un grupo</button></div></div>`;
  return `<div class="card"><div class="row" style="justify-content:space-between"><div><b>Conectado al grupo «${esc(s.gid)}»</b><div class="small"><span class="sdot ${SY.estado}" style="position:static;display:inline-block;margin-right:6px"></span><span id="syTxt">${esc({ok:'Sincronizado', pend:'Guardando cambios…', offline:'Sin conexión: se sincroniza al volver', error:'Error de sincronización', login:'Vuelve a entrar al grupo'}[SY.estado] || 'Conectando…')}</span></div></div></div>
    <p class="small mute">Comparte el código <b>${esc(s.gid)}</b> y la contraseña solo con la directiva. Quien los tenga puede ver y cambiar todos los datos.</p>
    ${SY.estado === 'login' ? '<button class="pri" id="syR">Volver a entrar</button> ' : ''}<div class="row"><button id="syI">${ic('share')} Invitar a la directiva</button><button id="syP">Cambiar contraseña</button><button class="bad" id="syX">Desconectar este celular</button></div></div>`;
}
function bindSync(V){
  const yo = $('#syYo', V); if(yo) yo.onchange = () => { LS.set('dj.yo', yo.value.trim()); toast('Guardado'); };
  const formG = (modo) => form(modo === 'crear' ? 'Crear grupo en línea' : 'Unirme a un grupo', [
    {k:'cod', label:'Código del grupo', req:true, ph:modo === 'crear' ? 'Ej.: embajadores-central' : 'El que te dio la directiva'},
    {k:'pass', label:'Contraseña del grupo (mínimo 6)', type:'password', req:true},
    {k:'yo', label:'Tu nombre', ph:'Para saber quién hizo cada cambio'}
  ], {cod:modo === 'crear' ? normCod(D.cfg.grupo + ' ' + (D.cfg.iglesia || '').split(' ').slice(-1)[0]) : '', yo:LS.get('dj.yo') || ''}, async o => {
    toast('Conectando…');
    const go2 = async () => { if(await conectar(modo, o.cod, o.pass, o.yo)){ toast(modo === 'crear' ? 'Grupo creado. Tus datos ya están en línea.' : '¡Listo! Datos del grupo descargados.'); render(); } };
    if(modo === 'unir' && (Object.keys(D.jovenes).length || Object.keys(D.caja).length)) confirmar('Los datos de este celular se reemplazarán por los del grupo', go2, 'Continuar'); else go2();
  });
  const c = $('#syC', V); if(c) c.onclick = () => formG('crear');
  const u = $('#syU', V); if(u) u.onclick = () => formG('unir');
  const r = $('#syR', V); if(r) r.onclick = () => { const s = syncInfo(); form('Volver a entrar', [{k:'pass', label:'Contraseña del grupo «' + s.gid + '»', type:'password', req:true}], {}, async o => { try{ await cargarFB(); await SY.fb.signInWithEmailAndPassword(SY.auth, s.gid + DOMINIO, o.pass); SY.gid = s.gid; await syncPush(); escuchar(); toast('Conectado'); render(); }catch(e){ toast(errTxt(e)); } }); };
  const i = $('#syI', V); if(i) i.onclick = () => compartir('Invitación', `Te invito a la app *Administración juvenil* de ${D.cfg.grupo} 🙌\n\n1. Abre: ${location.origin + location.pathname}\n2. Ve a Más → Ajustes → Compartir entre celulares → «Unirme a un grupo».\n3. Código del grupo: *${syncInfo().gid}*\n4. La contraseña te la doy en privado.`);
  const p = $('#syP', V); if(p) p.onclick = () => form('Cambiar contraseña', [{k:'p1', label:'Nueva contraseña (mínimo 6)', type:'password', req:true}, {k:'p2', label:'Repítela', type:'password', req:true}], {}, async o => {
    if(o.p1 !== o.p2){ toast('Las contraseñas no coinciden'); return; }
    try{ await SY.fb.updatePassword(SY.auth.currentUser, o.p1); toast('Contraseña cambiada. Avisa a la directiva: deberán entrar de nuevo.'); }catch(e){ toast(e.code === 'auth/requires-recent-login' ? 'Por seguridad, desconecta y vuelve a entrar antes de cambiarla.' : errTxt(e)); }
  });
  const x = $('#syX', V); if(x) x.onclick = () => sheet(`<h2>Desconectar este celular</h2><p>Los datos seguirán en línea para el resto de la directiva.</p><div class="row end"><button data-x>Cancelar</button><button data-k>Desconectar y conservar una copia</button><button class="pri" data-b style="background:var(--bad);border-color:var(--bad)">Desconectar y borrar de este celular</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('[data-k]', el).onclick = async () => { closeSheet(); await desconectar(false); toast('Desconectado'); render(); };
    $('[data-b]', el).onclick = async () => { closeSheet(); await desconectar(true); toast('Desconectado'); go('inicio'); render(); };
  });
}

VIEWS.cambios = V => {
  LS.set('dj.visto', new Date().toISOString());
  const l = vals(D.cambios || {}).sort((a, b) => b.t.localeCompare(a.t));
  const quien = [...new Set(l.map(e => quienTxt(e.quien, e.cargo)))];
  const f = VIEWS.cambios.f || '';
  const ls = f ? l.filter(e => quienTxt(e.quien, e.cargo) === f) : l;
  const dias = {}; ls.forEach(e => (dias[e.t.slice(0, 10)] = dias[e.t.slice(0, 10)] || []).push(e));
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button><h1 style="margin-top:12px">Historial de cambios</h1>
  <p class="mute" style="margin-top:-6px">Aquí queda quién agregó, modificó o borró algo en la app, con su cargo.</p>
  ${quien.length > 1 ? `<div class="tabs" style="margin-bottom:12px"><button class="${f ? '' : 'on'}" data-f="">Todos</button>${quien.map(q => `<button class="${f === q ? 'on' : ''}" data-f="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
  ${ls.length ? Object.entries(dias).map(([d, es]) => `<h3 class="small mute" style="margin:14px 2px 6px;text-transform:uppercase;letter-spacing:.04em">${d === hoy() ? 'Hoy' : esc(fFecha(d))}</h3><div class="list">${es.map(cambioItem).join('')}</div>`).join('') : empty('list', 'Todavía no hay cambios. Cuando alguien de la directiva agregue o modifique algo, aparecerá aquí.')}`;
  $$('[data-f]', V).forEach(b => b.onclick = () => { VIEWS.cambios.f = b.dataset.f; VIEWS.cambios(V); });
};

/* Arranque */
window.go = go; window.editJoven = editJoven;
LOGSNAP = mapaLog();
render();
entrada();
versoInicio();
iniciarSync();
if(!ART && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
