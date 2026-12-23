/* RUTA · conexión con Google Sheets y Drive. Las reglas del sistema están más abajo (nucleo.js).
 * Primera vez: ejecuta  configurar  y luego Implementar > Nueva implementación > Aplicación web
 * (Ejecutar como: Yo · Quién tiene acceso: Cualquier persona). */
const HOJA_G = 'Guías', HOJA_E = 'Movimientos', HOJA_A = 'Agencias';
const CAB_G = ['Guía', 'Estado', 'Creada', 'Último movimiento', 'Ciudad', 'Provincia', 'Cadena', 'Agencia', 'Contenido', 'Bultos', 'Envío', 'Remitente', 'Recibió', 'Novedad', 'Foto', 'Datos (no tocar)'];
const CAB_E = ['Fecha', 'Guía', 'Movimiento', 'Bulto(s)', 'Quién', 'Acceso', 'Ciudad', 'Agencia', 'Nota'];
const HOJA_H = 'Histórico', DIAS_ACTIVA = 45;
const HOJA_U = 'Personas', CAB_U = ['correo', 'nombre', 'rol'];
const PROPS = PropertiesService.getScriptProperties();
const ZONA = 'America/Guayaquil', URL_RUTA = 'https://cdizquierdoc-hub.github.io/ruta/', RESERVA = 30;   // RESERVA: correos del día que se guardan para los códigos de entrada

function onOpen() { SpreadsheetApp.getUi().createMenu('RUTA').addItem('Configurar', 'configurar').addToUi(); }
function configurar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PROPS.setProperty('LIBRO', ss.getId());
  [[HOJA_G, CAB_G], [HOJA_H, CAB_G], [HOJA_E, CAB_E], [HOJA_A, CAMPOS_AGENCIA], [HOJA_U, CAB_U]].forEach(([n, cab]) => {
    const h = ss.getSheetByName(n) || ss.insertSheet(n);
    h.getRange(1, 1, h.getMaxRows(), cab.length).setNumberFormat('@');
    h.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold').setBackground('#64489D').setFontColor('#FFFFFF');
    h.setFrozenRows(1);
  });
  [HOJA_G, HOJA_H].forEach(h => ss.getSheetByName(h).hideColumns(CAB_G.length));
  ScriptApp.getProjectTriggers().filter(t => ['archivar', 'avisosNuevos', 'resumenDiario'].indexOf(t.getHandlerFunction()) >= 0).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('archivar').timeBased().everyDays(1).atHour(3).create();
  ScriptApp.newTrigger('avisosNuevos').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('resumenDiario').timeBased().everyDays(1).atHour(7).inTimezone(ZONA).create();
  if (!PROPS.getProperty('CARPETA')) PROPS.setProperty('CARPETA', DriveApp.createFolder('RUTA · Fotos de entrega').getId());
  if (!PROPS.getProperty('SECRETO')) PROPS.setProperties({ SECRETO: azar_(40), BODEGA_GYE: azar_(16), BODEGA_UIO: azar_(16) });
  const u = ss.getSheetByName(HOJA_U), yo = Session.getEffectiveUser().getEmail().toLowerCase();
  if (u.getLastRow() < 2) u.getRange(2, 1, 1, 3).setNumberFormat('@').setValues([[yo, 'Administrador', 'admin']]);
  MailApp.getRemainingDailyQuota();
  Logger.log('RUTA quedó lista. Primer administrador: ' + yo);
}
/* Cada madrugada pasa al Histórico las guías cerradas hace más de 45 días. Nada se borra: así los escaneos siguen rápidos por muchos años. */
function archivar() {
  const c = LockService.getScriptLock(); c.waitLock(25000);
  try {
    const ss = SpreadsheetApp.openById(PROPS.getProperty('LIBRO')), a = ss.getSheetByName(HOJA_G), h = ss.getSheetByName(HOJA_H), N = CAB_G.length, u = a.getLastRow(); if (u < 2) return;
    const filas = a.getRange(2, 1, u - 1, N).getValues(), corte = Date.now() - DIAS_ACTIVA * 864e5, queda = [], pasa = [];
    filas.forEach(r => { let g = null; try { g = JSON.parse(r[N - 1]); } catch (e) { /* se queda donde está */ } (g && (g.estado === 'FIN' || g.estado === 'ANU') && !g.nov && Date.parse(g.mod) < corte ? pasa : queda).push(r); });
    if (!pasa.length) return;
    const uh = h.getLastRow(), ya = new Set(uh < 2 ? [] : h.getRange(2, 1, uh - 1, 1).getValues().map(x => String(x[0])));
    anexar_(h, pasa.filter(r => !ya.has(String(r[0])))); SpreadsheetApp.flush();   // primero se copia; solo después se retira
    a.getRange(2, 1, u - 1, N).clearContent(); anexar_(a, queda); SpreadsheetApp.flush();
  } finally { c.releaseLock(); }
}
/* Correos al supervisor de transporte. Lo nuevo se junta cada 15 minutos para no llenarle el buzón. */
function supervisores_() { try { return (JSON.parse(PROPS.getProperty('AJUSTES') || '{}').equipo || []).filter(p => p.sup).map(p => p.correo); } catch (e) { return []; } }
function mandar_(para, asunto, texto) {
  if (!para.length || MailApp.getRemainingDailyQuota() < RESERVA + para.length) return false;
  MailApp.sendEmail({ to: para.join(','), name: 'RUTA Cresa', subject: asunto, body: texto + '\n\n\nVer todo lo pendiente: ' + URL_RUTA + 'transporte.html' }); return true;
}
function avisosNuevos() {
  if (!PROPS.getProperty('AVISOS')) return;
  const c = LockService.getScriptLock(); c.waitLock(25000);
  try {
    const ids = JSON.parse(PROPS.getProperty('AVISOS') || '[]'), para = supervisores_(); if (!ids.length) return;
    const P = pendientes(abrirBd_().guias().filter(g => g.estado === 'GEN' && ids.indexOf(g.li || g.n) >= 0)), n = P.recoger.length + P.proveedor.length;
    if (!n || !para.length || mandar_(para, 'RUTA: ' + cuantos(n, 'envío nuevo', 'envíos nuevos') + ' para transporte', textoPendientes(P))) PROPS.deleteProperty('AVISOS');
  } finally { c.releaseLock(); }
}
function resumenDiario() {
  if (+Utilities.formatDate(new Date(), ZONA, 'u') > 5) return;
  const P = pendientes(abrirBd_().guias()), n = Object.keys(P).reduce((a, k) => a + P[k].length, 0);
  if (n) mandar_(supervisores_(), 'RUTA: ' + cuantos(n, 'envío pendiente', 'envíos pendientes') + ' de transporte hoy', textoPendientes(P));
}
function anexar_(h, filas) { if (!filas.length) return; const r0 = h.getLastRow() + 1, r1 = r0 + filas.length - 1; if (r1 > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), r1 - h.getMaxRows() + 200); h.getRange(r0, 1, filas.length, filas[0].length).setNumberFormat('@').setValues(filas); }
function azar_(n) { const abc = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; while (s.length < n) Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid()).forEach(h => { const v = (h + 256) % 256; if (v < 248 && s.length < n) s += abc[v % 31]; }); return s; }

