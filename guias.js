/* Pantalla de Mercadeo: Tracking, Nueva guía y Envío masivo. No escanea, no recibe y no configura. */
PORTAL = 'guias';
var S = { guias: [], agencias: [], pref: {}, ajustes: Object.assign({}, AJUSTES_BASE), cargado: false, q: '', fil: '', cu: '', de: '', ha: '', ver: 60, total: 0, busc: 0 };
var APP = $('#app'); dialogos();
var IP = { GEN: 'caja', E_GYE: 'cedis', E_UIO: 'cedis', S_GYE: 'camion', S_UIO: 'camion', FIN: 'punto', ANU: 'anular' };
var ENV = null;   // el envío que se está armando
function parcial(g) { return g.fin && g.fin.b.length < g.bultos; }
function chip(g) { return '<span class="es ' + (parcial(g) ? 'nov' : enCamino(g) ? 'RUTA' : g.estado) + '">' + ico(IP[g.estado], 16) + esc(parcial(g) ? 'Llegó ' + g.fin.b.length + ' de ' + g.bultos : nombrePaso(g.estado)) + '</span>'; }
function quieta(g) { return !g.fin && g.estado !== 'ANU' && Date.now() - Date.parse(g.mod) > S.ajustes.diasAlerta * DIA; }
function problema(g) { return g.estado !== 'ANU' && (!!g.nov || quieta(g)); }
function poner(g) { var i = S.guias.findIndex(function (x) { return x.n === g.n; }); if (i < 0) S.guias.unshift(g); else S.guias[i] = g; }
function ordenar() { S.guias.sort(function (a, b) { return a.fecha === b.fecha ? (a.n < b.n ? 1 : -1) : a.fecha < b.fecha ? 1 : -1; }); }
function formato() { return S.pref.formato || 'a4'; }
function alSalir() { S.cargado = false; S.guias = []; S.pref = {}; pintar(); }
async function traer(callado) {
  var r = await api('datos'); if (!r.ok) { if (!callado) avisar(r.mensaje, 'mal'); return false; }
  YO = r.yo; S.ajustes = r.ajustes; S.pref = r.pref || {}; S.agencias = r.agencias.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es', { numeric: true }); });
  var viejas = S.guias.filter(function (g) { return !r.guias.some(function (x) { return x.n === g.n; }); }); S.guias = r.guias.concat(PRUEBA ? [] : viejas); ordenar(); S.cargado = true; return true;
}

/* ---------- navegación: inicio con tres botones, y adentro siempre "Inicio" para volver ---------- */
var vista = '', VISTAS = { inicio: vInicio, tracking: vTracking, nueva: vNueva, masivo: vMasivo, ajustes: vAjustes };
function ir(v) { if (location.hash === '#' + v) pintar(); else location.hash = v; }
async function pintar() {
  if (PANEL.open) PANEL.close(); if (HOJA.open) HOJA.close();
  $('#cab').innerHTML = marca('Registro Único de Traslados a Agencias'); 
  if (!PRUEBA && !YO && !leeSesion()) { vista = ''; pantallaCorreo(APP, 'Entra con tu correo', 'Te enviamos un código. No hay contraseñas.', 'nombre@cresa.ec', pintar); return; }
  if (!S.cargado) { APP.innerHTML = '<div class="vac">' + ico('camion', 40) + 'Cargando…</div>'; if (!await traer()) { if (YO) { APP.innerHTML = '<div class="vac"><p>No se pudo cargar.</p><br><button class="bt" id="re">' + ico('actualizar') + 'Reintentar</button></div>'; $('#re').onclick = pintar; } return; } }
  var h = location.hash.slice(1); vista = VISTAS[h] ? h : 'inicio';
  $('#cab').innerHTML = marca('Registro Único de Traslados a Agencias').replace(/<\/div>$/, '<div class="quien">' + '<button id="aj" aria-label="Mis datos">' + ico('ajustes', 20) + '</button>' + (PRUEBA ? '' : '<button id="sal" aria-label="Salir">' + ico('salir', 20) + '</button>') + '</div></div>');
  $('#aj').onclick = function () { ir('ajustes'); }; if ($('#sal')) $('#sal').onclick = salir;
  if (vista !== 'nueva' && vista !== 'masivo') ENV = null; pantalla(S.pref.area ? VISTAS[vista] : vPrimera);
}
function pantalla(f) { $('#aviso').className = ''; APP.style.animation = 'none'; void APP.offsetWidth; APP.style.animation = ''; window.scrollTo(0, 0); f(); }
window.addEventListener('hashchange', pintar);
/* Encabezado de cada pantalla: volver + una sola pregunta */
function cabeza(t, sub, atras) { setTimeout(function () { var b = $('#atras'); if (b) b.onclick = atras || function () { ir('inicio'); }; }); return '<button type="button" class="atras" id="atras">' + ico('sig', 22) + (atras ? 'Atrás' : 'Inicio') + '</button><h1 class="preg">' + t + '</h1>' + (sub ? '<p class="g subp">' + sub + '</p>' : ''); }

function vInicio() {
  var n = S.guias.filter(problema).length;
  APP.innerHTML = '<div class="tres"><button data-v="tracking"><i>' + ico('ruta', 64) + '</i><b>Tracking</b><span>¿Dónde está mi envío?</span>' + (n ? '<em>' + plural(n, 'necesita atención', 'necesitan atención') + '</em>' : '') + '</button><button data-v="nueva"><i>' + ico('caja', 64) + '</i><b>Nueva guía</b><span>Para una agencia</span></button><button data-v="masivo"><i>' + ico('masivo', 64) + '</i><b>Envío masivo</b><span>Para varias agencias</span></button></div>' + (PRUEBA ? '<p class="g ejem">Estás viendo envíos de ejemplo. <button id="lim">Borrarlos</button></p>' : '');
  $$('.tres button').forEach(function (b) { b.onclick = function () { S.q = S.fil = S.cu = ''; ir(b.dataset.v); }; });
  if ($('#lim')) $('#lim').onclick = function () { bdLocal.vaciar(); traer().then(vInicio); avisar('Listo, ya no hay ejemplos.'); };
}

