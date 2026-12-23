/* Administración: una sola persona. No está enlazada desde ninguna otra pantalla. */
PORTAL = 'admin';
var S = { agencias: [], usuarios: [], claves: {}, ajustes: Object.assign({}, AJUSTES_BASE) }, APP = $('#app'); dialogos();
function ir(v) { if (location.hash === '#' + v) pintar(); else location.hash = v; }
function pantalla(f) { APP.style.animation = 'none'; void APP.offsetWidth; APP.style.animation = ''; window.scrollTo(0, 0); f(); }
function cabeza(t, sub, atras) { setTimeout(function () { if ($('#atras')) $('#atras').onclick = atras; }); return '<button type="button" class="atras" id="atras">' + ico('sig', 22) + 'Atrás</button><h1 class="preg">' + t + '</h1>' + (sub ? '<p class="g subp">' + sub + '</p>' : ''); }
function bajarCSV(F, n) { return bajar(new Blob(['\ufeff' + F.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (/^[=+@]/.test(c)) c = "'" + c; return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n')], { type: 'text/csv' }), n); }
function alSalir() { pintar(); }
async function traer() { var r = await api('config'); if (!r.ok) { avisar(r.mensaje, 'mal'); return false; } YO = r.yo; S.usuarios = r.usuarios; S.claves = r.claves; S.ajustes = r.ajustes; S.agencias = r.agencias.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es', { numeric: true }); }); return true; }
async function pintar() {
  if (HOJA.open) HOJA.close(); if (PRUEBA) YO = { rol: 'admin', nombre: 'César Izquierdo', correo: '' };
  $('#cab').innerHTML = marca('Administración').replace(/<\/div>$/, YO && !PRUEBA ? '<div class="quien"><button id="sal" aria-label="Salir">' + ico('salir', 20) + '</button></div></div>' : '</div>'); if ($('#sal')) $('#sal').onclick = salir;
  if (!YO && !leeSesion()) { pantallaCorreo(APP, 'Administración', 'Solo entra el administrador de RUTA.', 'correo', pintar); return; }
  APP.innerHTML = '<div class="vac">Cargando…</div>'; if (!await traer()) return; pantalla(location.hash === '#agencias' ? vAgencias : vAjustes);
}
window.addEventListener('hashchange', pintar);
function vAjustes() {
  var yo = S.usuarios.find(function (u) { return u.rol === 'admin'; }) || {}, us = S.usuarios.filter(function (u) { return u.rol !== 'admin'; }).map(function (u) { return Object.assign({}, u); });
  APP.innerHTML = '<div class="paso ancho">' + '<h1 class="preg">Administración</h1>' + '<button class="caja fila grb" id="aa">' + ico('agencias', 30) + '<span style="flex:1"><b>Agencias</b><span class="g">' + S.agencias.length + ' puntos: dirección, jefe y correo</span></span>' + ico('sig', 22) + '</button>' +
    '<section class="caja"><h2>Quién puede crear guías</h2><p class="g">Entran con su correo. Solo crean guías y ven el tracking: no pueden configurar, escanear ni recibir. La primera vez, cada una elige su área y su cadena.</p><label class="c" style="margin-top:14px"><span>Tu nombre (administrador, ' + esc(yo.correo || '') + ')</span><input id="mn" maxlength="80"></label><div id="us"></div><div class="fila" style="margin-top:14px"><button class="bt cla" id="um">' + ico('mas') + 'Agregar persona</button><button class="bt cla" id="up">' + ico('lista') + 'Pegar lista</button><button class="bt" id="ug">Guardar</button></div></section>' +
    '<section class="caja"><h2>Equipos de bodega</h2><p class="g" style="margin-bottom:16px">Se escanea una sola vez con el celular o la computadora de cada bodega. Si se pierde un equipo, crea un acceso nuevo y el anterior deja de servir.</p><div class="dos" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">' + Object.keys(SEDES).map(function (s) { return '<div class="claveqr"><div id="q' + s + '"></div><div><b>CEDIS ' + SEDES[s] + '</b><br><br><button class="bt cla ch" data-c="' + s + '">Copiar acceso</button><br><button class="bt pe ch" data-n="' + s + '">Crear uno nuevo</button></div></div>'; }).join('') + '</div></section>' +
    '<form class="caja campos"><label class="c"><span>Avisar si un envío no se mueve en (días)</span><input id="jd" inputmode="numeric"></label><div class="todo"><button class="bt">Guardar</button></div></form></div>';
  $('#mn').value = yo.nombre || '';
  $('#aa').onclick = function () { ir('agencias'); };
  function filas() { $('#us').innerHTML = us.map(function (u, i) { return '<div class="usu"><input type="text" data-i="' + i + '" data-k="nombre" placeholder="Nombre" aria-label="Nombre" maxlength="80"><input type="email" data-i="' + i + '" data-k="correo" placeholder="correo@cresa.ec" aria-label="Correo"><button class="cerrar" data-q="' + i + '" aria-label="Quitar">' + ico('borrar', 18) + '</button></div>'; }).join('');
    $$('#us [data-k]').forEach(function (e) { e.value = us[+e.dataset.i][e.dataset.k] || ''; e.onchange = e.oninput = function () { us[+e.dataset.i][e.dataset.k] = e.value; }; }); $$('#us [data-q]').forEach(function (b) { b.onclick = function () { us.splice(+b.dataset.q, 1); filas(); }; }); } filas();
  $('#um').onclick = function () { us.push({ nombre: '', correo: '' }); filas(); $$('#us input').slice(-2)[0].focus(); };
  $('#up').onclick = function () {
    HOJA.innerHTML = '<div class="fila" style="flex-wrap:nowrap"><h1 style="flex:1">Pegar lista</h1>' + cerrarBt() + '</div><p class="g" style="margin:10px 0 14px">Una persona por línea: nombre y correo.</p><textarea id="pl" rows="10" aria-label="Lista de personas" placeholder="Ana Pérez, ana.perez@cresa.ec"></textarea><button class="bt gr" id="pk" style="margin-top:16px">Agregar a la lista</button>'; HOJA.showModal(); $('#pl').focus();
    $('#pk').onclick = function () {
      var l = leerPersonas($('#pl').value), n = 0; if (!l.length) { avisar('No encontré ningún correo en ese texto.', 'mal'); return; }
      us = us.filter(function (u) { return u.nombre || u.correo; }); var ya = us.map(function (u) { return u.correo.toLowerCase(); }).concat((yo.correo || '').toLowerCase());
      l.forEach(function (x) { if (ya.includes(x.correo)) return; ya.push(x.correo); us.push(x); n++; }); HOJA.close(); filas(); avisar(n ? plural(n, 'persona agregada', 'personas agregadas') + '. Revisa y presiona Guardar.' : 'Todas ya estaban en la lista.');
    };
  };
  $('#ug').onclick = async function () { if (!await confirmar('¿Guardar quién puede crear guías?', '<p>' + (us.map(function (u) { return esc(u.nombre + ' (' + u.correo + ')'); }).join('<br>') || 'Solo tú, el administrador.') + '</p>', 'Corregir')) return; ocupado(this, async function () { var r = await api('usuarios', { usuarios: us, miNombre: $('#mn').value }); if (!r.ok) { avisar(r.mensaje, 'mal'); return; } S.usuarios = r.usuarios; avisar('Personas guardadas.'); }); };
  var link = function (s) { return CONFIG.URL_PUBLICA + 'bodega.html#k-' + S.claves[s]; };
  Object.keys(SEDES).forEach(function (s) { var L = LapizSVG(40, 40); pintaQR(L, link(s), 2, 2, 36); $('#q' + s).innerHTML = L.fin().replace('Vista previa de la guía', 'Acceso de CEDIS ' + SEDES[s]); });
  $$('[data-c]').forEach(function (b) { b.onclick = function () { navigator.clipboard.writeText(link(b.dataset.c)).then(function () { avisar('Copiado. Envíalo solo al encargado de esa bodega.'); }, function () { avisar(link(b.dataset.c)); }); }; });
  $$('[data-n]').forEach(function (b) { b.onclick = async function () { var z = b.dataset.n; if (!await confirmar('¿Crear un acceso nuevo?', '<p>Los equipos de CEDIS ' + SEDES[z] + ' dejarán de escanear hasta que lean el QR nuevo.</p>')) return; ocupado(b, async function () { var r = await api('claveBodega', { sede: z }); if (!r.ok) { avisar(r.mensaje, 'mal'); return; } S.claves = r.claves; vAjustes(); avisar('Listo. Que la bodega escanee el QR nuevo.'); }); }; });
  $('#jd').value = S.ajustes.diasAlerta;
  $('form').onsubmit = function (e) { e.preventDefault(); ocupado($('form .bt'), async function () { var r = await api('ajustes', { ajustes: { diasAlerta: $('#jd').value } }); if (!r.ok) { avisar(r.mensaje, 'mal'); return; } S.ajustes = Object.assign({}, S.ajustes, r.ajustes); avisar('Guardado.'); }); };
}
/* Lee "Nombre, correo", "Nombre <correo>; ..." o dos columnas copiadas de Excel */
function leerPersonas(t) {
  return String(t).split(/[\n;]+/).map(function (f) { var m = f.match(/[^\s,;<>()|]+@[^\s,;<>()|]+\.[a-z]{2,}/i); if (!m) return null; var c = m[0].toLowerCase(), n = f.replace(m[0], '').replace(/[<>()|,\t]+/g, ' ').replace(/\s+/g, ' ').trim(); return { nombre: (n || c.split('@')[0].split('.').map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join(' ')).slice(0, 80), correo: c }; }).filter(Boolean);
}
function vAgencias() {
  APP.innerHTML = '<div class="paso ancho">' + cabeza('Agencias', S.agencias.length + ' puntos. El correo es con el que entra cada jefe.', function () { ir('ajustes'); }) + '<div class="fila" style="margin-bottom:14px"><button class="bt" id="an">' + ico('mas') + 'Agregar</button><label class="bt cla" style="cursor:pointer">' + ico('subir') + 'Subir lista<input type="file" id="af" accept=".csv,.xlsx,.xls" hidden></label><button class="bt cla" id="ax">' + ico('descargar') + 'Bajar lista</button></div><div class="busca">' + ico('buscar') + '<input id="aq" type="text" placeholder="Buscar agencia, ciudad o jefe"></div><div class="reg" id="li" style="margin-top:14px"></div></div>';
  function ver() { var T = sinTildes($('#aq').value).split(' ').filter(Boolean), l = S.agencias.filter(function (a) { var t = sinTildes(CAMPOS_AGENCIA.map(function (c) { return a[c]; }).join(' ')); return T.every(function (p) { return t.includes(p); }); }); $('#li').innerHTML = l.map(function (a) { return '<button class="tk" data-i="' + S.agencias.indexOf(a) + '"><span><b>' + esc(a.nombre) + '</b><span class="g ch">' + esc([a.ciudad, a.jefe, a.correo].filter(Boolean).join(' · ')) + '</span>' + (a.correo || PRUEBA ? '' : '<span class="ch" style="color:var(--co);font-weight:600">Sin correo: el jefe no puede entrar</span>') + '</span>' + ico('editar', 18) + '</button>'; }).join('') || '<div class="vac">Ninguna coincide.</div>'; $$('#li .tk').forEach(function (b) { b.onclick = function () { editar(+b.dataset.i); }; }); }
  $('#aq').oninput = ver; ver(); $('#an').onclick = function () { editar(-1); };
  async function guardar(l, m) { var r = await api('agencias', { agencias: l }); if (!r.ok) { avisar(r.mensaje, 'mal'); return false; } await traer(true); vAgencias(); avisar(m); return true; }
  $('#ax').onclick = function () { bajarCSV([CAMPOS_AGENCIA].concat(S.agencias.map(function (a) { return CAMPOS_AGENCIA.map(function (c) { return a[c] || ''; }); })), 'Agencias RUTA.csv'); };
  $('#af').onchange = async function () {
    var f = this.files[0]; this.value = ''; if (!f) return; var o; try { o = objetos(await leerTabla(f)); } catch (e) { avisar('No pude leer ese archivo.', 'mal'); return; }
    var l = o.filas.map(function (x) { x.nombre = x.agencia || ''; delete x.agencia; return x; }).filter(function (x) { return x.codigo && x.nombre && x.ciudad && x.provincia; }); if (!l.length) { avisar('El archivo necesita las columnas codigo, nombre, ciudad y provincia.', 'mal'); return; }
    var m = new Map(S.agencias.map(function (a) { return [a.codigo, a]; })), nue = 0; l.forEach(function (x) { var v = m.get(x.codigo), lim = {}; if (!v) nue++; Object.keys(x).forEach(function (c) { if (x[c]) lim[c] = x[c]; }); m.set(x.codigo, Object.assign({}, v, lim)); });
    if (!await confirmar('¿Subir esta lista?', '<p>' + plural(nue, 'agencia nueva', 'agencias nuevas') + ' y ' + plural(l.length - nue, 'actualizada', 'actualizadas') + '.</p>')) return;
    guardar(Array.from(m.values()), l.length + ' agencias leídas: ' + nue + ' nuevas y ' + (l.length - nue) + ' actualizadas.');
  };
  function editar(i) {
    var a = i < 0 ? {} : S.agencias[i], et = { codigo: 'Código (Dynamics)', nombre: 'Nombre', anterior: 'Nombre anterior', cadena: 'Cadena', ciudad: 'Ciudad (sale en grande)', provincia: 'Provincia', sector: 'Sector', direccion: 'Dirección', referencia: 'Referencia', jefe: 'Jefe de agencia', telefono: 'Celular', correo: 'Correo con el que entra', zona: 'Zona' };
    HOJA.innerHTML = '<div class="fila" style="flex-wrap:nowrap"><h1 style="flex:1">' + (i < 0 ? 'Nueva agencia' : 'Editar agencia') + '</h1>' + cerrarBt() + '</div><form class="campos" style="margin-top:18px">' + CAMPOS_AGENCIA.map(function (c) { return '<label class="c' + (['nombre', 'direccion', 'jefe', 'correo'].includes(c) ? ' todo' : '') + '"><span>' + et[c] + '</span>' + (c === 'provincia' ? '<select name="provincia" required><option value="">Elige</option>' + opc(PROVINCIAS, a.provincia && PROVINCIAS.find(function (p) { return sinTildes(p) === sinTildes(a.provincia); })) + '</select>' : '<input name="' + c + '" type="' + (c === 'correo' ? 'email' : 'text') + '" maxlength="220"' + (['codigo', 'nombre', 'ciudad'].includes(c) ? ' required' : '') + '>') + '</label>'; }).join('') + '<div class="todo fila"><button class="bt">Guardar</button>' + (i < 0 ? '' : '<button type="button" class="bt pe" id="ab">Quitar de la lista</button>') + '</div></form>';
    var f = $('form', HOJA); CAMPOS_AGENCIA.forEach(function (c) { if (c !== 'provincia') f.elements[c].value = a[c] || ''; }); HOJA.showModal();
    f.onsubmit = function (e) { e.preventDefault(); var n = Object.fromEntries(new FormData(f)), l = S.agencias.slice(); if (i < 0) l.push(n); else l[i] = n; ocupado($('.bt', f), async function () { if (await guardar(l, 'Agencia guardada.')) HOJA.close(); }); };
    if ($('#ab')) $('#ab').onclick = async function () { if (!await confirmar('¿Quitar esta agencia?', '<p><b>' + esc(a.nombre) + '</b></p><p>Su jefe ya no podrá entrar.</p>', 'No, dejarla')) return; var l = S.agencias.slice(), q = l.splice(i, 1)[0]; ocupado(this, async function () { if (await guardar(l, '')) { HOJA.close(); avisar(q.nombre + ' ya no está en la lista.', '', ['Deshacer', function () { guardar(S.agencias.concat(q), 'Agencia recuperada.'); }]); } }); };
  }
}


document.fonts.load('800 20px REM').then(pintar, pintar);
