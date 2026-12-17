/* ================================================================ VENDER en el local: prendas con foto, talles y colores, cambios, varios medios de pago */
const CJ = { carrito: [], cat: '', q: '', estado: null, cliente: null, desc: '', descTipo: '%' };
const fotoUrl = (a, chica = true) => a ? NUBE.fotoSrc(a, chica) : '';      /* nube: las fotos se bajan de la nube y quedan guardadas en el equipo */
const imgProd = (a, cls = '') => a ? `<img class="${cls}" src="${fotoUrl(a)}" loading="lazy" alt="">` : `<div class="${cls} sinfoto">${ico('ropa')}</div>`;
const r2 = n => Math.round(n * 100) / 100;
/* lo que trae para cambiar va con cantidad en negativo */
const lleva = () => r2(CJ.carrito.filter(x => !x.dev).reduce((a, x) => a + x.cant * (aNum(x.precio) || 0), 0));
const trae = () => r2(CJ.carrito.filter(x => x.dev).reduce((a, x) => a + x.cant * (aNum(x.precio) || 0), 0));
const subtotalCarrito = () => r2(lleva() - trae());
const descCarrito = () => { const s = lleva(), d = aNum(CJ.desc) || 0; return Math.max(0, Math.min(Math.max(0, subtotalCarrito()), r2(CJ.descTipo === '%' ? s * d / 100 : d))); };
const totalCarrito = () => r2(subtotalCarrito() - descCarrito());
const hayCambio = () => CJ.carrito.some(x => x.dev);
let PRODS = [];

/* elegir medio(s) de pago: devuelve [{medio, monto}] o null.
   opt.parcial: puede pagar una parte (seña) · opt.cliente: {id, nombre, saldo} habilita cuenta corriente (fiado) y saldo a favor */
function elegirPago(total, opt = {}) {
  if (total < -0.009) return elegirDevolucion(-total, opt);
  if (Math.abs(total) < 0.01) return Promise.resolve([]);
  const cli = opt.cliente, favor = cli && cli.saldo < 0 ? -cli.saldo : 0;
  const conCta = !!cli;
  const opcM = sel => Object.entries(conCta ? MEDIOS_TXT : MEDIOS).filter(([k]) => k !== 'CUENTA' || puede('fiado')).filter(([k]) => k !== 'SALDO' || favor > 0)
    .map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
  return new Promise(res => {
    const m = modal(opt.titulo || 'Cobrar', `<div class="cob-tot">${money(total)}</div>${opt.sub ? `<div class="muted" style="text-align:center;margin:-8px 0 10px">${opt.sub}</div>` : ''}
      <div class="medios-b">${Object.entries(MEDIOS).map(([k, v]) => `<button type="button" data-m="${k}">${v}</button>`).join('')}
        ${favor > 0 ? `<button type="button" data-m="SALDO" class="cta">Saldo a favor<small>${esc(cli.nombre)} tiene ${money(favor)}</small></button>` : ''}
        ${cli && puede('fiado') ? `<button type="button" data-m="CUENTA" class="cta">Cuenta corriente<small>queda debiendo${cli.saldo > 0 ? ' (ya debe ' + money0(cli.saldo) + ')' : ''}</small></button>` : ''}
        <button type="button" data-m="MIX" class="mix">Varios medios<small>ej. parte efectivo y parte transferencia</small></button></div>
      ${!cli && !opt.sinCliente ? `<div class="muted chico" style="text-align:center;margin-top:8px">Para fiar o usar saldo a favor, primero elegí el cliente.</div>` : ''}
      <div id="epF" style="display:none"></div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn verde grande" id="epOk" style="display:none">${ico('check')} Confirmar</button>`, '', 'peso');
    m.alCerrar = () => res(null);
    const fin = l => { m.alCerrar = null; m.cerrar(); res(l); };
    const filas = () => $$('.cobro-fila', m).map(f => ({ medio: $('.cbMed', f).value, monto: aNum($('.cbM', f).value) || 0 }));
    const pintar = () => {
      const s = filas().reduce((a, x) => a + x.monto, 0), f = r2(total - s);
      const r = $('#epT', m); if (!r) return;
      r.className = 'resumen-pago ' + (Math.abs(f) < 0.01 ? 'ok' : 'debe');
      r.innerHTML = Math.abs(f) < 0.01 ? `Suma ${money(s)} ✓` : f > 0 ? (opt.parcial ? `Paga ${money(s)} · queda debiendo <b>${money(f)}</b>` : `Faltan <b>${money(f)}</b>`) : `Sobran <b>${money(-f)}</b>`;
    };
    const fila = (medio, monto) => {
      const f = document.createElement('div'); f.className = 'g cobro-fila';
      f.innerHTML = `<div><label>Medio</label><select class="cbMed">${opcM(medio)}</select></div><div><label>Importe</label>
        <div class="inl" style="flex-wrap:nowrap;gap:6px">${campoMonto('class="cbM"', monto)}<button type="button" class="ab cbX" style="color:var(--rojo)">${ico('x')}</button></div></div>`;
      $('#epF', m).insertBefore(f, $('#epMas', m)); $('.cbM', f).oninput = pintar;
      $('.cbX', f).onclick = () => { if ($$('.cobro-fila', m).length > 1) { f.remove(); pintar(); } };
      return f;
    };
    const efectivo = () => {
      $('#epF', m).style.display = ''; $('.medios-b', m).style.display = 'none'; $('#epOk', m).style.display = '';
      $('#epF', m).innerHTML = `<label>Paga con (opcional, para calcular el vuelto)</label>${campoMonto('id="epPaga"')}<div class="cob-vuelto" id="epV">Enter para cobrar justo</div>`;
      const p = $('#epPaga', m); setTimeout(() => p.focus(), 30);
      p.oninput = () => { const x = aNum(p.value); $('#epV', m).innerHTML = !p.value.trim() ? 'Enter para cobrar justo' : isNaN(x) ? '<span class="neg">Importe inválido</span>'
        : x < total - 0.009 ? (opt.parcial ? `Paga una parte: queda debiendo <b>${money(total - x)}</b>` : `<span class="neg">Faltan ${money(total - x)}</span>`) : `VUELTO <b>${money(x - total)}</b>`; };
      const ok = () => { const x = aNum(p.value);
        if (p.value.trim() && isNaN(x)) return toast('Importe inválido', 'err');
        if (p.value.trim() && x < total - 0.009) { if (!opt.parcial) return toast('Con eso no alcanza: usá "Varios medios"', 'err'); return fin([{ medio: 'EFECTIVO', monto: x }]); }
        fin([{ medio: 'EFECTIVO', monto: total }]); };
      p.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }); $('#epOk', m).onclick = ok;
    };
    const mixto = (a = 'EFECTIVO', ma = '', b = 'TRANSFERENCIA', mb = '') => {
      $('#epF', m).style.display = ''; $('.medios-b', m).style.display = 'none'; $('#epOk', m).style.display = '';
      $('#epF', m).innerHTML = `<button type="button" class="btn chico" id="epMas">${ico('plus')} Otro medio</button><div class="resumen-pago" id="epT"></div>`;
      fila(a, ma); fila(b, mb);
      $$('.cbM', m)[0].addEventListener('input', () => { const x = aNum($$('.cbM', m)[0].value) || 0, y = $$('.cbM', m)[1];
        if (y && $$('.cobro-fila', m).length === 2 && x < total) y.value = fmtIn(r2(total - x)); pintar(); });
      $('#epMas', m).onclick = () => { const s = filas().reduce((x, y) => x + y.monto, 0); fila('MERCADOPAGO', total - s > 0 ? r2(total - s) : ''); pintar(); };
      setTimeout(() => $('.cbM', m).focus(), 40); pintar();
      $('#epOk', m).onclick = () => { const l = filas().filter(x => x.monto > 0), s = l.reduce((x, y) => x + y.monto, 0);
        if (filas().some(x => isNaN(x.monto))) return toast('Revisá los importes', 'err');
        if (!l.length) return toast('Escribí los importes', 'err');
        if (s > total + 0.009 || (!opt.parcial && Math.abs(s - total) > 0.009)) return toast('Los importes tienen que sumar ' + (opt.parcial ? 'como máximo ' : 'justo ') + money(total), 'err');
        const usa = l.filter(x => x.medio === 'SALDO').reduce((x, y) => x + y.monto, 0);
        if (usa > favor + 0.009) return toast(`Tiene ${money(favor)} a favor`, 'err');
        fin(l); };
    };
    const otro = medio => {
      if (medio === 'SALDO' && favor < total - 0.009) return mixto('SALDO', favor, 'EFECTIVO', r2(total - favor));
      if (!opt.parcial) return fin([{ medio, monto: total }]);
      $('#epF', m).style.display = ''; $('.medios-b', m).style.display = 'none'; $('#epOk', m).style.display = '';
      $('#epF', m).innerHTML = `<label>¿Cuánto paga por ${MEDIOS_TXT[medio]}?</label>${campoMonto('id="epMo"', medio === 'SALDO' ? Math.min(favor, total) : total)}`;
      setTimeout(() => { $('#epMo', m).focus(); $('#epMo', m).select(); }, 30);
      const ok = () => { const x = aNum($('#epMo', m).value); if (isNaN(x) || x <= 0) return toast('Importe inválido', 'err'); if (x > total + 0.009) return toast('Es más de lo que debe', 'err');
        if (medio === 'SALDO' && x > favor + 0.009) return toast(`Tiene ${money(favor)} a favor`, 'err'); fin([{ medio, monto: x }]); };
      $('#epMo', m).addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }); $('#epOk', m).onclick = ok;
    };
    $$('.medios-b [data-m]', m).forEach(b => b.onclick = () => b.dataset.m === 'MIX' ? mixto() : b.dataset.m === 'EFECTIVO' ? efectivo() : otro(b.dataset.m));
  });
}