function abrirBd_() {
  const ss = SpreadsheetApp.openById(PROPS.getProperty('LIBRO')), hG = ss.getSheetByName(HOJA_G), hE = ss.getSheetByName(HOJA_E), hA = ss.getSheetByName(HOJA_A), hH = ss.getSheetByName(HOJA_H);
  const hU = ss.getSheetByName(HOJA_U), N = CAB_G.length;
  const tabla = (h, cab) => { const u = h.getLastRow(); return u < 2 ? [] : h.getRange(2, 1, u - 1, cab.length).getValues().map(r => { const o = {}; cab.forEach((c, i) => { o[c] = String(r[i]).trim(); }); return o; }).filter(o => o[cab[0]]); };
  const reemplaza = (h, cab, l) => { const u = h.getLastRow(); if (u > 1) h.getRange(2, 1, u - 1, cab.length).clearContent(); anexar(h, l.map(a => cab.map(c => a[c] || ''))); };
  let cA = null, cU = null;
  let cache = null;
  const leer = () => {
    if (cache) return cache;
    cache = new Map(); const u = hG.getLastRow();
    if (u > 1) hG.getRange(2, N, u - 1, 1).getValues().forEach((r, i) => { try { const g = JSON.parse(r[0]); cache.set(g.n, { g: g, fila: i + 2 }); } catch (e) { /* fila dañada: se ignora */ } });
    return cache;
  };
  const fecha = f => f ? Utilities.formatDate(new Date(f), ZONA, 'yyyy-MM-dd HH:mm') : '';
  const fila = g => [g.n, nombrePaso(g.estado), fecha(g.fecha), fecha(g.mod), g.ciudad, g.provincia, g.cadena, g.agencia, g.contenido, g.bultos, g.lote, g.remitente, g.fin ? g.fin.q : '', g.nov ? g.nov.t : '', g.fotos && g.fotos.length ? 'https://drive.google.com/file/d/' + g.fotos[g.fotos.length - 1] + '/view' : '', JSON.stringify(g)].map(String);
  const anexar = anexar_;
  // El histórico solo se abre cuando alguien busca algo viejo
  let ch = null; const viejas = () => { if (ch) return ch; ch = new Map(); const u = hH.getLastRow(); if (u > 1) hH.getRange(2, N, u - 1, 1).getValues().forEach((r, i) => { try { const g = JSON.parse(r[0]); ch.set(g.n, { g: g, fila: i + 2 }); } catch (e) { /* fila dañada */ } }); return ch; };
  return {
    guia: n => { const x = leer().get(n) || viejas().get(n); return x ? JSON.parse(JSON.stringify(x.g)) : null; },
    guias: () => [...leer().values()].map(x => x.g),
    todas: () => { const m = leer(); return [...m.values()].map(x => x.g).concat([...viejas().values()].filter(x => !m.has(x.g.n)).map(x => x.g)); },
    guardar: l => { const m = leer(), nuevas = []; l.forEach(g => { const x = m.get(g.n), v = !x && ch && ch.get(g.n); if (x || v) { (x ? hG : hH).getRange((x || v).fila, 1, 1, N).setNumberFormat('@').setValues([fila(g)]); (x || v).g = g; } else nuevas.push(g); }); anexar(hG, nuevas.map(fila)); if (nuevas.length) cache = null; },
    bitacora: f => anexar(hE, f.map(r => [fecha(r[0])].concat(r.slice(1)).map(String))),
    reservar: (anio, k) => { const c = 'SEC_' + anio, a = +PROPS.getProperty(c) || 0; PROPS.setProperty(c, String(a + k)); return a + 1; },
    agencias: () => cA || (cA = tabla(hA, CAMPOS_AGENCIA)), guardarAgencias: l => { reemplaza(hA, CAMPOS_AGENCIA, l); cA = null; },
    usuarios: () => cU || (cU = tabla(hU, CAB_U)), guardarUsuarios: l => { reemplaza(hU, CAB_U, l); cU = null; },
    claves: () => ({ GYE: PROPS.getProperty('BODEGA_GYE'), UIO: PROPS.getProperty('BODEGA_UIO') }), guardarClave: (s, k) => PROPS.setProperty('BODEGA_' + s, k),
    pref: co => { try { return JSON.parse(PROPS.getProperty('PREF_' + co) || '{}'); } catch (e) { return {}; } }, guardarPref: (co, o) => PROPS.setProperty('PREF_' + co, JSON.stringify(o)),
    ajustes: () => { try { return JSON.parse(PROPS.getProperty('AJUSTES') || '{}'); } catch (e) { return {}; } },
    pideAviso: id => { const l = JSON.parse(PROPS.getProperty('AVISOS') || '[]'); l.push(id); PROPS.setProperty('AVISOS', JSON.stringify(l.slice(-500))); },
    guardarAjustes: o => PROPS.setProperty('AJUSTES', JSON.stringify(o)),
    guardarFoto: (n, url) => DriveApp.getFolderById(PROPS.getProperty('CARPETA')).createFile(Utilities.newBlob(Utilities.base64Decode(url.split(',')[1]), 'image/jpeg', 'Guia ' + mostrarNumero(n) + ' ' + Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HHmm') + '.jpg')).getId(),
    leerFoto: id => 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes())
  };
}
function contexto_(sesion) {
  const c = CacheService.getScriptCache();
  return {
    sesion: sesion, ahora: () => new Date().toISOString(), azar: azar_, codigo: () => { const h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid()); let n = 0; for (let i = 0; i < 5; i++) n = n * 256 + (h[i] + 256) % 256; return ('00000' + n % 1000000).slice(-6); },
    firma: t => Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(t, PROPS.getProperty('SECRETO'))).replace(/=+$/, ''),
    temporal: { lee: k => c.get(k), pon: (k, v, s) => c.put(k, v, s), quita: k => c.remove(k) },
    correo: (para, cod, quien) => {
      if (MailApp.getRemainingDailyQuota() < 1) return false;
      MailApp.sendEmail({ to: para, name: 'RUTA Cresa', subject: 'Tu código para entrar a RUTA: ' + cod, body: 'Hola, ' + (quien.agencia || quien.nombre) + '.\n\nTu código es ' + cod + '. Vence en 10 minutos.\n\nNo lo compartas. Si no lo pediste, ignora este correo.' }); return true;
    }
  };
}
function salida_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return salida_({ ok: true, sistema: 'RUTA' }); }
function doPost(e) {
  const LECTURA = ['entrarBodega', 'ver', 'datos', 'foto', 'historial', 'config'];
  let candado = null;
  try {
    const p = JSON.parse(e.postData.contents);
    if (LECTURA.indexOf(p.accion) < 0) { candado = LockService.getScriptLock(); candado.waitLock(25000); }
    const r = procesar(abrirBd_(), p.accion, p.datos, contexto_(p.sesion));
    if (candado) SpreadsheetApp.flush();
    return salida_(r);
  } catch (err) { console.error(err && err.stack || err); return salida_({ ok: false, error: 'servidor', mensaje: 'El sistema está ocupado. Intenta otra vez.' }); }
  finally { if (candado) candado.releaseLock(); }
}

