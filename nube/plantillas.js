/* Documentos para imprimir (traducción de templates/*.html del programa de PC):
   comprobante de venta / cambio / pedido / apartado, orden sin precios, etiqueta de envío, cierre de caja,
   etiquetas con código de barras, catálogo en PDF y términos de uso. render(url) devuelve el HTML (puede tardar: baja fotos). */
(function () {
  'use strict';
  const S = () => window.SERVIDOR;
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const F = n => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const marca = () => `${window.MARCA || 'RoFac'} v${window.VERSION || ''}`;
  const dmy = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '';
  const g = n => String(Math.round(Math.abs(Number(n || 0)) * 1000) / 1000).replace('.', ',');
  const nada = msg => `<!doctype html><meta charset="utf-8"><body style="font-family:Arial;padding:30px"><h3>${e(msg)}</h3></body>`;
  const ACENTO = ((window.CONFIG_NUBE || {}).colores || {}).vivo || '#a35f6b';
  function permiso(...ps) { const s = S(); s.cargarG(); if (!ps.some(p => s.puede(p))) throw new Error('No tenés permiso para ver esto'); }

  /* ---------------- comprobante (venta, cambio, pedido, apartado, orden sin precios) */
  function comprobante({ tipo, d, items, pagos, cfg, ancho, pagado, saldo, regalo }) {
    const MT = S().MEDIOS_TXT;
    const max = ancho === '58' ? 'max-width:200px' : ancho === '80' ? 'max-width:280px' : 'max-width:760px';
    const titulo = tipo === 'venta' ? `Venta ${d.id}` : tipo === 'taller' ? `Orden ${d.id}` : `Pedido ${d.id}`;
    const sinprecio = regalo || tipo === 'taller';
    const nro = regalo ? `TICKET DE CAMBIO · N° ${d.id}` : tipo === 'venta' ? `${d.tipo === 'CAMBIO' ? 'Cambio' : 'Venta'} N° ${d.id}` : d.tipo === 'APARTADO' ? `Apartado N° ${d.id}` : `Pedido N° ${d.id}`;
    const contacto = [cfg.domicilio ? e(cfg.domicilio) + '<br>' : '', (cfg.whatsapp || cfg.telefono) ? 'WhatsApp ' + e(cfg.whatsapp || cfg.telefono) : '',
      cfg.instagram ? ' · IG @' + e(String(cfg.instagram).replace(/@/g, '')) : '', cfg.cuit ? '<br>CUIT ' + e(cfg.cuit) : ''].join('');
    const filas = items.filter(i => !(regalo && i.cantidad < 0)).map(i => `<tr><td>${i.cantidad < 0 ? '<b>DEVUELVE:</b> ' : ''}${e(i.descripcion)}</td><td class="r">${g(i.cantidad)}</td>
      ${sinprecio ? '' : `<td class="r">${F(i.precio)}</td><td class="r">${F(i.total)}</td>`}</tr>`).join('');
    const pie = sinprecio ? '' : `<tfoot>${d.descuento ? `<tr><td colspan="3">Descuento</td><td class="r">-${F(d.descuento)}</td></tr>` : ''}
      ${tipo === 'pedido' && d.envio ? `<tr><td colspan="3">Envío</td><td class="r">${F(d.envio)}</td></tr>` : ''}
      <tr class="tot"><td colspan="3">${d.total < 0 ? 'A FAVOR DEL CLIENTE' : d.tipo === 'CAMBIO' ? 'DIFERENCIA A PAGAR' : 'TOTAL'}</td><td class="r">$ ${F(Math.abs(d.total))}</td></tr></tfoot>`;
    const cli = d.cliente && !regalo ? `<div class="m"><b>Cliente:</b> ${e(d.cliente)}${d.telefono ? ' · ' + e(d.telefono) : ''}${d.instagram ? ' · @' + e(d.instagram) : ''}
      ${tipo !== 'venta' && d.tipo !== 'APARTADO' ? `<br><b>${d.entrega === 'ENVIO' ? 'Envío a' : 'Retira en el local'}</b>${d.entrega === 'ENVIO' ? ': ' + e(d.direccion) + (d.transporte ? ' · ' + e(d.transporte) : '') : ''}` : ''}</div>` : '';
    const lpagos = sinprecio ? '' : pagos.map(x => `<div class="m">${e(x.concepto || 'Pago')} ${(x.fecha || '').slice(8, 10)}/${(x.fecha || '').slice(5, 7)} · ${e(MT[x.medio] || x.medio)}: ${x.monto < 0 ? '-' : ''}$ ${F(Math.abs(x.monto))}${x.monto < 0 ? ` (${x.medio === 'SALDO' ? 'queda a favor' : 'se le devolvió'})` : ''}</div>`).join('') +
      (tipo === 'pedido' ? `<div class="saldo">${saldo > 0.009 ? 'SALDO A PAGAR: $ ' + F(saldo) : 'PAGADO'}</div>` : '');
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title><style>
  body { font-family:Arial, sans-serif; color:#111; margin:0; padding:14px; font-size:13px; } .h { ${max}; margin:auto; }
  h1 { font-size:${ancho === 'a4' ? 22 : 16}px; margin:0; } .m { color:#444; line-height:1.45; font-size:12px; }
  .cab { display:flex; justify-content:space-between; gap:10px; border-bottom:2px solid ${ACENTO}; padding-bottom:8px; margin-bottom:10px; flex-wrap:wrap; }
  table { width:100%; border-collapse:collapse; margin-top:6px; } td, th { padding:5px 4px; border-bottom:1px solid #ddd; text-align:left; vertical-align:top; }
  th { font-size:11px; color:#555; } .r { text-align:right; white-space:nowrap; } .tot td { font-weight:800; font-size:15px; border-top:2px solid #111; border-bottom:0; }
  .saldo { margin-top:10px; padding:8px; border:2px solid #111; text-align:center; font-weight:800; font-size:16px; }
  .np { text-align:center; margin-bottom:10px; } .np button { padding:9px 18px; border:0; background:${ACENTO}; color:#fff; border-radius:8px; font-weight:700; cursor:pointer; }
  @media print { .np { display:none; } body { padding:0; } }
</style></head><body><div class="h">
<div class="np"><button onclick="window.print()">Imprimir / Guardar PDF</button></div>
<div class="cab"><div><h1>${e(cfg.nombre_consultorio)}</h1><div class="m">${contacto}</div></div>
  <div class="m" style="text-align:right"><b style="font-size:15px;color:#111">${nro}</b><br>${dmy(d.fecha)}
  ${tipo !== 'venta' && d.fecha_entrega ? `<br><b>${d.tipo === 'APARTADO' ? 'Se guarda hasta' : 'Entrega'}: ${dmy(d.fecha_entrega)}</b>` : ''}
  <div style="font-size:10px;color:#888">Comprobante no válido como factura</div></div></div>
${cli}
<table><thead><tr><th>Producto</th><th class="r">Cant.</th>${sinprecio ? '' : '<th class="r">Precio</th><th class="r">Total</th>'}</tr></thead><tbody>${filas}</tbody>${pie}</table>
${regalo ? '<p style="text-align:center;margin-top:14px;font-weight:700">Este ticket sirve para cambiar la prenda (no muestra el precio).</p>' : ''}
${lpagos}
${cfg.ticket_leyenda ? `<p style="text-align:center;margin-top:14px">${e(cfg.ticket_leyenda)}</p>` : ''}
<div style="text-align:center;font-size:9px;color:#999;margin-top:14px">Sistema de gestión ${e(marca())}</div>
</div></body></html>`;
  }

  /* ---------------- etiqueta de envío */
  function etiquetaEnvio(p, cfg) {
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Etiqueta pedido ${p.id}</title><style>
  @page { size: A6; margin: 6mm; } body { font-family:Arial, sans-serif; margin:0; padding:10px; color:#000; }
  .e { border:2px solid #000; border-radius:8px; padding:12px 14px; max-width:380px; margin:auto; }
  .t { font-size:11px; text-transform:uppercase; letter-spacing:.6px; color:#444; margin-top:8px; } .n { font-size:22px; font-weight:800; }
  .d { font-size:17px; line-height:1.35; } .rem { border-top:1px dashed #000; margin-top:12px; padding-top:8px; font-size:12px; }
  .np { text-align:center; margin-bottom:10px; } @media print { .np { display:none; } body { padding:0; } }
</style></head><body>
<div class="np"><button onclick="window.print()" style="padding:9px 18px;border:0;background:${ACENTO};color:#fff;border-radius:8px;font-weight:700">Imprimir etiqueta</button></div>
<div class="e"><div class="t">Para</div><div class="n">${e(p.cliente)}</div>
  <div class="d">${e(p.direccion || p.cli_direccion)}${p.localidad ? '<br>' + e(p.localidad) : ''}${p.cp ? ` (CP ${e(p.cp)})` : ''}</div>
  ${p.telefono ? `<div class="d">Tel. ${e(p.telefono)}</div>` : ''}${p.dni ? `<div class="d">DNI ${e(p.dni)}</div>` : ''}
  ${p.transporte ? `<div class="t">Envío por</div><div class="d"><b>${e(p.transporte)}</b>${p.seguimiento ? ' · ' + e(p.seguimiento) : ''}</div>` : ''}
  <div class="rem"><b>Remite:</b> ${e(cfg.nombre_consultorio)}${cfg.domicilio ? ' · ' + e(cfg.domicilio) : ''}${(cfg.whatsapp || cfg.telefono) ? ' · ' + e(cfg.whatsapp || cfg.telefono) : ''}<br>Pedido N° ${p.id}</div>
</div></body></html>`;
  }

  /* ---------------- cierre de caja */
  function cajaInforme(c, r, prods, anuladas, cfg) {
    const MT = S().MEDIOS_TXT;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Caja ${c.id}</title><style>
  body { font-family:Arial, sans-serif; font-size:13px; max-width:560px; margin:16px auto; padding:0 12px; color:#000; }
  h2 { margin:0; font-size:18px; } table { width:100%; border-collapse:collapse; margin:8px 0 12px; } th, td { padding:4px 6px; border-bottom:1px solid #ccc; text-align:left; }
  .r { text-align:right; } th { background:#eee; } .tot td { font-weight:bold; border-top:2px solid #000; } .np { margin:10px 0; } @media print { .np { display:none; } body { margin:0 auto; } }
</style></head><body>
<div class="np"><button onclick="print()">Imprimir</button> <button onclick="close()">Cerrar</button></div>
<h2>${e(cfg.nombre_consultorio)} · ${c.estado === 'CERRADA' ? 'Cierre de caja' : 'Caja (parcial)'}</h2>
<p>${e(c.nombre_usuario)} · abrió ${dmy(c.apertura)} ${c.apertura.slice(11, 16)}${c.cierre ? ` · cerró ${c.cierre.slice(8, 10)}/${c.cierre.slice(5, 7)} ${c.cierre.slice(11, 16)}` : ''}</p>
<table><tr><th>Medio</th><th class="r">Cobrado</th></tr>${r.medios.map(m => `<tr><td>${e(MT[m.medio] || m.medio)}</td><td class="r">${F(m.total)}</td></tr>`).join('')}
<tr class="tot"><td>Total cobrado</td><td class="r">${F(r.total)}</td></tr></table>
<table><tr><td>Fondo inicial</td><td class="r">${F(r.fondo)}</td></tr><tr><td>+ Efectivo cobrado</td><td class="r">${F(r.efectivo)}</td></tr>
<tr><td>+ Ingresos de efectivo</td><td class="r">${F(r.ingresos)}</td></tr><tr><td>- Retiros</td><td class="r">${F(r.retiros)}</td></tr>
<tr class="tot"><td>Efectivo que tiene que haber</td><td class="r">${F(r.esperado)}</td></tr>
${c.estado === 'CERRADA' ? `<tr><td>Efectivo contado</td><td class="r">${F(c.efectivo_contado)}</td></tr>
<tr class="tot"><td>Diferencia (${c.diferencia < -0.009 ? 'falta' : c.diferencia > 0.009 ? 'sobra' : 'justo'})</td><td class="r">${F(c.diferencia)}</td></tr>
${c.observacion ? `<tr><td colspan="2">Obs.: ${e(c.observacion)}</td></tr>` : ''}` : ''}</table>
${r.movimientos.length ? `<table><tr><th>Hora</th><th>Movimiento</th><th class="r">Importe</th></tr>${r.movimientos.map(m => `<tr><td>${m.fecha.slice(11, 16)}</td><td>${m.tipo === 'RETIRO' ? 'Retiro' : 'Ingreso'}: ${e(m.concepto)} (${e(m.usuario)})</td><td class="r">${m.tipo === 'RETIRO' ? '-' : ''}${F(m.importe)}</td></tr>`).join('')}</table>` : ''}
<table><tr><th>Producto</th><th class="r">Cant.</th><th class="r">Total</th></tr>${prods.map(p => `<tr><td>${e(p.descripcion)}</td><td class="r">${parseInt(p.cantidad, 10)}</td><td class="r">${F(p.total)}</td></tr>`).join('')}</table>
<p>Ventas en el local: ${r.ventas}${r.cambios ? ` (incluye ${r.cambios} cambio${r.cambios !== 1 ? 's' : ''})` : ''} · Cobros de pedidos y apartados: ${F(r.cobros_pedidos)} · Cobros de cuentas corrientes: ${F(r.cobros_cuentas)} · Anuladas: ${r.anuladas}</p>
${r.fiado || r.saldo_usado ? `<p>No entró plata (no está en el total): vendido a cuenta corriente ${F(r.fiado)} · saldo a favor usado / generado ${F(r.saldo_usado)}</p>` : ''}
${anuladas.map(a => `<div style="font-size:11px">Anulada venta ${a.id} (${a.fecha.slice(11, 16)}): ${e(a.anulada_motivo)} — ${e(a.anulada_por)}</div>`).join('')}
<br><br><p>Firma: ____________________</p><div style="text-align:center;font-size:9px;color:#999;margin-top:14px">Sistema de gestión ${e(marca())}</div></body></html>`;
  }

  /* ---------------- etiquetas con código de barras */
  function etiquetas(etqs, cfg, formato, precio, saltar) {
    const E = x => `<div class="e"><div class="neg">${e(cfg.nombre_consultorio)}</div><div class="pr">${e(x.producto)}</div>
      ${x.talle || x.color ? `<div class="tc">${x.talle ? `<b>${e(x.talle)}</b>` : ''}${e(x.color)}</div>` : x.nombre ? `<div class="tc">${e(x.nombre)}</div>` : ''}
      ${precio ? `<div class="pv">${e(x.precio)}</div>` : ''}${x.svg}<div class="cod">${e(x.codigo)}</div></div>`;
    let cuerpo;
    if (formato === 'rollo') cuerpo = etqs.map(E).join('');
    else {
      const todas = Array(saltar).fill(null).concat(etqs), hojas = [];
      for (let i = 0; i < todas.length; i += 24) hojas.push(todas.slice(i, i + 24));
      cuerpo = hojas.map(h => `<div class="hoja">${h.map(x => x ? E(x) : '<div class="e" style="border-color:transparent"></div>').join('')}</div>`).join('');
    }
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Etiquetas</title><style>
  * { box-sizing:border-box; } body { font-family:Arial, sans-serif; margin:0; color:#000; background:#eee; }
  .np { padding:12px; text-align:center; background:#fff; border-bottom:1px solid #ccc; font-size:14px; }
  .np button { padding:9px 18px; border:0; background:${ACENTO}; color:#fff; border-radius:8px; font-weight:700; cursor:pointer; font-size:14px; }
  .e { background:#fff; overflow:hidden; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:1.5mm 2mm; }
  .e .neg { font-size:6.5pt; color:#444; letter-spacing:.3px; text-transform:uppercase; white-space:nowrap; overflow:hidden; max-width:100%; }
  .e .pr { font-size:8pt; font-weight:700; line-height:1.1; max-height:2.3em; overflow:hidden; }
  .e .tc { font-size:9.5pt; font-weight:800; margin-top:.3mm; white-space:nowrap; overflow:hidden; max-width:100%; }
  .e .tc b { border:1.2px solid #000; border-radius:2px; padding:0 3px; margin-right:3px; }
  .e .pv { font-size:13pt; font-weight:900; margin-top:.3mm; } .e svg.cb { width:88%; height:8mm; margin-top:.8mm; display:block; } .e .cod { font-size:7pt; letter-spacing:1.5px; }
  .a4 .hoja { width:210mm; min-height:296mm; margin:10px auto; background:#fff; display:grid; grid-template-columns:repeat(3, 70mm); grid-auto-rows:37mm; align-content:start; padding:0; }
  .a4 .e { border:.2mm dashed #ccc; } .rollo .e { width:50mm; height:30mm; margin:6px auto; border:1px dashed #bbb; } .rollo .e .pv { font-size:12pt; } .rollo .e svg.cb { height:7mm; }
  @media print { .np { display:none; } body { background:#fff; } .a4 .hoja { margin:0; break-after:page; } .a4 .e { border:0; } .rollo .e { margin:0; border:0; break-after:page; } }
  ${formato === 'rollo' ? '@page { size:50mm 30mm; margin:0; }' : '@page { size:A4; margin:0; }'}
</style></head><body class="${formato === 'rollo' ? 'rollo' : 'a4'}">
<div class="np"><button onclick="print()">Imprimir</button> &nbsp; ${etqs.length} etiqueta${etqs.length === 1 ? '' : 's'} ·
  ${formato === 'rollo' ? 'impresora de etiquetas 50 x 30 mm' : 'hoja A4 de 24 etiquetas (3 x 8, de 70 x 37 mm). En la ventana de imprimir elegí <b>Márgenes: ninguno</b> y <b>Escala: 100%</b>'}</div>
${cuerpo}${etqs.length ? '' : '<p style="text-align:center;padding:30px">No hay etiquetas para imprimir.</p>'}</body></html>`;
  }

  /* ---------------- catálogo en PDF (las fotos se bajan antes de armarlo) */
  async function catalogoPdf(a, cfg) {
    const s = S();
    const cats = String(a.cats || '').split(',').filter(x => /^\d+$/.test(x)).map(Number);
    const conStock = (a.stock ?? '1') === '1', precios = (a.precios ?? '1') === '1', cols = parseInt(a.cols, 10) || 3;
    let where = 'p.activo = 1 AND p.en_catalogo = 1';
    if (cats.length) where += ` AND p.categoria_id IN (${cats.join(',')})`;
    const grupos = {};
    for (const p of s.listarProductos(where, [], false)) {
      p.vars = p.variantes.filter(v => v.activo && (v.stock > 0 || !conStock));
      if (conStock && !p.vars.length) continue;
      p.precio_txt = s.precioTxt(p.vars.map(v => v.precio_final));
      p.talles_txt = s.ordenarTalles(new Set(p.vars.filter(v => v.talle).map(v => v.talle))).join(' ');
      p.colores_txt = [...new Set(p.vars.filter(v => v.color).map(v => v.color))].join(' · ');
      (grupos[p.categoria || 'Otros'] = grupos[p.categoria || 'Otros'] || []).push(p);
    }
    const todos = Object.values(grupos).flat();
    const fotos = {};
    await Promise.all(todos.filter(p => p.foto).map(async p => { fotos[p.id] = await window.NUBE.imagen(p.foto, true); }));
    const hoyTxt = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const tarjeta = p => `<div class="p">${fotos[p.id] ? `<div class="img" style="background-image:url('${fotos[p.id]}')"></div>` : '<div class="img sin">Sin foto</div>'}
      <div class="tx"><b>${e(p.nombre)}</b>${p.descripcion ? `<div class="ds">${e(String(p.descripcion).slice(0, 140))}</div>` : ''}
      ${precios && p.precio_txt ? `<div class="pr">${e(p.precio_txt)}</div>` : ''}
      ${p.talles_txt ? `<div class="vs"><b style="display:inline;font-size:11px">Talles:</b> ${e(p.talles_txt)}</div>` : ''}
      ${p.colores_txt ? `<div class="vs"><b style="display:inline;font-size:11px">Colores:</b> ${e(p.colores_txt)}</div>` : ''}
      ${!p.talles_txt && !p.colores_txt && p.vars.some(v => v.nombre) ? `<div class="vs">${e(p.vars.filter(v => v.nombre).map(v => v.nombre).join(' · '))}</div>` : ''}</div></div>`;
    const logo = await logoData();
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(cfg.catalogo_titulo || 'Catálogo')} - ${e(cfg.nombre_consultorio)}</title><style>
  @page { size: A4; margin: 10mm; } body { font-family:"Segoe UI", Arial, sans-serif; margin:0; padding:18px; color:#3d3534; background:#fbf6f5; } .hoja { max-width:900px; margin:auto; }
  .cab { text-align:center; padding:18px 10px 14px; border-bottom:3px solid ${ACENTO}; margin-bottom:14px; } .cab img { width:110px; height:110px; border-radius:50%; }
  .cab h1 { margin:6px 0 0; font-size:30px; letter-spacing:.5px; color:#4a4241; } .cab .s { color:#7a6d6b; margin-top:4px; font-size:14px; } .cab .c { margin-top:8px; font-weight:700; color:#4a4241; }
  h2 { font-size:20px; color:${ACENTO}; border-bottom:1px solid #ecd4d4; padding-bottom:4px; margin:20px 0 10px; break-after:avoid; }
  .grid { display:grid; grid-template-columns:repeat(${cols}, 1fr); gap:12px; }
  .p { background:#fff; border-radius:12px; overflow:hidden; box-shadow:0 1px 4px rgba(60,30,30,.12); break-inside:avoid; display:flex; flex-direction:column; }
  .p .img { aspect-ratio:1/1; background:#f3e6e5 center/cover no-repeat; } .p .img.sin { display:flex; align-items:center; justify-content:center; color:#b9a0a0; font-size:12px; }
  .p .tx { padding:8px 10px 10px; } .p b { font-size:15px; display:block; line-height:1.2; } .p .ds { font-size:11.5px; color:#7a6d6b; margin-top:3px; }
  .p .pr { font-size:17px; font-weight:800; color:${ACENTO}; margin-top:5px; } .p .vs { font-size:11px; color:#5a4a4a; margin-top:4px; }
  .pie { text-align:center; margin-top:22px; padding-top:10px; border-top:2px solid ${ACENTO}; color:#4a4241; font-weight:600; }
  .np { text-align:center; margin-bottom:12px; } .np button { padding:10px 20px; border:0; background:${ACENTO}; color:#fff; border-radius:8px; font-weight:700; cursor:pointer; font-size:14px; }
  @media print { .np { display:none; } body { padding:0; background:#fff; } .p { box-shadow:none; border:1px solid #ecd9d8; } }
</style></head><body><div class="hoja">
<div class="np"><button onclick="window.print()">Imprimir / Guardar PDF (para mandar por WhatsApp)</button><div style="font-size:12px;color:#7a6d6b;margin-top:6px">En la ventana de imprimir elegí "Guardar como PDF".</div></div>
<div class="cab">${logo ? `<img src="${logo}" alt="">` : ''}<h1>${e(cfg.nombre_consultorio)}</h1><div class="s">${e(cfg.catalogo_titulo || 'Catálogo')} · ${hoyTxt}</div>
  <div class="c">${(cfg.whatsapp || cfg.telefono) ? 'WhatsApp ' + e(cfg.whatsapp || cfg.telefono) : ''}${cfg.instagram ? ' · Instagram @' + e(String(cfg.instagram).replace(/@/g, '')) : ''}${cfg.domicilio ? ' · ' + e(cfg.domicilio) : ''}</div></div>
${Object.entries(grupos).map(([cat, ps]) => `<h2>${e(cat)}</h2><div class="grid">${ps.map(tarjeta).join('')}</div>`).join('')}
${Object.keys(grupos).length ? '' : '<p style="text-align:center">No hay productos para mostrar (revisá que tengan stock y estén marcados "en el catálogo").</p>'}
${cfg.catalogo_pie ? `<div class="pie">${e(cfg.catalogo_pie)}</div>` : ''}
<div style="text-align:center;font-size:9px;color:#aaa;margin-top:10px">Precios sujetos a cambio sin previo aviso.</div></div></body></html>`;
  }
  async function logoData() {      // el logo de la tienda (iconos/logo.png) como imagen incrustada, para que salga en el PDF
    try { const r = await window.NUBE.fetchOrig((window.NUBE_BASE || '') + (function () { try { return localStorage.getItem('la51_logo') || 'iconos/logo.png'; } catch (x) { return 'iconos/logo.png'; } })()); if (!r.ok) return ''; const b = await r.blob();
      return await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(''); f.readAsDataURL(b); }); } catch (x) { return ''; }
  }

  /* ---------------- términos de uso y aviso de privacidad (versión nube + catálogo online) */
  function textosLegales() {
    const T = [
      ['Licencia, no venta', 'El Cliente recibe una licencia de uso del programa, no exclusiva e intransferible, para la tienda indicada (el código de la tienda figura en la licencia). El programa sigue siendo del Proveedor (RoFac).'],
      ['Prueba gratis', 'El programa se puede usar gratis 30 días para conocerlo. Terminada la prueba sin licencia, queda en modo sólo lectura: se pueden ver los datos y descargar copias, pero no cargar nada nuevo.'],
      ['Duración y renovación', 'La licencia dura el plazo acordado al comprarla, o es permanente si así se acordó. Al vencer sin renovarse, el programa pasa a sólo lectura. Los datos no se borran por falta de pago y siempre se pueden descargar.'],
      ['Precio', 'El precio es el acordado al comprar. No hay cargos ocultos ni cobros automáticos: el Proveedor no cobra nada desde el programa.'],
      ['Devoluciones', 'La prueba gratis sirve para evaluar el programa antes de pagar. Si después de activada la licencia aparece una falla grave que el Proveedor no resuelve en 15 días, el Cliente puede pedir la devolución proporcional del tiempo no usado. Esto no quita los derechos que la ley le dé al Cliente.'],
      ['Soporte y actualizaciones', 'Mientras la licencia esté vigente, el Proveedor da soporte por WhatsApp y entrega sin costo las actualizaciones que corrigen errores. Las funciones nuevas a pedido se presupuestan aparte.'],
      ['Dónde quedan los datos', 'Lo que se carga queda guardado en la nube de la tienda (servicio Firebase, de Google), cuyos servidores pueden estar fuera de la Argentina, y una copia en cada equipo desde el que se usa el programa. Los datos son del Cliente. El Proveedor no los usa, no los vende ni los comparte; sólo los mira si el Cliente se lo pide para darle soporte.'],
      ['Servicio en internet', 'El programa necesita internet para guardar. Sin conexión se puede mirar lo último que bajó cada equipo. La nube es un servicio de un tercero (Google), que puede tener cortes, límites de uso o cambios ajenos al Proveedor. El servicio se usa dentro del cupo gratuito de Firebase: si el uso de un día lo supera, la nube se frena hasta el día siguiente. El Proveedor no garantiza que el servicio funcione sin interrupciones, pero hará lo razonable para restablecerlo. Si alguna vez hiciera falta un plan pago de la nube, se acuerda aparte antes de contratarlo.'],
      ['Copias de seguridad', 'Aunque los datos estén en la nube, el Cliente debe descargar cada tanto una copia desde Configuración y guardarla en un lugar seguro. El Proveedor no responde por datos borrados o cambiados por los usuarios del Cliente, ni por pérdidas causadas por el servicio de terceros.'],
      ['Usuarios y contraseñas', 'Cada persona que usa el programa debe tener su propio usuario. El Cliente es responsable de cuidar las contraseñas, de lo que se haga con sus usuarios y de desactivar los de quienes dejan de trabajar en la tienda. El Proveedor no responde por accesos hechos con contraseñas del Cliente.'],
      ['Catálogo online', 'El programa puede publicar un catálogo en internet con fotos, descripciones, precios y talles disponibles, que puede ver cualquier persona que tenga el link. El Cliente decide si lo usa (se puede apagar en Configuración) y qué prendas aparecen. El catálogo no muestra costos, cantidades exactas ni datos de clientes.'],
      ['Contenido publicado', 'El Cliente es el único responsable de las fotos, textos y precios que publica: que sean ciertos y estén actualizados (los precios exhibidos al público pueden obligarlo frente al consumidor, Ley 24.240), y que tenga derecho a usar las fotos y el consentimiento de las personas que aparecen en ellas. Las ventas que surjan del catálogo se arreglan directamente entre la tienda y su cliente; el Proveedor no interviene en ellas ni responde por precios, stock, envíos, cambios o pagos.'],
      ['Responsabilidad', 'El programa se entrega tal como está y el Proveedor corrige los errores que se le informen. Los informes y cálculos son una ayuda para el negocio y no reemplazan al contador ni las obligaciones ante ARCA u otros organismos (los comprobantes del programa no son factura). La responsabilidad del Proveedor no supera lo pagado por la licencia en los últimos 12 meses. No responde por ganancias perdidas, multas ni errores de carga.'],
      ['Datos de otras personas', 'El Cliente es el responsable de los datos de sus clientes que cargue en el programa (Ley 25.326 de Protección de Datos Personales). Le corresponde informarles, pedir su consentimiento cuando haga falta y borrar los datos de una persona cuando lo pida. El programa tiene un botón para borrarla definitivamente.'],
      ['Cuentas corrientes', 'Los saldos de cuenta corriente se calculan con lo que se carga en el programa. Son una ayuda para el control y no son por sí solos un documento que pruebe una deuda. El Cliente debe conservar los comprobantes firmados y es el único responsable de decidir a quién le da crédito y de cobrar.'],
      ['Fin del servicio', 'Si el Cliente deja de usar el programa, puede descargar una copia de sus datos. Pasados 90 días sin licencia vigente, y con aviso previo por WhatsApp o mail, el Proveedor puede dar de baja la nube de la tienda y el catálogo online.'],
      ['Uso permitido', 'No se puede copiar, revender, prestar ni modificar el programa, ni intentar saltear la licencia o la prueba, ni usar el catálogo online para publicar contenido ilegal o de terceros sin permiso.'],
      ['Cambios', 'El Proveedor puede actualizar estos términos. La versión nueva se muestra en el programa y rige desde que el Cliente la acepta.'],
      ['Ley aplicable', 'Se aplica la ley argentina. Ante cualquier diferencia, las partes intentan primero resolverla de buena fe; si no, intervienen los tribunales ordinarios de la Provincia del Chaco.'],
    ];
    return {
      version: (S() && S().LEGAL_VERSION) || '', encabezado: 'Al usar el programa, la tienda que lo usa ("el Cliente") acepta estos términos con RoFac ("el Proveedor").',
      terminos: T.map(([titulo, texto], i) => ({ n: i + 1, titulo, texto })),
      privacidad: [
        'Los datos que se cargan son de la tienda. RoFac no los vende ni los usa para otra cosa.',
        'Qué se guarda: lo que la tienda carga (por ejemplo nombre, teléfono, Instagram, dirección, compras, pedidos, pagos y fotos de las prendas). El programa no pide más datos de los necesarios.',
        'Dónde: en la nube de la tienda (Firebase, de Google, con servidores que pueden estar fuera de la Argentina) y una copia en cada equipo desde el que se entra con usuario y contraseña. No hay publicidad ni cookies de seguimiento.',
        'Quién lo ve: sólo los usuarios que la tienda crea, cada uno con los permisos que le da el administrador.',
        'Lo público: si la tienda usa el catálogo online, cualquiera con el link ve las fotos, precios y talles de las prendas publicadas. Nunca se publican datos de clientes, costos ni ventas.',
        'Cuándo sale información: sólo cuando el usuario lo elige, por ejemplo al mandar un mensaje por WhatsApp, imprimir, compartir el catálogo o descargar una copia.',
        'Responsable de los datos: la tienda. Las personas cargadas pueden pedirle ver, corregir o borrar sus datos, y la tienda lo hace desde el programa (Modificar, o Borrar definitivamente).',
        'Fotos de personas: para publicar fotos donde aparecen personas (modelos, clientes) hace falta su permiso, y el de padres o tutores si son menores. Es decisión y responsabilidad de la tienda.',
      ],
    };
  }
  function paginaTerminos() {
    const t = textosLegales(), v = (t.version || '').slice(0, 10);
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Términos y privacidad</title>
<style>body{font-family:'Segoe UI',Arial,sans-serif;max-width:780px;margin:auto;padding:24px 18px;line-height:1.55;color:#222;background:#fff}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:26px 0 8px}
p,li{font-size:14.5px}.m{color:#777;font-size:13px}ol{padding-left:22px}li{margin-bottom:8px}@media print{.np{display:none}}</style></head><body>
<h1>Términos de licencia y uso</h1><div class="m">Versión ${v.slice(8)}/${v.slice(5, 7)}/${v.slice(0, 4)}</div><p>${e(t.encabezado)}</p>
<ol>${t.terminos.map(x => `<li><b>${e(x.titulo)}.</b> ${e(x.texto)}</li>`).join('')}</ol><h2>Aviso de privacidad</h2><ul>${t.privacidad.map(x => `<li>${e(x)}</li>`).join('')}</ul>
<p class="m">Sistema de gestión ${e(marca())}</p><p class="np" style="text-align:center;margin-top:24px"><button onclick="window.print()">Imprimir</button></p></body></html>`;
  }

  /* ---------------- render(url) */
  async function render(url) {
    const u = new URL(url, 'http://x'), p = u.pathname, a = Object.fromEntries(u.searchParams.entries());
    if (p === '/terminos') return paginaTerminos();
    const s = S(), cfg = s.getConfig();
    let m;
    if ((m = /^\/comprobante\/venta\/(\d+)$/.exec(p))) {
      const v = s.q1('SELECT v.*, c.nombre AS cliente, c.telefono FROM ventas v LEFT JOIN clientes c ON c.id = v.cliente_id WHERE v.id = ?', [+m[1]]);
      if (!v) return nada('No existe esa venta');
      return comprobante({ tipo: 'venta', d: v, items: s.q('SELECT * FROM venta_items WHERE venta_id = ?', [v.id]), pagos: s.q('SELECT * FROM pagos WHERE venta_id = ?', [v.id]),
        cfg, ancho: a.ancho || '80', pagado: v.total, saldo: 0, regalo: a.regalo === '1' });
    }
    if ((m = /^\/pedido\/(\d+)\/imprimir$/.exec(p))) {
      permiso('pedidos', 'informes');
      let ped; try { ped = s.pedidoVer(+m[1]); } catch (x) { return nada('No existe ese pedido'); }
      const hoja = a.hoja || 'comprobante';
      if (hoja === 'etiqueta') return etiquetaEnvio(ped, cfg);
      return comprobante({ tipo: hoja === 'taller' ? 'taller' : 'pedido', d: ped, items: ped.items, pagos: ped.pagos.filter(x => x.estado === 'ACTIVO'), cfg, ancho: a.ancho || 'a4', pagado: ped.pagado, saldo: ped.saldo });
    }
    if ((m = /^\/caja\/(\d+)\/informe$/.exec(p))) {
      s.cargarG();
      const c = s.q1('SELECT * FROM cajas WHERE id = ?', [+m[1]]); if (!c) return nada('No existe esa caja');
      if (c.usuario !== s.G().usuario && !s.puede('informes')) return nada('No tenés permiso para ver esa caja');
      const prods = s.q("SELECT i.descripcion, SUM(i.cantidad) AS cantidad, SUM(i.total) AS total FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE v.caja_id = ? AND v.estado = 'ACTIVA' GROUP BY i.descripcion ORDER BY cantidad DESC", [c.id]);
      return cajaInforme(c, s.resumenCaja(c), prods, s.q("SELECT * FROM ventas WHERE caja_id = ? AND estado = 'ANULADA' ORDER BY id", [c.id]), cfg);
    }
    if (p === '/etiquetas') {
      permiso('productos', 'compras', 'caja');
      let pedidos = [];
      if (a.compra) pedidos = s.q('SELECT variante_id, SUM(cantidad) AS cantidad FROM compra_items WHERE compra_id = ? GROUP BY variante_id', [+a.compra]).map(r => [r.variante_id, parseInt(r.cantidad, 10)]);
      else if (a.producto) pedidos = s.q('SELECT id, stock FROM variantes WHERE producto_id = ? AND activo = 1 ORDER BY orden, id', [+a.producto]).map(r => [r.id, Math.max(1, parseInt(r.stock, 10) || 0)]);
      else for (const par of String(a.items || '').split(',')) { const [x, y] = par.split(':'); if (/^\d+$/.test((x || '').trim()) && /^\d+$/.test((y || '').trim())) pedidos.push([+x, Math.min(500, +y)]); }
      let etqs = [];
      for (const [vid, n] of pedidos) {
        let v; try { v = s.variante(vid); } catch (x) { continue; }
        const codigo = v.codigo || s.codigoAuto(vid);
        const x = { producto: v.producto, talle: v.talle, color: v.color, nombre: v.nombre, codigo, precio: s.moneyTxt(v.precio_final).replace(',00', ''), svg: window.BARRAS.svg(codigo) };
        for (let i = 0; i < Math.max(0, n); i++) etqs.push(x);
      }
      etqs = etqs.slice(0, 3000);
      return etiquetas(etqs, cfg, a.formato || 'a4', (a.precio ?? '1') === '1', Math.max(0, Math.min(23, parseInt(a.saltar, 10) || 0)));
    }
    if (p === '/catalogo') return catalogoPdf(a, cfg);
    return nada('No se encontró: ' + p);
  }

  window.PLANTILLAS = { render, textosLegales, paginaTerminos };
})();