/* el cambio da a favor del cliente: se le devuelve la plata o le queda saldo a favor. Devuelve [{medio, monto negativo}] */
function elegirDevolucion(importe, opt = {}) {
  return new Promise(res => {
    const cli = opt.cliente;
    const m = modal('Le corresponde a el cliente', `<div class="cob-tot cob-favor">${money(importe)}</div>
      <div class="muted" style="text-align:center;margin:-8px 0 12px">Trae más de lo que se lleva. ¿Qué hacemos con la diferencia?</div>
      <div class="medios-b"><button type="button" data-m="SALDO" class="cta">Le queda saldo a favor<small>${cli ? 'para usar en otra compra · ' + esc(cli.nombre) : 'hay que elegir el cliente'}</small></button>
        <button type="button" data-m="EFECTIVO">Le devuelvo en efectivo<small>sale de la caja</small></button>
        <button type="button" data-m="TRANSFERENCIA">Le devuelvo por transferencia</button><button type="button" data-m="MERCADOPAGO">Le devuelvo por Mercado Pago</button></div>`,
      '<button class="btn" data-cerrar>Cancelar</button>', '', 'peso');
    m.alCerrar = () => res(null);
    m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return;
      if (b.dataset.m === 'SALDO' && !cli) { m.alCerrar = null; m.cerrar(); return elegirCliente(c => { CJ.cliente = c; pintarCarrito(); elegirDevolucion(importe, { ...opt, cliente: c }).then(res); }); }
      m.alCerrar = null; m.cerrar(); res([{ medio: b.dataset.m, monto: -importe }]); };
  });
}

