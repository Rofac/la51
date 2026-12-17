/* ================================================================ GASTOS, INFORMES y CAJAS ANTERIORES */
const categoriasGasto = () => (CFG().categorias_gasto || 'Otros').split(',').map(s => s.trim()).filter(Boolean);
const RG = { desde: primeroMes(), hasta: hoy() };

P.gastos = async (main) => {
  const l = await api(`/api/gastos?desde=${RG.desde}&hasta=${RG.hasta}`);
  const tot = l.reduce((a, x) => a + x.monto, 0);
  main.innerHTML = cabecera('recibo', 'Gastos', 'Alquiler, servicios, envíos, packaging, publicidad…', `<button class="btn verde grande" id="gN">${ico('mas')} Nuevo gasto</button>`) + `
    <div class="barra-filtro"><div><label>Desde</label><input type="date" id="gD" value="${RG.desde}"></div><div><label>Hasta</label><input type="date" id="gH" value="${RG.hasta}"></div></div>
    <div class="card"><div class="tw"><table class="t"><thead><tr><th>Fecha</th><th>Categoría</th><th>Descripción</th><th>Medio</th><th class="r">Importe</th><th></th></tr></thead><tbody>
    ${l.map(x => `<tr><td>${dmy(x.fecha)}</td><td><span class="pill os">${esc(x.categoria)}</span></td><td>${esc(x.descripcion)}</td><td>${MEDIOS[x.medio] || x.medio}</td><td class="r"><b>${money(x.monto)}</b></td>
      <td><button class="ab rosa" data-del="${x.id}">${ico('trash')}</button></td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Sin gastos</td></tr>'}</tbody>
    ${l.length ? `<tfoot><tr><td colspan="4">TOTAL</td><td class="r">${money(tot)}</td><td></td></tr></tfoot>` : ''}</table></div></div>`;
  $('#gD').onchange = e => { RG.desde = e.target.value; ir('gastos'); };
  $('#gH').onchange = e => { RG.hasta = e.target.value; ir('gastos'); };
  $('#gN').onclick = () => {
    const m = modal('Nuevo gasto', `<div class="g2"><div><label>Fecha</label><input type="date" name="fecha" value="${hoy()}"></div><div><label>Categoría</label><select name="categoria">${categoriasGasto().map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div><label>Importe</label>${campoMonto('name="monto"')}</div><div><label>Medio</label><select name="medio">${opcMedios('EFECTIVO')}</select></div>
      <div class="full"><label>Descripción</label><input name="descripcion"></div><div class="full"><label class="chk"><input type="checkbox" name="de_la_caja"> Lo saco del efectivo de la caja</label></div></div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="gOk">${ico('check')} Guardar</button>`, '', 'recibo');
    $('#gOk', m).onclick = async () => { try { await api('/api/gastos', leer($('.mb', m))); m.cerrar(); toast('Gasto guardado'); ir('gastos'); } catch (e) { fallo(e); } };
  };
  main.onclick = async e => { const d = e.target.closest('[data-del]'); if (d && await confirmar('¿Borrar el gasto?', 'Borrar')) { try { await api('/api/gastos/' + d.dataset.del, undefined, 'DELETE'); ir('gastos'); } catch (x) { fallo(x); } } };
};

/* ================================================================ INFORMES por día, mes y año */
const INF = { agrupar: 'dia', desde: primeroMes(), hasta: hoy() };
P.informes = async (main) => {
  const r = await api(`/api/informe?agrupar=${INF.agrupar}&desde=${INF.desde}&hasta=${INF.hasta}`);
  const t = r.totales, meds = Object.keys(MEDIOS).filter(k => t.medios[k]);
  const etiqueta = p => INF.agrupar === 'anio' ? p : INF.agrupar === 'mes' ? nombreMes(p) : INF.agrupar === 'semana' ? `Semana del ${dm(p)} al ${dm(sumarDias(p, 6))}` : `${DIAS_C[diaSemana(p)]} ${dmy(p)}`;
  const max = Math.max(1, ...r.periodos.map(x => x.cobrado));
  const tit = { dia: 'Día', semana: 'Semana', mes: 'Mes', anio: 'Año' }[INF.agrupar];
  main.innerHTML = cabecera('chart', 'Informes', `${dmy(r.desde)} al ${dmy(r.hasta)}`, `<button class="btn" id="iCsv">${ico('bajar')} Excel</button><button class="btn" onclick="window.print()">${ico('print')} Imprimir</button>`) + `
    <div class="barra-filtro"><div><label>Ver por</label><div class="seg" id="iAg">${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']].map(([k, x]) => `<button data-v="${k}" class="${INF.agrupar === k ? 'act' : ''}">${x}</button>`).join('')}</div></div>
      <div><label>Desde</label><input type="date" id="iD" value="${INF.desde}"></div><div><label>Hasta</label><input type="date" id="iH" value="${INF.hasta}"></div>
      <div style="min-width:0"><button class="btn chico" data-r="hoy">Hoy</button> <button class="btn chico" data-r="sem">Esta semana</button> <button class="btn chico" data-r="mes">Este mes</button> <button class="btn chico" data-r="ant">Mes anterior</button> <button class="btn chico" data-r="anio">Este año</button> <button class="btn chico" data-r="todo">Todo</button></div></div>
    <div class="kpis"><div class="kpi" style="--c:var(--verde)"><small>Cobrado (entró plata)</small><b>${money(t.cobrado)}</b><div class="det">incluye señas y pagos de cuentas${t.cobrado_cuentas ? ' (' + money0(t.cobrado_cuentas) + ')' : ''}</div></div>
      ${meds.map(k => `<div class="kpi" style="--c:var(--turquesa)"><small>${MEDIOS[k]}</small><b>${money(t.medios[k])}</b><div class="det">${t.cobrado ? Math.round(t.medios[k] / t.cobrado * 100) : 0}%</div></div>`).join('')}
      <div class="kpi" style="--c:var(--pri)"><small>Vendido</small><b>${money(t.vendido)}</b><div class="det">${t.ventas} en el local ${money0(t.ventas_total)} · ${t.pedidos} pedidos ${money0(t.pedidos_total)}</div></div>
      <div class="kpi" style="--c:var(--rojo)"><small>Costo mercadería + gastos</small><b>${money(t.costo + t.gastos)}</b><div class="det">Mercadería ${money0(t.costo)} · gastos ${money0(t.gastos)}</div></div>
      <div class="kpi" style="--c:var(--violeta)"><small>Ganancia</small><b class="${t.ganancia < 0 ? 'neg' : ''}">${money(t.ganancia)}</b><div class="det">Vendido - costo - gastos</div></div>
      ${t.fiado ? `<div class="kpi" style="--c:var(--naranja)"><small>Vendido a cuenta corriente</small><b>${money(t.fiado)}</b><div class="det">no entró plata todavía</div></div>` : ''}
      ${t.devoluciones ? `<div class="kpi" style="--c:var(--rosa)"><small>Devoluciones en cambios</small><b>${money(t.devoluciones)}</b><div class="det">ya descontado de lo vendido</div></div>` : ''}</div>
    <div class="card"><h3>${ico('chart')} Por ${tit.toLowerCase()}</h3>
      ${r.periodos.length > 1 ? `<div class="barras" style="height:140px">${r.periodos.map(x => `<div style="height:${Math.max(0, x.cobrado) / max * 100}%" title="${etiqueta(x.periodo)}: ${money(x.cobrado)}"></div>`).join('')}</div>
      <div class="barras-l">${r.periodos.map(x => `<span>${INF.agrupar === 'dia' ? x.periodo.slice(8) : INF.agrupar === 'semana' ? dm(x.periodo) : INF.agrupar === 'mes' ? MESES[+x.periodo.slice(5) - 1].slice(0, 3) : x.periodo}</span>`).join('')}</div>` : ''}
      <div class="tw" style="margin-top:12px"><table class="t comp"><thead><tr><th>${tit}</th>${meds.map(k => `<th class="r">${MEDIOS[k]}</th>`).join('')}<th class="r">Cobrado</th>
        <th class="c ocultar-movil">Ventas</th><th class="c ocultar-movil">Pedidos</th><th class="r">Vendido</th><th class="r ocultar-movil">Costo</th><th class="r ocultar-movil">Gastos</th><th class="r">Ganancia</th></tr></thead><tbody>
        ${r.periodos.slice().reverse().map(x => `<tr><td>${etiqueta(x.periodo)}</td>${meds.map(k => `<td class="r">${money(x.medios[k] || 0)}</td>`).join('')}<td class="r"><b>${money(x.cobrado)}</b></td>
          <td class="c ocultar-movil">${x.ventas}</td><td class="c ocultar-movil">${x.pedidos}</td><td class="r">${money(x.vendido)}</td><td class="r ocultar-movil">${money(x.costo)}</td>
          <td class="r ocultar-movil">${money(x.gastos)}</td><td class="r ${x.ganancia < 0 ? 'neg' : ''}"><b>${money(x.ganancia)}</b></td></tr>`).join('') || '<tr><td colspan="12" class="vacio">Sin movimientos en esas fechas</td></tr>'}</tbody>
        ${r.periodos.length ? `<tfoot><tr><td>TOTAL</td>${meds.map(k => `<td class="r">${money(t.medios[k])}</td>`).join('')}<td class="r">${money(t.cobrado)}</td><td class="c ocultar-movil">${t.ventas}</td><td class="c ocultar-movil">${t.pedidos}</td>
          <td class="r">${money(t.vendido)}</td><td class="r ocultar-movil">${money(t.costo)}</td><td class="r ocultar-movil">${money(t.gastos)}</td><td class="r">${money(t.ganancia)}</td></tr></tfoot>` : ''}</table></div></div>
    <div class="cols2">
      <div class="card"><h3>${ico('ropa')} Lo más vendido (por talle y color)</h3><div class="tw"><table class="t comp"><thead><tr><th>Producto</th><th class="r">Cant.</th><th class="r">Total</th>${puede('informes') ? '<th class="r ocultar-movil">Ganancia</th>' : ''}</tr></thead><tbody>
        ${r.por_producto.filter(x => Math.abs(x.cantidad) > 0.001).slice(0, 40).map(x => `<tr><td>${esc(x.producto)}</td><td class="r">${num(x.cantidad)}</td><td class="r"><b>${money(x.total)}</b></td><td class="r ocultar-movil">${money(x.ganancia)}</td></tr>`).join('') || '<tr><td colspan="4" class="vacio">—</td></tr>'}</tbody></table></div></div>
      <div><div class="card"><h3>${ico('pedido')} Por canal</h3><table class="t comp"><tbody>${r.por_canal.map(x => `<tr><td>${CANAL[x.canal] || x.canal}</td><td class="c">${x.n}</td><td class="r"><b>${money(x.total)}</b></td></tr>`).join('') || '<tr><td class="vacio">—</td></tr>'}</tbody></table></div>
        ${r.por_talle.length ? `<div class="card"><h3>${ico('ropa')} Talles que más salen</h3><table class="t comp"><tbody>${r.por_talle.map(x => `<tr><td><b>${esc(x.talle)}</b></td><td class="c">${num(x.cantidad)}</td><td class="r">${money(x.total)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${r.cuentas.deben || r.cuentas.a_favor ? `<div class="card"><h3>${ico('cuenta')} Cuenta corriente hoy</h3><table class="t comp"><tbody><tr><td>Te deben (${r.cuentas.clientes_deben} clientes)</td><td class="r neg"><b>${money(r.cuentas.deben)}</b></td></tr>
          <tr><td>Saldos a favor de clientes</td><td class="r">${money(r.cuentas.a_favor)}</td></tr></tbody></table></div>` : ''}
        <div class="card"><h3>${ico('lista')} Por categoría</h3><table class="t comp"><tbody>${r.por_categoria.map(x => `<tr><td>${esc(x.categoria)}</td><td class="c">${num(x.cantidad)}</td><td class="r"><b>${money(x.total)}</b></td></tr>`).join('') || '<tr><td class="vacio">—</td></tr>'}</tbody></table></div>
        <div class="card"><h3>${ico('ropa')} Stock hoy</h3><table class="t comp"><tbody><tr><td>Unidades</td><td class="r">${num(r.stock.unidades)}</td></tr><tr><td>Valor al costo</td><td class="r"><b>${money(r.stock.costo)}</b></td></tr>
          <tr><td>Valor a precio de venta</td><td class="r">${money(r.stock.venta)}</td></tr><tr><td>Compras en el período</td><td class="r">${money(r.compras)}</td></tr></tbody></table></div>
        ${r.diferencias.length ? `<div class="card"><h3>${ico('alerta')} Diferencias de caja</h3><table class="t comp"><tbody>${r.diferencias.map(x => `<tr><td>${dmy(x.apertura)}</td><td>${esc(x.nombre_usuario)}</td><td class="r ${x.diferencia < 0 ? 'neg' : 'pos'}">${money(x.diferencia)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${r.gastos_cat.length ? `<div class="card"><h3>${ico('recibo')} Gastos por categoría</h3><table class="t comp"><tbody>${r.gastos_cat.map(x => `<tr><td>${esc(x.categoria)}</td><td class="r">${money(x.total)}</td></tr>`).join('')}</tbody></table></div>` : ''}</div></div>`;
  const re = () => ir('informes');
  $$('#iAg [data-v]', main).forEach(b => b.onclick = () => { INF.agrupar = b.dataset.v; re(); });
  $('#iD').onchange = e => { INF.desde = e.target.value; re(); };
  $('#iH').onchange = e => { INF.hasta = e.target.value; re(); };
  $$('[data-r]', main).forEach(b => b.onclick = () => {
    const h = hoy();
    if (b.dataset.r === 'hoy') { INF.desde = h; INF.hasta = h; INF.agrupar = 'dia'; }
    if (b.dataset.r === 'sem') { INF.desde = sumarDias(h, -diaSemana(h)); INF.hasta = h; INF.agrupar = 'dia'; }
    if (b.dataset.r === 'mes') { INF.desde = primeroMes(); INF.hasta = h; }
    if (b.dataset.r === 'ant') { const u = sumarDias(primeroMes(), -1); INF.desde = u.slice(0, 8) + '01'; INF.hasta = u; }
    if (b.dataset.r === 'anio') { INF.desde = h.slice(0, 4) + '-01-01'; INF.hasta = h; if (INF.agrupar === 'dia') INF.agrupar = 'mes'; }
    if (b.dataset.r === 'todo') { INF.desde = '2000-01-01'; INF.hasta = h; INF.agrupar = 'anio'; }
    re();
  });
  const n = v => String(Math.round((v || 0) * 100) / 100).replace('.', ',');
  $('#iCsv').onclick = () => bajarCSV('ventas_' + INF.agrupar + '_' + r.desde + '_' + r.hasta, ['Período', ...meds.map(k => MEDIOS[k]), 'Cobrado', 'Ventas local', 'Pedidos', 'Vendido', 'Costo', 'Gastos', 'Ganancia'],
    [...r.periodos.map(x => [etiqueta(x.periodo), ...meds.map(k => n(x.medios[k])), n(x.cobrado), x.ventas, x.pedidos, n(x.vendido), n(x.costo), n(x.gastos), n(x.ganancia)]),
      ['TOTAL', ...meds.map(k => n(t.medios[k])), n(t.cobrado), t.ventas, t.pedidos, n(t.vendido), n(t.costo), n(t.gastos), n(t.ganancia)],
      ['Vendido a cuenta corriente', n(t.fiado)], ['Devoluciones en cambios', n(t.devoluciones)], [],
      ['LO MÁS VENDIDO', 'Cantidad', 'Total', 'Ganancia'], ...r.por_producto.map(x => [x.producto, n(x.cantidad), n(x.total), n(x.ganancia)])]);
};

P.cajas = async (main) => {
  const l = await api('/api/cajas');
  main.innerHTML = cabecera('caja3', 'Cajas anteriores', 'Últimos 30 días: aperturas, cierres y diferencias') + `<div class="card"><div class="tw"><table class="t"><thead><tr><th>Abrió</th><th>Usuario</th><th class="r">Cobrado</th>
    <th class="r">Efectivo esperado</th><th class="r">Contado</th><th class="r">Diferencia</th><th></th></tr></thead><tbody>
    ${l.map(c => `<tr><td>${dmyh(c.apertura)}${c.cierre ? `<div class="muted chico">cerró ${dmyh(c.cierre)}</div>` : ''}</td><td>${esc(c.nombre_usuario)}</td><td class="r">${money(c.resumen.total)}</td>
      <td class="r">${money(c.estado === 'CERRADA' ? c.efectivo_esperado : c.resumen.esperado)}</td><td class="r">${c.estado === 'CERRADA' ? money(c.efectivo_contado) : '<span class="pill ATENDIDO">Abierta</span>'}</td>
      <td class="r ${c.diferencia < -0.009 ? 'neg' : c.diferencia > 0.009 ? 'pos' : ''}">${c.estado === 'CERRADA' ? money(c.diferencia) : ''}</td>
      <td><button class="ab gris" data-c="${c.id}" data-tip="Ver informe">${ico('print')}</button></td></tr>`).join('') || '<tr><td colspan="7" class="vacio">Sin cajas</td></tr>'}</tbody></table></div></div>`;
  main.onclick = e => { const b = e.target.closest('[data-c]'); if (b) window.open(`/caja/${b.dataset.c}/informe`, '_blank'); };
};
