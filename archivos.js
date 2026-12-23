/* Archivos CSV y Excel, y reconocimiento de agencias */
/* ---- archivos: CSV (coma, punto y coma o tabulador; con o sin tildes) y Excel ---- */
function filasCSV(t) {
  t = t.replace(/^\ufeff/, ''); var l1 = t.split(/\r?\n/, 1)[0], sep = [';', '\t', ','].sort(function (a, b) { return l1.split(b).length - l1.split(a).length; })[0];
  var F = [], f = [], c = '', q = false;
  for (var i = 0; i < t.length; i++) { var x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c) q = true; else if (x === sep) { f.push(c); c = ''; } else if (x === '\n' || x === '\r') { if (x === '\r' && t[i + 1] === '\n') i++; f.push(c); F.push(f); f = []; c = ''; } else c += x; }
  if (c || f.length) { f.push(c); F.push(f); } return F.filter(function (r) { return r.some(function (v) { return v.trim(); }); });
}
async function leerTabla(archivo) {
  if (/\.xlsx?$/i.test(archivo.name)) { await cargar('vendor/xlsx.mini.min.js'); var w = XLSX.read(await archivo.arrayBuffer()); return XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]], { header: 1, raw: false, defval: '' }).filter(function (r) { return r.some(function (v) { return String(v).trim(); }); }); }
  var b = await archivo.arrayBuffer(), t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1252').decode(b); } return filasCSV(t);
}
var ALIAS = { codigo: ['codigo', 'codigo dynamics', 'cod'], agencia: ['agencia', 'destinatario', 'nombre', 'almacen', 'tienda', 'punto de venta', 'local'], contenido: ['contenido', 'descripcion', 'descripcion real del contenido', 'detalle', 'que se envia', 'material'], bultos: ['bultos', 'cajas', 'cantidad', 'total piezas', 'piezas'], obs: ['observaciones', 'observacion', 'nota', 'notas'], fragil: ['fragil'], cadena: ['cadena'], ciudad: ['ciudad', 'canton'], provincia: ['provincia'], sector: ['sector', 'parroquia'], direccion: ['direccion', 'calle principal'], referencia: ['referencia'], anterior: ['anterior', 'nombre anterior almacen'], jefe: ['jefe', 'jefe de almacen', 'contacto'], correo: ['correo', 'correo agencia'], zona: ['zona', 'jefe zonal'], telefono: ['celular jda', 'telefono', 'telefonos', 'celular'] };
function objetos(F) {
  var cab = (F[0] || []).map(function (x) { return sinTildes(x).toLowerCase().replace(/[^a-z ]/g, '').trim(); }), idx = {};
  Object.keys(ALIAS).forEach(function (k) { for (var i = 0; i < ALIAS[k].length; i++) { var j = cab.indexOf(ALIAS[k][i]); if (j >= 0) { idx[k] = j; break; } } });
  return { campos: idx, filas: F.slice(1).map(function (r) { var o = {}; Object.keys(idx).forEach(function (k) { o[k] = String(r[idx[k]] == null ? '' : r[idx[k]]).trim(); }); return o; }) };
}
/* Reconoce la agencia aunque la escriban distinto: "crecos alborada", "ORVE AMBATO 1", "PAGA MENOS DAULE" */
var ROM = { I: '1', II: '2', III: '3', IV: '4', V: '5' };
function palabras(s) { return sinTildes(s).replace(/PAGA MENOS/g, 'PAGAMENOS').replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(function (p) { return p && !/^(HOGAR|DE|DEL|LA|LAS|EL|LOS|AGENCIA)$/.test(p); }).map(function (p) { return ROM[p] || p; }); }
function buscarAgencia(txt) {
  var T = palabras(txt), ex = [], den = [], fue = [];
  if (!T.length) return { ag: null, op: [] };
  var cod = sinTildes(txt).replace(/ /g, ''), x = S.agencias.find(function (a) { return a.codigo === cod; }); if (x) return { ag: x, op: [] };
  S.agencias.forEach(function (a) { var A = palabras(a.nombre), ta = T.every(function (p) { return A.includes(p); }), at = A.every(function (p) { return T.includes(p); }); if (ta && at) ex.push(a); else if (ta) den.push(a); else if (at && !T.some(function (p) { return /^\d$/.test(p) && !A.includes(p); })) fue.push([a, A.length]); });
  if (!ex.length) ex = S.agencias.filter(function (a) { var B = palabras(a.anterior || ''); return B.length > 1 && B.length === T.length && B.every(function (p) { return T.includes(p); }); });   // nombre anterior
  if (ex.length === 1) return { ag: ex[0], op: [] }; if (ex.length) return { ag: null, op: ex };
  if (fue.length) { var mx = Math.max.apply(0, fue.map(function (x) { return x[1]; })), u = fue.filter(function (x) { return x[1] === mx; }); if (u.length === 1) return { ag: u[0][0], op: [] }; return { ag: null, op: u.map(function (x) { return x[0]; }) }; }
  if (den.length === 1) return { ag: den[0], op: [] }; return { ag: null, op: den.slice(0, 12) };
}

