/* ================================================================ USUARIOS */
P.usuarios = async (main) => {
  main.innerHTML = cabecera('llave', 'Usuarios del sistema', 'Quién puede entrar y qué puede hacer cada uno', `<button class="btn verde grande" id="uNuevo">${ico('mas')} Nuevo usuario</button>`) + `
    <div class="card">
      <button class="btn grande" id="uAct" style="width:100%;background:var(--celeste);color:#fff;border:0;margin-bottom:16px">${ico('hist')} Actividad de los usuarios</button>
      <div class="tw"><table class="t" id="uT"><thead><tr><th>Usuario</th><th>Nombre</th><th>Tipo</th><th>Permisos</th><th class="ocultar-movil">Último movimiento</th><th>Estado</th><th class="c">Acciones</th></tr></thead><tbody></tbody></table></div></div>`;
  let D = { usuarios: [], permisos: [], presets: {} };
  const CORTO = { caja: 'Vender', pedidos: 'Pedidos', descuentos: 'Descuentos', anular: 'Anular', productos: 'Productos', compras: 'Compras', clientes: 'Clientes', gastos: 'Gastos', informes: 'Informes $' };
  const DINERO = ['descuentos', 'anular', 'gastos', 'informes'];
  const pintar = () => {
    $('#uT tbody').innerHTML = D.usuarios.map(u => {
      const perms = (u.permisos || '').split(',').filter(Boolean);
      return `<tr><td><b>${esc(u.usuario)}</b></td><td>${esc(u.nombre)}</td>
      <td>${u.rol === 'ADMIN' ? '<span class="pill os">Administrador</span>' : '<span class="pill gris">Común</span>'}</td>
      <td style="max-width:340px">${u.rol === 'ADMIN' ? '<span class="muted">Acceso total</span>' : perms.length ? perms.map(k => `<span class="pill ${DINERO.includes(k) ? 'naranja' : 'gris'}" style="margin:1px">${esc(CORTO[k] || k)}</span>`).join(' ') : '<span class="neg">Ninguno</span>'}</td>
      <td class="muted ocultar-movil">${dmyh(u.ultima) || '—'}</td>
      <td><span class="pill ${u.activo ? 'ACTIVO' : 'INACTIVO'}">${u.activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
      <td><div class="acc"><button class="ab amarillo" data-act="${esc(u.usuario)}" data-tip="Actividad">${ico('hist')}</button>
        <button class="ab violeta" data-u="${u.id}" data-tip="Modificar">${ico('lapiz')}</button>
        ${u.usuario !== ME.usuario ? `<button class="ab rosa" data-del="${u.id}" data-tip="Eliminar">${ico('trash')}</button>` : ''}</div></td></tr>`; }).join('');
  };
  const cargar = async () => { D = await api('/api/usuarios'); pintar(); };
  const editar = u => {
    const sel = new Set(u ? (u.permisos || '').split(',').filter(Boolean) : D.presets['Vendedor']);
    const grupos = [...new Set(D.permisos.map(p => p.grupo))];
    const m = modal(u ? 'Modificar usuario' : 'Nuevo usuario', `<div class="g2">
      <div><label>Usuario (para entrar)</label><input name="usuario" value="${esc(u ? u.usuario : '')}" autocomplete="off" autocapitalize="none" ${u && u.usuario.includes('@') ? 'readonly' : 'placeholder="ej: vendedora"'}></div>
      <div><label>Nombre</label><input name="nombre" value="${esc(u ? u.nombre : '')}"></div>
      <div><label>${u ? 'Nueva contraseña (vacío = no cambia)' : 'Contraseña (6 o más)'}</label><input name="clave" type="password" autocomplete="new-password"></div>
      <div><label>Tipo de usuario</label><select name="rol" id="uRol"><option value="USUARIO">Común (permisos limitados)</option>
        <option value="ADMIN" ${u && u.rol === 'ADMIN' ? 'selected' : ''}>Administrador (acceso total)</option></select></div>
      ${u ? `<div class="full"><label class="chk"><input type="checkbox" name="activo" ${u.activo ? 'checked' : ''}> Usuario activo (si lo desactivás no puede entrar más)</label></div>` : ''}
    </div>
    <div id="uPerms" style="margin-top:16px">
      <div class="inl" style="margin-bottom:10px"><b>Permisos</b><span class="muted">Plantillas:</span>
        ${Object.keys(D.presets).map(k => `<button class="btn chico" type="button" data-pre="${esc(k)}">${esc(k)}</button>`).join('')}
        <button class="btn chico" type="button" data-pre="">Ninguno</button></div>
      <div class="g2">${grupos.map(gr => `<div><div style="font-weight:800;color:${gr === 'Dinero' ? 'var(--rojo)' : 'var(--pri)'};margin:6px 0">${esc(gr)}</div>
        ${D.permisos.filter(p => p.grupo === gr).map(p => `<label class="chk" style="font-weight:500;margin:7px 0;align-items:flex-start"><input type="checkbox" data-perm="${p.k}" ${sel.has(p.k) ? 'checked' : ''} style="margin-top:3px"> ${esc(p.t)}</label>`).join('')}</div>`).join('')}</div>
      <div class="ayuda" style="margin-top:10px">Plantillas: <b>Vendedor</b> vende, carga pedidos y clientes · <b>Encargado</b> todo menos usuarios y configuración. Los administradores pueden todo.</div>
    </div>`, `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="uOk">${ico('check')} Guardar</button>`, 'ancho', 'llave');
    const vis = () => { $('#uPerms', m).style.display = $('#uRol', m).value === 'ADMIN' ? 'none' : ''; };
    $('#uRol', m).onchange = vis; vis();
    $$('[data-pre]', m).forEach(b => b.onclick = () => { const p = new Set(D.presets[b.dataset.pre] || []); $$('[data-perm]', m).forEach(c => c.checked = p.has(c.dataset.perm)); });
    $('#uOk', m).onclick = async () => {
      const d = leer($('.mb', m)); if (u) d.id = u.id;
      d.permisos = $$('[data-perm]', m).filter(c => c.checked).map(c => c.dataset.perm);
      try { await api('/api/usuarios', d); m.cerrar(); toast('Usuario guardado'); cargar(); } catch (e) { fallo(e); }
    };
  };
  const actividad = async usuario => {
    const m = modal('Actividad de usuarios', `<div class="inl" style="margin-bottom:12px">
      <div><label>Usuario</label><select id="aU"><option value="">Todos</option>${D.usuarios.map(u => `<option ${u.usuario === usuario ? 'selected' : ''}>${esc(u.usuario)}</option>`).join('')}</select></div>
      <div><label>Desde</label><input type="date" id="aD" value="${primeroMes()}"></div><div><label>Hasta</label><input type="date" id="aH" value="${hoy()}"></div></div>
      <div class="tw" style="max-height:60vh;overflow:auto"><table class="t comp" id="aT"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody></tbody></table></div>`,
      '<button class="btn pri" data-cerrar>Cerrar</button>', 'xl', 'hist');
    const c = async () => {
      const l = await api(`/api/actividad?usuario=${encodeURIComponent($('#aU', m).value)}&desde=${$('#aD', m).value}&hasta=${$('#aH', m).value}`);
      $('#aT tbody', m).innerHTML = l.map(x => `<tr><td style="white-space:nowrap">${dmyh(x.fecha)}</td><td><b>${esc(x.usuario)}</b></td>
        <td class="${/ELIMIN|BORR|Borr/.test(x.accion) ? 'neg' : ''}">${esc(x.accion)}</td><td class="muted">${esc(x.detalle)}</td></tr>`).join('') || '<tr><td colspan="4" class="vacio">Sin actividad</td></tr>';
    };
    ['#aU', '#aD', '#aH'].forEach(s => $(s, m).onchange = c); c();
  };
  $('#uNuevo').onclick = () => editar(null);
  $('#uAct').onclick = () => actividad('');
  main.onclick = e => {
    const b = e.target.closest('[data-u]'); if (b) return editar(D.usuarios.find(u => u.id === +b.dataset.u));
    const a = e.target.closest('[data-act]'); if (a) return actividad(a.dataset.act);
    const del = e.target.closest('[data-del]');
    if (del) {
      const u = D.usuarios.find(x => x.id === +del.dataset.del);
      confirmar(`¿Eliminar el usuario <b>${esc(u.usuario)}</b>? Ya no va a poder entrar. Lo que cargó y su registro de actividad se conservan.`, 'Eliminar')
        .then(async ok => { if (!ok) return; try { await api('/api/usuarios/' + u.id, undefined, 'DELETE'); toast('Usuario eliminado'); cargar(); } catch (x) { fallo(x); } });
    }
  };
  cargar();
};

