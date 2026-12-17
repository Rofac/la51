/* ================================================================ PEDIDOS (Instagram / WhatsApp), APARTADOS, CLIENTES, CUENTA CORRIENTE y CATÁLOGO */
const EST_PED = { NUEVO: ['Nuevo', 'PENDIENTE'], PREPARANDO: ['Preparando', 'naranja'], LISTO: ['Listo', 'ATENDIDO'], ENVIADO: ['Enviado', 'os'], ENTREGADO: ['Entregado', 'gris'], CANCELADO: ['Cancelado', 'rojo'] };
const CANAL = { INSTAGRAM: 'Instagram', WHATSAPP: 'WhatsApp', LOCAL: 'Local', FACEBOOK: 'Facebook', MERCADOLIBRE: 'Mercado Libre', OTRO: 'Otro' };
let PED_FILTRO = 'abiertos';
const waLink = (tel, txt = '') => { let t = String(tel || '').replace(/\D/g, ''); if (!t) return ''; if (!t.startsWith('54')) t = '549' + t.replace(/^0/, '').replace(/^(\d{2,4})15/, '$1'); return `https://wa.me/${t}${txt ? '?text=' + encodeURIComponent(txt) : ''}`; };
const fechaEntregaTxt = f => { if (!f) return ''; const d = Math.round((new Date(f + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 864e5);
  return d < 0 ? `<span class="neg">Atrasado (${dm(f)})</span>` : d === 0 ? '<b>Hoy</b>' : d === 1 ? 'Mañana' : `${DIAS_C[diaSemana(f)]} ${dm(f)}`; };

P.pedidos = async (main) => {
  const l = await api('/api/pedidos?estado=' + PED_FILTRO);
  const cuenta = e => l.filter(p => p.estado === e).length;
  main.innerHTML = cabecera('pedido', 'Pedidos', 'Instagram, WhatsApp y encargos', `<button class="btn pri" id="peN">${ico('plus')} Nuevo pedido</button>`) +
    `<div class="card filtros"><div class="seg" id="pfE">${[['abiertos', 'Pendientes'], ['ENTREGADO', 'Entregados'], ['CANCELADO', 'Cancelados'], ['todos', 'Todos']].map(([k, t]) =>
      `<button data-v="${k}" class="${PED_FILTRO === k ? 'act' : ''}">${t}</button>`).join('')}</div>
      <div class="pos-bus"><span>${ico('lupa')}</span><input id="pfQ" placeholder="Buscar cliente, @instagram o N°"></div></div>
    ${PED_FILTRO === 'abiertos' ? `<div class="kpis">${['NUEVO', 'PREPARANDO', 'LISTO', 'ENVIADO'].map(e => `<div class="kpi" style="--c:var(--${{ NUEVO: 'pend', PREPARANDO: 'naranja', LISTO: 'verde', ENVIADO: 'turquesa' }[e]})"><small>${EST_PED[e][0]}</small><b>${cuenta(e)}</b></div>`).join('')}</div>` : ''}
    <div id="pfL"></div>`;
  const pintar = q => {
    q = (q || '').toLowerCase();
    const f = l.filter(p => !q || [p.cliente, p.instagram, p.telefono, String(p.id)].join(' ').toLowerCase().includes(q.replace(/^[@#]/, '')));
    $('#pfL').innerHTML = f.length ? `<div class="ped-l">${f.map(p => `<div class="card ped ${p.atrasado ? 'atr' : ''}" data-p="${p.id}">
      <div class="ped-a"><b>#${p.id} · ${esc(p.cliente || 'Sin cliente')}</b><span class="pill ${EST_PED[p.estado][1]}">${EST_PED[p.estado][0]}</span></div>
      <div class="muted chico">${CANAL[p.canal] || p.canal}${p.instagram ? ' · @' + esc(p.instagram) : ''} · ${p.entrega === 'ENVIO' ? 'Envío' : 'Retira'}${p.fecha_entrega ? ' · Entrega: ' + fechaEntregaTxt(p.fecha_entrega) : ''}</div>
      <div class="ped-r">${esc(p.resumen || '')}</div>
      <div class="ped-b"><span class="sp"></span><b>${money(p.total)}</b>${p.estado !== 'CANCELADO' ? (p.saldo > 0.009 ? `<span class="neg chico">debe ${money0(p.saldo)}</span>` : '<span class="pos chico">pagado</span>') : ''}</div></div>`).join('')}</div>`
      : `<div class="card vacio-g">${ico('pedido')}<p>${PED_FILTRO === 'abiertos' ? 'No hay pedidos pendientes.' : 'No hay pedidos.'}</p></div>`;
  };
  pintar();
  $('#pfQ').oninput = e => pintar(e.target.value.trim());
  $('#pfE').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { PED_FILTRO = b.dataset.v; ir('pedidos'); } };
  $('#pfL').onclick = e => { const c = e.target.closest('[data-p]'); if (c) ir('pedido', c.dataset.p); };
  $('#peN').onclick = () => ir('pedidoEditar', 'nuevo');
};

/* ---------------------------------------------------------------- detalle de un pedido */
P.pedido = async (main, id) => {
  const p = await api('/api/pedidos/' + id);
  if (p.tipo === 'APARTADO') return verApartado(main, p);
  const abierto = !['ENTREGADO', 'CANCELADO'].includes(p.estado);
  const sig = { NUEVO: 'PREPARANDO', PREPARANDO: 'LISTO', LISTO: p.entrega === 'ENVIO' ? 'ENVIADO' : 'ENTREGADO', ENVIADO: 'ENTREGADO' }[p.estado];
  const txtSig = { PREPARANDO: 'Empezar a preparar', LISTO: 'Marcar listo', ENVIADO: 'Marcar enviado', ENTREGADO: 'Marcar entregado' }[sig];
  const msj = { LISTO: `¡Hola ${(p.cliente || '').split(' ')[0]}! Tu pedido #${p.id} ya está listo${p.entrega === 'ENVIO' ? ' para enviar' : ' para retirar'}.${p.saldo > 0.009 ? ' Queda un saldo de ' + money(p.saldo) + '.' : ''} ¡Gracias!`,
    ENVIADO: `¡Hola ${(p.cliente || '').split(' ')[0]}! Tu pedido #${p.id} ya salió${p.transporte ? ' por ' + p.transporte : ''}.${p.seguimiento ? ' Seguimiento: ' + p.seguimiento : ''} ¡Gracias por tu compra!` }[p.estado] ||
    `¡Hola ${(p.cliente || '').split(' ')[0]}! Te escribo por tu pedido #${p.id} en ${CFG().nombre_consultorio}.`;
  main.innerHTML = cabecera('pedido', `Pedido #${p.id} · ${p.cliente || ''}`, `${CANAL[p.canal] || p.canal} · cargado el ${dmy(p.fecha)} por ${p.usuario}`,
    `<button class="btn" id="pdV">${ico('izq')} Pedidos</button><button class="btn" id="pdImp">${ico('print')} Imprimir</button>
     ${abierto ? `<button class="btn" id="pdEd">${ico('lapiz')} Modificar</button>` : ''}`) +
    `<div class="ped-estado">${['NUEVO', 'PREPARANDO', 'LISTO', ...(p.entrega === 'ENVIO' ? ['ENVIADO'] : []), 'ENTREGADO'].map(e => `<div class="${e === p.estado ? 'act' : ''} ${ESTADOS_ORD.indexOf(e) < ESTADOS_ORD.indexOf(p.estado) && p.estado !== 'CANCELADO' ? 'hecho' : ''}">${EST_PED[e][0]}</div>`).join('')}
      ${p.estado === 'CANCELADO' ? `<div class="act canc">Cancelado: ${esc(p.cancelado_motivo)}</div>` : ''}</div>
    <div class="cols2"><div>
      <div class="card"><h3>${ico('lista')} Productos</h3>${p.items.map(i => `<div class="pit">${imgProd(i.foto, 'pi-img')}<div style="flex:1"><b>${num(i.cantidad)} × ${esc(i.descripcion)}</b>
</div>
          <div class="r"><b>${money0(i.total)}</b><div class="muted chico">${money0(i.precio)} c/u</div></div></div>`).join('')}
        <table class="t comp" style="margin-top:8px"><tbody>${p.descuento ? `<tr><td>Descuento</td><td class="r">-${money(p.descuento)}</td></tr>` : ''}
          ${p.entrega === 'ENVIO' ? `<tr><td>Envío</td><td class="r">${money(p.envio)}</td></tr>` : ''}<tr><td><b>Total</b></td><td class="r"><b>${money(p.total)}</b></td></tr></tbody></table>
        ${p.notas ? `<div class="info">${ico('info')} <span>${esc(p.notas)}</span></div>` : ''}</div>
    </div><div>
      <div class="card pago-card ${p.saldo > 0.009 ? 'debe' : 'ok'}"><small>${p.saldo > 0.009 ? 'Debe' : 'Pagado'}</small><b>${money(p.saldo > 0.009 ? p.saldo : p.pagado)}</b>
        <div class="muted chico">Pagó ${money(p.pagado)} de ${money(p.total)}</div>
        ${p.estado !== 'CANCELADO' && p.saldo > 0.009 ? `<button class="btn verde" id="pdCob">${ico('peso')} Registrar pago</button>` : ''}
        ${p.pagos.length ? `<table class="t comp" style="margin-top:8px"><tbody>${p.pagos.map(g => `<tr class="${g.estado === 'ANULADO' ? 'anulado' : ''}"><td class="chico">${dmy(g.fecha)}</td><td>${esc(g.concepto)} · ${MEDIOS_TXT[g.medio] || g.medio}</td>
          <td class="r">${money0(g.monto)}</td><td>${g.estado === 'ACTIVO' && puede('anular') ? `<button class="ab" data-ap="${g.id}" style="color:var(--rojo)" data-tip="Anular pago">${ico('x')}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}</div>
      <div class="card"><h3>${ico('user')} Cliente y entrega</h3><div style="line-height:1.7"><b>${esc(p.cliente)}</b>${p.telefono ? ' · ' + esc(p.telefono) : ''}${p.instagram ? ' · @' + esc(p.instagram) : ''}<br>
        ${p.entrega === 'ENVIO' ? `<b>Envío</b> a ${esc(p.direccion || p.cli_direccion || 'falta la dirección')}${p.localidad && !(p.direccion || '').includes(p.localidad) ? ', ' + esc(p.localidad) : ''}${p.transporte ? ' · ' + esc(p.transporte) : ''}${p.seguimiento ? `<br>Seguimiento: <b>${esc(p.seguimiento)}</b>` : ''}` : '<b>Retira en el local</b>'}
        ${p.fecha_entrega ? `<br>Entrega: ${fechaEntregaTxt(p.fecha_entrega)}` : ''}</div>
        <div class="inl" style="margin-top:10px">${p.telefono ? `<button class="btn" id="pdWa">${ico('wa')} Avisar por WhatsApp</button>` : ''}${p.entrega === 'ENVIO' ? `<button class="btn" id="pdEt">${ico('print')} Etiqueta de envío</button>` : ''}</div></div>
      ${abierto ? `<div class="card"><h3>${ico('check')} Estado</h3><div class="inl">${sig ? `<button class="btn pri grande" id="pdSig">${txtSig}</button>` : ''}
        ${puede('anular') ? `<button class="btn rojo" id="pdCan">${ico('xc')} Cancelar pedido</button>` : ''}</div></div>`
        : esAdmin() ? `<div class="card"><button class="btn" id="pdReab">Volver a abrir el pedido</button></div>` : ''}
    </div></div>`;
  $('#pdV').onclick = () => ir('pedidos');
  $('#pdImp').onclick = () => { if (p.entrega !== 'ENVIO') return window.open(`/pedido/${p.id}/imprimir`, '_blank');
    const m = modal('Imprimir', `<div class="medios-b"><button data-h="comprobante">Comprobante para el cliente<small>con precios y saldo</small></button><button data-h="etiqueta">Etiqueta de envío</button></div>`, '<button class="btn" data-cerrar>Cerrar</button>', '', 'print');
    m.onclick = e => { const b = e.target.closest('[data-h]'); if (b) { window.open(`/pedido/${p.id}/imprimir?hoja=${b.dataset.h}`, '_blank'); m.cerrar(); } }; };
  if ($('#pdEt')) $('#pdEt').onclick = () => window.open(`/pedido/${p.id}/imprimir?hoja=etiqueta`, '_blank');
  if ($('#pdWa')) $('#pdWa').onclick = () => abrirWA(waLink(p.telefono, msj));
  if ($('#pdEd')) $('#pdEd').onclick = () => ir('pedidoEditar', p.id);
  if ($('#pdCob')) $('#pdCob').onclick = async () => { const pagos = await elegirPago(p.saldo, { titulo: 'Pago del pedido #' + p.id, parcial: true, sub: 'Puede pagar todo o una parte', cliente: await clienteConSaldo(p.cliente_id) });
    if (!pagos) return; try { const r = await api(`/api/pedidos/${p.id}/pagos`, { pagos }); toast(r.saldo > 0.009 ? 'Pago registrado. Debe ' + money(r.saldo) : 'Pedido pagado'); recargar(); } catch (x) { fallo(x); } };
  const estado = async (est, extra = {}) => { try { await api(`/api/pedidos/${p.id}/estado`, { estado: est, ...extra }); toast(EST_PED[est][0]); recargar(); }
    catch (x) { if (/debe/i.test(x.message) && est === 'ENTREGADO' && await confirmar(esc(x.message) + '<br>¿Entregarlo igual?', 'Entregar igual', false)) return estado(est, { ...extra, forzar: 1 }); fallo(x); } };
  if ($('#pdSig')) $('#pdSig').onclick = async () => {
    if (sig === 'ENVIADO') { const m = modal('Pedido enviado', `<div class="g2"><div><label>Transporte</label><input id="enT" value="${esc(p.transporte || '')}" placeholder="Correo, Andreani, moto…"></div>
        <div><label>N° de seguimiento</label><input id="enS" value="${esc(p.seguimiento || '')}"></div></div>`, `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="enOk">Marcar enviado</button>`);
      return $('#enOk', m).onclick = async () => { if ($('#enT', m).value !== (p.transporte || '')) await api('/api/pedidos', { ...pedidoParaGuardar(p), transporte: $('#enT', m).value }).catch(() => {});
        m.cerrar(); estado('ENVIADO', { seguimiento: $('#enS', m).value }); }; }
    estado(sig);
  };
  if ($('#pdCan')) $('#pdCan').onclick = () => cancelarPedido(p);
  if ($('#pdReab')) $('#pdReab').onclick = () => estado('NUEVO');
  main.onclick = async e => {
    const ap = e.target.closest('[data-ap]'); if (ap) { const mot = await pedirMotivo('Anular pago', 'El pago deja de contar (queda registrado).'); if (mot) { try { await api(`/api/pagos/${ap.dataset.ap}/anular`, { motivo: mot }); recargar(); } catch (x) { fallo(x); } } }
    const b = e.target.closest('[data-big]'); if (b) window.open(fotoUrl(b.dataset.big, false), '_blank');
  };
};
async function clienteConSaldo(id) { if (!id) return null; try { return await api('/api/clientes/' + id); } catch (e) { return null; } }
function cancelarPedido(p) {
  const ap = p.tipo === 'APARTADO', real = p.pagos.filter(g => g.estado === 'ACTIVO' && !['CUENTA', 'SALDO'].includes(g.medio)).reduce((a, g) => a + g.monto, 0);
  const m = modal(ap ? 'Cancelar apartado' : 'Cancelar pedido', `<p style="margin-top:0">${ap ? 'Las prendas vuelven al stock para vender.' : 'Vuelve el stock de los productos.'}</p><label>Motivo</label>
    <input id="caM" placeholder="${ap ? 'Ej. no vino a buscarla' : 'Ej. el cliente no respondió'}">
    ${p.pagado > 0.009 ? `<label style="margin-top:12px">¿Qué pasa con lo que dejó (${money(p.pagado)})?</label><div class="pago-op" id="caS" style="flex-wrap:wrap">
      <button type="button" data-v="queda" class="act">Se la queda el local</button><button type="button" data-v="favor">Le queda a favor${real < p.pagado - 0.009 ? '' : ''}</button><button type="button" data-v="devolver">Se la devolví</button></div>
      <div class="ayuda" id="caAy"></div>` : ''}`,
    `<button class="btn" data-cerrar>Volver</button><button class="btn rojo" id="caOk">${ap ? 'Cancelar apartado' : 'Cancelar pedido'}</button>`, '', 'xc');
  let sena = 'queda';
  const ay = { queda: 'La seña queda como ingreso del local.', favor: 'La plata que dejó le queda como saldo a favor para otra compra (Clientes > Cuenta corriente).', devolver: 'Los pagos se anulan (dejan de contar en la caja).' };
  if ($('#caAy', m)) $('#caAy', m).textContent = ay.queda;
  if ($('#caS', m)) $('#caS', m).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; sena = b.dataset.v; $$('#caS button', m).forEach(x => x.classList.toggle('act', x === b)); $('#caAy', m).textContent = ay[sena]; };
  $('#caOk', m).onclick = async () => { try { await api(`/api/pedidos/${p.id}/estado`, { estado: 'CANCELADO', motivo: $('#caM', m).value, sena }); m.cerrar(); toast(ap ? 'Apartado cancelado' : 'Pedido cancelado'); recargar(); } catch (x) { fallo(x); } };
}
const ESTADOS_ORD = ['NUEVO', 'PREPARANDO', 'LISTO', 'ENVIADO', 'ENTREGADO'];
const pedidoParaGuardar = p => ({ id: p.id, cliente_id: p.cliente_id, canal: p.canal, entrega: p.entrega, direccion: p.direccion, envio: p.envio, transporte: p.transporte,
  fecha_entrega: p.fecha_entrega, descuento: p.descuento, notas: p.notas, tipo: p.tipo, items: p.items.map(i => ({ variante_id: i.variante_id, descripcion: i.descripcion, cantidad: i.cantidad, precio: i.precio })) });

/* ---------------------------------------------------------------- cargar / modificar un pedido */
P.pedidoEditar = async (main, id) => {
  const nuevo = id === 'nuevo' || id === 'apartado' || !id;
  const [prods, p] = await Promise.all([api('/api/productos'), nuevo ? null : api('/api/pedidos/' + id)]);
  const ap = id === 'apartado' || (p && p.tipo === 'APARTADO');
  const nom = ap ? 'apartado' : 'pedido';
  const opts = prods.flatMap(pr => pr.variantes.filter(v => v.activo).map(v => ({ id: v.id, t: pr.nombre + (v.nombre ? ' · ' + v.nombre : ''), precio: v.precio_final, stock: v.stock, foto: v.foto || pr.foto })));
  let cli = p ? { id: p.cliente_id, nombre: p.cliente, telefono: p.telefono, instagram: p.instagram, direccion: p.cli_direccion, localidad: p.localidad } : null;
  if (nuevo && PED_CLIENTE) { cli = PED_CLIENTE; PED_CLIENTE = null; }
  let items = p ? p.items.map(i => ({ ...i })) : [];
  const diasAp = +(CFG().dias_apartado || 15);
  main.innerHTML = cabecera(ap ? 'percha' : 'pedido', nuevo ? (ap ? 'Apartar prendas' : 'Nuevo pedido') : `Modificar ${nom} #${p.id}`, ap ? 'Le guardás las prendas con una seña hasta una fecha' : 'De Instagram, WhatsApp o un encargo en el local',
    `<button class="btn" id="neV">${ico('izq')} Volver</button><button class="btn verde grande" id="neOk">${ico('check')} Guardar ${nom}</button>`) +
    `<div class="cols2"><div>
      <div class="card"><h3>${ico('user')} Cliente</h3><div id="neCli"></div></div>
      <div class="card"><h3>${ico('lista')} Prendas</h3>
        <div class="pos-bus"><span>${ico('lupa')}</span><input id="neQ" placeholder="Buscar prenda (o pasar el código) para agregar" list="neDL" autocomplete="off"></div>
        <datalist id="neDL">${opts.map(o => `<option value="${esc(o.t)}">`).join('')}</datalist>
        <button class="btn chico" id="neCurva" style="margin-top:8px">${ico('ropa')} Elegir por talles (curva)</button>
        <div id="neL" style="margin-top:8px"></div>
        <button class="btn link chico" id="neLibre">${ico('plus')} Agregar otro concepto (ej. arreglo de ruedo, bolsa de regalo)</button></div>
    </div><div>
      <div class="card"><h3>${ico(ap ? 'percha' : 'pedido')} ${ap ? 'Apartado' : 'Entrega'}</h3><div class="g">
        ${ap ? '' : `<div><label>Vino por</label><select id="neCanal">${Object.entries(CANAL).map(([k, v]) => `<option value="${k}" ${k === (p ? p.canal : 'INSTAGRAM') ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`}
        <div><label>${ap ? 'Se la guardo hasta' : 'Fecha de entrega'}</label><input type="date" id="neFE" value="${esc(p ? p.fecha_entrega : ap ? sumarDias(hoy(), diasAp) : '')}"></div>
        ${ap || CFG().usa_envios === '0' ? '' : `<div class="full"><div class="seg" id="neEnt"><button data-v="RETIRO" class="${!p || p.entrega === 'RETIRO' ? 'act' : ''}">Retira en el local</button><button data-v="ENVIO" class="${p && p.entrega === 'ENVIO' ? 'act' : ''}">Envío</button></div></div>
        <div class="full env"><label>Dirección de envío</label><input id="neDir" value="${esc(p ? p.direccion : '')}"></div>
        <div class="env"><label>Transporte</label><input id="neTr" value="${esc(p ? p.transporte : '')}" placeholder="Correo, Andreani, moto…"></div>
        <div class="env"><label>Costo del envío</label>${campoMonto('id="neEnv"', p ? p.envio : '')}</div>`}
        <div><label>Descuento</label><div class="inl" style="flex-wrap:nowrap;gap:6px"><input id="neDesc" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(fmtIn(p ? p.descuento : ''))}" style="max-width:120px">
          <div class="seg chico" id="neDT"><button data-t="%" class="${p && p.descuento ? '' : 'act'}">%</button><button data-t="$" class="${p && p.descuento ? 'act' : ''}">$</button></div></div></div>
        <div class="full"><label>Notas</label><textarea id="neNot">${esc(p ? p.notas : '')}</textarea></div></div></div>
      <div class="card"><div class="ne-tot"><span>Total</span><b id="neT">$ 0</b></div>
        ${nuevo ? `<label class="chk" style="margin-top:10px"><input type="checkbox" id="neSena" ${ap ? 'checked' : ''}> ${ap ? 'Deja una seña' : 'Ya dejó una seña o pagó'}</label><div class="ayuda" id="neSenaAy"></div>` : `<div class="muted chico">Los pagos se registran desde el ${nom}.</div>`}</div>
    </div></div>`;
  const pintarCli = () => {
    $('#neCli').innerHTML = cli ? `<div class="inl" style="justify-content:space-between"><div><b>${esc(cli.nombre)}</b><div class="muted chico">${esc([cli.telefono, cli.instagram && '@' + cli.instagram, cli.localidad].filter(Boolean).join(' · '))}</div></div>
      <button class="btn chico" id="neCC">Cambiar</button></div>` : `<button class="btn pri" id="neCC">${ico('user')} Elegir o cargar cliente</button>`;
    $('#neCC').onclick = () => elegirCliente(c => { cli = c; if ($('#neDir') && !$('#neDir').value && c.direccion) $('#neDir').value = [c.direccion, c.localidad].filter(Boolean).join(', '); pintarCli(); });
  };
  const entrega = () => ap || !$('#neEnt') ? (p && !ap ? p.entrega : 'RETIRO') : $('#neEnt .act').dataset.v;
  const descTipo = () => ($('#neDT .act') || {}).dataset ? $('#neDT .act').dataset.t : '$';
  const subItems = () => items.reduce((a, i) => a + (aNum(i.cantidad) || 0) * (aNum(i.precio) || 0), 0);
  const descPesos = () => { const d = aNum($('#neDesc').value) || 0; return descTipo() === '%' ? Math.round(subItems() * d) / 100 : d; };
  const total = () => Math.max(0, subItems() - descPesos() + (entrega() === 'ENVIO' ? aNum($('#neEnv').value) || 0 : 0));
  const pct = +(CFG().sena_porcentaje || 30);
  const pintarTot = () => { $('#neT').textContent = money(total()); if ($('#neSenaAy')) $('#neSenaAy').textContent = total() ? `Seña sugerida (${pct}%): ${money(Math.round(total() * pct / 100))}` : ''; };
  const pintarItems = () => {
    $('#neL').innerHTML = items.map((i, k) => `<div class="ne-it"><div class="ne-a">${i.variante_id ? imgProd((opts.find(o => o.id === i.variante_id) || {}).foto || i.foto, 'pi-img') : `<div class="pi-img sinfoto">${ico('lapiz')}</div>`}
        <div style="flex:1;min-width:0">${i.variante_id ? `<b>${esc(i.descripcion)}</b>${(opts.find(o => o.id === i.variante_id) || {}).stock <= 0 ? ' <span class="neg chico">sin stock</span>' : ''}` : `<input data-k="descripcion" data-i="${k}" value="${esc(i.descripcion)}" placeholder="Concepto">`}</div>
        <button class="ab" data-x="${k}" style="color:var(--rojo)">${ico('x')}</button></div>
      <div class="ne-b"><div><label>Cant.</label><input data-k="cantidad" data-i="${k}" inputmode="decimal" value="${esc(fmtIn(i.cantidad))}"></div>
        <div><label>Precio c/u</label><input data-k="precio" data-i="${k}" class="monto" inputmode="decimal" value="${esc(fmtIn(i.precio))}"></div></div></div>`).join('')
      || '<div class="muted" style="padding:10px 0">Buscá arriba las prendas.</div>';
    $$('#neL [data-k]').forEach(x => x.oninput = () => { items[+x.dataset.i][x.dataset.k] = x.value; pintarTot(); });
    $$('#neL [data-x]').forEach(x => x.onclick = () => { items.splice(+x.dataset.x, 1); pintarItems(); });
    pintarTot();
  };
  const agregar = (o, n = 1) => { const ya = items.find(i => i.variante_id === o.id); if (ya) ya.cantidad = (aNum(ya.cantidad) || 0) + n; else items.push({ variante_id: o.id, descripcion: o.t, cantidad: n, precio: o.precio }); pintarItems(); };
  $('#neCurva').onclick = () => elegirProductoCurva(prods, (d, n) => { const o = opts.find(x => x.id === d.id); if (o) agregar(o, n); });
  $('#neDT').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; $$('#neDT button').forEach(x => x.classList.toggle('act', x === b)); pintarTot(); };
  $('#neQ').addEventListener('change', () => { const o = opts.find(x => x.t === $('#neQ').value); if (o) { agregar(o); $('#neQ').value = ''; } });
  $('#neQ').addEventListener('keydown', async e => { if (e.key !== 'Enter') return; e.preventDefault(); const t = $('#neQ').value.trim(); if (!t) return;
    const o = opts.find(x => x.t === t) || (await api('/api/buscar?q=' + encodeURIComponent(t))).resultados.map(r => opts.find(x => x.id === r.id)).filter(Boolean)[0];
    if (o) { agregar(o); $('#neQ').value = ''; } else toast('No encontré esa prenda', 'err'); });
  $('#neLibre').onclick = () => { items.push({ variante_id: null, descripcion: 'Arreglo', cantidad: 1, precio: '' }); pintarItems(); };
  const pintarEnt = () => $$('.env').forEach(x => x.style.display = entrega() === 'ENVIO' ? '' : 'none');
  if ($('#neEnt')) $('#neEnt').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; $$('#neEnt button').forEach(x => x.classList.toggle('act', x === b)); pintarEnt(); pintarTot(); };
  ['#neEnv', '#neDesc'].forEach(s => $(s) && $(s).addEventListener('input', pintarTot));
  pintarCli(); pintarItems(); pintarEnt();
  $('#neV').onclick = () => nuevo ? ir(ap ? 'apartados' : 'pedidos') : ir('pedido', p.id);
  $('#neOk').onclick = async () => {
    if (!cli) return toast('Elegí o cargá el cliente', 'err');
    if (!items.length) return toast('Agregá al menos una prenda', 'err');
    let pagos = [];
    if (nuevo && $('#neSena').checked) {
      pagos = await elegirPago(total(), { titulo: ap ? 'Seña del apartado' : 'Seña / pago del pedido', parcial: true, sub: `Seña sugerida: ${money(Math.round(total() * pct / 100))}`, cliente: await clienteConSaldo(cli.id) });
      if (!pagos) return;
    }
    const d = { id: nuevo ? undefined : p.id, tipo: ap ? 'APARTADO' : 'PEDIDO', cliente_id: cli.id, canal: ap ? 'LOCAL' : $('#neCanal').value, entrega: entrega(),
      direccion: ap ? '' : $('#neDir').value, transporte: ap ? '' : $('#neTr').value, envio: ap ? 0 : $('#neEnv').value,
      fecha_entrega: $('#neFE').value, descuento: $('#neDesc').value, descuento_tipo: descTipo(), notas: $('#neNot').value, pagos,
      items: items.map(i => ({ variante_id: i.variante_id, descripcion: i.descripcion, cantidad: i.cantidad, precio: i.precio })) };
    try { const r = await api('/api/pedidos', d); toast(nuevo ? `${ap ? 'Apartado' : 'Pedido'} #${r.id} cargado` : 'Guardado'); ir('pedido', r.id); } catch (x) { fallo(x); }
  };
};

/* ---------------------------------------------------------------- APARTADOS: prendas guardadas con seña */
let AP_FILTRO = 'abiertos';
P.apartados = async (main) => {
  const l = await api('/api/pedidos?tipo=APARTADO&estado=' + AP_FILTRO);
  const venc = l.filter(p => p.vencido).length;
  main.innerHTML = cabecera('percha', 'Apartados', 'Prendas que le guardás a un cliente con una seña', puede('pedidos') ? `<button class="btn pri" id="apN">${ico('plus')} Apartar prendas</button>` : '') +
    `<div class="card filtros"><div class="seg" id="apE">${[['abiertos', 'Guardados'], ['ENTREGADO', 'Retirados'], ['CANCELADO', 'Cancelados'], ['todos', 'Todos']].map(([k, t]) =>
      `<button data-v="${k}" class="${AP_FILTRO === k ? 'act' : ''}">${t}</button>`).join('')}</div>
      <div class="pos-bus"><span>${ico('lupa')}</span><input id="apQ" placeholder="Buscar cliente o N°"></div></div>
    ${AP_FILTRO === 'abiertos' && l.length ? `<div class="kpis"><div class="kpi" style="--c:var(--pri)"><small>Guardados</small><b>${l.length}</b></div>
      <div class="kpi" style="--c:var(--rojo)"><small>Vencidos</small><b>${venc}</b><div class="det">ya pasó la fecha</div></div>
      <div class="kpi" style="--c:var(--verde)"><small>Señas cobradas</small><b>${money0(l.reduce((a, p) => a + p.pagado, 0))}</b></div>
      <div class="kpi" style="--c:var(--naranja)"><small>Falta cobrar</small><b>${money0(l.reduce((a, p) => a + p.saldo, 0))}</b></div></div>` : ''}
    <div id="apL"></div>`;
  const pintar = q => { q = (q || '').toLowerCase();
    const f = l.filter(p => !q || [p.cliente, p.telefono, String(p.id)].join(' ').toLowerCase().includes(q.replace(/^#/, '')));
    $('#apL').innerHTML = f.length ? `<div class="ped-l">${f.map(p => `<div class="card ped ${p.vencido ? 'atr' : ''}" data-p="${p.id}">
      <div class="ped-a"><b>#${p.id} · ${esc(p.cliente || '')}</b>${p.estado === 'ENTREGADO' ? '<span class="pill gris">Retiró</span>' : p.estado === 'CANCELADO' ? '<span class="pill rojo">Cancelado</span>' : p.vencido ? '<span class="pill rojo">Vencido</span>' : '<span class="pill rosa">Guardado</span>'}</div>
      <div class="muted chico">${p.estado === 'ENTREGADO' || p.estado === 'CANCELADO' ? 'Apartado el ' + dmy(p.fecha) : `Hasta el ${dmy(p.fecha_entrega)} · ${fechaEntregaTxt(p.fecha_entrega)}`}</div>
      <div class="ped-r">${esc(p.resumen || '')}</div>
      <div class="ped-b"><span class="chico">Seña ${money0(p.pagado)}</span><span class="sp"></span><b>${money(p.total)}</b>${p.estado !== 'CANCELADO' ? (p.saldo > 0.009 ? `<span class="neg chico">falta ${money0(p.saldo)}</span>` : '<span class="pos chico">pagado</span>') : ''}</div></div>`).join('')}</div>`
      : `<div class="card vacio-g">${ico('percha')}<p>${AP_FILTRO === 'abiertos' ? 'No hay prendas apartadas.' : 'No hay apartados.'}</p></div>`; };
  pintar();
  $('#apQ').oninput = e => pintar(e.target.value.trim());
  $('#apE').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { AP_FILTRO = b.dataset.v; ir('apartados'); } };
  $('#apL').onclick = e => { const c = e.target.closest('[data-p]'); if (c) ir('pedido', c.dataset.p); };
  if ($('#apN')) $('#apN').onclick = () => ir('pedidoEditar', 'apartado');
};

function verApartado(main, p) {
  const abierto = !['ENTREGADO', 'CANCELADO'].includes(p.estado);
  const nombre = (p.cliente || '').split(' ')[0];
  const msj = p.vencido ? `¡Hola ${nombre}! Te escribo de ${CFG().nombre_consultorio}: la prenda que apartaste (#${p.id}) estaba guardada hasta el ${dmy(p.fecha_entrega)}. ¿La pasás a buscar?${p.saldo > 0.009 ? ' Queda un saldo de ' + money(p.saldo) + '.' : ''}`
    : `¡Hola ${nombre}! Te recuerdo que tenés apartado en ${CFG().nombre_consultorio} (#${p.id}) hasta el ${dmy(p.fecha_entrega)}.${p.saldo > 0.009 ? ' Saldo: ' + money(p.saldo) + '.' : ''} ¡Te esperamos!`;
  main.innerHTML = cabecera('percha', `Apartado #${p.id} · ${p.cliente || ''}`, `Cargado el ${dmy(p.fecha)} por ${p.usuario}`,
    `<button class="btn" id="avV">${ico('izq')} Apartados</button><button class="btn" id="avI">${ico('print')} Comprobante</button>${abierto ? `<button class="btn" id="avE">${ico('lapiz')} Modificar</button>` : ''}`) +
    `<div class="cols2"><div><div class="card"><h3>${ico('lista')} Prendas guardadas</h3>${p.items.map(i => `<div class="pit">${imgProd(i.foto, 'pi-img')}<div style="flex:1"><b>${num(i.cantidad)} × ${esc(i.descripcion)}</b></div>
        <div class="r"><b>${money0(i.total)}</b></div></div>`).join('')}
      <table class="t comp" style="margin-top:8px"><tbody>${p.descuento ? `<tr><td>Descuento</td><td class="r">-${money(p.descuento)}</td></tr>` : ''}<tr><td><b>Total</b></td><td class="r"><b>${money(p.total)}</b></td></tr></tbody></table>
      ${p.notas ? `<div class="info">${ico('info')} <span>${esc(p.notas)}</span></div>` : ''}</div>
      <div class="card"><h3>${ico('reloj')} Se guarda hasta</h3><div style="font-size:18px">${dmy(p.fecha_entrega)} · ${fechaEntregaTxt(p.fecha_entrega)}</div>
        ${p.estado === 'ENTREGADO' ? `<div class="pill gris" style="margin-top:8px">Retiró el ${dmy(p.entregado)}</div>` : p.estado === 'CANCELADO' ? `<div class="neg" style="margin-top:8px">Cancelado: ${esc(p.cancelado_motivo)}</div>` : ''}
        ${p.telefono ? `<div style="margin-top:10px"><button class="btn" id="avWa">${ico('wa')} ${p.vencido ? 'Avisarle que venció' : 'Recordarle por WhatsApp'}</button></div>` : ''}</div></div>
    <div><div class="card pago-card ${p.saldo > 0.009 ? 'debe' : 'ok'}"><small>${p.saldo > 0.009 ? 'Falta pagar' : 'Pagado'}</small><b>${money(p.saldo > 0.009 ? p.saldo : p.pagado)}</b>
        <div class="muted chico">Dejó ${money(p.pagado)} de ${money(p.total)}</div>
        ${p.estado !== 'CANCELADO' && p.saldo > 0.009 ? `<button class="btn verde" id="avCob">${ico('peso')} Registrar pago</button>` : ''}
        ${p.pagos.length ? `<table class="t comp" style="margin-top:8px"><tbody>${p.pagos.map(g => `<tr class="${g.estado === 'ANULADO' ? 'anulado' : ''}"><td class="chico">${dmy(g.fecha)}</td><td>${esc(g.concepto)} · ${MEDIOS_TXT[g.medio] || g.medio}</td>
          <td class="r">${money0(g.monto)}</td><td>${g.estado === 'ACTIVO' && puede('anular') ? `<button class="ab" data-ap="${g.id}" style="color:var(--rojo)" data-tip="Anular pago">${ico('x')}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}</div>
      ${abierto ? `<div class="card"><h3>${ico('check')} ¿Qué pasó?</h3><div class="inl"><button class="btn verde grande" id="avRet">${ico('check')} La retiró</button>
        <button class="btn" id="avExt">${ico('reloj')} Guardar más días</button>${puede('anular') ? `<button class="btn rojo" id="avCan">${ico('xc')} No la va a llevar</button>` : ''}</div></div>`
        : esAdmin() ? `<div class="card"><button class="btn" id="avReab">Volver a apartar</button></div>` : ''}
    </div></div>`;
  $('#avV').onclick = () => ir('apartados');
  $('#avI').onclick = () => window.open(`/pedido/${p.id}/imprimir?ancho=80`, '_blank');
  if ($('#avE')) $('#avE').onclick = () => ir('pedidoEditar', p.id);
  if ($('#avWa')) $('#avWa').onclick = () => abrirWA(waLink(p.telefono, msj));
  const cobrar = async () => { const pagos = await elegirPago(p.saldo, { titulo: 'Pago del apartado #' + p.id, parcial: true, sub: 'Puede pagar todo o una parte', cliente: await clienteConSaldo(p.cliente_id) });
    if (!pagos) return null; const r = await api(`/api/pedidos/${p.id}/pagos`, { pagos }); return r.saldo; };
  if ($('#avCob')) $('#avCob').onclick = async () => { try { const s = await cobrar(); if (s !== null) { toast(s > 0.009 ? 'Pago registrado. Falta ' + money(s) : 'Apartado pagado'); recargar(); } } catch (x) { fallo(x); } };
  if ($('#avRet')) $('#avRet').onclick = async () => { try {
      if (p.saldo > 0.009) { const s = await cobrar(); if (s === null) return; if (s > 0.009 && !await confirmar(`Todavía falta ${money(s)}. ¿Se la lleva igual?`, 'Se la lleva igual', false)) return recargar(); }
      await api(`/api/pedidos/${p.id}/estado`, { estado: 'ENTREGADO', forzar: 1 }); toast('¡Listo! Retiró el apartado'); recargar(); } catch (x) { fallo(x); } };
  if ($('#avExt')) $('#avExt').onclick = () => { const m = modal('Guardar más días', `<label>Se la guardo hasta</label><input type="date" id="exF" value="${sumarDias(p.fecha_entrega > hoy() ? p.fecha_entrega : hoy(), 7)}">`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="exOk">Guardar</button>`, '', 'reloj');
    $('#exOk', m).onclick = async () => { try { await api('/api/pedidos', { ...pedidoParaGuardar(p), fecha_entrega: $('#exF', m).value }); m.cerrar(); toast('Listo'); recargar(); } catch (x) { fallo(x); } }; };
  if ($('#avCan')) $('#avCan').onclick = () => cancelarPedido(p);
  if ($('#avReab')) $('#avReab').onclick = async () => { try { await api(`/api/pedidos/${p.id}/estado`, { estado: 'NUEVO' }); recargar(); } catch (x) { fallo(x); } };
  main.onclick = async e => { const a = e.target.closest('[data-ap]'); if (a) { const mot = await pedirMotivo('Anular pago', 'El pago deja de contar (queda registrado).'); if (mot) { try { await api(`/api/pagos/${a.dataset.ap}/anular`, { motivo: mot }); recargar(); } catch (x) { fallo(x); } } } };
}

/* ---------------------------------------------------------------- CLIENTES */
P.clientes = async (main) => {
  const l = await api('/api/clientes');
  main.innerHTML = cabecera('users', 'Clientes', `${l.length} clientes`, `<button class="btn" id="clCsv">${ico('bajar')} Excel</button><button class="btn pri" id="clN">${ico('plus')} Nuevo cliente</button>`) +
    `<div class="card"><div class="pos-bus" style="margin-bottom:8px"><span>${ico('lupa')}</span><input id="clQ" placeholder="Buscar por nombre, teléfono o @instagram"></div><div class="tabla-x" id="clL"></div></div>`;
  const pintar = q => { q = (q || '').toLowerCase().replace(/^@/, '');
    const f = l.filter(c => !q || [c.nombre, c.telefono, c.instagram, c.localidad].join(' ').toLowerCase().includes(q));
    $('#clL').innerHTML = `<table class="t"><thead><tr><th>Cliente</th><th>Contacto</th><th class="ocultar-movil">Localidad</th><th class="r">Compras</th><th class="ocultar-movil">Última</th><th class="r">Cuenta</th></tr></thead><tbody>
      ${f.map(c => `<tr data-c="${c.id}" style="cursor:pointer"><td><b>${esc(c.nombre)}</b></td><td class="chico">${esc(c.telefono)}${c.instagram ? `<div class="muted">@${esc(c.instagram)}</div>` : ''}</td>
        <td class="ocultar-movil">${esc(c.localidad)}</td><td class="r">${c.compras + c.pedidos}</td><td class="ocultar-movil chico">${c.ultima ? dmy(c.ultima) : ''}</td>
        <td class="r">${c.saldo > 0.009 ? `<b class="neg">debe ${money0(c.saldo)}</b>` : c.saldo < -0.009 ? `<b class="pos">a favor ${money0(-c.saldo)}</b>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Sin clientes</td></tr>'}</tbody></table>`; };
  pintar();
  $('#clQ').oninput = e => pintar(e.target.value.trim());
  $('#clN').onclick = () => editarCliente({}, () => ir('clientes'));
  $('#clCsv').onclick = () => bajarCSV('clientes', ['Nombre', 'Teléfono', 'Instagram', 'Dirección', 'Localidad', 'Compras', 'Debe (+) / a favor (-)'], l.map(c => [c.nombre, c.telefono, c.instagram, c.direccion, c.localidad, c.compras + c.pedidos, String(c.saldo).replace('.', ',')]));
  $('#clL').onclick = e => { const r = e.target.closest('[data-c]'); if (r) verCliente(+r.dataset.c); };
};

const TIPO_CTA = { FIADO: 'Compra a cuenta', USO_SALDO: 'Usó saldo a favor', A_FAVOR: 'Saldo a favor', PAGO: 'Pago', AJUSTE: 'Ajuste' };
async function verCliente(id) {
  const c = await api('/api/clientes/' + id);
  const debe = c.saldo > 0.009, favor = c.saldo < -0.009;
  const m = modal(esc(c.nombre), `<div class="muted" style="margin-bottom:8px">${esc([c.telefono, c.instagram && '@' + c.instagram, c.direccion, c.localidad].filter(Boolean).join(' · '))}</div>
    <div class="cuenta-res"><div><small class="muted">Cuenta corriente</small><br><b class="${debe ? 'neg' : favor ? 'pos' : ''}">${debe ? 'Debe ' + money(c.saldo) : favor ? 'Tiene ' + money(-c.saldo) + ' a favor' : 'Al día'}</b></div>
      <div class="inl">${debe && (puede('fiado') || puede('caja')) ? `<button class="btn verde" id="vcCob">${ico('peso')} Cobrar</button>` : ''}${puede('fiado') ? `<button class="btn chico" id="vcAj">${ico('lapiz')} Deuda anterior / ajuste</button>` : ''}</div></div>
    <div class="kpis" style="margin-top:0"><div class="kpi" style="--c:var(--verde)"><small>Compró en total</small><b>${money(c.total_comprado)}</b></div>
      <div class="kpi" style="--c:var(--pri)"><small>Pedidos y apartados</small><b>${c.pedidos.length}</b></div><div class="kpi" style="--c:var(--turquesa)"><small>Compras en el local</small><b>${c.ventas.length}</b></div></div>
    <div class="seg" id="vcT" style="margin-bottom:8px"><button data-v="h" class="act">Compras</button><button data-v="c">Movimientos de la cuenta (${c.cuenta.length})</button></div>
    <div id="vcH"><table class="t comp"><tbody>${[...c.pedidos.map(p => ({ f: p.fecha, t: `${p.tipo === 'APARTADO' ? 'Apartado' : 'Pedido'} #${p.id} · ${p.tipo === 'APARTADO' && p.estado === 'ENTREGADO' ? 'Retiró' : EST_PED[p.estado][0]}`, m: p.total, p: p.id, debe: p.estado !== 'CANCELADO' ? p.total - p.pagado : 0 })),
      ...c.ventas.map(v => ({ f: v.fecha, t: `${v.tipo === 'CAMBIO' ? 'Cambio' : 'Compra en el local'} #${v.id}${v.estado === 'ANULADA' ? ' (anulada)' : ''}`, m: v.total, v: v.id }))].sort((a, b) => b.f.localeCompare(a.f))
      .map(x => `<tr ${x.p ? `data-p="${x.p}" style="cursor:pointer"` : x.v ? `data-v="${x.v}" style="cursor:pointer"` : ''}><td class="chico">${dmy(x.f)}</td><td>${esc(x.t)}${x.debe > 0.009 ? ` <span class="neg chico">debe ${money0(x.debe)}</span>` : ''}</td><td class="r">${money0(x.m)}</td></tr>`).join('') || '<tr><td class="vacio">Sin compras</td></tr>'}</tbody></table></div>
    <div id="vcC" style="display:none"><table class="t comp"><thead><tr><th>Fecha</th><th>Concepto</th><th class="r">Debe</th><th class="r">Haber</th><th class="r">Saldo</th><th></th></tr></thead><tbody>
      ${c.cuenta.map(x => `<tr class="${x.estado === 'ANULADO' ? 'anulado' : ''}"><td class="chico">${dmy(x.fecha)}</td><td>${esc(x.concepto || TIPO_CTA[x.tipo])}<div class="muted chico">${esc(x.usuario)}</div></td>
        <td class="r">${x.importe > 0 ? money0(x.importe) : ''}</td><td class="r">${x.importe < 0 ? money0(-x.importe) : ''}</td><td class="r ${x.saldo > 0.009 ? 'neg' : x.saldo < -0.009 ? 'pos' : ''}">${money0(x.saldo)}</td>
        <td>${x.estado === 'ACTIVO' && puede('fiado') && (x.tipo === 'AJUSTE' || x.tipo === 'PAGO') ? `<button class="ab" data-am="${x.id}" style="color:var(--rojo)" data-tip="Anular">${ico('x')}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Sin movimientos</td></tr>'}</tbody></table>
      <div class="ayuda">Debe = lo que se llevó sin pagar · Haber = lo que pagó o le quedó a favor. Saldo en rojo: debe · en verde: tiene a favor.</div></div>`,
    `${c.telefono ? `<button class="btn" id="vcWa">${ico('wa')} WhatsApp</button>` : ''}${debe ? `<button class="btn" id="vcRes">${ico('print')} Resumen de cuenta</button>` : ''}<button class="btn" id="vcEd">${ico('lapiz')} Modificar</button>${ME && ME.rol === 'ADMIN' ? `<button class="btn" id="vcBorrar" style="color:var(--rojo)">${ico('x')} Borrar definitivamente</button>` : ''}
     ${puede('pedidos') ? `<button class="btn" id="vcAp">${ico('percha')} Apartar</button><button class="btn pri" id="vcPed">${ico('plus')} Nuevo pedido</button>` : ''}`, 'xl', 'user');
  $('#vcT', m).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; $$('#vcT button', m).forEach(x => x.classList.toggle('act', x === b)); $('#vcH', m).style.display = b.dataset.v === 'h' ? '' : 'none'; $('#vcC', m).style.display = b.dataset.v === 'c' ? '' : 'none'; };
  if (debe || favor) { $$('#vcT button', m)[1].click(); }
  const msj = `¡Hola ${c.nombre.split(' ')[0]}! Te escribo de ${CFG().nombre_consultorio}.` + (debe ? ` Te paso el saldo de tu cuenta: ${money(c.saldo)}. ¡Gracias!` : favor ? ` Te recuerdo que tenés ${money(-c.saldo)} a favor para usar cuando quieras.` : '');
  if ($('#vcWa', m)) $('#vcWa', m).onclick = () => abrirWA(waLink(c.telefono, msj));
  $('#vcEd', m).onclick = () => { m.cerrar(); editarCliente(c, () => ir(actual)); };
  if ($('#vcBorrar', m)) $('#vcBorrar', m).onclick = () => Legal.borrar({ url: '/api/clientes/' + c.id + '/borrar-definitivo', nombre: c.nombre,
    que: 'nombre, teléfono, Instagram, email, DNI, dirección y notas', anonimo: 'Cliente borrado', listo: () => { m.cerrar(); toast('Datos del cliente borrados'); ir('clientes'); } });
  if ($('#vcPed', m)) $('#vcPed', m).onclick = () => { m.cerrar(); PED_CLIENTE = c; ir('pedidoEditar', 'nuevo'); };
  if ($('#vcAp', m)) $('#vcAp', m).onclick = () => { m.cerrar(); PED_CLIENTE = c; ir('pedidoEditar', 'apartado'); };
  if ($('#vcRes', m)) $('#vcRes', m).onclick = () => imprimirCuenta(c);
  if ($('#vcCob', m)) $('#vcCob', m).onclick = () => { m.cerrar(); cobrarCuenta(c); };
  if ($('#vcAj', m)) $('#vcAj', m).onclick = () => { m.cerrar(); ajusteCuenta(c); };
  m.onclick = async e => { const r = e.target.closest('[data-p]'); if (r) { m.cerrar(); return ir('pedido', r.dataset.p); }
    const v = e.target.closest('[data-v]'); if (v && v.closest('#vcH')) return window.open(`/comprobante/venta/${v.dataset.v}`, '_blank');
    const am = e.target.closest('[data-am]'); if (am) { const mot = await pedirMotivo('Anular movimiento', 'Deja de contar en la cuenta (queda registrado).'); if (mot) { try { await api(`/api/cuenta-mov/${am.dataset.am}/anular`, { motivo: mot }); m.cerrar(); verCliente(id); } catch (x) { fallo(x); } } } };
}
async function cobrarCuenta(c, luego) {
  const pagos = await elegirPago(Math.max(0, c.saldo), { titulo: 'Cobrar cuenta · ' + c.nombre, parcial: true, sub: 'Puede pagar todo o una parte', sinCliente: true });
  if (!pagos) return;
  try { const r = await apiConfirmando(`/api/clientes/${c.id}/cobrar`, { pagos }); if (!r) return;
    toast(r.saldo > 0.009 ? 'Pago registrado. Debe ' + money(r.saldo) : r.saldo < -0.009 ? 'Pagado. Le quedan ' + money(-r.saldo) + ' a favor' : 'Cuenta saldada');
    if (luego) luego(); else verCliente(c.id); } catch (x) { fallo(x); }
}
function ajusteCuenta(c) {
  const m = modal('Deuda anterior o ajuste · ' + esc(c.nombre), `<p class="muted" style="margin-top:0">Para pasar lo que tenías anotado en el cuaderno, o corregir el saldo.</p>
    <div class="pago-op" id="ajT"><button type="button" data-v="debe" class="act">Debe (deuda anterior)</button><button type="button" data-v="favor">Tiene a favor</button></div>
    <div class="g" style="margin-top:10px"><div><label>Importe</label>${campoMonto('id="ajI"')}</div><div><label>Fecha</label><input type="date" id="ajF" value="${hoy()}"></div>
      <div class="full"><label>Concepto</label><input id="ajC" placeholder="Ej. Cuaderno: lo que debía hasta octubre"></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ajOk">${ico('check')} Guardar</button>`, '', 'cuenta');
  let tipo = 'debe';
  $('#ajT', m).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; tipo = b.dataset.v; $$('#ajT button', m).forEach(x => x.classList.toggle('act', x === b)); };
  $('#ajOk', m).onclick = async () => { try { const r = await api(`/api/clientes/${c.id}/ajuste`, { tipo, importe: $('#ajI', m).value, fecha: $('#ajF', m).value, concepto: $('#ajC', m).value });
    m.cerrar(); toast('Guardado'); verCliente(c.id); } catch (x) { fallo(x); } };
}
function imprimirCuenta(c) {
  const w = window.open('', '_blank');
  const movs = c.cuenta.filter(x => x.estado === 'ACTIVO').slice().reverse();
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Cuenta ${esc(c.nombre)}</title><style>body{font-family:Arial;font-size:13px;margin:20px;max-width:700px}
    td,th{border-bottom:1px solid #ccc;padding:5px;text-align:left}table{border-collapse:collapse;width:100%}.r{text-align:right}h2{margin:0}</style>
    <h2>${esc(CFG().nombre_consultorio)}</h2><p>Resumen de cuenta de <b>${esc(c.nombre)}</b> al ${dmy(hoy())}</p>
    <table><tr><th>Fecha</th><th>Concepto</th><th class="r">Debe</th><th class="r">Haber</th><th class="r">Saldo</th></tr>
    ${movs.map(x => `<tr><td>${dmy(x.fecha)}</td><td>${esc(x.concepto || TIPO_CTA[x.tipo])}</td><td class="r">${x.importe > 0 ? money(x.importe) : ''}</td><td class="r">${x.importe < 0 ? money(-x.importe) : ''}</td><td class="r">${money(x.saldo)}</td></tr>`).join('')}</table>
    <h3 style="text-align:right">${c.saldo > 0 ? 'SALDO A PAGAR' : 'SALDO A FAVOR'}: ${money(Math.abs(c.saldo))}</h3>${pieImpresion()}<script>setTimeout(()=>print(),400)<\/script>`);
  w.document.close();
}

/* ---------------------------------------------------------------- CUENTA CORRIENTE: quién debe y quién tiene saldo a favor */
P.cuentas = async (main) => {
  const l = await api('/api/cuentas');
  const deben = l.filter(x => x.saldo > 0), favor = l.filter(x => x.saldo < 0);
  main.innerHTML = cabecera('cuenta', 'Cuenta corriente y saldos a favor', 'Lo que te deben los clientes (fiado) y lo que tienen a favor por cambios o señas',
    `<button class="btn" id="ctCsv">${ico('bajar')} Excel</button>`) +
    `<div class="kpis"><div class="kpi" style="--c:var(--rojo)"><small>Te deben</small><b>${money(deben.reduce((a, x) => a + x.saldo, 0))}</b><div class="det">${deben.length} cliente${deben.length === 1 ? '' : 's'}</div></div>
      <div class="kpi" style="--c:var(--verde)"><small>Saldos a favor</small><b>${money(-favor.reduce((a, x) => a + x.saldo, 0))}</b><div class="det">${favor.length} cliente${favor.length === 1 ? '' : 's'} (es plata que ya cobraste)</div></div></div>
    <div class="cols2"><div class="card"><h3>${ico('alerta')} Deben</h3><div class="tabla-x"><table class="t comp"><thead><tr><th>Clienta</th><th class="ocultar-movil">Último pago</th><th class="r">Debe</th><th></th></tr></thead><tbody>
      ${deben.map(x => `<tr data-c="${x.id}" style="cursor:pointer"><td><b>${esc(x.nombre)}</b><div class="muted chico">${esc(x.telefono || '')}</div></td><td class="ocultar-movil chico">${x.ultimo_pago ? dmy(x.ultimo_pago) : 'nunca'}</td>
        <td class="r neg"><b>${money(x.saldo)}</b></td><td><div class="acc">${x.telefono ? `<button class="ab wa" data-wa="${x.id}" data-tip="Recordarle por WhatsApp">${ico('wa')}</button>` : ''}
        ${puede('fiado') || puede('caja') ? `<button class="ab verde" data-cob="${x.id}" data-tip="Cobrar">${ico('peso')}</button>` : ''}</div></td></tr>`).join('') || '<tr><td colspan="4" class="vacio">Nadie te debe 🎉</td></tr>'}</tbody></table></div></div>
    <div class="card"><h3>${ico('regalo')} Tienen saldo a favor</h3><table class="t comp"><tbody>
      ${favor.map(x => `<tr data-c="${x.id}" style="cursor:pointer"><td><b>${esc(x.nombre)}</b><div class="muted chico">desde ${dmy(x.ultimo)}</div></td><td class="r pos"><b>${money(-x.saldo)}</b></td></tr>`).join('') || '<tr><td class="vacio">Nadie tiene saldo a favor</td></tr>'}</tbody></table>
      <div class="ayuda">Se usa al cobrar: elegí el cliente y tocá "Saldo a favor".</div></div></div>`;
  main.onclick = async e => {
    const w = e.target.closest('[data-wa]'); if (w) { const x = l.find(c => c.id === +w.dataset.wa); return abrirWA(waLink(x.telefono, `¡Hola ${x.nombre.split(' ')[0]}! Te escribo de ${CFG().nombre_consultorio}. Te paso el saldo de tu cuenta: ${money(x.saldo)}. ¡Gracias!`)); }
    const b = e.target.closest('[data-cob]'); if (b) { const x = l.find(c => c.id === +b.dataset.cob); return cobrarCuenta(x, () => ir('cuentas')); }
    const r = e.target.closest('[data-c]'); if (r) verCliente(+r.dataset.c);
  };
  $('#ctCsv').onclick = () => bajarCSV('cuenta_corriente_' + hoy(), ['Clienta', 'Teléfono', 'Debe (+) / a favor (-)', 'Último pago'], l.map(x => [x.nombre, x.telefono, String(x.saldo).replace('.', ','), x.ultimo_pago ? dmy(x.ultimo_pago) : '']));
};
let PED_CLIENTE = null;

/* ---------------------------------------------------------------- CATÁLOGO con fotos */
P.catalogo = async (main) => {
  const cats = await api('/api/categorias');
  const on = CFG().catalogo_online === '1', link = ME.link_catalogo || '';
  main.innerHTML = cabecera('foto', 'Catálogo', 'Con fotos y precios, para mandar por WhatsApp o subir a Instagram') +
    `<div class="card cat-online"><h3>${ico('wa')} Catálogo online para tus clientes</h3>
      ${on ? `<p style="margin-top:0">Poné este link en la <b>bio de Instagram</b> o mandalo por WhatsApp. Tus clientes ven las prendas con fotos, precio y los talles que hay, y te escriben con un toque. <b>Se actualiza solo</b> cada vez que vendés, cargás una prenda o cambiás un precio.</p>
      <div class="inl"><input id="coLink" readonly value="${esc(link)}" style="flex:1;min-width:220px;font-family:monospace">
        <button class="btn pri" id="coCopiar">${ico('copiar')} Copiar link</button><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${ico('foto')} Verlo</a>
        <a class="btn verde" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Mirá nuestro catálogo 💕 ' + link)}">${ico('wa')} Compartir</a>
        <button class="btn" id="coPub">${ico('hist')} Actualizar ahora</button></div>`
      : `<p style="margin-top:0">Está apagado. Se prende en <a data-ir="config" style="cursor:pointer">Configuración</a> &gt; Catálogo online.</p>`}</div>
    <div class="cols2"><div class="card"><h3>${ico('conf')} Qué incluir</h3>
      <label>Categorías</label><div class="chips-sel">${cats.map(c => `<label class="chk"><input type="checkbox" data-cat="${c.id}" checked> ${esc(c.nombre)}</label>`).join('')}</div>
      <div class="g" style="margin-top:10px"><div><label class="chk"><input type="checkbox" id="caSt" checked> Sólo lo que tiene stock</label></div>
        <div><label class="chk"><input type="checkbox" id="caPr" checked> Con precios</label></div>
        <div><label>Columnas</label><select id="caCo"><option>2</option><option selected>3</option><option>4</option></select></div></div>
      <div class="inl" style="margin-top:14px"><button class="btn pri grande" id="caVer">${ico('foto')} Ver catálogo (PDF)</button><button class="btn" id="caTx">${ico('copiar')} Copiar lista de precios para WhatsApp</button></div>
      <div class="ayuda" style="margin-top:8px">El catálogo se abre en otra ventana: tocá "Imprimir / Guardar PDF" y elegí <b>Guardar como PDF</b>. Ese PDF lo mandás por WhatsApp.
        Los productos que no querés que aparezcan, destildá "Mostrar en el catálogo" en el producto. El título y el pie se cambian en Configuración.</div></div>
      <div class="card"><h3>${ico('wa')} Lista de precios</h3><textarea id="caT" style="min-height:300px;font-size:13px" readonly></textarea></div></div>`;
  main.addEventListener('click', e => { const k = e.target.closest('[data-ir]'); if (k) ir(k.dataset.ir); });
  if ($('#coCopiar')) $('#coCopiar').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copiado'); } catch (e) { $('#coLink').select(); document.execCommand('copy'); toast('Link copiado'); } };
  if ($('#coPub')) $('#coPub').onclick = async () => { try { const r = await api('/api/catalogo/publicar', {}); toast(`Catálogo online actualizado: ${r.productos} prenda${r.productos === 1 ? '' : 's'}`); } catch (e) { fallo(e); } };
  const url = () => `/catalogo?cats=${$$('[data-cat]:checked').map(x => x.dataset.cat).join(',')}&stock=${$('#caSt').checked ? 1 : 0}&precios=${$('#caPr').checked ? 1 : 0}&cols=${$('#caCo').value}`;
  $('#caVer').onclick = () => window.open(url(), '_blank');
  const t = await api('/api/catalogo/texto'); $('#caT').value = t.texto;
  $('#caTx').onclick = async () => { try { await navigator.clipboard.writeText($('#caT').value); toast('Copiado: pegalo en WhatsApp'); } catch (e) { $('#caT').select(); document.execCommand('copy'); toast('Copiado'); } };
};

/* elegir una prenda de la lista y cargarla por curva de talles (pedidos) */
function elegirProductoCurva(prods, alElegirCant) {
  const ps = prods.filter(p => p.variantes.some(v => v.activo));
  const m = modal('Elegí la prenda', `<div class="pos-bus"><span>${ico('lupa')}</span><input id="epcQ" placeholder="Buscar prenda" autocomplete="off"></div><div class="pos-grid" id="epcG" style="margin-top:10px;max-height:60vh;overflow:auto"></div>`,
    '<button class="btn" data-cerrar>Cancelar</button>', 'ancho', 'ropa');
  const pintar = () => { const q = $('#epcQ', m).value.trim().toLowerCase();
    $('#epcG', m).innerHTML = ps.filter(p => !q || (p.nombre + ' ' + (p.marca || '')).toLowerCase().includes(q)).map(p => `<button class="pc ${p.stock <= 0 ? 'sin' : ''}" data-p="${p.id}">${imgProd(p.foto, 'pc-img')}<span class="pc-n">${esc(p.nombre)}</span><span class="pc-pr">${money0(Math.min(...p.variantes.filter(v => v.activo).map(v => v.precio_final)))}</span><span class="pc-st">${num(p.stock)} en stock</span></button>`).join('') || '<div class="muted" style="padding:14px">No hay prendas con eso.</div>'; };
  $('#epcQ', m).oninput = pintar; pintar(); setTimeout(() => $('#epcQ', m).focus(), 40);
  $('#epcG', m).onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; m.cerrar(); elegirVariante(ps.find(p => p.id === +b.dataset.p), { curva: true, alElegirCant }); };
}
