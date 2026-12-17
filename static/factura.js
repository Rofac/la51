/* FACTURA ELECTRÓNICA C (ARCA) desde la nube, a través del "Puente ARCA" que corre en la compu de la caja.
   - El puente escucha en http://127.0.0.1:5196 y tiene el certificado. La tienda le manda la venta, él pide el CAE y arma el ticket.
   - Se conecta solo cuando La 51 se abre desde el acceso directo del puente (?puente=CLAVE&pp=PUERTO): la clave queda en este equipo.
   - En un celular o en otra compu no hay puente: se vende igual (sin factura) y se puede facturar después desde la caja. */
(function () {
  const LS = 'la51_puente', LS_SIEMPRE = 'la51_fac_siempre';
  const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
  const poner = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  try {   // viene del acceso directo del puente
    const u = new URL(location.href), cl = u.searchParams.get('puente');
    if (cl) {
      poner(LS, JSON.stringify({ url: 'http://127.0.0.1:' + (u.searchParams.get('pp') || 5196), token: cl }));
      u.searchParams.delete('puente'); u.searchParams.delete('pp'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    }
  } catch (e) { }
  const conf = () => { try { return JSON.parse(leer(LS, 'null')); } catch (e) { return null; } };
  const FAC = window.FAC = { ok: false, est: null, comprador: null };

  async function puente(path, datos) {
    const c = conf(); if (!c) throw new Error('Esta compu no tiene el Puente ARCA');
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
    try {
      const r = await fetch(c.url + path, { method: datos ? 'POST' : 'GET', signal: ctl.signal, headers: Object.assign({ 'X-Puente': c.token }, datos ? { 'Content-Type': 'application/json' } : {}),
        body: datos ? JSON.stringify(datos) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'El puente respondió con error ' + r.status);
      return j;
    } catch (e) {
      if (e.name === 'AbortError' || e instanceof TypeError) { FAC.ok = false; pintarChip(); throw new Error('No se pudo hablar con el Puente ARCA: fijate que esté abierto (ícono al lado del reloj)'); }
      throw e;
    } finally { clearTimeout(t); }
  }
  FAC.estado = async () => {
    if (!conf()) { FAC.ok = false; return null; }
    try { FAC.est = await puente('/p/estado'); FAC.ok = true; } catch (e) { FAC.ok = false; FAC.est = null; }
    pintarChip(); return FAC.est;
  };
  FAC.siempre = () => leer(LS_SIEMPRE, '1') === '1';
  const ref = id => (window.CONFIG_NUBE && CONFIG_NUBE.tienda || 'la51') + ':' + id;
  const ESTADO = { AUTORIZADO: 'AUTORIZADA', PENDIENTE: 'PENDIENTE', RECHAZADO: 'RECHAZADA' };
  const imprimir = url => { try { window.open(url + (url.includes('?') ? '&' : '?') + 'auto=1', '_blank', 'width=420,height=640'); } catch (e) { } };
  FAC.verTicket = (r) => { const c = conf(); if (!c) return toast('El ticket de la factura se imprime desde la compu de la caja', 'err'); window.open(c.url + '/ticket/' + encodeURIComponent(r), '_blank', 'width=420,height=700'); };

  /* facturar una venta ya registrada */
  FAC.facturar = async (vid, opt = {}) => {
    const v = await api('/api/ventas/' + vid);
    if (v.estado !== 'ACTIVA') throw new Error('La venta está anulada');
    if (!(v.total > 0) || v.tipo !== 'VENTA') throw new Error('Sólo se facturan ventas con total mayor a cero (los cambios no)');
    if (v.fac_estado === 'AUTORIZADA') return { estado: 'AUTORIZADO', numero: v.fac_numero };
    const comp = opt.comprador || FAC.comprador || {};
    let doc = comp.doc || '', cond = comp.cond || 'CF';
    if (!doc && v.cliente_id) { try { const c = await api('/api/clientes/' + v.cliente_id); const dni = String(c.dni || '').replace(/\D/g, ''); if (dni.length >= 7 && dni.length <= 8) doc = dni; } catch (e) { } }
    const MT = typeof MEDIOS_TXT !== 'undefined' ? MEDIOS_TXT : {};
    const datos = { cliente: v.cliente || '', descuento: v.descuento || 0, items: v.items.filter(i => i.cantidad > 0).map(i => ({ descripcion: i.descripcion, cantidad: i.cantidad, precio: i.precio, total: i.total })),
      pagos: (v.pagos || []).filter(p => p.monto > 0).map(p => ({ medio: MT[p.medio] || p.medio, monto: p.monto })) };
    const r = await puente('/p/facturar', { ref: ref(vid), total: v.total, doc, cond, datos });
    await api('/api/ventas/' + vid + '/factura', { fac_ref: r.ref, fac_estado: ESTADO[r.estado] || r.estado, fac_numero: r.numero || '', fac_cae: r.cae || '', fac_vto: r.cae_vto || '', fac_doc: doc, fac_obs: r.obs || '' });
    FAC.comprador = null; pintarChip();
    if (r.estado === 'RECHAZADO') { toast('ARCA no aceptó la factura: ' + (r.obs || ''), 'err'); return r; }
    if (opt.imprimir !== false) imprimir(r.ticket);
    toast(r.estado === 'AUTORIZADO' ? `Factura C ${r.numero} autorizada${r.simulado ? ' (PRUEBA)' : ''}` : 'Sin respuesta de ARCA: la factura quedó PENDIENTE y se manda sola cuando vuelva internet', r.estado === 'AUTORIZADO' ? '' : 'err');
    return r;
  };

  /* nota de crédito de una venta anulada */
  FAC.notaCredito = async (vid, opt = {}) => {
    const v = await api('/api/ventas/' + vid);
    if (!v.fac_ref || v.fac_estado !== 'AUTORIZADA') return null;
    const r = await puente('/p/nota-credito', { ref_factura: v.fac_ref, ref: 'NC:' + v.fac_ref, motivo: v.anulada_motivo || '' });
    await api('/api/ventas/' + vid + '/factura', { nc_estado: ESTADO[r.estado] || r.estado, nc_numero: r.numero || '', nc_cae: r.cae || '' });
    if (r.estado === 'AUTORIZADO' && opt.imprimir !== false) imprimir(r.ticket);
    toast(r.estado === 'AUTORIZADO' ? `Nota de crédito C ${r.numero} hecha` : r.estado === 'PENDIENTE' ? 'La nota de crédito quedó pendiente: se manda sola cuando vuelva internet' : 'ARCA no aceptó la nota de crédito: ' + (r.obs || ''), r.estado === 'AUTORIZADO' ? '' : 'err');
    return r;
  };

  /* lo que quedó pendiente (sin internet, o anuladas desde el celular): se resuelve solo en la compu del puente */
  let sincronizando = false;
  FAC.sincronizar = async () => {
    if (sincronizando || !FAC.ok || typeof ME === 'undefined' || !ME) return;
    sincronizando = true;
    try {
      const l = await api('/api/ventas-factura-pendientes');
      const fp = l.filter(v => v.fac_estado === 'PENDIENTE' && v.fac_ref);
      if (fp.length) {
        const res = await puente('/p/resultado?refs=' + fp.map(v => encodeURIComponent(v.fac_ref)).join(','));
        for (const v of fp) { const r = res[v.fac_ref]; if (r && r.estado !== 'PENDIENTE')
          await api('/api/ventas/' + v.id + '/factura', { fac_estado: ESTADO[r.estado], fac_numero: r.numero || '', fac_cae: r.cae || '', fac_vto: r.cae_vto || '', fac_obs: r.obs || '' }); }
      }
      const vuelta = await api('/api/ventas-factura-pendientes');
      for (const v of vuelta.filter(v => v.nc_estado === 'PENDIENTE' && v.fac_estado === 'AUTORIZADA')) { try { await FAC.notaCredito(v.id, { imprimir: false }); } catch (e) { break; } }
      for (const v of vuelta.filter(v => v.nc_estado === 'PENDIENTE' && v.fac_estado === 'RECHAZADA')) await api('/api/ventas/' + v.id + '/factura', { nc_estado: '' });
    } catch (e) { } finally { sincronizando = false; }
  };

  /* datos del comprador para la próxima factura (por defecto: Consumidor Final) */
  FAC.pedirComprador = () => {
    const c = FAC.comprador || {};
    const m = modal('Datos para la factura', `<div class="g">
      <div><label>CUIT o DNI</label><input id="fcDoc" inputmode="numeric" value="${esc(c.doc || '')}" placeholder="Vacío = Consumidor Final"></div>
      <div><label>Condición frente al IVA</label><select id="fcCond">${[['CF', 'Consumidor Final'], ['MT', 'Monotributista'], ['RI', 'Responsable Inscripto'], ['EX', 'Exento']].map(([k, t]) => `<option value="${k}" ${c.cond === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <div class="muted chico" style="margin-top:8px">Es sólo para la próxima venta. Como es monotributo, siempre sale <b>Factura C</b>.</div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="fcOk">Usar estos datos</button>`, '', 'user');
    $('#fcOk', m).onclick = () => {
      const doc = $('#fcDoc', m).value.replace(/\D/g, ''), cond = $('#fcCond', m).value;
      if (doc && !(doc.length === 11 || (doc.length >= 7 && doc.length <= 8))) return toast('CUIT: 11 números · DNI: 7 u 8', 'err');
      if (cond !== 'CF' && doc.length !== 11) return toast('Para Monotributista, Inscripto o Exento hace falta el CUIT', 'err');
      FAC.comprador = doc || cond !== 'CF' ? { doc, cond } : null; m.cerrar(); pintarChip();
    };
  };

  /* el interruptor "Factura C" al lado de Cobrar */
  let facturarEsta = null;
  function pintarChip() {
    const cob = document.getElementById('cjCob'); if (!cob) return;
    let w = document.getElementById('facTg');
    if (!FAC.ok) { if (w) w.remove(); return; }
    if (facturarEsta === null) facturarEsta = FAC.siempre();
    if (!w) { w = document.createElement('div'); w.id = 'facTg'; w.className = 'fac-tg'; cob.parentNode.insertBefore(w, cob); }
    const c = FAC.comprador;
    w.innerHTML = `<label><input type="checkbox" id="facOn" ${facturarEsta ? 'checked' : ''}> <b>Factura C</b>${FAC.est && FAC.est.modo !== 'PRODUCCION' ? ` <span class="pill" title="Modo ${esc(FAC.est.modo)}: no vale ante ARCA">prueba</span>` : ''}</label>
      <button type="button" class="btn link chico" id="facDat">${c ? esc((c.doc.length === 11 ? 'CUIT ' : 'DNI ') + c.doc) : 'Consumidor final'} ✎</button>`;
    $('#facOn').onchange = e => { facturarEsta = e.target.checked; };
    $('#facDat').onclick = () => FAC.pedirComprador();
  }
  FAC.pintarChip = pintarChip;

  /* ¿esta venta se factura? (lo pregunta la caja al cobrar) */
  FAC.quiere = (total, cambio) => FAC.ok && !!facturarEsta && total > 0 && !cambio;
  FAC.despuesDeVender = () => { facturarEsta = FAC.siempre(); setTimeout(pintarChip, 60); };

  /* Configuración: estado del puente en este equipo */
  FAC.pintarConfig = async () => {
    const box = document.getElementById('cfFac'); if (!box) return;
    await FAC.estado();
    const e = FAC.est;
    box.innerHTML = FAC.ok ? `<div class="aviso ok" style="margin-bottom:8px">${ico('check')} Esta compu está conectada al <b>Puente ARCA</b> · modo <b>${esc(e.modo)}</b>${e.pto_vta ? ' · punto de venta ' + esc(e.pto_vta) : ''}${e.cuit ? ' · CUIT ' + esc(e.cuit) : ''}
        ${e.pendientes ? ` · <b>${e.pendientes} pendiente(s)</b>` : ''}${!e.listo ? '<br><b>Falta terminar la configuración del puente</b> (certificado y punto de venta).' : ''}</div>
      <label class="chk"><input type="checkbox" id="facSiempre" ${FAC.siempre() ? 'checked' : ''}> En esta compu, facturar todas las ventas (se puede destildar en cada venta)</label>
      <div style="margin-top:8px"><a class="btn" href="${esc(conf().url)}/" target="_blank">${ico('engranaje')} Configurar el puente (certificado de ARCA)</a></div>`
      : `<div class="muted" style="line-height:1.5">${conf() ? '<b>No responde el Puente ARCA de esta compu.</b> Fijate que esté abierto (ícono al lado del reloj) o abrí La 51 desde el acceso directo del escritorio.'
        : 'La factura electrónica se hace desde <b>la compu de la caja</b>, la que tiene instalado el <b>Puente ARCA</b> y la impresora térmica. Abrí La 51 desde el acceso directo <b>"La 51 Mayorista"</b> de esa compu. Desde acá (celular u otra compu) se vende igual y las ventas se pueden facturar después en la caja.'}</div>`;
    const s = document.getElementById('facSiempre'); if (s) s.onchange = () => { poner(LS_SIEMPRE, s.checked ? '1' : '0'); facturarEsta = s.checked; };
  };

  /* arranque */
  const irOrig = window.ir;
  if (irOrig) window.ir = ir = function () { const out = irOrig.apply(this, arguments); setTimeout(() => { pintarChip(); if (arguments[0] === 'config') FAC.pintarConfig(); }, 80); return out; };
  setTimeout(async () => { if (conf()) { await FAC.estado(); FAC.sincronizar(); } }, 2500);
  setInterval(async () => { if (conf()) { await FAC.estado(); FAC.sincronizar(); } }, 60000);
})();
