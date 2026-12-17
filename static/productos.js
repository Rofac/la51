/* ================================================================ PRODUCTOS: fotos, variantes con stock, categorías, compras y movimientos */
let PR_FILTRO = { cat: '', q: '', ver: 'todos', temp: '' };

P.productos = async (main) => {
  const [cats, prods] = await Promise.all([api('/api/categorias'), api('/api/productos?todos=1')]);
  const val = prods.filter(p => p.activo).reduce((a, p) => a + p.variantes.filter(v => v.activo && v.stock > 0).reduce((b, v) => b + v.stock * (v.costo ?? p.costo ?? 0), 0), 0);
  const temps = [...new Set(prods.map(p => p.temporada).filter(Boolean))].sort(), marcas = [...new Set(prods.map(p => p.marca).filter(Boolean))].sort();
  main.innerHTML = cabecera('ropa', 'Productos y stock', `${prods.filter(p => p.activo).length} prendas · ${num(prods.filter(p => p.activo).reduce((a, p) => a + Math.max(0, p.stock), 0))} unidades${puede('informes') ? ' · stock valorizado al costo ' + money0(val) : ''}`,
    `<button class="btn" id="prCat">${ico('lista')} Categorías</button><button class="btn" id="prPre">${ico('peso')} Cambiar precios</button><button class="btn" id="prCont">${ico('check')} Contar stock</button>
     <button class="btn pri" id="prN">${ico('plus')} Nueva prenda</button>`) +
    `<div class="card filtros"><div class="pos-bus"><span>${ico('lupa')}</span><input id="prQ" placeholder="Buscar por nombre, marca, color o código" value="${esc(PR_FILTRO.q)}"></div>
      <select id="prC" style="width:auto"><option value="">Todas las categorías</option>${cats.map(c => `<option value="${c.id}" ${String(c.id) === PR_FILTRO.cat ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
      ${temps.length ? `<select id="prT" style="width:auto"><option value="">Todas las temporadas</option>${temps.map(t => `<option ${t === PR_FILTRO.temp ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
      <div class="seg" id="prV">${[['todos', 'Todos'], ['bajo', 'Poco stock'], ['inactivos', 'Dados de baja']].map(([k, t]) => `<button data-v="${k}" class="${PR_FILTRO.ver === k ? 'act' : ''}">${t}</button>`).join('')}</div></div>
    <div class="prod-grid" id="prL"></div>`;
  const pintar = () => {
    const q = PR_FILTRO.q.toLowerCase();
    const l = prods.filter(p => (PR_FILTRO.ver === 'inactivos' ? !p.activo : p.activo) && (PR_FILTRO.ver !== 'bajo' || p.bajo) && (!PR_FILTRO.cat || String(p.categoria_id) === PR_FILTRO.cat)
      && (!PR_FILTRO.temp || p.temporada === PR_FILTRO.temp) && (!q || (p.nombre + ' ' + p.marca + ' ' + p.variantes.map(v => v.nombre + ' ' + v.codigo).join(' ')).toLowerCase().includes(q)));
    $('#prL').innerHTML = l.map(p => { const vs = p.variantes.filter(v => v.activo); const tl = ordenarTalles(vs.filter(v => v.talle).map(v => v.talle));
      const cs = [...new Set(vs.map(v => v.color).filter(Boolean))];
      return `<div class="card prod" data-p="${p.id}">${imgProd(p.foto, 'prod-img')}
      <div class="prod-tx"><span class="pill" style="background:${esc(p.color_cat || '#888')}22;color:${esc(p.color_cat || '#888')}">${esc(p.categoria || 'Sin categoría')}</span>
      <b>${esc(p.nombre)}</b>${p.marca ? `<div class="muted chico">${esc(p.marca)}</div>` : ''}<div class="prod-pr">${money0(Math.min(...vs.map(v => v.precio_final), p.precio))}${new Set(vs.map(v => v.precio_final)).size > 1 ? ' a ' + money0(Math.max(...vs.map(v => v.precio_final))) : ''}</div>
      <div class="prod-st ${p.stock <= 0 ? 'cero' : p.bajo ? 'bajo' : ''}">${p.stock <= 0 ? 'Sin stock' : num(p.stock) + ' en stock'}</div>
      ${tl.length ? `<div class="prod-vs">${tl.map(t => { const n = vs.filter(v => v.talle === t).reduce((a, v) => a + v.stock, 0); return `<span class="${n <= 0 ? 'cero' : ''}">${esc(t)} <b>${num(n)}</b></span>`; }).join('')}</div>` : ''}
      ${cs.length > 1 ? `<div class="muted chico">${cs.map(esc).join(' · ')}</div>` : ''}</div></div>`; }).join('') || `<div class="card vacio-g">${ico('ropa')}<p>${prods.length ? 'No hay prendas con ese filtro.' : 'Cargá tu primera prenda con fotos, precio, talles y colores.'}</p></div>`;
  };
  pintar();
  $('#prQ').oninput = e => { PR_FILTRO.q = e.target.value.trim(); pintar(); };
  $('#prC').onchange = e => { PR_FILTRO.cat = e.target.value; pintar(); };
  if ($('#prT')) $('#prT').onchange = e => { PR_FILTRO.temp = e.target.value; pintar(); };
  $('#prV').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; PR_FILTRO.ver = b.dataset.v; $$('#prV button').forEach(x => x.classList.toggle('act', x === b)); pintar(); };
  $('#prL').onclick = e => { const c = e.target.closest('[data-p]'); if (c) ir('producto', c.dataset.p); };
  $('#prN').onclick = () => ir('producto', 'nuevo');
  $('#prCat').onclick = () => editarCategorias(cats);
  $('#prPre').onclick = () => cambiarPrecios(cats, temps, marcas);
  $('#prCont').onclick = () => contarStock(prods.filter(p => p.activo));
  if (!puede('productos')) ['#prN', '#prCat', '#prCont', '#prPre'].forEach(s => $(s).style.display = 'none');
};

function cambiarPrecios(cats, temps, marcas) {
  const m = modal('Cambiar precios', `<p class="muted" style="margin-top:0">Sube o baja el precio de venta de muchas prendas juntas. Ej. <b>15</b> para aumentar un 15% · <b>-30</b> para liquidar con 30% de descuento.</p>
    <div class="g"><div><label>Categoría</label><select id="cpC"><option value="">Todas</option>${opciones(cats, '')}</select></div>
      <div><label>Temporada</label><select id="cpT"><option value="">Todas</option>${temps.map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
      <div><label>Marca</label><select id="cpM"><option value="">Todas</option>${marcas.map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
      <div><label>Porcentaje (%)</label><input id="cpP" inputmode="decimal" placeholder="Ej. 15 o -30"></div>
      <div><label>Redondear a</label><select id="cpR"><option value="0">No redondear</option><option value="10">$ 10</option><option value="100" selected>$ 100</option><option value="500">$ 500</option><option value="1000">$ 1.000</option></select></div></div>
    <div class="ayuda" id="cpE"></div>`, `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="cpOk">${ico('check')} Cambiar precios</button>`, '', 'peso');
  const ej = () => { const x = aNum($('#cpP', m).value), r = +$('#cpR', m).value; if (!x) return $('#cpE', m).textContent = '';
    let v = 20000 * (1 + x / 100); if (r) v = Math.round(v / r) * r; $('#cpE', m).textContent = `Ejemplo: una prenda de $ 20.000 queda en ${money0(v)}`; };
  $('#cpP', m).oninput = ej; $('#cpR', m).onchange = ej;
  $('#cpOk', m).onclick = async () => {
    const x = aNum($('#cpP', m).value); if (!x) return toast('Escribí el porcentaje', 'err');
    if (!await confirmar(`¿${x > 0 ? 'Aumentar' : 'Bajar'} un ${num(Math.abs(x))}% el precio de ${$('#cpC', m).value || $('#cpT', m).value || $('#cpM', m).value ? 'las prendas elegidas' : '<b>TODAS</b> las prendas'}?`, 'Sí, cambiar', false)) return;
    try { const r = await api('/api/productos/precios', { categoria_id: $('#cpC', m).value, temporada: $('#cpT', m).value, marca: $('#cpM', m).value, porcentaje: $('#cpP', m).value, redondeo: $('#cpR', m).value });
      m.cerrar(); toast(`Precios cambiados en ${r.productos} prendas`); recargar(); } catch (e) { fallo(e); }
  };
}

function editarCategorias(cats) {
  const m = modal('Categorías', `<table class="t comp"><tbody>${cats.map(c => `<tr><td><input type="color" data-col="${c.id}" value="${esc(c.color)}" style="width:42px;padding:2px"></td>
      <td><input data-nom="${c.id}" value="${esc(c.nombre)}"></td><td class="muted chico">${c.productos} productos</td><td><button class="ab" data-baja="${c.id}" data-tip="Quitar" style="color:var(--rojo)">${ico('trash')}</button></td></tr>`).join('')}</tbody></table>
    <div class="inl" style="margin-top:10px"><input id="ctN" placeholder="Nueva categoría (ej. Remeras, Jeans)"><button class="btn" id="ctA">${ico('plus')} Agregar</button></div>`,
    `<button class="btn pri" id="ctOk">Guardar</button>`, '', 'lista');
  $('#ctA', m).onclick = async () => { try { await api('/api/categorias', { nombre: $('#ctN', m).value }); m.cerrar(); editarCategorias(await api('/api/categorias')); } catch (e) { fallo(e); } };
  m.onclick = async e => { const b = e.target.closest('[data-baja]'); if (!b) return; const c = cats.find(x => x.id === +b.dataset.baja);
    if (c.productos && !await confirmar(`"${esc(c.nombre)}" tiene ${c.productos} productos. ¿Quitarla igual? (los productos quedan sin categoría a la vista)`, 'Quitar')) return;
    await api('/api/categorias', { ...c, activo: 0 }); m.cerrar(); editarCategorias(await api('/api/categorias')); };
  $('#ctOk', m).onclick = async () => {
    try { for (const c of cats) await api('/api/categorias', { id: c.id, nombre: $(`[data-nom="${c.id}"]`, m).value, color: $(`[data-col="${c.id}"]`, m).value, activo: 1 });
      if ($('#ctN', m).value.trim()) await api('/api/categorias', { nombre: $('#ctN', m).value });
      m.cerrar(); toast('Categorías guardadas'); recargar(); } catch (e) { fallo(e); }
  };
}

function contarStock(prods) {
  const filas = prods.flatMap(p => p.variantes.filter(v => v.activo).map(v => ({ v, p })));
  const m = modal('Contar stock', `<p class="muted">Escribí cuánto hay de verdad en los que contaste. Los que dejes vacíos no cambian. Queda registrada la diferencia.</p>
    <input id="csQ" placeholder="Filtrar" style="margin-bottom:8px"><div style="max-height:55vh;overflow:auto"><table class="t comp"><thead><tr><th>Producto</th><th class="r">Sistema</th><th style="width:110px">Contado</th></tr></thead><tbody>
    ${filas.map(({ v, p }) => `<tr data-txt="${esc((p.nombre + ' ' + v.nombre).toLowerCase())}"><td>${esc(p.nombre)}${v.nombre ? ` <span class="muted">· ${esc(v.nombre)}</span>` : ''}</td><td class="r">${num(v.stock)}</td>
      <td><input data-v="${v.id}" inputmode="decimal" style="padding:6px"></td></tr>`).join('')}</tbody></table></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="csOk">${ico('check')} Guardar conteo</button>`, 'ancho', 'check');
  $('#csQ', m).oninput = e => { const q = e.target.value.toLowerCase(); $$('[data-txt]', m).forEach(r => r.style.display = r.dataset.txt.includes(q) ? '' : 'none'); };
  $('#csOk', m).onclick = async () => {
    const items = $$('[data-v]', m).filter(i => i.value.trim() !== '').map(i => ({ variante_id: +i.dataset.v, real: i.value }));
    if (!items.length) return toast('No contaste nada', 'err');
    try { const r = await api('/api/stock/ajuste', { items, motivo: 'Conteo de stock' }); m.cerrar(); toast(`Listo: ${r.cambios} con diferencia`); recargar(); } catch (e) { fallo(e); }
  };
}

/* ---------------------------------------------------------------- una prenda: datos, fotos, talles x colores con su stock */
P.producto = async (main, id) => {
  const cats = await api('/api/categorias');
  const nuevo = id === 'nuevo' || !id;
  const p = nuevo ? { nombre: '', precio: '', costo: '', stock_minimo: 0, activo: 1, en_catalogo: 1, marca: '', temporada: '', categoria_id: PR_FILTRO.cat || '', variantes: [], fotos: [] }
    : await api('/api/productos/' + id);
  const editable = puede('productos'), verCosto = puede('informes') || editable;
  let vars = p.variantes.map(v => ({ ...v }));
  let verBaja = false;
  main.innerHTML = cabecera('ropa', nuevo ? 'Nueva prenda' : p.nombre, nuevo ? 'Nombre, precio, fotos, talles, colores y stock' : `${num(p.stock)} en stock${p.vendidos_30 ? ' · ' + num(p.vendidos_30) + ' vendidas en 30 días' : ''}`,
    `<button class="btn" id="peV">${ico('izq')} Volver</button>${!nuevo ? `<button class="btn" id="peEt">${ico('etiqueta')} Etiquetas</button>` : ''}${editable ? `<button class="btn verde grande" id="peOk">${ico('check')} Guardar</button>` : ''}`) +
    `<div class="cols2 prod-ed"><div>
      <div class="card"><h3>${ico('ropa')} Datos</h3><div class="g" id="peF">
        <div class="full"><label>Nombre</label><input name="nombre" value="${esc(p.nombre)}" placeholder="Ej. Remera oversize de algodón"></div>
        <div><label>Categoría</label><select name="categoria_id">${opciones(cats, p.categoria_id, 'Sin categoría')}</select></div>
        <div><label>Marca (opcional)</label><input name="marca" value="${esc(p.marca || '')}" list="peMar"></div>
        <div><label>Precio de venta</label>${campoMonto('name="precio"', p.precio)}</div>
        ${verCosto ? `<div><label>Costo</label>${campoMonto('name="costo"', p.costo)}<div class="ayuda" id="peMg"></div></div>` : ''}
        <div><label>Temporada (opcional)</label><input name="temporada" value="${esc(p.temporada || '')}" placeholder="Ej. Verano 2027" list="peTem"></div>
        <div><label>Avisar cuando quede (por talle/color)</label><input name="stock_minimo" inputmode="decimal" value="${esc(fmtIn(p.stock_minimo || 0))}"></div>
        <div class="full"><label>Descripción (sale en el catálogo)</label><textarea name="descripcion" placeholder="Ej. Algodón peinado, calce holgado">${esc(p.descripcion || '')}</textarea></div>
        <div class="full inl" style="gap:18px"><label class="chk"><input type="checkbox" name="en_catalogo" ${p.en_catalogo ? 'checked' : ''}> Mostrar en el catálogo</label>
          ${nuevo ? '' : `<label class="chk"><input type="checkbox" name="activo" ${p.activo ? 'checked' : ''}> A la venta</label>`}</div></div>
        <datalist id="peMar"></datalist><datalist id="peTem"></datalist></div>
      <div class="card"><h3>${ico('lista')} Talles, colores y stock</h3>
        ${editable ? `<label>Talles</label><div class="chips-t" id="peTa"></div>
          <div class="inl" style="gap:6px"><span class="muted chico">Agregar:</span><button class="btn chico" data-set="letras">${esc(CFG().talles_letras || 'XS,S,M,L,XL,XXL').replace(/,/g, ' ')}</button>
            <button class="btn chico" data-set="numeros">${esc(CFG().talles_numeros || '34,36,38,40,42,44,46,48').replace(/,/g, ' ')}</button><button class="btn chico" data-set="ninos">Niños ${esc(CFG().talles_ninos || '2,4,6,8,10,12,14,16').replace(/,/g, ' ')}</button>
            <input id="peTaN" placeholder="Otro talle" style="width:110px;padding:6px 8px"></div>
          <label style="margin-top:12px">Colores</label><div class="chips-t" id="peCo"></div>
          <div class="inl" style="gap:6px"><input id="peCoN" placeholder="Escribí un color y Enter (ej. Negro)" style="max-width:280px;padding:6px 8px"><button class="btn chico" id="peCoA">${ico('plus')} Agregar color</button></div>` : ''}
        <div style="margin-top:14px" class="tabla-x" id="peGr"></div>
        <div class="muted chico" id="peGrAy" style="margin-top:6px"></div>
        <details style="margin-top:10px"><summary class="chico" style="cursor:pointer;font-weight:700">Precio distinto por talle o color · códigos de barras</summary><div id="peVL" style="margin-top:8px"></div></details></div>
    </div><div>
      <div class="card"><div class="inl" style="justify-content:space-between"><h3 style="margin:0">${ico('camara')} Fotos</h3>
        ${editable ? `<label class="btn pri chico" style="margin:0">${ico('plus')} Agregar fotos<input type="file" id="peFo" accept="image/*" multiple hidden></label>` : ''}</div>
        ${nuevo ? '<p class="muted chico">Podés elegir las fotos ahora: se suben al guardar. Desde el celular, te deja sacarlas con la cámara.</p>' : '<p class="muted chico">La primera es la principal (sale en la caja y en el catálogo). Podés indicar de qué color es cada foto.</p>'}
        <div class="fotos" id="peFL"></div></div>
      ${!nuevo && p.movimientos && p.movimientos.length ? `<div class="card"><h3>${ico('hist')} Últimos movimientos</h3><div style="max-height:320px;overflow:auto"><table class="t comp"><tbody>
        ${p.movimientos.map(x => `<tr><td class="chico">${dmyh(x.fecha)}</td><td>${esc(TIPO_MOV[x.tipo] || x.tipo)}${x.variante ? ` <span class="muted">· ${esc(x.variante)}</span>` : ''}<div class="muted chico">${esc(x.motivo)}</div></td>
          <td class="r ${x.cantidad < 0 ? 'neg' : 'pos'}"><b>${x.cantidad > 0 ? '+' : ''}${num(x.cantidad)}</b></td></tr>`).join('')}</tbody></table></div></div>` : ''}
    </div></div>`;
  api('/api/productos?todos=1').then(l => { $('#peMar') && ($('#peMar').innerHTML = [...new Set(l.map(x => x.marca).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join(''));
    $('#peTem') && ($('#peTem').innerHTML = [...new Set(l.map(x => x.temporada).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')); }).catch(() => {});
  const cambio = () => { SIN_GUARDAR = 'La prenda tiene cambios sin guardar.'; };
  const vivas = () => vars.filter(v => v.activo !== 0);
  const talles = () => ordenarTalles(vars.filter(v => verBaja || v.activo !== 0).map(v => v.talle || ''));
  const colores = () => [...new Set(vars.filter(v => verBaja || v.activo !== 0).map(v => v.color || ''))];
  const pintarChips = () => {
    if (!editable) return;
    const tl = [...new Set(vivas().map(v => v.talle).filter(Boolean))], cl = [...new Set(vivas().map(v => v.color).filter(Boolean))];
    $('#peTa').innerHTML = ordenarTalles(tl).map(t => `<button class="act" data-qt="${esc(t)}" title="Quitar el talle">${esc(t)} ✕</button>`).join('') || '<span class="muted chico">Sin talles (talle único)</span>';
    $('#peCo').innerHTML = cl.map(c => `<button class="act" data-qc="${esc(c)}" title="Quitar el color">${esc(c)} ✕</button>`).join('') || '<span class="muted chico">Sin colores (un solo color)</span>';
  };
  const pintarGrid = () => {
    if (!vars.length) vars.push({ talle: '', color: '', stock_inicial: '' });
    const tl = talles(), cl = colores();
    const celda = (t, c) => { const i = vars.findIndex(v => (v.talle || '') === t && (v.color || '') === c); if (i < 0) return '<td></td>'; const v = vars[i];
      if (v.activo === 0) return `<td><span class="st off" data-re="${i}" title="Dado de baja: tocá para volver a venderlo">${num(v.stock)}</span></td>`;
      if (v.id) return `<td><span class="st ${v.stock <= 0 ? 'cero' : ''}" ${editable ? `data-aj="${i}" title="Ajustar stock"` : ''}>${num(v.stock)}</span></td>`;
      return `<td><input data-si="${i}" inputmode="numeric" value="${esc(v.stock_inicial || '')}" placeholder="0" ${editable ? '' : 'disabled'}></td>`; };
    $('#peGr').innerHTML = `<table class="tcg"><thead><tr><th></th>${tl.map(t => `<th>${esc(t || (tl.length > 1 ? '—' : 'Talle único'))}</th>`).join('')}</tr></thead><tbody>
      ${cl.map(c => `<tr><th>${esc(c || (cl.length > 1 ? '—' : tl.length > 1 || tl[0] ? 'Stock' : 'Stock'))}</th>${tl.map(t => celda(t, c)).join('')}</tr>`).join('')}</tbody></table>`;
    const tot = vivas().reduce((a, v) => a + (v.id ? v.stock : aNum(v.stock_inicial) || 0), 0);
    $('#peGrAy').innerHTML = (vars.some(v => !v.id) ? 'Escribí cuántas hay de cada talle y color (lo que no tenés, dejalo vacío). ' : 'Tocá un número para corregir el stock. Para mercadería nueva usá <b>Compras</b>. ')
      + `Total: <b id="peTot">${num(tot)}</b>` + (vars.some(v => v.activo === 0) ? ` · <a href="#" id="peVB">${verBaja ? 'Ocultar' : 'Ver'} dados de baja</a>` : '');
    $$('#peGr [data-si]').forEach(x => x.oninput = () => { vars[+x.dataset.si].stock_inicial = x.value; cambio();
      $('#peTot').textContent = num(vivas().reduce((a, v) => a + (v.id ? v.stock : aNum(v.stock_inicial) || 0), 0)); });
    if ($('#peVB')) $('#peVB').onclick = e => { e.preventDefault(); verBaja = !verBaja; pintarGrid(); };
    pintarChips(); pintarVars();
  };
  const pintarVars = () => {
    $('#peVL').innerHTML = `<div class="tabla-x"><table class="t comp vars-t"><thead><tr><th>Talle · color</th><th>Código</th><th>Precio <span class="muted">(si cambia)</span></th>${verCosto ? '<th>Costo</th>' : ''}</tr></thead><tbody>
      ${vars.map((v, i) => v.activo === 0 && !verBaja ? '' : `<tr class="${v.activo === 0 ? 'anulado' : ''}"><td><b>${esc([v.talle, v.color].filter(Boolean).join(' · ') || 'Único')}</b></td>
        <td><input data-k="codigo" data-i="${i}" value="${esc(v.codigo || '')}" placeholder="automático" style="width:120px"></td>
        <td><input data-k="precio" data-i="${i}" class="monto" inputmode="decimal" value="${esc(v.precio === null || v.precio === undefined ? '' : fmtIn(v.precio))}" placeholder="igual" style="width:100px"></td>
        ${verCosto ? `<td><input data-k="costo" data-i="${i}" class="monto" inputmode="decimal" value="${esc(v.costo === null || v.costo === undefined ? '' : fmtIn(v.costo))}" placeholder="igual" style="width:100px"></td>` : ''}</tr>`).join('')}</tbody></table></div>
      <div class="ayuda">Si dejás el código vacío, el sistema le pone uno para la etiqueta. Si la prenda ya trae código de barras de fábrica, pasalo con el lector acá.</div>`;
    $$('#peVL [data-k]').forEach(inp => inp.oninput = () => { vars[+inp.dataset.i][inp.dataset.k] = inp.value; cambio(); });
    if (!editable) $$('#peVL input').forEach(i => i.disabled = true);
  };
  /* agrega talles o colores: crea las combinaciones que falten */
  const agregar = (lista, campo) => {
    lista = lista.map(x => String(x).trim()).filter(Boolean);
    if (!lista.length) return;
    const otro = campo === 'talle' ? 'color' : 'talle';
    for (const x of lista) {
      const existe = vars.filter(v => (v[campo] || '').toLowerCase() === x.toLowerCase());
      if (existe.length) { existe.forEach(v => v.activo = 1); continue; }
      const vacias = vars.filter(v => !(v[campo] || '') && v.activo !== 0);
      if (vacias.length && !vars.some(v => (v[campo] || '') && v.activo !== 0)) { vacias.forEach(v => v[campo] = x); continue; }   // el primer talle/color: se lo pone a lo que ya había
      const otros = [...new Set(vivas().map(v => v[otro] || ''))];
      (otros.length ? otros : ['']).forEach(o => vars.push({ [campo]: x, [otro]: o, stock_inicial: '' }));
    }
    cambio(); pintarGrid();
  };
  const quitar = async (val, campo) => {
    const afect = vars.filter(v => (v[campo] || '') === val && v.activo !== 0);
    const conStock = afect.filter(v => v.id && v.stock > 0).reduce((a, v) => a + v.stock, 0);
    if (conStock && !await confirmar(`Quedan <b>${num(conStock)}</b> en stock de ${campo === 'talle' ? 'talle' : 'color'} ${esc(val)}. ¿Dejar de venderlo igual?`, 'Dejar de vender')) return;
    afect.forEach(v => { if (v.id) v.activo = 0; else vars.splice(vars.indexOf(v), 1); });
    if (!vivas().length) vars.push(campo === 'talle' ? { talle: '', color: afect[0].color || '', stock_inicial: '' } : { talle: afect[0].talle || '', color: '', stock_inicial: '' });
    cambio(); pintarGrid();
  };
  let pendientes = [];
  const pintarFotos = () => {
    const cl = [...new Set(vars.filter(v => v.id && v.color).map(v => v.color))];
    $('#peFL').innerHTML = (p.fotos || []).map((f, i) => { const vf = vars.find(v => v.id === f.variante_id);
      return `<div class="foto ${i === 0 ? 'ppal' : ''}"><img src="${fotoUrl(f.archivo)}" data-big="${f.archivo}">
      ${editable ? `<div class="foto-b">${i ? `<button class="ab" data-ppal="${f.id}" data-tip="Poner como principal">${ico('pin')}</button>` : '<span class="pill ATENDIDO">Principal</span>'}
      ${cl.length > 1 ? `<select data-fv="${f.id}" title="¿De qué color es?"><option value="">Todos los colores</option>${cl.map(c => { const v = vars.find(x => x.id && x.color === c);
        return `<option value="${v.id}" ${vf && vf.color === c ? 'selected' : ''}>${esc(c)}</option>`; }).join('')}</select>` : ''}
      <button class="ab" data-bf="${f.id}" style="color:var(--rojo)">${ico('trash')}</button></div>` : ''}</div>`; }).join('') +
      pendientes.map(f => `<div class="foto pend"><img src="${URL.createObjectURL(f)}"><span class="pill naranja">Se sube al guardar</span></div>`).join('') ||
      `<div class="muted" style="padding:20px;text-align:center">${ico('camara')}<br>Sin fotos</div>`;
  };
  const margen = () => { const pr = aNum($('[name=precio]').value), co = $('[name=costo]') ? aNum($('[name=costo]').value) : NaN;
    if ($('#peMg')) $('#peMg').textContent = pr > 0 && co > 0 ? `Ganás ${money0(pr - co)} (${num(Math.round((pr - co) / pr * 100))}% del precio)` : ''; };
  pintarFotos(); pintarGrid(); margen();
  if (!editable) $$('#peF input, #peF select, #peF textarea').forEach(i => i.disabled = true);
  $('#peF').oninput = () => { margen(); cambio(); };
  $('#peV').onclick = () => ir('productos');
  if ($('#peEt')) $('#peEt').onclick = () => imprimirEtiquetas(p, vars.filter(v => v.id && v.activo !== 0));
  $('#peGr').onclick = e => {
    const j = e.target.closest('[data-aj]'); if (j) return ajustarStock(vars[+j.dataset.aj], p);
    const r = e.target.closest('[data-re]'); if (r && editable) { vars[+r.dataset.re].activo = 1; cambio(); pintarGrid(); }
  };
  if (!editable) return;
  $$('[data-set]').forEach(b => b.onclick = () => agregar((CFG()['talles_' + b.dataset.set] || '').split(','), 'talle'));
  $('#peTaN').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); agregar(e.target.value.split(','), 'talle'); e.target.value = ''; } });
  $('#peTaN').addEventListener('change', e => { if (e.target.value.trim()) { agregar(e.target.value.split(','), 'talle'); e.target.value = ''; } });
  const addColor = () => { agregar($('#peCoN').value.split(','), 'color'); $('#peCoN').value = ''; $('#peCoN').focus(); };
  $('#peCoN').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addColor(); } });
  $('#peCoA').onclick = addColor;
  $('#peTa').onclick = e => { const b = e.target.closest('[data-qt]'); if (b) quitar(b.dataset.qt, 'talle'); };
  $('#peCo').onclick = e => { const b = e.target.closest('[data-qc]'); if (b) quitar(b.dataset.qc, 'color'); };
  $('#peFo').onchange = async e => {
    const fs = [...e.target.files]; e.target.value = '';
    if (nuevo) { pendientes = pendientes.concat(fs); return pintarFotos(); }
    try { await subirFotos(p.id, fs); } catch (x) { fallo(x); } recargarSinPerder();
  };
  const recargarSinPerder = async () => { const x = await api('/api/productos/' + p.id); p.fotos = x.fotos; pintarFotos(); };
  $('#peFL').onclick = async e => {
    const big = e.target.closest('[data-big]'); if (big && !e.target.closest('.foto-b')) return window.open(fotoUrl(big.dataset.big, false), '_blank');
    const pp = e.target.closest('[data-ppal]'); if (pp) { await api('/api/fotos/' + pp.dataset.ppal, { principal: 1 }); return recargarSinPerder(); }
    const bf = e.target.closest('[data-bf]'); if (bf && await confirmar('¿Borrar esta foto?', 'Borrar')) { await api('/api/fotos/' + bf.dataset.bf, undefined, 'DELETE'); recargarSinPerder(); }
  };
  $('#peFL').onchange = async e => { const s = e.target.closest('[data-fv]'); if (s) { await api('/api/fotos/' + s.dataset.fv, { variante_id: s.value }); toast('Listo'); } };
  $('#peOk').onclick = async () => {
    const d = leer($('#peF')); d.id = nuevo ? undefined : p.id; if (nuevo) d.activo = 1;
    if (!d.nombre.trim()) return toast('Escribí el nombre de la prenda', 'err');
    d.variantes = vars.filter(v => v.id || v.activo !== 0).map(v => ({ id: v.id, talle: v.talle || '', color: v.color || '', codigo: v.codigo, precio: v.precio === null || v.precio === undefined ? '' : v.precio,
      costo: v.costo === null || v.costo === undefined ? '' : v.costo, stock_inicial: v.stock_inicial, activo: v.activo === 0 ? 0 : 1 }));
    try {
      const r = await api('/api/productos', d); SIN_GUARDAR = '';
      if (pendientes.length) { try { await subirFotos(r.id, pendientes); } catch (x) { fallo(x); } }
      toast('Prenda guardada'); ir('producto', r.id);
    } catch (x) { fallo(x); }
  };
};

/* imprimir etiquetas con código de barras: cuántas de cada talle/color */
function imprimirEtiquetas(p, vs, inicial) {
  const m = modal('Imprimir etiquetas · ' + esc(p.nombre), `<p class="muted" style="margin-top:0">¿Cuántas etiquetas de cada una? (por defecto, una por cada prenda en stock)</p>
    <div style="max-height:45vh;overflow:auto"><table class="t comp"><tbody>${vs.map(v => `<tr><td><b>${esc([v.talle, v.color].filter(Boolean).join(' · ') || v.nombre || 'Único')}</b> <span class="muted chico">${esc(v.codigo || '')}</span></td>
      <td style="width:90px"><input data-et="${v.id}" inputmode="numeric" value="${inicial ? (inicial[v.id] || 0) : Math.max(0, v.stock)}" style="padding:6px"></td></tr>`).join('')}</tbody></table></div>
    <div class="g" style="margin-top:10px"><div><label>Papel</label><select id="etF"><option value="a4">Hoja A4 de 24 etiquetas (3 x 8)</option><option value="rollo">Impresora de etiquetas (50 x 30 mm)</option></select></div>
      <div><label>Etiquetas ya usadas de la hoja</label><input id="etS" inputmode="numeric" value="0"><div class="ayuda">Si la hoja está empezada, para que arranque en la siguiente.</div></div>
      <div class="full"><label class="chk"><input type="checkbox" id="etP" checked> Con el precio</label></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="etOk">${ico('print')} Ver etiquetas</button>`, '', 'etiqueta');
  try { const f = localStorage.getItem('etFormato'); if (f) $('#etF', m).value = f; } catch (e) {}
  $('#etOk', m).onclick = () => {
    const it = $$('[data-et]', m).map(i => [i.dataset.et, parseInt(i.value) || 0]).filter(x => x[1] > 0);
    if (!it.length) return toast('Poné al menos una etiqueta', 'err');
    try { localStorage.setItem('etFormato', $('#etF', m).value); } catch (e) {}
    window.open(`/etiquetas?items=${it.map(x => x.join(':')).join(',')}&formato=${$('#etF', m).value}&precio=${$('#etP', m).checked ? 1 : 0}&saltar=${parseInt($('#etS', m).value) || 0}`, '_blank'); m.cerrar();
  };
}
const TIPO_MOV = { COMPRA: 'Compra', VENTA: 'Venta', DEVOLUCION: 'Cambio / devolución', PEDIDO: 'Pedido o apartado', ANULACION: 'Anulación', CANCELACION: 'Pedido / apartado cancelado o modificado', AJUSTE: 'Ajuste', INICIAL: 'Stock inicial' };

async function subirFotos(pid, archivos) {
  const fd = new FormData(); archivos.forEach(f => fd.append('fotos', f));
  toast('Subiendo fotos…');
  const r = await fetch(`/api/productos/${pid}/fotos`, { method: 'POST', body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'No se pudieron subir las fotos');
  toast(archivos.length === 1 ? 'Foto subida' : `${archivos.length} fotos subidas`);
}

function ajustarStock(v, p) {
  const m = modal(`Ajustar stock · ${esc(p.nombre)}${v.nombre ? ' · ' + esc(v.nombre) : ''}`, `<p>Hoy dice <b>${num(v.stock)}</b>. ¿Cuántos hay de verdad?</p>
    <div class="g2"><div><label>Hay</label><input id="ajR" inputmode="decimal" value="${esc(num(v.stock))}"></div><div><label>Motivo</label>
    <select id="ajM"><option>Conteo</option><option>Rotura</option><option>Se perdió / robo</option><option>Regalo / muestra</option><option>Falla / mancha</option><option>Uso interno / vidriera</option><option>Otro</option></select></div></div>
    <div class="ayuda">Para la mercadería que compraste usá <b>Compras</b> (así queda el costo y el proveedor).</div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ajOk">Guardar</button>`, '', 'check');
  setTimeout(() => { $('#ajR', m).focus(); $('#ajR', m).select(); }, 40);
  $('#ajOk', m).onclick = async () => { try { await api('/api/stock/ajuste', { variante_id: v.id, real: $('#ajR', m).value, motivo: $('#ajM', m).value }); m.cerrar(); toast('Stock ajustado'); SIN_GUARDAR = ''; recargar(); } catch (e) { fallo(e); } };
}

/* ---------------------------------------------------------------- COMPRAS a proveedores */
P.compras = async (main) => {
  const l = await api('/api/compras');
  main.innerHTML = cabecera('bajar', 'Compras', 'Mercadería que entra: suma stock, guarda el costo e imprime las etiquetas', puede('compras') ? `<button class="btn pri" id="coN">${ico('plus')} Cargar compra</button>` : '') +
    `<div class="card">${l.length ? `<div class="tabla-x"><table class="t"><thead><tr><th>Fecha</th><th>Proveedor</th><th>Productos</th><th class="r">Total</th><th></th></tr></thead><tbody>
    ${l.map(c => `<tr class="${c.estado === 'ANULADA' ? 'anulado' : ''}"><td>${dmy(c.fecha)}</td><td><b>${esc(c.proveedor || '—')}</b>${c.comprobante ? `<div class="muted chico">${esc(c.comprobante)}</div>` : ''}</td>
      <td class="chico">${esc(c.items.map(i => num(i.cantidad) + ' ' + i.descripcion).join(' · '))}</td><td class="r"><b>${money(c.total)}</b>${c.medio ? `<div class="muted chico">${MEDIOS[c.medio] || ''}</div>` : ''}</td>
      <td><div class="acc">${c.estado === 'ACTIVA' ? `<button class="ab gris" data-et="${c.id}" data-tip="Etiquetas de esta compra">${ico('etiqueta')}</button>` : ''}${c.estado === 'ACTIVA' && puede('compras') ? `<button class="ab rosa" data-an="${c.id}" data-tip="Anular">${ico('xc')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="vacio-g">${ico('bajar')}<p>Cuando te llega mercadería, cargala acá: suma el stock y actualiza el costo.</p></div>`}</div>`;
  if ($('#coN')) $('#coN').onclick = nuevaCompra;
  main.onclick = async e => { const et = e.target.closest('[data-et]'); if (et) return etiquetasCompra(et.dataset.et);
    const b = e.target.closest('[data-an]'); if (!b) return; const mot = await pedirMotivo('Anular compra', 'Se resta del stock lo que había entrado con esta compra.');
    if (mot) { try { await api(`/api/compras/${b.dataset.an}/anular`, { motivo: mot }); toast('Compra anulada'); recargar(); } catch (x) { fallo(x); } } };
};

async function nuevaCompra() {
  const prods = await api('/api/productos');
  const m = modal('Cargar compra', `<div class="g"><div><label>Fecha</label><input type="date" name="fecha" value="${hoy()}"></div><div><label>Proveedor</label><input name="proveedor"></div>
      <div><label>N° de factura / remito</label><input name="comprobante"></div><div><label>Cómo se pagó</label><select name="medio"><option value="">—</option>${opcMedios('')}</select></div></div>
    <div class="sep-t">Prendas que entraron</div>
    <div class="pos-bus"><span>${ico('lupa')}</span><input id="ncQ" placeholder="Buscá la prenda (o pasá un código) y elegila" list="ncDL" autocomplete="off"></div>
    <datalist id="ncDL">${prods.map(p => `<option value="${esc(p.nombre)}">`).join('')}</datalist>
    <div id="ncL"></div>
    <div class="inl" style="justify-content:space-between;margin-top:10px"><label class="chk"><input type="checkbox" id="ncCo" checked> Actualizar el costo de cada prenda</label>
      <label class="chk"><input type="checkbox" id="ncCaja"> Lo pagué con la plata de la caja</label><b id="ncT"></b></div>
    <div class="ayuda">Para una prenda nueva, primero cargala en Productos (con sus talles y colores, sin stock) y después cargá la compra.</div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ncOk">${ico('check')} Guardar compra</button>`, 'xl', 'bajar');
  const bloques = [];
  const tot = () => $('#ncT', m).textContent = 'Total ' + money(bloques.reduce((a, b) => a + $$('[data-c]', b.el).reduce((x, i) => x + (aNum(i.value) || 0), 0) * (aNum($('.ncK', b.el).value) || 0), 0))
    + ' · ' + num(bloques.reduce((a, b) => a + $$('[data-c]', b.el).reduce((x, i) => x + (aNum(i.value) || 0), 0), 0)) + ' prendas';
  const agregar = (p, vid) => {
    let b = bloques.find(x => x.p.id === p.id);
    if (!b) {
      const vs = p.variantes.filter(v => v.activo), tl = ordenarTalles(vs.map(v => v.talle || '')), cl = [...new Set(vs.map(v => v.color || ''))];
      const el = document.createElement('div'); el.className = 'card'; el.style.margin = '8px 0'; el.style.padding = '10px';
      el.innerHTML = `<div class="inl" style="justify-content:space-between"><b>${esc(p.nombre)}</b><div class="inl" style="gap:6px"><span class="chico">Costo c/u</span>${campoMonto('class="ncK" style="width:110px"', p.variantes[0].costo ?? p.costo)}
        <button class="ab" style="color:var(--rojo)" data-x>${ico('x')}</button></div></div>
        <div class="tabla-x"><table class="tcg"><thead><tr><th></th>${tl.map(t => `<th>${esc(t || 'Cant.')}</th>`).join('')}</tr></thead><tbody>
        ${cl.map(c => `<tr><th>${esc(c)}</th>${tl.map(t => { const v = vs.find(x => (x.talle || '') === t && (x.color || '') === c); return v ? `<td><input data-c="${v.id}" inputmode="numeric" placeholder="0"></td>` : '<td></td>'; }).join('')}</tr>`).join('')}</tbody></table></div>`;
      $('#ncL', m).appendChild(el); b = { p, el }; bloques.push(b);
      $('[data-x]', el).onclick = () => { el.remove(); bloques.splice(bloques.indexOf(b), 1); tot(); };
      el.oninput = tot;
    }
    if (vid) { const i = $(`[data-c="${vid}"]`, b.el); i.value = (parseInt(i.value) || 0) + 1; }
    setTimeout(() => ($(vid ? `[data-c="${vid}"]` : '[data-c]', b.el) || {}).focus?.(), 30); tot();
  };
  const elegir = async () => { const t = $('#ncQ', m).value.trim(); if (!t) return;
    let p = prods.find(x => x.nombre === t), vid = null;
    if (!p) { const r = await api('/api/buscar?q=' + encodeURIComponent(t)); if (r.resultados.length) { p = prods.find(x => x.id === r.resultados[0].producto_id); if (r.exacto) vid = r.resultados[0].id; } }
    if (!p) return toast('No encontré esa prenda', 'err');
    $('#ncQ', m).value = ''; agregar(p, vid); };
  $('#ncQ', m).addEventListener('change', elegir);
  $('#ncQ', m).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); elegir(); } });
  $('#ncOk', m).onclick = async () => {
    const d = leer($('.g', m));
    d.items = bloques.flatMap(b => $$('[data-c]', b.el).filter(i => aNum(i.value) > 0).map(i => ({ variante_id: +i.dataset.c, cantidad: i.value, costo: $('.ncK', b.el).value })));
    if (!d.items.length) return toast('Cargá al menos una prenda con su cantidad', 'err');
    d.actualizar_costo = $('#ncCo', m).checked; d.de_la_caja = $('#ncCaja', m).checked;
    try { const r = await api('/api/compras', d); m.cerrar();
      const k = modal('Compra guardada', `<div class="cob-tot">${money(r.total)}</div><p style="text-align:center">Ya se sumó al stock. ¿Imprimís las etiquetas con código de barras para estas prendas?</p>`,
        `<button class="btn" data-cerrar>Ahora no</button><button class="btn pri" id="ncEt">${ico('etiqueta')} Imprimir etiquetas</button>`, '', 'okc');
      $('#ncEt', k).onclick = () => { k.cerrar(); etiquetasCompra(r.id); };
      k.alCerrar = recargar;
    } catch (x) { fallo(x); }
  };
  setTimeout(() => $('#ncQ', m).focus(), 60);
}
function etiquetasCompra(id) {
  const m = modal('Etiquetas de la compra', `<div class="g"><div><label>Papel</label><select id="ecF"><option value="a4">Hoja A4 de 24 etiquetas (3 x 8)</option><option value="rollo">Impresora de etiquetas (50 x 30 mm)</option></select></div>
    <div><label>Etiquetas ya usadas de la hoja</label><input id="ecS" inputmode="numeric" value="0"></div><div class="full"><label class="chk"><input type="checkbox" id="ecP" checked> Con el precio</label></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ecOk">${ico('print')} Ver etiquetas</button>`, '', 'etiqueta');
  try { const f = localStorage.getItem('etFormato'); if (f) $('#ecF', m).value = f; } catch (e) {}
  $('#ecOk', m).onclick = () => { try { localStorage.setItem('etFormato', $('#ecF', m).value); } catch (e) {}
    window.open(`/etiquetas?compra=${id}&formato=${$('#ecF', m).value}&precio=${$('#ecP', m).checked ? 1 : 0}&saltar=${parseInt($('#ecS', m).value) || 0}`, '_blank'); m.cerrar(); };
}

P.movimientos = async (main) => {
  const l = await api('/api/stock/movimientos');
  main.innerHTML = cabecera('hist', 'Movimientos de stock', 'Últimos 30 días: todo lo que entró y salió') + `<div class="card"><div class="tabla-x"><table class="t comp"><thead><tr><th>Fecha</th><th>Producto</th><th>Movimiento</th><th class="r">Cantidad</th><th class="ocultar-movil">Usuario</th></tr></thead><tbody>
    ${l.map(x => `<tr><td class="chico">${dmyh(x.fecha)}</td><td><b>${esc(x.producto)}</b>${x.variante ? ` <span class="muted">· ${esc(x.variante)}</span>` : ''}</td>
      <td>${esc(TIPO_MOV[x.tipo] || x.tipo)}${x.motivo ? `<div class="muted chico">${esc(x.motivo)}</div>` : ''}</td><td class="r ${x.cantidad < 0 ? 'neg' : 'pos'}"><b>${x.cantidad > 0 ? '+' : ''}${num(x.cantidad)}</b></td>
      <td class="ocultar-movil muted chico">${esc(x.usuario)}</td></tr>`).join('') || '<tr><td colspan="5" class="vacio">Sin movimientos</td></tr>'}</tbody></table></div></div>`;
};
