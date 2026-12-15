/* Administración juvenil — app para el ministerio de jóvenes de una iglesia.
   Todo se guarda en este dispositivo (localStorage). Respaldo en archivo desde Ajustes. */
'use strict';
const APPV = 25;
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
  jovenes:{}, reuniones:{}, eventos:{}, caja:{}, actas:{}, tareas:{}, visitas:{}, aseo:{}, semanas:{}, directiva:{}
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
const COLN = {jovenes:['la ficha de', 'jóvenes', 'users'], reuniones:['el culto', 'cultos', 'check'], eventos:['el evento', 'eventos', 'cal'], caja:['el movimiento de caja', 'movimientos de caja', 'cash'], actas:['el acta', 'actas', 'doc'], tareas:['la tarea', 'tareas', 'tasks'], visitas:['la visita a', 'visitas', 'door'], aseo:['el turno de aseo', 'turnos de aseo', 'broom'], semanas:['la semana juvenil', 'semanas juveniles', 'star'], cfg:['los ajustes del grupo', 'ajustes', 'gear'], directiva:['la directiva', 'directiva', 'users'], promesas:['las promesas misioneras', 'promesas', 'star']};
function mapaLog(){ const m = mapa(); for(const k in m) if(k.startsWith('cambios~')) delete m[k]; return m; }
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
const LOGO_SVG = "<svg class=\"§c\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><defs><linearGradient id=\"§b\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#4c1d95\"/><stop offset=\".55\" stop-color=\"#7e22ce\"/><stop offset=\"1\" stop-color=\"#c026d3\"/></linearGradient><linearGradient id=\"§f\" x1=\"0\" y1=\"1\" x2=\"0\" y2=\"0\"><stop offset=\"0\" stop-color=\"#f59e0b\"/><stop offset=\"1\" stop-color=\"#fde68a\"/></linearGradient><radialGradient id=\"§g\" cx=\".5\" cy=\".42\" r=\".5\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".22\"/><stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\"0\"/></radialGradient></defs><rect width=\"512\" height=\"512\" rx=\"112\" fill=\"url(#§b)\"/><circle cx=\"256\" cy=\"226\" r=\"190\" fill=\"url(#§g)\"/><path d=\"M256 92c34 52 74 82 74 132 0 44-33 76-74 76s-74-32-74-76c0-30 17-52 34-72 2 26 13 42 28 47-9-40-2-75 12-107z\" fill=\"url(#§f)\"/><path d=\"M256 196c14 20 28 32 28 52 0 18-12 30-28 30s-28-12-28-30c0-18 12-32 28-52z\" fill=\"#fff\" opacity=\".85\"/><path d=\"M256 404c-40-26-88-34-150-26V258c62-8 110 2 150 30z\" fill=\"#fff\"/><path d=\"M256 404c40-26 88-34 150-26V258c-62-8-110 2-150 30z\" fill=\"#f3e8ff\"/><path d=\"M256 288v116\" stroke=\"#7e22ce\" stroke-width=\"6\" stroke-linecap=\"round\" opacity=\".5\"/><path d=\"M134 300c38-5 70 0 98 14M134 330c38-5 70 0 98 14M380 300c-38-5-70 0-98 14M380 330c-38-5-70 0-98 14\" stroke=\"#c4b5fd\" stroke-width=\"8\" stroke-linecap=\"round\" fill=\"none\"/></svg>";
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
function cambiarNombre(){
  const cs = [...new Set([...(D.cfg.cargos || []), ...OTROS_CARGOS, miCargo()])].filter(Boolean);
  form('Tu nombre y cargo', [{k:'n', label:'¿Cómo te llamas?', req:true, ph:'Escribe tu nombre'}, {k:'c', label:'Cargo en la directiva', type:'select', opts:[['', 'No soy de la directiva'], ...cs]}], {n:yoNombre(), c:miCargo()}, o => { LS.set('dj.yo', nomP(o.n)); LS.set('dj.cargo', o.c || ''); toast('Listo, ' + quienTxt(nomP(o.n).split(' ')[0], o.c)); });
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
const NAV = [['agenda','Programación','cal'],['jovenes','Jóvenes','users'],['asistencia','Cultos','check'],['visitas','Visitas','door'],['caja','Finanzas','cash']];
const NAV2 = [['semana','Semana juvenil','star'],['cumples','Cumpleaños','cake'],['aseo','Aseo','broom'],['servicio','Registro de servicio','list'],['rol','Rol de servicio','wand'],['misiones','Ofrendas misioneras','star'],['directiva','Directiva y actas','users'],['tareas','Tareas','tasks'],['ajustes','Ajustes','gear']];
const SUB = {joven:'jovenes', reunion:'asistencia', evento:'agenda', rol:'agenda', semana:'agenda', misiones:'caja'};
function route(){ const [r, id] = (location.hash.slice(1) || 'inicio').split('/'); return {r, id:id && decodeURIComponent(id)}; }
const go = h => { location.hash = h; };
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
function render(){
  const {r, id} = route(), V = $('#view'), act = SUB[r] || r;
  const bs = $('#bsearch'); if(bs) bs.onclick = buscar;
  $('#gname').textContent = 'Administración juvenil'; $('#gsub').textContent = [D.cfg.grupo, D.cfg.iglesia].filter(Boolean).filter((s, i, a) => a.indexOf(s) === i && s !== 'Administración juvenil').join(' · ') || 'Ministerio de jóvenes';
  const nl = ([k, t, i], c = '') => `<a href="#${k}" class="${c} ${act === k ? 'on' : ''}">${ic(i)}<span>${t}</span></a>`;
  $('#nav').innerHTML = nl(['inicio', 'Inicio', 'home'], 'dsk') + NAV.map(x => nl(x)).join('') + `<div class="xnav"><span class="nlab">Más herramientas</span>${NAV2.map(x => nl(x)).join('')}</div>`;
  $('#fab').hidden = true;
  (VIEWS[r] || VIEWS.inicio)(V, id);
}
const fab = fn => { const f = $('#fab'); f.hidden = false; f.onclick = fn; };

/* ---------- Vistas ---------- */
const VIEWS = {};

const QA = [['asis','check','Culto: asistencia y ofrenda'],['joven','users','Nuevo joven'],['in','plus','Ofrenda / ingreso'],['out','cash','Registrar gasto'],['visita','door','Nueva visita'],['act','cal','Nueva actividad'],['rol','wand','Armar rol'],['aseo','broom','Aseo']];
const qaRun = k => ({asis:nuevaReunion, joven:() => editJoven(), in:() => editMov(null, 'in'), out:() => editMov(null, 'out'), visita:() => editVisita(), act:() => editEvento(null), rol:() => go('rol'), aseo:() => go('aseo')})[k]();
function pasos(){
  return [
    ['Nombre del grupo y de la iglesia', !!D.cfg.iglesia, editCfg],
    ['Cargar la lista de jóvenes', J().length >= 5, importarJovenes],
    ['Fechas de nacimiento (para los cumpleaños)', J().length > 0 && J().filter(j => j.nac).length >= J().length * .6, () => go('cumples')],
    ['Armar el rol de los sábados', proxEventos().some(e => TIPOS.includes(e.tipo)), () => go('rol')],
    ['Compartir los datos con la directiva', enLinea(), () => go('ajustes')]
  ];
}
function bienvenida(V){
  V.innerHTML = `<div class="hero"><div class="logo-xl">${logo()}</div><h1>Bienvenidos a Administración juvenil</h1><p>Todo el trabajo del ministerio de jóvenes en un solo lugar: programación, jóvenes, cultos, visitas y finanzas.</p></div>
  <div class="steps">
    <button class="step" id="w1"><b>1</b><div><strong>Configura tu grupo</strong><span>Nombre del grupo, iglesia y moneda.</span></div></button>
    <button class="step" id="w2"><b>2</b><div><strong>Carga la lista de jóvenes</strong><span>Pégala desde Excel, Word, un PDF o WhatsApp. O agrégalos uno por uno.</span></div></button>
    <button class="step" id="w3"><b>3</b><div><strong>Arma el rol de los sábados</strong><span>Orden de culto, aseo y semana juvenil, listos para WhatsApp.</span></div></button>
  </div>
  ${puedeInstalar() ? `<div class="card instc" style="margin-top:14px">${logo('ilogo')}<div style="flex:1;min-width:0"><b>Instala la app en tu celular</b><div class="small mute">Ábrela desde tu pantalla de inicio, a pantalla completa y sin internet.</div><div class="row" style="margin-top:8px"><button class="pri sm" id="wIns">Instalar</button></div></div></div>` : ''}
  <div class="row" style="justify-content:center;margin-top:14px"><button id="demo">Ver con datos de ejemplo</button>${ART ? '' : '<button id="unir">Ya tengo grupo: unirme a la directiva</button>'}</div>
  <div class="feat">${[['cal', 'Programación anual', 'agenda'], ['users', 'Directorio de jóvenes', 'jovenes'], ['check', 'Asistencia en segundos', 'asistencia'], ['door', 'Seguimiento de visitas', 'visitas'], ['cash', 'Ofrendas y finanzas', 'caja'], ['cake', 'Cumpleaños con recordatorio', 'cumples'], ['broom', 'Cronograma de aseo', 'aseo'], ['star', 'Semana juvenil', 'semana']].map(([i, t, r]) => `<button type="button" data-ir="${r}">${ic(i)}<span>${t}</span></button>`).join('')}</div>
  <p class="small mute" style="text-align:center">${ART ? 'Los datos se comparten con quienes tengan acceso a esta página.' : 'Los datos se guardan en este celular. Luego puedes compartirlos con la directiva desde Ajustes.'}</p>`;
  const wi = $('#wIns'); if(wi) wi.onclick = instalar; $$('[data-ir]', V).forEach(b => b.onclick = () => go(b.dataset.ir)); $('#w1').onclick = editCfg; $('#w2').onclick = importarJovenes; $('#w3').onclick = () => go('rol'); $('#demo').onclick = demo; const u = $('#unir'); if(u) u.onclick = () => go('ajustes');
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
  V.innerHTML = `<div class="hello"><h1>${hr < 12 ? 'Buenos días' : hr < 19 ? 'Buenas tardes' : 'Buenas noches'}${yo ? ', ' + esc(yo) : ''} 👋</h1><p class="mute">${fh[0].toUpperCase() + fh.slice(1)} de ${new Date().getFullYear()}</p></div>
  ${verInst ? `<div class="card instc">${logo('ilogo')}<div style="flex:1;min-width:0"><b>Instala la app en tu celular</b><div class="small mute">Ábrela desde tu pantalla de inicio, a pantalla completa y sin internet.</div><div class="row" style="margin-top:8px"><button class="pri sm" id="iIns">Instalar</button><button class="sm" id="iOcu">Ahora no</button></div></div></div>` : ''}
  <div class="card" id="hc" hidden></div>
  ${verPasos ? `<div class="card pasos"><div class="row" style="justify-content:space-between"><b>Primeros pasos · ${hechos} de ${ps.length}</b><button class="sm" id="pOcu">Ocultar</button></div><div class="bar" style="margin:8px 0 6px"><i style="width:${hechos / ps.length * 100}%"></i></div>${ps.map(([t, ok], i) => `<button class="paso ${ok ? 'ok' : ''}" data-paso="${i}"><span class="ck">${ok ? '✓' : i + 1}</span>${esc(t)}</button>`).join('')}</div>` : ''}
  <div class="grid g4" style="margin-bottom:12px">
    <button class="stat" onclick="go('jovenes')"><b>${act}</b><span>jóvenes activos de ${js.length}</span></button>
    <button class="stat" onclick="go('asistencia')"><b>${prom}</b><span>asistencia promedio del mes</span></button>
    <button class="stat" onclick="go('caja')"><b style="font-size:22px">${money(saldo())}</b><span>en caja · misiones ${money(saldo('misiones'))}</span></button>
    <button class="stat" onclick="go('tareas')"><b>${tareasPend().length}</b><span>tareas pendientes</span></button>
  </div>
  <div class="qa">${QA.map(([k, i, t]) => `<button data-qa="${k}">${ic(i)}<span>${t}</span></button>`).join('')}</div>
  ${(() => { const r = recordatorios(); return r.length ? `<div class="card" style="border-color:var(--warn);background:var(--warnb)"><div class="row" style="justify-content:space-between"><b>🔔 Se acerca</b><a class="btn sm" href="#agenda">Programación</a></div>${r.map(e => `<div class="row" style="justify-content:space-between;border-top:1px solid rgba(0,0,0,.06);margin-top:8px;padding-top:8px;flex-wrap:nowrap"><a href="#evento/${e.id}" style="color:inherit;text-decoration:none;min-width:0;flex:1"><b style="display:block">${esc(e.titulo)}</b><span class="small mute">${cuandoTxt(e)}</span></a><div style="text-align:right;flex:none"><b style="display:block">${faltanTxt(faltan(e), e)}</b><button class="sm" data-rec="${e.id}" style="margin-top:4px">${ic('wa')} Recordar</button></div></div>`).join('')}</div>` : ''; })()}
  <div class="dash">
  ${(() => { const sab = sabados(hoy(), iso(new Date(Date.now() + 7 * 864e5)))[0]; if(!sab) return ''; const e = vals(D.eventos).find(x => x.fecha === sab && TIPOS.includes(x.tipo)), a = vals(D.aseo).find(x => x.fecha === sab);
    return `<section><h2>${ic('star')} ${sab === hoy() ? 'Hoy sábado' : 'Este sábado'} · ${fCorta(sab)}</h2><div class="card">${e ? `<a href="#evento/${e.id}" style="color:inherit;text-decoration:none"><b>${esc(e.titulo)}</b>${e.hora ? ' · ' + fHora(e.hora) : ''}<div class="small" style="margin-top:6px;line-height:1.6">${Object.entries(e.roles || {}).filter(([, v]) => rolNames(v)).map(([r, v]) => `<span class="mute">${esc(r)}:</span> ${esc(rolNames(v))}`).join('<br>')}</div></a>` : `<span class="mute">No hay culto programado.</span> <a href="#rol">Armar rol</a>`}
    <div class="small" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)">🧹 Aseo: ${a ? esc((a.personas || []).map(jn).join(', ')) : '<a href="#aseo">sin asignar</a>'}</div></div></section>`; })()}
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
  avisoCumples(); avisoEventos(); bindTasks(V);
};

