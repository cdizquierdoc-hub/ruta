/* Pantalla del jefe de agencia: recibir un envío con foto. Nada más. */
PORTAL = 'agencia';
var APP = $('#app'); dialogos();
function alSalir() { pintar(); }
function codHash() { var m = location.hash.match(/^#g-[\w-]+$/); return m ? m[0] : ''; }
function cab() {
  $('#cab').innerHTML = marca('Agencias').replace(/<\/div>$/, YO && !PRUEBA ? '<div class="quien"><button id="sal" aria-label="Salir">' + ico('salir', 18) + '</button></div></div>' : '</div>');
  if ($('#sal')) $('#sal').onclick = salir;
}
async function pintar() {
  apagarCamara();
  if (PRUEBA) { sembrar(); var a = bdLocal.agencias(), x = a.find(function (y) { return y.codigo === caja.lee('agPrueba', 'JAP060'); }) || a[0]; YO = { rol: 'agencia', cod: x.codigo, agencia: x.nombre, ciudad: x.ciudad, nombre: x.jefe || 'Jefe de agencia', correo: '' }; }
  else if (!YO && !leeSesion()) { cab(); pantallaCorreo(APP, 'Entra con el correo de tu agencia', 'Solo el jefe de agencia puede confirmar lo que llega. En este celular se hace una sola vez.', 'jefe.miagencia@cresa.ec', pintar); return; }
  cab(); if (codHash()) { recibir(codHash()); return; } inicio();
}
window.addEventListener('hashchange', pintar);
function volver() { if (location.hash) { history.replaceState(null, '', location.pathname + location.search); } pintar(); }
async function inicio() {
  APP.innerHTML = '<div class="uno"><h1>' + esc(YO.agencia) + '</h1><button class="gigante" id="re"><i>' + ico('camara', 84) + '</i>Recibir</button><p id="li"></p></div>';
  $('#re').onclick = escaner; var r = await api('datos'); if (r.ok && $('#li')) $('#li').textContent = r.vienen ? (r.vienen === 1 ? 'Viene 1 envío para ti.' : 'Vienen ' + r.vienen + ' envíos para ti.') : '';
}
function escaner() {
  ponerInicio(volver);
  APP.innerHTML = '<div class="esc"><h1>Escanea la guía</h1><p class="g" style="margin:6px 0 14px">Apunta al QR o al código de barras pegado en el bulto.</p><div class="vis"><video playsinline muted></video><div class="marco"></div></div><form class="fila" style="flex-wrap:nowrap"><input id="en" type="text" inputmode="numeric" autocomplete="off" placeholder="O escribe el número de la guía" aria-label="Número de guía"><button class="bt cla" aria-label="Buscar">' + ico('ok') + '</button></form><div class="fila" style="margin-top:10px"><label class="bt cla ch" style="cursor:pointer">' + ico('foto', 18) + 'Leer desde una foto<input type="file" id="ei" accept="image/*" hidden></label>' + (PRUEBA ? '<button class="bt cla ch" id="ep">Prueba: simular el escaneo</button>' : '') + '<button class="bt cla ch" id="ev">Volver</button></div></div>';
  var listo = false; function leyo(t) { if (listo || !$('#en')) return; if (!leerCodigo(t) || leerCodigo(t).lote) { avisar('Ese código no es de una guía.', 'mal'); return; } listo = true; pitido(true); apagarCamara(); recibir(t); }
  encenderCamara($('video'), leyo).catch(function () { if ($('.vis')) $('.vis').hidden = true; avisar('No se pudo abrir la cámara. Escribe el número o usa una foto.', 'mal'); });
  $('form').onsubmit = function (e) { e.preventDefault(); leyo($('#en').value); }; $('#ev').onclick = volver;
  $('#ei').onchange = async function () { var f = this.files[0]; if (!f) return; try { var t = await leerImagen(f); if (t) leyo(t); else avisar('No encontré el código. Acércate más.', 'mal'); } catch (e) { avisar('No pude abrir esa foto.', 'mal'); } };
  if ($('#ep')) $('#ep').onclick = function () { var g = bdLocal.guias().find(function (x) { return x.cod === YO.cod && x.estado !== 'ANU' && (!x.fin || x.fin.b.length < x.bultos); }); if (!g) g = procesar(bdLocal, 'crear', { items: [{ cod: YO.cod, contenido: 'Mueble exhibidor SMC', bultos: 2, fragil: true }] }, ctxPrueba({ rol: 'guias', nombre: 'César Izquierdo (ejemplo)' })).guias[0]; leyo(g.n); };
}
async function recibir(codigo) {
  ponerInicio(volver);
  APP.innerHTML = '<div class="vac">' + ico('caja', 40) + 'Buscando la guía…</div>'; var r = await api('ver', { codigo: codigo });
  if (!YO) return;
  if (!r.ok) {
    APP.innerHTML = '<div class="esc caja"><h1>' + (r.error === 'otra_agencia' ? 'No es para tu agencia' : 'No se puede recibir') + '</h1><p style="margin:12px 0 20px">' + esc(r.mensaje) + '</p>' + (r.error === 'otra_agencia' ? '<button class="bt cor gr" id="dv">Avisar que llegó aquí por error</button><div style="height:10px"></div>' : '') + '<button class="bt cla gr" id="vo">' + (r.error === 'red' ? 'Reintentar' : 'Volver al inicio') + '</button></div>';
    $('#vo').onclick = r.error === 'red' ? function () { recibir(codigo); } : volver; if ($('#dv')) $('#dv').onclick = async function () { if (!await confirmar('¿Avisar que llegó aquí por error?', '<p>' + esc(r.mensaje) + '</p>')) return; ocupado(this, async function () { var q = await api('desvio', { codigo: codigo }); if (!q.ok) { avisar(q.mensaje, 'mal'); return; } avisar('Listo. Mercadeo ya lo sabe; guarda el bulto.'); volver(); }); }; return;
  }
  var g = r.guia, foto = '', falta = g.bultos - g.recibidos;
  if (!falta) { APP.innerHTML = '<div class="esc caja vac">' + ico('listo', 46) + '<h1 style="color:var(--t)">Ya estaba recibida</h1><br><button class="bt" id="vo">Volver al inicio</button></div>'; $('#vo').onclick = volver; return; }
  APP.innerHTML = '<div class="esc"><h1>' + esc(g.contenido) + '</h1><p class="g" style="margin:6px 0 4px">' + plural(g.bultos, 'bulto', 'bultos') + ' · lo envía ' + esc(g.remitente) + (g.fragil ? ' · frágil' : '') + '</p>' + (g.obs ? '<p>' + esc(g.obs) + '</p>' : '') + '<label class="suelta fotob">' + ico('camara', 54) + '<b id="ft">Toma la foto</b><span class="g" id="fs">Que se vea lo que llegó y la guía</span><input type="file" accept="image/*" capture="environment" id="ff" hidden></label>' +
    (g.bultos > 1 ? '<div class="caja" style="margin-bottom:14px"><label class="c" for="fb"><span>¿Cuántos bultos tienes en total? <small>(de ' + g.bultos + ')</small></span></label><div class="num"><button type="button" data-d="-1" aria-label="Uno menos">−</button><input id="fb" inputmode="numeric" max="' + g.bultos + '" value="' + g.bultos + '"><button type="button" data-d="1" aria-label="Uno más">+</button></div></div>' : '') +
    '<label class="chk"><input type="checkbox" id="fd">Llegó dañado</label><div id="fnn" hidden><label class="c"><span>¿Qué le pasó?</span><input id="fn" maxlength="300"></label><br></div><button class="bt gr alto" id="fg" disabled>' + ico('ok', 26) + 'Confirmar</button><div style="height:10px"></div><button class="bt cla gr" id="vo">Cancelar</button></div>';
  masMenos(APP); $('#vo').onclick = volver; $('#fd').onchange = function () { $('#fnn').hidden = !this.checked; };
  $('#ff').onchange = async function () { if (!this.files[0]) return; try { foto = await achicarFoto(this.files[0]); var z = $('.fotob'); $$('.ico,img', z).forEach(function (x) { x.remove(); }); var i = new Image(); i.src = foto; i.className = 'fotoe'; i.alt = 'Foto tomada'; z.prepend(i); $('#ft').textContent = 'Cambiar la foto'; $('#fs').hidden = true; $('#fg').disabled = false; } catch (e) { avisar('No pude abrir esa foto. Toma otra.', 'mal'); } };
  $('#fg').onclick = function () {
    var ll = $('#fb') ? Math.floor(+$('#fb').value) : g.bultos, da = $('#fd').checked, no = $('#fn').value.trim(); if (!(ll > g.recibidos && ll <= g.bultos)) { avisar(g.recibidos ? 'Ya tenías ' + g.recibidos + '. Escribe el total de ahora.' : 'Los bultos van de 1 a ' + g.bultos + '.', 'mal'); return; } if (da && !no) { avisar('Cuenta qué le pasó.', 'mal'); $('#fn').focus(); return; }
    ocupado(this, async function () { var q = await api('recibir', { codigo: codigo, llegaron: ll, foto: foto, danado: da, nota: da ? no : '' }); if (!q.ok && q.error !== 'repetida') { avisar(q.mensaje, 'mal'); return; }
      pitido(true); APP.innerHTML = '<div class="esc caja vac bien">' + ico('listo', 72) + '<h1 style="color:var(--t)">' + (ll < g.bultos ? 'Registrado. Falta' + (g.bultos - ll > 1 ? 'n ' : ' ') + (g.bultos - ll) : 'Recibido, gracias') + '</h1><p style="margin:10px 0 22px">' + (ll < g.bultos ? 'Mercadeo ya lo sabe. Cuando llegue el resto, escanéalo otra vez.' : 'No tienes que hacer nada más.') + '</p><button class="bt gr" id="vo">Listo</button></div>'; $('#vo').onclick = volver; });
  };
}
document.fonts.load('800 20px REM').then(pintar, pintar);
