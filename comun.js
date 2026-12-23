/* Lo que comparten las tres pantallas: conexión, avisos, cámara y foto */
var PRUEBA = !CONFIG.API_URL;
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var caja = { // localStorage que nunca rompe la página
  m: {}, lee: function (k, d) { try { var v = localStorage.getItem('ruta3_' + k); return v ? JSON.parse(v) : d; } catch (e) { return k in this.m ? this.m[k] : d; } },
  pon: function (k, v) { this.m[k] = v; try { localStorage.setItem('ruta3_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  quita: function (k) { delete this.m[k]; try { localStorage.removeItem('ruta3_' + k); } catch (e) { /* sin almacenamiento */ } }
};
function azar(n) { var a = new Uint8Array(n), s = 'abcdefghjkmnpqrstuvwxyz23456789'; crypto.getRandomValues(a); return Array.from(a, function (x) { return s[x % s.length]; }).join(''); }


/* ---- modo prueba: las tres pantallas comparten este navegador ---- */
var bdLocal = (function () {
  function todas() { return caja.lee('guias', {}); }
  return {
    guia: function (n) { return todas()[n] || null; }, guias: function () { return Object.values(todas()); },
    guardar: function (l) { var M = todas(); l.forEach(function (g) { M[g.n] = g; }); if (!caja.pon('guias', M)) setTimeout(function () { avisar('Este navegador se quedó sin espacio: lo nuevo no se guardará al cerrar.', 'mal'); }); },
    bitacora: function () { }, reservar: function (a, k) { var s = caja.lee('sec' + a, 0); caja.pon('sec' + a, s + k); return s + 1; },
    agencias: function () { return caja.lee('agencias', null) || AGENCIAS_BASE; }, guardarAgencias: function (l) { caja.pon('agencias', l); },
    usuarios: function () { return caja.lee('usuarios', [{ correo: 'admin@ejemplo.com', nombre: 'César Izquierdo', rol: 'admin' }]); }, guardarUsuarios: function (l) { caja.pon('usuarios', l); },
    claves: function () { return caja.lee('claves', { GYE: 'clavedeprueba-gye', UIO: 'clavedeprueba-uio' }); }, guardarClave: function (s, k) { var c = this.claves(); c[s] = k; caja.pon('claves', c); },
    todas: function () { return Object.values(todas()); }, pref: function () { return caja.lee('pref', {}); }, guardarPref: function (c, o) { caja.pon('pref', o); },
    ajustes: function () { return caja.lee('ajustes', {}); }, guardarAjustes: function (o) { caja.pon('ajustes', o); },
    guardarFoto: function (n, u) { var id = 'f' + azar(8); caja.pon(id, u); return id; }, leerFoto: function (id) { return id === 'ejemplo' ? fotoEjemplo() : caja.lee(id, ''); },
    vaciar: function () { Object.values(todas()).forEach(function (g) { (g.fotos || []).forEach(function (f) { caja.quita(f); }); }); caja.pon('guias', {}); }
  };
})();
function ctxPrueba(yo, cuando) { return { yo: yo, ahora: cuando || function () { return new Date().toISOString(); }, azar: azar }; }

/* ---- sesión y servidor ---- */
var YO = null, SESION = '', PORTAL = '';   // PORTAL: guias | bodega | agencia
async function api(accion, datos) {
  if (PRUEBA) return procesar(bdLocal, accion, datos, ctxPrueba(YO));
  var r;
  try { var x = await fetch(CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ accion: accion, datos: datos, sesion: SESION }) }); r = await x.json(); }
  catch (e) { return { ok: false, error: 'red', mensaje: 'Sin conexión. Revisa el internet e intenta otra vez.' }; }
  if (!r.ok && r.error === 'sesion') { salir(); }
  return r;
}
function guardaSesion(r) { SESION = r.sesion; YO = r.yo; caja.pon('ses_' + PORTAL, { s: r.sesion, y: r.yo }); }
function leeSesion() { var s = caja.lee('ses_' + PORTAL, null); if (s) { SESION = s.s; YO = s.y; } return !!s; }
function salir() { caja.quita('ses_' + PORTAL); SESION = ''; YO = null; if (window.alSalir) alSalir(); }
/* Entrar con el correo: llega un código de 6 números, no hay contraseñas que repartir */
function pantallaCorreo(cont, titulo, texto, ej, alEntrar) {
  cont.innerHTML = '<form class="caja entrada"><h1>' + titulo + '</h1><p class="g">' + texto + '</p><label class="c"><span>Correo</span><input id="ec" type="email" inputmode="email" autocomplete="email" required placeholder="' + ej + '"></label><button class="bt gr">Enviarme el código</button></form>';
  var f = $('form', cont); f.onsubmit = function (e) {
    e.preventDefault(); var co = $('#ec').value.trim(); ocupado($('.bt', f), async function () {
      var r = await api('pedirCodigo', { portal: PORTAL, correo: co }); if (!r.ok) { avisar(r.mensaje, 'mal'); return; }
      cont.innerHTML = '<form class="caja entrada"><h1>Revisa tu correo</h1><p class="g">Enviamos un código de 6 números a <b>' + esc(co) + '</b>. Si no lo ves, mira en correo no deseado.</p><label class="c"><span>Código</span><input id="eo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required style="font-size:28px;text-align:center;font-weight:800"></label><button class="bt gr">Entrar</button><button type="button" class="bt cla gr" id="ev">Usar otro correo</button></form>';
      f = $('form', cont); $('#eo').focus(); $('#ev').onclick = function () { pantallaCorreo(cont, titulo, texto, ej, alEntrar); };
      f.onsubmit = function (e2) { e2.preventDefault(); ocupado($('.bt', f), async function () { var q = await api('entrar', { portal: PORTAL, correo: co, codigo: $('#eo').value }); if (!q.ok) { avisar(q.mensaje, 'mal'); return; } guardaSesion(q); alEntrar(); }); };
    });
  };
}