P.vender = async (main) => {
  const e = await api('/api/caja/estado');
  CJ.estado = e;
  if (!e.caja) {
    main.innerHTML = cabecera('caja3', 'Abrir la caja', 'Para vender en el local, primero abrí la caja con el cambio que tenés') + `<div class="card" style="max-width:460px">
      <label>Fondo inicial (cambio en efectivo)</label>${campoMonto('id="acF"', 0)}
      <button class="btn verde grande" id="acOk" style="margin-top:14px">${ico('entrar')} Abrir la caja</button></div>`;
    $('#acOk').onclick = async () => { try { await api('/api/caja/abrir', { fondo: $('#acF').value }); toast('Caja abierta'); ir('vender'); } catch (x) { fallo(x); } };
    return;
  }
  const [cats, prods] = await Promise.all([api('/api/categorias'), api('/api/productos')]);
  PRODS = prods;
  const r = e.resumen;
  main.innerHTML = `<div class="pos-cab"><div><b>Caja de ${esc(e.caja.nombre_usuario)}</b> <span class="muted">· abierta ${dmyh(e.caja.apertura)}</span></div>
      <div class="pos-cab-r"><span id="cjRes">${r.ventas} ventas · ${money(r.total)}</span>
        ${puede('cambios') ? `<button class="btn chico rosa-b" id="cjCambio">${ico('cambio')} Cambio / devolución</button>` : ''}
        <button class="btn chico" id="cjVentas">${ico('lista')} Ventas</button><button class="btn chico" id="cjRet">${ico('menos')} Retiro</button>
        <button class="btn chico rojo" id="cjCerrar">${ico('lock')} Cerrar caja</button></div></div>
    <div class="pos-lay">
      <div class="pos-prods"><div class="pos-bus"><span>${ico('lupa')}</span><input id="cjQ" placeholder="Buscar prenda o pasar el código de barras" autocomplete="off"></div>
        <div class="pos-cats" id="cjCats"></div><div class="pos-grid" id="cjGrid"></div></div>
      <div class="pos-ticket"><div class="pos-cli" id="cjCli"></div><div class="pos-items" id="cjItems"></div>
        <div class="pos-desc"><span>Descuento</span><input id="cjD" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(fmtIn(CJ.desc))}"><div class="seg chico" id="cjDT"><button data-t="$" class="${CJ.descTipo === '$' ? 'act' : ''}">$</button><button data-t="%" class="${CJ.descTipo === '%' ? 'act' : ''}">%</button></div></div>
        <div class="pos-total"><span id="cjTotL">TOTAL</span><b id="cjTot">$ 0</b></div>
        <button class="btn verde grande pos-cobrar" id="cjCob">${ico('peso')} Cobrar</button>
        <div class="pos-ayuda">Enter en el buscador agrega el primero · el lector de código de barras suma solo</div></div></div>
    <div class="pos-movil" id="cjMov"><button class="btn" id="cjMovV">${ico('lista')} <span id="cjMovN"></span></button><button class="btn verde grande" id="cjMovC">${ico('peso')} <span id="cjMovL">Cobrar</span> <b id="cjMovT"></b></button></div>`;
  const pintarCats = () => $('#cjCats').innerHTML = [{ id: '', nombre: 'Todo' }, ...cats].map(c => `<button data-c="${c.id}" class="${String(CJ.cat) === String(c.id) ? 'act' : ''}">${esc(c.nombre)}</button>`).join('');
  const pintarGrid = () => {
    const q = CJ.q.toLowerCase();
    const l = PRODS.filter(p => (!CJ.cat || String(p.categoria_id) === String(CJ.cat)) && (!q || (p.nombre + ' ' + p.marca + ' ' + p.variantes.map(v => v.nombre + ' ' + v.codigo).join(' ')).toLowerCase().includes(q)));
    $('#cjGrid').innerHTML = l.map(p => { const vs = p.variantes.filter(v => v.activo), tl = [...new Set(vs.filter(v => v.stock > 0).map(v => v.talle).filter(Boolean))];
      return `<button class="pc ${p.stock <= 0 ? 'sin' : ''}" data-p="${p.id}">${imgProd(p.foto, 'pc-img')}
      <span class="pc-n">${esc(p.nombre)}</span><span class="pc-pr">${money0(Math.min(...vs.map(v => v.precio_final)))}</span>
      <span class="pc-st ${p.stock <= 0 ? 'cero' : p.bajo ? 'bajo' : ''}">${p.stock <= 0 ? 'Sin stock' : tl.length ? 'Talles ' + tl.map(esc).join(' ') : num(p.stock) + ' en stock'}</span></button>`; }).join('')
      || `<div class="muted" style="padding:20px">${PRODS.length ? 'No hay prendas con eso.' : 'Todavía no cargaste prendas. Andá a <b>Productos</b>.'}</div>`;
  };
  pintarCats(); pintarGrid(); pintarCarrito();
  $('#cjCats').onclick = ev => { const b = ev.target.closest('[data-c]'); if (b) { CJ.cat = b.dataset.c; pintarCats(); pintarGrid(); } };
  $('#cjGrid').onclick = ev => { const b = ev.target.closest('[data-p]'); if (b) elegirVariante(PRODS.find(p => p.id === +b.dataset.p)); };
  const q = $('#cjQ');
  q.oninput = () => { CJ.q = q.value.trim(); pintarGrid(); };
  q.addEventListener('keydown', async ev => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    const t = q.value.trim(); if (!t) return;
    const r = await api('/api/buscar?q=' + encodeURIComponent(t));
    if (r.exacto || r.resultados.length === 1) { agregarVariante(r.resultados[0]); q.value = ''; CJ.q = ''; pintarGrid(); }
    else if (r.resultados.length) elegirVariante(PRODS.find(p => p.id === r.resultados[0].producto_id));
    else toast('No encontré "' + t + '"', 'err');
  });
  setTimeout(() => innerWidth > 900 && q.focus(), 50);
  $('#cjD').oninput = () => { CJ.desc = $('#cjD').value; pintarTotal(); };
  $('#cjDT').onclick = ev => { const b = ev.target.closest('[data-t]'); if (!b) return; CJ.descTipo = b.dataset.t; $$('#cjDT button').forEach(x => x.classList.toggle('act', x === b)); pintarTotal(); };
  if (!puede('descuentos')) $('.pos-desc').style.display = 'none';
  $('#cjCob').onclick = cobrarVenta;
  $('#cjMovC').onclick = cobrarVenta;
  $('#cjMovV').onclick = () => $('.pos-ticket').scrollIntoView({ behavior: 'smooth' });
  $('#cjVentas').onclick = misVentas;
  if ($('#cjCambio')) $('#cjCambio').onclick = cargarCambio;
  $('#cjRet').onclick = () => movimientoCaja(null, () => ir('vender'));
  $('#cjCerrar').onclick = () => cerrarCaja(e.caja, () => ir('vender'));
};

