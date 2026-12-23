/* Pantalla del supervisor de transporte: todo lo pendiente. Solo se mira; los estados cambian solos con los escaneos. */
PORTAL = 'transporte';
var APP = $('#app'), T = { P: null, ver: '', dias: 3 }; dialogos();
var ORD = [['recoger', 'camion', 'Por recoger', 'en JTM'], ['proveedor', 'cedis', 'Trae el proveedor', 'al CEDIS'], ['bodega', 'caja', 'Por enviar', 'ya están en bodega'], ['camino', 'ruta', 'En camino', 'a las agencias']];
function alSalir() { T.P = null; pintar(); }
async function pintar() {
  if (PRUEBA) { sembrar(); YO = { rol: 'transporte', nombre: 'Supervisor de ejemplo', correo: '' }; }
  $('#cab').innerHTML = marca('Transporte').replace(/<\/div>$/, YO && !PRUEBA ? '<div class="quien"><button id="sal" aria-label="Salir">' + ico('salir', 20) + '</button></div></div>' : '</div>'); if ($('#sal')) $('#sal').onclick = salir;
  if (!YO && !leeSesion()) { pantallaCorreo(APP, 'Entra con tu correo', 'Solo para el supervisor de transporte.', 'nombre@cresa.ec', pintar); return; }
  if ($('#cab .cab1') && !PRUEBA && !$('#sal')) { pintar(); return; }
  APP.innerHTML = '<div class="vac">' + ico('camion', 40) + 'Cargando…</div>'; await traer();
}
async function traer(callado) {
  var r = await api('datos'); if (!YO) return;
  if (!r.ok) { if (!callado) { APP.innerHTML = '<div class="vac"><p>' + esc(r.mensaje) + '</p><br><button class="bt" id="re">' + ico('actualizar') + 'Reintentar</button></div>'; $('#re').onclick = pintar; } return; }
  T.P = pendientes(r.guias); T.dias = r.dias || 3; vista();
}
function tarde(e, k) { return (k === 'recoger' || k === 'proveedor') ? !!e.org && e.org.dia < hoyMas(0) : Date.now() - Date.parse(e.mod) > T.dias * DIA; }
function cuando(d) { return d === hoyMas(0) ? 'Hoy' : d === hoyMas(1) ? 'Mañana' : diaLargo(d).replace(/^./, function (c) { return c.toUpperCase(); }); }
function vista() {
  var k = T.ver || (ORD.find(function (o) { return T.P[o[0]].length; }) || ORD[0])[0], l = T.P[k];
  var ab = $$('.pend details[open]').map(function (d) { return d.dataset.id; });
  APP.innerHTML = '<div class="cuad">' + ORD.map(function (o) { var n = T.P[o[0]].length, t = T.P[o[0]].filter(function (e) { return tarde(e, o[0]); }).length; return '<button data-k="' + o[0] + '" aria-pressed="' + (o[0] === k) + '">' + ico(o[1], 34) + '<b>' + n + '</b><span>' + o[2] + '<small>' + o[3] + '</small></span>' + (t ? '<em>' + plural(t, 'atrasado', 'atrasados') + '</em>' : '') + '</button>'; }).join('') + '</div><div class="pend">' + (l.map(function (e) { return tarjeta(e, k, ab); }).join('') || '<div class="vac">' + ico('listo', 46) + 'Nada pendiente aquí.</div>') + '</div>';
  $$('.cuad button').forEach(function (b) { b.onclick = function () { T.ver = b.dataset.k; vista(); }; });
}
function tarjeta(e, k, ab) {
  var o = e.org, id = k + e.id + e.estado, nov = e.guias.filter(function (g) { return g.nov; }), t = tarde(e, k), ini = k === 'recoger' || k === 'proveedor';
  var tit = ini ? (o ? cuando(o.dia) + (o.hora ? ', desde las ' + o.hora : '') : 'Sin día indicado') : nombrePaso(e.estado) + ', ' + hace(e.mod);
  return '<article class="caja"><div class="fila" style="justify-content:space-between"><b class="cdo">' + esc(tit) + '</b>' + (t ? '<span class="es nov">' + ico('alerta', 16) + 'Atrasado</span>' : '') + (nov.length ? '<span class="es nov">' + esc(nov[0].nov.t) + '</span>' : '') + '</div><p class="qe">' + esc(e.contenido) + '</p><p>' + plural(e.bultos, 'bulto', 'bultos') + ' · ' + plural(e.guias.length, 'guía', 'guías') + (e.guias.some(function (g) { return g.fragil; }) ? ' · frágil' : '') + '</p>' +
    '<dl class="dt">' + [k === 'proveedor' && ['Proveedor', esc(o.prov) + ', al CEDIS ' + SEDES[o.ced]], k === 'proveedor' && ['Entran', o.gente.map(function (p) { return esc(p.n) + (p.c ? ', C.I. ' + esc(p.c) : ''); }).join('<br>')], k === 'proveedor' && ['Placa', esc(o.placa || 'Por confirmar')], k === 'recoger' && o && o.quien && ['Entrega', esc(o.quien)], ['Destino', esc(destinos(e.guias))], ['Pide', esc(e.remitente + (e.area ? ', ' + e.area : '')) + (e.correo ? '<br><a href="mailto:' + esc(e.correo) + '">' + esc(e.correo) + '</a>' : '')]].filter(Boolean).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>' +
    '<details data-id="' + id + '"' + (ab.includes(id) ? ' open' : '') + '><summary>Ver ' + (e.guias.length === 1 ? 'la guía' : 'las ' + e.guias.length + ' guías') + ico('sig', 18) + '</summary><div class="lg">' + e.guias.slice().sort(function (a, b) { return a.ciudad.localeCompare(b.ciudad, 'es') || a.agencia.localeCompare(b.agencia, 'es'); }).map(function (g) { return '<div><span><b>' + esc(g.ciudad) + '</b><br>' + esc(g.agencia) + '</span><span class="g">' + plural(g.bultos, 'bulto', 'bultos') + '<br>' + mostrarNumero(g.n) + '</span></div>'; }).join('') + '</div></details></article>';
}
document.fonts.load('800 20px REM').then(pintar, pintar);
setInterval(function () { if (YO && T.P && !document.hidden) traer(true); }, 60000);