/* Jóvenes */
const EST = ['Nuevo','Activo','Inactivo'];
const estPill = e => `<span class="pill ${e === 'Activo' ? 'ok' : e === 'Inactivo' ? 'bad' : ''}">${esc(e || 'Activo')}</span>`;
let fJ = {q:'', e:'Todos', c:''};
const CONDS = [['b', 'Bautizado — aún no lleno del Espíritu Santo'], ['bl', 'Bautizado y lleno del Espíritu Santo'], ['s', 'Simpatizante (no bautizado)'], ['sl', 'Simpatizante lleno del Espíritu Santo']];
const condDe = j => (j.bautizado ? 'b' : 's') + (j.espiritu ? 'l' : '');
const puede = j => !!(j && j.bautizado && j.espiritu && j.estado !== 'Inactivo'); // solo bautizados y llenos del E. S. sirven
const sirve = j => !!(j.servidor && puede(j));
const porQueNo = j => !j.bautizado ? 'es simpatizante (no bautizado)' : !j.espiritu ? 'aún no ha recibido el Espíritu Santo' : 'está inactivo';
const condTxt = j => j.bautizado ? (j.espiritu ? 'Bautizado y lleno del E. S.' : 'Bautizado, no lleno del E. S.') : (j.espiritu ? 'Simpatizante, lleno del E. S.' : 'Simpatizante');
const FCOND = [['ver', 'Por verificar', j => j.verificar], ['jov', 'Jóvenes', j => j.etapa !== 'Adolescente'], ['ado', 'Adolescentes', j => j.etapa === 'Adolescente'], ['cas', 'Casados', j => /casad/i.test(j.civil || '')], ['sol', 'Solteros', j => /solter/i.test(j.civil || '')], ['bau', 'Bautizados', j => j.bautizado], ['lle', 'Llenos del E. S.', j => j.espiritu], ['nol', 'No llenos', j => !j.espiritu], ['sim', 'Simpatizantes', j => !j.bautizado], ['ser', 'Servidores activos', sirve], ['nps', 'No pueden servir', j => !puede(j)]];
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
    $('#jl').innerHTML = l.length ? `<div class="list">${l.map(j => `<div class="item" onclick="go('joven/${j.id}')">${av(j.nombre)}<div class="tx"><b>${esc(j.nombre)}</b><span>${[edad(j.nac) != null ? edad(j.nac) + ' años' : j.etapa === 'Adolescente' ? 'Adolescente' : '', condTxt(j), j.verificar ? '<b style="display:inline;color:var(--warn)">⚠ verificar</b>' : '', j.servidor ? '<b style="display:inline;font-weight:600;color:var(--ok)">Servidor</b>' : ''].filter(Boolean).join(' · ')}</span></div>${estPill(j.estado)}</div>`).join('')}</div>` : empty('users', all.length ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay jóvenes registrados.', all.length ? '' : '<div class="row" style="justify-content:center"><button class="pri" onclick="importarJovenes()">Importar lista</button><button onclick="editJoven()">Agregar uno</button></div>');
  };
  V.innerHTML = `<div class="ph"><h1>Jóvenes</h1><div class="row"><button class="sm" id="imp">${ic('upload')} Importar</button><button class="sm" id="exp">${ic('download')} Exportar</button></div></div>
   <div class="mini">${[['Todos', all.length, 'Total'], ['Activo', cE('Activo'), 'Activos'], ['Nuevo', cE('Nuevo'), 'Nuevos'], ['Inactivo', cE('Inactivo'), 'Inactivos']].map(([e, n, l]) => `<button data-e="${e}" class="${fJ.e === e ? 'on' : ''}"><b>${n}</b><span>${l}</span></button>`).join('')}</div>
   <div class="tabs">${[['', 'Todos'], ...FCOND].map(([k, t, f]) => `<button class="${fJ.c === k ? 'on' : ''}" data-c="${k}">${t}${f ? ` <span class="mute">${all.filter(f).length}</span>` : ''}</button>`).join('')}</div>
   <div class="row" style="flex-wrap:nowrap;margin-bottom:10px"><input id="q" type="search" placeholder="Buscar por nombre, teléfono o ministerio" value="${esc(fJ.q)}" style="flex:1"><select id="ord" style="width:auto;flex:none" aria-label="Ordenar">${[['nombre', 'A–Z'], ['cumple', 'Cumpleaños'], ['edad', 'Edad'], ['reciente', 'Recientes']].map(([k, t]) => `<option value="${k}" ${fJ.o === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
   <div class="row small mute" style="justify-content:space-between;margin-bottom:8px"><span id="jn"></span><span><a href="#cumples">Cumpleaños</a> · <a href="#servicio">Quién ha servido</a></span></div>
   <div id="jl"></div>`;
  $('#q').oninput = e => { fJ.q = e.target.value; draw(); };
  $('#ord').onchange = e => { fJ.o = e.target.value; draw(); };
  $$('[data-e]', V).forEach(b => b.onclick = () => { fJ.e = b.dataset.e; VIEWS.jovenes(V); });
  $$('[data-c]', V).forEach(b => b.onclick = () => { fJ.c = b.dataset.c; VIEWS.jovenes(V); });
  $('#imp').onclick = importarJovenes; $('#exp').onclick = exportarJovenes;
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
      const rows = [['Nombre', 'Celular', 'Fecha de nacimiento', 'Edad', 'Estado', 'Etapa', 'Estado civil', 'Bautizado', 'Lleno del Espíritu Santo', 'Simpatizante', 'Servidor activo', 'Ministerios', 'Puede servir en', 'En el grupo desde', 'Por verificar', 'Notas'], ...js.map(j => [j.nombre, j.tel, j.nac ? (j.nac.startsWith('1900') ? j.nac.slice(8) + '/' + j.nac.slice(5, 7) : j.nac.split('-').reverse().join('/')) : '', edad(j.nac) ?? '', j.estado || 'Activo', j.etapa || 'Joven', j.civil || '', si(j.bautizado), si(j.espiritu), si(!j.bautizado), si(j.servidor), (j.ministerios || []).join(', '), (j.roles || []).join(', '), j.alta ? j.alta.split('-').reverse().join('/') : '', si(j.verificar), j.notas])];
      descargar(`jovenes-${hoy()}.csv`, new Blob(['﻿' + rows.map(r => r.map(q).join(';')).join('\r\n')], {type:'text/csv'}), 'Jóvenes'); closeSheet(); };
    $('#ex2', el).onclick = () => { closeSheet(); imprimirTabla(`Directorio de jóvenes — ${D.cfg.grupo}`, ['#', 'Nombre', 'Celular', 'Cumpleaños', 'Edad', 'Estado'], js.map((j, i) => [i + 1, j.nombre, j.tel || '', j.nac ? fCorta(j.nac) : '', edad(j.nac) ?? '', j.estado || 'Activo'])); };
    $('#ex3', el).onclick = () => compartir('Jóvenes', `*${D.cfg.grupo}* — Jóvenes (${js.length})\n\n` + js.map((j, i) => `${i + 1}. ${j.nombre}${j.tel ? ' — ' + j.tel : ''}`).join('\n'));
  });
}
function imprimirTabla(t, head, rows){
  if(ART){ compartir(t, `*${t}*\n\n` + rows.map(r => r.slice(1).filter(x => x !== '').join(' · ')).join('\n')); return; }
  const w = window.open('', '_blank'); if(!w){ toast('Permite las ventanas emergentes para imprimir'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(t)}</title><style>body{font:13px/1.4 system-ui;margin:28px}h1{font-size:20px;margin:0 0 4px}p{color:#666;margin:0 0 14px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f3f0ff}tr:nth-child(even) td{background:#fafafa}</style><h1>${esc(t)}</h1><p>${esc(D.cfg.iglesia || '')} · ${fFecha(hoy())} ${new Date().getFullYear()} · ${rows.length} registros</p><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><script>onload=()=>print()<\/script>`);
  w.document.close();
}