/* ---- foto: se achica antes de subir ---- */
async function achicarFoto(archivo) {
  var b = await createImageBitmap(archivo, { imageOrientation: 'from-image' }), max = PRUEBA ? 900 : 1400, k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', PRUEBA ? .62 : .75);
}
/* Devuelve true si el archivo se entregó. Dentro de Claude se pide permiso; en la página normal baja directo. */
async function bajar(blob, nombre) {
  if (window.claude && window.claude.use) {
    var d = await window.claude.use('downloads'); if (!d) { avisar('Esta vista de prueba no deja descargar.', 'mal'); return false; }
    try { await d.save({ filename: nombre, data: await blob.arrayBuffer() }); return true; }
    catch (e) { console.error(e); avisar(e && e.code === 'declined' ? 'No aceptaste la descarga. Toca el botón otra vez.' : e && e.code === 'rate_limited' ? 'Espera unos segundos y toca otra vez.' : 'Esta vista de prueba no pudo descargar (' + (e && e.code || 'error') + ').', 'mal'); return false; }
  }
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 6e4); return true;
}
var cargados = {};
function cargar(src) { return cargados[src] || (cargados[src] = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete cargados[src]; no(new Error('No se pudo cargar ' + src)); }; document.head.append(s); })); }


function fotoEjemplo() {
  var c = document.createElement('canvas'); c.width = 720; c.height = 480; var x = c.getContext('2d');
  x.fillStyle = '#E9E2F6'; x.fillRect(0, 0, 720, 480); x.fillStyle = '#CFC2E8'; x.fillRect(0, 350, 720, 130); x.fillStyle = '#C79A6B'; x.fillRect(230, 170, 260, 210); x.fillStyle = '#B58657'; x.fillRect(230, 170, 260, 26); x.fillStyle = '#E8D3B5'; x.fillRect(340, 170, 40, 210); x.fillStyle = '#fff'; x.fillRect(250, 235, 84, 60); x.fillStyle = '#64489D'; x.fillRect(250, 235, 84, 14);
  x.fillStyle = '#4A3378'; x.font = '600 24px REM, Arial'; x.textAlign = 'center'; x.fillText('Foto de ejemplo', 360, 432); return c.toDataURL('image/jpeg', .8);
}