/* ================= nucleo.js (no editar aquí) ================= */
/* RUTA · Registro Único de Traslados a Agencias
 * Reglas del sistema. Este mismo código corre en el navegador (modo prueba) y en
 * Google Apps Script (modo compartido), para que los dos se comporten igual.
 *
 * Quién puede qué (se revisa aquí, en el servidor, no solo en la pantalla):
 *   guias    crea, imprime y consulta. No escanea ni recibe ni configura.
 *   admin    una sola persona. Configura agencias, personas y equipos de bodega. Tampoco escanea ni recibe.
 *   bodega   solo escanea, y solo en su CEDIS. El sistema decide si llega o sale.
 *   transporte  el supervisor. Solo mira lo pendiente; no crea, no escanea y no recibe.
 *   agencia  solo recibe guías dirigidas a su agencia, con foto. */
var VER = 2;   // sube cuando las pantallas necesitan un servidor nuevo
var SEDES = { GYE: 'Guayaquil', UIO: 'Quito' };
var PROVINCIAS = ['AZUAY', 'BOLÍVAR', 'CAÑAR', 'CARCHI', 'CHIMBORAZO', 'COTOPAXI', 'EL ORO', 'ESMERALDAS', 'GALÁPAGOS', 'GUAYAS', 'IMBABURA',
  'LOJA', 'LOS RÍOS', 'MANABÍ', 'MORONA SANTIAGO', 'NAPO', 'ORELLANA', 'PASTAZA', 'PICHINCHA', 'SANTA ELENA',
  'SANTO DOMINGO DE LOS TSÁCHILAS', 'SUCUMBÍOS', 'TUNGURAHUA', 'ZAMORA CHINCHIPE'];
var AJUSTES_BASE = { diasAlerta: 3, area: '' };
var CAMPOS_AGENCIA = ['codigo', 'nombre', 'anterior', 'cadena', 'ciudad', 'provincia', 'sector', 'direccion', 'referencia', 'jefe', 'telefono', 'correo', 'zona'];
var DIA = 864e5, DURA = { agencia: 90 * DIA, guias: 30 * DIA, transporte: 30 * DIA, admin: 7 * DIA, bodega: 400 * DIA };

function sinTildes(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
function recorta(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n); }