/* ---------- tracking ---------- */
var FIL = [['', 'Todas', function () { return true; }], ['sin', 'Por salir', function (g) { return g.estado === 'GEN'; }], ['camino', 'En camino', function (g) { return !g.fin && g.mov.length && g.estado !== 'ANU'; }], ['ok', 'Recibidas', function (g) { return !!g.fin; }], ['mal', 'Con problema', problema]];
var CU = [['', 'Cualquier fecha'], ['hoy', 'Hoy'], ['ayer', 'Ayer'], ['mes', 'Este mes'], ['dia', 'Elegir día'], ['rango', 'Entre dos fechas']];
function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function aFecha(s, mas) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2] + (mas || 0)); }
/* Fechas elegidas, en hora local. Devuelve [desde, hasta) o null si no hay filtro */
function periodo() {
  var h = new Date(), y = h.getFullYear(), m = h.getMonth(), d = h.getDate();
  if (S.cu === 'hoy') return [new Date(y, m, d), new Date(y, m, d + 1)]; if (S.cu === 'ayer') return [new Date(y, m, d - 1), new Date(y, m, d)]; if (S.cu === 'mes') return [new Date(y, m, 1), new Date(y, m, d + 1)];
  if (S.cu === 'dia' && S.de) return [aFecha(S.de), aFecha(S.de, 1)]; if (S.cu === 'rango' && S.de && S.ha) return S.de <= S.ha ? [aFecha(S.de), aFecha(S.ha, 1)] : [aFecha(S.ha), aFecha(S.de, 1)]; return null;
}
function vTracking() {
  APP.innerHTML = cabeza('¿Qué envío buscas?') + '<div class="busca grande">' + ico('buscar', 24) + '<input id="q" type="text" placeholder="Ciudad, agencia o número" autocomplete="off"></div><p class="preg2">¿Cuándo lo enviaste?</p><div class="chips" id="cu">' + CU.map(function (c) { return '<button data-c="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div><div class="fila fechas" id="fe" hidden><input type="date" id="de" aria-label="Día" max="' + ymd(new Date()) + '"><span id="fy">hasta</span><input type="date" id="ha" aria-label="Hasta" max="' + ymd(new Date()) + '"></div><p class="preg2">¿Cómo va?</p><div class="chips" id="es"></div><div id="li"></div>';
  $('#q').value = S.q; $('#de').value = S.de; $('#ha').value = S.ha; $('#q').oninput = function () { S.q = this.value; S.ver = 60; lista(); pedir(500); };
  $$('#cu button').forEach(function (b) { b.onclick = function () { S.cu = b.dataset.c; S.ver = 60; if (S.cu === 'dia' || S.cu === 'rango') setTimeout(function () { try { $('#de').showPicker(); } catch (e) { $('#de').focus(); } }); lista(); pedir(0); }; });
  $('#de').onchange = function () { S.de = this.value; S.ver = 60; lista(); pedir(0); }; $('#ha').onchange = function () { S.ha = this.value; S.ver = 60; lista(); pedir(0); }; lista(); if (S.cu || S.q) pedir(0);
}
/* Lo reciente ya está en la pantalla; lo antiguo se pide al histórico, que guarda todo */
var tPed; function pedir(ms) {
  clearTimeout(tPed); S.busc++; if (PRUEBA || (!S.cu && S.q.trim().length < 3) || ((S.cu === 'dia' || S.cu === 'rango') && !periodo())) return; var yo = S.busc;
  tPed = setTimeout(async function () { var p = periodo(); if ($('#hist')) $('#hist').hidden = false; var r = await api('historial', { q: S.q, desde: p && p[0].toISOString(), hasta: p && p[1].toISOString() }); if (yo !== S.busc || vista !== 'tracking') return; if (!r.ok) { lista(); avisar(r.mensaje, 'mal'); return; } var m = new Map(S.guias.map(function (g) { return [g.n, g]; })); r.guias.forEach(function (g) { m.set(g.n, g); }); S.guias = Array.from(m.values()); ordenar(); lista(); if (r.total > r.guias.length) avisar('Hay ' + r.total + ' envíos. Muestro los 1500 más recientes; elige menos días.'); }, ms);
}
function delPeriodo() {
  var T = sinTildes(S.q).split(' ').filter(Boolean), num = S.q.replace(/\D/g, ''), p = periodo(); if ((S.cu === 'dia' || S.cu === 'rango') && !p) return [];
  return S.guias.filter(function (g) { if (p) { var t = Date.parse(g.fecha); if (t < +p[0] || t >= +p[1]) return false; } if (!T.length || (num.length >= 4 && g.n.includes(num.slice(0, 10)))) return true; var x = textoGuia(g); return T.every(function (q) { return x.includes(q); }); });
}
function filtradas() { return delPeriodo().filter(FIL.find(function (x) { return x[0] === S.fil; })[2]); }
var DS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], ML = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function nombreDia(f) { var d = new Date(f), k = ymd(d), h = new Date(), a = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1); return (k === ymd(h) ? 'Hoy, ' : k === ymd(a) ? 'Ayer, ' : DS[d.getDay()] + ' ') + d.getDate() + ' de ' + ML[d.getMonth()] + (d.getFullYear() !== h.getFullYear() ? ' de ' + d.getFullYear() : ''); }
function lista() {
  if (!$('#li')) return; var B = delPeriodo(), l = B.filter(FIL.find(function (x) { return x[0] === S.fil; })[2]), v = l.slice(0, S.ver), sinDia = (S.cu === 'dia' || S.cu === 'rango') && !periodo(), dias = {};
  $$('#cu button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.c === S.cu); }); $('#fe').hidden = S.cu !== 'dia' && S.cu !== 'rango'; $('#ha').hidden = $('#fy').hidden = S.cu !== 'rango';
  $('#es').innerHTML = FIL.map(function (f) { return '<button data-f="' + f[0] + '" aria-pressed="' + (f[0] === S.fil) + '">' + f[1] + ' <b>' + B.filter(f[2]).length + '</b></button>'; }).join(''); $$('#es button').forEach(function (b) { b.onclick = function () { S.fil = b.dataset.f; S.ver = 60; lista(); }; });
  l.forEach(function (g) { var k = ymd(new Date(g.fecha)), d = dias[k] = dias[k] || { t: 0, r: 0 }; d.t++; if (g.fin) d.r++; }); var ant = '';
  $('#li').innerHTML = '<p class="g" id="hist" hidden>' + 'Buscando en el histórico…</p>' + (l.length ? v.map(function (g) { var k = ymd(new Date(g.fecha)), cab = ''; if (k !== ant) { cab = (ant ? '</div>' : '') + '<h2 class="dia">' + nombreDia(g.fecha) + '<span>' + plural(dias[k].t, 'envío', 'envíos') + ', ' + (dias[k].r === dias[k].t ? (dias[k].t === 1 ? 'recibido' : 'todos recibidos') : dias[k].r + ' de ' + dias[k].t + ' recibidos') + '</span></h2><div class="reg">'; ant = k; }
    return cab + '<button class="tk" data-g="' + g.n + '"><span><b>' + esc(g.ciudad) + '</b><span>' + esc(g.agencia) + '</span><span class="g ch">' + esc(g.contenido) + '</span></span><span class="tk-e">' + chip(g) + (g.nov && !parcial(g) ? '<span class="es nov">' + ico('alerta', 16) + esc(g.nov.t) + '</span>' : quieta(g) ? '<span class="ch" style="color:var(--co);font-weight:600">' + (enCamino(g) ? 'El jefe no confirma' : 'No se ha movido') + ', ' + hace(g.mod) + '</span>' : '<span class="g ch">' + fechaCorta(g.mod, true) + '</span>') + '</span>' + ico('sig', 22) + '</button>'; }).join('') + '</div>' : '<div class="vac">' + ico(sinDia ? 'reloj' : 'caja', 40) + (sinDia ? 'Elige la fecha arriba.' : S.cu || S.q || S.fil ? 'No hay envíos así.' : 'Todavía no hay envíos.') + '</div>') +
    '<div class="fila" style="justify-content:center;margin-top:16px">' + (l.length > v.length ? '<button class="bt cla" id="mas">Ver más</button>' : '') + (l.length ? '<button class="enl" id="xls">Bajar esta lista a Excel</button>' : '') + '</div>';
  $$('.tk').forEach(function (b) { b.onclick = function () { verGuia(b.dataset.g); }; }); if ($('#mas')) $('#mas').onclick = function () { S.ver += 200; lista(); };
  if ($('#xls')) $('#xls').onclick = function () { var iso = function (f) { return f ? new Date(f).toLocaleString('sv').slice(0, 16) : ''; }; bajarCSV([['Guía', 'Estado', 'Ciudad', 'Agencia', 'Código', 'Contenido', 'Bultos', 'Envío', 'Envía', 'Creada', 'Llegó a CEDIS Guayaquil', 'Salió de CEDIS Guayaquil', 'Llegó a CEDIS Quito', 'Salió de CEDIS Quito', 'Recibida', 'Recibió', 'Problema']].concat(l.map(function (g) { var a = function (p) { var m = g.mov.find(function (x) { return x.p === p; }); return m ? iso(m.f) : ''; }; return [mostrarNumero(g.n), nombrePaso(g.estado), g.ciudad, g.agencia, g.cod, g.contenido, g.bultos, g.lote, g.remitente, iso(g.fecha), a('E_GYE'), a('S_GYE'), a('E_UIO'), a('S_UIO'), g.fin ? iso(g.fin.f) : '', g.fin ? g.fin.q : '', g.nov ? g.nov.t : '']; })), 'Envios RUTA.csv'); };
}
function linea(g) {
  var P = [{ i: 'nueva', t: 'Guía creada', f: g.fecha, q: g.creo || g.remitente }].concat(g.mov.map(function (m) { return { i: IP[m.p], t: nombrePaso(m.p), f: m.f, q: m.q, x: [m.b.length < g.bultos ? m.b.length + ' de ' + g.bultos + ' bultos' : ''].filter(Boolean).join(' · ') }; }));
  if (g.fin) P.push({ i: 'punto', t: nombrePaso('FIN'), f: g.fin.f, q: g.fin.q, x: parcial(g) ? g.fin.b.length + ' de ' + g.bultos + ' bultos' : '', fi: 1 }); else if (g.estado !== 'ANU') P.push({ i: 'punto', t: 'Falta que el jefe de agencia confirme', p: 1 });
  return '<div class="tl">' + P.map(function (p, i) { return '<div class="' + (p.p ? '' : 'he ') + (!g.fin && i === P.length - 2 ? 'ah ' : '') + (p.fi ? 'fi' : '') + '"><span class="n">' + ico(p.i, 21) + '</span><span class="' + (p.p ? 'pd' : '') + '"><b>' + esc(p.t) + '</b><span class="g ch">' + (p.p ? 'Con foto, desde su celular' : fechaCorta(p.f, true) + ' · ' + esc(p.q) + (p.x ? ' · ' + esc(p.x) : '')) + '</span></span></div>'; }).join('') + '</div>';
}
async function ponerFoto(el, n, i) { var r = await api('foto', { n: n, i: i }); if (r.ok && /^data:image\/jpeg;base64,/.test(r.foto)) { var im = new Image(); im.className = 'fotoe'; im.alt = 'Foto de la llegada'; im.src = r.foto; im.style.marginBottom = '14px'; el.replaceWith(im); } else el.textContent = 'No se pudo cargar la foto.'; }
function verGuia(n) {
  var g = S.guias.find(function (x) { return x.n === n; }); if (!g) return; var fo = g.fotos || [], lo = g.li ? S.guias.filter(function (x) { return x.li === g.li && x.estado !== 'ANU'; }) : [];
  PANEL.innerHTML = '<div class="fila" style="align-items:start;flex-wrap:nowrap"><div style="flex:1"><p class="ciu">' + esc(g.ciudad) + '</p><p style="margin-top:7px;font-weight:600">' + esc(g.agencia) + '</p><p class="g">' + esc(g.contenido) + ' · ' + plural(g.bultos, 'bulto', 'bultos') + '</p></div>' + cerrarBt() + '</div>' +
    (g.nov ? '<div class="nota mal" style="margin-top:16px">' + ico('alerta') + '<div style="flex:1"><b>' + esc(g.nov.t) + '</b><div>' + esc(g.nov.n) + '</div></div><button class="bt cla ch" id="gres">Resuelto</button></div>' : '') +
    (g.estado === 'ANU' ? '<div style="margin-top:14px">' + chip(g) + '</div>' : '') + linea(g) + fo.map(function (x, i) { return '<div class="fotoe vac" data-f="' + i + '">Cargando la foto…</div>'; }).join('') + (g.notaFinal ? '<p class="g" style="margin-bottom:14px">' + esc(g.notaFinal) + '</p>' : '') +
    '<dl class="dt">' + [['Guía', mostrarNumero(g.n)], ['Enviada', fechaCorta(g.fecha, true) + ' de ' + new Date(g.fecha).getFullYear()], ['Dirección', g.direccion], ['Jefe', g.jefe], ['Celular', g.telefono], ['Nota', g.obs], ['Envía', g.remitente], ['Envío', g.lote]].filter(function (x) { return x[1]; }).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>' +
    '<div class="fila" style="margin-top:24px">' + (g.estado !== 'ANU' && !g.fin ? '<button class="bt" id="gi">' + ico('imprimir') + 'Imprimir otra vez</button>' + (lo.length > 1 ? '<button class="bt cla" id="gl">Imprimir las ' + lo.length + ' del envío</button>' : '') : '') + (g.estado === 'GEN' ? '<button class="bt pe" id="ga">Anular</button>' : '') + '</div>';
  if (!PANEL.open) PANEL.showModal(); $$('[data-f]', PANEL).forEach(function (e) { ponerFoto(e, n, e.dataset.f); });
  var refresca = function (r, m) { if (!r.ok) { avisar(r.mensaje, 'mal'); return; } poner(r.guia); if (vista === 'tracking') vTracking(); verGuia(n); avisar(m); };
  if ($('#gi')) $('#gi').onclick = function () { ocupado(this, function () { return descargarPDF([g]); }); };
  if ($('#gl')) $('#gl').onclick = function () { ocupado(this, function () { return descargarPDF(lo.sort(function (a, b) { return a.n < b.n ? -1 : 1; })); }); };
  if ($('#gres')) $('#gres').onclick = async function () { if (!await confirmar('¿Ya se resolvió?', '<p>' + esc(g.nov.t) + ', ' + esc(g.agencia) + '</p>')) return; ocupado(this, async function () { refresca(await api('resolver', { n: n }), 'Listo, problema resuelto.'); }); };
  if ($('#ga')) $('#ga').onclick = async function () { if (!await confirmar('¿Anular esta guía?', '<p class="ciu">' + esc(g.ciudad) + '</p><p><b>' + esc(g.agencia) + '</b></p><p>Ya no se podrá usar y no se puede deshacer.</p>', 'No, dejarla')) return; ocupado(this, async function () { refresca(await api('anular', { n: n }), 'Guía anulada.'); }); };
}

/* ---------- lo que comparten nueva guía y envío masivo ---------- */
function preguntaQue(titulo, sub, bot, atras, seguir) {
  APP.innerHTML = '<form class="paso">' + cabeza(titulo, sub, atras) + '<input id="con" class="gde" maxlength="300" placeholder="Ej.: POP SMC y Tundra" aria-label="Qué envías" autocomplete="off"><p class="preg2">' + (ENV.masivo ? '¿Cuántos bultos por agencia?' : '¿Cuántos bultos?') + '</p><div class="num gde"><button type="button" data-d="-1" aria-label="Uno menos">−</button><input id="bul" inputmode="numeric" value="1" aria-label="Bultos"><button type="button" data-d="1" aria-label="Uno más">+</button></div><label class="chk"><input type="checkbox" id="fra">Es frágil</label><button type="button" class="enl" id="mn">Agregar una nota</button><input id="obs" maxlength="300" placeholder="Ej.: armar junto a la vitrina" aria-label="Nota" hidden><button class="bt gr alto">' + bot + '</button></form>';
  $('#con').value = ENV.contenido || S.pref.contenido || ''; $('#bul').value = ENV.bultos || 1; $('#fra').checked = !!ENV.fragil; $('#obs').value = ENV.obs || ''; if (ENV.obs) { $('#obs').hidden = false; $('#mn').hidden = true; }
  masMenos(APP); $('#mn').onclick = function () { $('#obs').hidden = false; this.hidden = true; $('#obs').focus(); }; $('#con').focus();
  $('form').onsubmit = function (e) { e.preventDefault(); var b = Math.floor(+$('#bul').value); ENV.contenido = $('#con').value.trim(); ENV.fragil = $('#fra').checked; ENV.obs = $('#obs').value.trim(); if (!ENV.contenido) { avisar('Escribe qué envías.', 'mal'); $('#con').focus(); return; } if (!(b >= 1 && b <= 99)) { avisar('Los bultos van de 1 a 99.', 'mal'); return; } ENV.bultos = b; seguir($('.bt.alto')); };
}
async function crear(boton, lote, items) {
  var ags = items.map(function (x) { return S.agencias.find(function (a) { return a.codigo === x.cod; }); }), tot = items.reduce(function (a, x) { return a + x.bultos; }, 0), x = items[0], ok;
  if (items.length === 1) ok = await confirmar('Estás haciendo una guía para:', '<p class="ciu">' + esc(ags[0].ciudad) + '</p><p><b>' + esc(ags[0].nombre) + '</b></p><p>' + esc(x.contenido) + ' · ' + plural(x.bultos, 'bulto', 'bultos') + (x.fragil ? ' · frágil' : '') + '</p>', 'Corregir');
  else {
    var cad = {}; ags.forEach(function (a) { cad[a.cadena || 'Otras'] = (cad[a.cadena || 'Otras'] || 0) + 1; }); var igual = items.every(function (y) { return y.contenido === x.contenido; });
    ok = await confirmar('Estás haciendo ' + items.length + ' guías para:', '<p>' + Object.keys(cad).sort().map(function (c) { return '<b>' + esc(c) + '</b> ' + cad[c]; }).join(' · ') + '</p>' + (items.length <= 6 ? '<p>' + ags.map(function (a) { return esc(a.nombre); }).join(', ') + '</p>' : '') + '<p>' + (igual ? esc(x.contenido) : 'Contenidos distintos') + ' · ' + plural(tot, 'bulto', 'bultos') + ' en total</p>', 'Corregir');
  }
  if (!ok) return; await ocupado(boton, async function () { var r = await api('crear', { lote: lote, items: items.map(function (x) { return Object.assign({ remitente: S.pref.nombre, area: S.pref.area }, x); }) }); if (!r.ok) { avisar(r.mensaje, 'mal'); return; } S.guias = r.guias.slice().reverse().concat(S.guias); ENV = { hecho: r.guias }; pantalla(function () { listo(r.guias); }); }); }
function listo(gs) {
  var f = formato(), u = gs.length === 1;
  APP.innerHTML = '<div class="paso listo">' + ico('listo', 76) + '<h1 class="preg">' + (u ? 'Guía lista' : gs.length + ' guías listas') + '</h1><p class="g subp">' + (u ? 'Imprímela y pégala en ' + (gs[0].bultos > 1 ? 'cada bulto.' : 'el bulto.') : 'Imprímelas y pega una en cada bulto. La primera hoja va encima de todo, para la bodega.') + '</p><button class="bt cor gr alto" id="im">' + ico('imprimir', 28) + 'Descargar para imprimir</button><button class="enl" id="fo">' + (f === 'a4' ? 'Usar etiquetas de 10×15' : 'Usar hojas A4 (2 por hoja)') + '</button><div class="papel' + (f === 'a4' ? '' : ' chi') + '">' + vistaGuia(gs[0], f, 1) + '</div><div class="fila" style="justify-content:center;margin-top:18px"><button class="bt cla" id="ot">Hacer otra</button><button class="bt cla" id="in">Inicio</button></div></div>';
  $('#im').onclick = function () { ocupado(this, function () { return descargarPDF(gs); }); }; $('#fo').onclick = function () { S.pref.formato = f === 'a4' ? '10x15' : 'a4'; api('preferencias', { pref: S.pref }); listo(gs); }; $('#ot').onclick = function () { ENV = null; pintar(); }; $('#in').onclick = function () { ir('inicio'); };
}
async function descargarPDF(l) {
  if (!l.length) return; if (!window.jspdf) await cargar('vendor/jspdf.umd.min.js');
  var b = await pdfGuias(l, formato(), function (a, t) { avisar('Preparando ' + a + ' de ' + t + '…'); });
  if (await bajar(b, l.length === 1 ? 'Guia ' + mostrarNumero(l[0].n) + ' ' + sinTildes(l[0].ciudad) + '.pdf' : 'Guias RUTA ' + new Date().toLocaleDateString('sv') + ' (' + l.length + ').pdf')) avisar('PDF descargado. Ábrelo e imprime.');
}
function bajarCSV(F, n) { return bajar(new Blob(['\ufeff' + F.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (/^[=+@]/.test(c)) c = "'" + c; return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n')], { type: 'text/csv' }), n); }

/* ---------- nueva guía: ¿a dónde? → ¿qué? → imprimir ---------- */
function vNueva() {
  if (!ENV || ENV.masivo || ENV.hecho) ENV = {};
  if (ENV.ag) return preguntaQue('¿Qué envías?', 'Para <b>' + esc(ENV.ag.nombre) + '</b>, ' + esc(ENV.ag.ciudad), 'Crear guía', function () { ENV.ag = null; pantalla(vNueva); }, function (b) { crear(b, '', [{ cod: ENV.ag.codigo, contenido: ENV.contenido, bultos: ENV.bultos, fragil: ENV.fragil, obs: ENV.obs }]); });
  APP.innerHTML = '<div class="paso">' + cabeza('¿A dónde va?') + '<div class="busca grande">' + ico('buscar', 24) + '<input id="q" type="text" placeholder="Escribe la agencia o la ciudad" autocomplete="off"></div><div class="reg" id="li"></div></div>';
  var mia = miCadena();
  function ver() { var T = sinTildes($('#q').value).split(' ').filter(Boolean), solo = mia && !ENV.todas && !T.length, l = S.agencias.filter(function (a) { if (solo && a.cadena !== mia) return false; var t = sinTildes([a.nombre, a.ciudad, a.codigo, a.anterior].join(' ')); return T.every(function (p) { return t.includes(p); }); }), pn = function (a) { var t = sinTildes(a.nombre); return T.every(function (p) { return t.includes(p); }) ? 0 : 1; }; l.sort(function (a, b) { return pn(a) - pn(b) || (b.cadena === mia) - (a.cadena === mia); }); $('#li').innerHTML = l.map(function (a) { return '<button class="tk" data-c="' + esc(a.codigo) + '"><span><b>' + esc(a.nombre) + '</b><span class="g">' + esc(a.ciudad) + '</span></span>' + ico('sig', 22) + '</button>'; }).join('') || '<div class="vac">No encontré esa agencia.</div>'; if (solo) { $('#li').insertAdjacentHTML('beforeend', '<button class="bt cla gr" id="tod">Ver las otras cadenas</button>'); $('#tod').onclick = function () { ENV.todas = true; ver(); }; } $$('#li .tk').forEach(function (b) { b.onclick = function () { ENV.ag = S.agencias.find(function (a) { return a.codigo === b.dataset.c; }); pantalla(vNueva); }; }); }
  $('#q').oninput = ver; $('#q').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if ($('#li .tk')) $('#li .tk').click(); } }; ver(); $('#q').focus();
}

/* ---------- envío masivo: elegir o subir → ¿qué? → revisar → imprimir ---------- */
function vMasivo() {
  if (!ENV || !ENV.masivo) ENV = { masivo: true, paso: 'como', sel: new Set() };
  ({ como: mComo, elegir: mElegir, subir: mSubir, que: mQue, revisar: mRevisar })[ENV.paso]();
}
function paso(p) { ENV.paso = p; pantalla(vMasivo); }
function mComo() {
  APP.innerHTML = '<div class="paso ancho">' + cabeza('¿Cómo eliges las agencias?') + '<div class="tres dosb"><button data-p="elegir"><i>' + ico('lista', 56) + '</i><b>Las marco aquí</b><span>Todas llevan lo mismo</span></button><button data-p="subir"><i>' + ico('hoja', 56) + '</i><b>Subo un Excel</b><span>Cada una lleva algo distinto</span></button></div></div>';
  $$('.tres button').forEach(function (b) { b.onclick = function () { paso(b.dataset.p); }; });
}
function mElegir() {
  var mia = miCadena(), cad = {}; S.agencias.forEach(function (a) { (cad[a.cadena || 'Otras'] = cad[a.cadena || 'Otras'] || []).push(a); });
  APP.innerHTML = '<div class="paso ancho">' + cabeza('¿A qué agencias?', 'Marca una cadena completa, o ábrela para elegir.', function () { paso('como'); }) + '<div class="busca">' + ico('buscar') + '<input id="mb" type="text" placeholder="Buscar agencia o ciudad"></div><div class="caja" style="margin-top:14px">' + Object.keys(cad).sort(function (a, b) { return (b === mia) - (a === mia) || (a < b ? -1 : 1); }).map(function (c) { return '<details class="agr"' + (c === mia ? ' open' : '') + ' data-k="' + esc(c) + '"><summary><input type="checkbox" aria-label="Todas las de ' + esc(c) + '"><span>' + esc(c) + ' <span class="g cu"></span></span>' + ico('sig', 22) + '</summary><div class="agl">' + cad[c].map(function (a) { return '<label data-t="' + esc(sinTildes(a.nombre + ' ' + a.ciudad)) + '"><input type="checkbox" value="' + esc(a.codigo) + '"' + (ENV.sel.has(a.codigo) ? ' checked' : '') + '><span>' + esc(a.nombre) + '<small>' + esc(a.ciudad) + '</small></span></label>'; }).join('') + '</div></details>'; }).join('') + (mia ? '<button class="bt cla gr" id="tod" style="margin-top:14px">Ver las otras cadenas</button>' : '') + '</div><div class="pie"><button class="bt gr alto" id="mr"></button></div></div>';
  function cuenta() { ENV.sel.clear(); $$('.agr').forEach(function (d) { var c = $$('.agl input', d), n = c.filter(function (i) { return i.checked; }); n.forEach(function (i) { ENV.sel.add(i.value); }); var t = $('summary input', d); t.checked = n.length === c.length; t.indeterminate = n.length > 0 && n.length < c.length; $('.cu', d).textContent = n.length ? n.length + ' de ' + c.length : '(' + c.length + ')'; }); $('#mr').disabled = !ENV.sel.size; $('#mr').textContent = ENV.sel.size ? 'Seguir con ' + plural(ENV.sel.size, 'agencia', 'agencias') : 'Marca las agencias'; }
  $$('.agr summary input').forEach(function (i) { i.onclick = function (e) { e.stopPropagation(); $$('.agl label:not([hidden]) input', i.closest('details')).forEach(function (x) { x.checked = i.checked; }); cuenta(); }; }); $$('.agl input').forEach(function (i) { i.onchange = cuenta; });
  $('#mb').oninput = function () { var T = sinTildes(this.value).split(' ').filter(Boolean); $$('.agr').forEach(function (d) { var v = 0; $$('.agl label', d).forEach(function (l) { l.hidden = !T.every(function (p) { return l.dataset.t.includes(p); }); if (!l.hidden) v++; }); d.hidden = !v || (!T.length && oculta(d)); d.open = T.length ? v > 0 : d.dataset.k === mia; }); if ($('#tod')) $('#tod').hidden = !!T.length || !!ENV.todas; };
  function oculta(d) { return !!mia && !ENV.todas && d.dataset.k !== mia && !$$('.agl input', d).some(function (i) { return i.checked; }); }
  $$('.agr').forEach(function (d) { d.hidden = oculta(d); });
  if ($('#tod')) { $('#tod').hidden = !!ENV.todas; $('#tod').onclick = function () { ENV.todas = true; $$('.agr').forEach(function (d) { d.hidden = false; }); this.hidden = true; }; }
  $('#mr').onclick = function () { paso('que'); }; cuenta();
}
function mQue() {
  preguntaQue('¿Qué envías?', 'A ' + plural(ENV.sel.size, 'agencia', 'agencias') + ', lo mismo para todas', 'Crear ' + plural(ENV.sel.size, 'guía', 'guías'), function () { paso('elegir'); }, function (b) { crear(b, ENV.contenido.slice(0, 40) + ' · ' + fechaCorta(Date.now()), S.agencias.filter(function (a) { return ENV.sel.has(a.codigo); }).map(function (a) { return { cod: a.codigo, contenido: ENV.contenido, bultos: ENV.bultos, fragil: ENV.fragil, obs: ENV.obs }; })); });
}
function mSubir() {
  APP.innerHTML = '<div class="paso">' + cabeza('Sube tu Excel', '', function () { paso('como'); }) + '<ol class="pasos"><li><b>Baja la plantilla.</b> Ya trae todas las agencias.<br><button class="bt cla" id="mp">' + ico('descargar') + 'Bajar plantilla</button></li><li><b>Llena qué envías y cuántos bultos.</b> Las filas que dejes sin contenido no se envían.</li><li><b>Súbela aquí.</b><label class="suelta" style="margin-top:10px">' + ico('subir', 44) + '<b>Elegir archivo</b><br><span class="g">Excel o CSV</span><input type="file" id="mf" accept=".csv,.txt,.xlsx,.xls" hidden></label></li></ol></div>';
  $('#mp').onclick = function () { bajarCSV([['codigo', 'agencia', 'contenido', 'bultos', 'nota', 'fragil']].concat(S.agencias.slice().sort(function (a, b) { var m = miCadena(); return (b.cadena === m) - (a.cadena === m); }).map(function (a) { return [a.codigo, a.nombre, '', '1', '', 'no']; })), 'Plantilla RUTA.csv'); };
  async function abrir(f) {
    if (!f) return; var F; try { F = await leerTabla(f); } catch (e) { console.error(e); avisar('No pude leer ese archivo. Guárdalo como Excel o CSV.', 'mal'); return; }
    var o = objetos(F); if (!('agencia' in o.campos) && !('codigo' in o.campos)) { avisar('No encontré la columna "agencia". Usa la plantilla.', 'mal'); return; }
    var l = o.filas.filter(function (x) { return (x.agencia || x.codigo) && x.contenido; }); if (!l.length) { avisar('Ninguna fila tiene contenido. Escribe qué envías a cada agencia.', 'mal'); return; } if (l.length > 500) { avisar('Son más de 500. Divide el archivo en dos.', 'mal'); return; }
    ENV.lote = f.name.replace(/\.\w+$/, '').slice(0, 60);
    ENV.filas = l.map(function (x) { var b = buscarAgencia(x.codigo || x.agencia); if (!b.ag && x.codigo && x.agencia) b = buscarAgencia(x.agencia); return { ag: b.ag, op: b.op, leido: x.agencia || x.codigo, contenido: x.contenido, bultos: Math.max(1, Math.min(99, Math.floor(+x.bultos) || 1)), obs: x.obs || '', fragil: /^(si|s|x|1|true|fragil)$/i.test(sinTildes(x.fragil)) }; }); paso('revisar');
  }
  $('#mf').onchange = function () { abrir(this.files[0]); }; var z = $('.suelta'); z.ondragover = function (e) { e.preventDefault(); z.classList.add('enc'); }; z.ondragleave = function () { z.classList.remove('enc'); }; z.ondrop = function (e) { e.preventDefault(); z.classList.remove('enc'); abrir(e.dataTransfer.files[0]); };
}
function mRevisar() {
  var F = ENV.filas, m = F.filter(function (f) { return !f.ag; }), bien = F.filter(function (f) { return f.ag; });
  APP.innerHTML = '<div class="paso ancho">' + cabeza(m.length ? (m.length === 1 ? 'Una agencia no la reconocí' : m.length + ' agencias no las reconocí') : 'Todo bien', m.length ? 'Dime cuál es, o quítala.' : 'Revisa la lista y crea las guías.', function () { paso('subir'); }) + '<div id="mal"></div><div class="reg">' + bien.map(function (f) { return '<div class="tk quieta"><span><b>' + esc(f.ag.nombre) + '</b><span>' + esc(f.contenido) + '</span></span><span class="g">' + plural(f.bultos, 'bulto', 'bultos') + '</span><button class="cerrar" data-q="' + F.indexOf(f) + '" aria-label="Quitar ' + esc(f.ag.nombre) + '">' + ico('borrar', 18) + '</button></div>'; }).join('') + '</div><div class="pie"><button class="bt gr alto" id="mg"' + (m.length || !F.length ? ' disabled' : '') + '>' + (m.length ? 'Primero arregla las de arriba' : 'Crear ' + plural(F.length, 'guía', 'guías')) + '</button></div></div>';
  m.forEach(function (f) { var d = document.createElement('div'); d.className = 'caja arreg'; d.innerHTML = '<b>“' + esc(f.leido) + '”</b><select aria-label="Elegir agencia"><option value="">¿Cuál es?</option>' + opc((f.op.length ? f.op : S.agencias).map(function (a) { return [a.codigo, a.nombre + ' (' + a.ciudad + ')']; })) + '</select><button class="cerrar" aria-label="Quitar">' + ico('borrar', 18) + '</button>'; $('select', d).onchange = function () { var v = this.value; f.ag = S.agencias.find(function (a) { return a.codigo === v; }); mRevisar(); }; $('.cerrar', d).onclick = function () { F.splice(F.indexOf(f), 1); mRevisar(); }; $('#mal').append(d); });
  $$('[data-q]').forEach(function (b) { b.onclick = function () { F.splice(+b.dataset.q, 1); mRevisar(); }; });
  $('#mg').onclick = function () { crear(this, ENV.lote, F.map(function (f) { return { cod: f.ag.codigo, contenido: f.contenido, bultos: f.bultos, obs: f.obs, fragil: f.fragil }; })); };
}

/* ---------- mis datos: cada persona tiene su área y, si quiere, su cadena ---------- */
var AREAS = ['Marcas Propias', 'Mercadeo', 'Trade', 'Resuelve'];
function cadenas() { return Array.from(new Set(S.agencias.map(function (a) { return a.cadena; }).filter(Boolean))).sort(); }
/* La cadena de la persona, solo si todavía existe en la lista de agencias */
function miCadena() { return cadenas().includes(S.pref.cadena) ? S.pref.cadena : ''; }
async function guardarPref(p) { var r = await api('preferencias', { pref: Object.assign({}, S.pref, p) }); if (!r.ok) { avisar(r.mensaje, 'mal'); return false; } S.pref = r.pref; return true; }
/* Una sola vez, al entrar por primera vez */
function vPrimera() {
  var c = cadenas(), bt = function (x, k) { return '<button type="button" data-x="' + esc(x) + '" data-k="' + esc(k) + '">' + esc(x) + '</button>'; };
  APP.innerHTML = '<form class="paso"><h1 class="preg">¿De qué área eres?</h1><p class="g subp">Sale en tus guías. Se pregunta una sola vez y la puedes cambiar después.</p><p class="preg2">Envío a todas las agencias</p><div class="areas">' + AREAS.map(function (a) { return bt(a, ''); }).join('') + '</div>' + (c.length ? '<p class="preg2">Soy de una cadena</p><div class="areas">' + c.map(function (a) { return bt(a, a); }).join('') + '</div>' : '') + '<p class="preg2">Otra área</p><div class="fila otra"><input id="ot" type="text" maxlength="80" placeholder="Escribe tu área" aria-label="Otra área"><button class="bt">Seguir</button></div></form>';
  async function fin(b, a, k) { await ocupado(b, async function () { if (await guardarPref({ nombre: S.pref.nombre || YO.nombre, area: a, cadena: k })) pintar(); }); }
  $$('.areas button').forEach(function (b) { b.onclick = function () { fin(b, b.dataset.x, b.dataset.k); }; });
  $('form').onsubmit = function (e) { e.preventDefault(); var v = $('#ot').value.trim(); if (!v) { $('#ot').focus(); return; } fin($('.otra .bt'), v, ''); };
}
function vAjustes() {
  var p = S.pref, op = AREAS.concat(cadenas());
  APP.innerHTML = '<form class="paso">' + cabeza('Mis datos', 'Se llenan solos cada vez que haces una guía.') + '<div class="caja campos" style="grid-template-columns:1fr;margin-top:20px"><label class="c"><span>Mi nombre en la guía</span><input id="pn" maxlength="60"></label><label class="c"><span>Mi área</span><input id="pa" maxlength="80" list="lar" required><datalist id="lar">' + opc(op) + '</datalist></label><label class="c"><span>¿A quién envías normalmente? <small>(siempre puedes enviar a las demás)</small></span><select id="pc">' + opc([['', 'A todas las cadenas']].concat(cadenas().map(function (c) { return [c, 'Solo a ' + c]; })), miCadena()) + '</select></label><label class="c"><span>Lo que más envío</span><input id="po" maxlength="300" placeholder="Ej.: POP SMC y Tundra"></label><label class="c"><span>Tamaño para imprimir</span><select id="pf">' + opc([['a4', 'Hoja A4, 2 guías por hoja'], ['10x15', 'Etiqueta 10×15']], p.formato || 'a4') + '</select></label></div><button class="bt gr alto">Guardar</button></form>';
  $('#pn').value = p.nombre || YO.nombre; $('#pa').value = p.area; $('#po').value = p.contenido || '';
  $('form').onsubmit = function (e) { e.preventDefault(); if (!$('#pa').value.trim()) { $('#pa').focus(); return; } ocupado($('.bt.alto'), async function () { if (!await guardarPref({ nombre: $('#pn').value, area: $('#pa').value.trim(), cadena: $('#pc').value, contenido: $('#po').value, formato: $('#pf').value })) return; ir('inicio'); setTimeout(function () { avisar('Guardado.'); }, 80); }); };
}

/* ---------- arranque ---------- */
if (PRUEBA) { sembrar(); YO = { rol: 'guias', nombre: 'César Izquierdo', correo: '' }; }
document.fonts.load('800 20px REM').then(pintar, pintar);
if (PRUEBA) window.addEventListener('storage', function (e) { if (e.key === 'ruta3_guias') traer(true).then(function () { if (vista === 'inicio') vInicio(); else if (vista === 'tracking') lista(); }); });
else setInterval(async function () { if (document.hidden || !YO || HOJA.open || PANEL.open || !['inicio', 'tracking'].includes(vista)) return; if (await traer(true)) { if (vista === 'inicio') vInicio(); else lista(); } }, 60000);
