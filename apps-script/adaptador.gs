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
