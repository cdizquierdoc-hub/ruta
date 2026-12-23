/* Pantalla de bodega: escanear. Nada más. El sistema decide solo si el bulto llega o sale. */
PORTAL = 'bodega';
var APP = $('#app'), B = { guias: {}, cola: [], mandando: false, ultCod: '', ultT: 0, camOn: false, hoy: 0 };
function alSalir() { apagarCamara(); pintar(); }
function pintar() {
  var k = location.hash.match(/^#k-([a-z0-9-]+)$/i);
  if (k && !PRUEBA) { history.replaceState(null, '', location.pathname); entrar(k[1]); return; }
  if (PRUEBA) { sembrar(); YO = { rol: 'bodega', sede: 'GYE', nombre: 'CEDIS Guayaquil' }; } else if (!YO && !leeSesion()) { vEntrar(); return; }
  vista(); traer();
}
async function entrar(clave) { APP.innerHTML = '<div class="vac">Entrando…</div>'; var r = await api('entrarBodega', { clave: clave }); if (!r.ok) { vEntrar(); avisar(r.mensaje, 'mal'); return; } guardaSesion(r); B.guias = {}; caja.quita('lista'); B.cola = caja.lee('cola' + YO.sede, []); pintar(); }
function vEntrar() {
  $('#cab').innerHTML = marca('Bodega');
  APP.innerHTML = '<form class="caja entrada"><h1>Activa este equipo</h1><p class="g">Escanea con la cámara el QR de acceso que te dieron. Se hace una sola vez.</p><label class="c"><span>O escribe la clave</span><input id="bk" type="text" autocomplete="off" autocapitalize="off" required></label><button class="bt gr">Activar</button></form>';
  $('form').onsubmit = function (e) { e.preventDefault(); entrar($('#bk').value.trim().replace(/^.*#k-/, '')); };
}
function vista() {
  $('#cab').innerHTML = marca('CEDIS ' + SEDES[YO.sede]);
  APP.innerHTML = '<div class="uno"><div class="vis" hidden><video playsinline muted></video><div class="marco"></div></div><button class="gigante" id="bc"><i>' + ico('escanear', 92) + '</i>Escanear</button><p id="ult"></p>' + (PRUEBA ? '<button class="enl" id="pr">Prueba: simular un escaneo</button>' : '') + '</div>';
  $('#bc').onclick = camara; if (B.camOn) camara(); if ($('#pr')) $('#pr').onclick = simular; estado();
}
function camara() {
  ponerInicio(function () { apagarCamara(); B.camOn = false; vista(); });
  $('.vis').hidden = false; $('#bc').hidden = true; B.camOn = true;
  encenderCamara($('video'), leido).catch(function () { apagarCamara(); B.camOn = false; if ($('.vis')) { $('.vis').hidden = true; $('#bc').hidden = false; } avisar('No se pudo usar la cámara. Permite la cámara en el navegador.', 'mal'); });
  try { navigator.wakeLock.request('screen').catch(function () { }); } catch (e) { /* sin bloqueo de pantalla */ }
}
/* La lista de guías vive en el equipo: responde al instante aunque el internet esté lento o no haya */
function usar(l) { B.guias = {}; l.forEach(function (g) { B.guias[g.n] = g; }); B.cola.forEach(function (e) { aplicar(e); }); }
async function traer() { if (!Object.keys(B.guias).length) usar(caja.lee('lista', [])); if (B.cola.length || B.mandando) return; var r = await api('datos'); if (r.ok && !B.cola.length) { usar(r.guias); if (!PRUEBA) caja.pon('lista', r.guias); } }
/* Misma regla que el servidor, aplicada en el equipo. null = la guía no está en la lista */
function aplicar(ev) {
  var c = leerCodigo(ev.codigo), l = c.lote ? Object.values(B.guias).filter(function (g) { return g.li === c.lote; }) : B.guias[c.n] ? [B.guias[c.n]] : []; if (!l.length) return null;
  var hechas = 0, r; l.forEach(function (g) { r = aplicarBodega(g, { sede: YO.sede, bulto: c.b, fecha: ev.fecha, quien: '', id: ev.id, hoja: !!c.lote }); if (r.ok) hechas++; });
  return c.lote ? (hechas ? { ok: true, paso: 'E_' + YO.sede, lote: hechas } : { ok: false, codigo: 'repetida', mensaje: 'Ya había llegado. Al cargar el camión, escanea cada bulto.' }) : Object.assign({ g: l[0], b: c.b }, r);
}
function leido(t) {
  t = String(t).trim(); if (t === B.ultCod && Date.now() - B.ultT < 4000) return; B.ultCod = t; B.ultT = Date.now();
  if (!leerCodigo(t)) { destello('mal', 'NO ES DE RUTA', 'Ese código no sirve aquí'); return; }
  var ev = { id: azar(12), codigo: t, fecha: new Date().toISOString() }, r = aplicar(ev);
  if (!r) { directo(ev); return; } muestra(r, ev); if (r.ok) { B.cola.push(ev); guardaCola(); enviar(); }
}
function muestra(r, ev) {
  var g = r.g || r.guia, b = r.b || (r.guia && r.guia.bulto);
  if (!r.ok) { destello(r.codigo === 'repetida' ? 'ama' : 'mal', r.codigo === 'repetida' ? 'YA ESTABA' : 'ALTO', r.mensaje + (g ? ' ' + g.ciudad : '')); return; }
  B.hoy++; var sale = r.paso[0] === 'S', cu = r.lote || r.guias; destello(sale ? 'sale' : 'ok', cu ? 'ENVÍO COMPLETO' : g.ciudad, cu ? plural(cu, 'guía', 'guías') : g.agencia + (g.bultos > 1 ? ' · bulto ' + (b || '1 al ' + g.bultos) + ' de ' + g.bultos : '') + (g.fragil ? ' · FRÁGIL' : ''), sale ? 'SALE AL CAMIÓN' : 'LLEGÓ A BODEGA');
  estado(cu ? null : { ev: ev, t: g.ciudad });
}
/* Guía recién creada que el equipo todavía no conoce: se pregunta al servidor */
async function directo(ev) {
  destello('esp', 'UN MOMENTO', ''); var r = await api('escanear', { eventos: [ev] });
  if (!r.ok) { if (r.error === 'red') { B.cola.push(ev); guardaCola(); B.hoy++; destello('ok', 'GUARDADO', 'Sin internet: se envía solo después'); estado(); } else destello('mal', 'ALTO', r.mensaje); return; }
  muestra(r.resultados[0], ev); traer();
}
function guardaCola() { caja.pon('cola' + YO.sede, B.cola); }
async function enviar() {
  if (B.mandando || !YO) return; B.mandando = true;
  while (B.cola.length) {
    var l = B.cola.slice(0, 25), r = await api('escanear', { eventos: l }); if (!r.ok) break;
    r.resultados.forEach(function (x) { if (!x.ok && x.codigo !== 'repetida') destello('mal', 'ALTO', (x.guia ? x.guia.ciudad + ': ' : '') + x.mensaje); }); var ids = l.map(function (e) { return e.id; }); B.cola = B.cola.filter(function (e) { return ids.indexOf(e.id) < 0; }); guardaCola();
  }
  B.mandando = false; estado(B.des);
}
var tDest; function destello(tipo, titulo, sub, arriba) {
  if (tipo !== 'esp') pitido(tipo === 'ok' || tipo === 'sale'); var d = $('#destello'); d.className = 'on ' + tipo; d.innerHTML = '<div>' + ico({ ok: 'abierta', sale: 'camion', mal: 'x', ama: 'alerta', esp: 'reloj' }[tipo], 84) + (arriba ? '<em>' + arriba + '</em>' : '') + '<b>' + esc(titulo) + '</b><span>' + esc(sub) + '</span></div>';
  clearTimeout(tDest); if (tipo !== 'esp') tDest = setTimeout(function () { d.className = ''; }, tipo === 'ok' || tipo === 'sale' ? 1200 : 2400); d.onclick = function () { d.className = ''; };
}
/* Abajo: cuántos van. "Deshacer" aparece 10 segundos, por si se escaneó algo por error */
var tDes; function estado(des) {
  var u = $('#ult'); if (!u) return; if (des !== B.des) { clearTimeout(tDes); B.des = des || null; if (des) tDes = setTimeout(function () { B.des = null; estado(null); }, 10000); }
  u.innerHTML = (B.hoy ? '<b>' + plural(B.hoy, 'escaneado', 'escaneados') + '</b>' : 'Con pistola: solo dispara.') + (B.cola.length && !navigator.onLine ? '<br>' + plural(B.cola.length, 'espera', 'esperan') + ' el internet' : '') + (B.des ? '<br><button class="bt cla ch" id="des">' + ico('deshacer', 18) + 'Deshacer ' + esc(B.des.t) + '</button>' : '');
  if ($('#des')) $('#des').onclick = function () { var x = B.des.ev; ocupado(this, async function () {
    var q = B.mandando ? -1 : B.cola.findIndex(function (e) { return e.id === x.id; }); if (q >= 0) { B.cola.splice(q, 1); guardaCola(); } else { var r = await api('deshacer', { codigo: x.codigo, id: x.id }); if (!r.ok) { avisar(r.mensaje, 'mal'); return; } }
    var g = B.guias[leerCodigo(x.codigo).n]; if (g) deshacerBodega(g, x.id); B.hoy--; B.ultCod = ''; avisar('Listo, no cuenta.'); }).then(function () { estado(null); }); };
}
/* Pistola USB o Bluetooth: escribe el número y Enter. Funciona sin tocar nada. */
var tec = '', tTec = 0; document.addEventListener('keydown', function (e) {
  if (!YO || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; if (Date.now() - tTec > 400) tec = ''; tTec = Date.now();
  if (e.key === 'Enter') { if (tec.length >= 8) { e.preventDefault(); B.ultCod = ''; leido(tec); } tec = ''; } else if (e.key.length === 1) tec += e.key;
}, true);
function simular() { var g = Object.values(B.guias).find(function (x) { return x.estado === 'GEN' || x.estado === 'E_GYE'; }); if (!g) { avisar('Ya escaneaste todos los ejemplos.'); return; } B.ultCod = ''; var c = B.guias[g.n], b = 1; while (b < g.bultos && c.mov.some(function (m) { return m.b.indexOf(b) >= 0 && Date.now() - Date.parse(m.f) < 6e5; })) b++; leido(g.n + '0' + b); }
document.fonts.load('800 20px REM').then(arranca, arranca);
function arranca() { if (!PRUEBA && leeSesion()) B.cola = caja.lee('cola' + YO.sede, []); pintar(); if (YO) enviar(); setInterval(function () { if (YO) { enviar(); if (!document.hidden) traer(); } }, 60000); window.addEventListener('online', enviar); window.addEventListener('offline', function () { estado(B.des); }); window.addEventListener('hashchange', pintar); }
