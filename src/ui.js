/* Eleganza Academia · Tablero financiero — interfaz (Daniel Financiero) */
(function () {
  'use strict';
  const C = window.EACore;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { env: null, ds: null, key: null, salt: null, auth: null, authHash: null, sede: 'Todas', mes: null, esc: 'vigente', dirty: false, psede: null,
    db: { ok: false, motivo: '', version: 0, estado: 'guardado', ultimo: null, timer: null, enCurso: null, otraVez: false } };
  let nsec = 0; const num = () => String(++nsec).padStart(2, '0');

  // ------------------------------------------------------------ formato
  const nf1 = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf0 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
  const fM = v => v == null || isNaN(v) ? '—' : (v < 0 ? '−$' : '$') + nf1.format(Math.abs(v) / 1e6) + 'M';
  const fP = v => v == null || isNaN(v) || !isFinite(v) ? '—' : (v < 0 ? '−' : '') + nf1.format(Math.abs(v) * 100) + '%';
  const fP2 = v => v == null ? '—' : new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(v * 100) + '%';
  const fN = v => v == null || isNaN(v) ? '—' : nf0.format(Math.round(v));
  const fPP = v => v == null || isNaN(v) ? '—' : (v >= 0 ? '+' : '−') + nf1.format(Math.abs(v) * 100) + ' pp';
  const sgn = v => v == null ? '' : v >= 0 ? 'up' : 'down';
  const varTxt = (a, b, bueno) => { // a real, b referencia
    if (a == null || b == null) return '';
    const d = a - b; const cls = (bueno === 'menos' ? -d : d) >= 0 ? 'up' : 'down';
    const pct = b ? d / Math.abs(b) : null;
    return '<span class="' + cls + '">' + (d >= 0 ? '+' : '−') + fM(Math.abs(d)).replace('−', '') + (pct != null && Math.abs(pct) < 10 ? ' (' + (pct >= 0 ? '+' : '−') + nf1.format(Math.abs(pct) * 100) + '%)' : '') + '</span>';
  };
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms || 3500); }
  const logo = dark => '<span class="df-logo' + (dark ? ' on-dark' : '') + '"><span class="dici"><span class="di">Di</span><span class="ci">Ci</span></span><span class="sep"></span><span class="word"><b>Daniel</b><span>Financiero</span><span class="dot">.</span></span></span>';
  const nombreMes = k => { if (C.esAnual(k)) return 'Año ' + C.keyParts(k).y; const t = C.keyLabel(k); return t.charAt(0).toUpperCase() + t.slice(1); };
  // Selección del tablero: vista (real | plan), año y mes ('AN' = todo el año). S.mes es la clave resultante.
  const aniosDe = v => v === 'plan' ? (S.ds.plan ? [S.ds.plan.anio] : []) : [...new Set(C.mesesReales(S.ds).map(k => C.keyParts(k).y))].sort();
  const mesesDe = (v, y) => (v === 'plan' ? C.mesesPlan(S.ds) : C.mesesReales(S.ds)).filter(k => C.keyParts(k).y === y);
  function fijarMes(k) { // deja la selección en una clave concreta (mes o año)
    if (!k) { const r = C.mesesReales(S.ds); k = r.length ? r[r.length - 1] : C.mesesPlan(S.ds)[0]; }
    if (!k) return;
    const { y, m } = C.keyParts(k);
    S.vista = (m == null ? aniosDe('real').includes(y) && S.vista !== 'plan' : C.mesesReales(S.ds).includes(k)) ? 'real' : 'plan';
    S.anio = y; S.mesSel = m == null ? 'AN' : m; S.mes = k;
  }
  function ajustarSeleccion() { // mantiene vista, año y mes dentro de lo que existe
    if (!C.mesesReales(S.ds).length) S.vista = 'plan';
    if (S.vista === 'plan' && !S.ds.plan) S.vista = 'real';
    const ys = aniosDe(S.vista); if (!ys.includes(S.anio)) S.anio = ys[ys.length - 1];
    const ms = mesesDe(S.vista, S.anio);
    if (S.mesSel !== 'AN' && !ms.includes(C.keyOf(S.anio, S.mesSel))) S.mesSel = ms.length ? C.keyParts(ms[ms.length - 1]).m : 'AN';
    S.mes = S.mesSel === 'AN' ? C.keyAnual(S.anio) : C.keyOf(S.anio, S.mesSel);
  }
  const sedeTxt = () => S.sede === 'Todas' ? 'la empresa' : S.sede;

  // ------------------------------------------------------------ arranque
  async function cargarEnvelope() {
    const inl = document.getElementById('ea-data');
    if (inl) return JSON.parse(inl.textContent);
    // 1) base de datos (guardado automático); 2) archivo publicado en el repositorio
    try {
      const r = await fetch('api/datos', { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.envelope) { S.db.ok = true; S.db.version = j.version; S.db.ultimo = j.updatedAt; return j.envelope; }
      if (r.status === 404) { S.db.ok = true; S.db.version = 0; }
      else S.db.motivo = j.error === 'sin_base' ? 'La base de datos todavía no está conectada al proyecto en Vercel.' : 'No se pudo leer la base de datos (' + (j.mensaje || r.status) + ').';
    } catch (e) { S.db.motivo = 'Sin conexión con la base de datos.'; }
    try { const r = await fetch('data/dataset.json', { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (e) { }
    return null;
  }

  // ------------------------------------------------------------ guardado automático en la base de datos
  function chipGuardado() {
    const d = S.db;
    if (!d.ok) return '<span class="gchip off" title="' + esc(d.motivo) + '">Sin base de datos</span>';
    const t = d.estado === 'guardando' ? 'Guardando…' : d.estado === 'pendiente' ? 'Cambios por guardar' : d.estado === 'error' ? 'No se guardó · reintentar' :
      'Guardado' + (d.ultimo ? ' ' + new Date(d.ultimo).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : '');
    return '<span class="gchip ' + d.estado + '" id="gchipbtn" title="' + esc(d.msg || 'Los cambios se guardan solos en la base de datos cifrada') + '">' + t + '</span>';
  }
  function pintarChip() { document.querySelectorAll('.gchip-wrap').forEach(el => { el.innerHTML = chipGuardado(); const b = el.querySelector('#gchipbtn'); if (b && S.db.estado === 'error') b.onclick = () => guardarAhora(); }); }
  /** Marca cambios y los guarda solos (con una pausa corta para agrupar ediciones seguidas). */
  function persistir(inmediato) {
    S.dirty = true;
    if (!S.db.ok) { pintarChip(); return; }
    S.db.estado = 'pendiente'; pintarChip();
    clearTimeout(S.db.timer);
    S.db.timer = setTimeout(guardarAhora, inmediato ? 0 : 900);
  }
  async function guardarAhora(cambioClave) {
    if (!S.db.ok) return false;
    if (S.db.enCurso) { S.db.otraVez = true; return S.db.enCurso; }
    clearTimeout(S.db.timer);
    S.db.estado = 'guardando'; pintarChip();
    S.db.enCurso = (async () => {
      try {
        const nueva = cambioClave || null;
        const env = await C.encryptDataset(S.ds, nueva ? nueva.key : S.key, nueva ? nueva.salt : S.salt, nueva ? nueva.authHash : S.authHash);
        const r = await fetch('api/datos', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.auth }, body: JSON.stringify({ envelope: env, baseVersion: S.db.version }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok) {
          S.db.version = j.version; S.db.ultimo = j.updatedAt; S.db.estado = 'guardado'; S.db.msg = ''; S.env = env; S.dirty = false;
          if (nueva) { S.key = nueva.key; S.salt = nueva.salt; S.auth = nueva.auth; S.authHash = nueva.authHash; }
          return true;
        }
        S.db.estado = 'error';
        if (r.status === 409) { S.db.msg = 'Otra persona guardó cambios'; conflicto(j.version); }
        else if (r.status === 401) { S.db.msg = 'La clave con la que entró no tiene permiso de escritura en la base.'; toast(S.db.msg, 7000); }
        else { S.db.msg = 'Error al guardar: ' + (j.mensaje || j.error || r.status); toast(S.db.msg + '. Toque el indicador para reintentar.', 7000); }
        return false;
      } catch (e) { S.db.estado = 'error'; S.db.msg = 'Sin conexión: ' + e.message; toast('No se pudo guardar (sin conexión). Toque el indicador para reintentar.', 7000); return false; }
      finally {
        S.db.enCurso = null; pintarChip();
        if (S.db.otraVez) { S.db.otraVez = false; if (S.db.estado !== 'error') persistir(true); }
      }
    })();
    return S.db.enCurso;
  }
  function conflicto(versionServidor) {
    const m = modal('<h3>Otra persona guardó cambios</h3><p class="muted">Mientras usted trabajaba, alguien más guardó una versión nueva del tablero (versión ' + versionServidor + '). Elija qué hacer con sus cambios.</p>' +
      '<div class="row-actions"><button class="btn ghost" id="crec">Cargar la versión guardada</button><button class="btn" id="cmio">Guardar mis cambios encima</button></div>');
    $('#cmio', m).onclick = () => { m.remove(); S.db.version = versionServidor; guardarAhora(); };
    $('#crec', m).onclick = async () => {
      m.remove();
      try {
        const r = await fetch('api/datos', { cache: 'no-store' }); const j = await r.json();
        S.ds = await C.decryptWithKey(j.envelope, S.key); S.env = j.envelope; S.db.version = j.version; S.db.ultimo = j.updatedAt; S.db.estado = 'guardado'; S.dirty = false;
        if (S.ds.params) C.recalcular(S.ds); render(); toast('Se cargó la versión guardada.');
      } catch (e) { toast('La clave cambió en la otra versión: vuelva a entrar.', 6000); S.ds = null; renderLogin(); }
    };
  }
  window.addEventListener('beforeunload', e => { if (S.ds && (S.db.estado === 'pendiente' || S.db.estado === 'guardando' || (!S.db.ok && S.dirty))) { e.preventDefault(); e.returnValue = ''; } });
  function descargarRespaldo() { const env = S.env; return C.encryptDataset(S.ds, S.key, S.salt, S.authHash).then(guardar).then(() => { if (!S.db.ok) S.dirty = false; S.env = S.env || env; }); }
  async function boot() {
    S.env = await cargarEnvelope();
    renderLogin();
  }
  function renderLogin(err) {
    $('#app').innerHTML = '<div class="login"><form class="login-card" id="lf">' + logo(true) +
      '<div style="margin-top:28px"><span class="pill">Tablero financiero</span></div>' +
      '<h1>Eleganza Academia</h1><p>Resultados reales por sede frente al plan financiero 2027. Ingrese la clave de acceso.</p>' +
      (S.env ? '<input type="password" id="pin" autocomplete="current-password" placeholder="Clave de acceso" autofocus><button class="btn" type="submit">Entrar</button>'
        : '<p>No se encontró el archivo de datos (data/dataset.json).</p>') +
      '<div class="err" id="lerr">' + esc(err || '') + '</div></form></div>';
    const f = $('#lf');
    f && f.addEventListener('submit', async ev => {
      ev.preventDefault(); const pin = $('#pin').value; if (!pin) return;
      $('#lerr').textContent = 'Abriendo…';
      try {
        const r = await C.decryptDataset(S.env, pin);
        S.ds = r.ds; S.key = r.key; S.salt = C.b64d(S.env.kdf.salt); S.auth = r.auth; S.authHash = r.authHash;
        if (!S.ds.params) S.esc = 'base'; else C.recalcular(S.ds);
        fijarMes();
        render();
      } catch (e) { $('#lerr').textContent = e.code === 'bad_pin' ? 'Clave incorrecta.' : 'No se pudo abrir: ' + e.message; }
    });
  }

  // ------------------------------------------------------------ datos de la vista
  function vista() {
    const ds = S.ds, k = S.mes, s = S.sede;
    const enReal = S.vista !== 'plan';
    const R = enReal ? C.real(ds, k, s) : null, P = C.plan(ds, S.esc, k, s);
    let kPrev = C.addMonths(k, -1);
    if (!C.esAnual(k)) { const rs = C.mesesReales(ds).filter(x => x < k); if (enReal && !ds.reales[kPrev] && rs.length) kPrev = rs[rs.length - 1]; } // mes sin informe (abril): compara con el último cargado
    const Rp = enReal ? C.real(ds, kPrev, s) : null;
    return { R, P, Rp, kPrev, hayReal: !!R };
  }
  function meses() {
    const set = new Set([...C.mesesReales(S.ds), ...C.mesesPlan(S.ds)]);
    return [...set].sort();
  }

  // ------------------------------------------------------------ render principal
  function render() {
    const ds = S.ds;
    if (location.hash === '#simulador' && !S.simIni) { S.simIni = true; return renderSim(); }
    if (location.hash === '#plan2027' && !S.simIni) { S.simIni = true; return renderPlan(); }
    if (location.hash) history.replaceState(null, '', location.pathname);
    S.simIni = true;
    ajustarSeleccion();
    const enPlan = S.vista === 'plan', hayReal = C.mesesReales(ds).length > 0;
    const msAnio = mesesDe(S.vista, S.anio);
    const optsAnio = aniosDe(S.vista).map(y => '<option value="' + y + '"' + (y === S.anio ? ' selected' : '') + '>' + y + '</option>').join('');
    const optsMes = '<option value="AN"' + (S.mesSel === 'AN' ? ' selected' : '') + '>Todo el año</option>' +
      msAnio.map(k => { const m = C.keyParts(k).m; return '<option value="' + m + '"' + (m === S.mesSel ? ' selected' : '') + '>' + C.MESES[m - 1].charAt(0).toUpperCase() + C.MESES[m - 1].slice(1) + '</option>'; }).join('');
    const optsSede = ['Todas'].concat(C.NOMBRES_SEDES).map(n => '<option' + (n === S.sede ? ' selected' : '') + ' value="' + esc(n) + '">' + (n === 'Todas' ? 'Todas las sedes' : esc(n)) + '</option>').join('');
    const optsEsc = Object.entries(C.ESCENARIOS).map(([k, t]) => '<option value="' + k + '"' + (k === S.esc ? ' selected' : '') + '>' + t + '</option>').join('');
    const V = vista();
    const ctx = esc(S.sede === 'Todas' ? 'Todas las sedes' : S.sede) + '<span class="ctx-sep">/</span>' + esc(nombreMes(S.mes)) + (enPlan ? ' · plan' : ' · real') + '<span class="ctx-sep">/</span><span class="ctx-soft">' + (enPlan ? '' : 'vs ') + esc(C.ESCENARIOS[S.esc]) + '</span>';
    const lateral =
      '<div class="side-group"><div class="side-label">Filtros</div>' +
      '<div class="sfield"><label>Ver</label><div class="seg seg-full" role="group" aria-label="Ver resultado real o plan"><button type="button" class="seg-b' + (!enPlan ? ' on' : '') + '" data-vista="real"' + (hayReal ? '' : ' disabled') + '>Resultado real</button><button type="button" class="seg-b' + (enPlan ? ' on' : '') + '" data-vista="plan"' + (ds.plan ? '' : ' disabled') + '>Plan</button></div></div>' +
      '<div class="sfield"><label for="fsede">Sede</label><select id="fsede">' + optsSede + '</select></div>' +
      '<div class="sfield sfield-2"><div><label for="fanio">Año</label><select id="fanio">' + optsAnio + '</select></div><div><label for="fmes">Mes</label><select id="fmes">' + optsMes + '</select></div></div>' +
      '<div class="sfield"><label for="fesc">' + (enPlan ? 'Escenario del plan' : 'Comparar con') + '</label><select id="fesc">' + optsEsc + '</select></div></div>' +
      navTablero(ds) +
      '<div class="side-foot"><button class="btn small block solo-movil" id="bcargar2">Cargar informes</button>' +
      '<button class="sbtn abrir-plan">Plan 2027 y metas</button><button class="sbtn abrir-sim">Simulador 2027</button>' + (ds.params ? '<button class="sbtn" id="bparam">Parámetros</button>' : '') + '<button class="sbtn" id="bconf">Configuración</button></div>';
    $('#app').innerHTML = shell('Tablero financiero', lateral, ctx + '</div><button class="btn small solo-escritorio" id="bcargar">Cargar informes</button><div style="display:none">',
      (!S.db.ok && S.dirty ? '<div class="aviso aviso-top">' + esc(S.db.motivo) + ' Los cambios quedan solo en este navegador. <a href="#" id="bguardar2">Descargar respaldo (dataset.json)</a></div>' : '') +
      hero(V) + '<main>' + kpis(V) + (nsec = 0, '') + secResultados(V) + secPresupuesto(V) + secGastos(V) + secSocios(V) + secTendencia() + secSedes() + secCapacidad() + secCursos() + '</main>' + footer());
    activarShell(true);
    $('#fsede').onchange = e => { S.sede = e.target.value; render(); };
    $('#fmes').onchange = e => { S.mesSel = e.target.value === 'AN' ? 'AN' : +e.target.value; render(); };
    $('#fanio').onchange = e => { S.anio = +e.target.value; render(); };
    document.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => { if (b.disabled || S.vista === b.dataset.vista) return; S.vista = b.dataset.vista; render(); });
    $('#fesc').onchange = e => { S.esc = e.target.value; render(); };
    $('#bcargar').onclick = modalCargar; $('#bcargar2').onclick = modalCargar;
    $('#bconf').onclick = modalConfig;
    document.querySelectorAll('[data-sec="v-plan"], .abrir-plan').forEach(a => a.addEventListener('click', e => { e.preventDefault(); renderPlan(); window.scrollTo(0, 0); }));
    document.querySelectorAll('[data-sec="s-sim"], .abrir-sim').forEach(a => a.addEventListener('click', e => { e.preventDefault(); renderSim(); window.scrollTo(0, 0); }));
    if ($('#bparam')) $('#bparam').onclick = () => { S.psede = S.sede !== 'Todas' ? S.sede : S.psede; renderParams(); window.scrollTo(0, 0); };
    if ($('#bguardar2')) $('#bguardar2').onclick = e => { e.preventDefault(); guardarParams().then(render); };
    pintarChip();
    document.querySelectorAll('.tarea-est').forEach(el => el.onchange = () => { S.ds.params.tareas[+el.dataset.i].estado = el.value; persistir(); });
    document.querySelectorAll('tr[data-sede]').forEach(tr => tr.onclick = () => { S.sede = tr.dataset.sede; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // ------------------------------------------------------------ navegación lateral (distribución tipo documentación)
  const NAV = [
    ['Resumen', [['s-top', 'Resumen']]],
    ['Resultados', [['s-res', 'Estado de resultados'], ['s-pre', 'Presupuesto vs ejecución'], ['s-gas', 'Gastos'], ['s-soc', 'Pagos a socios'], ['s-ten', 'Tendencia']]],
    ['Sedes y cursos', [['s-sed', 'Resultado por sede'], ['s-cap', 'Capacidad y ocupación'], ['s-cur', 'Detalle por curso']]],
    ['Plan 2027', [['v-plan', 'Plan 2027 y metas'], ['s-sim', 'Simulador de escenarios']]]
  ];
  function navTablero(ds) {
    const existe = id => id === 's-top' || (id === 's-soc' ? Object.values(ds.reales || {}).some(r => r.participacion) : null) || (id !== 's-soc') && (ds.params ? id !== 's-cri' : !['s-cap', 's-pre', 's-cur'].includes(id));
    let n = 0;
    return '<nav class="side-nav" id="snav">' + NAV.map(([g, items]) => {
      const its = items.filter(([id]) => existe(id));
      return its.length ? '<div class="side-label">' + g + '</div>' + its.map(([id, t]) => '<a href="#' + id + '" data-sec="' + id + '" data-q="' + esc(norm(t)) + '">' + (id === 's-top' ? '' : '<span class="nn">' + String(++n).padStart(2, '0') + '</span>') + esc(t) + '</a>').join('') : '';
    }).join('') + '<div id="snav-sedes"></div></nav>';
  }
  const norm = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function shell(subtitulo, lateral, ctx, contenido) {
    return '<div class="shell"><aside class="side" id="side">' +
      '<div class="side-head">' + logo(false) + '<div class="side-client"><b>Eleganza Academia</b><span>' + subtitulo + '</span></div></div>' +
      '<div class="side-search"><input type="search" id="navq" placeholder="Buscar sección o sede" autocomplete="off"><kbd>/</kbd></div>' + lateral + '</aside>' +
      '<div class="side-backdrop" id="sback"></div>' +
      '<div class="main-col"><div class="ctxbar"><button class="burger" id="bburger" aria-label="Abrir menú"><span></span><span></span><span></span></button><div class="ctx">' + ctx + '</div><span class="gchip-wrap">' + chipGuardado() + '</span></div>' + contenido + '</div></div>';
  }
  let spy = null;
  function activarShell(conSpy) {
    const side = $('#side'), back = $('#sback');
    const cerrar = () => { side.classList.remove('open'); back.classList.remove('on'); };
    $('#bburger').onclick = () => { side.classList.add('open'); back.classList.add('on'); };
    back.onclick = cerrar;
    side.querySelectorAll('.side-nav a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const el = document.getElementById(a.dataset.sec); if (!el) return;
      e.preventDefault(); cerrar();
      window.scrollTo({ top: a.dataset.sec === 's-top' ? 0 : el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'smooth' });
      history.replaceState(null, '', '#' + a.dataset.sec);
    }));
    // buscador: filtra secciones y propone sedes (en el tablero cambia el filtro; en parámetros abre la sede)
    const q = $('#navq'), cajaSedes = $('#snav-sedes');
    q.oninput = () => {
      const t = norm(q.value.trim());
      side.querySelectorAll('.side-nav a[data-q]').forEach(a => a.classList.toggle('oculto', !!t && !a.dataset.q.includes(t)));
      side.querySelectorAll('.side-nav .side-label').forEach(l => { let x = l.nextElementSibling, vis = false; while (x && x.tagName === 'A') { if (!x.classList.contains('oculto')) vis = true; x = x.nextElementSibling; } l.classList.toggle('oculto', !vis); });
      if (cajaSedes) {
        const ss = t ? C.NOMBRES_SEDES.filter(n => norm(n).includes(t)) : [];
        cajaSedes.innerHTML = ss.length ? '<div class="side-label">Ver sede</div>' + ss.map(n => '<a href="#" class="sede-link" data-sede-nav="' + esc(n) + '">' + esc(n) + '</a>').join('') : '';
        cajaSedes.querySelectorAll('[data-sede-nav]').forEach(a => a.onclick = e => { e.preventDefault(); S.sede = a.dataset.sedeNav; render(); window.scrollTo(0, 0); });
      }
    };
    q.onkeydown = e => {
      if (e.key === 'Enter') { const v = [...side.querySelectorAll('.side-nav a')].find(a => !a.classList.contains('oculto') && a.offsetParent); if (v) { e.preventDefault(); v.click(); q.value = ''; q.oninput(); } }
      if (e.key === 'Escape') { q.value = ''; q.oninput(); q.blur(); }
    };
    // sección activa según el scroll
    if (spy) spy.disconnect();
    if (conSpy && 'IntersectionObserver' in window) {
      const links = Object.fromEntries([...side.querySelectorAll('.side-nav a[data-sec]')].map(a => [a.dataset.sec, a]));
      const marcar = id => Object.entries(links).forEach(([k, a]) => a.classList.toggle('on', k === id));
      marcar('s-top');
      spy = new IntersectionObserver(ents => {
        const vis = ents.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) marcar(vis.target.id);
      }, { rootMargin: '-72px 0px -65% 0px' });
      Object.keys(links).forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });
    }
  }
  if (!window.__atajoNav) {
    window.__atajoNav = true;
    document.addEventListener('keydown', e => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && !/INPUT|TEXTAREA|SELECT/.test(tag) && $('#navq')) { e.preventDefault(); $('#navq').focus(); }
    });
  }

  // ------------------------------------------------------------ hero + narrativa
  function hero(V) {
    const k = S.mes; const escN = C.ESCENARIOS[S.esc].toLowerCase();
    let txt = '';
    if (V.R) {
      const R = V.R;
      txt = 'En ' + C.keyLabel(k) + (R.meses && R.meses < 12 ? ' (' + R.meses + ' meses con informe: ' + R.mesesKeys.map(x => C.keyLabel(x, true).split(' ')[0]).join(', ') + ')' : '') + ' ' + esc(sedeTxt()) + ' facturó <b>' + fM(R.ing) + '</b> con un margen de contribución de <b>' + fP(R.mcP) + '</b>. ' +
        'Después de ' + fM(R.fijos) + ' en gastos fijos de sede, ' + fM(R.pau) + ' de pauta (' + fP(R.pauP) + ' de las ventas) y ' + fM(R.corp + R.fin) + ' de corporativo y financieros, ' +
        'la utilidad antes de impuestos fue <b>' + fM(R.uai) + '</b>, ' + fP(R.uaiP) + ' de las ventas. ';
      if (V.P) {
        const dI = V.P.ing ? R.ing / V.P.ing - 1 : null;
        txt += 'Frente al ' + escN + ', las ventas quedaron ' + (dI >= 0 ? 'arriba ' : 'abajo ') + fP(Math.abs(dI)) + ' y la utilidad ' + (R.uai >= V.P.uai ? fM(R.uai - V.P.uai) + ' por encima' : fM(V.P.uai - R.uai) + ' por debajo') + ' de lo previsto. ';
      } else if (V.Rp) {
        txt += 'Frente a ' + C.keyLabel(V.kPrev) + ', las ventas ' + (R.ing >= V.Rp.ing ? 'subieron ' : 'bajaron ') + fP(Math.abs(R.ing / V.Rp.ing - 1)) + ' y la utilidad cambió ' + fM(R.uai - V.Rp.uai) + '. ';
      }
      if (R.pe != null) txt += 'El punto de equilibrio fue ' + fM(R.pe) + ': ' + (R.ms >= 0 ? 'las ventas lo superaron en ' + fP(R.ms) + ', un margen de seguridad ' + (R.ms < 0.05 ? 'muy estrecho' : 'cómodo') + '.' : 'faltó ' + fP(-R.ms) + ' de ventas para cubrir todos los gastos.');
      if (S.sede === 'Todas') {
        const filas = C.porSede(S.ds, k, S.esc).filter(x => x.real);
        const pos = filas.filter(x => x.real.uai > 0).length;
        const peores = filas.slice().sort((a, b) => a.real.uai - b.real.uai).slice(0, 3).filter(x => x.real.uai < 0);
        txt += ' ' + pos + ' de ' + filas.length + ' sedes cerraron con utilidad' + (peores.length ? '; las que más restan son ' + peores.map(x => esc(x.sede) + ' (' + fM(x.real.uai) + ')').join(', ') + '.' : '.');
      }
    } else if (V.P) {
      const P = V.P;
      txt = (S.vista === 'plan' ? 'Para ' + C.keyLabel(k) + ' el ' : 'Aún no se ha cargado el informe a socios de ' + C.keyLabel(k) + '. Para este mes el ') + escN + ' proyecta para ' + esc(sedeTxt()) + ' ingresos de <b>' + fM(P.ing) + '</b>, margen de contribución de <b>' + fP(P.mcP) + '</b> y utilidad antes de impuestos de <b>' + fM(P.uai) + '</b> (' + fP(P.uaiP) + '). ' +
        'El punto de equilibrio previsto es ' + fM(P.pe) + ', con un margen de seguridad de ' + fP(P.ms) + '.';
    }
    return '<section class="hero" id="s-top"><div class="hero-in"><span class="pill">' + (V.R ? 'Resultados reales' : 'Plan financiero ' + (S.ds.plan ? S.ds.plan.anio : '')) + '</span>' +
      '<h1>' + esc(S.sede === 'Todas' ? 'Eleganza Academia' : S.sede) + '</h1><p class="sub">' + nombreMes(k) + (S.sede === 'Todas' ? ' · consolidado de 24 sedes' : ' · sede') +
      '<span class="badge-mes">' + esc(V.R ? (V.P ? 'Comparación: ' + C.ESCENARIOS[S.esc] : V.Rp ? 'Comparación: ' + C.keyLabel(V.kPrev) : (C.esAnual(k) ? 'Sin año anterior para comparar' : 'Primer mes cargado: sin referencia')) : 'Proyección: ' + C.ESCENARIOS[S.esc]) + '</span></p>' +
      '<p class="narr">' + txt + '</p></div></section>';
  }

  // ------------------------------------------------------------ KPIs
  function kpis(V) {
    const X = V.R || V.P; if (!X) return '';
    const ref = V.R ? (V.P || V.Rp) : null; const refN = V.R ? (V.P ? 'Plan' : C.esAnual(S.mes) ? 'Año ant.' : 'Mes ant.') : 'Plan';
    const cap = (a, b, fmt, bueno) => ref ? refN + ': ' + fmt(b) + ' · ' + (fmt === fP ? '<span class="' + (((bueno === 'menos' ? -1 : 1) * (a - b)) >= 0 ? 'up' : 'down') + '">' + fPP(a - b) + '</span>' : varTxt(a, b, bueno)) : (V.R ? '' : 'Proyección del ' + C.ESCENARIOS[S.esc].toLowerCase());
    const card = (lab, val, c, neg) => '<div class="kpi"><div class="lab">' + lab + '</div><div class="val' + (neg ? ' neg' : '') + '">' + val + '</div><div class="cap">' + c + '</div></div>';
    let h = '<div class="kpis">' +
      card('Ingresos', fM(X.ing), cap(X.ing, ref && ref.ing, fM)) +
      card('Margen de contribución', fP(X.mcP), cap(X.mcP, ref && ref.mcP, fP)) +
      card('Gastos fijos de sede', fM(X.fijos), cap(X.fijos, ref && ref.fijos, fM, 'menos')) +
      card('Pauta / ingresos', fP(X.pauP), cap(X.pauP, ref && ref.pauP, fP, 'menos')) +
      card('Utilidad antes de impuestos', fM(X.uai), cap(X.uai, ref && ref.uai, fM), X.uai < 0) +
      card('Punto de equilibrio', fM(X.pe), 'Margen de seguridad: <span class="' + sgn(X.ms) + '">' + fP(X.ms) + '</span>');
    if (S.ds.params) {
      const T = C.capacidad(S.ds, S.sede);
      h += card('Ocupación de franjas', fP(T.ocupFranjas), fN(T.grupos) + ' grupos en ' + fN(T.franjas) + ' franjas · ' + T.salones + ' salones');
      h += card('Estudiantes activos', fN(T.estudiantes), fP(T.ocupCupos) + ' de ' + fN(T.cupos) + ' cupos · deserción ' + fP(T.desercion));
    }
    if (S.sede === 'Todas') {
      const filas = C.porSede(S.ds, S.mes, S.esc).map(x => S.vista === 'plan' ? x.plan : x.real).filter(Boolean);
      const pos = filas.filter(x => x.uai > 0).length;
      h += card('Sedes con utilidad', pos + ' de ' + filas.length, V.R ? (C.esAnual(S.mes) ? 'Resultado real acumulado del año' : 'Resultado real del mes') : 'Según el ' + C.ESCENARIOS[S.esc].toLowerCase());
    } else if (!S.ds.params) {
      const cp = S.ds.plan && S.ds.plan.capacidad[S.sede];
      if (cp) h += card('Ocupación de franjas', fP(cp.ocupHist), cp.salones + ' salones · ' + cp.franjas + ' franjas · plan 2027: ' + fP(cp.ocup2027));
    }
    return h + '</div>';
  }

  // ------------------------------------------------------------ 01 estado de resultados
  function secResultados(V) {
    const X = V.R, P = V.P, Rp = V.Rp;
    // Orden de columnas: primero las referencias (periodo anterior, plan) y a la derecha el periodo elegido
    const cols = [];
    if (X && Rp) cols.push([nombreMes(V.kPrev), L => Rp[L.k], null, 'Rp']);
    if (P) cols.push([X ? C.ESCENARIOS[S.esc] : nombreMes(S.mes) + ' · plan', L => L.g ? null : P[L.k], null, 'P']);
    if (X) { cols.push([nombreMes(S.mes), L => X[L.k], null, 'X']); cols.push(['% ventas', L => X.ing ? X[L.k] / X.ing : null, 'pct']); }
    if (X && Rp) cols.push([C.esAnual(S.mes) ? 'Var. vs año ant.' : 'Var. vs mes ant.', L => X[L.k] - Rp[L.k], 'var', 'Rp']);
    if (X && P) cols.push(['Var. vs plan', L => L.g ? null : X[L.k] - P[L.k], 'var', 'P']);
    if (!cols.length) return '';
    const costo = new Set(['cvEst', 'cvDoc', 'cvIns', 'cv', 'bonCom', 'imp', 'bon', 'personal', 'arriendo', 'servicios', 'mantenimiento', 'otros', 'iva', 'fijos', 'pau', 'corp', 'fin']);
    let rows = '';
    for (const L of C.LINEAS) {
      if (!X && L.g) continue;
      const cls = L.total ? (L.k === 'uai' ? 'tot' : 'sub') : L.sub ? 'sub' : L.g ? 'det' : '';
      rows += '<tr class="' + cls + '"><td>' + esc(L.t) + '</td>' + cols.map(([, fn, kind]) => {
        const v = fn(L);
        if (v == null) return '<td>—</td>';
        if (kind === 'pct') return '<td>' + fP(v) + '</td>';
        if (kind === 'var') { const bueno = costo.has(L.k) ? -v : v; return '<td class="' + (Math.abs(v) < 1 ? '' : bueno >= 0 ? 'pos' : 'neg') + '">' + (v >= 0 ? '+' : '') + fM(v) + '</td>'; }
        return '<td class="' + (v < 0 ? 'neg' : '') + '">' + fM(v) + '</td>';
      }).join('') + '</tr>';
      if (L.k === 'mc') rows += '<tr class="det"><td>Margen de contribución %</td>' + cols.map(([n, fn, kind, sk]) => {
        const src = sk === 'X' ? X : sk === 'P' ? P : sk === 'Rp' ? Rp : null;
        if (kind === 'var') { const a = X, b = sk === 'P' ? P : Rp; return '<td>' + (a && b ? fPP(a.mcP - b.mcP) : '') + '</td>'; }
        return '<td>' + (src && kind !== 'pct' ? fP(src.mcP) : '') + '</td>';
      }).join('') + '</tr>';
    }
    if (X) {
      const extra = [['Adecuaciones extraordinarias (no recurrentes)', 'extra'], ['Compra de activos fijos (informativo)', 'capex'], ['Utilidad neta socios según el informe', 'socios']];
      rows += extra.map(([t, k]) => '<tr class="det"><td>' + t + '</td>' + cols.map(c => c[3] === 'X' && c[2] !== 'var' ? '<td class="' + (X[k] < 0 ? 'neg' : '') + '">' + fM(X[k]) + '</td>' : c[3] === 'Rp' && c[2] !== 'var' && Rp ? '<td class="' + (Rp[k] < 0 ? 'neg' : '') + '">' + fM(Rp[k]) + '</td>' : '<td></td>').join('') + '</tr>').join('');
      // retiros por pagos a socios de sede (hoja PARTICIPACION del informe)
      const kX = S.mes, kR = V.kPrev, PX = V.R ? C.pagosSocios(S.ds, kX, S.sede) : null, PR = V.R && Rp && kR ? C.pagosSocios(S.ds, kR, S.sede) : null;
      if (PX && PX.conDatos) {
        const lin = [['Participación de socios de sede', 'part', -1, 'det'], ['&nbsp;&nbsp;Pagos a socios (80% de los saldos positivos)', 'pago', 1, 'det'], ['&nbsp;&nbsp;Provisión 20% retenida por la empresa', 'prov', 1, 'det'], ['&nbsp;&nbsp;Socios con sedes en rojo, sin pago', 'rojo', 1, 'det'],
          ['Utilidad para CEINDER', 'ceinder', 1, 'sub'], ['Queda en la empresa después de pagar a socios', 'queda', 1, 'sub']];
        rows += lin.map(([t, k, sg, cl]) => '<tr class="' + cl + '"><td>' + t + '</td>' + cols.map(c => {
          const o = c[3] === 'X' && c[2] !== 'var' ? PX : c[3] === 'Rp' && c[2] !== 'var' && PR && PR.conDatos ? PR : null;
          const v = o ? sg * o[k] : null;
          return o ? '<td class="' + (v < 0 ? 'neg' : '') + '">' + fM(v) + '</td>' : '<td></td>';
        }).join('') + '</tr>').join('');
      }
    }
    const head = '<tr><th>Concepto</th>' + cols.map(c => '<th>' + esc(c[0]) + '</th>').join('') + '</tr>';
    return '<section class="section" id="s-res"><p class="eyebrow">' + num() + ' — Resultados ' + (C.esAnual(S.mes) ? 'del año' : 'del mes') + '</p><h2>Estado de resultados de gestión</h2><div class="divider"></div>' +
      '<p class="lead">Mismo criterio del plan 2027: los costos que dependen de estudiantes y grupos van antes del margen de contribución; la pauta, el corporativo y los financieros después. ' + (X ? 'Los no recurrentes y las compras de activos se muestran aparte.' : '') + '</p>' +
      '<div class="grid g-side"><div class="card" style="padding:0"><div class="tw"><table class="t">' + head + rows + '</table></div></div>' + insightVariaciones(V) + '</div></section>';
  }
  function insightVariaciones(V) {
    const X = V.R; const ref = V.P || V.Rp; const nref = V.P ? 'el ' + C.ESCENARIOS[S.esc].toLowerCase() : V.Rp ? C.keyLabel(V.kPrev) : null;
    if (!X || !ref) {
      const Y = X || V.P;
      if (!Y) return '<div></div>';
      return '<div class="insight"><h4>Lectura</h4><p>Por cada $100 de ventas, ' + nf0.format(Y.cv / Y.ing * 100) + ' se van en costos de estudiantes y docentes, ' + nf0.format(Y.fijos / Y.ing * 100) + ' en gastos fijos de sede, ' + nf0.format(Y.pau / Y.ing * 100) + ' en pauta y ' + nf0.format((Y.corp + Y.fin) / Y.ing * 100) + ' en corporativo y financieros. ' + (Y.uai >= 0 ? 'Quedan ' + nf1.format(Y.uai / Y.ing * 100) + ' de utilidad antes de impuestos.' : 'Se pierden ' + nf1.format(-Y.uai / Y.ing * 100) + '.') + '</p></div>';
    }
    const items = [['ing', 'ventas', 1], ['cv', 'costos variables', -1], ['fijos', 'gastos fijos de sede', -1], ['pau', 'pauta', -1], ['corp', 'gasto corporativo', -1]]
      .map(([k, t, s]) => ({ t, d: (X[k] - ref[k]) * s, raw: X[k] - ref[k] })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    const p1 = items.slice(0, 3).map(i => i.t + ' ' + (i.raw >= 0 ? '+' : '−') + fM(Math.abs(i.raw)) + (i.d >= 0 ? ' a favor' : ' en contra')).join('; ');
    return '<div class="insight"><h4>Qué explica la diferencia</h4><p>Frente a ' + esc(nref) + ', la utilidad antes de impuestos ' + (X.uai >= ref.uai ? 'mejoró ' : 'empeoró ') + fM(Math.abs(X.uai - ref.uai)) + '. Los movimientos más grandes: ' + p1 + '.</p>' +
      '<p>El margen de contribución pasó de ' + fP(ref.mcP) + ' a ' + fP(X.mcP) + ' y la pauta pesa ' + fP(X.pauP) + ' de las ventas (' + fP(ref.pauP) + ' en la referencia).</p></div>';
  }

  // ------------------------------------------------------------ gráficos SVG
  function chartBarLine(labels, bars, line, opts) {
    const W = 640, H = 300, pl = 52, pr = 10, pt = 14, pb = 34;
    const vals = bars.concat(line).filter(v => v != null);
    let mx = Math.max(0, ...vals), mn = Math.min(0, ...vals);
    if (mx === mn) mx = mn + 1;
    const span = mx - mn; const pad = span * 0.08; mx += pad; if (mn < 0) mn -= pad;
    const y = v => pt + (mx - v) / (mx - mn) * (H - pt - pb);
    const n = labels.length; const bw = (W - pl - pr) / n;
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = mn + (mx - mn) * i / 4; g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" stroke="#E4ECF7"/><text x="' + (pl - 8) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="13" fill="#6B7C93">' + nf0.format(v / 1e6) + '</text>'; }
    g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" stroke="#0D1B2A" stroke-width="1"/>';
    bars.forEach((v, i) => {
      if (v == null) return;
      const x = pl + i * bw + bw * 0.2, w = bw * 0.6, y0 = y(0), yv = y(v);
      g += '<rect x="' + x.toFixed(1) + '" y="' + Math.min(y0, yv).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(1, Math.abs(yv - y0)).toFixed(1) + '" rx="3" fill="' + (v < 0 ? '#DC2626' : '#1565E8') + '"><title>' + labels[i] + ' ' + (opts.barra || 'real') + ': ' + fM(v) + '</title></rect>';
    });
    let d = ''; line.forEach((v, i) => { if (v == null) return; const x = pl + i * bw + bw / 2; d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + y(v).toFixed(1); });
    if (d) g += '<path d="' + d + '" fill="none" stroke="#0D1B2A" stroke-width="2" stroke-dasharray="6 5"/>' + line.map((v, i) => v == null ? '' : '<circle cx="' + (pl + i * bw + bw / 2).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3.5" fill="#fff" stroke="#0D1B2A" stroke-width="2"><title>' + labels[i] + ' ' + (opts.linea || 'plan') + ': ' + fM(v) + '</title></circle>').join('');
    labels.forEach((l, i) => { g += '<text x="' + (pl + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle" font-size="12" fill="#2E3D52">' + l + '</text>'; });
    return '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.titulo) + '" font-family="DM Sans, sans-serif">' + g + '</svg></div>' +
      '<div class="legend"><span><i style="background:#1565E8"></i>' + esc(opts.barra || 'Real') + '</span><span><i style="background:#fff;border:2px dashed #0D1B2A"></i>' + esc(opts.linea || C.ESCENARIOS[S.esc]) + '</span><span style="color:#6B7C93">Cifras en millones de pesos</span></div>';
  }
  function chartSedes(items) { // [{n, v}]
    const mx = Math.max(1, ...items.map(i => Math.abs(i.v)));
    const hayNeg = items.some(i => i.v < 0), hayPos = items.some(i => i.v > 0);
    const izq = hayNeg && hayPos ? 50 : hayNeg ? 100 : 0;
    return '<div class="hbars">' + items.map(it => {
      const w = Math.abs(it.v) / mx * (hayNeg && hayPos ? 50 : 100), pos = it.v >= 0;
      return '<div class="hb"><span class="hb-n">' + esc(it.n) + '</span><span class="hb-t"><span class="hb-z" style="left:' + izq + '%"></span><span class="hb-b ' + (pos ? 'p' : 'n') + '" style="' + (pos ? 'left:' + izq : 'right:' + (100 - izq)) + '%;width:' + w.toFixed(2) + '%"></span></span><span class="hb-v ' + (pos ? 'up' : 'down') + '">' + nf1.format(it.v / 1e6) + '</span></div>';
    }).join('') + '</div>';
  }

  document.addEventListener('click', e => {
    const tr = e.target.closest && e.target.closest('tr[data-grp]'); if (!tr) return;
    const id = tr.dataset.grp, tb = tr.closest('table'), ab = !(S.apAbiertos && S.apAbiertos[id]);
    S.apAbiertos = Object.assign(S.apAbiertos || {}, { [id]: ab });
    tb.querySelectorAll('tr[data-of="' + id + '"]').forEach(r => { r.hidden = !ab; });
    const c = tr.querySelector('.ap-car'); if (c) c.style.transform = 'rotate(' + (ab ? 90 : 0) + 'deg)';
    tr.title = 'Clic para ' + (ab ? 'cerrar' : 'abrir') + ' el detalle por sede';
  });
  // Aporte de cada sede a la utilidad antes de impuestos, mes a mes (barras apiladas: aportes positivos arriba, pérdidas abajo)
  const SEDES_NUEVAS = ['Cali Norte', 'Jamundí', 'Pereira Batallón', 'Fontibón', 'Venecia', 'Zipaquirá'];
  const COL_NUEVAS = ['#E8590C', '#7C3AED', '#0D9488', '#DB2777', '#CA8A04', '#65A30D'];
  const COL_EXIST = ['#1565E8', '#7FA8F0', '#0B3FA8', '#A9C4F5', '#3D84FF', '#5B8DEF'];
  function chartAporteSedes(ms) {
    const lab = ms.map(k => C.keyLabel(k, true));
    const exist = C.NOMBRES_SEDES.filter(n => !SEDES_NUEVAS.includes(n));
    const orden = exist.concat(SEDES_NUEVAS);
    const col = n => SEDES_NUEVAS.includes(n) ? COL_NUEVAS[SEDES_NUEVAS.indexOf(n)] : COL_EXIST[exist.indexOf(n) % COL_EXIST.length];
    const D = ms.map(k => orden.map(n => { const r = C.real(S.ds, k, n); return { n, v: r ? r.uai : 0, hay: !!(r && (r.ing || r.uai || r.fijos)) }; }));
    const tot = D.map(d => d.reduce((a, x) => a + x.v, 0));
    const up = D.map(d => d.reduce((a, x) => a + Math.max(0, x.v), 0)), dn = D.map(d => d.reduce((a, x) => a + Math.min(0, x.v), 0));
    const W = 1200, H = 440, pl = 60, pr = 16, pt = 22, pb = 34;
    let mx = Math.max(1, ...up), mn = Math.min(0, ...dn); const pad = (mx - mn) * 0.06; mx += pad; mn -= pad;
    const y = v => pt + (mx - v) / (mx - mn) * (H - pt - pb);
    const n = ms.length, bw = (W - pl - pr) / n;
    let g = '';
    const paso = Math.pow(10, Math.floor(Math.log10((mx - mn) / 5))) * ([1, 2, 5, 10].find(m => (mx - mn) / (Math.pow(10, Math.floor(Math.log10((mx - mn) / 5))) * m) <= 6) || 10);
    for (let v = Math.ceil(mn / paso) * paso; v <= mx; v += paso) g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" stroke="#E4ECF7"/><text x="' + (pl - 8) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="13" fill="#6B7C93">' + nf0.format(Math.abs(v) < paso / 2 ? 0 : v / 1e6) + '</text>';
    D.forEach((d, i) => {
      const x = pl + i * bw + bw * 0.18, w = bw * 0.64; let ap = 0, an = 0;
      d.forEach(it => {
        if (!it.v) return;
        const a = it.v > 0 ? ap : an, b = a + it.v; if (it.v > 0) ap = b; else an = b;
        const y1 = Math.min(y(a), y(b)), h = Math.abs(y(a) - y(b));
        g += '<rect x="' + x.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(0.5, h).toFixed(1) + '" fill="' + col(it.n) + '" stroke="#fff" stroke-width="0.8"><title>' + esc(lab[i] + ' · ' + it.n + ': ' + fM(it.v)) + '</title></rect>';
      });
      const cx = pl + i * bw + bw / 2, ty = y(tot[i]);
      g += '<line x1="' + (x - 4).toFixed(1) + '" x2="' + (x + w + 4).toFixed(1) + '" y1="' + ty.toFixed(1) + '" y2="' + ty.toFixed(1) + '" stroke="#0D1B2A" stroke-width="2.5"><title>' + esc(lab[i] + ' · utilidad total: ' + fM(tot[i])) + '</title></line>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (y(up[i]) - 7).toFixed(1) + '" text-anchor="middle" font-size="12.5" font-weight="600" fill="' + (tot[i] < 0 ? '#DC2626' : '#0D1B2A') + '">' + nf0.format(tot[i] / 1e6) + '</text>';
      g += '<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="12" fill="#2E3D52">' + lab[i] + '</text>';
    });
    g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" stroke="#0D1B2A" stroke-width="1"/>';
    const sumN = D.map(d => d.filter(x => SEDES_NUEVAS.includes(x.n)).reduce((a, x) => a + x.v, 0)), sumE = D.map((d, i) => tot[i] - sumN[i]);
    const ley = '<div class="legend"><span><i style="background:linear-gradient(90deg,#0B3FA8,#1565E8,#7FA8F0)"></i>Sedes existentes (un tono por sede)</span>' + SEDES_NUEVAS.map((s2, j) => '<span><i style="background:' + COL_NUEVAS[j] + '"></i>' + esc(s2) + '</span>').join('') +
      '<span><i style="background:#0D1B2A;height:3px;vertical-align:3px"></i>Utilidad total del mes</span><span style="color:#6B7C93">Millones de pesos · pase el cursor por cada bloque para ver la sede</span></div>';
    const fila = (t, arr, cls, attr) => '<tr class="' + (cls || '') + '"' + (attr || '') + '><td>' + t + '</td>' + arr.map(v => v == null ? '<td style="color:#6B7C93">—</td>' : '<td class="' + (v < 0 ? 'neg' : '') + '">' + nf1.format(v / 1e6) + '</td>').join('') + '</tr>';
    const abiertos = S.apAbiertos = S.apAbiertos || { e: false, n: true };
    const grupo = (id, t, lista, off, sums) => {
      const ab = abiertos[id];
      const det = lista.map((s2, j) => fila('<span style="display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 8px 0 18px;background:' + col(s2) + '"></span>' + esc(s2), D.map(d => d[off + j].hay ? d[off + j].v : null), 'det', ' data-of="' + id + '"' + (ab ? '' : ' hidden'))).join('');
      return fila('<span class="ap-car" style="display:inline-block;width:14px;transition:transform .15s;transform:rotate(' + (ab ? 90 : 0) + 'deg)">›</span>' + t + ' (' + lista.length + ')', sums, 'sub', ' data-grp="' + id + '" style="cursor:pointer" title="Clic para ' + (ab ? 'cerrar' : 'abrir') + ' el detalle por sede"') + det;
    };
    const tabla = '<div class="tw" style="margin-top:14px"><table class="t compact"><tr><th>$ millones</th>' + lab.map(l => '<th>' + l + '</th>').join('') + '</tr>' +
      grupo('e', 'Sedes existentes', exist, 0, sumE) + grupo('n', 'Sedes nuevas', SEDES_NUEVAS, exist.length, sumN) + fila('Utilidad antes de impuestos', tot, 'tot') + '</table></div>';
    return { html: '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Aporte de cada sede a la utilidad" font-family="DM Sans, sans-serif">' + g + '</svg></div>' + ley + tabla, sumN, sumE, tot, lab };
  }

  // ------------------------------------------------------------ 02 tendencia
  function secTendencia() {
    const ms = Array.from({ length: 12 }, (_, i) => C.keyOf(S.anio, i + 1)).filter(k => C.real(S.ds, k, S.sede) || C.plan(S.ds, S.esc, k, S.sede));
    const lab = ms.map(k => C.keyLabel(k, true));
    const R = ms.map(k => C.real(S.ds, k, S.sede)); const P = ms.map(k => C.plan(S.ds, S.esc, k, S.sede));
    const ytdK = C.mesesReales(S.ds).filter(k => S.ds.plan && C.keyParts(k).y === S.ds.plan.anio);
    let ytd = '';
    if (ytdK.length) {
      const RA = C.acumular(k => C.real(S.ds, k, S.sede), ytdK), PA = C.acumular(k => C.plan(S.ds, S.esc, k, S.sede), ytdK);
      const fila = (t, k, f) => '<tr><td>' + t + '</td><td>' + f(RA[k]) + '</td><td>' + f(PA[k]) + '</td><td>' + (f === fP ? fPP(RA[k] - PA[k]) : varTxt(RA[k], PA[k])) + '</td></tr>';
      ytd = '<div class="card" style="margin-top:20px"><h3>Acumulado ' + S.ds.plan.anio + ' (' + ytdK.length + ' meses con informe)</h3><div class="tw"><table class="t"><tr><th>Concepto</th><th>Real</th><th>Plan</th><th>Variación</th></tr>' +
        fila('Ingresos', 'ing', fM) + fila('Margen de contribución', 'mc', fM) + fila('Margen de contribución %', 'mcP', fP) + fila('Gastos fijos de sede', 'fijos', fM) + fila('Pauta', 'pau', fM) + fila('Utilidad antes de impuestos', 'uai', fM) + '</table></div></div>';
    } else if (S.ds.plan) {
      ytd = '<p class="note" style="margin-top:12px;color:#6B7C93">El acumulado real contra el plan arranca con el informe de enero de ' + S.ds.plan.anio + '. Mientras tanto, la tendencia muestra los meses reales cargados y el plan mes a mes.</p>';
    }
    return '<section class="section" id="s-ten"><p class="eyebrow">' + num() + ' — Tendencia</p><h2>Mes a mes ' + S.anio + ': real frente al plan</h2><div class="divider"></div>' +
      '<div class="grid g2"><div class="card"><h3>Ingresos</h3>' + chartBarLine(lab, R.map(x => x && x.ing), P.map(x => x && x.ing), { titulo: 'Ingresos mensuales' }) + '</div>' +
      '<div class="card"><h3>Utilidad antes de impuestos</h3>' + chartBarLine(lab, R.map(x => x && x.uai), P.map(x => x && x.uai), { titulo: 'Utilidad mensual' }) + '</div></div>' + aporte() + ytd + '</section>';
    function aporte() {
      if (S.sede !== 'Todas') return '';
      const mr = ms.filter(k => S.ds.reales && S.ds.reales[k]); if (!mr.length) return '';
      const A = chartAporteSedes(mr), last = mr.length - 1;
      const iMax = A.tot.indexOf(Math.max(...A.tot));
      const totN = A.sumN.reduce((a, b) => a + b, 0);
      const txt = 'Cada barra suma lo que aportó cada sede a la utilidad antes de impuestos: los bloques sobre la línea son sedes con utilidad y los de abajo, sedes con pérdida; la raya negra es el resultado del mes. ' +
        'Las seis sedes nuevas sumaron ' + fM(A.sumN[last]) + ' en ' + esc(A.lab[last]) + ' y ' + fM(totN) + ' en los ' + mr.length + ' meses; las sedes existentes pasaron de ' + fM(A.sumE[iMax]) + ' en ' + esc(A.lab[iMax]) + ' a ' + fM(A.sumE[last]) + ' en ' + esc(A.lab[last]) + '.';
      return '<div class="card" style="margin-top:20px"><h3>Aporte de cada sede a la utilidad, mes a mes</h3><p class="note" style="color:#2E3D52;margin:4px 0 12px">' + txt + '</p>' + A.html + '</div>';
    }
  }

  // ------------------------------------------------------------ 03 sedes
  function secSedes() {
    const filas = C.porSede(S.ds, S.mes, S.esc).map(x => Object.assign(x, S.vista === 'plan' ? { real: null } : {}, { X: S.vista === 'plan' ? x.plan : x.real })).filter(x => x.X);
    if (!filas.length) return '';
    const esReal = filas.some(x => x.real);
    filas.sort((a, b) => b.X.uai - a.X.uai);
    const conPlan = esReal && filas.some(x => x.plan);
    const mxU = Math.max(1, ...filas.map(x => Math.abs(x.X.uai)));
    const div = v => '<div class="dbar"><span class="' + (v < 0 ? 'n' : 'p') + '" style="width:' + (Math.abs(v) / mxU * 50).toFixed(1) + '%"></span></div>';
    let rows = filas.map(x => '<tr class="click' + (x.sede === S.sede ? ' sel' : '') + '" data-sede="' + esc(x.sede) + '"><td>' + esc(x.sede) + '</td><td>' + fM(x.X.ing) + '</td><td>' + fP(x.X.mcP) + '</td><td>' + fP(x.X.pauP) + '</td><td class="' + (x.X.con < 0 ? 'neg' : '') + '">' + fM(x.X.con) + '</td><td class="' + (x.X.uai < 0 ? 'neg' : '') + '">' + fM(x.X.uai) + '</td><td class="dcell">' + div(x.X.uai) + '</td><td>' + fP(x.X.uaiP) + '</td>' +
      (conPlan ? '<td>' + fM(x.plan && x.plan.uai) + '</td><td>' + (x.plan ? varTxt(x.real.uai, x.plan.uai) : '—') + '</td>' : '') + '</tr>').join('');
    const T = C.completar(C.sumar(filas.map(x => x.X)));
    rows += '<tr class="tot"><td>Total empresa</td><td>' + fM(T.ing) + '</td><td>' + fP(T.mcP) + '</td><td>' + fP(T.pauP) + '</td><td>' + fM(T.con) + '</td><td class="' + (T.uai < 0 ? 'neg' : '') + '">' + fM(T.uai) + '</td><td></td><td>' + fP(T.uaiP) + '</td>' + (conPlan ? '<td></td><td></td>' : '') + '</tr>';
    const pos = filas.filter(x => x.X.uai > 0), neg = filas.filter(x => x.X.uai < 0);
    const sp = pos.reduce((a, x) => a + x.X.uai, 0), sn = neg.reduce((a, x) => a + x.X.uai, 0);
    return '<section class="section" id="s-sed"><p class="eyebrow">' + num() + ' — Sedes</p><h2>Resultado por sede · ' + nombreMes(S.mes) + (esReal ? '' : ' (plan)') + '</h2><div class="divider"></div>' +
      '<p class="lead">' + pos.length + ' sedes aportan ' + fM(sp) + ' y ' + neg.length + ' restan ' + fM(Math.abs(sn)) + (sp ? ': las sedes en pérdida se comen el ' + nf0.format(Math.abs(sn) / sp * 100) + '% de lo que generan las demás.' : '.') + ' Haga clic en una sede para ver su detalle.</p>' +
      '<div class="card" style="padding:0"><div class="tw"><table class="t compact"><tr><th>Sede</th><th>Ingresos</th><th>MC %</th><th>Pauta %</th><th>Contribución</th><th>Utilidad</th><th class="dcell" style="text-align:center">Pérdida · Utilidad</th><th>Margen</th>' + (conPlan ? '<th>Utilidad plan</th><th>Var.</th>' : '') + '</tr>' + rows + '</table></div></div></section>';
  }

  // ------------------------------------------------------------ 04 gastos
  function secGastos(V) {
    const X = V.R || V.P; if (!X) return '';
    const ref = V.R ? (V.P || V.Rp) : null; const refN = V.R ? (V.P ? 'Plan' : C.esAnual(S.mes) ? 'Año anterior' : 'Mes anterior') : null;
    const cats = [['personal', 'Personal de sede'], ['arriendo', 'Arriendo'], ['servicios', 'Servicios públicos e internet'], ['mantenimiento', 'Mantenimiento y adecuaciones'], ['otros', 'Otros gastos de sede'], ['iva', 'Provisión IVA'], ['pau', 'Pauta y mercadeo'], ['corp', 'Gasto corporativo asignado'], ['fin', 'Gastos financieros']];
    const mx = Math.max(...cats.map(([k]) => Math.max(X[k] || 0, ref ? ref[k] || 0 : 0)), 1);
    let rows = cats.map(([k, t]) => {
      const w = (X[k] || 0) / mx * 100, wr = ref ? (ref[k] || 0) / mx * 100 : 0;
      return '<tr><td>' + t + '<div style="position:relative;height:8px;margin-top:6px;background:#F4F7FD;border-radius:4px"><div style="position:absolute;left:0;top:0;bottom:0;width:' + w.toFixed(1) + '%;background:#1565E8;border-radius:4px"></div>' +
        (ref ? '<div style="position:absolute;top:-3px;bottom:-3px;left:' + wr.toFixed(1) + '%;width:2px;background:#0D1B2A"></div>' : '') + '</div></td>' + (ref ? '<td>' + fM(ref[k]) + '</td>' : '') + '<td>' + fM(X[k]) + '</td><td>' + fP(X.ing ? X[k] / X.ing : null) + '</td>' +
        (ref ? '<td>' + varTxt(X[k], ref[k], 'menos') + '</td>' : '') + '</tr>';
    }).join('');
    const tot = cats.reduce((a, [k]) => a + (X[k] || 0), 0), totr = ref ? cats.reduce((a, [k]) => a + (ref[k] || 0), 0) : null;
    rows += '<tr class="tot"><td>Total gastos</td>' + (ref ? '<td>' + fM(totr) + '</td>' : '') + '<td>' + fM(tot) + '</td><td>' + fP(X.ing ? tot / X.ing : null) + '</td>' + (ref ? '<td>' + (tot - totr >= 0 ? '+' : '') + fM(tot - totr) + '</td>' : '') + '</tr>';
    let top = '';
    let P = S.ds.reales[S.mes];
    if (!P && V.R && V.R.mesesKeys) { // año: suma de las cuentas de los meses con informe (alineadas a las 24 sedes)
      const acc = {};
      for (const kk of V.R.mesesKeys) for (const c of (S.ds.reales[kk].cuentas || [])) {
        const id = c.cta + '|' + c.nombre, a = acc[id] = acc[id] || { cta: c.cta, nombre: c.nombre, clase: c.clase, v: new Array(C.NOMBRES_SEDES.length).fill(0), total: 0 };
        a.total += c.v.reduce((x, y) => x + y, 0); if (c.v.length === C.NOMBRES_SEDES.length) c.v.forEach((x, j) => { a.v[j] += x; });
      }
      P = { cuentas: Object.values(acc).map(a => Object.assign(a, { v: S.sede === 'Todas' ? [a.total] : a.v })) };
    }
    if (P && V.R) {
      const idx = S.sede === 'Todas' ? null : C.NOMBRES_SEDES.indexOf(S.sede);
      const lista = P.cuentas.filter(c => c.clase !== 'ing').map(c => ({ c, v: idx == null ? c.v.reduce((a, b) => a + b, 0) : c.v[idx] })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 15);
      const nom = Object.fromEntries(C.LINEAS.map(L => [L.k, L.t])); nom.extra = 'No recurrente'; nom.capex = 'Activos fijos';
      top = '<div class="card"><h3>Cuentas con mayor gasto ' + (C.esAnual(S.mes) ? 'del año' : 'del mes') + '</h3><div class="tw"><table class="t"><tr><th>Cuenta</th><th>Valor</th><th>% ventas</th></tr>' +
        lista.map(x => '<tr><td>' + esc(x.c.nombre) + '<div class="mini">' + esc(x.c.cta || '') + ' · ' + esc(nom[x.c.clase] || x.c.clase) + '</div></td><td>' + fM(x.v) + '</td><td>' + fP(V.R.ing ? x.v / V.R.ing : null) + '</td></tr>').join('') + '</table></div></div>';
    }
    return '<section class="section" id="s-gas"><p class="eyebrow">' + num() + ' — Gastos</p><h2>Gastos por categoría</h2><div class="divider"></div>' +
      '<div class="grid g2"><div class="card" style="padding:0"><div class="tw"><table class="t"><tr><th>Categoría</th>' + (ref ? '<th>' + (V.P ? 'Plan' : esc(nombreMes(V.kPrev))) + '</th>' : '') + '<th>' + esc(nombreMes(S.mes)) + (V.R ? '' : ' · plan') + '</th><th>% ventas</th>' + (ref ? '<th>Var.</th>' : '') + '</tr>' + rows + '</table></div>' +
      (ref ? '<p class="note" style="padding:0 16px 14px">La línea negra en cada barra marca el valor de referencia (' + refN.toLowerCase() + ').</p>' : '') + '</div>' + (top || '<div></div>') + '</div></section>';
  }

  function secSocios(V) {
    if (!V.R) return '';
    const A = C.pagosSocios(S.ds, S.mes, S.sede); if (!A.conDatos) return '';
    const B = V.Rp && V.kPrev ? C.pagosSocios(S.ds, V.kPrev, S.sede) : null, hayB = B && B.conDatos;
    const anual = C.esAnual(S.mes), nA = nombreMes(S.mes), nB = hayB ? nombreMes(V.kPrev) : '';
    const porB = hayB ? Object.fromEntries(B.socios.map(x => [x.socio, x])) : {};
    const filas = A.socios.map(x => {
      const b = porB[x.socio];
      return '<tr><td>' + esc(x.socio) + '<div class="mini">' + esc(Object.keys(x.sedes).join(', ')) + '</div></td>' +
        (hayB ? '<td>' + fM(b ? b.pago : 0) + '</td>' : '') +
        '<td class="' + (x.part < 0 ? 'neg' : '') + '">' + fM(x.part) + '</td><td>' + fM(x.pago) + '</td><td>' + fM(x.pago / 2) + '</td><td>' + fM(x.pago / 2) + '</td><td class="' + (x.rojo < 0 ? 'neg' : '') + '">' + fM(x.rojo) + '</td></tr>';
    }).join('');
    const tot = '<tr class="tot"><td>Total socios de sede</td>' + (hayB ? '<td>' + fM(B.pago) + '</td>' : '') + '<td class="' + (A.part < 0 ? 'neg' : '') + '">' + fM(A.part) + '</td><td>' + fM(A.pago) + '</td><td>' + fM(A.pago / 2) + '</td><td>' + fM(A.pago / 2) + '</td><td class="' + (A.rojo < 0 ? 'neg' : '') + '">' + fM(A.rojo) + '</td></tr>';
    const head = '<tr><th>Socio</th>' + (hayB ? '<th>A pagar ' + esc(nB) + '</th>' : '') + '<th>Participación ' + esc(nA) + '</th><th>A pagar (80%)</th><th>Primer 40%</th><th>Segundo 40%</th><th>En rojo, sin pago</th></tr>';
    const pctU = A.util ? A.pago / A.util : null;
    const ins = '<div class="insight"><h4>Lectura</h4><p>' + (anual ? 'En ' + esc(C.keyLabel(S.mes)) + ' (' + A.meses + ' meses con informe)' : 'En ' + esc(nA)) + ', la utilidad neta a socios ' + (S.sede === 'Todas' ? 'de la red' : 'de ' + esc(S.sede)) + ' fue de ' + fM(A.util) +
      '. Los socios cuyas sedes dieron utilidad tienen una participación de ' + fM(A.pos) + ': se les liquida el 80%, ' + fM(A.pago) + ', en dos pagos de 40%, y la empresa retiene el 20%, ' + fM(A.prov) + '. ' +
      (A.rojo < 0 ? 'Los socios con sedes en pérdida suman ' + fM(A.rojo) + ' que no reciben pago; ese faltante lo absorbe CEINDER. ' : '') +
      'Neto, la participación de socios es ' + fM(A.part) + ', la utilidad de CEINDER ' + fM(A.ceinder) + ' y, después de los pagos, quedan en la empresa ' + fM(A.queda) + (A.util > 0 ? ' (' + fP(A.queda / A.util) + ' de la utilidad)' : '') + '.</p>' +
      '<p class="mini" style="margin-top:10px">El informe registra la liquidación (40/40/20), no el dinero efectivamente entregado: la columna "Dinero entregado a socios" casi siempre está vacía. Las hojas individuales de cada socio agrupan algunas sedes de forma distinta, por eso el pago de un mes puede diferir en algunos millones de esas hojas.</p></div>';
    return '<section class="section" id="s-soc"><p class="eyebrow">' + num() + ' — Socios de sede</p><h2>Retiros por pagos a socios</h2><div class="divider"></div>' +
      '<p class="lead">Participación de cada socio de sede sobre la utilidad neta a socios del informe. Si en un mes la suma de sus sedes da negativa, no recibe pago.</p>' +
      '<div class="grid g-side"><div class="card" style="padding:0"><div class="tw"><table class="t">' + head + filas + tot + '</table></div></div>' + ins + '</div></section>';
  }

  // ------------------------------------------------------------ 05 plan 2027
  function secPlan() {
    const PL = S.ds.plan; if (!PL) return '';
    const ks = C.mesesPlan(S.ds);
    const anual = e => C.acumular(k => C.plan(S.ds, e, k, S.sede), ks);
    const perdidas = e => C.NOMBRES_SEDES.filter(s => C.acumular(k => C.plan(S.ds, e, k, s), ks).uai < 0).length;
    const cards = Object.entries(C.ESCENARIOS).filter(([e]) => PL.plan[e]).map(([e, t]) => {
      const A = anual(e);
      return '<div class="esc' + (e === S.esc ? ' on' : '') + '"><div class="nm">' + t + '</div><div class="big' + (A.uai < 0 ? ' neg' : '') + '">' + fM(A.uai) + '</div><div style="color:#6B7C93;font-size:13px">Utilidad antes de impuestos ' + PL.anio + ' · ' + fP(A.uaiP) + '</div>' +
        '<dl><dt>Ingresos</dt><dd>' + fM(A.ing) + '</dd><dt>Margen de contribución</dt><dd>' + fP(A.mcP) + '</dd><dt>Pauta</dt><dd>' + fM(A.pau) + '</dd><dt>Punto de equilibrio mensual</dt><dd>' + fM(A.pe / 12) + '</dd><dt>Margen de seguridad</dt><dd>' + fP(A.ms) + '</dd>' +
        (S.sede === 'Todas' ? '<dt>Sedes con pérdida</dt><dd>' + perdidas(e) + '</dd>' : '') + '</dl></div>';
    }).join('');
    const Ms = ks.map(k => C.plan(S.ds, S.esc, k, S.sede));
    const gk = S.esc === 'ajustado' ? 'ajustado' : 'base';
    // grupos nuevos enteros: los del plan; en el presupuesto vigente, los del plan base por el factor de volumen de cada sede, redondeados
    const gSede = (s, i) => S.esc === 'vigente' ? Math.round(((PL.grupos.base[s] || [])[i] || 0) * PL.plan.vigente[s].f) : ((PL.grupos[gk][s] || [])[i] || 0);
    const grupos = i => S.sede === 'Todas' ? C.NOMBRES_SEDES.reduce((a, s) => a + gSede(s, i), 0) : gSede(S.sede, i);
    const fMn = v => v == null || isNaN(v) ? '—' : (v < 0 ? '−' : '') + nf1.format(Math.abs(v) / 1e6); // $ millones sin símbolo: la tabla cabe sin desplazarse
    const fila = (t, fn, f0, cls) => { const f = f0 === fM ? fMn : f0; return '<tr class="' + (cls || '') + '"><td>' + t + '</td>' + Ms.map((x, i) => { const v = fn(x, i); return '<td class="' + (f0 === fM && v < 0 ? 'neg' : '') + '">' + f(v) + '</td>'; }).join('') + '<td><b>' + (fn === null ? '' : f(fn(C.acumular(k => C.plan(S.ds, S.esc, k, S.sede), ks), -1))) + '</b></td></tr>'; };
    const sumG = Array.from({ length: 12 }, (_, i) => grupos(i)).reduce((a, b) => a + (b || 0), 0);
    const tabla = '<table class="t compact plan-t"><tr><th>' + esc(C.ESCENARIOS[S.esc]) + ' · $ millones</th>' + ks.map(k => '<th>' + C.keyLabel(k, true) + '</th>').join('') + '<th>Año</th></tr>' +
      fila('Ingresos', x => x.ing, fM) + fila('Costos variables', x => x.cv, fM, 'det') + fila('Margen de contribución', x => x.mc, fM, 'sub') + fila('Margen de contribución %', x => x.mcP, fP, 'det') +
      fila('Gastos fijos de sede', x => x.fijos, fM) + fila('Pauta', x => x.pau, fM) + fila('Corporativo y financiero', x => x.corp + x.fin, fM) + fila('Utilidad antes de impuestos', x => x.uai, fM, 'tot') + fila('Margen', x => x.uaiP, fP, 'det') +
      '<tr><td>Grupos nuevos a abrir</td>' + ks.map((k, i) => '<td>' + fN(grupos(i)) + '</td>').join('') + '<td><b>' + fN(sumG) + '</b></td></tr>' +
      '<tr><td>Inscritos nuevos</td>' + Ms.map(x => '<td>' + fN(x.nue) + '</td>').join('') + '<td><b>' + fN(Ms.reduce((a, x) => a + x.nue, 0)) + '</b></td></tr>' +
      '<tr><td>Estudiantes activos</td>' + Ms.map(x => '<td>' + fN(x.act) + '</td>').join('') + '<td><b>' + fN(Ms.reduce((a, x) => a + x.act, 0) / 12) + '</b></td></tr>' +
      '<tr><td>Grupos activos</td>' + Ms.map(x => '<td>' + fN(x.ga) + '</td>').join('') + '<td><b>' + fN(Ms.reduce((a, x) => a + x.ga, 0) / 12) + '</b></td></tr></table>';
    return '<section class="section" id="s-plan"><p class="eyebrow">' + num() + ' — Plan financiero ' + PL.anio + '</p><h2>Escenarios para ' + esc(S.sede === 'Todas' ? 'la empresa' : S.sede) + '</h2><div class="divider"></div>' +
      '<p class="lead">' + (PL.plan.vigente ? 'Presupuesto vigente: plan base recalculado con los parámetros de cada sede (incremento de ' + fP2(S.ds.params.generales.incPrecio) + ' en cuotas y los ajustes de salones, ocupación, kit y gastos cargados en Parámetros). ' : '') + 'Plan base: ocupación histórica de cada sede. Plan ajustado: ocupación necesaria en las sedes críticas para llegar al margen meta de ' + fP2(PL.meta) + '. Sin kit y sin aumento: el plan base sin el 5% de aumento de precio y sin el costo del kit. Los grupos a abrir son números enteros.</p>' +
      '<div class="grid g4">' + cards + '</div><div class="aviso info" style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap"><span>Para probar aumentos de precio, ocupación, kit, gastos fijos y pauta por sede, y ver el efecto en la utilidad y la caja, use el simulador de escenarios.</span><button class="btn small abrir-sim">Abrir el simulador</button></div><div class="card" style="margin-top:20px;padding:0"><div class="tw">' + tabla + '</div></div></section>';
  }

  // ------------------------------------------------------------ nómina 2027 (salario mínimo 2027)
  function secNomina() {
    const N = S.ds.plan && S.ds.plan.nomina; if (!N) return '';
    const u = N.sup, pes = v => v == null || isNaN(v) ? '—' : '$' + nf0.format(Math.round(v));
    const incSM = u.sm26 ? u.sm27 / u.sm26 - 1 : null, incAx = u.ax26 ? u.ax27 / u.ax26 - 1 : null;
    const fila = (t, x, cls, sede) => '<tr class="' + (cls || '') + (sede && sede === S.sede ? ' sel' : '') + '"><td>' + t + '</td><td>' + fN(x.n) + '</td><td>' + fN(x.nmin) + '</td><td>' + fM(x.c26) + '</td><td>' + fM(x.c27) + '</td><td>' + fM(x.c27 - x.c26) + '</td><td>' + fP(x.inc) + '</td></tr>';
    const sedes = C.NOMBRES_SEDES.filter(n => N.sedes[n]).map(n => fila(esc(n), N.sedes[n], 'det', n)).join('');
    const tabla = '<div class="card" style="padding:0"><div class="tw"><table class="t"><tr><th>Sede</th><th>Personas</th><th>Quedan en el mínimo 2027</th><th>Costo empresa 2026 al mes</th><th>Costo empresa 2027 al mes</th><th>Mayor costo al mes</th><th>Incremento</th></tr>' +
      sedes + fila('Total sedes', N.totSedes, 'sub') + (N.corp ? fila('Corporativo', N.corp, 'det') : '') + (N.total ? fila('Total empresa', N.total, 'tot') : '') + '</table></div></div>';
    const antesPer = N.per26 != null ? N.per26 * (1 + (u.incDoc != null ? u.incDoc : 0.07)) : null, antesCorp = u.corp != null ? u.corp * (1 + (u.ipc || 0)) : null;
    const dPer = N.per27 != null && antesPer != null ? (N.per27 - antesPer) * 12 : null, dCorp = u.corp27 != null && antesCorp != null ? (u.corp27 - antesCorp) * 12 : null;
    const tot = N.total || N.totSedes;
    const ins = '<div class="insight"><h4>Lectura</h4><p>Con el salario mínimo 2027 de ' + pes(u.sm27) + ' (' + fP2(incSM) + ') y el auxilio de transporte de ' + pes(u.ax27) + ' (' + fP2(incAx) + '), el costo mensual de la nómina activa de ' + fN(tot.n) + ' personas pasa de ' + fM(tot.c26) + ' a ' + fM(tot.c27) + ', ' + fP(tot.inc) + ' más. ' +
      fN(tot.nmin) + ' personas quedan en el mínimo; los salarios por encima suben ' + fP2(u.incSM) + ' (supuesto). En las sedes el costo sube ' + fP(N.totSedes.inc) + (N.corp ? ' y en el corporativo ' + fP(N.corp.inc) : '') + '.</p>' +
      (N.per27 != null ? '<p>En el plan, el personal de sede pasa de ' + fM(N.per26) + ' al mes en 2026 a ' + fM(N.per27) + ' en 2027' + (u.corp27 != null ? ', y el corporativo de ' + fM(u.corp) + ' a ' + fM(u.corp27) + ' (la nómina, ' + fP(u.pNomC) + ' del corporativo, sube con el mínimo y el resto con el IPC)' : '') + '. ' +
        (dPer != null && dCorp != null ? 'Frente al supuesto anterior (salarios +' + fP(u.incDoc != null ? u.incDoc : 0.07) + ' y corporativo con IPC), el año cuesta ' + fM(dPer + dCorp) + ' más: ' + fM(dPer) + ' en sedes y ' + fM(dCorp) + ' en el corporativo.' : '') + '</p>' : '') +
      '<p class="mini" style="margin-top:10px">Costo empresa = salario × (1 + 38,35% de prestaciones y aportes) + auxilio de transporte × (1 + 17,66%) para quien gana hasta dos mínimos; aprendices con salud y ARL. El personal del plan usa el promedio contable 2026 de cada sede por el incremento de su nómina, porque la contabilidad incluye además comisiones, horas extra y reemplazos.</p></div>';
    return '<section class="section" id="s-nom"><p class="eyebrow">' + num() + ' — Nómina</p><h2>Nómina 2027 con el nuevo salario mínimo</h2><div class="divider"></div>' +
      '<p class="lead">Nómina activa a diciembre de 2026, costo empresa por sede con el salario mínimo y el auxilio de transporte de 2027. El incremento de cada sede es el que usa el plan para su personal.</p>' +
      '<div class="grid g-side">' + tabla + ins + '</div></section>';
  }

  // ------------------------------------------------------------ vista Plan 2027 (hoja aparte del resultado del mes)
  function renderPlan() {
    const ds = S.ds; if (!ds.plan) { render(); return; }
    history.replaceState(null, '', '#plan2027');
    nsec = 0;
    const cuerpo = secPlanSede() + secPlan() + secNomina() + (ds.params ? '' : secCriticas());
    const lateral = '<nav class="side-nav" id="snav"><a href="#" class="volver" id="plvolver">‹ Volver al tablero</a>' +
      '<div class="side-label">Plan ' + ds.plan.anio + '</div><a href="#s-psed" data-sec="s-psed" data-q="plan por sede metas ocupacion ingresos">Plan por sede y metas</a><a href="#s-plan" data-sec="s-plan" data-q="escenarios del plan">Escenarios del plan</a>' + (ds.plan.nomina ? '<a href="#s-nom" data-sec="s-nom" data-q="nomina 2027 salario minimo personal">Nómina 2027</a>' : '') +
      (ds.params ? '' : '<a href="#s-cri" data-sec="s-cri" data-q="sedes criticas">Sedes críticas</a>') +
      '<div class="side-label">Ver el plan de</div><a href="#" class="' + (S.sede === 'Todas' ? 'on' : '') + '" data-plsede="Todas" data-q="toda la empresa">Toda la empresa</a>' +
      C.NOMBRES_SEDES.map(n => '<a href="#" class="' + (n === S.sede ? 'on' : '') + '" data-plsede="' + esc(n) + '" data-q="' + esc(norm(n)) + '">' + esc(n) + '</a>').join('') + '</nav>' +
      '<div class="side-foot"><button class="sbtn abrir-sim">Simulador 2027</button>' + (ds.params ? '<button class="sbtn" id="bparam">Parámetros</button>' : '') + '<button class="sbtn" id="plvolver2">Volver al tablero</button></div>';
    $('#app').innerHTML = shell('Plan ' + ds.plan.anio, lateral, 'Plan ' + ds.plan.anio + '<span class="ctx-sep">/</span>' + esc(S.sede === 'Todas' ? 'Toda la empresa' : S.sede),
      '<main>' + cuerpo + '</main>' + footer());
    activarShell(true);
    const volver = e => { if (e) e.preventDefault(); history.replaceState(null, '', location.pathname); render(); window.scrollTo(0, 0); };
    $('#plvolver').onclick = volver; $('#plvolver2').onclick = volver;
    document.querySelectorAll('[data-plsede]').forEach(a => a.onclick = e => { e.preventDefault(); S.sede = a.dataset.plsede; renderPlan(); window.scrollTo(0, 0); });
    if ($('#psfuente')) $('#psfuente').onchange = e => { S.planFuente = e.target.value; const y = scrollY; renderPlan(); scrollTo(0, y); };
    if ($('#pssede')) $('#pssede').onchange = e => { S.sede = e.target.value; const y = scrollY; renderPlan(); scrollTo(0, y); };
    document.querySelectorAll('tr[data-psede], tr[data-sede]').forEach(tr => tr.onclick = () => { S.sede = tr.dataset.psede || tr.dataset.sede; renderPlan(); window.scrollTo(0, 0); });
    document.querySelectorAll('.abrir-sim').forEach(a => a.onclick = e => { e.preventDefault(); renderSim(); window.scrollTo(0, 0); });
    if ($('#bparam')) $('#bparam').onclick = () => { S.psede = S.sede !== 'Todas' ? S.sede : S.psede; renderParams(); window.scrollTo(0, 0); };
    pintarChip();
  }

  // ------------------------------------------------------------ plan 2027 por sede
  /** Fuentes del plan por sede: escenarios del Excel (ds.plan) y, si el simulador está cargado, sus escenarios. */
  function planFuentes() {
    const PL = S.ds.plan, out = [];
    Object.entries(C.ESCENARIOS).forEach(([e, t]) => { if (PL && PL.plan[e]) out.push({ id: 'p:' + e, nombre: t }); });
    const D = S.ds.sim && S.ds.sim.base ? simEstado() : null;
    if (D) D.escenarios.filter(e => !['base', 'ajustado', 'sinkit'].includes(e.id)).forEach(e => out.push({ id: 's:' + e.id, nombre: e.nombre + ' (simulador)' }));
    return out;
  }
  /** Plan mensual de una sede (o 'Todas') para una fuente: 12 meses con líneas completas, salones y franjas. */
  function planDetalle(fuente, sede) {
    const PL = S.ds.plan, G = S.ds.params ? S.ds.params.generales : null;
    const fps = s => { const c = PL.capacidad[s] || {}; return G && G.franjasSalon ? G.franjasSalon : (c.salones ? c.franjas / c.salones : 14); };
    const lista = sede === 'Todas' ? C.NOMBRES_SEDES : [sede];
    let M, salones = 0, franjas = 0;
    if (fuente.startsWith('p:')) {
      const e = fuente.slice(2), ks = C.mesesPlan(S.ds);
      M = ks.map(k => C.plan(S.ds, e, k, sede));
      lista.forEach(s => { const sal = e === 'vigente' && S.ds.params ? S.ds.params.sedes[s].salonesPlan : (PL.capacidad[s] || {}).salones || 0; salones += sal; franjas += sal * fps(s); });
    } else {
      const D = simEstado(), E = D.escenarios.find(x => x.id === fuente.slice(2)) || D.escenarios[0], R = simCorrer(E.p);
      const norm1 = s => R.sedes.find(x => x.n === s).M.map(m => Object.assign({ ing: m.ing, cvPlan: m.cv, bonPlan: m.bon, pau: m.pau, corp: m.corp, fin: m.fin, nue: m.nue, act: m.act, ga: m.ga }, m.fx));
      const porS = lista.map(norm1);
      M = Array.from({ length: 12 }, (_, i) => { const z = {}; porS.forEach(arr => { for (const [k, v] of Object.entries(arr[i])) z[k] = (z[k] || 0) + v; }); return C.acumular(() => z, [0]); });
      lista.forEach(s => { const q = E.p.sedes[s] || {}, b = D.base.sedes.find(x => x.n === s) || {}; const sal = q.salones || b.salones || 0; salones += sal; franjas += sal * fps(s); });
    }
    const A = C.acumular((k, i) => M[i], M.map((_, i) => i));
    A.pe = A.pe != null ? A.pe / 12 : null; A.act = A.act / 12; A.ga = A.ga / 12;
    return { M, A, salones, franjas, ocup: franjas ? A.ga / franjas : 0 };
  }
  function metasSede(X, A, sede, emp, PL) {
    const ks = C.mesesPlan(S.ds), iMes = ks.indexOf(S.mes);
    const cap = S.ds.params ? C.capacidad(S.ds, sede) : null, real = C.real(S.ds, S.mes, sede);
    const anual = C.esAnual(S.mes), nReal = anual && real ? real.meses : 0;
    const metaMes = anual ? (real ? (C.keyParts(S.mes).y === PL.anio ? real.mesesKeys.reduce((a, kk) => a + X.M[ks.indexOf(kk)].ing, 0) : A.ing / 12 * nReal) : A.ing) : iMes >= 0 ? X.M[iMes].ing : A.ing / 12, metaOcMes = iMes >= 0 && X.franjas ? X.M[iMes].ga / X.franjas : X.ocup;
    let insReal = null; const IM = S.ds.params && S.ds.params.inscritosMes && S.ds.params.inscritosMes[S.mes];
    if (IM) { insReal = 0; (emp ? Object.values(IM) : [IM[sede] || {}]).forEach(cs => Object.values(cs).forEach(x => { insReal += +x.inscritos || 0; })); if (!insReal) insReal = null; }
    const card = (l, v, cap2) => '<div class="kpi"><div class="lab">' + l + '</div><div class="val">' + v + '</div><div class="cap">' + cap2 + '</div></div>';
    const hoyOc = cap ? (X.franjas ? cap.grupos / X.franjas : cap.ocupFranjas) : null, brecha = cap ? X.ocup - hoyOc : null;
    const mesTxt = anual ? (real ? nReal + (nReal === 1 ? ' mes' : ' meses') + ' con informe' : 'año') : iMes >= 0 ? C.keyLabel(S.mes) : 'mes promedio';
    return '<h3 class="sub-h" style="margin-top:8px">Metas ' + PL.anio + ' de ' + esc(emp ? 'la empresa' : sede) + '</h3><div class="kpis metas">' +
      card('Meta de ocupación', fP(X.ocup), 'Promedio del año · ' + (cap ? 'hoy ' + fP(hoyOc) + (X.salones !== cap.salones ? ' sobre ' + fN(X.salones) + ' salones' : '') + (brecha > 0.005 ? ', faltan ' + nf1.format(brecha * 100) + ' puntos' : ', meta cumplida') : 'sin dato operativo')) +
      card('Meta de ingresos del año', fM(A.ing), fM(A.ing / 12) + ' al mes en promedio') +
      card('Meta de ingresos · ' + esc(mesTxt), fM(metaMes), real ? 'Real ' + esc(C.keyLabel(S.mes)) + ': ' + fM(real.ing) + ' (' + fP(real.ing / metaMes) + ' de la meta)' : 'Sin informe real del mes') +
      card('Meta de inscritos nuevos', fN(A.nue / 12) + ' al mes', fN(A.nue) + ' en el año' + (insReal != null ? ' · real ' + esc(C.keyLabel(S.mes, true)) + ': ' + fN(insReal) : '')) + '</div>' +
      '<p class="note" style="margin:8px 0 18px">Metas del escenario elegido. El dato real es ' + (anual ? 'el acumulado de ' + esc(C.keyLabel(S.mes)) + (real && C.keyParts(S.mes).y !== PL.anio ? ', comparado contra la meta mensual promedio por el número de meses con informe.' : '.') : 'del mes seleccionado en el tablero (' + esc(C.keyLabel(S.mes)) + ')' + (iMes < 0 ? '; como ese mes no es de ' + PL.anio + ', se compara contra la meta mensual promedio.' : '.')) + '</p>';
  }
  function secPlanSede() {
    const PL = S.ds.plan; if (!PL) return '';
    const fuentes = planFuentes();
    if (!S.planFuente || !fuentes.find(f => f.id === S.planFuente)) S.planFuente = (fuentes.find(f => f.id === 'p:' + S.esc) || fuentes[0]).id;
    const fz = S.planFuente, nomF = fuentes.find(f => f.id === fz).nombre, sede = S.sede, emp = sede === 'Todas';
    const T = planDetalle(fz, 'Todas'), X = emp ? T : planDetalle(fz, sede), A = X.A, AT = T.A;
    const fMn = v => v == null || isNaN(v) ? '—' : (v < 0 ? '−' : '') + nf1.format(Math.abs(v) / 1e6);
    const pct = (a, b) => b ? a / b : null;
    const ocM = X.M.map(m => X.franjas ? m.ga / X.franjas : 0), ocMin = Math.min(...ocM), ocMax = Math.max(...ocM);
    // narrativa
    let narr;
    if (emp) {
      const rs = C.NOMBRES_SEDES.map(s => ({ s, u: planDetalle(fz, s).A.uai })).sort((a, b) => b.u - a.u);
      const neg = rs.filter(r => r.u < 0);
      narr = 'Con «' + esc(nomF) + '» la empresa opera ' + fN(X.salones) + ' salones con ' + fN(X.franjas) + ' franjas al mes y proyecta una ocupación promedio de <b>' + fP(X.ocup) + '</b> (entre ' + fP(ocMin) + ' y ' + fP(ocMax) + ' según el mes), con ' + fN(A.nue) + ' inscritos nuevos y ' + fN(A.act) + ' estudiantes activos en promedio. ' +
        'Los ingresos llegan a ' + fM(A.ing) + ', los gastos fijos de sede a ' + fM(A.fijos) + ' (' + fP(pct(A.fijos, A.ing)) + ' de las ventas) y la utilidad antes de impuestos a <b>' + fM(A.uai) + '</b>. ' +
        'Las sedes que más aportan son ' + rs.slice(0, 3).map(r => esc(r.s) + ' (' + fM(r.u) + ')').join(', ') + (neg.length ? '; ' + neg.length + ' sedes restan, sobre todo ' + neg.slice(-3).reverse().map(r => esc(r.s) + ' (' + fM(r.u) + ')').join(', ') + '.' : '; ninguna sede resta.');
    } else {
      const comp = (a, b, mas, menos) => a > b * 1.1 ? mas : a < b * 0.9 ? menos : 'similar a';
      narr = 'Con «' + esc(nomF) + '», ' + esc(sede) + ' opera ' + fN(X.salones) + ' salones (' + fN(X.franjas) + ' franjas al mes) y proyecta una ocupación promedio de <b>' + fP(X.ocup) + '</b>, frente a ' + fP(T.ocup) + ' de la empresa, con ' + fN(A.nue) + ' inscritos nuevos en el año y ' + fN(A.act) + ' estudiantes activos en promedio. ' +
        'Pesa ' + fP(pct(A.ing, AT.ing)) + ' de los ingresos de la empresa y ' + fP(pct(A.fijos, AT.fijos)) + ' de sus gastos fijos. Sus fijos equivalen a ' + fP(pct(A.fijos, A.ing)) + ' de sus ventas (' + comp(pct(A.fijos, A.ing), pct(AT.fijos, AT.ing), 'por encima de', 'por debajo de') + ' ' + fP(pct(AT.fijos, AT.ing)) + ' de la empresa) y la pauta a ' + fP(A.pauP) + '. ' +
        (A.uai >= 0 ? 'Cierra con utilidad de <b>' + fM(A.uai) + '</b>, ' + fP(A.uaiP) + ' de margen, y aporta ' + fP(pct(A.uai, Math.max(AT.uai, 1))) + ' de la utilidad de la empresa.' : 'Cierra con pérdida de <b>' + fM(A.uai) + '</b>: le resta ' + fM(-A.uai) + ' a la utilidad de la empresa. Para llegar al punto de equilibrio necesita vender ' + fM(A.pe) + ' al mes, ' + fP(pct(A.pe, A.ing / 12) - 1) + ' más de lo proyectado.');
    }
    // tarjetas
    const card = (l, v, cap, neg) => '<div class="kpi"><div class="lab">' + l + '</div><div class="val' + (neg ? ' neg' : '') + '">' + v + '</div><div class="cap">' + cap + '</div></div>';
    const peso = (a, b) => emp ? '' : ' · ' + fP(pct(a, b)) + ' de la empresa';
    const kp = '<div class="kpis">' +
      card('Salones', fN(X.salones), fN(X.franjas) + ' franjas al mes' + peso(X.salones, T.salones)) +
      card('Ocupación proyectada', fP(X.ocup), 'Promedio del año · de ' + fP(ocMin) + ' a ' + fP(ocMax)) +
      card('Inscritos nuevos ' + PL.anio, fN(A.nue), fN(A.nue / 12) + ' al mes' + peso(A.nue, AT.nue)) +
      card('Estudiantes activos', fN(A.act), 'Promedio mensual · ' + fN(A.ga) + ' grupos activos') +
      card('Ingresos ' + PL.anio, fM(A.ing), emp ? fM(A.ing / 12) + ' al mes' : fP(pct(A.ing, AT.ing)) + ' de la empresa') +
      card('Gastos fijos de sede', fM(A.fijos), fP(pct(A.fijos, A.ing)) + ' de las ventas' + peso(A.fijos, AT.fijos)) +
      card('Utilidad antes de impuestos', fM(A.uai), fP(A.uaiP) + ' de margen' + (emp ? '' : ' · ' + (A.uai >= 0 ? 'aporta ' : 'resta ') + fM(Math.abs(A.uai))), A.uai < 0) +
      card('Punto de equilibrio', fM(A.pe), 'Ventas al mes · margen de seguridad ' + fP(A.ms), A.ms < 0) + '</div>';
    // estructura de gastos
    const lineas = [['Ingresos', x => x.ing, 'sub'], ['Costo variable directo', x => x.cv], ['Bonificaciones e impuestos', x => x.bon], ['Margen de contribución', x => x.mc, 'sub'],
      ...C.LINEAS_FIJAS.map(([k, t]) => [t, x => x[k] || 0, 'det']), ['Gastos fijos de sede', x => x.fijos], ['Pauta y mercadeo', x => x.pau], ['Corporativo asignado', x => x.corp], ['Gastos financieros', x => x.fin], ['Utilidad antes de impuestos', x => x.uai, 'tot']];
    const tEst = '<table class="t compact"><tr><th>' + PL.anio + ' · $ millones</th><th>' + esc(emp ? 'Empresa' : sede) + '</th><th>% de sus ventas</th>' + (emp ? '' : '<th>% en la empresa</th><th>Peso de la sede</th>') + '</tr>' +
      lineas.map(([t, f, cls]) => { const v = f(A), vt = f(AT); return '<tr class="' + (cls || '') + '"><td>' + t + '</td><td class="' + (v < 0 ? 'neg' : '') + '">' + fMn(v) + '</td><td>' + fP(pct(v, A.ing)) + '</td>' + (emp ? '' : '<td>' + fP(pct(vt, AT.ing)) + '</td><td>' + (t.startsWith('Utilidad') || t.startsWith('Margen') ? '—' : fP(pct(v, vt))) + '</td>') + '</tr>'; }).join('') + '</table>';
    // de cada $100 de ventas
    const partes = x => [['Costo variable', x.cv, '#0B3FA8'], ['Bonificaciones', x.bon, '#3D84FF'], ['Fijos de sede', x.fijos, '#6B7C93'], ['Pauta', x.pau, '#F5A623'], ['Corporativo y financiero', x.corp + x.fin, '#B8C4D6'], ['Utilidad', x.uai, x.uai >= 0 ? '#16A34A' : '#DC2626']];
    const barra = (t, x) => { const ps = partes(x), tot = ps.reduce((a, p) => a + Math.max(0, p[1]), 0) || 1;
      return '<div class="cien"><div class="cien-t">' + esc(t) + '</div><div class="cien-b">' + ps.filter(p => p[1] > 0).map(p => '<span style="width:' + (p[1] / tot * 100).toFixed(2) + '%;background:' + p[2] + '" title="' + esc(p[0]) + ': ' + nf1.format(p[1] / x.ing * 100) + '"></span>').join('') + '</div>' +
        '<div class="cien-l">' + ps.map(p => '<span><i style="background:' + p[2] + '"></i>' + esc(p[0]) + ' <b class="' + (p[1] < 0 ? 'neg' : '') + '">' + nf1.format(p[1] / x.ing * 100).replace(/^-/, '−') + '</b></span>').join('') + '</div></div>'; };
    const cien = '<div class="card"><h3>De cada $100 de ventas</h3>' + (emp ? '' : barra(sede, A)) + barra('Empresa', AT) + '<p class="note">Una utilidad negativa no aparece en la barra: las demás partes suman más de $100.</p></div>';
    // mes a mes
    const fila = (t, fn, fmt, cls) => '<tr class="' + (cls || '') + '"><td>' + t + '</td>' + X.M.map((m, i) => { const v = fn(m, i); return '<td class="' + (fmt === fMn && v < 0 ? 'neg' : '') + '">' + fmt(v) + '</td>'; }).join('') + '<td><b>' + (fn.anual ? fn.anual() : '') + '</b></td></tr>';
    const an = (fn, v) => { fn.anual = v; return fn; };
    const tMes = '<table class="t compact plan-t"><tr><th>' + esc(emp ? 'Empresa' : sede) + '</th>' + C.mesesPlan(S.ds).map(k => '<th>' + C.keyLabel(k, true) + '</th>').join('') + '<th>Año</th></tr>' +
      fila('Grupos activos', an(m => m.ga, () => fN(A.ga)), fN) + fila('Ocupación de franjas', an((m, i) => ocM[i], () => fP(X.ocup)), fP, 'sub') + fila('Inscritos nuevos', an(m => m.nue, () => fN(A.nue)), fN) + fila('Estudiantes activos', an(m => m.act, () => fN(A.act)), fN) +
      fila('Ingresos', an(m => m.ing, () => fMn(A.ing)), fMn) + fila('Margen de contribución', an(m => m.mc, () => fMn(A.mc)), fMn) + fila('Gastos fijos de sede', an(m => m.fijos, () => fMn(A.fijos)), fMn) + fila('Pauta', an(m => m.pau, () => fMn(A.pau)), fMn) +
      fila('Corporativo y financiero', an(m => m.corp + m.fin, () => fMn(A.corp + A.fin)), fMn) + fila('Utilidad antes de impuestos', an(m => m.uai, () => fMn(A.uai)), fMn, 'tot') + '</table>';
    // incidencia de cada sede (vista empresa)
    let inc = '';
    if (emp) {
      const rows = C.NOMBRES_SEDES.map(s => { const d = planDetalle(fz, s); return { s, d }; }).sort((a, b) => b.d.A.ing - a.d.A.ing);
      const tInc = '<table class="t compact"><tr><th>Sede · $ millones</th><th>Salones</th><th>Ocupación</th><th>Inscritos nuevos</th><th>Activos</th><th>Ingresos</th><th>% ingresos</th><th>Fijos</th><th>% fijos</th><th>Fijos / ventas</th><th>Utilidad</th><th>Margen</th></tr>' +
        rows.map(({ s, d }) => { const a = d.A; return '<tr class="click" data-psede="' + esc(s) + '"><td>' + esc(s) + '</td><td>' + fN(d.salones) + '</td><td>' + fP(d.ocup) + '</td><td>' + fN(a.nue) + '</td><td>' + fN(a.act) + '</td><td>' + fMn(a.ing) + '</td><td>' + fP(pct(a.ing, AT.ing)) + '</td><td>' + fMn(a.fijos) + '</td><td>' + fP(pct(a.fijos, AT.fijos)) + '</td><td class="' + (pct(a.fijos, a.ing) > pct(AT.fijos, AT.ing) * 1.15 ? 'neg' : '') + '">' + fP(pct(a.fijos, a.ing)) + '</td><td class="' + (a.uai < 0 ? 'neg' : '') + '"><b>' + fMn(a.uai) + '</b></td><td>' + fP(a.uaiP) + '</td></tr>'; }).join('') +
        '<tr class="tot"><td>Total empresa</td><td>' + fN(T.salones) + '</td><td>' + fP(T.ocup) + '</td><td>' + fN(AT.nue) + '</td><td>' + fN(AT.act) + '</td><td>' + fMn(AT.ing) + '</td><td>100%</td><td>' + fMn(AT.fijos) + '</td><td>100%</td><td>' + fP(pct(AT.fijos, AT.ing)) + '</td><td>' + fMn(AT.uai) + '</td><td>' + fP(AT.uaiP) + '</td></tr></table>';
      const us = rows.map(r => [r.s, r.d.A.uai]).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...us.map(x => Math.abs(x[1])));
      const hb = '<div class="hbars">' + us.map(([n, v]) => '<div class="hb"><span class="hb-n" title="' + esc(n) + '">' + esc(n) + '</span><span class="hb-t"><span class="hb-z" style="left:50%"></span><span class="hb-b ' + (v >= 0 ? 'p' : 'n') + '" style="left:' + (v >= 0 ? 50 : 50 - Math.abs(v) / mx * 50).toFixed(1) + '%;width:' + (Math.abs(v) / mx * 50).toFixed(1) + '%"></span></span><span class="hb-v ' + (v >= 0 ? 'up' : 'down') + '">' + fMn(v) + '</span></div>').join('') + '</div>';
      inc = '<h3 class="sub-h">Incidencia de cada sede en el plan</h3><p class="note" style="margin:0 0 12px">Ordenadas por ingresos. «Fijos / ventas» en rojo cuando supera en más de 15% el promedio de la empresa. Toque una sede para ver su plan.</p>' +
        '<div class="card" style="padding:0"><div class="tw">' + tInc + '</div></div><div class="card" style="margin-top:20px"><h3>Aporte de cada sede a la utilidad antes de impuestos ($ millones)</h3>' + hb + '</div>';
    }
    const optsF = fuentes.map(f => '<option value="' + f.id + '"' + (f.id === fz ? ' selected' : '') + '>' + esc(f.nombre) + '</option>').join('');
    const optsS = ['Todas'].concat(C.NOMBRES_SEDES).map(s => '<option value="' + esc(s) + '"' + (s === sede ? ' selected' : '') + '>' + (s === 'Todas' ? 'Toda la empresa' : esc(s)) + '</option>').join('');
    return '<section class="section" id="s-psed"><p class="eyebrow">' + num() + ' — Plan ' + PL.anio + ' por sede</p><h2>Plan ' + PL.anio + ' de ' + esc(emp ? 'la empresa, sede por sede' : sede) + '</h2><div class="divider"></div>' +
      '<div class="sim-ctrl psed-ctrl"><label class="sim-f"><span>Escenario</span><select id="psfuente">' + optsF + '</select></label><label class="sim-f"><span>Sede</span><select id="pssede">' + optsS + '</select></label></div>' +
      metasSede(X, A, sede, emp, PL) + '<p class="lead">' + narr + '</p>' + kp +
      '<div class="grid g-side" style="margin-top:20px"><div class="card" style="padding:0"><div class="tw">' + tEst + '</div></div>' + cien + '</div>' +
      '<h3 class="sub-h">Mes a mes</h3><div class="card" style="padding:0"><div class="tw">' + tMes + '</div></div>' + inc +
      '<p class="note">Ocupación = grupos activos ÷ franjas disponibles (salones × ' + fN(S.ds.params ? S.ds.params.generales.franjasSalon : 14) + ' franjas por salón). ' + (fz.startsWith('s:') ? 'Escenario del simulador: salones, ocupación y gastos según lo cargado en el simulador.' : '') + '</p></section>';
  }

  // ------------------------------------------------------------ 06 sedes críticas
  function secCriticas() {
    const PL = S.ds.plan; if (!PL) return '';
    const ks = C.mesesPlan(S.ds);
    const crit = C.NOMBRES_SEDES.filter(s => PL.criticas[s] && PL.criticas[s].critica);
    const lista = (S.sede === 'Todas' ? crit : crit.filter(s => s === S.sede));
    if (!lista.length) return S.sede === 'Todas' ? '' : '<section class="section" id="s-cri"><p class="eyebrow">' + num() + ' — Sedes críticas</p><h2>' + esc(S.sede) + ' no es sede crítica</h2><div class="divider"></div><p class="lead">En el plan base esta sede tiene utilidad positiva.</p></section>';
    const u = (e, s) => C.acumular(k => C.plan(S.ds, e, k, s), ks).uai;
    const rows = lista.map(s => ({ s, c: PL.criticas[s], ub: u('base', s), ua: u('ajustado', s) })).sort((a, b) => a.ub - b.ub).map(x =>
      '<tr class="click" data-sede="' + esc(x.s) + '"><td><b>' + esc(x.s) + '</b></td><td>' + fP(x.c.ocupBase) + ' → ' + fP(x.c.ocupAj) + '</td><td>' + fN(x.c.inscMesReq) + ' vs ' + fN(x.c.inscMesHist) + '</td><td class="neg">' + fM(x.ub) + '</td><td class="' + (x.ua < 0 ? 'neg' : 'pos') + '">' + fM(x.ua) + '</td><td style="text-align:left;white-space:normal;min-width:320px;font-size:13px">' + esc(x.c.accion || '') + '</td></tr>').join('');
    return '<section class="section" id="s-cri"><p class="eyebrow">' + num() + ' — Sedes críticas</p><h2>Qué tiene que cambiar para llegar a ' + fP2(PL.meta) + ' de margen</h2><div class="divider"></div>' +
      '<p class="lead">Sedes con utilidad negativa en el plan base. Ocupación de franjas base → ajustada, inscritos por mes que requiere el ajuste frente a 2026, y la acción sugerida.</p>' +
      '<div class="card" style="padding:0"><div class="tw"><table class="t"><tr><th>Sede</th><th>Ocupación</th><th>Inscritos/mes vs 2026</th><th>Utilidad base</th><th>Utilidad ajustada</th><th style="text-align:left">Qué hacer</th></tr>' + rows + '</table></div></div></section>';
  }

  // ------------------------------------------------------------ 02 capacidad y ocupación
  const fPesos = v => v == null || isNaN(v) ? '—' : (v < 0 ? '−$' : '$') + nf0.format(Math.abs(Math.round(v)));
  const barra = (v, max, cls) => '<div class="mbar"><i class="' + (cls || '') + '" style="width:' + Math.max(0, Math.min(100, (v || 0) / (max || 1) * 100)).toFixed(1) + '%"></i></div>';
  const nombreCurso = Object.fromEntries(C.CURSOS);
  function secCapacidad() {
    if (!S.ds.params) return '';
    const G = S.ds.params.generales, T = C.capacidad(S.ds, S.sede);
    const filas = C.NOMBRES_SEDES.map(s => ({ s, c: C.capacidad(S.ds, s), p: S.ds.params.sedes[s] })).sort((a, b) => b.c.ocupFranjas - a.c.ocupFranjas);
    const sinHab = filas.filter(x => x.p.salonesPosibles > x.p.salones);
    let txt;
    if (S.sede === 'Todas') {
      const bajas = filas.slice(-4).reverse();
      txt = 'La empresa opera <b>' + fN(T.salones) + ' salones</b> en 24 sedes, que equivalen a <b>' + fN(T.franjas) + ' franjas</b> semanales (' + G.franjasSalon + ' por salón; cada franja aloja un grupo durante todo el curso) y a ' + fN(T.cupos) + ' cupos con grupos de ' + G.cupo + '. ' +
        'Hoy hay <b>' + fN(T.grupos) + ' grupos activos</b>, una ocupación de <b>' + fP(T.ocupFranjas) + '</b> de las franjas, y <b>' + fN(T.estudiantes) + ' estudiantes activos</b>, el ' + fP(T.ocupCupos) + ' de los cupos. ' +
        'Antes del tope operativo de ' + fP(G.topeOcupacion) + ' se pueden habilitar <b>' + fN(T.habilitables) + ' grupos más</b> en los salones actuales' +
        (sinHab.length ? ', y hay ' + fN(sinHab.reduce((a, x) => a + x.p.salonesPosibles - x.p.salones, 0)) + ' salones posibles sin habilitar (' + sinHab.map(x => esc(x.s) + ' ' + x.p.salones + ' de ' + x.p.salonesPosibles).join(', ') + ').' : '.') +
        ' Las sedes con menor ocupación son ' + bajas.map(x => esc(x.s) + ' (' + fP(x.c.ocupFranjas) + ')').join(', ') + '.';
    } else {
      const p = S.ds.params.sedes[S.sede];
      txt = esc(S.sede) + ' tiene <b>' + T.salones + ' salones</b>' + (T.salonesPosibles > T.salones ? ' habilitados de ' + T.salonesPosibles + ' posibles' : '') + ', ' + fN(T.franjas) + ' franjas y ' + fN(T.cupos) + ' cupos. Hoy tiene <b>' + fN(T.grupos) + ' grupos activos</b> (ocupación de ' + fP(T.ocupFranjas) + ') y <b>' + fN(T.estudiantes) + ' estudiantes activos</b> (' + fP(T.ocupCupos) + ' de los cupos). ' +
        'Puede habilitar ' + fN(T.habilitables) + ' grupos más antes del tope de ' + fP(G.topeOcupacion) + '. La deserción histórica es ' + fP(T.desercion) + ' y el costo de adquisición por inscrito es ' + fPesos(T.cac) + '.' +
        (p.salonesPlan !== p.salones ? ' En el presupuesto vigente opera con ' + p.salonesPlan + ' salones.' : '') + (p.nota ? '</p><p>' + esc(p.nota) : '');
    }
    const mxE = Math.max(...C.CURSOS.map(([c]) => T.cursos[c].estudiantes), 1);
    const cursos = C.CURSOS.map(([c, n]) => { const x = T.cursos[c]; return x.grupos || x.programados ? '<tr><td>' + n + barra(x.estudiantes, mxE) + '</td><td>' + fN(x.grupos) + '</td><td>' + fN(x.estudiantes) + '</td><td>' + (x.grupos ? nf1.format(x.estudiantes / x.grupos) : '—') + '</td><td>' + fN(x.programados) + '</td></tr>' : ''; }).join('');
    const rows = filas.map(x => { const c = x.c; return '<tr class="click' + (x.s === S.sede ? ' sel' : '') + '" data-sede="' + esc(x.s) + '"><td>' + esc(x.s) + '</td><td>' + c.salones + (c.salonesPosibles > c.salones ? '<span class="mini-in"> de ' + c.salonesPosibles + '</span>' : '') + '</td><td>' + fN(c.franjas) + '</td><td>' + fN(c.cupos) + '</td><td>' + fN(c.grupos) + '</td><td>' + fN(c.estudiantes) + '</td><td class="' + (c.ocupFranjas < 0.35 ? 'neg' : '') + '">' + fP(c.ocupFranjas) + barra(c.ocupFranjas, 1, c.ocupFranjas < 0.35 ? 'r' : '') + '</td><td>' + fP(c.ocupCupos) + '</td><td>' + fN(c.habilitables) + '</td><td>' + fP(c.desercion) + '</td><td>' + fPesos(c.cac) + '</td></tr>'; }).join('');
    const E = C.capacidad(S.ds, 'Todas');
    const tot = '<tr class="tot"><td>Total empresa</td><td>' + fN(E.salones) + '</td><td>' + fN(E.franjas) + '</td><td>' + fN(E.cupos) + '</td><td>' + fN(E.grupos) + '</td><td>' + fN(E.estudiantes) + '</td><td>' + fP(E.ocupFranjas) + '</td><td>' + fP(E.ocupCupos) + '</td><td>' + fN(E.habilitables) + '</td><td>' + fP(E.desercion) + '</td><td>' + fPesos(E.cac) + '</td></tr>';
    return '<section class="section" id="s-cap"><p class="eyebrow">' + num() + ' — Capacidad y ocupación</p><h2>Salones, grupos, estudiantes y cursos</h2><div class="divider"></div>' +
      '<div class="insight" style="margin-bottom:20px"><h4>Lectura</h4><p>' + txt + '</p></div>' +
      '<div class="card" style="padding:0;margin-bottom:20px"><div class="tw"><table class="t compact"><tr><th>Sede</th><th>Salones</th><th>Franjas</th><th>Cupos</th><th>Grupos activos</th><th>Estudiantes activos</th><th>Ocup. franjas</th><th>Ocup. cupos</th><th>Grupos habilitables</th><th>Deserción</th><th>CAC</th></tr>' + rows + tot + '</table></div></div>' +
      '<div class="grid g2 g2-ancho"><div class="card"><h3>Cursos asignados · ' + esc(S.sede === 'Todas' ? 'empresa' : S.sede) + '</h3><div class="tw"><table class="t"><tr><th>Curso</th><th>Grupos</th><th>Estudiantes</th><th>Est./grupo</th><th>Programados dic-ene</th></tr>' + cursos +
      '<tr class="tot"><td>Total</td><td>' + fN(T.gruposCursos) + '</td><td>' + fN(T.estCursos) + '</td><td>' + (T.gruposCursos ? nf1.format(T.estCursos / T.gruposCursos) : '—') + '</td><td>' + fN(T.programados) + '</td></tr></table></div>' +
      '<p class="note">Grupos activos y ocupación: grupos simultáneos de octubre de 2026. Estudiantes activos: estado Activo en Power BI (corte ' + esc(G.corteOperativo) + '). Cursos: grupos iniciados entre julio y noviembre. Grupos habilitables: franjas hasta el tope de ' + fP(G.topeOcupacion) + ' menos grupos activos. Todo se edita en Parámetros.</p></div>' + salonesCard() + '</div></section>';
  }

  // ------------------------------------------------------------ detalle por curso
  function secCursos() {
    if (!S.ds.params || !S.ds.params.cursosInfo) return '';
    const D = C.cursosDetalle(S.ds, S.sede, S.mes), T = D.T, F = D.filas.filter(x => x.grupos || x.insc);
    if (!F.length) return '';
    const porRend = F.filter(x => x.grupos >= 2).slice().sort((a, b) => a.rendimiento - b.rendimiento);
    const top = F.slice().sort((a, b) => b.pesoGrupos - a.pesoGrupos)[0], baja = porRend[0], alta = porRend[porRend.length - 1];
    const llen = F.filter(x => x.grupos >= 2).sort((a, b) => a.llenado - b.llenado)[0];
    let txt = esc(S.sede === 'Todas' ? 'En la empresa' : 'En ' + S.sede) + ' hay ' + fN(T.grupos) + ' grupos activos con ' + fN(T.est) + ' estudiantes, un llenado de ' + fP(T.llenado) + ' de los cupos de esos grupos. ' +
      esc(top.nombre) + ' es el curso que más espacio usa: ' + fP(top.pesoGrupos) + ' de los grupos y ' + fP(top.pctFranjas) + ' de las franjas, y aporta ' + fP(top.pesoIng) + ' del ingreso estimado. ';
    if (baja && alta && baja !== alta && baja.rendimiento < 0.95) txt += 'Por cada punto de espacio que ocupa, ' + esc(alta.nombre) + ' devuelve ' + nf1.format(alta.rendimiento) + ' puntos de ingreso y ' + esc(baja.nombre) + ' solo ' + nf1.format(baja.rendimiento) + ': ' + esc(baja.nombre) + ' ocupa más espacio del que pesa en ingresos. ';
    else if (alta) txt += 'Todos los cursos aportan ingresos en proporción parecida al espacio que ocupan; el de mejor rendimiento es ' + esc(alta.nombre) + ' (' + nf1.format(alta.rendimiento) + 'x). ';
    if (llen) txt += 'El llenado más bajo es el de ' + esc(llen.nombre) + ' (' + fP(llen.llenado) + ', ' + nf1.format(llen.est / llen.grupos) + ' estudiantes por grupo de ' + llen.cupo + ').';
    if (T.hayMes) txt += '</p><p>En ' + C.keyLabel(S.mes) + ' iniciaron ' + fN(T.gMes) + ' grupos con ' + fN(T.insc) + ' inscritos' + (T.inscripcionesMes != null ? ' (las inscripciones totales del mes fueron ' + fN(T.inscripcionesMes) + ')' : '') + '.';
    const mx = Math.max(...F.map(x => Math.max(x.pesoGrupos, x.pesoIng)), 0.01);
    const filas = F.map(x => '<tr><td><b>' + esc(x.nombre) + '</b><div class="duo"><span class="dg" style="width:' + (x.pesoGrupos / mx * 100).toFixed(1) + '%"></span></div><div class="duo"><span class="di" style="width:' + (x.pesoIng / mx * 100).toFixed(1) + '%"></span></div></td>' +
      '<td>' + fN(x.grupos) + '</td><td>' + fN(x.est) + '</td><td class="' + (x.llenado != null && x.llenado < 0.55 ? 'neg' : '') + '">' + fP(x.llenado) + '<div class="mini">' + (x.grupos ? nf1.format(x.est / x.grupos) + ' por grupo' : '') + '</div></td><td>' + fP(x.pctFranjas) + '</td>' +
      '<td>' + fP(x.pesoGrupos) + '</td><td>' + fP(x.pesoIng) + '</td><td class="' + (x.rendimiento == null ? '' : x.rendimiento < 0.9 ? 'neg' : x.rendimiento > 1.05 ? 'pos' : '') + '">' + (x.rendimiento == null ? '—' : nf1.format(x.rendimiento).replace(/,0$/, ',0') + 'x') + '</td>' +
      '</tr>').join('');
    const tot = '<tr class="tot"><td>Total</td><td>' + fN(T.grupos) + '</td><td>' + fN(T.est) + '</td><td>' + fP(T.llenado) + '</td><td>' + fP(T.pctFranjas) + '</td><td>100%</td><td>100%</td><td>1,0x</td></tr>';
    const mesCard = T.hayMes ? '<div class="card" style="padding:0"><div style="padding:18px 20px 6px"><h3 style="margin:0">Inscritos de ' + esc(C.keyLabel(S.mes)) + '</h3><p class="note" style="margin:4px 0 10px">Estudiantes de los grupos que iniciaron en el mes' + (T.inscripcionesMes != null ? '; inscripciones totales del mes: ' + fN(T.inscripcionesMes) : '') + '.</p></div><div class="tw"><table class="t compact"><tr><th>Curso</th><th>Grupos iniciados</th><th>Inscritos</th><th>Por grupo</th><th>Peso en inscritos</th><th>Peso en grupos activos</th></tr>' +
      F.map(x => '<tr><td>' + esc(x.nombre) + '</td><td>' + fN(x.gMes) + '</td><td>' + fN(x.insc) + '</td><td>' + (x.gMes ? nf1.format(x.insc / x.gMes) : '—') + '</td><td>' + fP(x.pesoInsc) + '</td><td>' + fP(x.pesoGrupos) + '</td></tr>').join('') +
      '<tr class="tot"><td>Total</td><td>' + fN(T.gMes) + '</td><td>' + fN(T.insc) + '</td><td>' + (T.gMes ? nf1.format(T.insc / T.gMes) : '—') + '</td><td>100%</td><td>100%</td></tr></table></div></div>' : '';
    // matriz sede × curso
    let matriz = '';
    if (S.sede === 'Todas') {
      const usar = T.hayMes ? 'insc' : 'est';
      const cols = F.map(x => x.c);
      const rows = C.NOMBRES_SEDES.map(s => ({ s, d: C.cursosDetalle(S.ds, s, S.mes) })).map(({ s, d }) => {
        const by = Object.fromEntries(d.filas.map(x => [x.c, x])), tot = d.T[usar === 'insc' ? 'insc' : 'est'];
        return '<tr class="click" data-sede="' + esc(s) + '"><td>' + esc(s) + '</td>' + cols.map(c => { const v = by[c][usar], sh = tot ? v / tot : 0; return '<td><span class="cel" style="background:rgba(21,101,232,' + (0.06 + sh * 0.9).toFixed(2) + ')">' + fN(v) + '</span></td>'; }).join('') + '<td><b>' + fN(tot) + '</b></td><td>' + fP(d.T.llenado) + '</td></tr>';
      }).join('');
      matriz = '<div class="card" style="padding:0;margin-top:20px"><div style="padding:18px 20px 6px"><h3 style="margin:0">' + (T.hayMes ? 'Inscritos de ' + C.keyLabel(S.mes) + ' por sede y curso' : 'Estudiantes activos por sede y curso') + '</h3><p class="note" style="margin:4px 0 10px">La intensidad del color muestra cuánto pesa cada curso dentro de la sede.</p></div><div class="tw"><table class="t compact"><tr><th>Sede</th>' + F.map(x => '<th>' + esc(x.nombre) + '</th>').join('') + '<th>Total</th><th>Llenado</th></tr>' + rows + '</table></div></div>';
    }
    return '<section class="section" id="s-cur"><p class="eyebrow">' + num() + ' — Detalle por curso</p><h2>Cursos: inscritos, ocupación y peso en ingresos</h2><div class="divider"></div>' +
      '<div class="insight" style="margin-bottom:20px"><h4>Lectura</h4><p>' + txt + '</p></div>' +
      '<div class="card cursos-t" style="padding:0"><div class="tw"><table class="t compact"><tr><th>Curso</th><th>Grupos activos</th><th>Estudiantes</th><th>Llenado de cupos</th><th>% de franjas</th><th>Peso en grupos</th><th>Peso en ingresos</th><th>Rendimiento</th></tr>' + filas + tot + '</table></div>' +
      '<div class="legend" style="padding:0 16px 14px"><span><i style="background:#0D1B2A"></i>Peso en grupos (espacio que usa)</span><span><i style="background:#1565E8"></i>Peso en ingresos estimado</span></div></div>' + (mesCard ? '<div style="margin-top:20px">' + mesCard + '</div>' : '') + matriz +
      '<p class="note" style="color:#6B7C93">Llenado de cupos: estudiantes ÷ (grupos × cupo de ' + (S.ds.params.generales.cupo) + '). % de franjas: la ocupación de franjas de la sede repartida según la mezcla de grupos. Peso en ingresos: estudiantes activos × precio de lista ÷ duración del curso (estimado; el informe a socios no separa ingresos por curso). Rendimiento del espacio: peso en ingresos ÷ peso en grupos; menos de 1,0x significa que el curso ocupa más espacio del que aporta. Grupos y estudiantes activos: grupos iniciados de julio a noviembre de 2026; inscritos del mes: estudiantes de los grupos que iniciaron en el mes. Se actualizan en Parámetros.</p></section>';
  }

  function salonesCard() {
    const G = S.ds.params.generales, P = S.ds.params.sedes;
    const lista = (S.sede === 'Todas' ? C.NOMBRES_SEDES : [S.sede]).map(s => ({ s, p: P[s], c: C.capacidad(S.ds, s) }));
    const rows = lista.filter(x => S.sede !== 'Todas' || x.p.salonesPosibles > x.p.salones || x.p.salonesPlan !== x.p.salones || x.c.habilitables >= 30).sort((a, b) => b.c.habilitables - a.c.habilitables).map(x =>
      '<tr><td>' + esc(x.s) + '</td><td>' + x.p.salones + '</td><td>' + x.p.salonesPlan + '</td><td>' + x.p.salonesPosibles + '</td><td>' + fN(x.c.habilitables) + '</td><td>' + fN((x.p.salonesPosibles - x.p.salones) * G.franjasSalon) + '</td></tr>').join('');
    return '<div class="card"><h3>Salones: hoy, plan 2027 y posibles</h3><div class="tw"><table class="t"><tr><th>Sede</th><th>Hoy</th><th>2027</th><th>Posibles</th><th>Habilitables</th><th>Franjas extra</th></tr>' + (rows || '<tr><td colspan="6">Sin cambios de salones.</td></tr>') + '</table></div>' +
      '<p class="note">' + (S.sede === 'Todas' ? 'Sedes con salones por habilitar, cambios de salones en 2027 o 30 grupos habilitables o más. ' : '') + 'Grupos habilitables: capacidad libre en los salones actuales hasta el tope de ' + fP(G.topeOcupacion) + '. Franjas extra: espacio adicional si se habilitan los salones posibles.</p></div>';
  }

  // ------------------------------------------------------------ 03 presupuesto vs ejecución
  function secPresupuesto(V) {
    if (!S.ds.params) return '';
    const B = C.presupuestoMes(S.ds, S.mes, S.sede), X = V.R;
    if (!B) return '';
    const L = [['ing', 'Ingresos netos', 1], ['cv', 'Costos variables directos', -1], ['bon', 'Bonificaciones e impuestos', -1]]
      .concat(C.LINEAS_FIJAS.map(([k, t]) => [k, t, -1, 'det'])).concat([['fijos', 'Gastos fijos de sede', -1, 'sub'], ['pau', 'Pauta y mercadeo', -1], ['corp', 'Gasto corporativo asignado', -1], ['fin', 'Gastos financieros', -1], ['gastos', 'Total gastos de operación', -1, 'sub'], ['uai', 'Utilidad antes de impuestos', 1, 'tot']]);
    const solo = new Set(['ing', 'cv', 'bon', 'uai']);
    const rows = L.filter(([k]) => !(B.promedio && X && solo.has(k))).map(([k, t, sg, cls]) => {
      const b = B[k], r = X ? X[k] : null;
      if (!X) return '<tr class="' + (cls || '') + '"><td>' + t + '</td><td>' + fM(b) + '</td><td>' + fP(B.ing ? b / B.ing : null) + '</td></tr>';
      const d = r - b, ej = b ? r / Math.abs(b) : null, mal = sg > 0 ? d < 0 : d > 0, sig = Math.abs(d) > Math.abs(b) * 0.02 && Math.abs(d) > 1e6;
      return '<tr class="' + (cls || '') + '"><td>' + t + '</td><td>' + fM(b) + '</td><td>' + fM(r) + '</td><td>' + (k === 'uai' ? '—' : fP(ej)) + '</td><td class="' + (sig ? (mal ? 'neg' : 'pos') : '') + '">' + (d >= 0 ? '+' : '') + fM(d) + '</td></tr>';
    }).join('');
    const head = X ? '<tr><th>Concepto</th><th>Presupuesto</th><th>Real</th><th>Ejecución</th><th>Desviación</th></tr>' : '<tr><th>Concepto</th><th>Presupuesto</th><th>% ventas</th></tr>';
    let txt;
    if (X) {
      const dg = X.gastos - B.gastos, df = X.fijos - B.fijos;
      const peor = C.LINEAS_FIJAS.concat([['pau', 'pauta'], ['corp', 'corporativo']]).map(([k, t]) => ({ t: t.toLowerCase(), d: X[k] - B[k] })).sort((a, b) => b.d - a.d)[0];
      txt = 'En ' + C.keyLabel(S.mes) + ' ' + esc(sedeTxt()) + ' ejecutó <b>' + fM(X.gastos) + '</b> en gastos de operación frente a un presupuesto de ' + fM(B.gastos) + ' (' + fP(X.gastos / B.gastos) + ' de ejecución, ' + (dg >= 0 ? fM(dg) + ' por encima' : fM(-dg) + ' por debajo') + '). ' +
        'Los gastos fijos de sede quedaron en ' + fM(X.fijos) + ' contra ' + fM(B.fijos) + ' presupuestados' + (peor.d > 0 ? ', y el mayor sobrecosto está en ' + esc(peor.t) + ' (+' + fM(peor.d) + ')' : '') + '. ' +
        (B.promedio ? 'Como el presupuesto vigente es de 2027, en este mes se compara solo el gasto: los fijos contra el presupuesto mensual de cada sede y la pauta, el corporativo y los financieros contra el promedio mensual de 2027. Ingresos y utilidad se comparan desde enero de 2027.' : 'Los ingresos llegaron a ' + fP(X.ing / B.ing) + ' de la meta (' + fM(X.ing) + ' de ' + fM(B.ing) + ') y la utilidad antes de impuestos fue ' + fM(X.uai) + ' contra ' + fM(B.uai) + ' presupuestados.');
    } else {
      txt = (S.vista === 'plan' ? 'Para ' + C.keyLabel(S.mes) + ', el presupuesto vigente de ' : 'Aún no hay informe real de ' + C.keyLabel(S.mes) + '. El presupuesto vigente para ') + esc(sedeTxt()) + ' es de ' + fM(B.gastos) + ' en gastos de operación (' + fM(B.fijos) + ' fijos de sede y ' + fM(B.pau) + ' de pauta) con una meta de ingresos de ' + fM(B.ing) + '.';
    }
    let porSede = '';
    if (X && S.sede === 'Todas') {
      const fs = C.NOMBRES_SEDES.map(s => ({ s, b: C.presupuestoMes(S.ds, S.mes, s), r: C.real(S.ds, S.mes, s) })).filter(x => x.r);
      fs.sort((a, b) => (b.r.fijos / b.b.fijos) - (a.r.fijos / a.b.fijos));
      porSede = '<div class="card" style="padding:0;margin-top:20px"><div class="tw"><table class="t compact"><tr><th>Sede</th><th>Fijos presup.</th><th>Fijos real</th><th>Ejec. fijos</th><th>Arriendo presup.</th><th>Arriendo real</th><th>Pauta presup.</th><th>Pauta real</th><th>Ejec. pauta</th>' + (B.promedio ? '' : '<th>Utilidad presup.</th><th>Utilidad real</th>') + '</tr>' +
        fs.map(x => { const ef = x.r.fijos / x.b.fijos, ep = x.b.pau ? x.r.pau / x.b.pau : null; return '<tr class="click" data-sede="' + esc(x.s) + '"><td>' + esc(x.s) + '</td><td>' + fM(x.b.fijos) + '</td><td>' + fM(x.r.fijos) + '</td><td class="' + (ef > 1.05 ? 'neg' : ef < 0.95 ? 'pos' : '') + '">' + fP(ef) + '</td><td>' + fM(x.b.arriendo) + '</td><td>' + fM(x.r.arriendo) + '</td><td>' + fM(x.b.pau) + '</td><td>' + fM(x.r.pau) + '</td><td class="' + (ep > 1.05 ? 'neg' : ep < 0.95 ? 'pos' : '') + '">' + fP(ep) + '</td>' + (B.promedio ? '' : '<td class="' + (x.b.uai < 0 ? 'neg' : '') + '">' + fM(x.b.uai) + '</td><td class="' + (x.r.uai < 0 ? 'neg' : '') + '">' + fM(x.r.uai) + '</td>') + '</tr>'; }).join('') + '</table></div></div>' +
        '<p class="note" style="color:#6B7C93">Una ejecución muy baja en arriendo (Pereira Centro, Pereira Batallón, Cali Tequendama) indica que el arriendo del mes no quedó causado en la sede en el informe a socios; el presupuesto usa el arriendo corregido del plan. Barrancabermeja ya tiene en su presupuesto los recortes acordados, por eso su ejecución de septiembre supera el 100%.</p>';
    }
    return '<section class="section" id="s-pre"><p class="eyebrow">' + num() + ' — Presupuesto vs ejecución</p><h2>Presupuesto de gastos y ejecución real · ' + nombreMes(S.mes) + '</h2><div class="divider"></div>' +
      '<p class="lead">El presupuesto vigente sale de los parámetros: el presupuesto mensual de fijos de cada sede, la pauta según inscritos y costo de adquisición, y las decisiones del 19 de noviembre. Se edita en Parámetros.</p>' +
      '<div class="grid g-side"><div class="card" style="padding:0"><div class="tw"><table class="t">' + head + rows + '</table></div></div><div class="insight"><h4>Lectura</h4><p>' + txt + '</p></div></div>' + porSede + '</section>';
  }

  // ------------------------------------------------------------ sedes nuevas e inversión
  function secNuevas() {
    if (!S.ds.params) return '';
    const G = S.ds.params.generales, P = S.ds.params.sedes;
    const lista = C.NOMBRES_SEDES.filter(s => (P[s].nueva || P[s].evaluar) && (S.sede === 'Todas' || S.sede === s));
    const reales = C.mesesReales(S.ds);
    const filas = lista.map(s => {
      const p = P[s], e = C.evaluarInversion(S.ds, s), cap = C.capacidad(S.ds, s), meses = C.mesesDesde(p.apertura, G.corteOperativo);
      const perdReal = reales.filter(k => { const r = C.real(S.ds, k, s); return r && r.uai < 0; }).length;
      let est, cls;
      if (e.uaiAnual >= 0 && e.vpn >= 0) { est = 'Rentable: supera el ' + fP(G.tasaDescuento) + ' del CDT'; cls = 'green'; }
      else if (p.nueva && meses != null && meses < G.plazoMaxPerdida) { est = 'En maduración (' + meses + ' de ' + G.plazoMaxPerdida + ' meses de plazo)'; cls = 'blue'; }
      else if (e.uaiAnual >= 0) { est = 'Utilidad positiva, no alcanza el ' + fP(G.tasaDescuento) + ' del CDT'; cls = 'blue'; }
      else { est = 'En pérdida' + (meses != null ? ' con ' + meses + ' meses' : '') + ': decidir reestructurar o cerrar'; cls = 'red'; }
      return { s, p, e, cap, meses, perdReal, est, cls };
    });
    const rows = filas.map(x => '<tr class="click" data-sede="' + esc(x.s) + '"><td><b>' + esc(x.s) + '</b>' + (x.p.apertura ? '<div class="mini">Apertura ' + esc(C.keyLabel(x.p.apertura, true)) + ' · ' + x.meses + ' meses</div>' : '<div class="mini">Sede existente</div>') + '<div style="margin-top:4px"><span class="tag ' + x.cls + '">' + esc(x.est) + '</span></div></td><td>' + fP(x.cap.ocupFranjas) + '</td><td>' + (x.e.total ? fM(x.e.total) + '<div class="mini">' + fM(x.e.inversion) + ' + ' + fM(x.e.capTrabajo) + ' cap. trabajo</div>' : '—') + '</td><td class="' + (x.e.uaiAnual < 0 ? 'neg' : '') + '">' + fM(x.e.uaiAnual) + '</td><td class="' + (x.e.uaiPleno < 0 ? 'neg' : '') + '">' + fM(x.e.uaiPleno) + '</td><td>' + x.e.mesesNeg + '</td><td>' + (!x.e.total ? '—' : x.e.payback ? x.e.payback + ' meses' : 'No recupera') + '</td><td class="' + (x.e.vpn < 0 ? 'neg' : 'pos') + '">' + fM(x.e.vpn) + '</td><td>' + (x.e.tir == null ? '—' : fP(x.e.tir)) + '</td></tr>').join('');
    // criterio de expansión para todas las sedes
    const aptas = C.NOMBRES_SEDES.map(s => ({ s, c: C.capacidad(S.ds, s), m: C.mesesDesde(P[s].apertura, G.corteOperativo) })).filter(x => x.c.ocupFranjas >= G.ocupExpansion);
    const expTxt = aptas.length ? aptas.map(x => esc(x.s) + ' (' + fP(x.c.ocupFranjas) + (x.m != null && x.m < G.mesesMaduracion ? ', lleva ' + x.m + ' meses: aún no cumple la maduración' : ', cumple') + ')').join('; ') : 'ninguna sede';
    const capT = filas.filter(x => x.p.nueva).reduce((a, x) => a + x.e.capTrabajo, 0);
    return '<section class="section" id="s-nue"><p class="eyebrow">' + num() + ' — Sedes nuevas e inversión</p><h2>Inversión inicial, capital de trabajo y retorno</h2><div class="divider"></div>' +
      '<div class="insight" style="margin-bottom:20px"><h4>Reglas acordadas el 19 de noviembre</h4><p>La apertura de una sede se registra como <b>inversión</b>, no como gasto de operación, para no castigar la utilidad de la empresa. La inversión incluye montaje, pauta de lanzamiento y un capital de trabajo de <b>' + G.mesesCapitalTrabajo + ' meses de gastos fijos</b> para sostener la sede mientras llega al punto de equilibrio; en las sedes nuevas de esta tabla suma ' + fM(capT) + '. ' +
      'Una sede en pérdida tiene un plazo máximo de <b>' + G.plazoMaxPerdida + ' meses</b> antes de decidir si se reestructura o se cierra. Solo se abre otra sede en la misma zona cuando la existente llega a ' + fP(G.ocupExpansion) + ' de ocupación y tiene ' + G.mesesMaduracion + ' meses de maduración. Hoy superan ese nivel de ocupación: ' + expTxt + '.</p>' +
      '<p>Cada sede se evalúa contra un CDT de ' + fP(G.tasaDescuento) + ' efectivo anual, con flujos mensuales a ' + G.horizonteMeses + ' meses: el primer año sale del presupuesto vigente 2027 y los siguientes de la sede con la ocupación objetivo ya alcanzada; el capital de trabajo se recupera al final.</p></div>' +
      '<div class="card" style="padding:0"><div class="tw"><table class="t compact"><tr><th>Sede</th><th>Ocupación hoy</th><th>Inversión total</th><th>Utilidad 2027</th><th>Utilidad año pleno</th><th>Meses en pérdida 2027</th><th>Recuperación</th><th>VPN ' + fP(G.tasaDescuento) + '</th><th>TIR anual</th></tr>' + (rows || '<tr><td colspan="9">No hay sedes marcadas como nuevas o para evaluar.</td></tr>') + '</table></div></div>' +
      '<p class="note" style="color:#6B7C93">La inversión inicial se toma de Parámetros (referencia de la reunión: $100M por sede nueva); reemplácela por el valor real de montaje de cada sede. Barrancabermeja y Sincelejo se evalúan como sedes existentes, sin inversión inicial ni capital de trabajo: su VPN es el valor de seguir operando con el presupuesto vigente.</p></section>';
  }

  // ------------------------------------------------------------ decisiones de la reunión
  function secDecisiones() {
    if (!S.ds.params) return '';
    const ks = C.mesesPlan(S.ds), P = S.ds.params.sedes, G = S.ds.params.generales;
    const A = (e, s) => C.acumular(k => C.plan(S.ds, e, k, s), ks);
    const d = s => { const b = A('base', s), v = A('vigente', s); return 'pasa de ' + fM(b.uai) + ' a <b>' + fM(v.uai) + '</b> de utilidad en 2027'; };
    const bT = A('base', 'Todas'), vT = A('vigente', 'Todas');
    const items = [
      ['Incremento de precio en las cuotas', 'La inscripción se mantiene en $199.000 y el aumento va en las cuotas mensuales: unos $50.000 sobre un curso de $1.200.000, un incremento efectivo de ' + fP2(G.incPrecio) + ' en lugar de ' + fP2(G.incPrecioBase) + '. El área de gestión puede usar descuentos de $10.000 por cuota para retener estudiantes.'],
      ['Barrancabermeja: reestructurar fijos', 'Se entregan 2 de 4 salones, se paga media renta y medios servicios y sale una persona de la nómina. Con los mismos grupos en 2 salones la ocupación pasa de 36% a ' + fP(P['Barrancabermeja'].ocupPlan) + '. La sede ' + d('Barrancabermeja') + '; sigue en pérdida por la pauta (19% de las ventas contra 12% de la empresa).'],
      ['Sincelejo: sin kit y sin aumento', 'Se elimina el kit y se mantiene el precio para subir la ocupación de 30% a ' + fP(P['Sincelejo'].ocupPlan) + '. La sede ' + d('Sincelejo') + '.'],
      ['Venecia y Zipaquirá a 60% de ocupación', 'Venecia ' + d('Venecia') + ' con 2 salones (el arriendo pesa sobre solo 2 de 6 salones posibles); Zipaquirá ' + d('Zipaquirá') + '. Jefferson Gómez revisa habilitar 3 salones más en Venecia.'],
      ['Capital de trabajo y criterios de apertura', 'Cada sede nueva lleva en su inversión inicial ' + G.mesesCapitalTrabajo + ' meses de gastos fijos como capital de trabajo, y solo se abre otra sede en la zona con ' + fP(G.ocupExpansion) + ' de ocupación y ' + G.mesesMaduracion + ' meses de maduración. Detalle en Sedes nuevas e inversión.'],
    ];
    const cards = items.map(([t, x], i) => '<div class="dec"><span class="dec-n">' + (i + 1) + '</span><div><b>' + t + '</b><p>' + x + '</p></div></div>').join('');
    const estados = ['Pendiente', 'En curso', 'En tablero', 'Hecho'];
    const tareas = (S.ds.params.tareas || []).map((t, i) => '<tr><td style="text-align:left;white-space:normal">' + esc(t.tarea) + '</td><td style="text-align:left">' + esc(t.resp) + '</td><td><select class="tarea-est" data-i="' + i + '">' + estados.map(e => '<option' + (e === t.estado ? ' selected' : '') + '>' + e + '</option>').join('') + '</select></td></tr>').join('');
    const crit = C.NOMBRES_SEDES.filter(s => S.ds.plan.criticas[s] && S.ds.plan.criticas[s].critica).map(s => ({ s, c: S.ds.plan.criticas[s], b: A('base', s).uai, a: A('ajustado', s).uai, v: A('vigente', s).uai })).sort((x, y) => x.b - y.b);
    const critRows = crit.map(x => '<tr class="click" data-sede="' + esc(x.s) + '"><td><b>' + esc(x.s) + '</b></td><td>' + fP(x.c.ocupBase) + ' → ' + fP(x.c.ocupAj) + '</td><td class="' + (x.b < 0 ? 'neg' : 'pos') + '">' + fM(x.b) + '</td><td class="' + (x.a < 0 ? 'neg' : 'pos') + '">' + fM(x.a) + '</td><td class="' + (x.v < 0 ? 'neg' : 'pos') + '">' + fM(x.v) + '</td><td style="text-align:left;white-space:normal;min-width:300px;font-size:13px">' + esc(P[x.s].nota || x.c.accion || '') + '</td></tr>').join('');
    return '<section class="section" id="s-dec"><p class="eyebrow">' + num() + ' — Decisiones del 19 de noviembre</p><h2>Qué se acordó y cuánto mueve el resultado</h2><div class="divider"></div>' +
      '<p class="lead">Con las decisiones de la reunión, el presupuesto vigente 2027 queda en <b>' + fM(vT.ing) + '</b> de ingresos y <b>' + fM(vT.uai) + '</b> de utilidad antes de impuestos (' + fP(vT.uaiP) + '), frente a ' + fM(bT.uai) + ' (' + fP(bT.uaiP) + ') del plan base. El margen de seguridad pasa de ' + fP(bT.ms) + ' a ' + fP(vT.ms) + '. ' + (vT.uaiP >= S.ds.plan.meta ? 'Supera la meta de ' + fP2(S.ds.plan.meta) + '.' : (() => { const pend = crit.filter(x => x.v < 0).map(x => x.s); return 'Queda a ' + nf1.format((S.ds.plan.meta - vT.uaiP) * 100) + ' puntos de la meta de ' + fP2(S.ds.plan.meta) + (pend.length ? ': falta decidir ' + (pend.length > 3 ? pend.slice(0, 3).join(', ') + ' y ' + (pend.length - 3) + ' sedes críticas más' : pend.length > 1 ? pend.slice(0, -1).join(', ') + ' y ' + pend[pend.length - 1] : pend[0]) + ', que siguen en pérdida.' : '.'); })()) + '</p>' +
      '<div class="grid g2"><div class="card"><h3>Acuerdos</h3>' + cards + '</div><div class="card"><h3>Próximos pasos</h3><div class="tw"><table class="t"><tr><th>Tarea</th><th style="text-align:left">Responsable</th><th>Estado</th></tr>' + tareas + '</table></div><p class="note">El estado se guarda con los parámetros (Parámetros › Guardar).</p></div></div>' +
      '<h3 style="font-family:var(--sora);margin:28px 0 12px">Sedes críticas: plan base, ajustado y vigente</h3><div class="card" style="padding:0"><div class="tw"><table class="t"><tr><th>Sede</th><th>Ocupación base → ajustada</th><th>Utilidad base</th><th>Utilidad ajustada</th><th>Utilidad vigente</th><th style="text-align:left">Decisión o acción</th></tr>' + critRows + '</table></div></div></section>';
  }

  // ------------------------------------------------------------ parámetros (back editable)
  const parseNum = v => { let s = String(v == null ? '' : v).trim().replace(/[$\s%]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, ''); const n = parseFloat(s); return isFinite(n) ? n : null; };
  const fmtIn = (v, t) => v == null || v === '' ? '' : t === 'pct' || t === 'pctOpt' ? nf1.format(v * 100).replace(/,0$/, '') : t === 'pct2' ? new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(v * 100) : t === 'pesos' ? nf0.format(Math.round(v)) : String(v);
  function campo(lab, path, val, t, ayuda) {
    if (t === 'bool') return '<label class="pf pf-check"><input type="checkbox" data-p="' + path + '" data-t="bool"' + (val ? ' checked' : '') + '> ' + lab + '</label>';
    if (t === 'textarea') return '<label class="pf pf-wide"><span>' + lab + '</span><textarea data-p="' + path + '" data-t="text" rows="3">' + esc(val || '') + '</textarea></label>';
    return '<label class="pf"><span>' + lab + (t && t.startsWith('pct') ? ' (%)' : t === 'pesos' ? ' ($)' : '') + '</span><input type="text" inputmode="decimal" data-p="' + path + '" data-t="' + (t || 'num') + '" value="' + esc(fmtIn(val, t)) + '"' + (t === 'pctOpt' ? ' placeholder="general"' : '') + '>' + (ayuda ? '<small>' + ayuda + '</small>' : '') + '</label>';
  }
  function leerCampos(root) {
    const errores = [];
    root.querySelectorAll('[data-p]').forEach(el => {
      if (el.disabled) return;
      const [scope, ...path] = el.dataset.p.split('.'), t = el.dataset.t;
      const PR = S.ds.params;
      let obj = scope === 'g' ? PR.generales : scope === 'i' ? (PR.cursosInfo = PR.cursosInfo || {}) :
        scope === 'm' ? (((PR.inscritosMes = PR.inscritosMes || {})[S.mes] = PR.inscritosMes[S.mes] || {})[S.psede] = PR.inscritosMes[S.mes][S.psede] || {}) : PR.sedes[S.psede];
      for (let i = 0; i < path.length - 1; i++) obj = obj[path[i]] = obj[path[i]] || {};
      const k = path[path.length - 1];
      if (t === 'bool') { obj[k] = el.checked; return; }
      if (t === 'text' || t === 'mes') { const v = el.value.trim(); if (t === 'mes' && v && !/^\d{4}-\d{2}$/.test(v)) errores.push('Apertura debe tener formato AAAA-MM'); obj[k] = v || (t === 'mes' ? null : ''); return; }
      let v = parseNum(el.value);
      const nombre = el.dataset.n || (el.closest('label') && el.closest('label').querySelector('span') ? el.closest('label').querySelector('span').textContent : 'un campo');
      if (v == null) { if (t === 'pctOpt') { obj[k] = null; return; } errores.push('Valor inválido en ' + nombre); return; }
      if (t === 'pct' || t === 'pctOpt' || t === 'pct2') v = v / 100;
      if (t === 'int') v = Math.round(v);
      if (v < 0 && t !== 'pctOpt') { errores.push('No se permiten negativos en ' + nombre); return; }
      obj[k] = v;
    });
    const p = S.ds.params.sedes[S.psede];
    if (p.salonesPlan > p.salonesPosibles) errores.push('Los salones del plan no pueden superar los salones posibles');
    if (p.ocupPlan > 1) errores.push('La ocupación plan no puede superar 100%');
    return errores;
  }
  function renderParams() {
    const PR = S.ds.params, G = PR.generales; S.psede = S.psede || (S.sede !== 'Todas' ? S.sede : C.NOMBRES_SEDES[0]);
    const s = S.psede, p = PR.sedes[s], ks = C.mesesPlan(S.ds);
    const A = (e, x) => C.acumular(k => C.plan(S.ds, e, k, x), ks);
    const vb = A('base', s), vv = A('vigente', s), cap = C.capacidad(S.ds, s);
    const opt = C.NOMBRES_SEDES.map(n => '<option' + (n === s ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
    const pp = p.presupuestoPlan || {};
    const im = ((PR.inscritosMes || {})[S.mes] || {})[s] || {};
    const cursos = '<div class="tw"><table class="t mini-t"><tr><th>Curso</th><th>Grupos activos</th><th>Estudiantes activos</th><th>Programados</th><th>Grupos iniciados ' + esc(C.keyLabel(S.mes, true)) + '</th><th>Inscritos ' + esc(C.keyLabel(S.mes, true)) + '</th></tr>' + C.CURSOS.map(([c, n]) => { const x = p.cursos[c] || {}, y = im[c] || {}; return '<tr><td>' + n + '</td><td><input data-p="s.cursos.' + c + '.grupos" data-t="int" value="' + (x.grupos || 0) + '"></td><td><input data-p="s.cursos.' + c + '.estudiantes" data-t="int" value="' + (x.estudiantes || 0) + '"></td><td><input data-p="s.cursos.' + c + '.programados" data-t="int" value="' + (x.programados || 0) + '"></td><td><input data-p="m.' + c + '.grupos" data-t="int" value="' + (y.grupos || 0) + '"' + (C.esAnual(S.mes) ? ' disabled' : '') + '></td><td><input data-p="m.' + c + '.inscritos" data-t="int" value="' + (y.inscritos || 0) + '"' + (C.esAnual(S.mes) ? ' disabled' : '') + '></td></tr>'; }).join('') + '</table></div>' +
      '<p class="note">' + (C.esAnual(S.mes) ? 'En el tablero está elegido todo el año: para cargar grupos iniciados e inscritos, elija un mes en el filtro Mes y vuelva a Parámetros.' : 'Los inscritos del mes corresponden al mes elegido en el tablero (' + esc(C.keyLabel(S.mes)) + '). Para cargar otro mes, cámbielo en el filtro Mes del tablero y vuelva a Parámetros.') + '</p>';
    const resumen = C.NOMBRES_SEDES.map(n => { const q = PR.sedes[n], v = A('vigente', n), b = A('base', n), fx = C.LINEAS_FIJAS.reduce((a, [k]) => a + (+q.presupuesto[k] || 0), 0); return '<tr class="click' + (n === s ? ' sel' : '') + '" data-psede="' + esc(n) + '"><td>' + esc(n) + '</td><td>' + q.salones + ' / ' + q.salonesPlan + ' / ' + q.salonesPosibles + '</td><td>' + q.gruposActivos + '</td><td>' + fN(q.estudiantesActivos) + '</td><td>' + fP(q.ocupPlan) + '</td><td>' + (q.kit ? 'Sí' : 'No') + '</td><td>' + fP2(q.incPrecio == null ? G.incPrecio : q.incPrecio) + '</td><td>' + fM(fx) + '</td><td class="' + (b.uai < 0 ? 'neg' : '') + '">' + fM(b.uai) + '</td><td class="' + (v.uai < 0 ? 'neg' : 'pos') + '">' + fM(v.uai) + '</td></tr>'; }).join('');
    const T = A('vigente', 'Todas');
    const lateralP = '<nav class="side-nav" id="snav"><a href="#" class="volver" id="pvolver2">‹ Volver al tablero</a><div class="side-label">Generales</div><a href="#pgen" data-sec="pgen" data-q="parametros generales">Parámetros generales</a><a href="#pcur" data-sec="pcur" data-q="cursos precio duracion">Cursos: precio y duración</a>' +
      '<div class="side-label">Sedes</div>' + C.NOMBRES_SEDES.map(n => '<a href="#" class="' + (n === s ? 'on' : '') + '" data-psede-nav="' + esc(n) + '" data-q="' + esc(norm(n)) + '">' + esc(n) + '</a>').join('') + '</nav>' +
      '<div class="side-foot"><button class="sbtn" id="pvolver">Volver al tablero</button><button class="sbtn" id="pguardar">Descargar respaldo</button></div>';
    $('#app').innerHTML = shell('Parámetros del tablero', lateralP, 'Parámetros<span class="ctx-sep">/</span>' + esc(s), '' +
      '<main>' + (!S.db.ok && S.dirty ? '<div class="aviso">' + esc(S.db.motivo) + ' Los cambios quedan solo en este navegador: pulse <b>Descargar respaldo</b> y suba el dataset.json a la carpeta data del repositorio.</div>' : '') +
      '<section class="section"><p class="eyebrow">Base de parámetros</p><h2>Capacidad, cursos y presupuesto por sede</h2><div class="divider"></div>' +
      '<p class="lead">Todo el tablero se recalcula con estos valores: capacidad y ocupación, presupuesto vigente, ejecución, sedes nuevas y decisiones. Al pulsar Aplicar, los cambios se guardan solos en la base de datos cifrada y quedan visibles para todos los que entren con la clave. Presupuesto vigente 2027 de la empresa con los parámetros actuales: ' + fM(T.ing) + ' de ingresos y ' + fM(T.uai) + ' de utilidad (' + fP(T.uaiP) + ').</p>' +
      '<div class="grid g-side"><div class="card" id="pform"><div class="pf-head"><div class="field"><label>Sede</label><select id="psel">' + opt + '</select></div>' +
      '<div class="pf-kpis"><span>Utilidad 2027 base <b class="' + (vb.uai < 0 ? 'down' : '') + '">' + fM(vb.uai) + '</b></span><span>Vigente <b class="' + (vv.uai < 0 ? 'down' : 'up') + '">' + fM(vv.uai) + '</b></span><span>Ocupación hoy <b>' + fP(cap.ocupFranjas) + '</b></span><span>Factor de volumen <b>' + nf1.format(S.ds.plan.plan.vigente[s].f) + 'x</b></span></div></div>' +
      '<h4>Capacidad actual</h4><div class="pf-grid">' + campo('Salones habilitados', 's.salones', p.salones, 'int') + campo('Salones posibles', 's.salonesPosibles', p.salonesPosibles, 'int', 'Espacio disponible para habilitar') + campo('Grupos activos', 's.gruposActivos', p.gruposActivos, 'int') + campo('Estudiantes activos', 's.estudiantesActivos', p.estudiantesActivos, 'int') + campo('Deserción histórica', 's.desercion', p.desercion, 'pct') + '</div>' +
      '<h4>Plan 2027 de la sede</h4><div class="pf-grid">' + campo('Salones en 2027', 's.salonesPlan', p.salonesPlan, 'int') + campo('Ocupación objetivo 2027', 's.ocupPlan', p.ocupPlan, 'pct', 'Plan base: ' + fP(S.ds.plan.capacidad[s].ocup2027)) + campo('CAC 2027', 's.cac', p.cac, 'pesos', 'Plan: ' + fPesos(p.cacPlan)) + campo('Incremento de precio', 's.incPrecio', p.incPrecio, 'pctOpt', 'Vacío = general (' + fP2(G.incPrecio) + ')') + campo('Entrega kit', 's.kit', p.kit, 'bool') + '</div>' +
      '<h4>Presupuesto mensual de gastos fijos 2027</h4>' + listaPresupuesto(p, pp, G) +
      '<h4>Cursos asignados</h4>' + cursos +
      '<h4>Inversión y apertura</h4><div class="pf-grid">' + campo('Apertura (AAAA-MM)', 's.apertura', p.apertura, 'mes') + campo('Inversión inicial', 's.inversion', p.inversion, 'pesos', 'Sin capital de trabajo') + campo('Sede nueva', 's.nueva', p.nueva, 'bool') + campo('Evaluar como inversión', 's.evaluar', p.evaluar, 'bool') + '</div>' +
      '<div class="pf-grid">' + campo('Nota o decisión', 's.nota', p.nota, 'textarea') + '</div>' +
      '<div class="row-actions"><button class="btn ghost" id="preset">Restablecer sede a valores iniciales</button><button class="btn" id="paplicar">Aplicar cambios</button></div><div id="perr"></div></div>' +
      '<div><div class="card" id="pgen"><h3>Parámetros generales</h3><div class="pf-grid one">' + campo('Franjas por salón', 'g.franjasSalon', G.franjasSalon, 'int') + campo('Cupo por grupo', 'g.cupo', G.cupo, 'int') + campo('Tope de ocupación', 'g.topeOcupacion', G.topeOcupacion, 'pct') +
      campo('Incremento de precio 2027', 'g.incPrecio', G.incPrecio, 'pct2', 'Efectivo, aplicado en cuotas') + campo('Incremento del plan base', 'g.incPrecioBase', G.incPrecioBase, 'pct2') + campo('Meses de rampa', 'g.mesesRampa', G.mesesRampa, 'int', 'Meses para que los activos lleguen a la nueva ocupación') +
      campo('Tasa de oportunidad (CDT)', 'g.tasaDescuento', G.tasaDescuento, 'pct') + campo('Meses de capital de trabajo', 'g.mesesCapitalTrabajo', G.mesesCapitalTrabajo, 'int') + campo('Ocupación para expandir', 'g.ocupExpansion', G.ocupExpansion, 'pct') + campo('Meses de maduración', 'g.mesesMaduracion', G.mesesMaduracion, 'int') +
      campo('Plazo máximo en pérdida (meses)', 'g.plazoMaxPerdida', G.plazoMaxPerdida, 'int') + campo('Horizonte de evaluación (meses)', 'g.horizonteMeses', G.horizonteMeses, 'int') + campo('Inversión de referencia sede nueva', 'g.inversionNuevaSede', G.inversionNuevaSede, 'pesos') + campo('Corte de datos operativos', 'g.corteOperativo', G.corteOperativo, 'mes') +
      campo('Carga prestacional de nómina', 'g.cargaPrestacional', G.cargaPrestacional == null ? 0.3835 : G.cargaPrestacional, 'pct2', 'Pensión 12%, ARL 0,522%, caja 4%, cesantías 8,33%, intereses 1%, prima 8,33%, vacaciones 4,17%. Salud, SENA e ICBF exonerados (art. 114-1 E.T.). Validar con el contador.') +
      campo('Auxilio de transporte mensual 2027', 'g.auxilioTransporte', G.auxilioTransporte == null ? 294254 : G.auxilioTransporte, 'pesos', '2027: $294.254 (acuerdo tripartito del 15-dic-2026, +18,13%; pendiente el decreto). 2026: $249.095.') + '</div>' +
      '<div class="row-actions"><button class="btn" id="pgaplicar">Aplicar generales</button></div><div id="pgerr"></div></div>' +
      (PR.cursosInfo ? '<div class="card" id="pcur" style="margin-top:20px"><h3>Cursos: precio y duración</h3><p class="note" style="margin:0 0 10px">Se usan para estimar el peso de cada curso en los ingresos.</p><div class="tw"><table class="t mini-t"><tr><th>Curso</th><th>Precio lista</th><th>Duración (meses)</th><th>Cupo</th></tr>' +
        C.CURSOS.map(([c, n]) => { const x = PR.cursosInfo[c] || {}; return '<tr><td>' + n + '</td><td><input data-p="i.' + c + '.precio" data-t="pesos" value="' + esc(fmtIn(x.precio, 'pesos')) + '" style="max-width:120px"></td><td><input data-p="i.' + c + '.duracion" data-t="num" value="' + (x.duracion || '') + '"></td><td><input data-p="i.' + c + '.cupo" data-t="int" value="' + (x.cupo || '') + '"></td></tr>'; }).join('') +
        '</table></div><div class="row-actions"><button class="btn" id="pcaplicar">Aplicar cursos</button></div><div id="pcerr"></div></div>' : '') +
      '</div></div></section>' +
      '<section class="section"><p class="eyebrow">Resumen</p><h2>Parámetros de las 24 sedes</h2><div class="divider"></div><div class="card" style="padding:0"><div class="tw"><table class="t compact"><tr><th>Sede</th><th>Salones hoy / 2027 / posibles</th><th>Grupos</th><th>Estudiantes</th><th>Ocupación 2027</th><th>Kit</th><th>Incremento</th><th>Fijos/mes</th><th>Utilidad base</th><th>Utilidad vigente</th></tr>' + resumen + '</table></div></div></section></main>' + footer());
    activarShell(false);
    { const act = document.querySelector('[data-psede-nav].on'); if (act) act.scrollIntoView({ block: 'center' }); window.scrollTo(0, 0); }
    $('#pvolver2').onclick = e => { e.preventDefault(); render(); window.scrollTo(0, 0); };
    document.querySelectorAll('[data-psede-nav]').forEach(a => a.onclick = e => { e.preventDefault(); S.psede = a.dataset.psedeNav; renderParams(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('#pvolver').onclick = () => { render(); window.scrollTo(0, 0); };
    $('#psel').onchange = e => { S.psede = e.target.value; renderParams(); };
    document.querySelectorAll('tr[data-psede]').forEach(tr => tr.onclick = () => { S.psede = tr.dataset.psede; renderParams(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    const aplicar = (root, errEl) => {
      const errs = leerCampos(root);
      if (errs.length) { $(errEl).innerHTML = '<p class="down">' + errs.map(esc).join('<br>') + '</p>'; return; }
      C.recalcular(S.ds); persistir(true); renderParams(); toast(S.db.ok ? 'Cambios aplicados y guardados.' : 'Cambios aplicados solo en este navegador: falta conectar la base de datos.', 4000);
    };
    $('#paplicar').onclick = () => aplicar($('#pform'), '#perr');
    const nominaCambio = fn => {
      const errs = leerCampos($('#pform'));
      if (errs.length) { $('#perr').innerHTML = '<p class="down">' + errs.map(esc).join('<br>') + '</p>'; return; }
      const q = S.ds.params.sedes[S.psede]; q.nomina = Array.isArray(q.nomina) ? q.nomina : []; fn(q.nomina);
      C.recalcular(S.ds); persistir(true); const y = scrollY; renderParams(); scrollTo(0, y);
    };
    $('#nagregar').onclick = () => nominaCambio(n => n.push({ cargo: '', nombre: '', tipo: 'nomina', salario: 0, auxilio: false }));
    document.querySelectorAll('[data-nquitar]').forEach(b => b.onclick = () => nominaCambio(n => n.splice(+b.dataset.nquitar, 1)));
    $('#pgaplicar').onclick = () => aplicar($('#pgen'), '#pgerr');
    if ($('#pcaplicar')) $('#pcaplicar').onclick = () => aplicar($('#pcur'), '#pcerr');
    $('#preset').onclick = () => {
      const ini = S.ds.paramsInicial && S.ds.paramsInicial.sedes[s];
      if (!ini) { toast('No hay valores iniciales guardados para esta sede.'); return; }
      S.ds.params.sedes[s] = JSON.parse(JSON.stringify(ini)); C.recalcular(S.ds); persistir(true); renderParams(); toast('Se restablecieron los valores iniciales de ' + s + '.');
    };
    $('#pguardar').onclick = guardarParams;
    pintarChip();
  }
  function listaPresupuesto(p, pp, G) {
    const nom = Array.isArray(p.nomina) ? p.nomina : [], activa = C.nominaActiva(p);
    const costoN = nom.reduce((a, x) => a + C.costoPersona(G, x), 0);
    const val = k => k === 'personal' && activa ? costoN : (+p.presupuesto[k] || 0);
    const difP = (v, b) => { const d = v - (b || 0); return Math.abs(d) < 1 ? '<span style="color:#6B7C93">igual</span>' : '<span class="' + (d <= 0 ? 'up' : 'down') + '">' + (d > 0 ? '+' : '−') + fPesos(Math.abs(d)) + '</span>'; };
    const filas = C.LINEAS_FIJAS.map(([k, t]) => '<tr><td>' + t + (k === 'personal' ? '<div class="mini">' + (activa ? nom.length + ' personas · suma de la nómina' : 'Valor global · desglóselo en la nómina de abajo') + '</div>' : '') + '</td><td>' + fPesos(pp[k]) + '</td><td>' +
      (k === 'personal' && activa ? '<b>' + fPesos(costoN) + '</b>' : '<input type="text" inputmode="decimal" class="pl-in" data-p="s.presupuesto.' + k + '" data-t="pesos" data-n="' + esc(t) + '" value="' + esc(fmtIn(p.presupuesto[k], 'pesos')) + '">') + '</td><td>' + difP(val(k), pp[k]) + '</td></tr>').join('');
    const tot = C.LINEAS_FIJAS.reduce((a, [k]) => a + val(k), 0), totP = C.LINEAS_FIJAS.reduce((a, [k]) => a + (+pp[k] || 0), 0);
    const tLista = '<div class="tw"><table class="t compact pl-t"><tr><th>Línea de gasto mensual</th><th>Plan 2027</th><th>Presupuesto vigente</th><th>Diferencia</th></tr>' + filas +
      '<tr class="tot"><td>Total gastos fijos al mes</td><td>' + fPesos(totP) + '</td><td>' + fPesos(tot) + '</td><td>' + difP(tot, totP).replace('class="up"', 'style="color:#7CE3A1"').replace('class="down"', 'style="color:#FF8A8A"') + '</td></tr></table></div>';
    const fNom = nom.map((x, i) => '<tr><td class="pl-per"><input type="text" class="pl-in tx" data-p="s.nomina.' + i + '.cargo" data-t="text" data-n="cargo" value="' + esc(x.cargo || '') + '" placeholder="Cargo">' +
      '<input type="text" class="pl-in tx pl-nombre" data-p="s.nomina.' + i + '.nombre" data-t="text" data-n="nombre" value="' + esc(x.nombre || '') + '" placeholder="Nombre (opcional)"></td>' +
      '<td><select class="pl-in" data-p="s.nomina.' + i + '.tipo" data-t="text"><option value="nomina"' + (x.tipo !== 'servicios' ? ' selected' : '') + '>Nómina</option><option value="servicios"' + (x.tipo === 'servicios' ? ' selected' : '') + '>Servicios</option></select></td>' +
      '<td><input type="text" inputmode="decimal" class="pl-in" data-p="s.nomina.' + i + '.salario" data-t="pesos" data-n="salario de la fila ' + (i + 1) + '" value="' + esc(fmtIn(x.salario, 'pesos')) + '"></td>' +
      '<td style="text-align:center"><input type="checkbox" class="chk" data-p="s.nomina.' + i + '.auxilio" data-t="bool"' + (x.auxilio ? ' checked' : '') + (x.tipo === 'servicios' ? ' disabled' : '') + '></td>' +
      '<td><b>' + fPesos(C.costoPersona(G, x)) + '</b></td><td><button class="btn ghost small" type="button" data-nquitar="' + i + '" title="Quitar a esta persona" aria-label="Quitar">×</button></td></tr>').join('');
    const tNom = '<details class="sim-det pl-nom" open><summary>Nómina de la sede · ' + nom.length + (nom.length === 1 ? ' persona' : ' personas') + (activa ? ' · ' + fPesos(costoN) + ' al mes' : '') + '</summary><div class="sim-det-b">' +
      (nom.length ? '<div class="tw"><table class="t compact pl-t"><tr><th>Cargo y nombre</th><th>Tipo</th><th>Salario u honorario</th><th>Aux. transp.</th><th>Costo mensual</th><th></th></tr>' + fNom + '</table></div>' : '<p class="note" style="margin:0 0 10px">Aún no hay personas registradas: el personal de sede usa el valor global de la lista. Al registrar la primera persona con salario, el personal pasa a ser la suma de la nómina.</p>') +
      '<div class="row-actions" style="justify-content:flex-start;margin-top:12px"><button class="btn ghost small" type="button" id="nagregar">Agregar persona</button></div>' +
      '<p class="note">Costo de un empleado = salario × (1 + carga prestacional de ' + fP2(G.cargaPrestacional == null ? 0.3835 : G.cargaPrestacional) + ') + auxilio de transporte (' + fPesos(G.auxilioTransporte == null ? 294254 : G.auxilioTransporte) + ', con 17,66% de prestaciones) si devenga hasta dos salarios mínimos. Prestación de servicios = honorario. Ambos valores se ajustan en Parámetros generales.</p></div></details>';
    return tLista + tNom;
  }
  async function guardarParams() {
    await descargarRespaldo();
    const m = modal('<h3>Respaldo descargado</h3><p class="muted">Se descargó <b>dataset.json</b> cifrado con todos los datos y parámetros actuales. ' + (S.db.ok ? 'No hace falta subirlo: los cambios ya se guardan solos en la base de datos. Consérvelo como copia de seguridad.' : 'Como la base de datos no está conectada, para que todos lo vean:</p>' + pasosPublicar + '<p>') + '</p><div class="row-actions"><button class="btn" id="mok">Entendido</button></div>');
    $('#mok', m).onclick = () => m.remove();
    if ($('.aviso')) $('.aviso').remove();
  }

  function footer() {
    const reales = C.mesesReales(S.ds);
    return '<footer><div class="foot-in"><div>' + logo(true) + '<small>Tablero preparado por Daniel Financiero · DiCi para Eleganza Academia (CEINDER S.A.S.).</small>' +
      '<small>Datos reales: ' + (reales.length ? reales.map(k => nombreMes(k)).join(', ') : 'sin informes cargados') + '. Plan: Plan Financiero ' + (S.ds.plan ? S.ds.plan.anio : '') + '.</small></div>' +
      '<div class="claim">Di que sí — <span>con criterio.</span></div></div></footer>';
  }

  // ------------------------------------------------------------ simulador de escenarios 2027
  const simCache = new Map();
  function simCorrer(p) {
    const k = JSON.stringify(p); let r = simCache.get(k);
    if (!r) { r = C.simular(S.ds.sim.base, p); simCache.set(k, r); if (simCache.size > 60) simCache.delete(simCache.keys().next().value); }
    return r;
  }
  function simSembrar(D) {
    const propios = (D.escenarios || []).filter(e => !e.bloqueado);
    D.escenarios = C.SIM_PLANTILLAS.map(([id, nombre]) => ({ id, nombre, bloqueado: true, p: C.simPlantilla(D.base, id) })).concat(propios);
  }
  function B_sedesFix(B, p) {
    if (!p || !p.sedes) return;
    B.sedes.forEach(x => { const q = p.sedes[x.n]; if (q && q.oc != null && q.salones && x.salones && q.salones !== x.salones) q.oc = q.oc * x.salones / q.salones; });
  }
  function simEstado() {
    const D = S.ds && S.ds.sim; if (!D || !D.base) return null;
    if ((D.v || 1) < 2 && D.escenarios) // v2: la ocupación objetivo pasa a ser sobre los salones del plan; se conserva el volumen de cada escenario propio
      D.escenarios.forEach(e => { if (!e.bloqueado) B_sedesFix(D.base, e.p); });
    if (!D.escenarios || D.v !== C.SIM_VERSION || C.SIM_PLANTILLAS.some(([id]) => !D.escenarios.find(e => e.id === id))) { simSembrar(D); D.v = C.SIM_VERSION; }
    if (!D.escenarios.find(e => e.id === D.activo)) D.activo = (D.escenarios.find(e => !e.bloqueado) || D.escenarios.find(e => e.id === 'acordado') || D.escenarios[0]).id;
    if (!D.escenarios.find(e => e.id === D.comparar)) D.comparar = 'base';
    return D;
  }
  const getPath = (o, path) => path.split('.').reduce((a, k) => a == null ? undefined : a[k], o);
  function setPath(o, path, v) { const ks = path.split('.'); for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]] = o[ks[i]] || {}; o[ks[ks.length - 1]] = v; }
  const fPes = v => v == null || isNaN(v) ? '—' : '$' + nf0.format(Math.round(v));
  const fMn = v => v == null || isNaN(v) ? '—' : (v < 0 ? '−' : '') + nf1.format(Math.abs(v) / 1e6);
  const dif = (a, b, bueno, fmt) => { // diferencia con signo y color
    if (a == null || b == null) return '—'; const d = a - b; if (Math.abs(d) < 1e-9 || (fmt !== fP && fmt !== fN && Math.abs(d) < 5e4) || (fmt === fN && Math.abs(d) < 0.5)) return '<span style="color:#6B7C93">sin cambio</span>';
    const ok = (bueno === 'menos' ? -d : d) >= 0;
    return '<span class="' + (ok ? 'up' : 'down') + '">' + (fmt === fP ? fPP(d) : fmt === fN ? (d >= 0 ? '+' : '−') + fN(Math.abs(d)) : (d >= 0 ? '+' : '−') + fM(Math.abs(d)).replace('−', '')) + '</span>';
  };

  function renderSim() {
    const D = simEstado();
    if (!D) return renderSimCarga();
    history.replaceState(null, '', '#simulador');
    const E = D.escenarios.find(e => e.id === D.activo), Cmp = D.escenarios.find(e => e.id === D.comparar);
    const B = D.base, bloq = !!E.bloqueado, dis = bloq ? ' disabled' : '';
    const R = simCorrer(E.p), RC = simCorrer(Cmp.p);
    const sel = S.simSede && S.simSede !== 'Todas' ? S.simSede : 'Todas', emp = sel === 'Todas';
    const pick = r => emp ? { A: r.anual, M: r.mensual } : r.sedes.find(s => s.n === sel);
    const X = pick(R), Y = pick(RC), A = X.A, AC = Y.A;
    const quien = emp ? 'la empresa' : sel;
    // campos
    const inp = (path, t, cls, def) => {
      let v = getPath(E.p, path); if (v == null) v = def; let txt = '';
      if (t === 'bool') return '<input type="checkbox" class="chk" data-sp="' + esc(path) + '" data-t="bool"' + (v ? ' checked' : '') + dis + '>';
      if (v != null) txt = t === 'mult' ? nf1.format((v - 1) * 100).replace(/,0$/, '') : t === 'pct' || t === 'pctn' ? nf1.format(v * 100).replace(/,0$/, '') : t === 'pesos' ? nf0.format(Math.round(v)) : String(v);
      return '<input type="text" inputmode="decimal" class="sim-in' + (cls ? ' ' + cls : '') + '" data-sp="' + esc(path) + '" data-t="' + t + '" value="' + esc(txt) + '"' + dis + '>';
    };
    const lab = (t, html, ayuda) => '<label class="sim-f"><span>' + t + '</span>' + html + (ayuda ? '<small>' + ayuda + '</small>' : '') + '</label>';

    // ---- narrativa
    const dU = A.uai - AC.uai;
    const efectos = [['más ingresos', 'menos ingresos', A.ing - AC.ing], ['menos costo variable', 'más costo variable', -(A.cv - AC.cv)], ['menos gastos fijos', 'más gastos fijos', -(A.fij - AC.fij)],
      ['menos pauta', 'más pauta', -(A.pau - AC.pau)], ['menos corporativo y financiero', 'más corporativo y financiero', -(A.corp + A.fin - AC.corp - AC.fin)], ['menos bonificaciones e impuestos', 'más bonificaciones e impuestos', -(A.bon - AC.bon)]]
      .filter(x => Math.abs(x[2]) >= 1e6).sort((a, b) => Math.abs(b[2]) - Math.abs(a[2])).slice(0, 3).map(x => (x[2] >= 0 ? x[0] : x[1]) + ' (' + fM(Math.abs(x[2])) + ')');
    let narr = 'Con este escenario ' + esc(quien) + ' cierra ' + B.anio + ' con ingresos de <b>' + fM(A.ing) + '</b>, margen de contribución de <b>' + fP(A.mcP) + '</b> y utilidad antes de impuestos de <b>' + fM(A.uai) + '</b>, ' + fP(A.uaiP) + ' de las ventas. ';
    if (E.id !== Cmp.id) narr += 'Frente a «' + esc(Cmp.nombre) + '» la utilidad ' + (Math.abs(dU) < 5e5 ? 'no cambia' : (dU > 0 ? 'sube ' : 'baja ') + fM(Math.abs(dU))) + (efectos.length && Math.abs(dU) >= 5e5 ? ': ' + efectos.join(', ') + '. ' : '. ');
    narr += 'El punto de equilibrio queda en ' + fM(A.pe) + ' de ventas al mes y el margen de seguridad en ' + fP(A.ms) + (A.ms != null && A.ms < 0 ? ': las ventas no alcanzan a cubrir los gastos. ' : A.ms != null && A.ms < 0.05 ? ', un colchón estrecho para absorber un mes malo. ' : '. ');
    if (emp) narr += (A.sedesPerdida ? A.sedesPerdida + ' de 24 sedes terminan el año en pérdida. ' : 'Las 24 sedes terminan el año con utilidad. ') +
      (A.cajaMin < 0 ? 'La caja operativa llega a su punto más bajo en ' + C.MESES[A.mesCajaMin] + ' con ' + fM(A.cajaMin) + ': ese es el capital de trabajo que hay que tener disponible al arrancar el año.' : 'La caja operativa no queda negativa en ningún mes del año.');

    // ---- KPIs
    const card = (l, v, cap, neg) => '<div class="kpi"><div class="lab">' + l + '</div><div class="val' + (neg ? ' neg' : '') + '">' + v + '</div><div class="cap">' + cap + '</div></div>';
    const refT = esc(Cmp.nombre) + ': ';
    const kp = '<div class="kpis">' + card('Ingresos ' + B.anio, fM(A.ing), refT + fM(AC.ing) + ' · ' + dif(A.ing, AC.ing)) +
      card('Margen de contribución', fP(A.mcP), refT + fP(AC.mcP) + ' · ' + dif(A.mcP, AC.mcP, null, fP)) +
      card('Utilidad antes de impuestos', fM(A.uai), refT + fM(AC.uai) + ' · ' + dif(A.uai, AC.uai), A.uai < 0) +
      card('Margen antes de impuestos', fP(A.uaiP), refT + fP(AC.uaiP) + ' · ' + dif(A.uaiP, AC.uaiP, null, fP), A.uaiP < 0) +
      card('Punto de equilibrio mensual', fM(A.pe), refT + fM(AC.pe) + ' · ' + dif(A.pe, AC.pe, 'menos')) +
      card('Margen de seguridad', fP(A.ms), refT + fP(AC.ms) + ' · ' + dif(A.ms, AC.ms, null, fP), A.ms < 0) +
      (emp ? '' : card('Nuevos inscritos', fN(A.nue), refT + fN(AC.nue) + ' · ' + dif(A.nue, AC.nue, null, fN))) +
      (emp ? card('Sedes con pérdida', A.sedesPerdida + ' de 24', refT + AC.sedesPerdida) + card('Caja más baja del año', fM(A.cajaMin), C.MESES[A.mesCajaMin] + ' · cierre del año ' + fM(A.cajaFin), A.cajaMin < 0)
        : card('Pauta / ingresos', fP(A.pauP), refT + fP(AC.pauP) + ' · ' + dif(A.pauP, AC.pauP, 'menos', fP))) + '</div>';

    // ---- resultado anual
    const filasRes = [['Ingresos', x => x.ing, fM, 'sub'], ['Kit de los nuevos inscritos', x => x.cvKit, fM, 'det', 'menos'], ['Uniforme, cartilla, insumos y diploma', x => x.cvIns + x.cvDip, fM, 'det', 'menos'],
      ['Docentes', x => x.cvDoc, fM, 'det', 'menos'], ['Costo variable directo', x => x.cv, fM, '', 'menos'], ['Bonificaciones e impuestos', x => x.bon, fM, '', 'menos'],
      ['Margen de contribución', x => x.mc, fM, 'sub'], ['Margen de contribución %', x => x.mcP, fP, 'det'], ['Gastos fijos de sede', x => x.fij, fM, '', 'menos'],
      ['Pauta y mercadeo', x => x.pau, fM, '', 'menos'], ['Corporativo asignado', x => x.corp, fM, '', 'menos'], ['Gastos financieros', x => x.fin, fM, '', 'menos'],
      ['Utilidad antes de impuestos', x => x.uai, fM, 'tot'], ['Margen antes de impuestos', x => x.uaiP, fP, 'det'], ['Punto de equilibrio mensual', x => x.pe, fM, '', 'menos'],
      ['Margen de seguridad', x => x.ms, fP, ''], ['Nuevos inscritos', x => x.nue, fN, ''], ['Estudiantes activos (promedio)', x => x.act, fN, ''], ['Grupos activos (promedio)', x => x.ga, fN, '']];
    const tRes = '<table class="t compact"><tr><th>' + B.anio + ' · ' + esc(emp ? 'empresa' : sel) + '</th><th>' + esc(E.nombre) + '</th><th>' + esc(Cmp.nombre) + '</th><th>Diferencia</th></tr>' +
      filasRes.map(([t, f, fmt, cls, bueno]) => '<tr class="' + cls + '"><td>' + t + '</td><td class="' + (fmt === fM && f(A) < 0 ? 'neg' : '') + '">' + fmt(f(A)) + '</td><td>' + fmt(f(AC)) + '</td><td>' + dif(f(A), f(AC), bueno, fmt === fM ? null : fmt) + '</td></tr>').join('') + '</table>';
    const efx = [['Ingresos', A.ing - AC.ing], ['Costo variable', -(A.cv - AC.cv)], ['Bonificaciones e impuestos', -(A.bon - AC.bon)], ['Gastos fijos de sede', -(A.fij - AC.fij)], ['Pauta', -(A.pau - AC.pau)], ['Corporativo y financiero', -(A.corp + A.fin - AC.corp - AC.fin)]];
    const barras = (items0, cls) => { const items = items0.map(([n, v]) => [n, Math.abs(v) < 5e4 ? 0 : v]); const mx = Math.max(1, ...items.map(x => Math.abs(x[1]))); return items.map(([n, v]) => '<div class="hb"><span class="hb-n" title="' + esc(n) + '">' + esc(n) + '</span><span class="hb-t"><span class="hb-z" style="left:50%"></span><span class="hb-b ' + (v >= 0 ? 'p' : 'n') + '" style="left:' + (v >= 0 ? 50 : 50 - Math.abs(v) / mx * 50).toFixed(1) + '%;width:' + (Math.abs(v) / mx * 50).toFixed(1) + '%"></span></span><span class="hb-v ' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '+' : '−') + fMn(Math.abs(v)) + '</span></div>').join(''); };
    const puente = '<div class="hbars">' + barras(efx) + '<div class="hb hb-tot"><span class="hb-n"><b>Utilidad</b></span><span></span><span class="hb-v ' + (dU >= 0 ? 'up' : 'down') + '">' + (dU >= 0 ? '+' : '−') + fMn(Math.abs(dU)) + '</span></div></div>';

    // ---- precios
    const kDe = c => Math.round((E.p.pagos || {})[c.c] || c.K);
    const PB = (D.escenarios.find(e => e.id === 'base') || E).p; // plan base: valor de referencia bajo cada variable
    const refB = (v, f) => '<small class="ref">Base ' + (f || fPes)(v) + '</small>';
    const uBase = Object.fromEntries(B.cursos.map(c => [c.c, C.simCostosCurso(B, PB, c)]));
    const precioTot = (c, pr, K) => pr.insc + ((K || c.K) - 1) * pr.cuota;
    const pBase = D.escenarios.find(e => e.id === 'base').p.precios;
    const filasPre = B.cursos.map(c => {
      const igual = E.p.maqIgual && c.c === 'Maquillaje';
      const pr = E.p.precios[igual ? 'Manicure' : c.c] || pBase[c.c]; const tot = precioTot(c, pr, kDe(igual ? B.cursos.find(z => z.c === 'Manicure') : c)), t26 = c.p26 * c.K, tb = precioTot(c, pBase[c.c]);
      const dB = tot - tb;
      return '<tr><td>' + esc(c.c) + (igual ? '<div class="mini">Igual a Manicure</div>' : '') + '</td><td>' + (igual ? kDe(B.cursos.find(z => z.c === 'Manicure')) : inp('pagos.' + c.c, 'int', 'xs', c.K) + refB(c.K, String)) + '</td><td>' + fPes(c.p26) + '</td><td>' + (igual ? fPes(pr.insc) : inp('precios.' + c.c + '.insc', 'pesos', 'w') + refB(pBase[c.c].insc)) + '</td><td>' + (igual ? fPes(pr.cuota) : inp('precios.' + c.c + '.cuota', 'pesos', 'w') + refB(pBase[c.c].cuota)) + '</td><td><b>' + fPes(tot) + '</b></td><td>' + fP2(tot / t26 - 1) + '</td><td>' + (Math.abs(dB) < 1 ? '<span style="color:#6B7C93">igual</span>' : '<span class="' + (dB >= 0 ? 'up' : 'down') + '">' + (dB >= 0 ? '+' : '−') + fPes(Math.abs(dB)) + '</span>') + '</td></tr>';
    }).join('');
    const uCur = B.cursos.map(c => [c, C.simCostosCurso(B, E.p, c)]), conCat = uCur.every(([, u]) => u.categorias);
    const colsCos = conCat ? [['uniforme', 'Uniforme'], ['kit', 'Kit'], ['cartilla', 'Cartilla'], ['insumos', 'Insumos profesor']] : [['kit', 'Kit']];
    const tCos = '<table class="t compact sim-t"><tr><th>Curso · $ ' + B.anio + '</th>' + colsCos.map(([, t]) => '<th>' + t + ' por inscrito</th>').join('') + '<th>Costo por inscrito</th><th>Diploma por graduado</th><th>Docente por grupo al mes</th></tr>' +
      uCur.map(([c, u]) => '<tr><td>' + esc(c.c) + '</td>' + colsCos.map(([k]) => '<td>' + inp('costos.' + c.c + '.' + k, 'pesos', 'w', u[k]) + refB(uBase[c.c][k]) + '</td>').join('') + '<td><b>' + fPes(u.porInscrito) + '</b>' + refB(uBase[c.c].porInscrito) + '</td><td>' + inp('costos.' + c.c + '.diploma', 'pesos', 'w', u.diploma) + refB(uBase[c.c].diploma) + '</td><td>' + inp('costos.' + c.c + '.docente', 'pesos', 'w', u.docente) + refB(uBase[c.c].docente) + '</td></tr>').join('') + '</table>';
    const detCos = simDet('costos', 'Costos por estudiante y por grupo ' + B.anio, '<p class="note" style="margin:0 0 10px">Valores ' + B.anio + ' con el incremento de insumos y salarios de la sección siguiente. Al escribir un valor, ese costo queda fijo y deja de seguir el incremento. Aplican a todas las sedes, salvo los costos propios que se definan en el Simulador por sede.' + (conCat ? '' : ' Para editar uniforme, cartilla e insumos por separado, vuelva a cargar el Excel del plan desde el menú lateral.') + '</p><div class="tw">' + tCos + '</div>', false);
    const secPre = '<section class="section" id="sv-pre"><p class="eyebrow">Variables · 01</p><h2>Precios ' + B.anio + '</h2><div class="divider"></div>' +
      '<p class="lead">El precio de cada curso es la inscripción más las cuotas, con pagos cada 28 días. Solo cambia el precio de los grupos que inician en ' + B.anio + '; los estudiantes que ya están estudiando terminan con el precio 2026. Las sedes marcadas «Sin aumento» en Ajustes por sede cobran el precio 2026 aunque aquí se suba.</p>' +
      '<div class="card">' + (bloq ? '<p class="note" style="margin:0 0 12px">Descuento promedio: ' + fP(E.p.desc) + ' · Maquillaje al precio de los demás cursos: ' + (E.p.maqIgual ? 'sí' : 'no') + '</p>'
        : '<div class="sim-ctrl">' + lab('Aumento en la inscripción (%)', '<input type="text" inputmode="decimal" class="sim-in" id="qinsc" value="0">') + lab('Aumento en las cuotas (%)', '<input type="text" inputmode="decimal" class="sim-in" id="qcuota" value="5">') +
        '<button class="btn small" id="qaplicar">Aplicar a todos los cursos</button><span class="sim-sep"></span>' + lab('Descuento promedio (%)', inp('desc', 'pct')) + '<label class="sim-f sim-chk">' + inp('maqIgual', 'bool') + '<span>Maquillaje al precio de los demás cursos</span></label></div>') +
      '<div class="tw"><table class="t compact sim-t"><tr><th>Curso</th><th>N.º de pagos</th><th>Pago 2026</th><th>Inscripción ' + B.anio + '</th><th>Cuota ' + B.anio + '</th><th>Precio total</th><th>Aumento vs 2026</th><th>Vs plan base</th></tr>' + filasPre + '</table></div>' +
      '<p class="note">N.º de pagos incluye la inscripción. Cambiarlo no cambia la duración del curso: el estudiante paga más o menos cuotas en el mismo tiempo, y el ingreso del curso se reparte en sus meses de estudio.</p>' + detCos + '</div></section>';

    // ---- volumen y costos generales
    const pp = x => fP(x);
    const secVol = '<section class="section" id="sv-vol"><p class="eyebrow">Variables · 02</p><h2>Volumen, retención y costos generales</h2><div class="divider"></div>' +
      '<div class="grid g2"><div class="card"><h3>Volumen y retención</h3><div class="sim-grid">' +
      lab('Inscritos por grupo (variación %)', inp('llen', 'mult'), 'Llenado de los grupos nuevos: 5 = 5% más inscritos por grupo') +
      lab('Deserción (variación %)', inp('des', 'mult'), 'Sobre la deserción de cada sede: −10 = una décima parte menos') + '</div>' +
      (bloq ? '' : '<h4 class="sim-h4">Ocupación de las 24 sedes</h4><div class="sim-ctrl"><button class="btn ghost small" data-oc="base">Ocupación del plan base</button><button class="btn ghost small" data-oc="aj">Ajustada en sedes críticas</button>' +
        lab('Sumar puntos a todas', '<input type="text" inputmode="decimal" class="sim-in xs" id="qpp" value="2">') + '<button class="btn ghost small" id="qppok">Sumar</button></div>') +
      '<p class="note">La ocupación objetivo de cada sede se edita en Ajustes por sede. Escala los grupos e inscritos que se abren desde diciembre (y con ellos ingresos, docentes, kits y pauta); los estudiantes actuales no cambian.</p></div>' +
      '<div class="card"><h3>Costos, gastos e incrementos</h3><div class="sim-grid">' +
      lab('Incremento salarial y docentes (%)', inp('incS', 'pctn'), 'Plan: ' + pp(B.sup.incS)) + lab('IPC de arriendos y fijos (%)', inp('ipc', 'pctn'), 'Plan: ' + pp(B.sup.ipc)) +
      lab('Incremento de kits e insumos (%)', inp('incI', 'pctn'), 'Plan: ' + pp(B.sup.incI)) + lab('Costo de pauta por inscrito (variación %)', inp('cacVar', 'pctn'), 'Sobre el CAC de cada sede') +
      lab('Bonificaciones comerciales (% ventas)', inp('bon', 'pct'), 'Plan: ' + fP2(B.sup.bon)) + lab('Impuestos sobre ventas (%)', inp('imp', 'pct'), 'Plan: ' + fP2(B.sup.imp)) +
      lab('Corporativo mensual 2026 ($)', inp('corp', 'pesos', 'w'), 'Se le suma el IPC') + lab('Gastos financieros mensuales ($)', inp('fin', 'pesos', 'w')) +
      lab('Caja al 1 de enero ($)', inp('caja', 'pesos', 'w'), 'Para la caja mes a mes') + '</div></div></div></section>';

    // ---- simulador de una sede
    const una = !emp ? sel : S.simUna && B.sedes.find(x => x.n === S.simUna) ? S.simUna : (B.sedes.find(x => x.critica) || B.sedes[0]).n;
    const xU = B.sedes.find(x => x.n === una), qU = E.p.sedes[una] || {}, rU = R.sedes.find(x => x.n === una), cU = RC.sedes.find(x => x.n === una), aU = rU.A, acU = cU.A;
    const escFx = k => k === 'personal' ? (1 + E.p.incS) / (1 + B.sup.incS) : k === 'iva' ? 1 : (1 + E.p.ipc) / (1 + B.sup.ipc);
    const nomFx = Object.fromEntries(C.LINEAS_FIJAS);
    const ocU = qU.oc == null ? xU.ocBase : qU.oc, salU = qU.salones || xU.salones;
    const gVol = '<div class="sim-grid">' + lab('Ocupación objetivo (%)', inp('sedes.' + una + '.oc', 'pct'), 'Sobre los salones ' + B.anio + ' · plan base: ' + fP(xU.ocBase) + (xU.critica ? ' · ajustada: ' + fP(xU.ocAj) : '')) +
      lab('Salones ' + B.anio, inp('sedes.' + una + '.salones', 'int'), 'Hoy: ' + xU.salones + (salU !== xU.salones ? ' · equivale a ' + fP(xU.salones ? ocU * salU / xU.salones : 0) + ' sobre los salones de hoy' : '')) +
      '<label class="sim-f sim-chk">' + inp('sedes.' + una + '.congelar', 'bool') + '<span>Sin aumento de precio (cobra el precio 2026)</span></label></div>' +
      '<dl class="kv" style="margin-top:12px"><dt>Nuevos inscritos ' + B.anio + '</dt><dd>' + fN(aU.nue) + ' · ' + fN(aU.nue / 12) + ' al mes</dd><dt>Estudiantes activos</dt><dd>' + fN(aU.act) + ' en promedio · ' + fN(aU.ga) + ' grupos</dd><dt>Ingresos</dt><dd>' + fM(aU.ing) + ' · ' + dif(aU.ing, acU.ing) + '</dd></dl>';
    const ajU = qU.cvAj || {}, propiosU = (qU.costos && Object.keys(qU.costos).length) || Object.values(ajU).some(v => v) || qU.bonImp != null;
    const tasaG = E.p.bon + E.p.imp;
    const gVar = '<label class="sim-f sim-chk">' + inp('sedes.' + una + '.kit', 'bool') + '<span>Entrega kit a los nuevos inscritos</span></label>' +
      '<div class="tw"><table class="t compact sim-t" style="margin-top:10px"><tr><th>Costo variable ' + B.anio + '</th><th>Ajuste en la sede (%)</th><th>Año</th><th>% ventas</th><th>Vs ' + esc(Cmp.nombre) + '</th></tr>' +
      [['Kit', 'cvKit', 'kit'], ['Uniforme, cartilla e insumos', 'cvIns', 'ins'], ['Docentes', 'cvDoc', 'doc'], ['Diplomas', 'cvDip', 'dip']].map(([t, k, a]) =>
        '<tr><td>' + t + '</td><td>' + inp('sedes.' + una + '.cvAj.' + a, 'pctn', 'xs', 0) + '</td><td>' + fM(aU[k]) + '</td><td>' + fP(aU.ing ? aU[k] / aU.ing : 0) + '</td><td>' + dif(aU[k], acU[k], 'menos') + '</td></tr>').join('') +
      '<tr><td>Bonificaciones e impuestos</td><td>' + inp('sedes.' + una + '.bonImp', 'pct', 'xs', tasaG) + ' <small class="muted">% ventas</small></td><td>' + fM(aU.bon) + '</td><td>' + fP(aU.ing ? aU.bon / aU.ing : 0) + '</td><td>' + dif(aU.bon, acU.bon, 'menos') + '</td></tr>' +
      '<tr class="tot"><td>Total</td><td></td><td>' + fM(aU.cv + aU.bon) + '</td><td>' + fP(aU.ing ? (aU.cv + aU.bon) / aU.ing : 0) + '</td><td>' + dif(aU.cv + aU.bon, acU.cv + acU.bon, 'menos') + '</td></tr></table></div>';
    const uCurU = B.cursos.map(c => [c, C.simCostosCurso(B, E.p, c, qU), C.simCostosCurso(B, E.p, c)]);
    const colsU = conCat ? [['uniforme', 'Uniforme'], ['kit', 'Kit'], ['cartilla', 'Cartilla'], ['insumos', 'Insumos profesor']] : [['kit', 'Kit']];
    const tCosU = '<table class="t compact sim-t"><tr><th>Curso · $ ' + B.anio + '</th>' + colsU.map(([, t]) => '<th>' + t + ' por inscrito</th>').join('') + '<th>Costo por inscrito</th><th>Diploma por graduado</th><th>Docente por grupo al mes</th></tr>' +
      uCurU.map(([c, u, g]) => { const cel = k => { const own = ((qU.costos || {})[c.c] || {})[k] != null; return '<td' + (own ? ' class="own"' : '') + '>' + inp('sedes.' + una + '.costos.' + c.c + '.' + k, 'pesos', 'w', u[k]) + refB(uBase[c.c][k]) + '</td>'; };
        return '<tr><td>' + esc(c.c) + '</td>' + colsU.map(([k]) => cel(k)).join('') + '<td><b>' + fPes(u.porInscrito) + '</b>' + (Math.abs(u.porInscrito - g.porInscrito) >= 1 ? '<br><small class="muted">general ' + fPes(g.porInscrito) + '</small>' : '') + '</td>' + cel('diploma') + cel('docente') + '</tr>'; }).join('') + '</table>';
    const gVarFull = gVar + (propiosU ? '<div class="sim-ctrl" style="margin-top:10px"><span class="note" style="margin:0">' + esc(una) + ' tiene costos variables propios.</span>' + (bloq ? '' : '<button class="btn ghost small" id="unarest">Volver a los costos generales</button>') + '</div>'
        : '<p class="note">Sin ajustes, la sede usa los costos generales de Precios ' + B.anio + '. El ajuste % sube o baja el costo de la categoría solo en esta sede (−10 = 10% menos). El costo de cada curso en esta sede se edita debajo, en Precios y costos por curso.</p>');
    // ---- precios propios de la sede
    const prU = qU.precios || {}, propiosPU = Object.keys(prU).length > 0;
    const prGen = c => { const ig = E.p.maqIgual && c.c === 'Maquillaje'; return E.p.precios[ig ? 'Manicure' : c.c] || pBase[c.c]; };
    const filasPU = B.cursos.map(c => {
      const ig = E.p.maqIgual && c.c === 'Maquillaje', ref = ig ? 'Manicure' : c.c, cRef = ig ? B.cursos.find(z => z.c === 'Manicure') : c, K = kDe(cRef), g = prGen(c), o = prU[ref] || {};
      const cong = qU.congelar && !prU[ref], p26 = cRef.p26; // «Sin aumento»: la sede cobra el pago 2026 mientras no tenga precio propio
      const insc = o.insc == null ? (cong ? p26 : g.insc) : o.insc, cuota = o.cuota == null ? (cong ? p26 : g.cuota) : o.cuota, tot = insc + (K - 1) * cuota, tg = g.insc + (K - 1) * g.cuota;
      const base = qU.congelar && !prU[ref] ? '<div class="mini">Sin aumento: cobra el precio 2026</div>' : '';
      const cel = (k, v) => '<td' + (o[k] != null ? ' class="own"' : '') + '>' + (ig ? fPes(v) : inp('sedes.' + una + '.precios.' + c.c + '.' + k, 'pesos', 'w', v) + refB(pBase[ref][k])) + '</td>';
      return '<tr><td>' + esc(c.c) + (ig ? '<div class="mini">Igual a Manicure</div>' : '') + base + '</td><td>' + K + '</td>' + cel('insc', insc) + cel('cuota', cuota) + '<td><b>' + fPes(tot) + '</b></td><td>' + fPes(tg) + '</td><td>' + (Math.abs(tot - tg) < 1 ? '<span style="color:#6B7C93">igual</span>' : '<span class="' + (tot >= tg ? 'up' : 'down') + '">' + fPP(tot / tg - 1).replace('pp', '%') + '</span>') + '</td></tr>';
    }).join('');
    const tPreU = '<table class="t compact sim-t"><tr><th>Curso</th><th>N.º de pagos</th><th>Inscripción ' + B.anio + '</th><th>Cuota ' + B.anio + '</th><th>Precio total</th><th>Precio general</th><th>Vs general</th></tr>' + filasPU + '</table>';
    const detPreU = simDet('una-pre', 'Precios en ' + esc(una), '<p class="note" style="margin:0 0 10px">Por defecto la sede cobra el precio general de Precios ' + B.anio + '. Al escribir una inscripción o una cuota aquí, ese precio queda propio de ' + esc(una) + ' (resaltado) y tiene prioridad sobre «Sin aumento». El número de pagos y el descuento son los generales. El simulador no cambia la conversión por el precio: para eso ajuste la ocupación.</p><div class="tw">' + tPreU + '</div>' +
      (propiosPU && !bloq ? '<div class="sim-ctrl" style="margin-top:10px"><button class="btn ghost small" id="unarestp">Volver a los precios generales</button></div>' : ''), propiosPU);
    const detCosU = simDet('una-cos', 'Costo por curso en ' + esc(una), '<p class="note" style="margin:0 0 10px">Por defecto la sede usa los costos generales de Precios ' + B.anio + '. Al escribir un valor aquí, ese costo queda propio de ' + esc(una) + ' (resaltado) y el ajuste % de la categoría se aplica encima.</p><div class="tw">' + tCosU + '</div>' +
      (qU.costos && Object.keys(qU.costos).length && !bloq ? '<div class="sim-ctrl" style="margin-top:10px"><button class="btn ghost small" id="unarestc">Volver a los costos generales por curso</button></div>' : ''), false);
    const cardCursosU = '<div class="card" style="margin-top:20px"><h3>Precios y costos por curso en ' + esc(una) + '</h3>' + detPreU + detCosU + '</div>';
    const gFij = '<div class="tw"><table class="t compact sim-t"><tr><th>Gasto fijo mensual</th><th>Base (plan ' + B.anio + ')</th><th>Escenario</th><th>Variación</th></tr>' +
      C.SIM_LINEAS_FIJAS.map(k => { const b0 = xU.fx[k] * escFx(k), v = rU.M[0].fx[k]; return '<tr><td>' + esc(nomFx[k] || k) + '</td><td>' + fPes(b0) + '</td><td><input type="text" inputmode="decimal" class="sim-in w" data-sp="sedes.' + esc(una) + '.red.' + k + '" data-t="fx" data-base="' + b0 + '" value="' + nf0.format(Math.round(v)) + '"' + dis + '></td><td>' + (Math.abs(v - b0) < 1 ? '<span style="color:#6B7C93">igual</span>' : '<span class="' + (v <= b0 ? 'up' : 'down') + '">' + fPP(v / b0 - 1).replace('pp', '%') + '</span>') + '</td></tr>'; }).join('') +
      '<tr class="tot"><td>Total al mes</td><td>' + fPes(C.SIM_LINEAS_FIJAS.reduce((a, k) => a + xU.fx[k] * escFx(k), 0)) + '</td><td>' + fPes(rU.fijMes) + '</td><td></td></tr></table></div><p class="note">Plan ' + B.anio + ' ya incluye el incremento salarial y el IPC del escenario.</p>';
    const gPau = '<div class="sim-grid">' + lab('Costo de pauta por inscrito (CAC ' + B.anio + ')', inp('sedes.' + una + '.cac', 'pesos', 'w'), 'Base ' + fPes(xU.cac) + ' · usado con IPC y la variación general: ' + fPes(rU.cac)) + '</div>' +
      '<dl class="kv" style="margin-top:12px"><dt>Pauta del año</dt><dd>' + fM(aU.pau) + ' · ' + fP(aU.pauP) + ' de las ventas</dd><dt>Empresa</dt><dd>' + fP(R.anual.pauP) + ' de las ventas</dd></dl>';
    const filasU = [['Ingresos', x => x.ing, 'sub'], ['Costo variable directo', x => x.cv], ['Bonificaciones e impuestos', x => x.bon], ['Margen de contribución', x => x.mc, 'sub'],
      ...C.SIM_LINEAS_FIJAS.map(k => [nomFx[k] || k, x => (x.fx ? x.fx[k] : 0), 'det']), ['Gastos fijos de sede', x => x.fij], ['Pauta', x => x.pau], ['Corporativo y financiero', x => x.corp + x.fin], ['Utilidad', x => x.uai, 'tot']];
    const anualFx = (r, k) => r.M.reduce((a, m) => a + m.fx[k], 0);
    const pyg = '<table class="t compact"><tr><th>' + esc(una) + ' · $ millones</th><th>Escenario</th><th>' + esc(Cmp.nombre) + '</th><th>Diferencia</th></tr>' +
      filasU.map(([t, f, cls]) => { const isFx = cls === 'det', k = isFx ? C.SIM_LINEAS_FIJAS.find(z => (nomFx[z] || z) === t) : null; const a = isFx ? anualFx(rU, k) : f(aU), b = isFx ? anualFx(cU, k) : f(acU);
        return '<tr class="' + (cls || '') + '"><td>' + t + '</td><td class="' + (a < 0 ? 'neg' : '') + '">' + fMn(a) + '</td><td>' + fMn(b) + '</td><td>' + dif(a, b, t === 'Ingresos' || t.startsWith('Margen') || t === 'Utilidad' ? null : 'menos') + '</td></tr>'; }).join('') +
      '<tr><td>Margen</td><td>' + fP(aU.uaiP) + '</td><td>' + fP(acU.uaiP) + '</td><td>' + dif(aU.uaiP, acU.uaiP, null, fP) + '</td></tr><tr><td>Punto de equilibrio mensual</td><td>' + fMn(aU.pe) + '</td><td>' + fMn(acU.pe) + '</td><td>' + dif(aU.pe, acU.pe, 'menos') + '</td></tr></table>';
    const secUna = '<section class="section" id="sv-una"><p class="eyebrow">Variables · 03</p><h2>Simulador por sede</h2><div class="divider"></div>' +
      '<div class="sim-ctrl psed-ctrl"><label class="sim-f"><span>Sede</span><select id="sunasel">' + B.sedes.map(x => '<option' + (x.n === una ? ' selected' : '') + '>' + esc(x.n) + '</option>').join('') + '</select></label>' +
      '<p class="sim-res">Utilidad ' + B.anio + ': <b class="' + (aU.uai < 0 ? 'down' : '') + '">' + fM(aU.uai) + '</b> · ' + fP(aU.uaiP) + ' de margen · ' + dif(aU.uai, acU.uai) + ' frente a «' + esc(Cmp.nombre) + '»</p></div>' +
      '<div class="grid g-side"><div>' + simDet('una-vol', 'Volumen y precio', gVol, true) + (emp ? simDet('una-var', 'Costos variables', gVarFull, false) : '') + simDet('una-fij', 'Gastos fijos por categoría', gFij, true) + simDet('una-pau', 'Pauta', gPau, false) + '</div>' +
      '<div class="card" style="padding:0;align-self:start"><div class="tw">' + pyg + '</div></div></div>' + (emp ? cardCursosU : '') + '</section>';

    // ---- VARIABLES PRIMERO: precios y costos variables de la empresa o de la sede seleccionada
    const copiaBtn = bloq ? '<div class="aviso info" style="margin:0 0 16px">«' + esc(E.nombre) + '» es un escenario de referencia y no se puede editar. <button class="btn small" id="scopiar2" style="margin-left:8px">Crear una copia para editar</button></div>' : '';
    const sumCV = (a, c) => '<div class="tw"><table class="t compact sim-t"><tr><th>Costo variable ' + B.anio + '</th><th>Año</th><th>% ventas</th><th>Vs ' + esc(Cmp.nombre) + '</th></tr>' +
      [['Kit', 'cvKit'], ['Uniforme, cartilla e insumos', 'cvIns'], ['Docentes', 'cvDoc'], ['Diplomas', 'cvDip'], ['Bonificaciones e impuestos', 'bon']].map(([t, k]) => '<tr><td>' + t + '</td><td>' + fM(a[k]) + '</td><td>' + fP(a.ing ? a[k] / a.ing : 0) + '</td><td>' + dif(a[k], c[k], 'menos') + '</td></tr>').join('') +
      '<tr class="tot"><td>Total</td><td>' + fM(a.cv + a.bon) + '</td><td>' + fP(a.ing ? (a.cv + a.bon) / a.ing : 0) + '</td><td>' + dif(a.cv + a.bon, c.cv + c.bon, 'menos') + '</td></tr></table></div>';
    // ocupación y volumen por curso del escenario (empresa o sede)
    const idxSel = emp ? B.sedes.map((x, i) => i) : [B.sedes.findIndex(x => x.n === sel)];
    const fpsV = (S.ds && S.ds.params && S.ds.params.generales && S.ds.params.generales.franjasSalon) || 14;
    const salV = idxSel.reduce((t, i) => { const x = B.sedes[i], q = E.p.sedes[x.n] || {}; return t + (q.salones || x.salones || 0); }, 0), frV = salV * fpsV;
    const cupoG = (S.ds && S.ds.params && S.ds.params.generales && S.ds.params.generales.cupo) || 16;
    const porC = (RR) => B.cursos.map((c, j) => idxSel.reduce((a, i) => { const z = RR.porCurso[i][j]; return { ga: a.ga + z.ga, act: a.act + z.act, nue: a.nue + z.nue, gn: a.gn + z.gn, ing: a.ing + z.ing }; }, { ga: 0, act: 0, nue: 0, gn: 0, ing: 0 }));
    const pcA = porC(R), pcC = porC(RC), ingT = pcA.reduce((a, z) => a + z.ing, 0);
    const tCur = '<div class="tw"><table class="t compact sim-t"><tr><th>Curso</th><th>Grupos nuevos ' + B.anio + '</th><th>Inscritos por grupo</th><th>Llenado del cupo</th><th>Nuevos inscritos</th><th>Grupos activos (prom.)</th><th>Ocupación de franjas</th><th>Vs ' + esc(Cmp.nombre) + '</th><th>% de ingresos</th></tr>' +
      B.cursos.map((c, j) => { const z = pcA[j], w = pcC[j], ipg = z.gn ? z.nue / z.gn : 0, oc = frV ? z.ga / frV : 0, ocw = frV ? w.ga / frV : 0;
        return '<tr><td>' + esc(c.c) + '</td><td>' + fN(z.gn) + '</td><td>' + nf1.format(ipg) + '</td><td>' + fP(ipg / (c.cupo || cupoG)) + '</td><td>' + fN(z.nue) + '</td><td>' + nf1.format(z.ga) + '</td><td><b>' + fP(oc) + '</b></td><td>' + dif(oc, ocw, null, fP) + '</td><td>' + fP(ingT ? z.ing / ingT : 0) + '</td></tr>'; }).join('') +
      (() => { const t = pcA.reduce((a, z) => ({ ga: a.ga + z.ga, nue: a.nue + z.nue, gn: a.gn + z.gn }), { ga: 0, nue: 0, gn: 0 }), tw = pcC.reduce((a, z) => a + z.ga, 0);
        return '<tr class="tot"><td>Total</td><td>' + fN(t.gn) + '</td><td>' + nf1.format(t.gn ? t.nue / t.gn : 0) + '</td><td>' + fP(t.gn ? t.nue / t.gn / cupoG : 0) + '</td><td>' + fN(t.nue) + '</td><td>' + nf1.format(t.ga) + '</td><td>' + fP(frV ? t.ga / frV : 0) + '</td><td>' + dif(frV ? t.ga / frV : 0, frV ? tw / frV : 0, null, fP) + '</td><td>100%</td></tr>'; })() + '</table></div>' +
      '<p class="note">Ocupación de franjas por curso = grupos activos promedio del curso ÷ ' + fN(frV) + ' franjas (' + fN(salV) + ' salones × ' + fpsV + '). La suma de los cursos es la ocupación total. La mezcla de cursos y los inscritos por grupo vienen del plan de aperturas del Excel; la ocupación objetivo ' + (emp ? 'de cada sede se cambia al elegir la sede en «Ver y editar» o en Ajustes por sede, y los inscritos por grupo en Volumen y costos generales.' : 'de la sede se cambia aquí arriba y escala todos los cursos por igual.') + '</p>';
    const RB = simCorrer(PB), AB = pick(RB).A; // plan base para las referencias
    const nomFxV = Object.fromEntries(C.LINEAS_FIJAS);
    const fxTot = (RR, k) => idxSel.reduce((t, i) => t + RR.sedes[i].M[0].fx[k], 0);
    let varHtml;
    if (emp) {
      const filasFx = C.SIM_LINEAS_FIJAS.map(k => { const b0 = B.sedes.reduce((t, x) => t + x.fx[k], 0), v = fxTot(R, k);
        return '<tr><td>' + esc(nomFxV[k] || k) + '</td><td><input type="text" inputmode="decimal" class="sim-in w" data-sp="fxEmp.' + k + '" data-t="fxEmp" data-base="' + v + '" value="' + nf0.format(Math.round(v)) + '"' + dis + '>' + refB(b0) + '</td><td>' + (Math.abs(v - b0) < 1 ? '<span style="color:#6B7C93">igual</span>' : '<span class="' + (v <= b0 ? 'up' : 'down') + '">' + fPP(v / b0 - 1).replace('pp', '%') + '</span>') + '</td><td>' + fMn(v * 12) + '</td><td>' + fP(A.ing ? v * 12 / A.ing : 0) + '</td></tr>'; }).join('');
      const fxT = C.SIM_LINEAS_FIJAS.reduce((t, k) => t + fxTot(R, k), 0), fxB = B.sedes.reduce((t, x) => t + C.SIM_LINEAS_FIJAS.reduce((a, k) => a + x.fx[k], 0), 0);
      const cacA = A.nue ? A.pau / A.nue : 0, cacB = AB.nue ? AB.pau / AB.nue : 0;
      varHtml = '<p class="lead">Lo que cambie aquí aplica a las 24 sedes, salvo las que tengan valores propios. Para cambiar una sola sede, elíjala arriba en «Ver y editar» o use Ajustes por sede. Debajo de cada casilla está el valor del plan base.</p>' +
        // precios
        '<div class="card"><h3>1. Precios por curso: inscripción, cuotas y número de pagos</h3>' +
        (bloq ? '' : '<div class="sim-ctrl">' + lab('Aumento en la inscripción (%)', '<input type="text" inputmode="decimal" class="sim-in" id="qinsc" value="0">') + lab('Aumento en las cuotas (%)', '<input type="text" inputmode="decimal" class="sim-in" id="qcuota" value="5">') +
          '<button class="btn small" id="qaplicar">Aplicar a todos los cursos</button><span class="sim-sep"></span>' + lab('Descuento promedio (%)', inp('desc', 'pct'), 'Base ' + fP(PB.desc)) + '<label class="sim-f sim-chk">' + inp('maqIgual', 'bool') + '<span>Maquillaje al precio de los demás cursos</span></label></div>') +
        '<div class="tw"><table class="t compact sim-t"><tr><th>Curso</th><th>N.º de pagos</th><th>Pago 2026</th><th>Inscripción ' + B.anio + '</th><th>Cuota ' + B.anio + '</th><th>Precio total</th><th>Aumento vs 2026</th><th>Vs plan base</th></tr>' + filasPre + '</table></div>' +
        '<p class="note">N.º de pagos incluye la inscripción. Solo cambia el precio de los grupos que inician en ' + B.anio + '; los estudiantes actuales terminan con el precio 2026.</p></div>' +
        // costos variables
        '<div class="card" style="margin-top:20px"><h3>2. Costos variables por curso: uniforme, kit, cartilla, insumos, diploma y docente</h3><div class="tw">' + tCos + '</div>' +
        '<div class="sim-grid" style="margin-top:14px">' + lab('Incremento de kits e insumos (%)', inp('incI', 'pctn'), 'Base ' + fP(PB.incI) + ' · mueve los costos que no se hayan escrito a mano') + lab('Incremento salarial y docentes (%)', inp('incS', 'pctn'), 'Base ' + fP(PB.incS)) +
        lab('Bonificaciones comerciales (% ventas)', inp('bon', 'pct'), 'Base ' + fP2(PB.bon)) + lab('Impuestos sobre ventas (%)', inp('imp', 'pct'), 'Base ' + fP2(PB.imp)) + '</div>' +
        '<h4 class="sim-h4">Costo variable resultante en la empresa</h4>' + sumCV(A, AC) + '</div>' +
        // ocupación
        '<div class="card" style="margin-top:20px"><h3>3. Ocupación y volumen</h3><div class="sim-grid">' +
        lab('Inscritos por grupo (variación %)', inp('llen', 'mult'), 'Base 0 · 5 = 5% más inscritos por grupo') + lab('Deserción (variación %)', inp('des', 'mult'), 'Base 0 · −10 = una décima parte menos') + '</div>' +
        (bloq ? '' : '<div class="sim-ctrl" style="margin-top:12px"><button class="btn ghost small" data-oc="base">Ocupación del plan base</button><button class="btn ghost small" data-oc="aj">Ajustada en sedes críticas</button>' +
          lab('Sumar puntos a todas las sedes', '<input type="text" inputmode="decimal" class="sim-in xs" id="qpp" value="2">') + '<button class="btn ghost small" id="qppok">Sumar</button></div>') +
        '<h4 class="sim-h4">Ocupación por curso</h4>' + tCur + '</div>' +
        // gastos fijos
        '<div class="card" style="margin-top:20px"><h3>4. Estructura de gastos fijos de las sedes (mensual, ' + B.anio + ')</h3>' +
        '<div class="tw"><table class="t compact sim-t"><tr><th>Categoría</th><th>Escenario al mes</th><th>Vs base</th><th>Año $M</th><th>% ventas</th></tr>' + filasFx +
        '<tr class="tot"><td>Total gastos fijos de sedes</td><td>' + fPes(fxT) + refB(fxB) + '</td><td>' + (Math.abs(fxT - fxB) < 1 ? '<span style="color:#6B7C93">igual</span>' : '<span class="' + (fxT <= fxB ? 'up' : 'down') + '">' + fPP(fxT / fxB - 1).replace('pp', '%') + '</span>') + '</td><td>' + fMn(fxT * 12) + '</td><td>' + fP(A.ing ? fxT * 12 / A.ing : 0) + '</td></tr></table></div>' +
        '<p class="note">Al cambiar el total de una categoría se ajustan todas las sedes en la misma proporción; para una sede puntual, elíjala arriba. El personal incluye el incremento salarial y las demás líneas el IPC.</p>' +
        '<div class="sim-grid" style="margin-top:12px">' + lab('IPC de arriendos y fijos (%)', inp('ipc', 'pctn'), 'Base ' + fP(PB.ipc)) + lab('Corporativo mensual 2026 ($)', inp('corp', 'pesos', 'w'), 'Base ' + fPes(PB.corp) + ' · se le suma el IPC') +
        lab('Gastos financieros mensuales ($)', inp('fin', 'pesos', 'w'), 'Base ' + fPes(PB.fin)) + lab('Caja al 1 de enero ($)', inp('caja', 'pesos', 'w'), 'Base ' + fPes(PB.caja)) + '</div></div>' +
        // adquisición
        '<div class="card" style="margin-top:20px"><h3>5. Costo de adquisición (pauta)</h3><div class="sim-grid">' +
        lab('Costo de pauta por inscrito (variación %)', inp('cacVar', 'pctn'), 'Base 0 · sobre el CAC de cada sede; el CAC de una sede se edita en Ajustes por sede') + '</div>' +
        '<dl class="kv" style="margin-top:12px"><dt>CAC promedio por inscrito</dt><dd>' + fPes(cacA) + ' · base ' + fPes(cacB) + '</dd><dt>Pauta del año</dt><dd>' + fM(A.pau) + ' · ' + fP(A.pauP) + ' de las ventas · base ' + fM(AB.pau) + '</dd></dl></div>';
    } else {
      varHtml = '<p class="lead">Lo que cambie aquí aplica solo a ' + esc(sel) + '. Las casillas vacías siguen el valor general de la empresa; lo propio de la sede queda resaltado. Debajo de cada casilla está el valor del plan base. Los incrementos, bonificaciones generales, corporativo y financieros se editan con «Toda la empresa».</p>' +
        '<div class="card"><h3>1. Precios ' + B.anio + ' en ' + esc(sel) + ': inscripción y cuotas</h3>' +
        '<div class="tw">' + tPreU + '</div><p class="note">El precio propio tiene prioridad sobre «Sin aumento». El número de pagos y el descuento son los generales. El simulador no cambia la conversión por el precio: para eso ajuste la ocupación.</p>' +
        (propiosPU && !bloq ? '<div class="sim-ctrl" style="margin-top:6px"><button class="btn ghost small" id="unarestp">Volver a los precios generales</button></div>' : '') + '</div>' +
        '<div class="card" style="margin-top:20px"><h3>2. Costos variables en ' + esc(sel) + '</h3>' + gVar +
        '<h4 class="sim-h4">Costo por curso en ' + esc(sel) + '</h4><p class="note" style="margin:0 0 10px">El ajuste % de la categoría se aplica encima de estos valores.</p><div class="tw">' + tCosU + '</div>' +
        (propiosU && !bloq ? '<div class="sim-ctrl" style="margin-top:10px"><button class="btn ghost small" id="unarest">Volver a los costos generales</button>' + (qU.costos && Object.keys(qU.costos).length ? '<button class="btn ghost small" id="unarestc">Solo los costos por curso</button>' : '') + '</div>' : '') + '</div>' +
        '<div class="card" style="margin-top:20px"><h3>3. Ocupación y volumen en ' + esc(sel) + '</h3>' + gVol + '<h4 class="sim-h4">Ocupación por curso</h4>' + tCur + '</div>' +
        '<div class="grid g-side" style="margin-top:20px"><div class="card"><h3>4. Gastos fijos de ' + esc(sel) + ' por categoría</h3>' + gFij + '</div><div class="card" style="align-self:start"><h3>5. Costo de adquisición (pauta)</h3>' + gPau + '</div></div>';
    }
    const secVar = '<section class="section" id="sv-var" style="margin-top:18px"><p class="eyebrow">02 · Variables</p><h2>' + (emp ? 'Variables de la empresa' : 'Variables de ' + esc(sel)) + '</h2><div class="divider"></div>' + copiaBtn + varHtml + '</section>';

    // ---- indicadores (empresa o sede)
    const fpsS = (S.ds && S.ds.params && S.ds.params.generales && S.ds.params.generales.franjasSalon) || 14;
    const capac = pp_ => { const lista = emp ? B.sedes.map(x => x.n) : [sel]; return lista.reduce((t, n) => { const q = pp_.sedes[n] || {}, b = B.sedes.find(x => x.n === n) || {}; return t + (q.salones || b.salones || 0); }, 0); };
    const salA = capac(E.p), salC = capac(Cmp.p), frA = salA * fpsS, frC = salC * fpsS, ocA = frA ? A.ga / frA : 0, ocC = frC ? AC.ga / frC : 0;
    const kpTitulo = '<section class="section" id="sv-ind"><p class="eyebrow">03 · Indicadores</p><h2>Indicadores ' + B.anio + ' · ' + esc(emp ? 'empresa' : sel) + '</h2><div class="divider"></div>';
    const kp2 = '<div class="kpis kpis5">' + card('Ingresos ' + B.anio, fM(A.ing), refT + fM(AC.ing) + ' · ' + dif(A.ing, AC.ing)) +
      card('Margen de contribución', fP(A.mcP), fM(A.mc) + ' · ' + refT + fP(AC.mcP)) +
      card('Utilidad antes de impuestos', fM(A.uai), refT + fM(AC.uai) + ' · ' + dif(A.uai, AC.uai), A.uai < 0) +
      card('Margen antes de impuestos', fP(A.uaiP), refT + fP(AC.uaiP) + ' · ' + dif(A.uaiP, AC.uaiP, null, fP), A.uaiP < 0) +
      card('Punto de equilibrio mensual', fM(A.pe), refT + fM(AC.pe) + ' · ' + dif(A.pe, AC.pe, 'menos')) +
      card('Margen de seguridad', fP(A.ms), refT + fP(AC.ms) + ' · ' + dif(A.ms, AC.ms, null, fP), A.ms < 0) +
      card('Sedes con pérdida', R.anual.sedesPerdida + ' de 24', (emp ? '' : esc(sel) + (A.uai < 0 ? ' está en pérdida · ' : ' tiene utilidad · ')) + refT + RC.anual.sedesPerdida, R.anual.sedesPerdida > 0) +
      card('Ocupación de franjas', fP(ocA), fN(A.ga) + ' grupos activos en promedio · ' + refT + fP(ocC)) +
      card('Capacidad', fN(frA) + ' franjas', fN(salA) + ' salones × ' + fpsS + ' franjas' + (salA !== salC ? ' · ' + refT + fN(frC) : '')) +
      card('Estudiantes inscritos', fN(A.nue), 'nuevos en el año · ' + fN(A.act) + ' activos en promedio · ' + refT + fN(AC.nue)) + '</div><p class="lead" style="margin-top:22px">' + narr + '</p></section>';

    // ---- 04 · estado de resultados por mes o por año
    const vista = S.simVista === 'mes' ? 'mes' : 'anio';
    const segV = '<div class="sim-ctrl" style="margin:0 0 14px"><div class="seg"><button class="seg-b' + (vista === 'anio' ? ' on' : '') + '" data-vista="anio">Año (frente a «' + esc(Cmp.nombre) + '»)</button><button class="seg-b' + (vista === 'mes' ? ' on' : '') + '" data-vista="mes">Mes a mes</button></div></div>';
    let cuerpoRes;
    if (vista === 'anio') cuerpoRes = '<div class="card" style="padding:0"><div class="tw">' + tRes + '</div></div>';
    else {
      const MM = X.M, labsM = C.MESES_CORTO;
      const fM_ = (t, f, cls, tot) => '<tr class="' + (cls || '') + '"><td>' + t + '</td>' + MM.map(x => { const v = f(x); return '<td class="' + (v < 0 ? 'neg' : '') + '">' + fMn(v) + '</td>'; }).join('') + '<td><b>' + fMn(tot != null ? tot : MM.reduce((a, x) => a + f(x), 0)) + '</b></td></tr>';
      const fP_ = (t, num, den, cls) => '<tr class="' + (cls || 'det') + '"><td>' + t + '</td>' + MM.map(x => '<td>' + fP(den(x) ? num(x) / den(x) : 0) + '</td>').join('') + '<td><b>' + fP(MM.reduce((a, x) => a + den(x), 0) ? MM.reduce((a, x) => a + num(x), 0) / MM.reduce((a, x) => a + den(x), 0) : 0) + '</b></td></tr>';
      const fN_ = (t, f, prom) => '<tr class="det"><td>' + t + '</td>' + MM.map(x => '<td>' + fN(f(x)) + '</td>').join('') + '<td><b>' + fN(prom ? MM.reduce((a, x) => a + f(x), 0) / 12 : MM.reduce((a, x) => a + f(x), 0)) + '</b></td></tr>';
      const ocRow = '<tr class="det"><td>Ocupación de franjas</td>' + MM.map(x => '<td>' + fP(frV ? x.ga / frV : 0) + '</td>').join('') + '<td><b>' + fP(frV ? A.ga / frV : 0) + '</b></td></tr>';
      cuerpoRes = '<div class="card" style="padding:0"><div class="tw"><table class="t compact plan-t"><tr><th>' + esc(emp ? 'Empresa' : sel) + ' · $ millones</th>' + labsM.map(l => '<th>' + l + '</th>').join('') + '<th>Año</th></tr>' +
        fM_('Ingresos', x => x.ing, 'sub') + fM_('Kit de los nuevos inscritos', x => x.cvKit, 'det') + fM_('Uniforme, cartilla, insumos y diploma', x => x.cvIns + x.cvDip, 'det') + fM_('Docentes', x => x.cvDoc, 'det') +
        fM_('Costo variable directo', x => x.cv) + fM_('Bonificaciones e impuestos', x => x.bon) + fM_('Margen de contribución', x => x.mc, 'sub') + fP_('Margen de contribución %', x => x.mc, x => x.ing) +
        fM_('Gastos fijos de sede', x => x.fij) + fM_('Pauta', x => x.pau) + fM_('Corporativo asignado', x => x.corp) + fM_('Gastos financieros', x => x.fin) +
        fM_('Utilidad antes de impuestos', x => x.uai, 'tot') + fP_('Margen antes de impuestos', x => x.uai, x => x.ing) +
        fN_('Nuevos inscritos', x => x.nue) + fN_('Estudiantes activos', x => x.act, true) + fN_('Grupos activos', x => x.ga, true) + ocRow +
        (emp ? fM_('Recaudo', x => x.rec, 'sub') + fM_('Pagos operativos', x => x.egr) + fM_('Flujo operativo del mes', x => x.flujo) + fM_('Caja acumulada', x => x.caja, 'sub', MM[11].caja) : '') + '</table></div></div>' +
        (emp ? '<p class="note">Recaudo: ' + fP(B.sup.p0) + ' del ingreso en el mismo mes, ' + fP(B.sup.p1) + ' al mes siguiente y ' + fP(B.sup.p2) + ' a dos meses. En Caja acumulada, la columna Año es el saldo de diciembre.</p>' : '');
    }
    const secRes = '<section class="section" id="sv-res"><p class="eyebrow">04 · Estado de resultados</p><h2>Estado de resultados ' + B.anio + ' · ' + esc(emp ? 'empresa' : sel) + '</h2><div class="divider"></div>' + segV + cuerpoRes + '</section>';

    // ---- 05 · ajustes por sede
    const desag = !!S.simDesag, cMan = B.cursos.find(c => c.c === 'Manicure') || B.cursos[0];
    const colsCV = [['cvKit', 'Kit'], ['cvIns', 'Unif., cartilla e insumos'], ['cvDoc', 'Docentes'], ['cvDip', 'Diplomas'], ['bon', 'Bonif. e impuestos']];
    const anualFxS = (r, k) => r.M.reduce((a, m) => a + m.fx[k], 0);
    const hdrCost = desag ? colsCV.map(([, t]) => '<th>' + t + '</th>').join('') + C.SIM_LINEAS_FIJAS.map(k => '<th>' + esc((nomFxV[k] || k).replace(' de sede', '').replace(' e internet', '')) + '</th>').join('') : '<th>Costo variable</th><th>Gastos fijos</th>';
    const filasSed2 = B.sedes.map((x, i) => {
      const q = E.p.sedes[x.n] || {}, s_ = R.sedes[i], a = s_.A, b = RB.sedes[i].A, pr = simPrecioSede(E, x.n, cMan), prOwn = ((q.precios || {})[cMan.c]) || {};
      const cRef = k => '<td' + (prOwn[k] != null ? ' class="own"' : '') + '><input type="text" inputmode="decimal" class="sim-in w" data-sp="pRef|' + esc(x.n) + '|' + k + '" data-t="pRef" data-base="' + pr[k] + '" value="' + nf0.format(Math.round(pr[k])) + '"' + dis + '></td>';
      const cost = desag ? colsCV.map(([k]) => '<td>' + fMn(a[k]) + '</td>').join('') + C.SIM_LINEAS_FIJAS.map(k => '<td>' + fMn(anualFxS(s_, k)) + '</td>').join('') : '<td>' + fMn(a.cv + a.bon) + '</td><td>' + fMn(a.fij) + '</td>';
      return '<tr class="' + (x.n === sel ? 'sel' : '') + '"><td><a href="#" class="lnk" data-ssede2="' + esc(x.n) + '">' + esc(x.n) + '</a>' + (x.critica ? ' <span class="tag red">crítica</span>' : '') + '</td>' + cRef('insc') + cRef('cuota') +
        '<td>' + inp('sedes.' + x.n + '.oc', 'pct', 'xs', x.ocBase) + '</td><td>' + inp('sedes.' + x.n + '.salones', 'int', 'xs', x.salones) + '</td><td>' + inp('sedes.' + x.n + '.cac', 'pesos', 'w', x.cac) + '</td>' + cost +
        '<td>' + fMn(a.pau) + '</td><td>' + fN(a.nue) + '</td><td class="' + (a.uai < 0 ? 'neg' : '') + '"><b>' + fMn(a.uai) + '</b></td><td>' + dif(a.uai, b.uai) + '</td></tr>';
    }).join('');
    const TA = R.anual, TB = RB.anual;
    const totCost = desag ? colsCV.map(([k]) => '<td>' + fMn(TA[k]) + '</td>').join('') + C.SIM_LINEAS_FIJAS.map(k => '<td>' + fMn(R.sedes.reduce((t, s_) => t + anualFxS(s_, k), 0)) + '</td>').join('') : '<td>' + fMn(TA.cv + TA.bon) + '</td><td>' + fMn(TA.fij) + '</td>';
    const secSed = '<section class="section" id="sv-sed"><p class="eyebrow">05 · Ajustes por sede</p><h2>Ajustes por sede</h2><div class="divider"></div>' +
      '<p class="lead">Cada fila se puede editar y muestra cómo cambia la sede y la empresa. Inscripción y cuota son las del curso de referencia (' + esc(cMan.c) + '); al cambiarlas se ajustan todos los cursos de la sede en la misma proporción. La ocupación es sobre los salones de ' + B.anio + '. Costos y utilidad en millones de pesos del año.</p>' +
      '<div class="sim-ctrl" style="margin:0 0 12px"><button class="btn ghost small" id="sdesag">' + (desag ? 'Agrupar costos' : 'Desagrupar costos') + '</button></div>' +
      '<div class="card" style="padding:0"><div class="tw' + (desag ? ' tw-x' : '') + '"><table class="t compact sim-t"><tr><th>Sede</th><th>Inscripción</th><th>Cuota</th><th>Ocupación %</th><th>Salones</th><th>CAC $</th>' + hdrCost + '<th>Pauta</th><th>Nuevos inscritos</th><th>Utilidad</th><th>Vs plan base</th></tr>' + filasSed2 +
      '<tr class="tot"><td>Total empresa</td><td></td><td></td><td>' + fP(ocA) + '</td><td>' + fN(salA) + '</td><td>' + fPes(TA.nue ? TA.pau / TA.nue : 0) + '</td>' + totCost + '<td>' + fMn(TA.pau) + '</td><td>' + fN(TA.nue) + '</td><td><b>' + fMn(TA.uai) + '</b></td><td>' + dif(TA.uai, TB.uai) + '</td></tr></table></div></div></section>';

    // ---- 08 · meta (dinámica: cuota + ocupación + gastos fijos)
    const metaDef2 = S.simMeta != null ? S.simMeta : (B.meta || 0.0675);
    const secMeta = '<section class="section" id="sv-meta"><p class="eyebrow">08 · Meta</p><h2>¿Cuánto hace falta para llegar a la meta?</h2><div class="divider"></div>' +
      '<p class="lead">Las tres palancas dependen entre sí: con más cuota hace falta menos ocupación o menos recorte de fijos. Escriba el aumento de cuota que está dispuesto a aplicar y los puntos de ocupación que cree alcanzables; el cálculo muestra lo que falta en la otra palanca para ' + esc(emp ? 'la empresa' : sel) + ', partiendo de «' + esc(E.nombre) + '».</p>' +
      '<div class="card"><div class="sim-ctrl">' + lab('Margen antes de impuestos meta (%)', '<input type="text" inputmode="decimal" class="sim-in" id="qmeta" value="' + new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(metaDef2 * 100) + '">', 'Meta del plan: ' + fP2(B.meta || 0)) +
      lab('Aumento adicional de cuotas (%)', '<input type="text" inputmode="decimal" class="sim-in" id="qmc" value="' + nf1.format(S.simMetaC || 0) + '">', 'Sobre las cuotas del escenario') +
      lab('Puntos de ocupación adicionales', '<input type="text" inputmode="decimal" class="sim-in" id="qmo" value="' + nf1.format(S.simMetaO || 0) + '">', 'En ' + esc(emp ? 'todas las sedes' : sel)) + '</div><div id="metares"><p class="muted">Calculando…</p></div></div></section>';

    // ---- resultado por sede
    const sedeA = n => R.sedes.find(s => s.n === n), sedeC = n => RC.sedes.find(s => s.n === n);
    const filasPS = R.sedes.slice().sort((a, b) => b.A.uai - a.A.uai).map(s => { const c = sedeC(s.n).A, a = s.A; return '<tr class="click' + (s.n === sel ? ' sel' : '') + '" data-ssede="' + esc(s.n) + '"><td>' + esc(s.n) + '</td><td>' + fMn(a.ing) + '</td><td>' + fP(a.mcP) + '</td><td>' + fMn(a.fij) + '</td><td>' + fMn(a.pau) + '</td><td class="' + (a.uai < 0 ? 'neg' : '') + '"><b>' + fMn(a.uai) + '</b></td><td>' + fP(a.uaiP) + '</td><td>' + fMn(c.uai) + '</td><td>' + dif(a.uai, c.uai) + '</td></tr>'; }).join('');
    const dT = R.anual.uai - RC.anual.uai;
    const secPS = '<section class="section" id="sv-psd"><p class="eyebrow">06 · Resultado por sede</p><h2>Resultado ' + B.anio + ' por sede</h2><div class="divider"></div><p class="lead">Ordenadas de mayor a menor utilidad, en millones de pesos. Toque una sede para ver todo el simulador con sus cifras.</p>' +
      '<div class="card" style="padding:0"><div class="tw"><table class="t compact"><tr><th>Sede</th><th>Ingresos</th><th>Margen contrib.</th><th>Fijos</th><th>Pauta</th><th>Utilidad</th><th>Margen</th><th>' + esc(Cmp.nombre) + '</th><th>Diferencia</th></tr>' + filasPS +
      '<tr class="tot"><td>Total empresa</td><td>' + fMn(R.anual.ing) + '</td><td>' + fP(R.anual.mcP) + '</td><td>' + fMn(R.anual.fij) + '</td><td>' + fMn(R.anual.pau) + '</td><td>' + fMn(R.anual.uai) + '</td><td>' + fP(R.anual.uaiP) + '</td><td>' + fMn(RC.anual.uai) + '</td><td>' + (dT >= 0 ? '+' : '−') + fMn(Math.abs(dT)) + '</td></tr></table></div></div></section>';

    // ---- sensibilidad (sobre el escenario activo, para la empresa o la sede elegida)
    const base0 = A.uai;
    const varia = fn => { const q = JSON.parse(JSON.stringify(E.p)); fn(q); return pick(simCorrer(q)).A.uai - base0; };
    const todasSedes = fn => q => B.sedes.forEach(x => { q.sedes[x.n] = q.sedes[x.n] || {}; fn(q.sedes[x.n], x); });
    const red5 = k => todasSedes(s => { s.red = s.red || {}; s.red[k] = 1 - (1 - (s.red[k] || 0)) * 0.95; });
    const sens = [
      ['Cuotas 1% más caras', q => B.cursos.forEach(c => { const z = q.precios[c.c] = q.precios[c.c] || Object.assign({}, pBase[c.c]); z.cuota *= 1.01; })],
      ['Inscripción 1% más cara', q => B.cursos.forEach(c => { const z = q.precios[c.c] = q.precios[c.c] || Object.assign({}, pBase[c.c]); z.insc *= 1.01; })],
      ['Un punto más de ocupación (24 sedes)', todasSedes((s, x) => { s.oc = (s.oc == null ? x.ocBase : s.oc) + 0.01; })],
      ['5% más inscritos por grupo', q => { q.llen *= 1.05; }],
      ['10% menos deserción', q => { q.des *= 0.9; }],
      ['Pauta 10% más eficiente (CAC)', q => { q.cacVar = (1 + (q.cacVar || 0)) * 0.9 - 1; }],
      ['Salarios y docentes un punto más', q => { q.incS += 0.01; }],
      ['Personal de sede 5% menos', red5('personal')],
      ['Arriendos 5% menos', red5('arriendo')],
      ['Corporativo 5% menos', q => { q.corp *= 0.95; }],
    ].map(([n, f]) => [n, varia(f)]).filter(x => Math.abs(x[1]) >= 1e5).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const dKit = varia(todasSedes(s => { s.kit = false; })), dMaq = varia(q => { q.maqIgual = !q.maqIgual; });
    const s1 = sens[0], cuo = sens.find(x => x[0].startsWith('Cuotas')), ocu = sens.find(x => x[0].startsWith('Un punto'));
    const secSen = '<section class="section" id="sv-sen"><p class="eyebrow">07 · Sensibilidad</p><h2>Qué variable mueve más la utilidad</h2><div class="divider"></div>' +
      '<div class="grid g-side"><div class="card"><h3>Cambio en la utilidad ' + B.anio + ' de ' + esc(quien) + ' si se mueve una sola variable ($ millones)</h3><div class="hbars sens">' + barras(sens) + '</div></div>' +
      '<div class="insight"><h4>Lectura</h4>' + (s1 ? '<p>Partiendo de «' + esc(E.nombre) + '», la palanca con mayor efecto es <b>' + esc(s1[0].toLowerCase()) + '</b> (' + (s1[1] >= 0 ? '+' : '−') + fM(Math.abs(s1[1])) + ' en el año). ' +
      (cuo && ocu ? 'Subir las cuotas 1% vale ' + fM(cuo[1]) + ' y ganar un punto de ocupación en todas las sedes vale ' + fM(ocu[1]) + (ocu[1] > 0 && cuo[1] > 0 ? ': un punto de ocupación equivale a subir las cuotas ' + nf1.format(ocu[1] / cuo[1]) + '%.' : '.') : '') + '</p>' : '') +
      '<p>Dos decisiones de política, que no son de grado sino de sí o no: ' + (Math.abs(dKit) < 1e5 ? 'el kit ya no se entrega en ninguna sede' : 'dejar de entregar el kit en todas las sedes sumaría ' + fM(dKit)) + ', y ' + (E.p.maqIgual ? 'devolver maquillaje a su precio propio ' : 'llevar maquillaje al precio de los demás cursos ') + (dMaq < 0 ? 'restaría ' + fM(-dMaq) : 'sumaría ' + fM(dMaq)) + (E.p.maqIgual ? '.' : ' si no atrae más inscritos.') + '</p>' +
      '<p>Cada efecto se calcula por separado sobre el escenario activo; combinados no suman exacto porque se refuerzan entre sí (más inscritos con mejor precio, por ejemplo).</p></div></div></section>';

    // ---- armado
    const optsEsc = cur => D.escenarios.map(e => '<option value="' + e.id + '"' + (e.id === cur ? ' selected' : '') + '>' + esc(e.nombre) + '</option>').join('');
    const optsSede = ['Todas'].concat(B.sedes.map(x => x.n)).map(n => '<option value="' + esc(n) + '"' + (n === sel ? ' selected' : '') + '>' + (n === 'Todas' ? 'Toda la empresa' : esc(n)) + '</option>').join('');
    const secciones = [['sv-var', 'Variables'], ['sv-ind', 'Indicadores'], ['sv-res', 'Estado de resultados'], ['sv-sed', 'Ajustes por sede'], ['sv-psd', 'Resultado por sede'], ['sv-sen', 'Qué variable mueve la utilidad'], ['sv-meta', 'Meta']];
    const lateral = '<nav class="side-nav" id="snav"><a href="#" class="volver" id="svolver">‹ Volver al tablero</a>' +
      '<div class="side-label">Escenarios · utilidad $M</div>' + D.escenarios.map(e => { const u = pick(simCorrer(e.p)).A.uai; return '<a href="#" class="sc-item' + (e.id === D.activo ? ' on' : '') + '" data-esc="' + e.id + '"><span>' + esc(e.nombre) + (e.bloqueado ? '' : ' <i class="sc-ed">editable</i>') + '</span><b class="' + (u < 0 ? 'down' : '') + '">' + fMn(u) + '</b></a>'; }).join('') +
      '<div class="side-label">Secciones</div>' + secciones.map(([id, t]) => '<a href="#' + id + '" data-sec="' + id + '" data-q="' + esc(norm(t)) + '">' + esc(t) + '</a>').join('') + '</nav>' +
      '<div class="side-group" style="margin-top:14px"><div class="sfield"><label for="scomp">Comparar con</label><select id="scomp">' + optsEsc(D.comparar) + '</select></div>' +
      '<div class="sfield"><label for="ssede">Ver resultados de</label><select id="ssede">' + optsSede + '</select></div></div>' +
      '<div class="side-foot"><button class="sbtn" id="snuevo">Nuevo escenario (copia del actual)</button><button class="sbtn" id="sexcel">Actualizar desde el Excel del plan</button></div>';
    const acciones = bloq ? '<div class="hero-acts"><button class="btn" id="scopiar">Crear una copia para editar</button></div>'
      : '<div class="hero-acts"><button class="btn light" id="srenom">Renombrar</button><button class="btn light" id="sreset">Restablecer a una plantilla</button><button class="btn light" id="sborrar">Eliminar</button></div>';
    const y0 = window.scrollY;
    $('#app').innerHTML = shell('Simulador de escenarios ' + B.anio, lateral, 'Simulador ' + B.anio + '<span class="ctx-sep">/</span>' + esc(E.nombre) + '<span class="ctx-sep">/</span><span class="ctx-soft">vs ' + esc(Cmp.nombre) + (emp ? '' : ' · ' + esc(sel)) + '</span>',
      '<section class="hero hero-sim" id="sv-top"><div class="hero-in"><span class="pill">Simulador de escenarios ' + B.anio + '</span><h1>' + esc(E.nombre) + '</h1><p class="sub">' + esc(emp ? 'Empresa · 24 sedes' : sel) +
      '<span class="badge-mes">' + (bloq ? 'Escenario de referencia: solo lectura' : 'Editable · se guarda solo') + '</span></p>' + acciones + '</div></section>' +
      '<main>' + (bloq ? '<div class="aviso info" style="margin-top:20px">Este es un escenario de referencia calculado con el Excel del plan y no se puede editar. Para jugar con las variables, cree una copia: queda guardada y la ven todos los que entran con la clave.</div>' : '') +
      '<div class="card sim-top"><div class="sim-ctrl" style="margin:0"><label class="sim-f"><span>Ver y editar</span><select id="ssede2">' + optsSede + '</select></label>' +
      '<label class="sim-f"><span>Escenario</span><select id="sesc2">' + optsEsc(D.activo) + '</select></label><label class="sim-f"><span>Comparar con</span><select id="scomp2">' + optsEsc(D.comparar) + '</select></label>' +
      '<div class="sim-live"><span>Utilidad <b class="' + (A.uai < 0 ? 'down' : '') + '">' + fM(A.uai) + '</b></span><span>Margen <b>' + fP(A.uaiP) + '</b></span><span>Seguridad <b>' + fP(A.ms) + '</b></span><span>Ocupación <b>' + fP(ocA) + '</b></span></div></div></div>' +
      secVar + kpTitulo + kp2 + secRes + secSed + secPS + secSen + secMeta +
      '<p class="note" style="margin-top:28px">Motor: el mismo modelo de cohortes del Excel del plan (' + esc(B.archivo || 'Plan financiero ' + B.anio) + ', cargado el ' + esc(B.cargado ? new Date(B.cargado).toLocaleDateString('es-CO') : '') + '). Con las plantillas reproduce el plan base, el escenario sin kit y el acordado del 19-nov. El plan ajustado puede diferir en unos pocos millones porque el Excel redondea los grupos a números enteros.</p></main>' + footer());
    activarShell(true);
    window.scrollTo(0, y0);
    const barra = $('.sim-top'); if (barra) document.documentElement.style.setProperty('--simtop', (56 + barra.offsetHeight + 6) + 'px');
    // eventos
    $('#svolver').onclick = e => { e.preventDefault(); history.replaceState(null, '', location.pathname); render(); window.scrollTo(0, 0); };
    document.querySelectorAll('[data-esc]').forEach(a => a.onclick = e => { e.preventDefault(); D.activo = a.dataset.esc; persistir(); renderSim(); window.scrollTo(0, 0); });
    $('#scomp').onchange = e => { D.comparar = e.target.value; persistir(); renderSim(); };
    $('#ssede').onchange = e => { S.simSede = e.target.value; renderSim(); };
    $('#ssede2').onchange = e => { S.simSede = e.target.value; renderSim(); };
    $('#sesc2').onchange = e => { D.activo = e.target.value; persistir(); renderSim(); };
    $('#scomp2').onchange = e => { D.comparar = e.target.value; persistir(); renderSim(); };
    if ($('#scopiar2')) $('#scopiar2').onclick = () => $('#snuevo').onclick();
    document.querySelectorAll('tr[data-ssede]').forEach(tr => tr.onclick = () => { S.simSede = tr.dataset.ssede; renderSim(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('#snuevo').onclick = () => simNombre('Nuevo escenario', 'Copia de ' + E.nombre, n => { const id = 'u' + Date.now().toString(36); D.escenarios.push({ id, nombre: n, bloqueado: false, p: JSON.parse(JSON.stringify(E.p)), creado: new Date().toISOString() }); D.activo = id; persistir(true); renderSim(); window.scrollTo(0, 0); });
    if ($('#scopiar')) $('#scopiar').onclick = () => $('#snuevo').onclick();
    $('#sexcel').onclick = () => modalSimExcel();
    if ($('#srenom')) $('#srenom').onclick = () => simNombre('Renombrar escenario', E.nombre, n => { E.nombre = n; persistir(true); renderSim(); });
    if ($('#sborrar')) $('#sborrar').onclick = () => {
      const m = modal('<h3>Eliminar «' + esc(E.nombre) + '»</h3><p class="muted">El escenario se borra para todos los que entran con la clave. Los escenarios de referencia no se afectan.</p><div class="row-actions"><button class="btn ghost" id="mno">Cancelar</button><button class="btn" id="msi">Eliminar</button></div>');
      $('#mno', m).onclick = () => m.remove();
      $('#msi', m).onclick = () => { m.remove(); D.escenarios = D.escenarios.filter(e => e.id !== E.id); D.activo = null; if (D.comparar === E.id) D.comparar = 'base'; persistir(true); renderSim(); window.scrollTo(0, 0); toast('Escenario eliminado.'); };
    };
    if ($('#sreset')) $('#sreset').onclick = () => {
      const m = modal('<h3>Restablecer «' + esc(E.nombre) + '»</h3><p class="muted">Reemplaza todas las variables de este escenario por las de una plantilla.</p><div class="sfield"><select id="mpl">' + C.SIM_PLANTILLAS.map(([id, n]) => '<option value="' + id + '">' + esc(n) + '</option>').join('') + '</select></div><div class="row-actions"><button class="btn ghost" id="mno">Cancelar</button><button class="btn" id="msi">Restablecer</button></div>');
      $('#mno', m).onclick = () => m.remove();
      $('#msi', m).onclick = () => { E.p = C.simPlantilla(B, $('#mpl', m).value); m.remove(); persistir(true); renderSim(); };
    };
    document.querySelectorAll('[data-sp]').forEach(el => el.addEventListener('change', () => simCambio(E, el)));
    document.querySelectorAll('details[data-dk]').forEach(d => d.addEventListener('toggle', () => { S.simAbiertos = S.simAbiertos || {}; S.simAbiertos[d.dataset.dk] = d.open; }));
    if ($('#sunasel')) $('#sunasel').onchange = e => { S.simUna = e.target.value; if (!emp) { S.simSede = e.target.value; renderSim(); } else simRepintar(); };
    const unaReset = (id, ks) => { if ($(id)) $(id).onclick = () => { const q = E.p.sedes[una]; if (!q) return; ks.forEach(k => delete q[k]); E.actualizado = new Date().toISOString(); persistir(); simRepintar(); }; };
    unaReset('#unarest', ['costos', 'cvAj', 'bonImp']); unaReset('#unarestc', ['costos']); unaReset('#unarestp', ['precios']);
    const cambiar = fn => { if (bloq) return; fn(E.p); E.actualizado = new Date().toISOString(); persistir(); simRepintar(); };
    if ($('#qaplicar')) $('#qaplicar').onclick = () => {
      const a = parseNum($('#qinsc').value), b = parseNum($('#qcuota').value);
      if (a == null || b == null) { toast('Escriba los dos porcentajes.'); return; }
      cambiar(p => B.cursos.forEach(c => { p.precios[c.c] = { insc: Math.round(c.p26 * (1 + a / 100)), cuota: Math.round(c.p26 * (1 + b / 100)) }; }));
      toast('Precios recalculados sobre el pago 2026 de cada curso.');
    };
    document.querySelectorAll('[data-oc]').forEach(b => b.onclick = () => cambiar(p => B.sedes.forEach(x => { p.sedes[x.n] = p.sedes[x.n] || {}; p.sedes[x.n].oc = b.dataset.oc === 'aj' ? x.ocAj : x.ocBase; })));
    if ($('#qppok')) $('#qppok').onclick = () => { const v = parseNum($('#qpp').value); if (v == null) return; cambiar(p => B.sedes.forEach(x => { const q = p.sedes[x.n] = p.sedes[x.n] || {}; q.oc = Math.max(0, Math.min(1, (q.oc == null ? x.ocBase : q.oc) + v / 100)); })); };
    document.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => { S.simVista = b.dataset.vista; simRepintar(); });
    if ($('#sdesag')) $('#sdesag').onclick = () => { S.simDesag = !S.simDesag; simRepintar(); };
    document.querySelectorAll('[data-ssede2]').forEach(a => a.onclick = e => { e.preventDefault(); S.simSede = a.dataset.ssede2; renderSim(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    // meta dinámica
    const metaCalc = () => {
      const meta = (parseNum($('#qmeta').value) || 0) / 100, xc = (parseNum($('#qmc').value) || 0) / 100, yo = (parseNum($('#qmo').value) || 0) / 100;
      S.simMeta = meta; S.simMetaC = xc * 100; S.simMetaO = yo * 100;
      const lista = emp ? B.sedes.map(x => x.n) : [sel];
      const cuota = (q, x) => { if (!x) return; lista.forEach(n => { const z = q.sedes[n] = q.sedes[n] || {}; z.precios = z.precios || {}; B.cursos.forEach(c => { const ef = (() => { const o = (z.precios[c.c]) || {}, g = q.precios[c.c] || pBase[c.c], cg = z.congelar && !z.precios[c.c]; return { insc: o.insc != null ? o.insc : cg ? c.p26 : g.insc, cuota: o.cuota != null ? o.cuota : cg ? c.p26 : g.cuota }; })(); z.precios[c.c] = { insc: ef.insc, cuota: ef.cuota * (1 + x) }; }); }); };
      const ocup = (q, y) => { if (!y) return; lista.forEach(n => { const x = B.sedes.find(z => z.n === n), z = q.sedes[n] = q.sedes[n] || {}; z.oc = Math.max(0, Math.min(1, (z.oc == null ? x.ocBase : z.oc) + y)); }); };
      const fijos = (q, r) => { if (!r) return; lista.forEach(n => { const z = q.sedes[n] = q.sedes[n] || {}; z.red = z.red || {}; ['personal', 'arriendo', 'servicios', 'mantenimiento', 'otros'].forEach(k => { z.red[k] = 1 - (1 - (z.red[k] || 0)) * (1 - r); }); }); };
      const mg = (x, y, r) => { const q = JSON.parse(JSON.stringify(E.p)); cuota(q, x); ocup(q, y); fijos(q, r); return pick(C.simular(B, q)).A.uaiP; };
      const resolver = (f, lo, hi) => { if (f(lo) >= meta) return { v: lo, ya: true }; if (f(hi) < meta) return { v: hi, no: true }; let a = lo, b = hi; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (f(m) >= meta) b = m; else a = m; } return { v: b }; };
      const pp_ = r => r.ya ? 'ya se cumple' : r.no ? 'no alcanza' : '+' + nf1.format(r.v * 100) + ' pp';
      const pc_ = r => r.ya ? 'ya se cumple' : r.no ? 'no alcanza' : '−' + nf1.format(r.v * 100) + '%';
      const cu_ = r => r.ya ? 'ya se cumple' : r.no ? 'más de 40%' : '+' + nf1.format(r.v * 100) + '%';
      const m0 = mg(xc, yo, 0);
      const ocN = resolver(y => mg(xc, y, 0), 0, 0.6), fiN = resolver(r => mg(xc, yo, r), 0, 0.8), cuN = resolver(x => mg(x, yo, 0), 0, 0.4);
      const filas = [0, 0.02, 0.04, 0.06, 0.08, 0.10].map(x => { const m = mg(x, 0, 0), o = resolver(y => mg(x, y, 0), 0, 0.6), f_ = resolver(r => mg(x, 0, r), 0, 0.8);
        return '<tr' + (Math.abs(x - xc) < 1e-9 ? ' class="sel"' : '') + '><td>+' + nf1.format(x * 100) + '%</td><td class="' + (m < meta ? 'neg' : '') + '">' + fP(m) + '</td><td>' + pp_(o) + '</td><td>' + pc_(f_) + '</td></tr>'; }).join('');
      $('#metares').innerHTML = '<div class="kpis kpis5" style="margin-top:14px">' +
        card('Margen con lo indicado', fP(m0), 'cuota +' + nf1.format(xc * 100) + '% · ocupación +' + nf1.format(yo * 100) + ' pp · meta ' + fP(meta), m0 < meta) +
        card('Ocupación que falta', pp_(ocN), 'con la cuota indicada y los fijos iguales') +
        card('Recorte de gastos fijos', pc_(fiN), 'con la cuota y la ocupación indicadas') +
        card('Cuota necesaria sola', cu_(cuN), 'con la ocupación indicada y los fijos iguales') + '</div>' +
        '<h4 class="sim-h4">Cómo cambia lo que falta según el aumento de cuota</h4><div class="tw"><table class="t compact sim-t"><tr><th>Aumento adicional de cuotas</th><th>Margen resultante</th><th>Puntos de ocupación que faltan (fijos iguales)</th><th>Recorte de fijos que falta (ocupación igual)</th></tr>' + filas + '</table></div>' +
        '<p class="note">Recorte de fijos: personal, arriendo, servicios, mantenimiento y otros de ' + esc(emp ? 'todas las sedes' : sel) + ', en la misma proporción. La ocupación se suma sobre la ocupación objetivo de cada sede, con tope de 100%. El simulador no reduce la conversión cuando sube la cuota.</p>';
    };
    let metaT = null; const metaProg = () => { clearTimeout(metaT); $('#metares').innerHTML = '<p class="muted">Calculando…</p>'; metaT = setTimeout(metaCalc, 350); };
    ['#qmeta', '#qmc', '#qmo'].forEach(id => $(id).addEventListener('input', metaProg));
    setTimeout(metaCalc, 50);
    pintarChip();
  }
  function simDet(k, titulo, cuerpo, abierto) {
    const ab = S.simAbiertos && S.simAbiertos[k] != null ? S.simAbiertos[k] : abierto;
    return '<details class="sim-det" data-dk="' + k + '"' + (ab ? ' open' : '') + '><summary>' + esc(titulo) + '</summary><div class="sim-det-b">' + cuerpo + '</div></details>';
  }
  function simRepintar() {
    const act = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.sp : null;
    renderSim();
    if (act) { const n = document.querySelector('[data-sp="' + (window.CSS && CSS.escape ? CSS.escape(act) : act) + '"]'); if (n) { n.focus({ preventScroll: true }); if (n.select) n.select(); } }
  }
  /** Inscripción y cuota efectivas de un curso en una sede: propias, o generales (pago 2026 si la sede no sube precio). */
  function simPrecioSede(E, n, c) {
    const D = S.ds.sim, pB = (D.escenarios.find(e => e.id === 'base') || E).p.precios, q = E.p.sedes[n] || {}, o = (q.precios || {})[c.c] || {};
    const g = E.p.precios[c.c] || pB[c.c], cong = q.congelar && !(q.precios || {})[c.c];
    return { insc: o.insc != null ? o.insc : cong ? c.p26 : g.insc, cuota: o.cuota != null ? o.cuota : cong ? c.p26 : g.cuota };
  }
  function simCambio(E, el) {
    if (E.bloqueado) return;
    const t = el.dataset.t, path = el.dataset.sp;
    let v;
    if (t === 'fxEmp') { // total mensual de una categoría de gastos fijos para la empresa: escala todas las sedes en la misma proporción
      const b = parseFloat(el.dataset.base), x = parseNum(el.value.trim()), k = path.split('.')[1];
      if (x == null || isNaN(x) || x < 0 || !(b > 0)) { toast('Escriba un valor en pesos.'); simRepintar(); return; }
      const f = x / b; S.ds.sim.base.sedes.forEach(z => { const q = E.p.sedes[z.n] = E.p.sedes[z.n] || {}; q.red = q.red || {}; q.red[k] = 1 - (1 - (q.red[k] || 0)) * f; });
      E.actualizado = new Date().toISOString(); persistir(); setTimeout(simRepintar, 0); return;
    }
    if (t === 'pRef') { // inscripción o cuota de una sede (curso de referencia): ajusta todos los cursos de la sede en la misma proporción
      const [, n, k] = path.split('|'), x = parseNum(el.value.trim()), cur = parseFloat(el.dataset.base);
      if (x == null || isNaN(x) || x <= 0 || !(cur > 0)) { toast('Escriba un valor en pesos.'); simRepintar(); return; }
      const f = x / cur, q = E.p.sedes[n] = E.p.sedes[n] || {}; q.precios = q.precios || {};
      S.ds.sim.base.cursos.forEach(c => { const ef = simPrecioSede(E, n, c); const o = q.precios[c.c] = q.precios[c.c] || {}; o[k] = Math.round(ef[k] * f); });
      E.actualizado = new Date().toISOString(); persistir(); setTimeout(simRepintar, 0); return;
    }
    if (t === 'bool') v = el.checked;
    else if (t === 'fx') {
      const b = parseFloat(el.dataset.base), x = parseNum(el.value.trim());
      if (x == null || isNaN(x) || x < 0 || !(b > 0)) { toast('Escriba un valor en pesos.'); simRepintar(); return; }
      v = 1 - x / b;
    } else {
      const raw = el.value.trim(), neg = /^[−-]/.test(raw);
      v = parseNum(raw.replace(/^[−-]/, ''));
      if (v != null && neg) v = -v;
      if (v == null || isNaN(v)) { toast('Valor inválido.'); simRepintar(); return; }
      if (t === 'pct' || t === 'pctn') v = v / 100;
      if (t === 'mult') v = 1 + v / 100;
      if (t === 'int') v = Math.round(v);
      if ((t === 'pct' || t === 'pesos' || t === 'int') && v < 0) { toast('No se permiten negativos aquí.'); simRepintar(); return; }
      if (/\.oc$|\.red\./.test(path) && v > 1) { toast('Debe estar entre 0% y 100%.'); simRepintar(); return; }
      if (t === 'mult' && v <= 0) { toast('La variación no puede ser de −100% o menos.'); simRepintar(); return; }
      if (/\.cvAj\./.test(path) && v <= -1) { toast('El ajuste no puede ser de −100% o menos.'); simRepintar(); return; }
      if (t === 'int' && v < 1) { toast('Debe ser al menos 1.'); simRepintar(); return; }
    }
    setPath(E.p, path, v); E.actualizado = new Date().toISOString();
    persistir();
    setTimeout(simRepintar, 0);
  }
  function simNombre(titulo, def, ok) {
    const m = modal('<h3>' + esc(titulo) + '</h3><div class="sfield"><input type="text" id="mnom" maxlength="60" value="' + esc(def) + '" style="padding:10px;border:1px solid #E4ECF7;border-radius:8px;font-size:15px"></div><div class="row-actions"><button class="btn ghost" id="mno">Cancelar</button><button class="btn" id="msi">Guardar</button></div>');
    const i = $('#mnom', m); i.focus(); i.select();
    const go = () => { const n = i.value.trim(); if (!n) return; m.remove(); ok(n); };
    $('#mno', m).onclick = () => m.remove(); $('#msi', m).onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  function simMeta(E, B) {
    const v = parseNum($('#qmeta').value); if (v == null) { toast('Escriba el margen meta.'); return; }
    const meta = v / 100; S.simMeta = meta;
    const out = $('#metares'); out.innerHTML = '<p class="muted">Calculando…</p>';
    setTimeout(() => {
      const A0 = simCorrer(E.p).anual;
      const cuotas = C.simResolver(B, E.p, (q, x) => B.cursos.forEach(c => { q.precios[c.c] = { insc: (q.precios[c.c] || {}).insc || c.p26, cuota: c.p26 * (1 + x) }; }), meta, -0.3, 0.6, true);
      const ocup = C.simResolver(B, E.p, (q, x) => B.sedes.forEach(s => { const z = q.sedes[s.n] = q.sedes[s.n] || {}; z.oc = Math.min(1, (z.oc == null ? s.ocBase : z.oc) + x); }), meta, 0, 0.5, true);
      const fijos = C.simResolver(B, E.p, (q, x) => B.sedes.forEach(s => { const z = q.sedes[s.n] = q.sedes[s.n] || {}; z.red = z.red || {}; ['personal', 'arriendo', 'servicios', 'mantenimiento', 'otros'].forEach(k => { z.red[k] = 1 - (1 - (z.red[k] || 0)) * (1 - x); }); }), meta, 0, 0.8, true);
      const txt = r => !r.alcanzable ? 'No alcanza sola' : r.ya ? 'Ya se cumple' : null;
      const falta = A0.ing * meta - A0.uai;
      const man = B.cursos.find(c => c.c === 'Manicure') || B.cursos[0];
      out.innerHTML = '<p>Para un margen de <b>' + fP2(meta) + '</b> con los ingresos actuales del escenario, la empresa necesita una utilidad de ' + fM(A0.ing * meta) + '; hoy tiene ' + fM(A0.uai) + (falta > 0 ? ', así que le faltan cerca de ' + fM(falta) + '.' : ': la meta ya se cumple.') + '</p>' +
        (falta > 0 ? '<div class="grid g3" style="margin-top:12px">' +
          '<div class="esc"><div class="nm">Solo con las cuotas</div><div class="big">' + (txt(cuotas) || (cuotas.x >= 0 ? '+' : '') + fP(cuotas.x)) + '</div><div class="mini-in">Aumento de la cuota sobre el pago 2026, con la inscripción del escenario' + (txt(cuotas) ? '' : ': ' + fPes(man.p26 * (1 + cuotas.x)) + ' por cuota en ' + esc(man.c)) + '</div></div>' +
          '<div class="esc"><div class="nm">Solo con ocupación</div><div class="big">' + (txt(ocup) || '+' + nf1.format(ocup.x * 100) + ' pp') + '</div><div class="mini-in">Puntos de ocupación adicionales en cada una de las 24 sedes</div></div>' +
          '<div class="esc"><div class="nm">Solo con gastos fijos</div><div class="big">' + (txt(fijos) || '−' + fP(fijos.x)) + '</div><div class="mini-in">Recorte parejo en personal, arriendo, servicios, mantenimiento y otros de todas las sedes</div></div></div>' +
          '<p class="note">Cada palanca se calcula sola; en la práctica conviene combinar un poco de cada una y probar la combinación en un escenario editable.</p>' : '');
    }, 30);
  }
  function renderSimCarga() {
    const lateral = '<nav class="side-nav" id="snav"><a href="#" class="volver" id="svolver">‹ Volver al tablero</a></nav>';
    $('#app').innerHTML = shell('Simulador de escenarios', lateral, 'Simulador de escenarios',
      '<main><section class="section"><p class="eyebrow">Simulador de escenarios 2027</p><h2>Cargue el Excel del plan financiero para activar el simulador</h2><div class="divider"></div>' +
      '<p class="lead">El simulador usa el mismo motor de cohortes del plan (grupos, inscritos, deserción, precios y costos por sede y curso). Se carga una sola vez desde el archivo Plan_Financiero_2027_Eleganza_Academia.xlsx y queda guardado cifrado en la base de datos; si el plan cambia, se vuelve a cargar desde el mismo simulador.</p>' +
      '<div class="card" id="simcarga"></div></section></main>' + footer());
    activarShell(false);
    $('#svolver').onclick = e => { e.preventDefault(); history.replaceState(null, '', location.pathname); render(); };
    simZonaExcel($('#simcarga'), null);
    pintarChip();
  }
  function modalSimExcel() {
    const m = modal('<h3>Actualizar el plan y el simulador desde el Excel</h3><p class="muted">Cargue el Excel del plan 2027 guardado con sus valores calculados. Se reemplazan el plan del tablero y los escenarios de referencia del simulador; los escenarios editables y las decisiones del presupuesto vigente se conservan.</p><div id="simcarga"></div><div class="row-actions"><button class="btn ghost" id="mx">Cerrar</button></div>');
    $('#mx', m).onclick = () => m.remove();
    simZonaExcel($('#simcarga', m), m);
  }
  function simZonaExcel(cont, m) {
    cont.innerHTML = '<label class="drop" id="sdrop">Arrastre aquí el Excel del plan 2027 o haga clic para buscarlo<input type="file" id="sfile" accept=".xlsx,.xlsm" hidden></label><div id="sprev"></div>';
    const drop = $('#sdrop', cont), inp = $('#sfile', cont), prev = $('#sprev', cont);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) leer(e.dataTransfer.files[0]); });
    inp.onchange = () => inp.files[0] && leer(inp.files[0]);
    async function leer(file) {
      if (!window.XLSX) { prev.innerHTML = '<p class="down">No se pudo cargar el lector de Excel. Revise la conexión e intente de nuevo.</p>'; return; }
      prev.innerHTML = '<p class="muted">Leyendo ' + esc(file.name) + '… puede tardar unos segundos.</p>';
      await new Promise(r => setTimeout(r, 30));
      try {
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', sheets: ['Motor', 'Cursos', 'Sedes', 'Supuestos', 'Sedes_Criticas', 'Precios_Costos_Sede', 'Calc_Ajuste', 'Calc_SinKit', 'Aperturas', 'Nomina_2027'], dense: true });
        const rows = {}; wb.SheetNames.forEach(n => { if (wb.Sheets[n]) rows[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: true }); });
        const B = C.simDesdeExcel(rows, file.name);
        let PN = null, errPlan = '';
        try { PN = C.planDesdeExcel(rows, file.name); } catch (e) { errPlan = e.message; }
        const totPlan = (P, k) => P ? P.sedes.reduce((a, s) => a + P.plan.base[s][k].reduce((x, y) => x + y, 0), 0) : 0;
        const fijMes = P => P ? P.sedes.reduce((a, s) => a + Object.values(P.fijos[s]).reduce((x, y) => x + y, 0), 0) : 0;
        const PA = S.ds.plan;
        const rb = C.simular(B, C.simPlantilla(B, 'base')).anual, ra = C.simular(B, C.simPlantilla(B, 'acordado')).anual;
        prev.innerHTML = '<dl class="kv"><dt>Archivo</dt><dd>' + esc(file.name) + '</dd><dt>Motor</dt><dd>' + fN(B.filas.length) + ' cohortes de 24 sedes y ' + B.cursos.length + ' cursos</dd>' +
          '<dt>Plan base</dt><dd>Ingresos ' + fM(rb.ing) + ' · utilidad ' + fM(rb.uai) + '</dd><dt>Plan acordado 19-nov</dt><dd>Ingresos ' + fM(ra.ing) + ' · utilidad ' + fM(ra.uai) + '</dd>' +
          (PN ? '<dt>Plan del tablero</dt><dd>Utilidad del plan base ' + (PA ? fM(totPlan(PA, 'uai')) + ' → ' : '') + fM(totPlan(PN, 'uai')) + ' · gastos fijos de sede ' + (PA ? fM(fijMes(PA)) + ' → ' : '') + fM(fijMes(PN)) + ' al mes</dd>' : '') + (PN && PN.nomina ? '<dt>Nómina 2027</dt><dd>' + fN((PN.nomina.total || PN.nomina.totSedes).n) + ' personas · costo ' + fM((PN.nomina.total || PN.nomina.totSedes).c26) + ' → ' + fM((PN.nomina.total || PN.nomina.totSedes).c27) + ' al mes con el mínimo de $' + nf0.format(PN.nomina.sup.sm27 || 0) + '</dd>' : '') + '</dl>' +
          '<p class="muted" style="font-size:13px">Estas cifras deben coincidir con las hojas Plan_2027 y Escenario_Acordado del Excel.' +
          (PN ? ' El plan del tablero (plan base, ajustado, sin kit, metas de las sedes críticas y grupos a abrir) también se reemplaza. En el presupuesto vigente, cada línea de gasto fijo de cada sede se ajusta en la misma proporción que cambió en el plan, así se conservan las decisiones ya tomadas (por ejemplo, un arriendo renegociado).' : ' El plan del tablero no se actualiza: ' + esc(errPlan)) +
          '</p><div class="row-actions"><button class="btn" id="sinc">' + (PN ? 'Guardar plan y simulador' : 'Guardar y abrir el simulador') + '</button></div>';
        $('#sinc', prev).onclick = async () => {
          const D = S.ds.sim = S.ds.sim || {};
          if ((D.v || 1) < 2 && D.escenarios) D.escenarios.forEach(e => { if (!e.bloqueado) B_sedesFix(B, e.p); });
          let nCambios = null; if (PN) nCambios = C.actualizarPlan(S.ds, PN).length;
          D.base = B; simCache.clear(); simSembrar(D); D.v = C.SIM_VERSION;
          if (!D.escenarios.some(e => !e.bloqueado)) { D.escenarios.push({ id: 'u1', nombre: 'Mi escenario', bloqueado: false, p: C.simPlantilla(B, 'acordado'), creado: new Date().toISOString() }); D.activo = 'u1'; }
          if (S.db.ok) { S.dirty = true; await guardarAhora(); } else persistir();
          if (m) m.remove();
          renderSim(); window.scrollTo(0, 0);
          toast((nCambios != null ? 'Plan del tablero actualizado (' + nCambios + ' líneas de gasto fijo ajustadas). ' : '') + (S.db.ok && S.db.estado === 'guardado' ? 'Simulador listo y guardado en la base de datos.' : 'Simulador listo. ' + (S.db.msg || S.db.motivo || '')), 6000);
        };
      } catch (e) { prev.innerHTML = '<p class="down">' + esc(e.message) + '</p>'; }
    }
  }

  // ------------------------------------------------------------ guardar (descarga del dataset cifrado)
  async function guardar(env) {
    S.env = env;
    const blob = new Blob([JSON.stringify(env)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'dataset.json'; document.body.appendChild(a); a.click(); a.remove();
  }
  function modal(html) {
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.innerHTML = '<div class="modal">' + html + '</div>';
    bg.addEventListener('click', e => { if (e.target === bg) bg.remove(); });
    document.body.appendChild(bg); return bg;
  }
  const pasosPublicar = '<ol class="steps-list"><li>En GitHub abra el repositorio <b>DashboardEleganzaAcademia</b> › carpeta <b>data</b>.</li><li><b>Add file › Upload files</b> y suba el <b>dataset.json</b> que se acaba de descargar (reemplaza el anterior).</li><li>Pulse <b>Commit changes</b>. Vercel publica solo en uno o dos minutos.</li></ol>';

  function modalCargar() {
    const m = modal('<h3>Cargar informes a socios</h3><p class="muted">Arrastre uno o varios Excel del informe consolidado por sedes tal como los envía contabilidad (puede seleccionar todos los meses a la vez). El mes se toma del nombre del archivo o de la hoja; revíselo antes de guardar. Si un mes ya existe, se reemplaza. Al incorporarlos quedan guardados en la base de datos.</p>' +
      '<label class="drop" id="drop">Arrastre aquí los archivos .xlsx o haga clic para buscarlos<input type="file" id="file" accept=".xlsx,.xls,.xlsm" multiple hidden></label><div id="prev"></div>' +
      '<div class="row-actions"><button class="btn ghost" id="mx">Cerrar</button></div>');
    $('#mx', m).onclick = () => m.remove();
    const drop = $('#drop', m), inp = $('#file', m);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    const elegir = fl => { const fs = Array.from(fl || []); if (fs.length === 1) leer(fs[0]); else if (fs.length > 1) leerVarios(fs); };
    drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); elegir(e.dataTransfer.files); });
    inp.onchange = () => elegir(inp.files);
    const leerArchivo = async file => {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const rows = {}; wb.SheetNames.forEach(n => rows[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }));
      return C.parseInforme(rows, file.name);
    };
    async function leerVarios(files) {
      const prev = $('#prev', m);
      if (!window.XLSX) { prev.innerHTML = '<p class="down">No se pudo cargar el lector de Excel. Revise la conexión e intente de nuevo.</p>'; return; }
      const ok = [], mal = [];
      for (let i = 0; i < files.length; i++) {
        prev.innerHTML = '<p class="muted">Leyendo ' + (i + 1) + ' de ' + files.length + ': ' + esc(files[i].name) + '…</p>';
        try { const p = await leerArchivo(files[i]); if (!p.periodo) throw new Error('no se detectó el mes; cárguelo solo para elegirlo'); ok.push({ f: files[i], p, T: C.completar(C.sumar(Object.values(p.sedes))) }); }
        catch (e) { mal.push({ f: files[i], e: e.message }); }
      }
      ok.sort((a, b) => a.p.periodo < b.p.periodo ? -1 : 1);
      const rep = ok.map(x => x.p.periodo).filter((k, i, a) => a.indexOf(k) !== i);
      prev.innerHTML = '<table class="t"><tr><th>Mes</th><th>Archivo</th><th>Sedes</th><th>Ingresos</th><th>Utilidad</th><th>Cuadre</th></tr>' +
        ok.map(x => '<tr><td>' + esc(nombreMes(x.p.periodo)) + ((S.ds.reales || {})[x.p.periodo] ? ' <span class="muted">(reemplaza)</span>' : '') + '</td><td style="text-align:left">' + esc(x.f.name) + '</td><td>' + x.p.sedesDetectadas + '</td><td>' + fM(x.T.ing) + '</td><td>' + fM(x.T.uai) + '</td><td class="' + (x.p.control.cuadra ? 'up' : 'down') + '">' + (x.p.control.cuadra ? 'Cuadra' : 'No cuadra') + '</td></tr>').join('') + '</table>' +
        (mal.length ? '<p class="down" style="font-size:13px">No se pueden cargar: ' + mal.map(x => esc(x.f.name) + ' (' + esc(x.e) + ')').join('; ') + '.</p>' : '') +
        (rep.length ? '<p class="down" style="font-size:13px">Hay más de un archivo para ' + rep.map(k => esc(nombreMes(k))).join(', ') + ': se usará el último de la lista.</p>' : '') +
        (ok.some(x => x.p.control.sinClase.length) ? '<p class="down" style="font-size:13px">Cuentas sin clasificar: ' + esc(ok.filter(x => x.p.control.sinClase.length).map(x => nombreMes(x.p.periodo) + ': ' + x.p.control.sinClase.join(', ')).join(' · ')) + '</p>' : '') +
        (ok.length ? '<div class="row-actions"><button class="btn" id="incv">Incorporar ' + ok.length + (ok.length === 1 ? ' mes' : ' meses') + ' y guardar</button></div>' : '');
      if (!ok.length) return;
      $('#incv', m).onclick = async () => {
        for (const x of ok) C.incorporar(S.ds, x.p, x.p.periodo, x.f.name);
        if (S.db.ok) { S.dirty = true; await guardarAhora(); } else await descargarRespaldo();
        fijarMes(ok[ok.length - 1].p.periodo);
        const lista = ok.map(x => nombreMes(x.p.periodo)).join(', ');
        prev.innerHTML = S.db.ok ? (S.db.estado === 'guardado' ? '<p class="up">Se incorporaron ' + esc(lista) + ' y quedaron guardados en la base de datos. Ya los ven todos los que entren con la clave.</p>' : '<p class="down">Se incorporaron los meses pero no se pudo guardar: ' + esc(S.db.msg || '') + '</p>')
          : '<p class="up">Se incorporaron ' + esc(lista) + ' y se descargó <b>dataset.json</b> cifrado.</p><p>Para que todos lo vean en el link:</p>' + pasosPublicar;
        render();
      };
    }
    async function leer(file) {
      const prev = $('#prev', m);
      if (!window.XLSX) { prev.innerHTML = '<p class="down">No se pudo cargar el lector de Excel. Revise la conexión e intente de nuevo.</p>'; return; }
      prev.innerHTML = '<p class="muted">Leyendo ' + esc(file.name) + '…</p>';
      try {
        const p = await leerArchivo(file);
        const T = C.completar(C.sumar(Object.values(p.sedes)));
        const anios = [2025, 2026, 2027, 2028];
        const per = p.periodo ? C.keyParts(p.periodo) : { y: 2026, m: 1 };
        prev.innerHTML = '<dl class="kv"><dt>Archivo</dt><dd>' + esc(file.name) + '</dd><dt>Hoja leída</dt><dd>' + esc(p.hoja) + '</dd><dt>Sedes detectadas</dt><dd>' + p.sedesDetectadas + ' de 24</dd>' +
          '<dt>Mes del informe</dt><dd><select id="pm">' + C.MESES.map((n, i) => '<option value="' + (i + 1) + '"' + (i + 1 === per.m ? ' selected' : '') + '>' + n + '</option>').join('') + '</select> <select id="py">' + anios.map(y => '<option' + (y === per.y ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>' + (p.periodo ? '' : ' <span class="down">no se detectó: elíjalo</span>') + '</dd>' +
          '<dt>Ingresos netos</dt><dd>' + fM(T.ing) + '</dd><dt>Margen de contribución</dt><dd>' + fP(T.mcP) + '</dd><dt>Utilidad antes de impuestos</dt><dd>' + fM(T.uai) + '</dd>' +
          '<dt>Cuadre con la columna total</dt><dd class="' + (p.control.cuadra ? 'up' : 'down') + '">' + (p.control.cuadra ? 'Cuadra' : 'No cuadra: ' + fM(p.control.ingresosSedes) + ' vs ' + fM(p.control.ingresosColumnaTotal)) + '</dd>' +
          (p.control.sinClase.length ? '<dt>Cuentas sin clasificar</dt><dd class="down">' + esc(p.control.sinClase.join(', ')) + '</dd>' : '') + '</dl>' +
          '<div class="row-actions"><button class="btn" id="inc">Incorporar y guardar</button></div>';
        $('#inc', m).onclick = async () => {
          const k = C.keyOf(+$('#py', m).value, +$('#pm', m).value);
          C.incorporar(S.ds, p, k, file.name);
          if (S.db.ok) { S.dirty = true; await guardarAhora(); } else await descargarRespaldo();
          fijarMes(k);
          prev.innerHTML = S.db.ok ? (S.db.estado === 'guardado' ? '<p class="up">Se incorporó ' + esc(nombreMes(k)) + ' y quedó guardado en la base de datos. Ya lo ven todos los que entren con la clave.</p>' : '<p class="down">Se incorporó ' + esc(nombreMes(k)) + ' pero no se pudo guardar: ' + esc(S.db.msg || '') + '</p>')
            : '<p class="up">Se incorporó ' + esc(nombreMes(k)) + ' y se descargó <b>dataset.json</b> cifrado.</p><p>Para que todos lo vean en el link:</p>' + pasosPublicar;
          render();
        };
      } catch (e) { prev.innerHTML = '<p class="down">' + esc(e.message) + '</p>'; }
    }
  }

  function modalConfig() {
    const cargas = (S.ds.cargas || []).slice(0, 12);
    const m = modal('<h3>Configuración</h3>' +
      '<h4 style="font-family:var(--sora);margin:18px 0 6px">Cambiar la clave de acceso</h4><p class="muted">Mínimo 10 caracteres. La clave nueva queda guardada de inmediato y la anterior deja de funcionar para todos. Si se olvida, no hay forma de recuperar los datos.</p>' +
      '<div style="display:grid;gap:8px;max-width:360px"><input type="password" id="c1" placeholder="Nueva clave" class="field" style="padding:10px;border:1px solid #E4ECF7;border-radius:8px"><input type="password" id="c2" placeholder="Repita la nueva clave" style="padding:10px;border:1px solid #E4ECF7;border-radius:8px"><button class="btn" id="cc">Cambiar clave</button></div><div id="cmsg"></div>' +
      '<h4 style="font-family:var(--sora);margin:24px 0 6px">Meses cargados</h4>' +
      '<table class="t"><tr><th>Mes</th><th>Archivo</th><th>Cargado</th><th></th></tr>' + C.mesesReales(S.ds).map(k => '<tr><td>' + nombreMes(k) + '</td><td style="text-align:left">' + esc(S.ds.reales[k].archivo) + '</td><td>' + esc((S.ds.reales[k].cargado || '').slice(0, 10)) + '</td><td><button class="btn ghost small" data-del="' + k + '">Quitar</button></td></tr>').join('') + '</table>' +
      '<h4 style="font-family:var(--sora);margin:24px 0 6px">Últimas cargas</h4><p class="muted" style="font-size:13px">' + (cargas.map(c => esc(c.fecha.slice(0, 10)) + ' · ' + esc(nombreMes(c.periodo)) + ' · ' + esc(c.archivo)).join('<br>') || 'Sin cargas') + '</p>' +
      '<h4 style="font-family:var(--sora);margin:24px 0 6px">Base de datos</h4><p class="muted" style="font-size:13px">' + (S.db.ok ? 'Conectada. Versión ' + S.db.version + (S.db.ultimo ? ', guardada el ' + esc(new Date(S.db.ultimo).toLocaleString('es-CO')) : '') + '. Se conservan las últimas 10 versiones como historial.' : esc(S.db.motivo)) + '</p>' +
      '<div class="row-actions"><button class="btn ghost" id="mresp">Descargar respaldo</button><button class="btn ghost" id="mx">Cerrar</button><button class="btn ghost" id="salir">Salir</button></div>');
    $('#mresp', m).onclick = () => descargarRespaldo().then(() => toast('Respaldo descargado.'));
    $('#mx', m).onclick = () => m.remove();
    $('#salir', m).onclick = async () => { if (S.db.estado === 'pendiente' || S.db.estado === 'guardando') await guardarAhora(); S.ds = null; S.key = null; S.auth = null; m.remove(); renderLogin(); };
    $('#cc', m).onclick = async () => {
      const a = $('#c1', m).value, b = $('#c2', m).value;
      if (a.length < 10) { $('#cmsg', m).innerHTML = '<p class="down">La clave debe tener al menos 10 caracteres.</p>'; return; }
      if (a !== b) { $('#cmsg', m).innerHTML = '<p class="down">Las claves no coinciden.</p>'; return; }
      const nk = await C.newKey(a);
      if (S.db.ok) {
        $('#cmsg', m).innerHTML = '<p class="muted">Guardando…</p>';
        const ok = await guardarAhora(nk);
        $('#cmsg', m).innerHTML = ok ? '<p class="up">Clave cambiada y guardada. Desde ahora se entra con la clave nueva.</p>' : '<p class="down">No se cambió la clave: ' + esc(S.db.msg || '') + '</p>';
      } else {
        S.key = nk.key; S.salt = nk.salt; S.auth = nk.auth; S.authHash = nk.authHash;
        await descargarRespaldo();
        $('#cmsg', m).innerHTML = '<p class="up">Clave cambiada. Se descargó dataset.json con la nueva clave.</p>' + pasosPublicar;
      }
    };
    m.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const k = b.dataset.del;
      if (!window.confirm('¿Quitar ' + nombreMes(k) + ' del tablero? El cambio se guarda para todos.')) return;
      delete S.ds.reales[k];
      if (S.mes === k) fijarMes();
      if (S.db.ok) { S.dirty = true; await guardarAhora(); } else await descargarRespaldo();
      m.remove(); render(); toast(S.db.ok ? 'Mes quitado y guardado.' : 'Mes quitado. Suba el dataset.json descargado a GitHub para publicarlo.', 6000);
    });
  }

  boot();
})();