/* elegir talle y color: cuadro colores x talles con el stock de cada uno. opt.dev = lo trae para cambiar (no importa el stock) */
const ORDEN_TALLES = ['RN', '0', '1', '2', '3', '4', '5', '6', '8', '10', '12', '14', '16', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '3XL', '4XL', '5XL', 'U', 'ÚNICO', 'UNICO'];
const ordenTalle = t => { const u = String(t).toUpperCase(), i = ORDEN_TALLES.indexOf(u); return i >= 0 && !/^\d+$/.test(u) ? 1000 + i : /^\d+(\.\d+)?$/.test(u) ? +u : 2000; };
const ordenarTalles = l => [...new Set(l)].sort((a, b) => ordenTalle(a) - ordenTalle(b) || String(a).localeCompare(String(b)));
function elegirVariante(p, opt = {}) {
  if (!p) return;
  const vs = p.variantes.filter(v => v.activo);
  const elegir = v => { const d = { id: v.id, descripcion: p.nombre + (v.nombre ? ' · ' + v.nombre : ''), precio: v.precio_final, stock: v.stock, foto: v.foto || p.foto };
    if (opt.alElegir) opt.alElegir(d); else agregarVariante(d); };
  if (vs.length === 1 && !opt.curva) return elegir(vs[0]);
  const sinStock = v => v.stock <= 0 && !opt.dev && CFG().stock_negativo !== '1';
  const conTC = vs.every(v => v.talle || v.color);
  if (conTC && !opt.dev) return elegirCurva(p, vs, opt);
  let cuerpo;
  if (conTC) {
    const talles = ordenarTalles(vs.map(v => v.talle)), colores = [...new Set(vs.map(v => v.color))];
    cuerpo = `<div class="tabla-x"><table class="tc-sel"><thead><tr><th></th>${talles.map(t => `<th>${esc(t || '—')}</th>`).join('')}</tr></thead><tbody>
      ${colores.map(c => `<tr><th>${esc(c || '—')}</th>${talles.map(t => { const v = vs.find(x => x.talle === t && x.color === c);
        return v ? `<td><button class="tc-b ${v.stock <= 0 ? 'sin' : ''}" data-v="${v.id}" ${sinStock(v) ? 'disabled' : ''}><b>${esc(t || c)}</b><small>${v.stock <= 0 ? 'sin stock' : num(v.stock)}</small>
          ${v.precio_final !== p.precio ? `<small>${money0(v.precio_final)}</small>` : ''}</button></td>` : '<td></td>'; }).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="muted chico" style="margin-top:8px">${money0(Math.min(...vs.map(v => v.precio_final)))} · el número es lo que queda en stock</div>`;
  } else {
    cuerpo = `<div class="var-grid">${vs.map(v => `<button class="var-b ${v.stock <= 0 ? 'sin' : ''}" data-v="${v.id}" ${sinStock(v) ? 'disabled' : ''}>${imgProd(v.foto || p.foto, 'var-img')}
      <b>${esc(v.nombre || 'Único')}</b><span>${money0(v.precio_final)}</span><small class="${v.stock <= 0 ? 'neg' : 'muted'}">${v.stock <= 0 ? 'Sin stock' : num(v.stock) + ' en stock'}</small></button>`).join('')}</div>`;
  }
  const m = modal((opt.dev ? 'Trae: ' : '') + esc(p.nombre), cuerpo, '<button class="btn" data-cerrar>Cancelar</button>', 'ancho', 'ropa');
  m.onclick = ev => { const b = ev.target.closest('[data-v]'); if (!b || b.disabled) return; m.cerrar(); elegir(vs.find(x => x.id === +b.dataset.v)); };
}

function agregarVariante(v, n = 1) {
  const x = CJ.carrito.find(i => i.id === v.id && !i.dev);
  const ya = x ? x.cant : 0;
  if (CFG().stock_negativo !== '1' && ya + n > v.stock) return toast(`No hay más stock de ${v.descripcion}` + (v.stock > ya ? ` (quedan ${num(v.stock - ya)})` : ''), 'err');
  if (x) x.cant += n; else CJ.carrito.push({ id: v.id, nombre: v.descripcion, precio: v.precio, cant: n, stock: v.stock, foto: v.foto });
  pintarCarrito();
}

/* CURVA DE TALLES (mayorista): cuadro colores x talles con la cantidad de cada uno; "Curva" suma 1 de cada talle de ese color.
   opt.alElegirCant(d, n): para pedidos (si no, va al carrito de Vender) */
function elegirCurva(p, vs, opt = {}) {
  const neg = CFG().stock_negativo === '1';
  const talles = ordenarTalles(vs.map(v => v.talle)), colores = [...new Set(vs.map(v => v.color))];
  const yaEnCarrito = id => opt.alElegirCant ? 0 : ((CJ.carrito.find(i => i.id === id && !i.dev) || {}).cant || 0);
  const disp = v => neg ? Infinity : Math.max(0, v.stock - yaEnCarrito(v.id));
  const Q = {};
  const cuerpo = `<div class="tabla-x"><table class="tc-sel curva"><thead><tr><th></th>${talles.map(t => `<th>${esc(t || '—')}</th>`).join('')}<th></th></tr></thead><tbody>
      ${colores.map((c, ci) => `<tr><th>${esc(c || '—')}</th>${talles.map(t => { const v = vs.find(x => x.talle === t && x.color === c);
        return v ? `<td><div class="cv ${disp(v) <= 0 ? 'sin' : ''}"><button class="cv-b" data-v="${v.id}" ${disp(v) <= 0 ? 'disabled' : ''} title="Sumar 1"><b>${esc(t || c)}</b>
          <small>${v.stock <= 0 ? 'sin stock' : 'hay ' + num(v.stock)}</small>${v.precio_final !== p.precio ? `<small>${money0(v.precio_final)}</small>` : ''}</button>
          <input class="cv-n" data-n="${v.id}" inputmode="numeric" placeholder="0" ${disp(v) <= 0 ? 'disabled' : ''}></div></td>` : '<td></td>'; }).join('')}
        <td><button class="btn chico cv-fila" data-f="${ci}" title="Suma 1 de cada talle de este color">+ Curva</button></td></tr>`).join('')}</tbody></table></div>
    <div class="inl" style="justify-content:space-between;margin-top:10px;flex-wrap:wrap;gap:8px">
      <div class="muted chico">Tocá un talle para sumar 1, o escribí la cantidad. <b>+ Curva</b> suma uno de cada talle.</div>
      <div><button class="btn chico" id="cvTodo">+ Curva de todos los colores</button> <button class="btn chico" id="cvLim">Limpiar</button></div></div>
    <div class="cv-tot" id="cvTot"></div>`;
  const m = modal(esc(p.nombre), cuerpo, `<button class="btn" data-cerrar>Cancelar</button><button class="btn verde grande" id="cvOk">${ico('check')} Agregar</button>`, 'ancho', 'ropa');
  const pintar = () => {
    let n = 0, t = 0;
    vs.forEach(v => { const q = Q[v.id] || 0, inp = $(`[data-n="${v.id}"]`, m); if (inp && document.activeElement !== inp) inp.value = q ? q : ''; n += q; t += q * v.precio_final; });
    $('#cvTot', m).innerHTML = n ? `<b>${num(n)}</b> prenda${n === 1 ? '' : 's'} · <b>${money0(t)}</b>` : '<span class="muted">Todavía no elegiste talles</span>';
    $('#cvOk', m).disabled = !n;
  };
  const sumar = (v, k) => { const q = (Q[v.id] || 0) + k; if (q < 0) return; if (q > disp(v)) return toast(`De ${v.nombre || p.nombre} hay ${num(Math.max(0, disp(v)))}`, 'err'); Q[v.id] = q; pintar(); };
  m.addEventListener('click', ev => {
    const b = ev.target.closest('.cv-b'); if (b && !b.disabled) return sumar(vs.find(x => x.id === +b.dataset.v), 1);
    const f = ev.target.closest('.cv-fila');
    if (f) { const c = colores[+f.dataset.f]; vs.filter(v => v.color === c && disp(v) > (Q[v.id] || 0)).forEach(v => { Q[v.id] = (Q[v.id] || 0) + 1; }); pintar(); }
  });
  m.addEventListener('contextmenu', ev => { const b = ev.target.closest('.cv-b'); if (b) { ev.preventDefault(); sumar(vs.find(x => x.id === +b.dataset.v), -1); } });
  $$('.cv-n', m).forEach(inp => inp.oninput = () => { const v = vs.find(x => x.id === +inp.dataset.n), q = Math.max(0, Math.floor(aNum(inp.value) || 0));
    if (q > disp(v)) { toast(`De ${v.nombre || p.nombre} hay ${num(Math.max(0, disp(v)))}`, 'err'); inp.value = Q[v.id] || ''; return; } Q[v.id] = q; pintar(); });
  $('#cvTodo', m).onclick = () => { vs.filter(v => disp(v) > (Q[v.id] || 0)).forEach(v => { Q[v.id] = (Q[v.id] || 0) + 1; }); pintar(); };
  $('#cvLim', m).onclick = () => { Object.keys(Q).forEach(k => delete Q[k]); pintar(); };
  $('#cvOk', m).onclick = () => {
    const l = vs.filter(v => Q[v.id] > 0); if (!l.length) return;
    m.cerrar();
    l.forEach(v => { const d = { id: v.id, descripcion: p.nombre + (v.nombre ? ' · ' + v.nombre : ''), precio: v.precio_final, stock: v.stock, foto: v.foto || p.foto };
      if (opt.alElegirCant) opt.alElegirCant(d, Q[v.id]); else agregarVariante(d, Q[v.id]); });
    toast(`Agregadas ${num(l.reduce((a, v) => a + Q[v.id], 0))} prendas`);
  };
  pintar();
}
function agregarDevuelto(v, precio) {
  const x = CJ.carrito.find(i => i.id === v.id && i.dev && i.precio === (precio ?? v.precio));
  if (x) x.cant++; else CJ.carrito.unshift({ id: v.id, nombre: v.descripcion, precio: precio ?? v.precio, cant: 1, foto: v.foto, dev: true });
  pintarCarrito();
}

/* CAMBIO: lo que trae el cliente (con el N° del ticket o buscando la prenda) */
function cargarCambio() {
  const m = modal('Cambio / devolución · ¿Qué trae?', `<div class="seg" id="ccT"><button data-v="t" class="act">Con el ticket</button><button data-v="s">Sin ticket (busco la prenda)</button></div>
    <div id="ccA" style="margin-top:12px"><div class="inl" style="flex-wrap:nowrap"><input id="ccN" inputmode="numeric" placeholder="N° de venta (está en el ticket)"><button class="btn pri" id="ccB">${ico('lupa')} Buscar</button></div><div id="ccL"></div></div>
    <div id="ccS" style="margin-top:12px;display:none"><div class="pos-bus"><span>${ico('lupa')}</span><input id="ccQ" placeholder="Pasá el código de la etiqueta o escribí el nombre" autocomplete="off"></div><div id="ccR" class="ec-l"></div>
      <div class="ayuda">Sin ticket se toma el precio de hoy (lo podés cambiar en el carrito).</div></div>
    <div class="ayuda" style="margin-top:12px">Después agregás lo que se lleva, como en una venta. Si sale lo mismo, no se cobra nada; si se lleva algo más caro, paga la diferencia; si trae más de lo que se lleva, le devolvés la plata o le queda saldo a favor.</div>`,
    '<button class="btn" data-cerrar>Listo</button>', 'ancho', 'cambio');
  $('#ccT', m).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; $$('#ccT button', m).forEach(x => x.classList.toggle('act', x === b));
    $('#ccA', m).style.display = b.dataset.v === 't' ? '' : 'none'; $('#ccS', m).style.display = b.dataset.v === 's' ? '' : 'none'; (b.dataset.v === 't' ? $('#ccN', m) : $('#ccQ', m)).focus(); };
  const buscarTicket = async () => {
    const n = $('#ccN', m).value.replace(/\D/g, ''); if (!n) return;
    let v; try { v = await api('/api/ventas/' + n); } catch (x) { return fallo(x); }
    const its = v.items.filter(i => i.cantidad > 0 && i.variante_id);
    const factor = v.subtotal > 0 && v.descuento ? (v.subtotal - v.descuento) / v.subtotal : 1;    // si tuvo descuento, se devuelve lo que pagó de verdad
    $('#ccL', m).innerHTML = `<div class="muted chico" style="margin:10px 0 6px">Venta N° ${v.id} del ${dmyh(v.fecha)}${v.cliente ? ' · ' + esc(v.cliente) : ''}${v.estado === 'ANULADA' ? ' · <b class="neg">ANULADA</b>' : ''}${factor < 1 ? ' · tuvo descuento' : ''}</div>
      ${its.map((i, k) => `<div class="cc-i"><div style="flex:1"><b>${esc(i.descripcion)}</b><div class="muted chico">${num(i.cantidad)} × ${money(r2(i.precio * factor))}</div></div>
        <button class="btn chico" data-k="${k}">${ico('plus')} Trae esta</button></div>`).join('') || '<div class="muted">Esa venta no tiene prendas.</div>'}`;
    $('#ccL', m).onclick = ev => { const b = ev.target.closest('[data-k]'); if (!b) return; const i = its[+b.dataset.k];
      agregarDevuelto({ id: i.variante_id, descripcion: i.descripcion, foto: null }, r2(i.precio * factor)); toast('Agregada: ' + i.descripcion);
      if (v.cliente_id && !CJ.cliente) api('/api/clientes/' + v.cliente_id).then(c => { CJ.cliente = c; pintarCarrito(); }).catch(() => {}); };
  };
  $('#ccB', m).onclick = buscarTicket;
  $('#ccN', m).addEventListener('keydown', e => { if (e.key === 'Enter') buscarTicket(); });
  let t;
  const buscar = async () => { const x = $('#ccQ', m).value.trim(); if (!x) return $('#ccR', m).innerHTML = '';
    const r = await api('/api/buscar?q=' + encodeURIComponent(x));
    if (r.exacto) { const v = r.resultados[0]; agregarDevuelto(v); toast('Agregada: ' + v.descripcion); $('#ccQ', m).value = ''; $('#ccR', m).innerHTML = ''; return; }
    const ps = [...new Set(r.resultados.map(v => v.producto_id))].map(id => PRODS.find(p => p.id === id)).filter(Boolean);
    $('#ccR', m).innerHTML = ps.map(p => `<div class="ec-i" data-p="${p.id}"><b>${esc(p.nombre)}</b><span class="muted chico">${money0(p.precio)}</span></div>`).join('') || '<div class="muted" style="padding:8px">No encontré esa prenda</div>'; };
  $('#ccQ', m).oninput = () => { clearTimeout(t); t = setTimeout(buscar, 250); };
  $('#ccQ', m).addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(t); buscar(); } });
  $('#ccR', m).onclick = ev => { const r = ev.target.closest('[data-p]'); if (r) elegirVariante(PRODS.find(p => p.id === +r.dataset.p), { dev: true, alElegir: v => { agregarDevuelto(v); toast('Agregada: ' + v.descripcion); } }); };
  setTimeout(() => $('#ccN', m).focus(), 50);
}

function pintarTotal() {
  const el = $('#cjTot'); if (!el) return;
  const d = descCarrito(), t = totalCarrito(), cambio = hayCambio();
  $('#cjTotL').textContent = !cambio ? 'TOTAL' : t < -0.009 ? 'A FAVOR' : t > 0.009 ? 'DIFERENCIA A PAGAR' : 'SIN DIFERENCIA';
  el.innerHTML = money(Math.abs(t)) + (d ? `<small>${money(subtotalCarrito())} - ${money(d)}</small>` : cambio ? `<small>se lleva ${money0(lleva())} · trae ${money0(trae())}</small>` : '');
  const txt = !cambio ? 'Cobrar' : t < -0.009 ? 'Devolver' : t > 0.009 ? 'Cobrar diferencia' : 'Confirmar cambio';
  $('#cjCob').innerHTML = `${ico(cambio ? 'cambio' : 'peso')} ${txt}`;
  $('#cjCob').disabled = !CJ.carrito.length;
  const mv = $('#cjMov');
  if (mv) { mv.classList.toggle('ver', CJ.carrito.length > 0); $('#cjMovT').textContent = money0(Math.abs(t)); $('#cjMovL').textContent = txt;
    const n = CJ.carrito.reduce((a, x) => a + x.cant, 0); $('#cjMovN').textContent = n + (n === 1 ? ' prenda' : ' prendas'); }
}

function pintarCarrito() {
  const el = $('#cjItems'); if (!el) return;
  el.innerHTML = CJ.carrito.length ? CJ.carrito.map((x, i) => `<div class="pi ${x.dev ? 'dev' : ''}">${imgProd(x.foto, 'pi-img')}<div class="pi-n">${x.dev ? '<span class="pill rojo">TRAE</span> ' : ''}<b>${esc(x.nombre)}</b>
      ${x.dev ? `<small class="inl" style="gap:4px;flex-wrap:nowrap">a ${campoMonto(`data-pr="${i}" style="width:96px;padding:3px 6px"`, x.precio)}</small>` : `<small>${money0(x.precio)} c/u</small>`}</div>
    <div class="pi-q"><button class="ab" data-q="-1" data-i="${i}">${ico('menos')}</button><b>${x.cant}</b><button class="ab" data-q="1" data-i="${i}">${ico('plus')}</button></div>
    <div class="pi-t">${x.dev ? '-' : ''}${money0(x.cant * (aNum(x.precio) || 0))}</div></div>`).join('') : '<div class="muted" style="padding:20px;text-align:center">Tocá una prenda o pasá el código de barras</div>';
  el.onclick = ev => { const b = ev.target.closest('[data-q]'); if (!b) return; const x = CJ.carrito[+b.dataset.i], n = x.cant + +b.dataset.q;
    if (!x.dev && n > x.stock && CFG().stock_negativo !== '1' && +b.dataset.q > 0) return toast('No hay más stock', 'err');
    if (n <= 0) CJ.carrito.splice(+b.dataset.i, 1); else x.cant = n; pintarCarrito(); };
  $$('[data-pr]', el).forEach(inp => inp.oninput = () => { CJ.carrito[+inp.dataset.pr].precio = aNum(inp.value) || 0; pintarTotal();
    const t = inp.closest('.pi').querySelector('.pi-t'), x = CJ.carrito[+inp.dataset.pr]; t.textContent = '-' + money0(x.cant * x.precio); });
  const c = $('#cjCli');
  c.innerHTML = CJ.cliente ? `${ico('user')} <b>${esc(CJ.cliente.nombre)}</b>${CJ.cliente.saldo < -0.009 ? ` <span class="pill ATENDIDO">a favor ${money0(-CJ.cliente.saldo)}</span>` : CJ.cliente.saldo > 0.009 ? ` <span class="pill rojo">debe ${money0(CJ.cliente.saldo)}</span>` : ''}
      <button class="btn link chico" id="cjCliX">Quitar</button>`
    : `<button class="btn link chico" id="cjCliB">${ico('user')} Agregar cliente (para fiar o usar saldo a favor)</button>`;
  if ($('#cjCliB')) $('#cjCliB').onclick = () => elegirCliente(cl => { CJ.cliente = cl; pintarCarrito(); });
  if ($('#cjCliX')) $('#cjCliX').onclick = () => { CJ.cliente = null; pintarCarrito(); };
  pintarTotal();
}

async function cobrarVenta() {
  if (!CJ.carrito.length) return;
  if (CJ.carrito.some(x => x.dev && !(aNum(x.precio) >= 0))) return toast('Revisá el precio de lo que trae', 'err');
  const total = totalCarrito(), cambio = hayCambio();
  if (cambio && Math.abs(total) < 0.01 && !await confirmar('Cambio sin diferencia de plata. ¿Lo confirmamos?', 'Confirmar cambio', false)) return;
  if (CJ.cliente && CJ.cliente.id) { try { CJ.cliente = { ...CJ.cliente, saldo: (await api('/api/clientes/' + CJ.cliente.id)).saldo }; } catch (e) {} }
  const pagos = await elegirPago(total, { titulo: cambio ? (total > 0 ? 'Cobrar la diferencia' : 'Cambio') : 'Cobrar venta', cliente: CJ.cliente });
  if (!pagos) return;
  try {
    const r = await api('/api/ventas', { items: CJ.carrito.map(x => ({ variante_id: x.id, cantidad: x.cant, devuelve: x.dev ? 1 : 0, precio: x.dev ? x.precio : undefined })), pagos,
      cliente_id: CJ.cliente ? CJ.cliente.id : null, descuento: CJ.desc, descuento_tipo: CJ.descTipo });
    const cli = CJ.cliente;
    CJ.carrito = []; CJ.cliente = null; CJ.desc = '';
    let fac = null;   // Factura C por el Puente ARCA (sólo en la compu de la caja)
    if (window.FAC && FAC.quiere(r.total, cambio)) {
      const esp = modal('Facturando…', `<div style="text-align:center;padding:14px">${ico('lista')}<div style="margin-top:8px">Pidiendo el CAE a ARCA…</div></div>`, '', '', 'lista');
      try { fac = await FAC.facturar(r.id); } catch (e) { toast('La venta se guardó, pero no se pudo facturar: ' + e.message + '. Podés facturarla después desde "Ventas".', 'err'); }
      esp.cerrar(); FAC.despuesDeVender();
    }
    const m = modal(cambio ? 'Cambio registrado' : 'Venta registrada', `<div class="cob-tot">${money(Math.abs(r.total))}</div><p style="text-align:center">${esc(pagos.map(p => MEDIOS_TXT[p.medio] + ' ' + money(p.monto)).join(' + ') || 'Sin diferencia')}</p>
      ${cli && r.saldo_cliente !== null ? `<p style="text-align:center">${esc(cli.nombre)}: ${r.saldo_cliente > 0.009 ? `<b class="neg">debe ${money(r.saldo_cliente)}</b>` : r.saldo_cliente < -0.009 ? `<b class="pos">tiene ${money(-r.saldo_cliente)} a favor</b>` : 'al día'}</p>` : ''}
      ${fac ? `<p style="text-align:center" class="${fac.estado === 'AUTORIZADO' ? 'pos' : 'neg'}">${fac.estado === 'AUTORIZADO' ? `<b>Factura C ${esc(fac.numero)}</b> · CAE ${esc(fac.cae)}${fac.simulado ? ' · <b>PRUEBA</b>' : ''}` : fac.estado === 'PENDIENTE' ? '<b>Factura pendiente</b>: se manda sola a ARCA cuando vuelva internet' : '<b>ARCA no aceptó la factura</b>: ' + esc(fac.obs || '')}</p>` : ''}`,
      `${fac && fac.estado !== 'RECHAZADO' ? `<button class="btn" id="vrF">${ico('lista')} Ticket factura</button>` : ''}<button class="btn" id="vrC">${ico('print')} Comprobante</button><button class="btn" id="vrR">${ico('regalo')} Ticket de cambio</button><button class="btn pri" data-cerrar>Seguir vendiendo</button>`, '', 'okc');
    $('#vrC', m).onclick = () => window.open(`/comprobante/venta/${r.id}`, '_blank');
    if ($('#vrF', m)) $('#vrF', m).onclick = () => FAC.verTicket(fac.ref);
    $('#vrR', m).onclick = () => window.open(`/comprobante/venta/${r.id}?regalo=1`, '_blank');
    m.alCerrar = () => ir('vender');
  } catch (x) { fallo(x); }
}

/* buscar o cargar un cliente: onSel(cliente) */
function elegirCliente(onSel) {
  const m = modal('Cliente', `<input id="ecQ" placeholder="Buscar por nombre, teléfono o @instagram" autocomplete="off"><div id="ecL" class="ec-l"></div>
    <button class="btn link" id="ecN">${ico('plus')} Cliente nuevo</button>`, '<button class="btn" data-cerrar>Cancelar</button>', '', 'user');
  let t;
  const buscar = async () => { const l = await api('/api/clientes?q=' + encodeURIComponent($('#ecQ', m).value.trim()));
    $('#ecL', m).innerHTML = l.slice(0, 30).map(c => `<div class="ec-i" data-c="${c.id}"><b>${esc(c.nombre)}</b><span class="muted chico">${esc([c.telefono, c.instagram && '@' + c.instagram, c.localidad].filter(Boolean).join(' · '))}</span>
      ${c.saldo > 0.009 ? `<span class="pill rojo">debe ${money0(c.saldo)}</span>` : c.saldo < -0.009 ? `<span class="pill ATENDIDO">a favor ${money0(-c.saldo)}</span>` : ''}</div>`).join('')
      || '<div class="muted" style="padding:8px">No hay clientes con eso</div>'; m._l = l; };
  $('#ecQ', m).oninput = () => { clearTimeout(t); t = setTimeout(buscar, 200); };
  $('#ecL', m).onclick = ev => { const r = ev.target.closest('[data-c]'); if (r) { m.cerrar(); onSel(m._l.find(c => c.id === +r.dataset.c)); } };
  $('#ecN', m).onclick = () => { m.cerrar(); editarCliente({ nombre: $('#ecQ', m).value }, c => onSel(c)); };
  buscar(); setTimeout(() => $('#ecQ', m).focus(), 50);
}

function editarCliente(c, luego) {
  const nuevo = !c.id;
  const m = modal(nuevo ? 'Cliente nuevo' : 'Modificar cliente', `<div class="g">
    <div><label>Nombre y apellido</label><input name="nombre" value="${esc(c.nombre || '')}"></div><div><label>Teléfono / WhatsApp</label><input name="telefono" inputmode="tel" value="${esc(c.telefono || '')}"></div>
    <div><label>Instagram</label><input name="instagram" value="${esc(c.instagram || '')}" placeholder="@usuario"></div><div><label>DNI (para envíos)</label><input name="dni" inputmode="numeric" value="${esc(c.dni || '')}"></div>
    <div class="full"><label>Dirección</label><input name="direccion" value="${esc(c.direccion || '')}"></div>
    <div><label>Localidad</label><input name="localidad" value="${esc(c.localidad || '')}"></div><div><label>Código postal</label><input name="cp" value="${esc(c.cp || '')}"></div>
    <div class="full"><label>Notas</label><input name="notas" value="${esc(c.notas || '')}"></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="clOk">Guardar</button>`, '', 'user');
  $('#clOk', m).onclick = async () => { const d = leer($('.mb', m)); d.id = c.id; try { const r = await api('/api/clientes', d); m.cerrar(); toast('Cliente guardado'); luego && luego({ ...c, ...d, id: r.id }); } catch (x) { fallo(x); } };
  setTimeout(() => $('[name=nombre]', m).focus(), 50);
}

async function misVentas() {
  let l; try { l = await api('/api/ventas'); } catch (e) { return fallo(e); }
  const m = modal('Ventas de esta caja', `<div class="tw" style="max-height:65vh;overflow:auto"><table class="t comp"><thead><tr><th>N°</th><th>Hora</th><th>Productos</th><th>Pago</th><th class="r">Total</th><th>Factura</th><th></th></tr></thead><tbody>
    ${l.map(v => `<tr class="${v.estado === 'ANULADA' ? 'anulado' : ''}"><td>${v.id}</td><td>${v.fecha.slice(11, 16)}</td>
      <td>${v.tipo === 'CAMBIO' ? '<span class="pill rosa">Cambio</span> ' : ''}${esc(v.items.map(i => (i.cantidad < 0 ? 'trae ' + num(-i.cantidad) : num(i.cantidad)) + ' ' + i.descripcion).join(', '))}${v.cliente ? `<div class="muted chico">${esc(v.cliente)}</div>` : ''}${v.estado === 'ANULADA' ? `<div class="neg chico">ANULADA: ${esc(v.anulada_motivo)}</div>` : ''}</td>
      <td>${esc(v.pagos.map(x => MEDIOS_TXT[x.medio] + (v.pagos.length > 1 || x.monto < 0 ? ' ' + money0(x.monto) : '')).join(' + ') || '—')}</td><td class="r"><b>${money(v.total)}</b>${v.descuento ? `<div class="muted chico">desc. ${money0(v.descuento)}</div>` : ''}</td>
      <td class="chico">${celdaFactura(v)}</td>
      <td><div class="acc"><button class="ab gris" data-re="${v.id}" data-tip="Comprobante">${ico('print')}</button><button class="ab gris" data-rg="${v.id}" data-tip="Ticket de cambio (sin precios)">${ico('regalo')}</button>
        ${v.estado === 'ACTIVA' && puede('anular') ? `<button class="ab rosa" data-an="${v.id}" data-tip="Anular">${ico('xc')}</button>` : ''}</div></td></tr>`).join('') || '<tr><td colspan="7" class="vacio">Todavía no vendiste nada</td></tr>'}
    </tbody></table></div>`, '<button class="btn pri" data-cerrar>Cerrar</button>', 'xl', 'lista');
  m.onclick = async ev => {
    const re = ev.target.closest('[data-re]'); if (re) return window.open(`/comprobante/venta/${re.dataset.re}`, '_blank');
    const rg = ev.target.closest('[data-rg]'); if (rg) return window.open(`/comprobante/venta/${rg.dataset.rg}?regalo=1`, '_blank');
    const ft = ev.target.closest('[data-ft]'); if (ft) return FAC.verTicket(ft.dataset.ft);
    const fa = ev.target.closest('[data-fa]');
    if (fa) {
      if (!await confirmar(`¿Hacer la Factura C de la venta N° ${fa.dataset.fa}?<br><span class="muted">A Consumidor Final, salvo que cargues un CUIT/DNI con "Datos" al lado de Cobrar.</span>`, 'Facturar', false)) return;
      fa.disabled = true;
      try { await FAC.facturar(+fa.dataset.fa); m.cerrar(); misVentas(); } catch (x) { fa.disabled = false; fallo(x); }
      return;
    }
    const an = ev.target.closest('[data-an]');
    if (an) {
      const mot = await pedirMotivo('Anular venta', 'La venta queda anulada (no se borra), vuelve el stock y deja de contar en la caja.');
      if (!mot) return;
      try {
        const r = await api(`/api/ventas/${an.dataset.an}/anular`, { motivo: mot }); toast('Venta anulada');
        if (r.nota_credito) {
          if (window.FAC && FAC.ok) { try { await FAC.notaCredito(+an.dataset.an); } catch (e) { toast('La nota de crédito se hace sola cuando el Puente ARCA responda', 'err'); } }
          else toast('Tenía factura: la nota de crédito se hace sola cuando abran La 51 en la compu de la caja', 'err');
        }
        m.cerrar(); misVentas();
      } catch (x) { fallo(x); }
    }
  };
  m.alCerrar = () => { if (actual === 'vender') ir('vender'); };
}

/* columna "Factura" en Ventas */
function celdaFactura(v) {
  const hayP = window.FAC && FAC.ok;
  const ver = (ref, t) => hayP ? `<a href="#" data-ft="${esc(ref)}" onclick="return false" style="white-space:nowrap">${t}</a>` : `<span style="white-space:nowrap">${t}</span>`;
  let h = '';
  if (v.fac_estado === 'AUTORIZADA') h = ver(v.fac_ref, 'FC ' + esc(v.fac_numero));
  else if (v.fac_estado === 'PENDIENTE') h = '<span class="pill">pendiente</span>';
  else if (v.fac_estado === 'RECHAZADA') h = `<span class="neg" title="${esc(v.fac_obs)}">rechazada</span>`;
  if (v.nc_estado === 'AUTORIZADA') h += '<div>' + ver('NC:' + v.fac_ref, 'NC ' + esc(v.nc_numero)) + '</div>';
  else if (v.nc_estado === 'PENDIENTE') h += '<div><span class="pill">NC pendiente</span></div>';
  if (hayP && v.estado === 'ACTIVA' && v.tipo !== 'CAMBIO' && v.total > 0 && (!v.fac_estado || v.fac_estado === 'RECHAZADA'))
    h += `<button class="btn chico" data-fa="${v.id}" style="padding:3px 8px">${ico('lista')} Facturar</button>`;
  return h || '<span class="muted">—</span>';
}

function pedirMotivo(titulo, texto, boton = 'Anular') {
  return new Promise(res => {
    const m = modal(titulo, `<div style="line-height:1.5;margin-bottom:12px">${texto}</div><label>Motivo</label><input id="mtM" placeholder="Ej. se cargó mal, el cliente se arrepintió">`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn rojo" id="mtOk">${ico('xc')} ${boton}</button>`, '', 'xc');
    m.alCerrar = () => res(null);
    setTimeout(() => $('#mtM', m).focus(), 40);
    const ok = () => { const v = $('#mtM', m).value.trim(); if (v.length < 4) return toast('Escribí el motivo', 'err'); m.alCerrar = null; m.cerrar(); res(v); };
    $('#mtOk', m).onclick = ok; $('#mtM', m).addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  });
}

