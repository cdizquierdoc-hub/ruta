/* Diseño de la guía. Un solo dibujo para la vista previa (SVG) y para el PDF (jsPDF). Medidas en mm. */
var C128 = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
function barras128(num) { // Code 128-C, solo números en pares
  var v = [105], s = 105; for (var i = 0; i < num.length; i += 2) { var d = +num.substr(i, 2); v.push(d); s += d * (i / 2 + 1); }
  v.push(s % 103, 106); return v.map(function (x) { return C128[x]; }).join('');
}
function linkGuia(g, b) { return CONFIG.URL_PUBLICA + 'agencia.html#g-' + g.n + '-' + g.t + (b ? '-' + b : ''); }
function qrDe(txt) { var q = qrcode(0, 'M'); q.addData(txt); q.make(); return q; }

/* ---- dos lápices con las mismas funciones ---- */
var medidor = document.createElement('canvas').getContext('2d');
function LapizSVG(w, h) {
  var o = [], self = {
    ancho: function (t, mm, peso) { medidor.font = peso + ' 100px REM, Arial'; return medidor.measureText(t).width / 100 * mm; },
    caja: function (x, y, w, h, f, r, borde) { o.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 0) + '" fill="' + (f || 'none') + '"' + (borde ? ' stroke="' + borde + '" stroke-width=".5"' : '') + '/>'); },
    linea: function (x1, y1, x2, y2, c, g, punt) { o.push('<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="' + c + '" stroke-width="' + g + '" stroke-linecap="round"' + (punt ? ' stroke-dasharray="2 2"' : '') + '/>'); },
    punto: function (x, y, r, c) { o.push('<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'); },
    txt: function (t, x, y, mm, peso, c, al) { o.push('<text x="' + x + '" y="' + y + '" font-size="' + mm + '" font-weight="' + peso + '" fill="' + c + '" text-anchor="' + (al === 'c' ? 'middle' : al === 'd' ? 'end' : 'start') + '">' + esc(t) + '</text>'); },
    logo: function (x, y, w) { o.push('<image href="' + LOGO_CRESA + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + w * 110 / 327 + '"/>'); },
    fin: function () { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" font-family="REM,Arial,sans-serif" role="img" aria-label="Vista previa de la guía"><rect width="' + w + '" height="' + h + '" fill="#fff"/>' + o.join('') + '</svg>'; }
  }; return self;
}
function LapizPDF(doc, dx, dy) {
  var PT = 72 / 25.4;
  function f(peso) { doc.setFont('REM' + peso, 'normal'); }
  return {
    ancho: function (t, mm, peso) { f(peso); doc.setFontSize(mm * PT); return doc.getTextWidth(t); },
    caja: function (x, y, w, h, c, r, borde) { if (c) doc.setFillColor(c); if (borde) { doc.setDrawColor(borde); doc.setLineWidth(.5); } var m = c && borde ? 'FD' : c ? 'F' : 'S'; if (r) doc.roundedRect(x + dx, y + dy, w, h, r, r, m); else doc.rect(x + dx, y + dy, w, h, m); },
    linea: function (x1, y1, x2, y2, c, g, punt) { doc.setDrawColor(c); doc.setLineWidth(g); doc.setLineCap('round'); doc.setLineDashPattern(punt ? [2, 2] : [], 0); doc.line(x1 + dx, y1 + dy, x2 + dx, y2 + dy); doc.setLineDashPattern([], 0); },
    punto: function (x, y, r, c) { doc.setFillColor(c); doc.circle(x + dx, y + dy, r, 'F'); },
    txt: function (t, x, y, mm, peso, c, al) { f(peso); doc.setFontSize(mm * PT); doc.setTextColor(c); doc.text(String(t), x + dx, y + dy, { align: al === 'c' ? 'center' : al === 'd' ? 'right' : 'left' }); },
    logo: function (x, y, w) { doc.addImage(LOGO_CRESA, 'PNG', x + dx, y + dy, w, w * 110 / 327, 'logo', 'FAST'); }
  };
}
function lineas(L, t, w, mm, peso, max) {
  var out = [], cur = '';
  String(t || '').split(/\s+/).forEach(function (p) {
    while (L.ancho(p, mm, peso) > w) { var k = p.length - 1; while (k > 1 && L.ancho(p.slice(0, k), mm, peso) > w) k--; if (cur) { out.push(cur); cur = ''; } out.push(p.slice(0, k)); p = p.slice(k); }
    var n = cur ? cur + ' ' + p : p; if (L.ancho(n, mm, peso) > w) { out.push(cur); cur = p; } else cur = n;
  });
  if (cur) out.push(cur);
  if (out.length > max) { out = out.slice(0, max); var u = out[max - 1]; while (u && L.ancho(u + '…', mm, peso) > w) u = u.slice(0, -1); out[max - 1] = u + '…'; }
  return out;
}
function parrafo(L, t, x, y, w, mm, peso, c, max) { lineas(L, t, w, mm, peso, max).forEach(function (l) { L.txt(l, x, y, mm, peso, c); y += mm * 1.25; }); return y; }
function ajusta(L, t, w, mm, peso) { var a = L.ancho(t, mm, peso); return a > w ? mm * w / a : mm; }
function pintaBarras(L, num, x, y, w, h) {
  var p = barras128(num), tot = 0, i; for (i = 0; i < p.length; i++) tot += +p[i];
  var u = w / tot; for (i = 0; i < p.length; i++) { if (i % 2 === 0) L.caja(+x.toFixed(3), y, +(u * p[i]).toFixed(3), h, '#000000'); x += u * p[i]; }
}
function pintaQR(L, txt, x, y, lado) {
  var q = qrDe(txt), n = q.getModuleCount(), u = lado / n;
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) { var k = c; while (k + 1 < n && q.isDark(r, k + 1)) k++; L.caja(+(x + c * u).toFixed(3), +(y + r * u).toFixed(3), +((k - c + 1) * u + .01).toFixed(3), +(u + .01).toFixed(3), '#000000'); c = k; }
}
var TAM = { a4: [210, 148.5], '10x15': [100, 150] };
function dibujaGuia(L, g, b, formato) {
  var N = '#000000', G = '#444444', M = '#64489D', cod = g.n + ('0' + b).slice(-2), fecha = fechaGuia(g.fecha), de = b + ' de ' + g.bultos;
  var para = g.jefe ? 'Entregar a: ' + g.jefe : 'Entregar al jefe de agencia', lugar = g.provincia + (g.sector ? ' · SECTOR ' + g.sector : ''), m, y;
  if (formato === '10x15') {
    L.caja(4, 4, 92, 13, M, 2.5); L.logo(8, 6.2, 25); L.txt(mostrarNumero(g.n), 92, 12.6, 5.4, 800, '#FFFFFF', 'd');
    m = ajusta(L, g.ciudad, 92, 27, 800); L.txt(g.ciudad, 50, 33 + m * .36, m, 800, N, 'c');
    L.txt(lugar, 50, 51.5, ajusta(L, lugar, 92, 3.8, 500), 500, N, 'c'); L.linea(4, 55, 96, 55, N, .4);
    L.txt(g.agencia, 4, 62.5, ajusta(L, g.agencia, 92, 6.6, 800), 800, N);
    y = parrafo(L, g.direccion, 4, 68.3, 92, 3.3, 500, N, 2); if (g.referencia) y = parrafo(L, 'Ref.: ' + g.referencia, 4, y, 92, 3.1, 500, G, 1);
    y = parrafo(L, para, 4, y + .5, 92, 3.3, 800, N, 1); if (g.telefono) L.txt('Cel.: ' + g.telefono, 4, y, 3.3, 500, N);
    L.linea(4, 86, 96, 86, N, .4);
    L.caja(68, 89, 28, 17, null, 2, N); L.txt('BULTO', 82, 94, 3.2, 500, N, 'c'); L.txt(de, 82, 102.6, ajusta(L, de, 25, 7.5, 800), 800, N, 'c');
    L.txt('Contiene', 4, 91, 3, 500, G); y = parrafo(L, g.contenido, 4, 95.5, 61, 4, 800, N, 2); if (g.obs) parrafo(L, g.obs, 4, y, 61, 3.1, 500, N, 1);
    if (g.fragil) { L.caja(4, 108.5, 92, 6.5, N, 1.5); L.txt('FRÁGIL · MANEJAR CON CUIDADO', 50, 113.2, 4, 800, '#FFFFFF', 'c'); }
    pintaBarras(L, cod, 6, 118, 58, 17); L.txt(cod, 35, 139, 3.4, 500, N, 'c'); pintaQR(L, linkGuia(g, b), 70, 117, 25);
    L.txt(fecha + ' · ' + g.remitente, 4, 146, ajusta(L, fecha + ' · ' + g.remitente, 60, 2.9, 500), 500, G); L.txt('Jefe: escanea y foto', 82.5, 146, 2.9, 800, N, 'c');
    return;
  }
  L.caja(7, 6, 196, 16, M, 3); L.logo(12, 8.4, 33); L.txt('Guía de envío interno', 52, 16.2, 5, 500, '#FFFFFF'); L.txt('N.º ' + mostrarNumero(g.n), 198, 16.8, 7.5, 800, '#FFFFFF', 'd');
  m = ajusta(L, g.ciudad, 194, 50, 800); L.txt(g.ciudad, 105, 46 + m * .36, m, 800, N, 'c');
  L.txt(lugar, 105, 75.5, 5.2, 500, N, 'c'); L.linea(7, 80, 203, 80, N, .5);
  var x = 7, w = 114; L.txt(g.agencia, x, 89.5, ajusta(L, g.agencia, w, 8.8, 800), 800, N);
  y = parrafo(L, g.direccion, x, 96.5, w, 4, 500, N, 2); if (g.referencia) y = parrafo(L, 'Ref.: ' + g.referencia, x, y, w, 3.7, 500, G, 1);
  y = parrafo(L, para, x, y + .6, w, 4.1, 800, N, 1); if (g.telefono) L.txt('Cel.: ' + g.telefono, x, y, 4.1, 500, N);
  L.linea(7, 117.5, 121, 117.5, N, .3);
  L.txt('Contiene', x, 122, 3.4, 500, G); y = parrafo(L, g.contenido, x, 127, 80, 4.8, 800, N, 2); if (g.obs) parrafo(L, g.obs, x, y + .2, 80, 3.6, 500, N, y > 135 ? 1 : 2);
  L.caja(91, 120, 30, 18.5, null, 2, N); L.txt('BULTO', 106, 125.3, 3.6, 500, N, 'c'); L.txt(de, 106, 134.8, ajusta(L, de, 27, 8.6, 800), 800, N, 'c');
  if (g.fragil) { L.caja(127, 83, 76, 8, N, 1.5); L.txt('FRÁGIL · MANEJAR CON CUIDADO', 165, 88.7, 4.2, 800, '#FFFFFF', 'c'); }
  pintaBarras(L, cod, 128, g.fragil ? 93.5 : 85, 74, g.fragil ? 12.5 : 21); L.txt(cod, 165, 110.6, 4.2, 500, N, 'c');
  pintaQR(L, linkGuia(g, b), 173, 113.2, 29);
  L.txt('Jefe de agencia:', 128, 119.5, 4.6, 800, N); parrafo(L, 'escanea este QR con tu celular y toma la foto para confirmar.', 128, 125, 42, 3.7, 500, N, 4);
  var pie = fecha + ' · Envía: ' + g.remitente + (g.area ? ' (' + g.area + ')' : '') + (g.lote ? ' · Envío: ' + g.lote : ''); L.txt(pie, 7, 142.6, ajusta(L, pie, 114, 3.3, 500), 500, G);
}
function fechaGuia(f) { return new Date(f).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', day: '2-digit', month: '2-digit', year: 'numeric' }); }
/* Hoja de entrega: va encima de un envío masivo. Bodega la escanea una sola vez al recibir todo. */
function dibujaHoja(L, gs, formato) {
  var N = '#000000', c = formato === '10x15', W = c ? 100 : 210, mg = c ? 4 : 12, an = W - mg * 2, g = gs[0], bu = gs.reduce(function (a, x) { return a + x.bultos; }, 0), cod = '99' + g.li, k = c ? .5 : 1, y;
  L.caja(mg, c ? 4 : 12, an, c ? 13 : 24, '#64489D', c ? 2.5 : 4); L.logo(mg + 5 * k, c ? 6.2 : 16.5, c ? 25 : 45); L.txt('Hoja de entrega', W - mg - 5, c ? 12.4 : 27, c ? 4.6 : 9, 800, '#FFFFFF', 'd');
  var t = plural(gs.length, 'guía', 'guías') + ', ' + plural(bu, 'bulto', 'bultos'); L.txt(t, W / 2, c ? 30 : 58, ajusta(L, t, an, c ? 9 : 17, 800), 800, N, 'c');
  var s = (g.lote || fechaGuia(g.fecha)) + ' · ' + g.remitente; L.txt(s, W / 2, c ? 37 : 69, ajusta(L, s, an, c ? 3.6 : 5.5, 500), 500, N, 'c');
  pintaBarras(L, cod, c ? 12 : 40, c ? 43 : 82, c ? 76 : 130, c ? 24 : 38); L.txt(cod, W / 2, c ? 71.5 : 127, c ? 3.6 : 5.5, 500, N, 'c');
  y = parrafo(L, 'Bodega: cuenta los bultos y escanea este código una sola vez, en LLEGA. Al cargar el camión sí se escanea cada bulto.', mg, c ? 80 : 141, an, c ? 3.9 : 6, 800, N, 4);
  var ci = {}; gs.forEach(function (x) { ci[x.ciudad] = (ci[x.ciudad] || 0) + x.bultos; }); var l = Object.keys(ci).sort(), col = c ? 2 : 3, al = c ? 4 : 6.4, y0 = y + (c ? 2 : 5), alto = c ? 145 : 284, max = Math.floor((alto - y0) / al) * col;
  L.linea(mg, y0 - (c ? 3 : 5), W - mg, y0 - (c ? 3 : 5), N, .3); y0 += c ? 1 : 2;
  if (l.length > max) { var r = l.slice(max - 1), q = r.reduce(function (a, z) { return a + ci[z]; }, 0); l = l.slice(0, max - 1); l.push('OTRAS CIUDADES'); ci['OTRAS CIUDADES'] = q; }
  var f = Math.ceil(l.length / col), wc = an / col; l.forEach(function (z, i) { var cx = mg + Math.floor(i / f) * wc, cy = y0 + i % f * al; L.txt(ci[z], cx + (c ? 6 : 10), cy, c ? 3.2 : 4.8, 800, N, 'd'); var mm = ajusta(L, z, wc - (c ? 10 : 16), c ? 3.2 : 4.8, 500); L.txt(z, cx + (c ? 8 : 13), cy, mm, 500, N); });
}
function vistaGuia(g, formato, b) { var t = TAM[formato] || TAM.a4, L = LapizSVG(t[0], t[1]); dibujaGuia(L, g, b || 1, formato); return L.fin(); }
/* Un PDF con todas las guías: A4 = 2 por hoja; 10x15 = una etiqueta por página */
async function pdfGuias(guias, formato, avance) {
  var chico = formato === '10x15', doc = new jspdf.jsPDF({ unit: 'mm', format: chico ? [100, 150] : 'a4', compress: true });
  [500, 800].forEach(function (p) { doc.addFileToVFS('r' + p + '.ttf', FUENTES_GUIA[p]); doc.addFont('r' + p + '.ttf', 'REM' + p, 'normal'); });
  var hoja = guias.length > 1 && guias[0].li && guias.every(function (g) { return g.li === guias[0].li; });
  if (hoja) { dibujaHoja(LapizPDF(doc, 0, 0), guias, formato); doc.addPage(chico ? [100, 150] : 'a4'); }
  var et = []; guias.forEach(function (g) { for (var b = 1; b <= g.bultos; b++) et.push([g, b]); });
  for (var i = 0; i < et.length; i++) {
    if (i && (chico || i % 2 === 0)) doc.addPage(chico ? [100, 150] : 'a4');
    var L = LapizPDF(doc, 0, chico || i % 2 === 0 ? 0 : 148.5);
    if (!chico && i % 2 === 0) L.linea(0, 148.5, 210, 148.5, '#999999', .2, true);
    dibujaGuia(L, et[i][0], et[i][1], formato);
    if (i % 12 === 11) { if (avance) avance(i + 1, et.length); await new Promise(function (r) { setTimeout(r); }); }
  }
  return doc.output('blob');
}