/* ---- número de guía: AA + 7 dígitos + verificador. El código de barras agrega 2 dígitos del bulto. ---- */
function digitoLuhn(s) {
  var t = 0;
  for (var i = 0; i < s.length; i++) { var d = +s[s.length - 1 - i]; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } t += d; }
  return String((10 - t % 10) % 10);
}
function numeroGuia(anio, sec) { var b = String(anio).slice(-2) + ('0000000' + sec).slice(-7); return b + digitoLuhn(b); }
function numeroValido(n) { return /^\d{10}$/.test(n) && digitoLuhn(n.slice(0, 9)) === n[9]; }
function mostrarNumero(n) { return String(n).replace(/^(\d{2})(\d{3})(\d{4})(\d)$/, '$1-$2-$3-$4'); }
/* Entiende el código de barras, el QR (link) o el número escrito a mano */
function leerCodigo(txt) {
  var s = String(txt || '').trim(), m = s.match(/#?g-(\d{10})(?:-([a-z0-9]+))?(?:-(\d{1,2}))?/i);
  if (m) return numeroValido(m[1]) ? { n: m[1], b: +(m[3] || 0), t: m[2] || '' } : null;
  s = s.replace(/[\s-]/g, '');
  if (/^\d{10}$/.test(s) && numeroValido(s)) return { n: s, b: 0, t: '' };
  if (/^99\d{10}$/.test(s) && numeroValido(s.slice(2))) return { lote: s.slice(2), n: '', b: 0, t: '' };   // hoja de entrega de un envío masivo
  if (/^\d{12}$/.test(s) && numeroValido(s.slice(0, 10)) && +s.slice(10) > 0) return { n: s.slice(0, 10), b: +s.slice(10), t: '' };
  return null;
}

/* ---- estados: salen de los escaneos, nadie los escribe a mano ----
 * GEN por despachar · E_GYE / E_UIO llegó a ese CEDIS · S_GYE / S_UIO salió de ese CEDIS · FIN recibida · ANU anulada */
function nombrePaso(p) {
  return { GEN: 'Por despachar', E_GYE: 'En CEDIS Guayaquil', S_GYE: 'Salió de CEDIS Guayaquil', E_UIO: 'En CEDIS Quito', S_UIO: 'Salió de CEDIS Quito', FIN: 'Recibida en la agencia', ANU: 'Anulada' }[p] || p;
}
function enCamino(g) { return g.estado === 'S_GYE' || g.estado === 'S_UIO'; }
function textoGuia(g) { return sinTildes([g.ciudad, g.agencia, g.contenido, g.lote, g.cod, g.provincia, g.remitente].join(' ')); }
function rango(n) { var o = []; for (var i = 1; i <= n; i++) o.push(i); return o; }
function ordena(l) { return l.sort(function (a, b) { return a - b; }); }
function recalcula(g) {
  if (g.estado === 'ANU') return;
  g.mov.sort(function (a, b) { return a.f < b.f ? -1 : a.f > b.f ? 1 : 0; });
  var u = g.mov[g.mov.length - 1]; g.estado = g.fin ? 'FIN' : u ? u.p : 'GEN';
}
/* Escaneo de bodega: siempre es el mismo gesto. El sistema decide:
 *   primera vez en este CEDIS -> llegó;  otra vez, pasados ESPERA_SALIDA minutos -> salió en el camión;  antes de eso -> ya estaba.
 * ev = {sede, bulto, fecha, quien, id, hoja}. Si ok es falso no cambia nada. */
var ESPERA_SALIDA = 10;
function aplicarBodega(g, ev) {
  if (g.estado === 'ANU') return { ok: false, codigo: 'anulada', mensaje: 'Guía anulada. No la muevas.' };
  if (g.fin && g.fin.b.length >= g.bultos) return { ok: false, codigo: 'entregada', mensaje: 'Ya fue recibida en la agencia.' };
  if (ev.bulto > g.bultos) return { ok: false, codigo: 'bulto', mensaje: 'Ese bulto no existe.' };
  var E = 'E_' + ev.sede, S = 'S_' + ev.sede, lote = ev.bulto ? [ev.bulto] : rango(g.bultos);
  var cuando = function (b, p) { var f = ''; g.mov.forEach(function (m) { if (m.p === p && m.b.indexOf(b) >= 0) f = m.f; }); return f; };
  var llegan = lote.filter(function (b) { return !cuando(b, E) && !cuando(b, S); }), p = E, nuevos = llegan;
  if (!llegan.length) {
    var faltan = lote.filter(function (b) { return !cuando(b, S); });
    if (!faltan.length) return { ok: false, codigo: 'repetida', mensaje: 'Ya salió de aquí.' };
    if (ev.hoja) return { ok: false, codigo: 'repetida', mensaje: 'Ya había llegado.' };
    nuevos = faltan.filter(function (b) { return Date.parse(ev.fecha) - Date.parse(cuando(b, E)) >= ESPERA_SALIDA * 6e4; }); p = S;
    if (!nuevos.length) return { ok: false, codigo: 'repetida', mensaje: 'Ya estaba escaneado.' };
  }
  var m = g.mov[g.mov.length - 1];
  if (!m || m.p !== p) { m = { p: p, f: ev.fecha, q: ev.quien, b: [] }; g.mov.push(m); }
  m.b = ordena(m.b.concat(nuevos)); g.ult = { id: ev.id, p: p, f: m.f, b: nuevos }; g.mod = ev.fecha; recalcula(g);
  return { ok: true, codigo: 'ok', paso: p, bultos: nuevos, mensaje: p === E ? 'Llegó' : 'Sale' };
}
function deshacerBodega(g, id) {
  var u = g.ult; if (!u || u.id !== id || g.fin || g.estado === 'ANU') return false;
  g.mov.forEach(function (m) { if (m.p === u.p && m.f === u.f) m.b = m.b.filter(function (b) { return u.b.indexOf(b) < 0; }); });
  g.mov = g.mov.filter(function (m) { return m.b.length; }); g.ult = null; recalcula(g); return true;
}

/* ---- cómo llega el envío al CEDIS: lo recoge transporte en JTM, o lo lleva el proveedor ---- */
function limpiaOrigen(o) {
  if (!o || (o.t !== 'JTM' && o.t !== 'PROV')) return { mal: 'Elige si se recoge en JTM o lo lleva el proveedor.' };
  var x = { t: o.t, ced: o.t === 'PROV' && SEDES[o.ced] ? o.ced : 'GYE', dia: /^\d{4}-\d\d-\d\d$/.test(o.dia || '') ? o.dia : '', hora: /^\d\d:\d\d$/.test(o.hora || '') ? o.hora : '' };
  if (!x.dia) return { mal: 'Falta el día.' };
  if (o.t === 'JTM') { x.quien = recorta(o.quien, 80); return { org: x }; }
  x.prov = recorta(o.prov, 80); x.placa = recorta(o.placa, 12).toUpperCase(); x.gente = (Array.isArray(o.gente) ? o.gente : []).slice(0, 12).map(function (p) { return { n: recorta(p && p.n, 80), c: recorta(p && p.c, 20) }; }).filter(function (p) { return p.n || p.c; });
  if (!x.prov) return { mal: 'Falta el nombre del proveedor.' };
  if (!x.gente.length || x.gente.some(function (p) { return !p.n || p.c.length < 6; })) return { mal: 'Cada persona que entra necesita nombre y cédula.' };
  return { org: x };
}
/* Las cédulas solo sirven para el permiso: al llegar a bodega se borran, y otros usuarios nunca las ven */
function sinCedulas(g) { if (!g.org || !g.org.gente) return g; var k = JSON.parse(JSON.stringify(g)); k.org.gente = k.org.gente.map(function (p) { return { n: p.n }; }); return k; }
/* Lo que transporte tiene pendiente, agrupado por envío */
var PEND = { recoger: 'Por recoger en JTM', proveedor: 'Los trae el proveedor', bodega: 'En bodega, por enviar', camino: 'En camino' };
function pendientes(gs) {
  var o = { recoger: [], proveedor: [], bodega: [], camino: [] }, ix = {};
  gs.forEach(function (g) {
    if (g.estado === 'ANU' || g.fin) return; var k = g.estado === 'GEN' ? (g.org && g.org.t === 'PROV' ? 'proveedor' : 'recoger') : g.estado[0] === 'E' ? 'bodega' : 'camino', c = k + (g.li || g.n) + (k === 'bodega' || k === 'camino' ? g.estado : '');
    if (!ix[c]) { ix[c] = { id: g.li || g.n, org: g.org || null, estado: g.estado, fecha: g.fecha, mod: g.mod, contenido: g.contenido, remitente: g.remitente, area: g.area, correo: g.creoCorreo, bultos: 0, guias: [] }; o[k].push(ix[c]); }
    var e = ix[c]; e.guias.push(g); e.bultos += g.bultos; if (e.contenido !== g.contenido) e.contenido = 'Contenidos distintos'; if (g.mod < e.mod) e.mod = g.mod;
  });
  Object.keys(o).forEach(function (k) { o[k].sort(function (a, b) { var x = (a.org && a.org.dia) || a.fecha, y = (b.org && b.org.dia) || b.fecha; if (k === 'bodega' || k === 'camino') { x = a.mod; y = b.mod; } return x < y ? -1 : x > y ? 1 : 0; }); });
  return o;
}
var DIAS_S = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function diaLargo(d) { var p = String(d).split('-'), f = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); return DIAS_S[f.getUTCDay()] + ' ' + (+p[2]) + ' de ' + MESES_L[+p[1] - 1]; }
function cuantos(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function destinos(gs) { if (gs.length <= 6) return gs.map(function (g) { return g.agencia + ' (' + g.ciudad + ')'; }).join(', '); var c = {}; gs.forEach(function (g) { var k = g.cadena || 'Otras'; c[k] = (c[k] || 0) + 1; }); return Object.keys(c).sort().map(function (k) { return k + ' ' + c[k]; }).join(', '); }
function textoEnvio(e, k) {
  var o = e.org, l = ['• ' + e.contenido + ': ' + cuantos(e.guias.length, 'guía', 'guías') + ', ' + cuantos(e.bultos, 'bulto', 'bultos')];
  if (o && e.estado === 'GEN') l.push('  ' + (o.t === 'JTM' ? 'Recoger en JTM' : o.prov + ' lo lleva al CEDIS ' + SEDES[o.ced]) + ' el ' + diaLargo(o.dia) + (o.hora ? ', desde las ' + o.hora : ''));
  if (o && o.t === 'PROV' && e.estado === 'GEN') l.push('  Entran: ' + o.gente.map(function (p) { return p.n + (p.c ? ' (C.I. ' + p.c + ')' : ''); }).join(', ') + '. Placa: ' + (o.placa || 'por confirmar'));
  if (k === 'bodega' || k === 'camino') l.push('  ' + nombrePaso(e.estado));
  l.push('  Destino: ' + destinos(e.guias)); l.push('  Pide: ' + e.remitente + (e.area ? ' (' + e.area + ')' : '') + (e.correo ? ', ' + e.correo : '')); return l.join('\n');
}
function textoPendientes(P) { return Object.keys(PEND).filter(function (k) { return P[k].length; }).map(function (k) { return PEND[k].toUpperCase() + ' (' + P[k].length + ')\n' + P[k].slice(0, 30).map(function (e) { return textoEnvio(e, k); }).join('\n\n') + (P[k].length > 30 ? '\n\nY ' + (P[k].length - 30) + ' más en RUTA.' : ''); }).join('\n\n\n'); }
function equipoDe(bd) { return bd.ajustes().equipo || []; }

/* ---- sesiones firmadas: nadie puede cambiarse el rol desde el navegador ---- */
function hacerSesion(ctx, tipo, id, extra) { var c = tipo + '~' + id + '~' + (Date.parse(ctx.ahora()) + DURA[tipo]); return c + '~' + ctx.firma(c + '~' + (extra || '')); }
function quienEs(bd, ctx) {
  if (ctx.yo) return ctx.yo;
  var p = String(ctx.sesion || '').split('~'); if (p.length !== 4 || !(+p[2] > Date.parse(ctx.ahora()))) return null;
  var c = p.slice(0, 3).join('~');
  if (p[0] === 'bodega') { var k = bd.claves()[p[1]]; return k && SEDES[p[1]] && ctx.firma(c + '~' + k) === p[3] ? { rol: 'bodega', sede: p[1], nombre: 'CEDIS ' + SEDES[p[1]] } : null; }
  if (ctx.firma(c + '~') !== p[3]) return null;
  return persona(bd, p[0], p[1]);   // si le quitan el correo de la lista, deja de entrar al instante
}
function portalDe(p) { return p === 'agencia' || p === 'admin' || p === 'transporte' ? p : 'guias'; }
function persona(bd, portal, correo) {
  if (portal === 'agencia') { var a = bd.agencias().filter(function (x) { return x.correo && x.correo.toLowerCase() === correo; })[0]; return a ? { rol: 'agencia', cod: a.codigo, agencia: a.nombre, ciudad: a.ciudad, nombre: a.jefe || 'Jefe de agencia', correo: correo } : null; }
  if (portal === 'guias') { var u = bd.usuarios().filter(function (x) { return x.correo.toLowerCase() === correo; })[0]; return u ? { rol: u.rol === 'admin' ? 'admin' : 'guias', nombre: u.nombre, correo: correo } : null; }
  if (portal === 'transporte') { var tr = equipoDe(bd).filter(function (y) { return y.sup && y.correo === correo; })[0]; return tr ? { rol: 'transporte', nombre: tr.nombre, correo: correo } : null; }
  if (portal === 'admin') { var x = bd.usuarios().filter(function (y) { return y.rol === 'admin' && y.correo.toLowerCase() === correo; })[0]; return x ? { rol: 'admin', nombre: x.nombre, correo: correo } : null; }
  return null;
}

/* ---- punto único de entrada. bd = almacenamiento; ctx = {sesion | yo, ahora, azar, firma, temporal, correo} ---- */
function procesar(bd, accion, d, ctx) {
  d = d || {};
  function no(e, m) { return { ok: false, error: e, mensaje: m }; }
  var ahora = ctx.ahora();

  if (accion === 'pedirCodigo') {
    var co = recorta(d.correo, 120).toLowerCase(), portal = portalDe(d.portal), px = persona(bd, portal, co);
    if (!px) return no('correo', portal === 'agencia' ? 'Ese correo no es de ninguna agencia. Usa el correo de tu agencia (empieza con jefe.).' : 'Ese correo no tiene acceso. Pídelo al administrador.');
    var kv = 'env_' + portal + co, env = +ctx.temporal.lee(kv) || 0; if (env >= 5) return no('muchos', 'Ya pediste varios códigos. Espera una hora.');
    var cod = ctx.codigo(), r = ctx.correo(co, cod, px); if (!r) return no('envio', 'No se pudo enviar el correo ahora. Avisa a Mercadeo.');
    ctx.temporal.pon(kv, String(env + 1), 3600); ctx.temporal.pon('cod_' + portal + co, cod + '~0', 600);
    return { ok: true };
  }
  if (accion === 'entrar') {
    var ce = recorta(d.correo, 120).toLowerCase(), po = portalDe(d.portal), kc = 'cod_' + po + ce, g0 = String(ctx.temporal.lee(kc) || '').split('~');
    if (!g0[0]) return no('vencido', 'El código venció. Pide otro.');
    if (g0[0] !== recorta(d.codigo, 12).replace(/\D/g, '')) { var it = +g0[1] + 1; if (it >= 5) ctx.temporal.quita(kc); else ctx.temporal.pon(kc, g0[0] + '~' + it, 600); return no('codigo', it >= 5 ? 'Demasiados intentos. Pide otro código.' : 'El código no coincide.'); }
    ctx.temporal.quita(kc); var pe = persona(bd, po, ce); if (!pe) return no('correo', 'Ese correo ya no tiene acceso.');
    return { ok: true, sesion: hacerSesion(ctx, po, ce), yo: pe };
  }
  if (accion === 'entrarBodega') {
    var ks = bd.claves(), cl = recorta(d.clave, 40).toLowerCase(), se = Object.keys(SEDES).filter(function (s) { return ks[s] && ks[s] === cl; })[0];
    if (!se) return no('clave', 'Esa clave no funciona. Pide el QR de acceso a Mercadeo.');
    return { ok: true, sesion: hacerSesion(ctx, 'bodega', se, ks[se]), yo: { rol: 'bodega', sede: se, nombre: 'CEDIS ' + SEDES[se] } };
  }

  var yo = quienEs(bd, ctx); if (!yo) return no('sesion', 'Vuelve a entrar.');
  function anota(g, que, bultos, quien, nota) { bd.bitacora([[ahora, g.n, que, bultos || '', quien || yo.nombre, yo.correo || (yo.sede ? 'bodega ' + yo.sede : ''), g.ciudad, g.agencia, nota || '']]); }

  /* ========== BODEGA ========== */
  if (yo.rol === 'bodega') {
    // Lo mínimo para que el equipo muestre la ciudad al instante, aun sin internet
    if (accion === 'datos') return { ok: true, yo: yo, guias: bd.guias().filter(function (g) { return !g.fin && g.estado !== 'ANU'; }).map(function (g) { return { n: g.n, ciudad: g.ciudad, agencia: g.agencia, bultos: g.bultos, fragil: g.fragil, li: g.li, estado: g.estado, mov: g.mov.filter(function (m) { return m.p.slice(2) === yo.sede; }).map(function (m) { return { p: m.p, f: m.f, b: m.b }; }) }; }) };
    if (accion === 'escanear') {
      var res = [], cam = {}, bit = [];
      (d.eventos || []).slice(0, 100).forEach(function (e) {
        var c = leerCodigo(e.codigo); if (!c) { res.push({ id: e.id, ok: false, codigo: 'codigo', mensaje: 'Ese código no es de RUTA.' }); return; }
        var t = Date.parse(e.fecha), ya = Date.parse(ahora), f = t && t <= ya && ya - t < 7 * DIA ? new Date(t).toISOString() : ahora;   // sin internet: conserva su hora
        var ev = { sede: yo.sede, bulto: c.b, fecha: f, quien: yo.nombre, id: recorta(e.id, 40), hoja: !!c.lote }, lista;
        if (c.lote) lista = bd.guias().filter(function (g) { return g.li === c.lote && g.estado !== 'ANU'; }).map(function (g) { return cam[g.n] || g; });
        else { var g1 = cam[c.n] || bd.guia(c.n); lista = g1 ? [g1] : []; }
        if (!lista.length) { res.push({ id: e.id, ok: false, codigo: 'no_existe', mensaje: 'No existe ese envío.' }); return; }
        var hechas = 0, r, ult;
        lista.forEach(function (g) {
          if (!c.lote && ev.id && g.ult && g.ult.id === ev.id) { r = { ok: true, codigo: 'ok', paso: g.ult.p }; ult = g; return; }   // reenvío del mismo escaneo
          var k = JSON.parse(JSON.stringify(g)); r = aplicarBodega(k, ev); ult = r.ok ? k : g;
          if (r.ok) { if (k.org && k.org.gente) k = sinCedulas(k); ult = k; hechas++; cam[k.n] = k; bit.push([f, k.n, nombrePaso(r.paso), r.bultos.join(', '), yo.nombre, 'bodega ' + yo.sede, k.ciudad, k.agencia, c.lote ? 'Con hoja de entrega' : '']); }
        });
        if (c.lote) res.push(hechas ? { id: e.id, ok: true, codigo: 'lote', paso: 'E_' + yo.sede, guias: hechas } : { id: e.id, ok: false, codigo: 'repetida', mensaje: 'Ya había llegado. Al cargar el camión, escanea cada bulto.' });
        else res.push({ id: e.id, ok: r.ok, codigo: r.codigo, paso: r.paso, mensaje: r.mensaje, guia: { n: ult.n, ciudad: ult.ciudad, agencia: ult.agencia, bultos: ult.bultos, bulto: c.b, fragil: ult.fragil } });
      });
      var ls = Object.keys(cam).map(function (k) { return cam[k]; }); if (ls.length) { bd.guardar(ls); bd.bitacora(bit); }
      return { ok: true, resultados: res };
    }
    if (accion === 'deshacer') {
      var cd = leerCodigo(d.codigo), gd = cd && cd.n && bd.guia(cd.n); if (!gd || !gd.ult || gd.ult.p.slice(2) !== yo.sede || !deshacerBodega(gd, d.id)) return no('tarde', 'Ya no se puede deshacer.');
      gd.mod = ahora; bd.guardar([gd]); anota(gd, 'Escaneo deshecho', '', recorta(d.quien, 60)); return { ok: true };
    }
    return no('permiso', 'La bodega solo escanea.');
  }

  /* ========== AGENCIA ========== */
  if (yo.rol === 'agencia') {
    if (accion === 'datos') {
return { ok: true, yo: yo, vienen: bd.guias().filter(function (g) { return g.cod === yo.cod && g.estado !== 'ANU' && g.mov.length && (!g.fin || g.fin.b.length < g.bultos); }).length };
    }
    var ca = leerCodigo(d.codigo); if (!ca || !ca.n) return no('codigo', 'Ese código no es de una guía de RUTA.');
    var ga = bd.guia(ca.n); if (!ga || (ca.t && ca.t !== ga.t)) return no('no_existe', 'No existe esa guía.');
    if (accion === 'desvio') {
      if (ga.cod === yo.cod) return no('propia', 'Esta guía sí es tuya.');
      ga.nov = { t: 'Llegó a otra agencia', n: 'Está en ' + yo.agencia + ' (' + yo.ciudad + ').', f: ahora, q: yo.nombre }; ga.mod = ahora; bd.guardar([ga]); anota(ga, 'Novedad: llegó a otra agencia', '', '', yo.agencia); return { ok: true };
    }
    if (ga.estado === 'ANU') return no('anulada', 'Esta guía está anulada. Avisa a Mercadeo.');
    if (ga.cod !== yo.cod) return { ok: false, error: 'otra_agencia', mensaje: 'Esta guía es para ' + ga.agencia + ', en ' + ga.ciudad + '.' };
    if (accion === 'ver') return { ok: true, guia: { contenido: ga.contenido, bultos: ga.bultos, recibidos: ga.fin ? ga.fin.b.length : 0, fragil: ga.fragil, obs: ga.obs, remitente: ga.remitente, fecha: ga.fecha } };
    if (accion === 'recibir') {
      var tot = Math.floor(+d.llegaron || 0), antes = ga.fin ? ga.fin.b.length : 0;
      if (antes >= ga.bultos) return no('repetida', 'Esta guía ya estaba recibida.');
      if (!(tot > antes && tot <= ga.bultos)) return no('bultos', 'Revisa cuántos bultos llegaron.');
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]{4,}$/.test(d.foto || '')) return no('foto', 'La foto es obligatoria.');
      var id = bd.guardarFoto(ga.n, d.foto), nota = recorta(d.nota, 300);
      ga.fin = { f: ahora, q: yo.nombre, c: yo.correo, b: rango(tot) }; ga.fotos = (ga.fotos || []).concat(id); if (nota) ga.notaFinal = nota;
      if (d.danado) ga.nov = { t: 'Llegó dañado', n: nota, f: ahora, q: yo.nombre };
      else if (tot < ga.bultos) ga.nov = { t: 'Falta un bulto', n: 'Llegaron ' + tot + ' de ' + ga.bultos + '. ' + nota, f: ahora, q: yo.nombre };
      else if (ga.nov && (ga.nov.t === 'Falta un bulto' || ga.nov.t === 'Llegó a otra agencia')) ga.nov = null;
      ga.mod = ahora; recalcula(ga); bd.guardar([ga]); anota(ga, 'Recibida en la agencia', tot + ' de ' + ga.bultos, '', (d.danado ? 'Llegó dañado. ' : '') + nota); return { ok: true };
    }
    return no('permiso', 'La agencia solo confirma lo que recibe.');
  }

  /* ========== TRANSPORTE (supervisor): solo mira ========== */
  if (yo.rol === 'transporte') {
    if (accion === 'datos') return { ok: true, ver: VER, yo: yo, dias: Object.assign({}, AJUSTES_BASE, bd.ajustes()).diasAlerta, guias: bd.guias().filter(function (g) { return g.estado !== 'ANU' && !g.fin; }).map(function (g) { var o = {}; ['n', 'li', 'lote', 'fecha', 'mod', 'agencia', 'cadena', 'ciudad', 'provincia', 'contenido', 'bultos', 'fragil', 'obs', 'remitente', 'area', 'creoCorreo', 'estado', 'org', 'nov'].forEach(function (c) { o[c] = g[c]; }); return o; }) };
    return no('permiso', 'El supervisor solo consulta lo pendiente.');
  }

  /* ========== GUÍAS ========== */
  function visible(g) { return g.creoCorreo === (yo.correo || '') ? g : sinCedulas(g); }
  var admin = yo.rol === 'admin';
  if (accion === 'datos') { return { ok: true, ver: VER, yo: yo, guias: bd.guias().map(visible), agencias: bd.agencias(), ajustes: Object.assign({}, AJUSTES_BASE, bd.ajustes()), pref: bd.pref(yo.correo || '') }; }
  if (accion === 'historial') {   // todo lo que se ha enviado, sin límite de antigüedad
    var de = Date.parse(d.desde) || 0, ha = Date.parse(d.hasta) || Infinity, T = sinTildes(d.q).split(' ').filter(Boolean), nu = String(d.q || '').replace(/\D/g, ''), tot = 0, sal = [];
    bd.todas().forEach(function (g) {
      var t = Date.parse(g.fecha); if (t < de || t >= ha) return;
      if (T.length && !(nu.length >= 4 && g.n.indexOf(nu.slice(0, 10)) >= 0)) { var x = textoGuia(g); if (!T.every(function (p) { return x.indexOf(p) >= 0; })) return; }
      tot++; sal.push(g);
    });
    sal.sort(function (a, b) { return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0; });
    return { ok: true, total: tot, guias: sal.slice(0, 5000).map(visible) };
  }
  if (accion === 'preferencias') {
    var pf = d.pref || {}, op = { nombre: recorta(pf.nombre, 60), area: recorta(pf.area, 80), cadena: recorta(pf.cadena, 40), contenido: recorta(pf.contenido, 300), formato: pf.formato === '10x15' ? '10x15' : 'a4' };
    bd.guardarPref(yo.correo || '', op); return { ok: true, pref: op };
  }
  if (accion === 'foto') { var gf = bd.guia(d.n), idf = gf && (gf.fotos || [])[+d.i || 0]; return idf ? { ok: true, foto: bd.leerFoto(idf) } : no('no_existe', 'Esta guía no tiene foto.'); }
  if (accion === 'crear') {
    var items = d.items || [], malos = [], ag = {}; bd.agencias().forEach(function (a) { ag[a.codigo] = a; });
    if (!items.length) return no('vacio', 'No hay guías para generar.');
    if (items.length > 500) return no('muchas', 'Máximo 500 guías por envío.');
    items.forEach(function (x, i) { if (!ag[x.cod] || !recorta(x.contenido, 300) || !(+x.bultos >= 1 && +x.bultos <= 99 && +x.bultos % 1 === 0)) malos.push(i + 1); });
    if (malos.length) return no('datos', 'Faltan datos en la(s) fila(s) ' + malos.slice(0, 10).join(', ') + '.');
    var lo = d.origen ? limpiaOrigen(d.origen) : { org: null }; if (lo.mal) return no('origen', lo.mal);
    var anio = ahora.slice(0, 4), sec = bd.reservar(anio, items.length), aj = Object.assign({}, AJUSTES_BASE, bd.ajustes()), li = items.length > 1 ? numeroGuia(anio, sec) : '';
    var gs = items.map(function (x, i) {
      var a = ag[x.cod];   // la dirección sale del directorio, no de lo que mande el navegador
      return { n: numeroGuia(anio, sec + i), t: ctx.azar(8), li: li, lote: recorta(d.lote, 60), fecha: ahora, mod: ahora, cod: a.codigo, agencia: a.nombre, cadena: a.cadena || '', ciudad: a.ciudad, provincia: a.provincia, sector: a.sector || '',
        direccion: a.direccion || '', referencia: a.referencia || '', jefe: a.jefe || '', telefono: a.telefono || '', contenido: recorta(x.contenido, 300), bultos: +x.bultos, fragil: !!x.fragil, obs: recorta(x.obs, 300),
        remitente: recorta(x.remitente, 60) || yo.nombre, creo: yo.nombre, creoCorreo: yo.correo || '', area: recorta(x.area, 80) || aj.area, org: lo.org, estado: 'GEN', mov: [], fin: null, fotos: [], nov: null };
    });
    bd.guardar(gs); bd.bitacora(gs.map(function (g) { return [ahora, g.n, 'Guía creada', g.bultos, yo.nombre, yo.correo || '', g.ciudad, g.agencia, g.contenido]; }));
    if (lo.org && bd.pideAviso && equipoDe(bd).some(function (p) { return p.sup; })) bd.pideAviso(li || gs[0].n);
    return { ok: true, guias: gs };
  }
  if (accion === 'anular') {
    var gx = bd.guia(d.n); if (!gx) return no('no_existe', 'No existe esa guía.');
    if (gx.estado !== 'GEN') return no('movida', 'Esa guía ya se movió o ya está cerrada. No se puede anular.');
    gx.estado = 'ANU'; gx.mod = ahora; gx.anulo = yo.nombre; bd.guardar([gx]); anota(gx, 'Anulada'); return { ok: true, guia: visible(gx) };
  }
  if (accion === 'resolver') {
    var gr = bd.guia(d.n); if (!gr || !gr.nov) return no('no_existe', 'Esa guía no tiene novedad.');
    var tx = gr.nov.t; gr.nov = null; gr.mod = ahora; bd.guardar([gr]); anota(gr, 'Novedad resuelta', '', '', tx + '. ' + recorta(d.nota, 200)); return { ok: true, guia: visible(gr) };
  }

  if (!admin) return no('permiso', 'Esto solo lo puede hacer el administrador.');
  if (accion === 'config') return { ok: true, ver: VER, yo: yo, agencias: bd.agencias(), usuarios: bd.usuarios(), claves: bd.claves(), ajustes: Object.assign({}, AJUSTES_BASE, bd.ajustes()) };
  if (accion === 'agencias') {
    var vis = {}, dup = '', ags = (d.agencias || []).slice(0, 2000).map(function (a) { var o = {}; CAMPOS_AGENCIA.forEach(function (c) { o[c] = recorta(a[c], 220); }); o.correo = o.correo.toLowerCase(); o.ciudad = o.ciudad.toUpperCase(); return o; }).filter(function (a) { return a.codigo && a.nombre && a.ciudad && a.provincia; });
    if (!ags.length) return no('vacio', 'La lista llegó vacía. Cada agencia necesita código, nombre, ciudad y provincia.');
    ags.forEach(function (a) { ['c' + a.codigo, a.correo && 'm' + a.correo].forEach(function (k) { if (k) { if (vis[k]) dup = dup || a.nombre; vis[k] = 1; } }); });
    if (dup) return no('repetida', 'El código o el correo de ' + dup + ' está repetido.');
    bd.guardarAgencias(ags); return { ok: true };
  }
  if (accion === 'usuarios') {
    var us = (d.usuarios || []).slice(0, 100).map(function (u) { return { correo: recorta(u.correo, 120).toLowerCase(), nombre: recorta(u.nombre, 80), rol: 'guias' }; });
    if (us.some(function (u) { return !/^\S+@\S+\.\S+$/.test(u.correo) || !u.nombre; })) return no('datos', 'Cada persona necesita nombre y correo.');
    if (us.some(function (u) { return bd.agencias().some(function (a) { return a.correo && a.correo === u.correo; }); })) return no('doble', 'Ese correo es de una agencia. Quien recibe no puede crear guías.');
    var dueno = bd.usuarios().filter(function (u) { return u.rol === 'admin'; });   // el administrador no se crea ni se cambia desde la pantalla
    if (recorta(d.miNombre, 80) && dueno[0]) dueno[0].nombre = recorta(d.miNombre, 80);
    us = dueno.concat(us.filter(function (u) { return !dueno.some(function (y) { return y.correo.toLowerCase() === u.correo; }); }));
    bd.guardarUsuarios(us); return { ok: true, usuarios: us };
  }
  if (accion === 'equipo') {   // a quién se le escribe y quién puede ver la pantalla de transporte
    var eq = (d.equipo || []).slice(0, 40).map(function (p) { return { correo: recorta(p.correo, 120).toLowerCase(), nombre: recorta(p.nombre, 60), jtm: !!p.jtm, prov: !!p.prov, sup: !!p.sup }; }), vi = {};
    if (eq.some(function (p) { return !/^\S+@\S+\.\S+$/.test(p.correo) || !p.nombre; })) return no('datos', 'Cada persona necesita nombre y correo.');
    eq = eq.filter(function (p) { if (vi[p.correo]) return false; vi[p.correo] = 1; return true; });
    bd.guardarAjustes(Object.assign({}, bd.ajustes(), { equipo: eq })); return { ok: true, equipo: eq };
  }
  if (accion === 'claveBodega') { if (!SEDES[d.sede]) return no('sede', 'Elige el CEDIS.'); bd.guardarClave(d.sede, ctx.azar(16)); bd.bitacora([[ahora, '', 'Clave nueva para CEDIS ' + SEDES[d.sede], '', yo.nombre, yo.correo || '', '', '', '']]); return { ok: true, claves: bd.claves() }; }
  if (accion === 'ajustes') { var aa = d.ajustes || {}, oo = { diasAlerta: Math.min(30, Math.max(1, Math.floor(+aa.diasAlerta) || 3)), area: recorta(aa.area, 80) }; oo = Object.assign({}, bd.ajustes(), oo); bd.guardarAjustes(oo); return { ok: true, ajustes: oo }; }
  return no('accion', 'Acción desconocida.');
}