function movimientoCaja(caja, onOk) {
  const m = modal('Retiro o ingreso de efectivo', `<div class="pago-op" id="mvT"><button type="button" data-v="RETIRO" class="act">Retiro (sacar plata)</button><button type="button" data-v="INGRESO">Ingreso (cambio)</button></div>
    <div class="g2" style="margin-top:10px"><div><label>Importe</label>${campoMonto('id="mvI"')}</div><div><label>Concepto</label><input id="mvC" placeholder="Ej. retiro del dueño"></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="mvOk">${ico('check')} Registrar</button>`, '', 'peso');
  let tipo = 'RETIRO';
  $$('#mvT [data-v]', m).forEach(b => b.onclick = () => { tipo = b.dataset.v; $$('#mvT [data-v]', m).forEach(x => x.classList.toggle('act', x === b)); });
  $('#mvOk', m).onclick = async () => {
    try { await api('/api/caja/movimiento', { tipo, importe: $('#mvI', m).value, concepto: $('#mvC', m).value, caja_id: caja ? caja.id : undefined }); m.cerrar(); toast('Registrado'); onOk && onOk(); } catch (e) { fallo(e); }
  };
}

async function cerrarCaja(caja, onOk) {
  let r; try { r = (await api('/api/caja/estado')).resumen; } catch (e) { return fallo(e); }
  const BILL = [20000, 10000, 2000, 1000, 500, 200, 100, 50, 20, 10];
  const m = modal('Cerrar la caja', `<table class="t comp">${r.medios.map(x => `<tr><td>${MEDIOS_TXT[x.medio]}</td><td class="r">${money(x.total)}</td></tr>`).join('')}
      <tr><td><b>Total cobrado</b></td><td class="r"><b>${money(r.total)}</b></td></tr>
      ${r.fiado ? `<tr><td class="muted">Vendido a cuenta corriente (no entró plata)</td><td class="r muted">${money(r.fiado)}</td></tr>` : ''}</table>
    <div class="info">${ico('info')} <span>Contá el efectivo. Podés escribir el total o la cantidad de billetes. (El sistema no te muestra cuánto tendría que haber hasta que cierres.)</span></div>
    <div class="billetes">${BILL.map(b => `<div><label>$ ${num(b)}</label><input type="number" min="0" data-b="${b}" inputmode="numeric"></div>`).join('')}</div>
    <div class="g2" style="margin-top:10px"><div><label>Efectivo contado</label>${campoMonto('id="ccT"')}</div><div><label>Observación</label><input id="ccO"></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn rojo" id="ccOk">${ico('lock')} Cerrar caja</button>`, 'ancho', 'lock');
  $$('[data-b]', m).forEach(i => i.oninput = () => { $('#ccT', m).value = fmtIn($$('[data-b]', m).reduce((a, x) => a + (+x.value || 0) * +x.dataset.b, 0)); });
  $('#ccOk', m).onclick = async () => {
    if (!$('#ccT', m).value.trim()) return toast('Escribí cuánto efectivo contaste', 'err');
    try {
      const x = await api('/api/caja/cerrar', { caja_id: caja.id, contado: $('#ccT', m).value, observacion: $('#ccO', m).value });
      m.cerrar(); toast(Math.abs(x.diferencia) < 0.01 ? 'Caja cerrada: justo' : x.diferencia < 0 ? 'Caja cerrada: faltan ' + money(-x.diferencia) : 'Caja cerrada: sobran ' + money(x.diferencia));
      window.open(`/caja/${x.id}/informe`, '_blank'); onOk && onOk();
    } catch (e) { fallo(e); }
  };
}