function editJoven(id){
  const j = id ? D.jovenes[id] : {estado:'Nuevo', alta:hoy()};
  form(id ? 'Editar joven' : 'Nuevo joven', [
    {k:'nombre', label:'Nombre completo', req:true},
    {k:'tel', label:'Celular (con código de país para WhatsApp)', type:'tel', ph:'+57 300 123 4567'},
    {k:'nac', label:'Fecha de nacimiento', type:'date', half:true},
    {k:'estado', label:'Estado', type:'select', opts:EST, half:true},
    {k:'etapa', label:'Etapa', type:'select', opts:['Joven', 'Adolescente'], half:true},
    {k:'civil', label:'Estado civil', type:'select', opts:[['', '—'], 'Soltero/a', 'Casado/a', 'Unión libre', 'Viudo/a', 'Separado/a'], half:true},
    {k:'cond', label:'Condición espiritual', type:'select', opts:CONDS},
    {k:'servidor', label:'Servidor activo (sirve en la iglesia)', type:'bool'},
    {k:'fbau', label:'Fecha de bautismo', type:'date', half:true},
    {k:'alta', label:'Llegó al grupo', type:'date', half:true},
    {k:'ministerios', label:'Ministerios', type:'multi', opts:D.cfg.ministerios},
    {k:'roles', label:'Puede servir en (solo si es bautizado y lleno del Espíritu Santo)', type:'multi', opts:D.cfg.roles},
    {k:'sinAseo', label:'No incluir en el aseo', type:'bool'},
    {k:'dir', label:'Dirección o barrio'},
    {k:'acudiente', label:'Padre, madre o acudiente (y teléfono)'},
    {k:'notas', label:'Notas y peticiones de oración', type:'textarea'},
    {k:'verificar', label:'Hay datos por verificar', type:'bool'}
  ], {...j, cond:j.nombre ? condDe(j) : 's'}, o => { const c = o.cond; delete o.cond; o.bautizado = c[0] === 'b'; o.espiritu = c.includes('l'); if(o.servidor && !(o.bautizado && o.espiritu)){ o.servidor = false; toast('Solo los bautizados y llenos del Espíritu Santo pueden ser servidores'); } const k = id || uid(); D.jovenes[k] = {...(D.jovenes[k] || {}), ...o}; if(!id){ toast('Joven agregado'); } }, id ? () => { delete D.jovenes[id]; go('jovenes'); } : null);
}
VIEWS.joven = (V, id) => {
  const j = D.jovenes[id]; if(!j){ go('jovenes'); return; }
  const rs = reunionesOrd().filter(r => !j.alta || r.fecha >= j.alta), pres = rs.filter(r => (r.presentes || []).includes(id));
  const pct = rs.length ? Math.round(pres.length / rs.length * 100) : 0, fs = faltasSeguidas(id);
  const servi = vals(D.eventos).filter(e => Object.values(e.roles || {}).some(x => (Array.isArray(x) ? x : [x]).includes(id))).sort((a, b) => b.fecha.localeCompare(a.fecha));
  V.innerHTML = `<button class="sm" onclick="history.length > 1 ? history.back() : go('jovenes')">${ic('back')} Jóvenes</button>
  <div class="row" style="margin:14px 0">${av(j.nombre, 64)}<div style="flex:1;min-width:0"><h1 style="margin:0">${esc(j.nombre)}</h1><div class="row" style="gap:4px;margin-top:4px">${estPill(j.estado)}${j.bautizado ? '<span class="pill ok">Bautizado</span>' : '<span class="pill warn">Simpatizante</span>'}${j.espiritu ? '<span class="pill ok">Lleno del Espíritu Santo</span>' : '<span class="pill">No lleno del E. S.</span>'}${sirve(j) ? '<span class="pill ok">Servidor activo</span>' : ''}${!puede(j) && j.estado !== 'Inactivo' ? `<span class="pill warn">No puede servir: ${porQueNo(j)}</span>` : ''}${j.etapa === 'Adolescente' ? '<span class="pill">Adolescente</span>' : ''}${j.civil ? `<span class="pill">${esc(j.civil)}</span>` : ''}${j.verificar ? '<span class="pill warn">⚠ Datos por verificar</span>' : ''}</div></div></div>
  <div class="row" style="margin-bottom:12px">${j.tel ? `<a class="btn pri" target="_blank" rel="noopener" href="${waLink(j.tel)}">${ic('wa')} WhatsApp</a><a class="btn" href="tel:${esc(j.tel.replace(/\s/g, ''))}">${ic('phone')} Llamar</a>` : ''}<button id="ed">Editar</button></div>
  <div class="grid" style="margin-bottom:12px"><div class="stat"><b>${pct}%</b><span>asistencia (${pres.length} de ${rs.length})</span></div><div class="stat"><b style="color:${fs >= D.cfg.faltas ? 'var(--bad)' : 'inherit'}">${fs}</b><span>faltas seguidas</span></div></div>
  <div class="card"><dl class="kv">
    ${j.nac ? `<dt>Nacimiento</dt><dd>${fFecha(j.nac).replace(/^\S+ /, '')}${j.nac.startsWith('1900') ? ' (año sin registrar)' : ` ${pd(j.nac).getFullYear()} (${edad(j.nac)} años)`}</dd>` : ''}
    ${j.tel ? `<dt>Celular</dt><dd>${esc(j.tel)}</dd>` : ''}
    ${j.fbau ? `<dt>Bautismo</dt><dd>${fFecha(j.fbau)} ${pd(j.fbau).getFullYear()}</dd>` : ''}
    ${j.alta ? `<dt>En el grupo desde</dt><dd>${fCorta(j.alta)} ${pd(j.alta).getFullYear()}</dd>` : ''}
    ${(j.ministerios || []).length ? `<dt>Ministerios</dt><dd>${esc(j.ministerios.join(', '))}</dd>` : ''}
    ${(j.roles || []).length ? `<dt>Puede servir en</dt><dd>${esc(j.roles.join(', '))}</dd>` : ''}
    ${j.dir ? `<dt>Dirección</dt><dd>${esc(j.dir)}</dd>` : ''}
    ${j.acudiente ? `<dt>Acudiente</dt><dd>${esc(j.acudiente)}</dd>` : ''}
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
  <div class="card" style="margin-top:18px;background:linear-gradient(135deg,var(--soft),var(--card))"><div class="row">${ic('wand')}<div style="flex:1;min-width:180px"><b>Rol de servicio automático</b><div class="small mute">Crea los cultos de los sábados (misionero, pro-recepción, evangelístico, especial) y reparte el orden de culto entre los jóvenes, de forma justa.</div></div><button class="pri" onclick="go('rol')">Crear rol</button></div><div class="row" style="margin-top:10px"><a class="btn sm" href="#aseo">${ic('broom')} Aseo de los sábados</a><a class="btn sm" href="#servicio">${ic('list')} Quién ha servido</a></div></div>`;
  const nuevo = () => { const f = sabados(mesP >= 0 ? `${anioP}-${String(mesP + 1).padStart(2, '0')}-01` : hoy(), '9999')[0], tp = tipoSab(f) || 'Culto de jóvenes'; editEvento(null, {fecha:f, hora:'19:00', tipo:tp, titulo:tp}); };
  const nuevoEsp = () => editEvento(null, {especial:true, tipo:'Programa especial', fecha:'', mesP:'', aviso:7, titulo:''});
  fab(nuevoEsp); const n0 = $('#nv0'); if(n0) n0.onclick = nuevoEsp;
  $('#nesp').onclick = nuevoEsp; $('#ncul').onclick = nuevo;
  $('#calx').onclick = () => sheet(`<h2>Recordatorios en el celular</h2><p class="small" style="margin-top:0">Descarga la programación y ábrela: se agrega al calendario de tu celular (Google Calendar, Calendario de iPhone…) con un aviso antes de cada evento, aunque no abras la app. Si cambias algo, vuelve a descargarla: los eventos se actualizan sin duplicarse.</p><div class="list"><button class="item" id="cx1">${ic('star')}<div class="tx"><b>Eventos especiales del año</b><span>${vals(D.eventos).filter(e => vigente(e) && !esCulto(e)).length} próximos (salidas, programas, vigilias…)</span></div></button><button class="item" id="cx2">${ic('cal')}<div class="tx"><b>Todo, incluidos los cultos</b><span>${vals(D.eventos).filter(vigente).length} próximos</span></div></button></div><div class="row end"><button data-x>Cerrar</button></div>`, el => {
    $('[data-x]', el).onclick = closeSheet;
    $('#cx1', el).onclick = () => { closeSheet(); alCalendario(vals(D.eventos).filter(e => vigente(e) && !esCulto(e)), 'programacion-eventos.ics'); };
    $('#cx2', el).onclick = () => { closeSheet(); alCalendario(vals(D.eventos).filter(vigente), 'programacion-completa.ics'); };
  });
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
  const roleField = r => ({k:'r_' + r, label:r, type:'list', opts:js.filter(puede).map(j => j.nombre), half:true, ph:/predic/i.test(r) ? 'Joven o pastor invitado' : 'Sin asignar'});
  const v = {...e}; Object.entries(e.roles || {}).forEach(([r, x]) => v['r_' + r] = rolNames(x));
  const conOrden = !e.especial && (esCulto(e) || Object.keys(e.roles || {}).length > 0);
  const a0 = e.fecha ? pd(e.fecha).getFullYear() : new Date().getFullYear(), MESES = [a0, a0 + 1].flatMap(a => MES.map((m, i) => [`${a}-${String(i + 1).padStart(2, '0')}`, `${capM(i)} ${a}`]));
  if(e.sinDia){ v.mesP = e.fecha.slice(0, 7); v.fecha = ''; }
  v.aviso = String(avisoDe(e));
  const campos = [
    {k:'titulo', label:'Nombre del evento', req:true, ph:'Ej.: Salida evangelística, El noviazgo cristiano'},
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
  form(id ? 'Editar evento' : (conOrden ? 'Nuevo culto o actividad' : 'Nuevo evento del año'), campos, v, o => {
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
  $('#sh').onclick = () => compartir('Actividad', `*${D.cfg.grupo}*\n` + evTexto(e) + (e.desc ? '\n\n' + e.desc : ''));
  const rc = $('#rec'); if(rc) rc.onclick = () => compartir('Recordatorio', recTexto(e));
  const c1 = $('#cal1'); if(c1) c1.onclick = () => alCalendario([{id, ...e}], 'evento-' + (e.titulo || 'ministerio').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').slice(0, 30) + '.ics');
  $('#dup').onclick = () => { const k = uid(); D.eventos[k] = JSON.parse(JSON.stringify({...e, fecha:hoy()})); save(); go('evento/' + k); setTimeout(() => editEvento(k), 50); };
  const a = $('#asi'); if(a) a.onclick = () => { const ex = vals(D.reuniones).find(r => r.evento === id); if(ex){ go('reunion/' + ex.id); return; } const k = uid(); D.reuniones[k] = {fecha:e.fecha, tipo:TIPOS.includes(e.tipo) ? e.tipo : 'Actividad', tema:e.titulo === e.tipo ? '' : e.titulo, predica:rolNames(e.roles?.[rolPredica(e.roles)] || ''), presentes:[], visitas:0, ofrenda:'', evento:id}; save(); go('reunion/' + k); };
};
/* Generador del rol */
function repartir(items, rs, js, excluir = new Set()){ // items [{fecha, inv}] → roles de cada culto; primero quien lleva más tiempo sin servir
  js = js.filter(puede);
  const last = {}, cnt = {}, pr = rolPredica(Object.fromEntries(rs.map(r => [r, 1])));
  vals(D.eventos).forEach(e => { if(excluir.has(e.id)) return; Object.entries(e.roles || {}).forEach(([r, x]) => (Array.isArray(x) ? x : [x]).forEach(k => { last[k] = last[k] > e.fecha ? last[k] : e.fecha; last[k + '|' + r] = last[k + '|' + r] > e.fecha ? last[k + '|' + r] : e.fecha; })); });
  return items.map(x => {
    const used = new Set(), roles = {};
    for(const r of rs){
      if(r === pr && x.inv){ roles[r] = x.inv; continue; }
      let pool = js.filter(j => (j.roles || []).includes(r)); if(!pool.length) pool = js;
      const c = pool.filter(j => !used.has(j.id)).sort((a, b) => (last[a.id + '|' + r] || '').localeCompare(last[b.id + '|' + r] || '') || (cnt[a.id] || 0) - (cnt[b.id] || 0) || (last[a.id] || '').localeCompare(last[b.id] || '') || Math.random() - .5)[0];
      if(!c) continue; roles[r] = c.id; used.add(c.id); cnt[c.id] = (cnt[c.id] || 0) + 1; last[c.id + '|' + r] = x.fecha; last[c.id] = x.fecha;
    }
    return roles;
  });
}

const semanaMes = f => Math.ceil(pd(f).getDate() / 7); // 1.º, 2.º… sábado del mes
const tipoSab = f => (D.cfg.tiposSab || [])[semanaMes(f) - 1] || '';
VIEWS.rol = V => {
  const t = new Date(); const ini0 = iso(new Date(t.getFullYear(), t.getMonth() + (t.getDate() > 20 ? 1 : 0), t.getDate() > 20 ? 1 : t.getDate()));
  const fin0 = iso(new Date(pd(ini0).getFullYear(), pd(ini0).getMonth() + 1, 0));
  const js = J().filter(puede), noP = J().filter(j => j.estado !== 'Inactivo' && !puede(j)).length;
  const sinRol = js.filter(j => !(j.roles || []).length).length;
  V.innerHTML = `<button class="sm" onclick="go('agenda')">${ic('back')} Programación</button>
  <h1 style="margin-top:12px">Rol de servicio automático</h1>
  <p class="mute" style="margin-top:-6px">Crea los cultos de los sábados con su orden de culto. Primero sirve quien lleva más tiempo sin servir, sin repetir a nadie en el mismo culto.</p>
  <div class="card small">🙏 Solo sirven en el culto los <b>bautizados y llenos del Espíritu Santo</b> (${js.length}).${noP ? ` Los simpatizantes, amigos y quienes aún no han recibido el Espíritu Santo (${noP}) no entran en el rol.` : ''}</div>
  ${sinRol ? `<div class="card small" style="border-color:var(--warn)">⚠️ ${sinRol} joven(es) no tienen marcado en qué pueden servir. Edita su ficha («Puede servir en») para incluirlos. Si un turno no tiene a nadie marcado, se reparte entre todos los activos.</div>` : ''}
  <div class="card"><form id="rf">
    <div class="grid"><label class="f"><span>Desde</span><input type="date" name="a" value="${ini0}"></label><label class="f"><span>Hasta</span><input type="date" name="b" value="${fin0}"></label></div>
    <div class="f" style="margin-bottom:12px"><span class="small mute" style="font-weight:600;display:block;margin-bottom:6px">Días de culto</span><div class="chk">${DIA.map((d, i) => `<label><input type="checkbox" name="d" value="${i}" ${i === 6 ? 'checked' : ''}>${d}</label>`).join('')}</div></div>
    <label class="f"><span>Hora</span><input type="time" name="h" value="19:00"></label>
    ${js.some(sirve) ? `<div class="chk" style="margin-bottom:12px"><label><input type="checkbox" name="sv" checked>Solo servidores activos (${js.filter(sirve).length})</label></div>` : ''}
    <div class="f" style="margin-bottom:12px"><span class="small mute" style="font-weight:600;display:block;margin-bottom:6px">Orden de culto (turnos a repartir)</span><div class="chk">${D.cfg.roles.map(r => `<label><input type="checkbox" name="r" value="${esc(r)}" checked>${esc(r)}</label>`).join('')}</div></div>
    <p class="small mute" style="margin-top:0">Tipo de culto según el sábado: ${(D.cfg.tiposSab || []).map((x, i) => `${i + 1}.º ${x ? esc(x.replace(/^Culto /, '')) : '<i>sin culto</i>'}`).join(' · ')}. <a href="#ajustes">Cambiar</a></p>
    <button class="pri" style="width:100%;justify-content:center">${ic('wand')} Generar vista previa</button>
  </form></div><div id="prev"></div>`;
  let F = [], rs = [], hora = '', jsU = js;
  const calc = () => { const on = F.filter(x => x.on), R = repartir(on, rs, jsU); return on.map((x, i) => ({fecha:x.fecha, hora, titulo:x.tipo, tipo:x.tipo, lugar:'', roles:R[i]})); };
  const draw = () => {
    const plan = calc(), pm = Object.fromEntries(plan.map(p => [p.fecha, p]));
    $('#prev').innerHTML = `<h2>Vista previa (${plan.length} cultos)</h2>
    <p class="small mute" style="margin-top:-6px">Desmarca los sábados en que no hay culto por otra programación. Si viene un pastor invitado, escribe su nombre y la predicación queda para él.</p>
    ${F.map((x, i) => { const p = pm[x.fecha]; return `<div class="card" style="${x.on ? '' : 'opacity:.6'}">
      <div class="row" style="align-items:flex-start"><div style="width:44px;text-align:center;flex:none"><b style="font-size:20px;display:block;line-height:1">${pd(x.fecha).getDate()}</b><span class="tag">${MES[pd(x.fecha).getMonth()].slice(0,3)}</span></div>
      <div style="flex:1;min-width:0"><div class="chk" style="margin-bottom:8px"><label><input type="checkbox" data-on="${i}" ${x.on ? 'checked' : ''}>${x.on ? 'Hay culto' : 'Sin culto (otra programación)'}</label></div>
      ${x.on ? `<select data-tp="${i}" style="margin-bottom:8px">${[...new Set([...TCULTO, 'Culto de jóvenes', x.tipo])].map(o => `<option ${o === x.tipo ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
      <input data-inv="${i}" value="${esc(x.inv)}" placeholder="Pastor invitado (opcional)" style="margin-bottom:8px">
      <div class="small">${Object.entries(p.roles).map(([r, v]) => `<span class="mute">${esc(r)}:</span> <b>${esc(rolNames(v))}</b>`).join('<br>')}</div>` : ''}</div></div></div>`; }).join('')}
    <div class="row"><button class="pri" id="sv">Guardar en la programación</button><button id="re">Volver a repartir</button></div>`;
    $$('[data-on]').forEach(c => c.onchange = () => { F[+c.dataset.on].on = c.checked; draw(); });
    $$('[data-tp]').forEach(c => c.onchange = () => { F[+c.dataset.tp].tipo = c.value; draw(); });
    $$('[data-inv]').forEach(c => c.onchange = () => { F[+c.dataset.inv].inv = c.value.trim(); draw(); });
    $('#re').onclick = draw;
    $('#sv').onclick = () => { const plan = calc(); if(!plan.length){ toast('No hay cultos marcados'); return; } plan.forEach(p => D.eventos[uid()] = p); save(); toast(`${plan.length} cultos agregados`); go('agenda');
      setTimeout(() => compartir('Rol de servicio', `*${D.cfg.grupo}* — Rol de servicio\n\n` + plan.map(evTexto).join('\n\n') + '\n\nSi no puedes cumplir tu turno, avisa con tiempo a la directiva. ¡Dios les bendiga! 🙌'), 100); };
  };
  $('#rf').onsubmit = ev => {
    ev.preventDefault(); const f = ev.target;
    const a = f.a.value, b = f.b.value, ds = $$('[name=d]:checked', f).map(x => +x.value); rs = $$('[name=r]:checked', f).map(x => x.value); hora = f.h.value; jsU = f.sv && f.sv.checked ? js.filter(sirve) : js;
    if(!a || !b || a > b || !ds.length || !rs.length){ toast('Revisa fechas, días y turnos'); return; }
    if(!js.length){ toast('Primero registra jóvenes'); return; }
    F = []; for(let d = pd(a); d <= pd(b); d.setDate(d.getDate() + 1)) if(ds.includes(d.getDay())){ const fe = iso(d), ya = vals(D.eventos).some(e => e.fecha === fe && TIPOS.includes(e.tipo)), tp = d.getDay() === 6 ? tipoSab(fe) : 'Culto de jóvenes'; F.push({fecha:fe, on:!!tp && !ya, tipo:tp || 'Culto especial', inv:''}); }
    if(F.length > 60){ toast('Máximo 60 cultos a la vez'); return; }
    draw(); $('#prev').scrollIntoView({behavior:'smooth'});
  };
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
  const js = J().filter(j => j.estado !== 'Inactivo'), R = repartir(falta.map(d => ({fecha:fechaDia(sm, d), inv:sm.cultos?.[d]?.predica || ''})), D.cfg.roles, js);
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
  <div class="card" style="margin-top:12px;background:linear-gradient(135deg,#6d28d9,#a21caf);color:#fff;border:0">
    <span class="small" style="opacity:.85;letter-spacing:.08em">SEMANA JUVENIL ${sm.anio}</span>
    <h1 style="margin:6px 0;color:#fff">«${esc(sm.lema)}»</h1>${sm.cita ? `<div style="opacity:.9">${esc(sm.cita)}</div>` : ''}
    <div style="margin-top:12px;padding:10px 12px;background:rgba(255,255,255,.15);border-radius:12px">📅 ${sm.lunes ? `Del ${DIA[pd(ini).getDay()]} ${fCorta(ini)} al ${DIA[pd(fin).getDay()]} ${fCorta(fin)} ${pd(fin).getFullYear()}` : '<b>Fecha por definir</b>'}</div></div>
  <div class="row" style="margin-bottom:6px"><button class="pri" id="fd">${ic('cal')} ${sm.lunes ? 'Cambiar fecha' : 'Definir fecha'}</button>${sm.lunes ? '<button id="qf">Quitar fecha</button>' : ''}<button id="es">Editar lema y días</button><button id="ss">${ic('share')} Compartir</button></div>
  ${sm.lunes ? '' : '<p class="small mute">Cuando sepan la fecha, tócala en «Definir fecha»: los cultos se agregan solos a la programación con su orden de culto repartido.</p>'}
  <h2>Cultos de la semana</h2>
  <div class="list">${ds.map(d => { const c = sm.cultos?.[d] || {}, e = vals(D.eventos).find(x => x.semana === id && +x.dia === d), f = sm.lunes ? fechaDia(sm, d) : '';
    return `<div class="item" data-dia="${d}" style="align-items:flex-start"><div style="width:52px;text-align:center;flex:none"><b style="font-size:${f ? 20 : 14}px;display:block;line-height:1.1">${f ? pd(f).getDate() : DIA[d].slice(0, 3)}</b><span class="tag">${f ? MES[pd(f).getMonth()].slice(0, 3) : 'por def.'}</span></div><div class="tx"><b>${DIA[d][0].toUpperCase() + DIA[d].slice(1)}${c.tema ? ': ' + esc(c.tema) : ''}</b><span style="display:block">${fHora(c.hora || sm.hora || '') || ''}${c.predica && !e ? ' · Predica: ' + esc(c.predica) : ''}</span>${e ? `<span class="small" style="display:block;margin-top:4px;color:var(--ink);line-height:1.5">${Object.entries(e.roles || {}).filter(([, v]) => rolNames(v)).map(([r, v]) => `<span class="mute">${esc(r)}:</span> ${esc(rolNames(v))}`).join(' · ')}</span>` : ''}</div>${e ? `<button class="sm" data-ev="${e.id}">Orden</button>` : ''}</div>`; }).join('')}</div>
  <p class="small mute">Toca un día para ponerle tema, hora o predicador (por ejemplo, un pastor invitado).${sm.lunes ? ' Con «Orden» editas el orden de culto completo.' : ''}</p>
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
const aseoJ = () => J().filter(j => j.estado !== 'Inactivo' && j.bautizado && !j.sinAseo); // los simpatizantes no hacen aseo; los bautizados sí, aunque no sean llenos
const aseoTexto = a => `🧹 *${fFecha(a.fecha)}*: ${(a.personas || []).map(jn).join(', ') || '—'}${a.area ? ' (' + a.area + ')' : ''}`;
function editAseo(id, pre = {}){
  const a = id ? D.aseo[id] : {fecha:sabados(hoy(), iso(new Date(Date.now() + 8 * 864e5)))[0], personas:[], ...pre};
  form(id ? 'Turno de aseo' : 'Nuevo turno de aseo', [
    {k:'fecha', label:'Fecha', type:'date', req:true, half:true},
    {k:'area', label:'Área (opcional)', half:true, ph:'Templo, baños…'},
    {k:'personas', label:'Encargados', type:'multi', opts:aseoJ().map(j => [j.id, j.nombre])},
    {k:'hecho', label:'Aseo realizado', type:'bool'}
  ], a, o => { if(!o.personas.length){ toast('Elige al menos un encargado'); return; } D.aseo[id || uid()] = {...(D.aseo[id] || {}), ...o}; }, id ? () => delete D.aseo[id] : null);
}
let verAseoPas = false;
VIEWS.aseo = V => {
  const all = vals(D.aseo).sort((a, b) => a.fecha.localeCompare(b.fecha)), fut = all.filter(a => a.fecha >= hoy()), pas = all.filter(a => a.fecha < hoy()).reverse();
  const fila = a => `<div class="item" data-as="${a.id}" style="align-items:flex-start;${a.fecha < hoy() && !a.hecho ? '' : ''}"><div style="width:44px;text-align:center;flex:none"><b style="font-size:20px;display:block;line-height:1">${pd(a.fecha).getDate()}</b><span class="tag">${MES[pd(a.fecha).getMonth()].slice(0,3)}</span></div><div class="tx"><b>${(a.personas || []).map(k => esc(jn(k))).join(', ') || '—'}</b><span>${DIA[pd(a.fecha).getDay()]}${a.area ? ' · ' + esc(a.area) : ''}</span></div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><button class="sm pill ${a.hecho ? 'ok' : a.fecha < hoy() ? 'bad' : ''}" data-ah="${a.id}" style="min-height:30px;border:0">${a.hecho ? '✓ Hecho' : a.fecha < hoy() ? 'No marcado' : 'Pendiente'}</button>${a.fecha >= hoy() ? `<div class="row" style="gap:4px">${(a.personas || []).filter(k => D.jovenes[k]?.tel).map(k => `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" title="Recordar a ${esc(jn(k))}" href="${waLink(D.jovenes[k].tel, `¡Hola ${jn(k).split(' ')[0]}! Te recordamos que el ${fFecha(a.fecha)} te toca el *aseo*${a.area ? ' (' + a.area + ')' : ''}. ¡Dios te bendiga! 🙏`)}">${ic('wa')}</a>`).join('')}</div>` : ''}</div></div>`;
  V.innerHTML = `<button class="sm" onclick="go('mas')">${ic('back')} Más</button>
  <h1 style="margin-top:12px">Aseo de los sábados</h1>
  <p class="mute" style="margin-top:-6px">Cronograma de aseo por turnos: el sistema reparte primero a quien hace más tiempo no le toca.</p>
  <div class="row" style="margin-bottom:12px"><button class="pri" id="gen">${ic('wand')} Generar cronograma</button>${fut.length ? `<button id="sha">${ic('share')} Compartir</button>` : ''}</div>
  <div id="agen"></div>
  ${fut.length ? `<h2>Próximos turnos</h2><div class="list">${fut.map(fila).join('')}</div>` : empty('broom', 'Aún no hay cronograma de aseo. Toca «Generar cronograma» para repartir los sábados entre los jóvenes.', '')}
  ${pas.length ? `<button class="sm" id="vp" style="margin-top:14px">${verAseoPas ? 'Ocultar' : 'Ver'} turnos anteriores (${pas.length})</button>${verAseoPas ? `<div class="list" style="margin-top:10px">${pas.map(fila).join('')}</div>` : ''}` : ''}`;
  fab(() => editAseo());
  $$('[data-as]', V).forEach(b => b.onclick = () => editAseo(b.dataset.as));
  $$('[data-ah]', V).forEach(b => b.onclick = e => { e.stopPropagation(); const a = D.aseo[b.dataset.ah]; a.hecho = !a.hecho; save(); render(); });
  const vp = $('#vp'); if(vp) vp.onclick = () => { verAseoPas = !verAseoPas; VIEWS.aseo(V); };
  const sh = $('#sha'); if(sh) sh.onclick = () => compartir('Aseo', `*${D.cfg.grupo}* — Cronograma de aseo\n\n${fut.map(aseoTexto).join('\n')}\n\nSi no puedes en tu fecha, cambia con otro joven y avisa a la directiva. ¡Gracias por servir! 🙌`);
  $('#gen').onclick = () => {
    const t = new Date(), a0 = hoy(), b0 = iso(new Date(t.getFullYear(), t.getMonth() + 2, 0));
    $('#agen').innerHTML = `<div class="card"><form id="gf"><div class="grid"><label class="f"><span>Desde</span><input type="date" name="a" value="${a0}"></label><label class="f"><span>Hasta</span><input type="date" name="b" value="${b0}"></label></div>
      <div class="grid"><label class="f"><span>Personas por sábado</span><input type="number" name="n" min="1" max="10" value="${D.cfg.porAseo || 2}"></label><label class="f"><span>Área (opcional)</span><input name="ar" placeholder="Templo"></label></div>
      <p class="small mute" style="margin-top:0">Participan ${aseoJ().length} jóvenes bautizados (llenos o no del Espíritu Santo). Los simpatizantes no hacen aseo. Para sacar a alguien, marca «No incluir en el aseo» en su ficha.</p>
      <button class="pri" style="width:100%;justify-content:center">Repartir</button></form><div id="ap"></div></div>`;
    $('#gf').onsubmit = ev => {
      ev.preventDefault(); const f = ev.target, n = Math.max(1, +f.n.value || 1), js = aseoJ();
      if(!js.length){ toast('Primero registra jóvenes'); return; }
      D.cfg.porAseo = n;
      const ya = new Set(vals(D.aseo).map(a => a.fecha)), fs = sabados(f.a.value, f.b.value).filter(x => !ya.has(x));
      if(!fs.length){ toast('Esos sábados ya tienen turno'); return; }
      const last = {}, cnt = {}; vals(D.aseo).forEach(a => (a.personas || []).forEach(k => { if(!last[k] || a.fecha > last[k]) last[k] = a.fecha; }));
      const plan = fs.map(fe => { const p = js.slice().sort((x, y) => (last[x.id] || '').localeCompare(last[y.id] || '') || (cnt[x.id] || 0) - (cnt[y.id] || 0) || Math.random() - .5).slice(0, n).map(j => j.id); p.forEach(k => { last[k] = fe; cnt[k] = (cnt[k] || 0) + 1; }); return {fecha:fe, personas:p, area:f.ar.value.trim(), hecho:false}; });
      $('#ap').innerHTML = `<h2>Vista previa</h2><pre class="share">${esc(plan.map(aseoTexto).join('\n'))}</pre><div class="row" style="margin-top:10px"><button class="pri" id="asv">Guardar</button><button id="are">Volver a repartir</button></div>`;
      $('#are').onclick = () => f.requestSubmit();
      $('#asv').onclick = () => { plan.forEach(p => D.aseo[uid()] = p); save(); toast(`${plan.length} sábados de aseo agregados`); render(); setTimeout(() => compartir('Aseo', `*${D.cfg.grupo}* — Cronograma de aseo\n\n${plan.map(aseoTexto).join('\n')}\n\n¡Gracias por servir! 🙌`), 100); };
    };
  };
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
  <p class="mute" style="margin-top:-6px">Quién ha servido, en qué y cuándo (según los cultos de la programación y el aseo). Arriba, quien menos ha servido.</p>
  <div class="tabs">${[['anio', 'Este año'], ['3m', 'Últimos 3 meses'], ['todo', 'Todo']].map(([k, l]) => `<button class="${perServ === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
  <div class="grid g4" style="margin-bottom:12px"><div class="stat"><b>${hechos.filter(x => D.jovenes[x.quien]).length}</b><span>servicios de jóvenes</span></div><div class="stat"><b>${filas.filter(f => f.n).length}</b><span>jóvenes han servido</span></div><div class="stat"><b>${filas.filter(f => !f.n).length}</b><span>aún no han servido</span></div><div class="stat"><b>${new Set(inv.map(x => x.quien)).size}</b><span>pastores / invitados</span></div></div>
  ${filas.length ? `<div class="list">${filas.map(f => `<div class="item" onclick="go('joven/${f.j.id}')" style="align-items:flex-start">${av(f.j.nombre)}<div class="tx"><b>${esc(f.j.nombre)} <span class="mute" style="font-weight:500">· ${f.n} ${f.n === 1 ? 'vez' : 'veces'}</span></b><span>${f.n ? `Última vez: ${fCorta(f.ult)}` : '<span style="color:var(--warn)">No ha servido en este período</span>'}${f.prox ? ` · Próximo: ${esc(f.prox.rol)} el ${fCorta(f.prox.fecha)}` : ''}</span>${f.n ? `<span style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px">${Object.entries(f.c).map(([r, n]) => `<span class="pill">${esc(r)} ${n}</span>`).join('')}</span>` : ''}</div></div>`).join('')}</div>` : empty('users', 'Registra jóvenes y arma el rol para ver aquí quién va sirviendo.', '')}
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
    <div class="row" style="margin-top:10px"><button class="pri" id="ics">${ic('cal')} Agregar al calendario</button>${perm === 'default' ? `<button id="ntf">${ic('bell')} Activar avisos</button>` : ''}<button id="shm">${ic('share')} Cumpleañeros del mes</button></div></div>
  <h2>Próximos 30 días</h2>
  ${pr.length ? `<div class="list">${pr.map(fila).join('')}</div>` : '<div class="card mute small">Nadie cumple años en los próximos 30 días.</div>'}
  ${MES.map((_, k) => (m0 + k) % 12).filter(i => porMes[i].length).map(i => `<h2>${capM(i)} <span class="mute" style="font-weight:500">(${porMes[i].length})</span></h2><div class="list">${porMes[i].map(fila).join('')}</div>`).join('')}
  ${sin.length ? `<div class="card small" style="margin-top:14px">Falta la fecha de nacimiento de ${sin.length}: ${sin.map(j => `<a href="#joven/${j.id}">${esc(j.nombre)}</a>`).join(', ')}.</div>` : ''}`;
  $('#ics').onclick = async () => { const c = cumplesICS(); if(!c.n){ toast('Nadie tiene fecha de nacimiento registrada'); return; } if(await descargar('cumpleanos-ministerio-ad.ics', new Blob([c.txt], {type:'text/calendar'}), 'Cumpleaños')) toast(`${c.n} cumpleaños listos: abre el archivo para agregarlos al calendario`); };
  const nt = $('#ntf'); if(nt) nt.onclick = async () => { try{ const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Avisos activados' : 'No se activaron los avisos'); }catch(e){} render(); };
  $('#shm').onclick = () => compartir('Cumpleañeros', `*${D.cfg.grupo}*\n🎂 Cumpleañeros de ${MES[m0]}\n\n${porMes[m0].length ? porMes[m0].map(j => `• ${pd(j.nac).getDate()} — ${j.nombre}`).join('\n') : 'Este mes no hay cumpleañeros.'}\n\n¡Felicidades! Dios les bendiga 🙌`);
};

/* Visitas */
const VTIPOS = ['Joven nuevo','Visita en casa','Llamada','Hospital','Otro'];
let fV = {q:'', f:'Todas'};
function editVisita(id, pre = {}){
  const v = id ? D.visitas[id] : {tipo:'Visita en casa', fecha:hoy(), estado:'Pendiente', ...pre};
  const nombres = J().map(j => j.nombre), dir = [...new Set(Object.values(D.directiva))].filter(k => D.jovenes[k]).map(jn);
  form(id ? 'Editar visita' : 'Nueva visita', [
    {k:'tipo', label:'Tipo', type:'select', opts:VTIPOS, half:true},
    {k:'estado', label:'Seguimiento', type:'select', opts:['Pendiente','Hecho'], half:true},
    {k:'nombre', label:'Nombre del joven', type:'list', opts:nombres, req:true, ph:'Escribe o elige del directorio'},
    {k:'fecha', label:'Fecha de visita', type:'date', req:true},
    {k:'encargado', label:'Encargado de la directiva', type:'list', opts:[...new Set([...dir, ...nombres])], ph:'Quién hizo o hará la visita'},
    {k:'notas', label:'Notas', type:'textarea', ph:'Cómo está, peticiones de oración, próximos pasos…'}
  ], v, o => {
    const j = J().find(x => x.nombre.toLowerCase() === o.nombre.trim().toLowerCase());
    const k = id || uid(); D.visitas[k] = {...(D.visitas[k] || {}), ...o, nombre:o.nombre.trim(), jovenId:j ? j.id : ''};
    toast('Visita guardada');
  }, id ? () => delete D.visitas[id] : null);
}
const visitaItem = v => { const tel = v.jovenId && D.jovenes[v.jovenId]?.tel; return `<div class="item" data-vi="${v.id}" style="align-items:flex-start">${av(v.nombre)}<div class="tx"><b>${esc(v.nombre)}</b><span>${fCorta(v.fecha)} ${pd(v.fecha).getFullYear()} · ${esc(v.tipo || '')}${v.encargado ? ' · ' + esc(v.encargado) : ''}</span>${v.notas ? `<span style="display:block;color:var(--ink);margin-top:2px">${esc(v.notas.length > 140 ? v.notas.slice(0, 140) + '…' : v.notas)}</span>` : ''}</div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><button class="sm pill ${v.estado === 'Hecho' ? 'ok' : 'warn'}" data-ve="${v.id}" style="min-height:30px;border:0">${v.estado === 'Hecho' ? '✓ Hecho' : 'Pendiente'}</button>${tel ? `<a class="btn sm" onclick="event.stopPropagation()" target="_blank" rel="noopener" href="${waLink(tel)}" aria-label="WhatsApp">${ic('wa')}</a>` : ''}</div></div>`; };
function bindVisitas(V){
  $$('[data-vi]', V).forEach(b => b.onclick = () => editVisita(b.dataset.vi));
  $$('[data-ve]', V).forEach(b => b.onclick = e => { e.stopPropagation(); const v = D.visitas[b.dataset.ve]; v.estado = v.estado === 'Hecho' ? 'Pendiente' : 'Hecho'; save(); render(); });
}
VIEWS.visitas = V => {
  const vs = vals(D.visitas).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const pend = vs.filter(v => v.estado !== 'Hecho');
  const sinVisita = J().filter(j => j.estado === 'Nuevo' && !vs.some(v => v.jovenId === j.id));
  const ries = enRiesgo().filter(j => !vs.some(v => v.jovenId === j.id && v.estado !== 'Hecho'));
  const q = fV.q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const l = vs.filter(v => (fV.f === 'Todas' || (fV.f === 'Pendientes' ? v.estado !== 'Hecho' : v.tipo === fV.f)) && (!q || `${v.nombre} ${v.encargado || ''} ${v.notas || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)));
  const chips = (t, l, tipo) => l.length ? `<div class="card"><b>${t} (${l.length})</b><p class="small mute" style="margin:2px 0 10px">Toca un nombre para registrar su visita.</p><div class="row">${l.map(j => `<button class="sm" data-nv="${j.id}" data-t="${tipo}">${av(j.nombre, 26)} ${esc(j.nombre)}</button>`).join('')}</div></div>` : '';
  V.innerHTML = `<h1>Visitas</h1>
  <p class="mute" style="margin-top:-8px">${pend.length} seguimientos pendientes · ${vs.length} visitas registradas</p>
  ${chips('Jóvenes nuevos sin visitar', sinVisita, 'Joven nuevo')}
  ${chips(`Faltaron a ${D.cfg.faltas} reuniones o más`, ries, 'Visita en casa')}
  <input class="search" id="vq" type="search" placeholder="Buscar por joven, encargado o notas" value="${esc(fV.q)}">
  <div class="tabs">${['Todas', 'Pendientes', ...VTIPOS].map(t => `<button class="${fV.f === t ? 'on' : ''}" data-f="${t}">${t}</button>`).join('')}</div>
  <div id="vl">${!vs.length ? empty('door', 'Aún no hay visitas. Registra las visitas a jóvenes nuevos o en casa: quién fue de la directiva y qué se habló.', '<button class="pri" id="nv1">Registrar visita</button>') : l.length ? `<div class="list">${l.map(visitaItem).join('')}</div>` : '<p class="mute" style="text-align:center">No hay visitas con ese filtro.</p>'}</div>`;
  fab(() => editVisita()); const n1 = $('#nv1'); if(n1) n1.onclick = () => editVisita();
  $('#vq').oninput = e => { fV.q = e.target.value; const p = e.target.selectionStart; VIEWS.visitas(V); const i = $('#vq'); i.focus(); i.setSelectionRange(p, p); };
  $$('[data-f]', V).forEach(b => b.onclick = () => { fV.f = b.dataset.f; VIEWS.visitas(V); });
  $$('[data-nv]', V).forEach(b => b.onclick = () => editVisita(null, {nombre:jn(b.dataset.nv), tipo:b.dataset.t}));
  bindVisitas(V);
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
  V.innerHTML = `<h1>Más</h1>
  <div class="card yo"><div class="avt">${esc((yoNombre() || '?')[0].toUpperCase())}</div><div style="flex:1;min-width:0"><b>${esc(yoNombre() || 'Sin nombre')}</b><div class="small mute">${esc([miCargo(), D.cfg.grupo].filter(Boolean).join(' · '))}</div></div><button class="sm" id="cNom">Cambiar</button></div>
  ${puedeInstalar() ? `<button class="card instb" id="mIns">${logo('ilogo')}<div style="flex:1;text-align:left"><b>Instalar la app</b><div class="small mute">Tenla en tu pantalla de inicio</div></div>${ic('download')}</button>` : ''}
  <div class="list">${[
    ['inicio','home','Panel de inicio', 'Resumen, cumpleaños y quién necesita visita'],
    ['cambios','list','Historial de cambios', (() => { const u = vals(D.cambios || {}).sort((a, b) => b.t.localeCompare(a.t))[0]; return u ? 'Último: ' + frase(u) : 'Quién agregó o modificó cada cosa'; })()],
    ['caja','cash','Ofrendas y finanzas', `Caja: ${money(saldo())} · Gastos de directiva · Presupuesto`],
    ['misiones','star','Ofrendas misioneras', `Fondo misionero: ${money(saldo('misiones'))}`],
    ['jovenes','upload','Importar o exportar jóvenes', 'Pega la lista desde Excel, Word o PDF · descarga a Excel'],
    ['cumples','cake','Cumpleaños', `${cumples(0, 30).length} en los próximos 30 días · recordatorios`],
    ['aseo','broom','Aseo de los sábados', (() => { const a = vals(D.aseo).filter(x => x.fecha >= hoy()).sort((x, y) => x.fecha.localeCompare(y.fecha))[0]; return a ? `Próximo: ${fCorta(a.fecha)} · ${(a.personas || []).map(jn).join(', ')}` : 'Cronograma de aseo por turnos'; })()],
    ['servicio','list','Registro de servicio', 'Quién ha servido y en qué'],
    ['semana','star','Semana juvenil', (() => { const sm = semActual(); return sm ? `«${sm.lema}» · ${sm.lunes ? 'semana del ' + fCorta(sm.lunes) : 'fecha por definir'}` : 'Lema general y cultos martes, jueves, sábado y domingo'; })()],
    ['rol','wand','Rol de servicio automático', 'Orden de culto de los sábados'],
    ['directiva','users','Directiva y actas', 'Cargos, reuniones y acuerdos'],
    ['tareas','tasks','Tareas', `${tareasPend().length} pendientes`],
    ['ajustes','gear','Ajustes, compartir y respaldo', SY.aready ? 'Datos compartidos en línea' : syncInfo() ? 'Conectado al grupo «' + syncInfo().gid + '»' : 'Comparte los datos entre los celulares de la directiva']
  ].map(([h, i, t, s]) => `<a class="item" href="#${h}" style="text-decoration:none">${ic(i)}<div class="tx"><b>${t}</b><span>${s}</span></div></a>`).join('')}</div>
  <p class="small mute" style="text-align:center">Administración juvenil · v${APPV}<br>${ART ? 'Los datos se comparten con quienes tengan acceso a esta página.' : enLinea() ? 'Datos compartidos con la directiva.' : 'Tus datos se guardan en este dispositivo.'}</p>`;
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
  <div class="card" style="background:linear-gradient(135deg,#0e7490,#6d28d9);color:#fff;border:0"><span style="opacity:.85">Fondo misionero</span><b style="display:block;font-size:30px">${money(saldo('misiones'))}</b><span class="small" style="opacity:.85">Recogido en ${m.slice(0, 4)}: ${money(anio)} · Enviado: ${money(env)}</span></div>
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
const COLS = ['jovenes','reuniones','eventos','caja','actas','tareas','visitas','aseo','semanas','cambios'], SING = ['cfg','directiva','promesas'];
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
    let cambio = false;
    qs.docChanges().forEach(c => {
      if(c.doc.metadata.hasPendingWrites) return;
      const k = c.doc.id;
      if(c.type === 'removed'){ if(k in SY.snap){ delete SY.snap[k]; aplicar(k, null); cambio = true; } return; }
      const x = c.doc.data().x, j = JSON.stringify(x);
      if(SY.snap[k] !== j){ SY.snap[k] = j; aplicar(k, x); cambio = true; }
    });
    estadoSync(qs.metadata.hasPendingWrites ? 'pend' : qs.metadata.fromCache ? 'offline' : 'ok');
    if(cambio){ guardaSnap(); saveLocal(); if($('.sheet') || document.activeElement?.matches('input,textarea,select')) SY.pend = true; else render(); }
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
    let cambio = false;
    qs.docChanges().forEach(c => {
      if(c.doc.metadata.hasPendingWrites) return;
      const k = c.doc.id;
      if(c.type === 'removed'){ if(k in SY.snap){ delete SY.snap[k]; aplicar(k, null); cambio = true; } return; }
      const x = c.doc.data().x, j = JSON.stringify(x);
      if(SY.snap[k] !== j){ SY.snap[k] = j; aplicar(k, x); cambio = true; }
    });
    estadoSync(qs.metadata.hasPendingWrites ? 'pend' : qs.metadata.fromCache ? 'offline' : 'ok');
    if(cambio){ guardaSnap(); saveLocal(); refresca(); }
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
iniciarSync();
if(!ART && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