/* ---- piezas de pantalla ---- */
var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
var PANEL, HOJA;
function dialogos() { PANEL = $('#panel'); HOJA = $('#hoja'); [PANEL, HOJA].forEach(function (d) { if (d) d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-cerrar]')) d.close(); }); }); }
var tAviso;
function avisar(m, tipo, accion) {
  var a = $('#aviso'); a.className = 'on ' + (tipo || ''); a.innerHTML = '<span>' + esc(m) + '</span>' + (accion ? '<button>' + esc(accion[0]) + '</button>' : '');
  if (accion) $('button', a).onclick = function () { a.className = ''; accion[1](); }; clearTimeout(tAviso); tAviso = setTimeout(function () { a.className = ''; }, accion ? 9000 : 4200);
}
var MES = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ');
function fechaCorta(f, hora) { var d = new Date(f); return d.getDate() + ' ' + MES[d.getMonth()] + (hora ? ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) : ''); }
function hace(f) { var m = (Date.now() - Date.parse(f)) / 6e4; return m < 2 ? 'ahora' : m < 60 ? 'hace ' + Math.floor(m) + ' min' : m < 1440 ? 'hace ' + Math.floor(m / 60) + ' h' : 'hace ' + Math.floor(m / 1440) + (m < 2880 ? ' día' : ' días'); }
function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function opc(l, v) { return l.map(function (x) { var p = Array.isArray(x) ? x : [x, x]; return '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(v) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join(''); }
function cerrarBt() { return '<button class="cerrar" data-cerrar aria-label="Cerrar">' + ico('x') + '</button>'; }
async function ocupado(b, f) { if (b.disabled) return; var h = b.innerHTML; b.disabled = true; b.innerHTML = ico('reloj') + 'Un momento…'; try { return await f(); } catch (e) { console.error(e); avisar('Algo falló. Intenta otra vez.', 'mal'); } finally { b.disabled = false; b.innerHTML = h; } }
function masMenos(r, f) { $$('.num button', r).forEach(function (b) { b.onclick = function () { var i = $('input', b.parentNode); i.value = Math.max(1, Math.min(+(i.max || 99), (+i.value || 0) + +b.dataset.d)); f && f(); }; }); }

/* ---------- cámara ---------- */
var cam = { flujo: null, vivo: 0, wasm: null, lienzo: null };
function apagarCamara() { cam.vivo++; if (cam.flujo) { cam.flujo.getTracks().forEach(function (t) { t.stop(); }); cam.flujo = null; } }
async function detectorNativo() { if (!('BarcodeDetector' in window)) return null; try { var f = await BarcodeDetector.getSupportedFormats(); return f.includes('code_128') && f.includes('qr_code') ? new BarcodeDetector({ formats: ['code_128', 'qr_code'] }) : null; } catch (e) { return null; } }
/* iPhone y navegadores sin lector propio: ZXing en WebAssembly, incluido en la carpeta vendor */
async function leerPixeles(datos) {
  if (!cam.wasm) cam.wasm = (async function () { await cargar('vendor/zxing-lector.js'); await cargar('vendor/zxing-motor.js'); var bin = Uint8Array.from(atob(ZXING_MOTOR), function (c) { return c.charCodeAt(0); }).buffer; await ZXingWASM.prepareZXingModule({ overrides: { wasmBinary: bin }, fireImmediately: true }); })();
  try { await cam.wasm; } catch (e) { cam.wasm = null; throw e; }
  var r = await ZXingWASM.readBarcodes(datos, { formats: ['Code128', 'QRCode'], tryHarder: true, maxNumberOfSymbols: 1 }); return r[0] ? r[0].text : '';
}
function pixeles(fuente, w, h, max) { var k = Math.min(1, max / Math.max(w, h)), c = cam.lienzo || (cam.lienzo = document.createElement('canvas')); c.width = Math.round(w * k); c.height = Math.round(h * k); var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(fuente, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height); }
async function encenderCamara(video, alLeer) {
  apagarCamara(); var yo = cam.vivo, fl = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  if (yo !== cam.vivo) { fl.getTracks().forEach(function (t) { t.stop(); }); return; } cam.flujo = fl; video.srcObject = fl; await video.play();
  var d = await detectorNativo(), fallos = 0;
  while (yo === cam.vivo) {
    try {
      var t = ''; if (video.videoWidth) { if (d) { var r = await d.detect(video); t = r[0] ? r[0].rawValue : ''; } else t = await leerPixeles(pixeles(video, video.videoWidth, video.videoHeight, 1280)); }
      if (t && yo === cam.vivo) alLeer(t); fallos = 0;
    } catch (e) { if (++fallos > 20) throw e; }
    await new Promise(function (ok) { setTimeout(ok, 110); });
  }
}
async function leerImagen(archivo) {
  var b = await createImageBitmap(archivo, { imageOrientation: 'from-image' }), d = await detectorNativo(); if (d) { var r = await d.detect(b); if (r[0]) return r[0].rawValue; }
  return leerPixeles(pixeles(b, b.width, b.height, 2200));
}
var audio; function pitido(bien) { try { audio = audio || new AudioContext(); var o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = bien ? 1250 : 240; g.gain.value = .12; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + (bien ? .11 : .35)); } catch (e) { /* sin sonido */ } if (navigator.vibrate) navigator.vibrate(bien ? 60 : [90, 60, 90]); }

/* Pregunta antes de hacer algo que cuenta. Siempre el mismo cuadro y el mismo botón: Confirmar. */
function confirmar(titulo, detalle, no) {
  return new Promise(function (listo) {
    var d = document.createElement('dialog'), t0 = Date.now(), si = false; d.className = 'hoja conf';
    d.innerHTML = '<h1>' + titulo + '</h1><div class="cdet">' + (detalle || '') + '</div><button class="bt cor gr alto" data-si>' + ico('ok', 26) + 'Confirmar</button><button class="bt cla gr" data-no>' + (no || 'Cancelar') + '</button>';
    document.body.append(d); d.showModal(); $('[data-si]', d).focus();
    $('[data-si]', d).onclick = function () { if (Date.now() - t0 < 350) return; si = true; d.close(); };   // evita confirmar sin querer con el mismo Enter
    $('[data-no]', d).onclick = function () { d.close(); }; d.onclick = function (e) { if (e.target === d) d.close(); };
    d.onclose = function () { d.remove(); listo(si); };
  });
}
function marca(texto) { return '<div class="cab1"><img src="' + LOGO_CRESA + '" alt="Cresa"><i class="raya"></i><div class="marca"><b>RUTA</b><span>' + texto + '</span></div></div>'; }

/* Botón "Inicio" en la cabecera: está en toda pantalla que no sea la principal */
function ponerInicio(f) {
  var c = $('#cab .cab1'), q = $('.quien', c); if (!c || $('#ini')) return; if (!q) { q = document.createElement('div'); q.className = 'quien'; c.append(q); }
  q.insertAdjacentHTML('afterbegin', '<button id="ini">' + ico('inicio', 20) + 'Inicio</button>'); $('#ini').onclick = f;
}

/* ---- filtros por región, provincia, ciudad, zona y cadena. Cada lista muestra solo lo que existe con los otros filtros ---- */
var REGIONES = { Costa: 'EL ORO,ESMERALDAS,GUAYAS,LOS RIOS,MANABI,SANTA ELENA,SANTO DOMINGO DE LOS TSACHILAS', Sierra: 'AZUAY,BOLIVAR,CANAR,CARCHI,CHIMBORAZO,COTOPAXI,IMBABURA,LOJA,PICHINCHA,TUNGURAHUA', 'Amazonía': 'MORONA SANTIAGO,NAPO,ORELLANA,PASTAZA,SUCUMBIOS,ZAMORA CHINCHIPE', 'Galápagos': 'GALAPAGOS' };
function region(pr) { var x = sinTildes(pr); return Object.keys(REGIONES).find(function (k) { return REGIONES[k].split(',').includes(x); }) || ''; }
var FILTROS = [['region', 'Región', 'Todas'], ['provincia', 'Provincia', 'Todas'], ['ciudad', 'Ciudad', 'Todas'], ['zona', 'Zona', 'Todas'], ['cadena', 'Cadena', 'Todas']];
function valorF(a, k) { return k === 'region' ? region(a.provincia) : a[k] || ''; }
function pasaF(F, a, menos) { return FILTROS.every(function (c) { return c[0] === menos || !F[c[0]] || valorF(a, c[0]) === F[c[0]]; }); }
function bonito(v, k) { if (k === 'cadena' || k === 'region') return v; return v.replace(/^ZONA\s+/, '').replace(/\s*-\s*/, ' · ').toLowerCase().replace(/(^|[\s.·(])([a-záéíóúñ])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/ (De|Del|Los|La|Las|El) (?=\S)/g, function (m) { return m.toLowerCase(); }); }
/* el = dónde se dibuja, F = lo elegido, base = agencias, cambia = qué hacer al cambiar */
function filtros(el, F, base, cambia) {
  var n = FILTROS.filter(function (c) { return F[c[0]]; }).length, ab = $('details', el) ? $('details', el).open : n > 0 || innerWidth > 720;
  el.innerHTML = '<details class="filt"' + (ab ? ' open' : '') + '><summary>' + ico('filtro', 20) + 'Filtrar' + (n ? ' <b>' + n + '</b>' : '') + ico('sig', 20) + '</summary><div>' + FILTROS.filter(function (c) { return base.some(function (x) { return valorF(x, c[0]); }); }).map(function (c) {
    var v = Array.from(new Set(base.filter(function (a) { return pasaF(F, a, c[0]); }).map(function (a) { return valorF(a, c[0]); }).concat(F[c[0]] || []).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); });
    return '<label class="c"><span>' + c[1] + '</span><select data-k="' + c[0] + '"' + (F[c[0]] ? ' class="puesto"' : '') + '>' + opc([['', c[2]]].concat(v.map(function (x) { return [x, bonito(x, c[0])]; })), F[c[0]] || '') + '</select></label>';
  }).join('') + (n ? '<button type="button" class="enl" data-q>Quitar filtros</button>' : '') + '</div></details>';
  $$('select', el).forEach(function (s) { s.onchange = function () { F[s.dataset.k] = s.value; filtros(el, F, base, cambia); cambia(); }; });
  if ($('[data-q]', el)) $('[data-q]', el).onclick = function () { FILTROS.forEach(function (c) { F[c[0]] = ''; }); filtros(el, F, base, cambia); cambia(); };
}

/* ---- páginas ---- */
function paginas(total, por, pag) {
  var n = Math.ceil(total / por); if (n < 2) return ''; var v = [0, n - 1, pag - 1, pag, pag + 1].filter(function (x, i, l) { return x >= 0 && x < n && l.indexOf(x) === i; }).sort(function (a, b) { return a - b; }), o = '', u = -1;
  v.forEach(function (x) { if (x - u > 1) o += '<span>…</span>'; o += '<button data-p="' + x + '"' + (x === pag ? ' aria-current="page"' : '') + '>' + (x + 1) + '</button>'; u = x; });
  return '<nav class="pags" aria-label="Páginas"><button data-p="' + (pag - 1) + '"' + (pag ? '' : ' disabled') + ' aria-label="Página anterior" class="ant">' + ico('sig', 20) + '</button>' + o + '<button data-p="' + (pag + 1) + '"' + (pag < n - 1 ? '' : ' disabled') + ' aria-label="Página siguiente">' + ico('sig', 20) + '</button></nav>';
}
function copiar(t, m) { return navigator.clipboard.writeText(t).then(function () { avisar(m || 'Copiado.'); return true; }, function () { avisar('No se pudo copiar.', 'mal'); return false; }); }
function hoyMas(n, habil) { var d = new Date(); d.setDate(d.getDate() + n); while (habil && (d.getDay() === 0 || d.getDay() === 6)) d.setDate(d.getDate() + 1); return d.toLocaleDateString('sv'); }

/* ---- guías de ejemplo: de hoy hasta hace tres meses ---- */
function sembrar() {
  if (caja.lee('sembrado', 0)) return; caja.pon('sembrado', 1);
  var hoy = Date.now(), ADM = { rol: 'guias', nombre: 'César Izquierdo (ejemplo)' };
  var L = [['CRE004', 92, 'Habladores Black Friday', 1, 'EsEs*'], ['CRE032', 92, 'Habladores Black Friday', 1, 'Es*'], ['JAP026', 92, 'Habladores Black Friday', 1, 'Es*'], ['ORV031', 33, 'Mueble exhibidor SMC', 2, 'EsEs*'], ['CRE012', 33, 'POP Tundra', 1, 'Es*'], ['MOTZ001', 33, 'Rompetráfico Tundra', 1, 'Es*'],
    ['CRE003', 6, 'Mueble exhibidor SMC', 3, 'Es*'], ['MOTZ016', 5, 'POP SMC y Tundra', 1, 'EsEs*'], ['ORV003', 5, 'POP Tundra y SMC', 1, 'EsE'], ['PMN005', 5, 'POP SMC y Tundra', 1, 'Es'], ['JAP031', 4, 'Habladores y vibrines', 2, 'Es-'], ['CRE047', 3, 'Mueble exhibidor SMC', 2, 'EsEs*'], ['MOTZ010', 2, 'Rompetráfico Tundra', 1, 'Es*'], ['ORV066', 2, 'POP Tundra y SMC', 1, 'Es'], ['CRE028', 1, 'Banderines Tundra', 1, 'Es'], ['JAP060', 1, 'POP SMC', 1, 'EsEs'], ['MOTZ014', 1, 'POP Tundra', 2, 'Es'], ['CRE012', 0, 'Mueble exhibidor SMC', 2, 'E'], ['ORV040', 0, 'POP Tundra y SMC', 1, ''], ['CRE031', 0, 'Mueble exhibidor SMC', 2, '', 'P']];
  L.forEach(function (x) {
    var t = hoy - x[1] * DIA - (x[1] ? 24 : 1) * 36e5 * .3, reloj = function () { return new Date(Math.min(t, hoy)).toISOString(); };
    var g = procesar(bdLocal, 'crear', { lote: 'Ejemplo', origen: x[5] === 'P' ? { t: 'PROV', ced: 'GYE', dia: hoyMas(1, true), hora: '10:00', prov: 'Muebles Ejemplo', placa: 'GAA-0000', gente: [{ n: 'Persona de ejemplo', c: '0900000000' }] } : { t: 'JTM', dia: x[1] ? new Date(t).toLocaleDateString('sv') : hoyMas(1, true), quien: 'César Izquierdo' }, items: [{ cod: x[0], contenido: x[2], bultos: x[3], fragil: /Mueble/.test(x[2]) }] }, ctxPrueba(ADM, reloj)).guias[0], sede = 'GYE';
    x[4].split('').forEach(function (p, i) {
      t += (x[1] ? [2, 3, 10, 4, 3][i] : .1) * 36e5;
      if (p === '*' || p === '-') { g = bdLocal.guia(g.n); procesar(bdLocal, 'recibir', { codigo: g.n, llegaron: p === '-' ? 1 : g.bultos, foto: 'data:image/jpeg;base64,AAAA' }, ctxPrueba({ rol: 'agencia', cod: g.cod, agencia: g.agencia, nombre: 'Jefe de agencia (ejemplo)' }, reloj)); g = bdLocal.guia(g.n); g.fotos.forEach(function (f) { caja.quita(f); }); g.fotos = ['ejemplo']; bdLocal.guardar([g]); return; }
      if (p === 'E' && i > 1) sede = 'UIO';
      procesar(bdLocal, 'escanear', { eventos: [{ id: azar(8), codigo: g.n }] }, ctxPrueba({ rol: 'bodega', sede: sede, nombre: 'Bodega (ejemplo)' }, reloj));
    });
  });
}