/* ================================================================ CONFIGURACIÓN */
P.config = async (main) => {
  const c = await api('/api/config');
  const L = c.licencia_estado;
  const inp = (k, t, tipo = 'text', ayuda = '') => `<div><label>${t}</label><input name="${k}" type="${tipo}" value="${esc(c[k])}">${ayuda ? `<div class="ayuda">${ayuda}</div>` : ''}</div>`;
  const si = (k, t, ayuda = '') => `<div class="full"><label class="chk"><input type="checkbox" data-si="${k}" ${c[k] === '1' ? 'checked' : ''}> ${t}</label>${ayuda ? `<div class="ayuda">${ayuda}</div>` : ''}</div>`;
  main.innerHTML = cabecera('conf', 'Configuración', 'Datos del negocio y funcionamiento', `<button class="btn verde grande" id="cfOk">${ico('check')} Guardar cambios</button>`) + `<div id="cfForm">
    <div class="card"><h3>${ico('ropa')} Datos del negocio</h3><div class="g">${inp('nombre_consultorio', 'Nombre del negocio', 'text', 'Sale en el catálogo y los comprobantes. Tiene que coincidir con el de la licencia.')}
      ${inp('whatsapp', 'WhatsApp del negocio')}${inp('instagram', 'Instagram', 'text', 'Sin la @')}${inp('domicilio', 'Dirección del local')}${inp('telefono', 'Teléfono')}
      ${inp('razon_social', 'Razón social')}${inp('cuit', 'CUIT')}
      <div class="full"><label>Logo</label><input type="hidden" name="logo_tienda" id="cfLogo" value="${esc(c.logo_tienda === 'bordo' ? 'bordo' : 'dorado')}">
        <div class="inl" style="gap:14px" id="cfLogos">${[['dorado', 'iconos/logo.png', 'Dorado'], ['bordo', 'iconos/logo_bordo.png', 'Bordó']].map(([k, src, t]) =>
          `<button type="button" class="logo-op ${(c.logo_tienda === 'bordo' ? 'bordo' : 'dorado') === k ? 'act' : ''}" data-lg="${k}"><img src="${src}" alt=""><span>${t}</span></button>`).join('')}</div>
        <div class="ayuda">Sale en el menú, la pantalla de ingreso, el catálogo online y los PDF.</div></div></div></div>
    <div class="card"><h3>${ico('foto')} Catálogo y comprobantes</h3><div class="g">${inp('catalogo_titulo', 'Título del catálogo')}${inp('ticket_leyenda', 'Leyenda del comprobante')}
      <div style="grid-column:1/-1"><label>Pie del catálogo</label><input name="catalogo_pie" value="${esc(c.catalogo_pie)}"></div></div></div>
    <div class="card"><h3>${ico('ropa')} Talles</h3><div class="g">${inp('talles_letras', 'Talles en letras', 'text', 'Separados por coma. Son los botones rápidos al cargar una prenda.')}
      ${inp('talles_numeros', 'Talles en números (jeans, calzado)')}${inp('talles_ninos', 'Talles de niños')}</div></div>
    <div class="card"><h3>${ico('percha')} Apartados, cuenta corriente y stock</h3><div class="g">${inp('sena_porcentaje', 'Seña sugerida para apartar (%)', 'number')}${inp('dias_apartado', 'Días que se guarda una prenda apartada', 'number')}
      ${inp('fiado_limite', 'Límite de deuda por cliente en cuenta corriente ($)', 'text', '0 = sin límite')}
      ${si('stock_negativo', 'Dejar vender aunque no haya stock', 'Si lo destildás, no deja vender ni cargar pedidos de lo que no hay.')}
      ${si('usa_envios', 'Hacemos envíos', 'En los pedidos aparece la opción Envío (dirección, transporte, costo y N° de guía). Si no hacen envíos, destildalo y sólo queda "Retira en el local".')}
      <div style="grid-column:1/-1"><label>Categorías de gastos (separadas por coma)</label><input name="categorias_gasto" value="${esc(c.categorias_gasto)}"></div></div></div>
    <div class="card"><h3>${ico('lista')} Factura electrónica (ARCA)</h3><div id="cfFac"><span class="muted">Buscando el Puente ARCA…</span></div></div>
    <div class="card"><h3>${ico('lock')} Seguridad</h3><div class="g">${inp('minutos_inactividad', 'Cerrar la sesión si nadie la usa (minutos)', 'number', '0 = nunca')}</div></div>
    <div class="card"><h3>${ico('foto')} Catálogo online (para tus clientes)</h3>
      <div class="g">${si('catalogo_online', 'Publicar el catálogo online', 'Muestra las prendas que tienen stock y están marcadas "Mostrar en el catálogo". No muestra costos, cantidades ni datos de clientes.')}
        ${si('catalogo_online_precios', 'Mostrar los precios en el catálogo online')}
        <div style="grid-column:1/-1"><label>Texto para tus clientes (arriba del catálogo)</label><input name="catalogo_online_texto" value="${esc(c.catalogo_online_texto)}"></div></div>
      <div class="ayuda" style="margin-top:8px">El link para compartir está en <a data-ir="catalogo" style="cursor:pointer">Catálogo con fotos</a>. Los clientes te escriben al <b>WhatsApp del negocio</b> (arriba).</div></div>
    <div class="card"><h3>${ico('llave')} Licencia</h3>
      <div class="inl" style="margin-bottom:12px">${ico(L.activa && !L.por_vencer ? 'okc' : 'alerta', `style="color:${L.activa && !L.por_vencer ? 'var(--verde)' : 'var(--naranja)'}"`)} <b>${esc(L.mensaje)}</b></div>
      ${L.error_clave ? `<div class="aviso">${ico('alerta')} ${esc(L.error_clave)}</div>` : ''}
      <div class="g2"><div><label>Código de la tienda</label><div class="inl"><input id="cfEq" value="${esc(L.equipo || '')}" readonly style="font-family:monospace;font-size:17px;font-weight:700;max-width:220px">
        <button class="btn chico" type="button" id="cfEqCopy">${ico('copiar')} Copiar</button></div><div class="ayuda">Mandale este código y el nombre del negocio a tu proveedor. La licencia sirve para todos los equipos (celular, tablet y compu).</div></div>
      <div><label>Clave de licencia</label><textarea name="licencia" style="min-height:64px;font-family:monospace;font-size:12px;word-break:break-all">${esc(c.licencia)}</textarea></div></div></div>
    <div class="card"><h3>${ico('db')} Tus datos en la nube</h3>
      <p class="muted" style="margin-top:0">Los datos están en la nube de la tienda y cada equipo tiene una copia. Igual conviene descargar una copia de vez en cuando (por ejemplo una vez por mes) y guardarla en un pendrive o en el mail. Las fotos de las prendas quedan en la nube.</p>
      <div class="inl"><button class="btn pri" id="cfCopia">${ico('bajar')} Descargar copia de la base de datos</button>
      ${ME.es_mail ? `<button class="btn" id="cfClave">${ico('llave')} Cambiar mi contraseña</button>` : ''}</div>
      <div id="copiaInfo"></div>
      <div class="inl" style="margin-top:14px"><button class="btn" id="cfBorrarEq">${ico('trash')} Salir y borrar los datos de este equipo</button>
        <span class="muted">Usalo si este celular o computadora deja de usarse en la tienda. No se borra nada de la nube.</span></div></div>
    <div class="card"><h3>${ico('info')} Acerca de</h3><div class="acerca"><div class="acerca-logo">${esc(window.MARCA || 'RoFac')}</div>
      <div><b style="font-size:16px">${esc(window.MARCA || 'RoFac')}</b><div class="muted">Versión ${esc(window.VERSION || '')} · en la nube</div>
        <button class="btn chico" type="button" style="margin-top:10px" onclick="Legal.ver()">Términos y privacidad</button></div></div></div></div>`;
  if (L.bloqueado) $$('#cfForm input, #cfForm select, #cfForm textarea').forEach(i => { if (!['licencia', 'nombre_consultorio'].includes(i.name) && i.id !== 'cfEq') i.disabled = true; });
  $('#cfLogos').onclick = ev => { const b = ev.target.closest('[data-lg]'); if (!b) return; $('#cfLogo').value = b.dataset.lg; $$('#cfLogos .logo-op').forEach(x => x.classList.toggle('act', x === b)); };
  $('#cfOk').onclick = async () => {
    const d = leer($('#cfForm'));
    $$('[data-si]', main).forEach(x => d[x.dataset.si] = x.checked ? '1' : '0');
    try { await api('/api/config', d); toast('Configuración guardada'); ME = await api('/api/me'); pintarMarca(); pintarBannerLic(); ir('config'); } catch (e) { fallo(e); }
  };
  $('#cfEqCopy').onclick = async () => { const t = `Negocio: ${$('[name=nombre_consultorio]').value}\nCódigo de equipo: ${$('#cfEq').value}`; try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch (e) { $('#cfEq').select(); document.execCommand('copy'); toast('Código copiado'); } };
  $('#cfCopia').onclick = () => NUBE.descargarCopia();
  $('#cfBorrarEq').onclick = async () => {
    if (!await confirmar('¿Salir y borrar la copia de los datos que tiene este equipo?<br><span class="muted">No se borra nada de la nube: desde los otros equipos se sigue viendo todo. Para volver a usar este equipo hay que entrar de nuevo con usuario y contraseña.</span>', 'Salir y borrar')) return;
    await NUBE.borrarDatosDeEsteEquipo(); NUBE.salir();
  };
  main.addEventListener('click', e => { const k = e.target.closest('[data-ir]'); if (k) ir(k.dataset.ir); });
  if ($('#cfClave')) $('#cfClave').onclick = () => {
    const m = modal('Cambiar mi contraseña', `<div class="g"><div><label>Contraseña actual</label><input type="password" name="actual"></div><div><label>Contraseña nueva (6 o más)</label><input type="password" name="nueva"></div></div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ccOk">Cambiar</button>`);
    $('#ccOk', m).onclick = async () => { try { await api('/api/me/clave', leer($('.mb', m))); m.cerrar(); toast('Contraseña cambiada'); } catch (e) { fallo(e); } };
  };
};
