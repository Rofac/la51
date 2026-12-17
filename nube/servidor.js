/* RoFac · Tienda de ropa en la nube — "SERVIDOR"
   Es la traducción a JavaScript de app.py / db.py del programa de PC (mismas reglas y mismos mensajes).
   Corre adentro del navegador: las pantallas llaman a fetch('/api/…') como siempre y nube/motor.js lo trae acá.
   Todo lo que guarda va en UNA transacción con la nube (N().hacer). */
(function () {
  'use strict';
  const N = () => window.NUBE;
  const q = (s, p) => N().q(s, p), q1 = (s, p) => N().q1(s, p), val = (s, p) => N().val(s, p), run = (s, p) => N().run(s, p);

  class ErrorNegocio extends Error { constructor(m, status) { super(m); this.status = status || 400; } }
  const err = (m, s) => { throw new ErrorNegocio(m, s); };

  /* ------------------------------------------------------------ fechas */
  const dos = n => String(n).padStart(2, '0');
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
  const ahora = () => { const d = new Date(); return `${hoy()} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`; };
  function aFecha(s) {          // 'YYYY-MM-DD…' -> número de día (UTC) o null
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); if (!m) return null;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]); const d = new Date(t);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
    return t / 86400000;
  }
  const iso = n => { const d = new Date(n * 86400000); return `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`; };
  const hoyN = () => aFecha(hoy());
  const haceDias = k => iso(hoyN() - k);
  function fechaOk(v, campo = 'fecha') {
    const s = String(v || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || aFecha(s) === null) err('Falta o es inválida la ' + campo);
    return s;
  }

  /* ------------------------------------------------------------ números (como num() de app.py) */
  function num(v) {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') { if (!isFinite(v)) err('Importe inválido: ' + v); return v; }
    let s = String(v).trim().replace(/\$/g, '').replace(/ /g, '').replace(/ /g, '');
    if (!s) return 0;
    const neg = s.startsWith('-');
    s = s.replace(/^[+-]+/, '');
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = (s.match(/,/g).length === 1) ? s.replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes('.') && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else if (s.includes('.') && !/^\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '');
    if (!/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) err('Importe inválido: ' + v);
    const x = Number(s);
    if (!isFinite(x)) err('Importe inválido: ' + v);
    return neg ? -x : x;
  }
  const r2 = x => { const n = Number(x || 0) + 0.0000001; return Math.round(n * 100) / 100; };
  const int = v => { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; };
  const esDigitos = s => /^\d+$/.test(String(s ?? ''));
  const txt = (v, largo = 200) => String(v ?? '').split(/\s+/).filter(Boolean).join(' ').slice(0, largo);
  const lleno = v => v !== null && v !== undefined && String(v).trim() !== '';
  const py = v => !(v === undefined || v === null || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length));      // "verdadero" como en Python
  const pyDef = (d, k, def) => (d && Object.prototype.hasOwnProperty.call(d, k)) ? py(d[k]) : !!def;
  function importe(v, campo = 'importe') { const x = r2(num(v)); if (x < 0) err(`El ${campo} no puede ser negativo`); return x; }
  function cant(v) { const x = r2(num(v)); if (x <= 0) err('La cantidad tiene que ser mayor que 0'); return x; }
  const moneyTxt = n => '$ ' + (Number(n) < 0 ? '-' : '') + Math.abs(Number(n || 0)).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtG = n => String(Math.round(Number(n || 0) * 1e6) / 1e6).replace('.', ',');

  /* ------------------------------------------------------------ configuración y permisos (db.py) */
  const DEFAULT_CONFIG = {
    nombre_consultorio: 'Mi Tienda', razon_social: '', cuit: '', domicilio: '', telefono: '', whatsapp: '', instagram: '',
    ticket_leyenda: '¡Gracias por tu compra! Precios mayoristas sin mínimo de compra.',
    catalogo_titulo: 'Catálogo mayorista', catalogo_pie: 'Mayorista sin mínimo de compra · Envíos al interior · Todos los medios de pago.',
    sena_porcentaje: '30', dias_apartado: '15', talles_letras: 'XS,S,M,L,XL,XXL', talles_numeros: '36,38,40,42,44,46', talles_ninos: '2,4,6,8,10,12,14,16',
    fiado_limite: '0', stock_negativo: '0', usa_envios: '1', logo_tienda: 'dorado',
    categorias_gasto: 'Alquiler,Servicios,Sueldos,Envíos,Publicidad,Bolsas y packaging,Impuestos,Viajes de compra,Otros',
    licencia: '', minutos_inactividad: '0',
    catalogo_online: '1', catalogo_online_precios: '1', catalogo_online_texto: 'Mayorista sin mínimo de compra. Hacé tu pedido por WhatsApp 🛍️',
  };
  const PERMISOS = [
    ['caja', 'Ventas', 'Vender en el local y manejar su caja'], ['pedidos', 'Ventas', 'Pedidos de Instagram / WhatsApp y apartados'],
    ['cambios', 'Ventas', 'Hacer cambios y devoluciones'], ['fiado', 'Ventas', 'Vender a cuenta corriente (fiado) y cobrar cuentas'],
    ['descuentos', 'Ventas', 'Hacer descuentos'], ['anular', 'Ventas', 'Anular ventas y cancelar pedidos (con motivo)'],
    ['productos', 'Stock', 'Cargar productos, precios, fotos y stock'], ['compras', 'Stock', 'Cargar compras a proveedores'],
    ['clientes', 'Ventas', 'Ver y cargar clientes'], ['gastos', 'Dinero', 'Cargar gastos'], ['informes', 'Dinero', 'Ver informes de ventas, costos y ganancias'],
  ];
  const PRESETS = { Vendedor: ['caja', 'pedidos', 'clientes', 'cambios'], Encargado: PERMISOS.map(p => p[0]) };
  const CATEGORIAS_INICIALES = [['Jeans', '#2b6cb0'], ['Pantalones', '#4a5568'], ['Shorts y bermudas', '#3182ce'], ['Remeras y tops', '#c9a24c'], ['Camisas y blusas', '#8b5cf6'],
    ['Buzos y camperas', '#744210'], ['Vestidos y polleras', '#b83280'], ['Hombre', '#2c5282'], ['Niños', '#38a169'], ['Accesorios', '#9c7425']];
  const getConfig = () => { const c = {}; q('SELECT clave, valor FROM config').forEach(r => { c[r.clave] = r.valor; }); for (const [k, v] of Object.entries(DEFAULT_CONFIG)) if (!(k in c)) c[k] = v; return c; };
  const ponerConfig = (k, v) => run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', [k, String(v)]);

  const MEDIOS = ['EFECTIVO', 'TRANSFERENCIA', 'MERCADOPAGO', 'DEBITO', 'CREDITO'];       // plata que entra de verdad
  const MEDIOS_CTA = ['CUENTA', 'SALDO'];
  const SQL_REAL = "medio NOT IN ('CUENTA','SALDO')";
  const MEDIOS_TXT = { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia', MERCADOPAGO: 'Mercado Pago', DEBITO: 'Débito', CREDITO: 'Crédito', CUENTA: 'Cuenta corriente', SALDO: 'Saldo a favor' };
  const CANALES = ['LOCAL', 'INSTAGRAM', 'WHATSAPP', 'FACEBOOK', 'MERCADOLIBRE', 'OTRO'];
  const ESTADOS_PED = ['NUEVO', 'PREPARANDO', 'LISTO', 'ENVIADO', 'ENTREGADO', 'CANCELADO'];
  const ABIERTOS = ['NUEVO', 'PREPARANDO', 'LISTO', 'ENVIADO'];

  /* ------------------------------------------------------------ sesión del que está usando el programa */
  let G = {};
  function cargarG() {
    const yo = N().yo; if (!yo) err('Sesión vencida: volvé a ingresar', 401);
    const u = q1('SELECT * FROM usuarios WHERE uid = ? AND activo = 1', [yo.uid]);
    if (!u) err('Tu usuario fue desactivado', 401);
    G = { rol: u.rol, permisos: new Set((u.permisos || '').split(',').filter(Boolean)), uid: u.uid, id: u.id, usuario: u.usuario, nombre: u.nombre || u.usuario };
  }
  const puede = p => G.rol === 'ADMIN' || G.permisos.has(p);
  const operador = () => G.nombre || G.usuario || '';
  function registrarActividad(usuario, accion, detalle) {
    try { run('INSERT INTO actividad(fecha, usuario, accion, detalle) VALUES (?,?,?,?)', [ahora(), usuario || '', accion, String(detalle || '').slice(0, 300)]); } catch (e) { /* */ }
  }

  /* ------------------------------------------------------------ licencia (licencia.py): clave ROP con el código de la tienda */
  const PREFIJO = 'ROP', DIAS_PRUEBA = 30, AVISO_VENCE = 7;
  const normNombre = n => (n || '').toUpperCase().normalize('NFC').split('').filter(ch => /[\p{L}\p{N}]/u.test(ch)).join('');
  async function verificar(clave, nombre) {
    const equipo = await N().codigoEquipo();
    const demo = { activa: false, demo: true, equipo };
    clave = (clave || '').split(/\s+/).join('').toUpperCase();
    if (!clave) return Object.assign(demo, { mensaje: 'Licencia de prueba' });
    const i1 = clave.indexOf('-'), i2 = clave.indexOf('-', i1 + 1);
    const pre = i1 > 0 ? clave.slice(0, i1) : '', v = i2 > 0 ? clave.slice(i1 + 1, i2) : '', firma = i2 > 0 ? clave.slice(i2 + 1) : '';
    if (!firma || pre !== PREFIJO || v.length !== 8 || !esDigitos(v)) return Object.assign(demo, { mensaje: 'La clave de licencia no es válida', error_clave: 'La clave de licencia no es válida' });
    const datos = `${PREFIJO}|${normNombre(nombre)}|${v}|${equipo.replace(/-/g, '').toUpperCase()}`;
    if (!await N().verificarFirma(firma, datos)) return Object.assign(demo, { mensaje: `La clave no corresponde a "${nombre}" en esta tienda`, error_clave: `La clave no corresponde a "${nombre}" en esta tienda. Revisá que el nombre del negocio esté escrito igual que en la licencia.` });
    const vence = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}`;
    if (v !== '99991231' && vence < hoy()) return Object.assign(demo, { vence, mensaje: `Licencia vencida el ${v.slice(6)}/${v.slice(4, 6)}/${v.slice(0, 4)}` });
    return { activa: true, demo: false, equipo, vence: v === '99991231' ? '' : vence, mensaje: 'Licencia activa' + (v === '99991231' ? '' : ` hasta ${v.slice(6)}/${v.slice(4, 6)}/${v.slice(0, 4)}`) };
  }
  function fechasPrueba(cfg) {
    const h = hoy(), creado = (N().horaServidor() || '').slice(0, 10);
    const inicio = [cfg.prueba_inicio, creado, h].filter(Boolean).sort()[0];
    const ultima = [cfg.prueba_ultima].filter(Boolean).concat([h]).sort().pop();
    return { inicio, ultima: ultima > h ? ultima : h, atrasado: h < (cfg.prueba_ultima || h), anotar: cfg.prueba_inicio !== inicio || (cfg.prueba_ultima || '') < h };
  }
  async function estadoLicencia(cfg) {
    const lic = await verificar(cfg.licencia, cfg.nombre_consultorio);
    if (lic.activa) {
      lic.bloqueado = false;
      if (lic.vence) {
        const dias = aFecha(lic.vence) - hoyN();
        if (dias <= AVISO_VENCE) {
          const v = lic.vence; lic.por_vencer = true; lic.dias_restantes = dias;
          lic.mensaje = `Tu licencia vence ${dias === 0 ? 'HOY' : dias === 1 ? 'mañana' : `en ${dias} días`} (${v.slice(8)}/${v.slice(5, 7)}/${v.slice(0, 4)}). Pedí la renovación para no quedar en sólo lectura.`;
        }
      }
      return lic;
    }
    const f = fechasPrueba(cfg);
    const usados = aFecha(f.ultima) - aFecha(f.inicio), restan = DIAS_PRUEBA - usados;
    lic.dias_restantes = Math.max(restan, 0);
    if (lic.vence) { lic.bloqueado = true; lic.mensaje += '. El sistema quedó en modo sólo lectura.'; }
    else if (f.atrasado) { lic.bloqueado = true; lic.mensaje = 'La fecha de este equipo está atrasada. Corregila para seguir usando el sistema.'; }
    else if (restan <= 0) { lic.bloqueado = true; lic.mensaje = `Terminó el período de prueba de ${DIAS_PRUEBA} días. El sistema está en modo sólo lectura.`; }
    else { lic.bloqueado = false; if (!lic.error_clave) lic.mensaje = 'Versión de prueba: ' + (restan === 1 ? 'último día' : `quedan ${restan} días`); }
    return lic;
  }
  function anotarPrueba() {        // en cada guardado: recuerda el primer día y el último día visto (para que no se pueda "atrasar el reloj")
    const cfg = getConfig(), f = fechasPrueba(cfg);
    if (f.anotar) { ponerConfig('prueba_inicio', f.inicio); ponerConfig('prueba_ultima', f.ultima); }
  }

  /* ------------------------------------------------------------ términos (legal.py, versión nube) */
  const LEGAL_VERSION = '2026-12-10-nube';
  const legalAceptado = cfg => (cfg || {}).legal_version === LEGAL_VERSION;

  /* ============================================================ utilidades del negocio (app.py) */
  function mediosPago(lista, negativos = false) {
    const out = [];
    for (let c of lista || []) {
      c = c || {};
      const monto = r2(num(c.monto));
      if (Math.abs(monto) < 0.005) continue;
      const medio = String(c.medio || 'EFECTIVO').toUpperCase();
      if (!MEDIOS.includes(medio) && !MEDIOS_CTA.includes(medio)) err('Medio de pago inválido: ' + medio);
      if (monto < 0 && (!negativos || ['CUENTA', 'DEBITO', 'CREDITO'].includes(medio))) err('Importe inválido en ' + MEDIOS_TXT[medio]);
      out.push([medio, monto]);
    }
    return out;
  }
  const saldoCliente = cid => r2(val("SELECT COALESCE(SUM(importe),0) AS s FROM cuenta_mov WHERE cliente_id = ? AND estado = 'ACTIVO'", [cid]));
  function controlarCuenta(clienteId, medios) {
    const usa = medios.filter(([m]) => MEDIOS_CTA.includes(m));
    if (!usa.length) return;
    if (!clienteId) err('Para usar cuenta corriente o saldo a favor elegí el cliente');
    const saldo = saldoCliente(clienteId), favor = Math.max(0, -saldo);
    const usaSaldo = r2(usa.filter(([m, x]) => m === 'SALDO' && x > 0).reduce((a, [, x]) => a + x, 0));
    if (usaSaldo > favor + 0.009) err(`El cliente tiene ${moneyTxt(favor)} a favor y querés usar ${moneyTxt(usaSaldo)}`);
    const fiado = r2(usa.filter(([m]) => m === 'CUENTA').reduce((a, [, x]) => a + x, 0));
    if (fiado > 0) {
      if (!puede('fiado')) err('No tenés permiso para vender a cuenta corriente');
      const lim = num(getConfig().fiado_limite || 0), nueva = r2(saldo + usaSaldo + fiado);
      if (lim > 0 && nueva > lim + 0.009) err(`Con esto debería ${moneyTxt(nueva)} y el límite de cuenta corriente es ${moneyTxt(lim)}`);
    }
  }
  function pago(medio, monto, concepto, { ventaId = null, pedidoId = null, clienteId = null, cajaId = null, cuentaDe = null } = {}) {
    const gid = run('INSERT INTO pagos(fecha, venta_id, pedido_id, caja_id, cliente_id, medio, monto, concepto, usuario) VALUES (?,?,?,?,?,?,?,?,?)',
      [ahora(), ventaId, pedidoId, cajaId, clienteId, medio, monto, concepto, operador()]).lastrowid;
    if (MEDIOS_CTA.includes(medio)) {
      const tipo = medio === 'CUENTA' ? 'FIADO' : (monto > 0 ? 'USO_SALDO' : 'A_FAVOR');
      const t = { FIADO: 'Compra a cuenta', USO_SALDO: 'Usó saldo a favor', A_FAVOR: 'Queda a favor' }[tipo];
      const ref = ventaId ? `venta #${ventaId}` : pedidoId ? `pedido #${pedidoId}` : '';
      run('INSERT INTO cuenta_mov(cliente_id, fecha, tipo, importe, concepto, venta_id, pedido_id, pago_id, usuario) VALUES (?,?,?,?,?,?,?,?,?)',
        [cuentaDe, ahora(), tipo, monto, (t + ' ' + ref).trim(), ventaId, pedidoId, gid, operador()]);
    }
    return gid;
  }
  function anularPagos(where, par) {
    const ids = q("SELECT id FROM pagos WHERE estado = 'ACTIVO' AND " + where, par).map(r => r.id);
    for (const gid of ids) { run("UPDATE pagos SET estado = 'ANULADO' WHERE id = ?", [gid]); run("UPDATE cuenta_mov SET estado = 'ANULADO' WHERE pago_id = ?", [gid]); }
    return ids;
  }
  function variante(vid) {
    const v = q1('SELECT v.*, p.nombre AS producto, p.precio AS p_precio, p.costo AS p_costo, p.activo AS p_activo, p.grabable, p.categoria_id ' +
      'FROM variantes v JOIN productos p ON p.id = v.producto_id WHERE v.id = ?', [int(vid || 0)]);
    if (!v) err('Hay un producto que ya no existe: actualizá la pantalla');
    v.precio_final = v.precio !== null && v.precio !== undefined ? v.precio : v.p_precio;
    v.costo_final = v.costo !== null && v.costo !== undefined ? v.costo : v.p_costo;
    v.descripcion = v.producto + (v.nombre ? ' · ' + v.nombre : '');
    return v;
  }
  function moverStock(vid, cantidad, tipo, costo = 0, motivo = '', { ventaId = null, pedidoId = null, compraId = null } = {}) {
    run('UPDATE variantes SET stock = stock + ? WHERE id = ?', [cantidad, vid]);
    run('INSERT INTO stock_mov(variante_id, fecha, tipo, cantidad, costo, motivo, venta_id, pedido_id, compra_id, usuario) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [vid, ahora(), tipo, cantidad, costo || 0, String(motivo || '').slice(0, 200), ventaId, pedidoId, compraId, operador()]);
  }
  function controlarStock(pedidos) {
    if (getConfig().stock_negativo === '1') return;
    for (const [vid, c] of pedidos) {
      const v = variante(vid);
      if (v.stock < c - 0.0001) err(`No alcanza el stock de ${v.descripcion} (quedan ${fmtG(v.stock)})`);
    }
  }
  function codigoAuto(vid) {
    let n = 20000000 + vid;
    while (q1('SELECT 1 AS x FROM variantes WHERE codigo = ? AND id != ?', [String(n), vid])) n += 1000000;
    return String(n);
  }
  function listarProductos(where = '1=1', par = [], conCosto = true) {
    const out = q('SELECT p.*, c.nombre AS categoria, c.color AS color_cat, ' +
      '(SELECT archivo FROM fotos f WHERE f.producto_id = p.id ORDER BY f.orden, f.id LIMIT 1) AS foto ' +
      'FROM productos p LEFT JOIN categorias c ON c.id = p.categoria_id WHERE ' + where +
      ' ORDER BY p.activo DESC, c.orden, p.orden, p.nombre COLLATE NOCASE', par);
    if (!out.length) return out;
    const ids = out.map(p => int(p.id)).join(',');
    const vs = {};
    q('SELECT v.*, (SELECT archivo FROM fotos f WHERE f.variante_id = v.id ORDER BY f.orden, f.id LIMIT 1) AS foto FROM variantes v ' +
      `WHERE v.producto_id IN (${ids}) ORDER BY v.activo DESC, v.orden, v.id`).forEach(v => { (vs[v.producto_id] = vs[v.producto_id] || []).push(v); });
    for (const p of out) {
      p.variantes = vs[p.id] || [];
      for (const v of p.variantes) { v.precio_final = v.precio !== null && v.precio !== undefined ? v.precio : p.precio; if (!conCosto) v.costo = null; }
      p.stock = r2(p.variantes.filter(v => v.activo).reduce((a, v) => a + v.stock, 0));
      p.bajo = !!(p.activo && (p.stock <= 0 || (p.stock_minimo && p.stock <= p.stock_minimo)));
      if (!conCosto) p.costo = null;
    }
    return out;
  }
  const miCaja = (usuario) => q1("SELECT * FROM cajas WHERE usuario = ? AND estado = 'ABIERTA' ORDER BY id DESC LIMIT 1", [usuario || G.usuario]);
  function resumenCaja(c) {
    const cid = c.id, todos = {};
    q("SELECT medio, SUM(monto) AS m FROM pagos WHERE caja_id = ? AND estado = 'ACTIVO' GROUP BY medio", [cid]).forEach(r => { todos[r.medio] = r2(r.m); });
    const medios = {}; for (const [k, v] of Object.entries(todos)) if (MEDIOS.includes(k)) medios[k] = v;
    const movs = q('SELECT * FROM caja_movimientos WHERE caja_id = ? ORDER BY id', [cid]);
    const ingresos = r2(movs.filter(m => m.tipo === 'INGRESO').reduce((a, m) => a + m.importe, 0));
    const retiros = r2(movs.filter(m => m.tipo === 'RETIRO').reduce((a, m) => a + m.importe, 0));
    const Q = sql => val(sql, [cid]) || 0;
    return {
      medios: MEDIOS.filter(k => k in medios).map(k => ({ medio: k, total: medios[k] })), total: r2(Object.values(medios).reduce((a, x) => a + x, 0)),
      efectivo: medios.EFECTIVO || 0, fondo: c.fondo, ingresos, retiros, movimientos: movs,
      esperado: r2(c.fondo + (medios.EFECTIVO || 0) + ingresos - retiros),
      ventas: Q("SELECT COUNT(*) FROM ventas WHERE caja_id = ? AND estado = 'ACTIVA'"),
      anuladas: Q("SELECT COUNT(*) FROM ventas WHERE caja_id = ? AND estado = 'ANULADA'"),
      cambios: Q("SELECT COUNT(*) FROM ventas WHERE caja_id = ? AND estado = 'ACTIVA' AND tipo = 'CAMBIO'"),
      fiado: todos.CUENTA || 0, saldo_usado: todos.SALDO || 0,
      cobros_pedidos: r2(Q("SELECT SUM(monto) FROM pagos WHERE caja_id = ? AND pedido_id IS NOT NULL AND estado = 'ACTIVO' AND " + SQL_REAL)),
      cobros_cuentas: r2(Q("SELECT SUM(monto) FROM pagos WHERE caja_id = ? AND cliente_id IS NOT NULL AND estado = 'ACTIVO' AND " + SQL_REAL)),
    };
  }
  function cajaPara(cid) {
    if (cid) {
      const c = q1('SELECT * FROM cajas WHERE id = ?', [int(cid)]);
      if (!c) err('La caja no existe');
      if (c.usuario !== G.usuario && G.rol !== 'ADMIN') err('Esa caja es de otro usuario');
      return c;
    }
    const c = miCaja(); if (!c) err('No tenés una caja abierta');
    return c;
  }
  function armarItems(items, precioLibre = false) {
    const out = [], pedidos = new Map();
    for (const it of items || []) {
      const v = variante(it.variante_id);
      if (!v.activo || !v.p_activo) err(`${v.descripcion} ya no está a la venta`);
      const c = cant(it.cantidad || 1);
      let precio = v.precio_final;
      if (precioLibre && lleno(it.precio)) precio = importe(it.precio, 'precio');
      out.push([v, c, precio]);
      pedidos.set(v.id, (pedidos.get(v.id) || 0) + c);
    }
    controlarStock(pedidos);
    return out;
  }
  function descuento(d, subtotal) {
    let desc = lleno(d.descuento) ? importe(d.descuento, 'descuento') : 0;
    if (String(d.descuento_tipo || '') === '%') { if (desc > 100) err('El descuento no puede ser más del 100%'); desc = r2(subtotal * desc / 100); }
    if (desc > subtotal + 0.001) err('El descuento es mayor que el total');
    if (desc > 0 && !puede('descuentos')) err('No tenés permiso para hacer descuentos');
    return desc;
  }
  function pedidoVer(pid) {
    const p = q1('SELECT p.*, c.nombre AS cliente, c.telefono, c.instagram, c.direccion AS cli_direccion, c.localidad, c.cp, c.dni ' +
      'FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id WHERE p.id = ?', [pid]);
    if (!p) err('El pedido no existe');
    p.items = q('SELECT i.*, (SELECT archivo FROM fotos f JOIN variantes v ON v.producto_id = f.producto_id WHERE v.id = i.variante_id ' +
      'ORDER BY (f.variante_id = v.id) DESC, f.orden LIMIT 1) AS foto FROM pedido_items i WHERE i.pedido_id = ? ORDER BY i.id', [pid]);
    p.pagos = q('SELECT * FROM pagos WHERE pedido_id = ? ORDER BY id', [pid]);
    p.pagado = r2(p.pagos.filter(x => x.estado === 'ACTIVO').reduce((a, x) => a + x.monto, 0));
    p.saldo = r2(p.total - p.pagado);
    p.vencido = !!(p.tipo === 'APARTADO' && p.fecha_entrega && p.fecha_entrega < hoy() && ABIERTOS.includes(p.estado));
    return p;
  }
  function registrarPagos(medios, pedidoId, concepto = 'Pago') {
    const caja = miCaja();
    const cli = val('SELECT cliente_id FROM pedidos WHERE id = ?', [pedidoId]);
    controlarCuenta(cli, medios);
    for (const [medio, monto] of medios) pago(medio, monto, concepto, { pedidoId, cajaId: caja ? caja.id : null, cuentaDe: cli });
  }
  function devolverStockPedido(pid, motivo) {
    for (const it of q('SELECT * FROM pedido_items WHERE pedido_id = ? AND variante_id IS NOT NULL', [pid])) moverStock(it.variante_id, it.cantidad, 'CANCELACION', it.costo, motivo, { pedidoId: pid });
  }
  function guardarCliente(d) {
    const nombre = txt(d.nombre, 100);
    if (!nombre) err('Escribí el nombre del cliente');
    const par = [nombre, txt(d.telefono, 40), txt(d.instagram, 60).replace(/^@+/, ''), txt(d.email, 100), txt(d.direccion, 160), txt(d.localidad, 80), txt(d.cp, 10), txt(d.dni, 12), String(d.notas || '').trim()];
    if (d.id) { run('UPDATE clientes SET nombre=?, telefono=?, instagram=?, email=?, direccion=?, localidad=?, cp=?, dni=?, notas=? WHERE id=?', [...par, int(d.id)]); return int(d.id); }
    return run('INSERT INTO clientes(nombre, telefono, instagram, email, direccion, localidad, cp, dni, notas, creado) VALUES (?,?,?,?,?,?,?,?,?,?)', [...par, ahora()]).lastrowid;
  }
  const ORDEN_TALLES = ['RN', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '3XL', '4XL', '5XL', 'U', 'ÚNICO', 'UNICO'];
  function ordenarTalles(talles) {
    const k = t => { const u = String(t).toUpperCase(); if (/^\d+(\.\d+)?$/.test(u)) return [0, parseFloat(u), u]; return [1, ORDEN_TALLES.includes(u) ? ORDEN_TALLES.indexOf(u) : 99, u]; };
    return [...talles].sort((a, b) => { const x = k(a), y = k(b); for (let i = 0; i < 3; i++) { if (x[i] < y[i]) return -1; if (x[i] > y[i]) return 1; } return 0; });
  }
  const stockBajo = () => q('SELECT v.id, v.nombre, v.stock, p.id AS producto_id, p.nombre AS producto, p.stock_minimo FROM variantes v JOIN productos p ON p.id = v.producto_id ' +
    'WHERE v.activo = 1 AND p.activo = 1 AND (v.stock <= 0 OR (p.stock_minimo > 0 AND v.stock <= p.stock_minimo)) ORDER BY v.stock, p.nombre LIMIT 60');
  function limpiarActividad(textos, reemplazo) {       // legal.limpiar_actividad
    const lista = [...new Set(textos.map(x => String(x || '').trim()).filter(x => x.length >= 3))].sort((a, b) => b.length - a.length);
    for (const t of lista) {
      const pat = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      for (const r of q('SELECT id, detalle FROM actividad WHERE detalle LIKE ?', ['%' + t + '%'])) run('UPDATE actividad SET detalle = ? WHERE id = ?', [String(r.detalle).replace(pat, reemplazo), r.id]);
    }
  }

  /* ============================================================ rutas */
  const RUTAS = [];
  /* R(método, patrón, nombre, función, {perm: [..] (alcanza con uno), admin, sinTx}) */
  function R(metodo, patron, nombre, fn, op = {}) {
    const claves = []; const re = new RegExp('^' + patron.replace(/<(int:)?(\w+)>/g, (_, i, k) => { claves.push([k, !!i]); return i ? '(\\d+)' : '([^/]+)'; }) + '$');
    RUTAS.push({ metodo, re, claves, nombre, fn, op });
  }
  const ACCIONES = {
    producto_guardar: 'Modificó producto', fotos_subir: 'Subió fotos', foto_borrar: 'Borró foto', stock_ajuste: 'AJUSTÓ stock', compra_guardar: 'Cargó compra',
    compra_anular: 'ANULÓ compra', caja_abrir: 'Abrió la caja', caja_movimiento: 'Retiro / ingreso de efectivo', caja_cerrar: 'Cerró caja (arqueo)',
    venta_crear: 'Vendió', venta_anular: 'ANULÓ una venta', pedido_guardar: 'Guardó pedido', pedido_estado: 'Cambió estado de pedido', pedido_pagar: 'Cobró pedido',
    pago_anular: 'ANULÓ un pago', gasto_guardar: 'Cargó gasto', gasto_borrar: 'Borró gasto', cliente_guardar: 'Guardó cliente',
    cuenta_cobrar: 'Cobró cuenta corriente', cuenta_ajuste: 'Ajustó cuenta corriente', cuenta_mov_anular: 'ANULÓ movimiento de cuenta',
    precios_masivos: 'CAMBIÓ PRECIOS en masa', categoria_guardar: 'Modificó categoría', config_guardar: 'Cambió la configuración', usuario_guardar: 'Modificó usuarios',
  };
  function anotarActividad(nombre, params, d) {
    if (!ACCIONES[nombre]) return;
    const det = Object.entries(params || {}).map(([k, v]) => `${k} ${v}`);
    for (const k of ['nombre', 'fecha', 'estado', 'monto', 'importe', 'medio', 'categoria', 'descripcion', 'usuario', 'motivo', 'tipo', 'concepto', 'contado'])
      if (d && d[k] !== undefined && d[k] !== null && d[k] !== '' && typeof d[k] !== 'object') det.push(`${k}: ${d[k]}`);
    registrarActividad(G.usuario, ACCIONES[nombre], det.join(' · '));
  }
  const PERMITIDO_BLOQUEADO = new Set(['/api/copia/hecha', '/api/copia/aviso', '/api/legal/aceptar', '/api/logout', '/api/config', '/api/me/clave', '/api/ingreso']);
  const LIBRES_LEGAL = new Set(['/api/logout', '/api/legal/aceptar', '/api/me/clave', '/api/ingreso']);
  const sinPermiso = () => ({ cuerpo: { error: 'No tenés permiso para esta sección. Pedíselo al administrador.' }, status: 403 });

  async function atender(metodo, url, cuerpo, archivo) {
    const u = new URL(url, 'http://x');
    const ruta = RUTAS.find(r => r.metodo === metodo && r.re.test(u.pathname));
    if (!ruta) return { cuerpo: { error: 'No existe: ' + u.pathname }, status: 404 };
    const m = ruta.re.exec(u.pathname), params = {};
    ruta.claves.forEach(([k, i], n) => { params[k] = i ? int(m[n + 1]) : decodeURIComponent(m[n + 1]); });
    const args = Object.fromEntries(u.searchParams.entries());
    cargarG();
    if (ruta.op.perm && !ruta.op.perm.some(puede)) return sinPermiso();
    if (ruta.op.admin && G.rol !== 'ADMIN') err('Esta acción sólo la puede hacer un usuario ADMINISTRADOR');
    const cfg = getConfig();
    const lic = await estadoLicencia(cfg);
    const escribe = metodo !== 'GET';
    if (escribe && !LIBRES_LEGAL.has(u.pathname) && !legalAceptado(cfg))
      return { cuerpo: { error: 'Antes de empezar, el administrador tiene que aceptar los términos de uso (se muestran al entrar con el usuario administrador).', legal: true }, status: 403 };
    if (escribe && lic.bloqueado && !PERMITIDO_BLOQUEADO.has(u.pathname))
      return { cuerpo: { error: lic.mensaje + ' Para seguir usándolo cargá la licencia en Datos > Configuración.', bloqueado: true }, status: 403 };
    const req = { args, d: cuerpo || {}, params, archivo, lic, cfg, path: u.pathname };
    let res;
    if (ruta.op.sinTx) res = await ruta.fn(req);
    else if (escribe) res = await N().hacer(() => { cargarG(); anotarPrueba(); const r = ruta.fn(req); if (!(r && r.__status >= 400)) anotarActividad(ruta.nombre, params, req.d); return r; });
    else res = ruta.fn(req);
    if (res && res.__status) { const s = res.__status; delete res.__status; return { cuerpo: res, status: s }; }
    return { cuerpo: res };
  }

  /* -------- primera vez: datos iniciales de la tienda (como init_db) */
  function inicializar({ tienda, nombre, email, uid }) {
    for (const [k, v] of Object.entries(DEFAULT_CONFIG)) run('INSERT OR IGNORE INTO config(clave, valor) VALUES (?, ?)', [k, v]);
    ponerConfig('nombre_consultorio', tienda);
    ponerConfig('prueba_inicio', hoy()); ponerConfig('prueba_ultima', hoy());
    if (!val('SELECT COUNT(*) AS n FROM usuarios')) run('INSERT INTO usuarios(usuario, nombre, rol, uid, email_auth) VALUES (?,?,?,?,?)', [email, nombre, 'ADMIN', uid, email]);
    if (!val("SELECT COUNT(*) FROM config WHERE clave = 'categorias_cargadas'")) {
      if (!val('SELECT COUNT(*) FROM categorias')) CATEGORIAS_INICIALES.forEach(([n, c], i) => run('INSERT INTO categorias(nombre, color, orden) VALUES (?,?,?)', [n, c, i + 1]));
      ponerConfig('categorias_cargadas', '1');
    }
    registrarActividad(email, 'Creó la cuenta de la tienda en la nube', tienda);
    return true;
  }

  /* ---------------------------------------------------------------- sesión y "yo" */
  R('GET', '/api/actividad', 'actividad_listar', ({ args }) => {
    const desde = args.desde || hoy().slice(0, 8) + '01', hasta = (args.hasta || hoy()) + ' 23:59:59';
    let sql = 'SELECT * FROM actividad WHERE fecha >= ? AND fecha <= ?'; const p = [desde, hasta];
    if (args.usuario) { sql += ' AND usuario = ?'; p.push(args.usuario); }
    return q(sql + ' ORDER BY id DESC LIMIT 2000', p);
  }, { admin: true });
  R('POST', '/api/ingreso', 'ingreso', () => { registrarActividad(G.usuario, 'Ingresó al sistema', navigator.userAgent.includes('Mobile') ? 'celular' : 'computadora'); return { ok: true }; });

  /* ---------------------------------------------------------------- recordatorio de copia de seguridad (cada 7 días) */
  const fechaPrimera = () => { try { const r = q1('SELECT MIN(fecha) AS f FROM actividad'); return r && r.f ? String(r.f).slice(0, 10) : ''; } catch (e) { return ''; } };
  R('GET', '/api/copia/estado', 'copia_estado', () => {
    const c = getConfig(), ultima = c.copia_ultima || '', ref = ultima || fechaPrimera() || hoy();
    const dias = Math.max(0, Math.round((new Date(hoy() + 'T12:00:00') - new Date(ref.slice(0, 10) + 'T12:00:00')) / 86400000));
    return { ultima, dias, off: c.copia_aviso_off === '1', admin: G.rol === 'ADMIN' };
  });
  R('POST', '/api/copia/hecha', 'copia_hecha', () => {
    run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', ['copia_ultima', hoy()]);
    registrarActividad(G.usuario, 'Bajó una copia de seguridad de los datos');
    return { ok: true };
  });
  R('POST', '/api/copia/aviso', 'copia_aviso', ({ d }) => {
    const off = int(d.off) ? '1' : '0';
    run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', ['copia_aviso_off', off]);
    registrarActividad(G.usuario, off === '1' ? 'APAGÓ el recordatorio de copia de seguridad (aceptó que guardar copias es responsabilidad del negocio)' : 'Prendió el recordatorio de copia de seguridad');
    return { ok: true };
  }, { admin: true });
  R('POST', '/api/logout', 'logout', () => { N().hacer(() => registrarActividad(G.usuario, 'Salió del sistema')).catch(() => {}); return { ok: true }; }, { sinTx: true });
  const CFG_PUBLICA = ['nombre_consultorio', 'razon_social', 'cuit', 'domicilio', 'telefono', 'whatsapp', 'instagram', 'ticket_leyenda', 'catalogo_titulo',
    'catalogo_pie', 'sena_porcentaje', 'dias_apartado', 'stock_negativo', 'usa_envios', 'logo_tienda', 'categorias_gasto', 'talles_letras', 'talles_numeros', 'talles_ninos', 'fiado_limite',
    'catalogo_online', 'catalogo_online_precios', 'catalogo_online_texto'];
  R('GET', '/api/me', 'me', ({ cfg, lic }) => {
    const perm = G.rol === 'ADMIN' ? PERMISOS.map(p => p[0]) : [...G.permisos].sort();
    return { usuario: G.usuario, nombre: G.nombre, rol: G.rol, permisos: perm, minutos_inactividad: int(cfg.minutos_inactividad || 0),
      cfg: Object.fromEntries(CFG_PUBLICA.map(k => [k, cfg[k] || ''])), marca: window.MARCA, version: window.VERSION,
      licencia: G.rol === 'ADMIN' ? lic : Object.fromEntries(['activa', 'demo', 'bloqueado', 'mensaje', 'por_vencer'].map(k => [k, lic[k]])),
      clave_default: false, nube: true, sin_red: !!N().sinRed, es_mail: (G.usuario || '').includes('@'), link_catalogo: N().linkCatalogo() };
  });
  R('POST', '/api/me/clave', 'cambiar_clave', async ({ d }) => {
    if ((d.nueva || '').length < 6) err('La contraseña nueva debe tener al menos 6 letras o números');
    if (!(G.usuario || '').includes('@')) err('Tu contraseña la cambia el administrador desde Datos > Usuarios.');
    await N().cambiarMiClave(d.actual || '', d.nueva);
    await N().hacer(() => registrarActividad(G.usuario, 'Cambió su contraseña'));
    return { ok: true };
  }, { sinTx: true });

  /* ---------------------------------------------------------------- categorías y productos */
  R('GET', '/api/categorias', 'categorias_listar', ({ args }) => q('SELECT c.*, (SELECT COUNT(*) FROM productos p WHERE p.categoria_id = c.id AND p.activo = 1) AS productos FROM categorias c ' +
    (args.todas === '1' ? '' : 'WHERE c.activo = 1 ') + 'ORDER BY c.orden, c.nombre'));
  R('POST', '/api/categorias', 'categoria_guardar', ({ d }) => {
    const nombre = txt(d.nombre, 40); if (!nombre) err('Escribí el nombre de la categoría');
    if (d.id) run('UPDATE categorias SET nombre = ?, color = ?, activo = ? WHERE id = ?', [nombre, d.color || '#8a5a2b', pyDef(d, 'activo', 1) ? 1 : 0, int(d.id)]);
    else run('INSERT INTO categorias(nombre, color, orden) VALUES (?,?,?)', [nombre, d.color || '#8a5a2b', (val('SELECT MAX(orden) FROM categorias') || 0) + 1]);
    return { ok: true };
  }, { perm: ['productos'] });
  const verCostos = () => puede('productos') || puede('informes') || puede('compras');
  R('GET', '/api/productos', 'productos_listar', ({ args }) => {
    const where = ['1=1'], par = [];
    if (args.todos !== '1') where.push('p.activo = 1');
    if (args.categoria_id) { where.push('p.categoria_id = ?'); par.push(int(args.categoria_id)); }
    const t = String(args.q || '').trim();
    if (t) { where.push('(p.nombre LIKE ? OR p.descripcion LIKE ? OR p.marca LIKE ? OR EXISTS (SELECT 1 FROM variantes v WHERE v.producto_id = p.id AND (v.nombre LIKE ? OR v.codigo = ?)))'); par.push(`%${t}%`, `%${t}%`, `%${t}%`, `%${t}%`, t); }
    return listarProductos(where.join(' AND '), par, verCostos());
  });
  R('GET', '/api/productos/<int:pid>', 'producto_ver', ({ params }) => {
    const l = listarProductos('p.id = ?', [params.pid], verCostos()); if (!l.length) err('No existe', 404);
    const p = l[0];
    p.fotos = q('SELECT * FROM fotos WHERE producto_id = ? ORDER BY orden, id', [params.pid]);
    p.movimientos = puede('productos') ? q('SELECT m.*, v.nombre AS variante FROM stock_mov m JOIN variantes v ON v.id = m.variante_id WHERE v.producto_id = ? ORDER BY m.id DESC LIMIT 60', [params.pid]) : [];
    p.vendidos_30 = val("SELECT COALESCE(-SUM(m.cantidad),0) FROM stock_mov m JOIN variantes v ON v.id = m.variante_id WHERE v.producto_id = ? AND m.tipo IN ('VENTA','PEDIDO') AND m.fecha >= ?", [params.pid, haceDias(30)]);
    return p;
  });
  R('POST', '/api/productos', 'producto_guardar', ({ d }) => {
    const nombre = txt(d.nombre, 100); if (!nombre) err('Escribí el nombre del producto');
    let variantes = d.variantes;
    if (variantes !== undefined && variantes !== null && !Array.isArray(variantes)) err('Variantes inválidas');
    const par = [nombre, int(d.categoria_id || 0) || null, String(d.descripcion || '').trim().slice(0, 1000), importe(d.precio, 'precio'), importe(d.costo, 'costo'),
      r2(num(d.stock_minimo)), txt(d.marca, 60), txt(d.temporada, 40), pyDef(d, 'en_catalogo', 1) ? 1 : 0, pyDef(d, 'activo', 1) ? 1 : 0];
    let pid;
    if (d.id) {
      pid = int(d.id);
      if (!q1('SELECT 1 AS x FROM productos WHERE id = ?', [pid])) err('El producto no existe');
      run('UPDATE productos SET nombre=?, categoria_id=?, descripcion=?, precio=?, costo=?, stock_minimo=?, marca=?, temporada=?, en_catalogo=?, activo=? WHERE id=?', [...par, pid]);
    } else {
      pid = run('INSERT INTO productos(nombre, categoria_id, descripcion, precio, costo, stock_minimo, marca, temporada, en_catalogo, activo, orden, creado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        [...par, (val('SELECT MAX(orden) FROM productos') || 0) + 1, ahora()]).lastrowid;
    }
    if ((variantes === undefined || variantes === null) && !d.id) variantes = [{ nombre: '', codigo: d.codigo || '', stock_inicial: d.stock_inicial }];
    const vistos = new Set();
    (variantes || []).forEach((v, i) => {
      v = v || {};
      const talle = txt(v.talle, 20), color = txt(v.color, 40);
      const vn = (talle || color) ? [talle, color].filter(Boolean).join(' · ') : txt(v.nombre, 80);
      if (vistos.has(vn.toLowerCase())) err(`La variante "${vn || 'sin nombre'}" está repetida`);
      vistos.add(vn.toLowerCase());
      const cod = txt(v.codigo, 40);
      if (cod) {
        const otro = q1('SELECT p.nombre FROM variantes v JOIN productos p ON p.id = v.producto_id WHERE v.codigo = ? AND v.id != ? AND v.activo = 1', [cod, int(v.id || 0)]);
        if (otro) err(`El código ${cod} ya lo tiene ${otro.nombre}`);
      }
      const pr = lleno(v.precio) ? importe(v.precio, 'precio') : null;
      const co = lleno(v.costo) ? importe(v.costo, 'costo') : null;
      let vid;
      if (v.id) {
        vid = int(v.id);
        run('UPDATE variantes SET nombre=?, talle=?, color=?, codigo=?, precio=?, costo=?, activo=?, orden=? WHERE id=? AND producto_id=?', [vn, talle, color, cod, pr, co, pyDef(v, 'activo', 1) ? 1 : 0, i, vid, pid]);
      } else {
        vid = run('INSERT INTO variantes(producto_id, nombre, talle, color, codigo, precio, costo, orden) VALUES (?,?,?,?,?,?,?,?)', [pid, vn, talle, color, cod, pr, co, i]).lastrowid;
        if (lleno(v.stock_inicial) && num(v.stock_inicial) !== 0) moverStock(vid, r2(num(v.stock_inicial)), 'INICIAL', co !== null ? co : par[4], 'Stock inicial');
      }
      if (!cod) run('UPDATE variantes SET codigo = ? WHERE id = ?', [codigoAuto(vid), vid]);
    });
    if (!q1('SELECT 1 AS x FROM variantes WHERE producto_id = ? AND activo = 1', [pid]) && par[9]) err('El producto tiene que tener al menos una variante activa');
    return { ok: true, id: pid };
  }, { perm: ['productos'] });
  R('POST', '/api/productos/precios', 'precios_masivos', ({ d }) => {
    const pct = num(d.porcentaje);
    if (!pct || pct <= -100 || pct > 1000) err('Escribí el porcentaje (ej. 15 para subir, -30 para liquidar)');
    const redondeo = int(num(d.redondeo || 0));
    const where = ['p.activo = 1'], par = [];
    for (const [k, col] of [['categoria_id', 'p.categoria_id'], ['temporada', 'p.temporada'], ['marca', 'p.marca']]) if (String(d[k] ?? '').trim()) { where.push(col + ' = ?'); par.push(d[k]); }
    const f = 1 + pct / 100;
    const red = x => { x = x * f; return redondeo > 0 ? Math.round(x / redondeo) * redondeo : r2(x); };
    const prods = q('SELECT id, precio FROM productos p WHERE ' + where.join(' AND '), par);
    for (const p of prods) {
      run('UPDATE productos SET precio = ? WHERE id = ?', [red(p.precio), p.id]);
      for (const v of q('SELECT id, precio FROM variantes WHERE producto_id = ? AND precio IS NOT NULL', [p.id])) run('UPDATE variantes SET precio = ? WHERE id = ?', [red(v.precio), v.id]);
    }
    return { ok: true, productos: prods.length };
  }, { perm: ['productos'] });
  /* fotos: primero se achican y se suben las imágenes; después se anotan en la base */
  R('POST', '/api/productos/<int:pid>/fotos', 'fotos_subir', async ({ params, archivo }) => {
    const archivos = (archivo && archivo.fotos) || [];
    if (!archivos.length) err('Elegí al menos una foto');
    if (!q1('SELECT 1 AS x FROM productos WHERE id = ?', [params.pid])) err('El producto no existe');
    const vid = int((archivo.form || {}).variante_id || 0) || null;
    const listas = [];
    for (const f of archivos.slice(0, 12)) {
      const im = await N().prepararFoto(f);
      const nombre = N().nombreFoto();
      await N().imgSubir(nombre, im.grande, im.chica);
      listas.push(nombre);
    }
    const nuevas = await N().hacer(() => {
      cargarG();
      let orden = val('SELECT MAX(orden) FROM fotos WHERE producto_id = ?', [params.pid]) || 0;
      const ids = listas.map(a => run('INSERT INTO fotos(producto_id, variante_id, archivo, orden, creado) VALUES (?,?,?,?,?)', [params.pid, vid, a, ++orden, ahora()]).lastrowid);
      anotarActividad('fotos_subir', params, { tipo: listas.length + ' foto(s)' });
      return ids;
    });
    return { ok: true, ids: nuevas };
  }, { perm: ['productos'], sinTx: true });
  R('POST', '/api/fotos/<int:fid>', 'foto_modificar', ({ params, d }) => {
    const f = q1('SELECT * FROM fotos WHERE id = ?', [params.fid]); if (!f) err('No existe', 404);
    if (d.principal) { run('UPDATE fotos SET orden = orden + 1 WHERE producto_id = ?', [f.producto_id]); run('UPDATE fotos SET orden = 0 WHERE id = ?', [params.fid]); }
    if ('variante_id' in d) run('UPDATE fotos SET variante_id = ? WHERE id = ?', [int(d.variante_id || 0) || null, params.fid]);
    return { ok: true };
  }, { perm: ['productos'] });
  R('DELETE', '/api/fotos/<int:fid>', 'foto_borrar', async ({ params }) => {
    const f = q1('SELECT * FROM fotos WHERE id = ?', [params.fid]);
    if (f) {
      await N().hacer(() => { cargarG(); run('DELETE FROM fotos WHERE id = ?', [params.fid]); anotarActividad('foto_borrar', params, {}); });
      if (!q1('SELECT 1 AS x FROM fotos WHERE archivo = ?', [f.archivo])) N().imgBorrar(f.archivo).catch(() => {});
    }
    return { ok: true };
  }, { perm: ['productos'], sinTx: true });
  R('GET', '/api/buscar', 'buscar_variantes', ({ args }) => {
    const t = String(args.q || '').trim();
    const base = 'SELECT v.id, v.nombre, v.talle, v.color, v.codigo, v.stock, v.producto_id, COALESCE(v.precio, p.precio) AS precio, p.nombre AS producto, ' +
      'COALESCE((SELECT archivo FROM fotos f WHERE f.variante_id = v.id ORDER BY f.orden LIMIT 1), ' +
      '(SELECT archivo FROM fotos f WHERE f.producto_id = p.id ORDER BY f.orden, f.id LIMIT 1)) AS foto ' +
      'FROM variantes v JOIN productos p ON p.id = v.producto_id WHERE v.activo = 1 AND p.activo = 1 ';
    let out = t ? q(base + "AND v.codigo != '' AND v.codigo = ?", [t]) : [];
    const exacto = out.length > 0;
    if (!out.length && t) {
      const pal = t.split(/\s+/);
      out = q(base + pal.map(() => " AND (p.nombre || ' ' || v.nombre || ' ' || p.marca) LIKE ?").join('') + ' ORDER BY p.nombre, v.orden LIMIT 40', pal.map(w => `%${w}%`));
    }
    out.forEach(v => { v.descripcion = v.producto + (v.nombre ? ' · ' + v.nombre : ''); });
    return { exacto, resultados: out };
  });
  R('POST', '/api/stock/ajuste', 'stock_ajuste', ({ d }) => {
    let cambios = 0;
    for (const it of (d.items && d.items.length ? d.items : [d])) {
      if (!it.variante_id || !lleno(it.real)) continue;
      const v = variante(it.variante_id), real = r2(num(it.real)), dif = r2(real - v.stock);
      if (Math.abs(dif) > 0.0001) { moverStock(v.id, dif, 'AJUSTE', v.costo_final, d.motivo || it.motivo || 'Conteo de stock'); cambios++; }
    }
    return { ok: true, cambios };
  }, { perm: ['productos'] });
  R('GET', '/api/stock/movimientos', 'stock_movimientos', ({ args }) => {
    const desde = fechaOk(args.desde || haceDias(30)), hasta = fechaOk(args.hasta || hoy()) + ' 23:59:59';
    let sql = 'SELECT m.*, p.nombre AS producto, v.nombre AS variante FROM stock_mov m JOIN variantes v ON v.id = m.variante_id JOIN productos p ON p.id = v.producto_id WHERE m.fecha BETWEEN ? AND ?';
    const par = [desde, hasta];
    for (const [k, col] of [['tipo', 'm.tipo'], ['producto_id', 'v.producto_id']]) if (args[k]) { sql += ` AND ${col} = ?`; par.push(args[k]); }
    return q(sql + ' ORDER BY m.id DESC LIMIT 3000', par);
  }, { perm: ['productos', 'compras'] });

  /* ---------------------------------------------------------------- compras a proveedores */
  R('GET', '/api/compras', 'compras_listar', ({ args }) => {
    const desde = fechaOk(args.desde || haceDias(90)), hasta = fechaOk(args.hasta || hoy());
    const out = q('SELECT * FROM compras WHERE fecha BETWEEN ? AND ? ORDER BY fecha DESC, id DESC', [desde, hasta]);
    out.forEach(c => { c.items = q('SELECT * FROM compra_items WHERE compra_id = ?', [c.id]); });
    return out;
  }, { perm: ['compras', 'informes'] });
  R('POST', '/api/compras', 'compra_guardar', ({ d }) => {
    const items = [];
    for (const it of d.items || []) {
      if (!it.variante_id || String(it.cantidad ?? '').trim() === '') continue;
      const v = variante(it.variante_id);
      const costo = String(it.costo ?? '').trim() ? importe(it.costo, 'costo') : v.costo_final;
      items.push([v, cant(it.cantidad), costo]);
    }
    if (!items.length) err('Cargá al menos un producto con su cantidad');
    const total = r2(items.reduce((a, [, c, k]) => a + c * k, 0));
    const medio = String(d.medio || '').toUpperCase();
    const cid = run('INSERT INTO compras(fecha, proveedor, comprobante, total, medio, notas, usuario, creado) VALUES (?,?,?,?,?,?,?,?)',
      [fechaOk(d.fecha || hoy()), txt(d.proveedor, 100), txt(d.comprobante, 60), total, MEDIOS.includes(medio) ? medio : '', String(d.notas || '').trim(), operador(), ahora()]).lastrowid;
    for (const [v, c, costo] of items) {
      run('INSERT INTO compra_items(compra_id, variante_id, descripcion, cantidad, costo) VALUES (?,?,?,?,?)', [cid, v.id, v.descripcion, c, costo]);
      moverStock(v.id, c, 'COMPRA', costo, 'Compra ' + (d.proveedor || ''), { compraId: cid });
      if (pyDef(d, 'actualizar_costo', true) && costo) {
        if ((v.costo !== null && v.costo !== undefined) || val('SELECT COUNT(*) FROM variantes WHERE producto_id = ?', [v.producto_id]) > 1) run('UPDATE variantes SET costo = ? WHERE id = ?', [costo, v.id]);
        else run('UPDATE productos SET costo = ? WHERE id = ?', [costo, v.producto_id]);
      }
    }
    if (d.de_la_caja && medio === 'EFECTIVO') {
      const c = miCaja(); if (!c) err('No tenés una caja abierta para sacar el efectivo');
      run('INSERT INTO caja_movimientos(caja_id, fecha, tipo, concepto, importe, usuario) VALUES (?,?,?,?,?,?)', [c.id, ahora(), 'RETIRO', ('Compra ' + (d.proveedor || '')).trim().slice(0, 100), total, operador()]);
    }
    return { ok: true, id: cid, total };
  }, { perm: ['compras'] });
  R('POST', '/api/compras/<int:cid>/anular', 'compra_anular', ({ params, d }) => {
    const motivo = txt(d.motivo, 200); if (motivo.length < 4) err('Escribí el motivo (queda registrado)');
    const c = q1('SELECT * FROM compras WHERE id = ?', [params.cid]);
    if (!c || c.estado !== 'ACTIVA') err('La compra no existe o ya estaba anulada');
    for (const it of q('SELECT * FROM compra_items WHERE compra_id = ?', [params.cid])) moverStock(it.variante_id, -it.cantidad, 'ANULACION', it.costo, 'Anulación compra: ' + motivo, { compraId: params.cid });
    run("UPDATE compras SET estado = 'ANULADA', notas = TRIM(notas || ' · ANULADA: ' || ?) WHERE id = ?", [motivo, params.cid]);
    return { ok: true };
  }, { perm: ['compras'] });

  /* ---------------------------------------------------------------- clientes y cuenta corriente */
  R('GET', '/api/clientes', 'clientes_listar', ({ args }) => {
    const t = String(args.q || '').trim();
    let sql = "SELECT c.*, (SELECT COUNT(*) FROM pedidos p WHERE p.cliente_id = c.id AND p.estado != 'CANCELADO') AS pedidos, " +
      "(SELECT COUNT(*) FROM ventas v WHERE v.cliente_id = c.id AND v.estado = 'ACTIVA') AS compras, " +
      '(SELECT MAX(x) FROM (SELECT MAX(fecha) AS x FROM pedidos WHERE cliente_id = c.id UNION SELECT MAX(fecha) FROM ventas WHERE cliente_id = c.id)) AS ultima, ' +
      "(SELECT COALESCE(SUM(importe),0) FROM cuenta_mov m WHERE m.cliente_id = c.id AND m.estado = 'ACTIVO') AS saldo " +
      'FROM clientes c WHERE COALESCE(c.borrado, 0) = 0';
    let par = [];
    if (t) { sql += ' AND (c.nombre LIKE ? OR c.telefono LIKE ? OR c.instagram LIKE ? OR c.dni = ?)'; par = [`%${t}%`, `%${t}%`, `%${t.replace(/^@+/, '')}%`, t]; }
    return q(sql + ' ORDER BY c.nombre COLLATE NOCASE LIMIT 500', par);
  }, { perm: ['clientes', 'pedidos', 'caja'] });
  R('POST', '/api/clientes', 'cliente_guardar', ({ d }) => ({ ok: true, id: guardarCliente(d) }), { perm: ['clientes', 'pedidos', 'caja'] });
  R('GET', '/api/clientes/<int:cid>', 'cliente_ver', ({ params }) => {
    const c = q1('SELECT * FROM clientes WHERE id = ?', [params.cid]); if (!c) err('No existe', 404);
    c.ventas = q('SELECT * FROM ventas WHERE cliente_id = ? ORDER BY fecha DESC LIMIT 100', [params.cid]);
    c.pedidos = q("SELECT p.*, (SELECT COALESCE(SUM(monto),0) FROM pagos g WHERE g.pedido_id = p.id AND g.estado = 'ACTIVO') AS pagado FROM pedidos p WHERE p.cliente_id = ? ORDER BY p.fecha DESC LIMIT 100", [params.cid]);
    c.total_comprado = r2(c.ventas.filter(v => v.estado === 'ACTIVA').reduce((a, v) => a + v.total, 0) + c.pedidos.filter(p => p.estado === 'ENTREGADO').reduce((a, p) => a + p.total, 0));
    c.saldo = saldoCliente(params.cid);
    c.cuenta = q('SELECT * FROM cuenta_mov WHERE cliente_id = ? ORDER BY fecha, id', [params.cid]);
    let s = 0; for (const m of c.cuenta) { if (m.estado === 'ACTIVO') s = r2(s + m.importe); m.saldo = s; }
    c.cuenta.reverse();
    return c;
  }, { perm: ['clientes', 'pedidos', 'caja'] });
  R('GET', '/api/cuentas', 'cuentas_listar', () => q('SELECT c.id, c.nombre, c.telefono, c.instagram, SUM(m.importe) AS saldo, MAX(m.fecha) AS ultimo, ' +
    "(SELECT MAX(fecha) FROM cuenta_mov x WHERE x.cliente_id = c.id AND x.tipo = 'PAGO' AND x.estado = 'ACTIVO') AS ultimo_pago " +
    "FROM cuenta_mov m JOIN clientes c ON c.id = m.cliente_id WHERE m.estado = 'ACTIVO' GROUP BY c.id HAVING ABS(SUM(m.importe)) > 0.009 ORDER BY SUM(m.importe) DESC")
    .map(x => Object.assign(x, { saldo: r2(x.saldo) })), { perm: ['clientes', 'fiado', 'caja'] });
  R('POST', '/api/clientes/<int:cid>/cobrar', 'cuenta_cobrar', ({ params, d }) => {
    const medios = mediosPago(d.pagos).filter(([m]) => MEDIOS.includes(m));
    if (!medios.length || medios.some(([, x]) => x <= 0)) err('Indicá cuánto paga');
    if (!q1('SELECT 1 AS x FROM clientes WHERE id = ?', [params.cid])) err('El cliente no existe');
    const deuda = saldoCliente(params.cid), total = r2(medios.reduce((a, [, x]) => a + x, 0));
    if (total > Math.max(0, deuda) + 0.009 && !d.forzar)
      return { confirmar: `Debe ${moneyTxt(Math.max(0, deuda))} y está pagando ${moneyTxt(total)}: la diferencia (${moneyTxt(total - Math.max(0, deuda))}) le queda a favor. ¿Seguimos?` };
    const caja = miCaja();
    for (const [medio, monto] of medios) {
      const gid = pago(medio, monto, 'Pago a cuenta', { clienteId: params.cid, cajaId: caja ? caja.id : null });
      run('INSERT INTO cuenta_mov(cliente_id, fecha, tipo, importe, concepto, pago_id, usuario) VALUES (?,?,?,?,?,?,?)', [params.cid, ahora(), 'PAGO', -monto, `Pagó (${MEDIOS_TXT[medio]})`, gid, operador()]);
    }
    return { ok: true, saldo: saldoCliente(params.cid) };
  }, { perm: ['fiado', 'caja'] });
  R('POST', '/api/clientes/<int:cid>/ajuste', 'cuenta_ajuste', ({ params, d }) => {
    let imp = r2(num(d.importe)); if (Math.abs(imp) < 0.01) err('Escribí el importe');
    if ((d.tipo || 'debe') === 'favor') imp = -Math.abs(imp); else if (d.tipo === 'debe') imp = Math.abs(imp);
    const concepto = txt(d.concepto, 120) || (imp > 0 ? 'Deuda anterior' : 'Saldo a favor');
    if (!q1('SELECT 1 AS x FROM clientes WHERE id = ?', [params.cid])) err('El cliente no existe');
    run('INSERT INTO cuenta_mov(cliente_id, fecha, tipo, importe, concepto, usuario) VALUES (?,?,?,?,?,?)', [params.cid, d.fecha ? fechaOk(d.fecha) + ' 12:00:00' : ahora(), 'AJUSTE', imp, concepto, operador()]);
    return { ok: true, saldo: saldoCliente(params.cid) };
  }, { perm: ['fiado'] });
  R('POST', '/api/cuenta-mov/<int:mid>/anular', 'cuenta_mov_anular', ({ params, d }) => {
    const motivo = txt(d.motivo, 200); if (motivo.length < 4) err('Escribí el motivo (queda registrado)');
    const m = q1('SELECT * FROM cuenta_mov WHERE id = ?', [params.mid]);
    if (!m || m.estado !== 'ACTIVO') err('El movimiento no existe o ya estaba anulado');
    if (m.pago_id && m.tipo === 'PAGO') anularPagos('id = ?', [m.pago_id]);
    else if (m.tipo !== 'AJUSTE') err('Ese movimiento viene de una venta o un pedido: anulalo desde ahí');
    run("UPDATE cuenta_mov SET estado = 'ANULADO', concepto = TRIM(concepto || ' · ANULADO: ' || ?) WHERE id = ?", [motivo, params.mid]);
    return { ok: true };
  }, { perm: ['fiado'] });
  R('POST', '/api/clientes/<int:cid>/borrar-definitivo', 'cliente_borrar_definitivo', ({ params, d }) => {
    if (String(d.confirmar || '').trim().toUpperCase() !== 'BORRAR') return { error: 'Para confirmar escribí BORRAR', __status: 400 };
    const c = q1('SELECT * FROM clientes WHERE id = ?', [params.cid]); if (!c) return { error: 'No existe ese cliente', __status: 404 };
    const s = saldoCliente(params.cid);
    if (Math.abs(s) > 0.009) err(`No se puede borrar: ${s > 0 ? 'debe' : 'tiene a favor'} ${moneyTxt(Math.abs(s))}. Primero hay que saldar la cuenta.`);
    if (q1("SELECT 1 AS x FROM pedidos WHERE cliente_id = ? AND estado IN ('NUEVO','PREPARANDO','LISTO','ENVIADO')", [params.cid])) err('No se puede borrar: tiene pedidos o apartados abiertos. Primero entregalos o cancelalos.');
    run("UPDATE clientes SET nombre = 'Cliente borrado', telefono = '', instagram = '', email = '', direccion = '', localidad = '', cp = '', dni = '', notas = '', borrado = 1 WHERE id = ?", [params.cid]);
    run("UPDATE pedidos SET direccion = '', seguimiento = '' WHERE cliente_id = ?", [params.cid]);
    limpiarActividad([c.nombre, c.telefono, c.instagram, c.dni], 'Cliente borrado');
    registrarActividad(G.usuario, 'Borró definitivamente los datos de un cliente', `Cliente N° ${params.cid}`);
    return { ok: true };
  }, { admin: true });

  /* ---------------------------------------------------------------- caja del local */
  R('GET', '/api/caja/estado', 'caja_estado', () => { const c = miCaja(); return { caja: c || null, resumen: c ? resumenCaja(c) : null }; });
  R('POST', '/api/caja/abrir', 'caja_abrir', ({ d }) => {
    if (miCaja()) err('Ya tenés una caja abierta');
    return { ok: true, id: run('INSERT INTO cajas(apertura, usuario, nombre_usuario, fondo) VALUES (?,?,?,?)', [ahora(), G.usuario, operador(), importe(d.fondo, 'fondo')]).lastrowid };
  }, { perm: ['caja'] });
  R('GET', '/api/cajas', 'cajas_listar', ({ args }) => {
    const desde = fechaOk(args.desde || haceDias(30));
    return q('SELECT * FROM cajas WHERE apertura >= ? ORDER BY id DESC', [desde]).map(c => Object.assign(c, { resumen: resumenCaja(c) }));
  }, { perm: ['informes'] });
  R('POST', '/api/caja/movimiento', 'caja_movimiento', ({ d }) => {
    const tipo = String(d.tipo || '').toUpperCase(); if (!['RETIRO', 'INGRESO'].includes(tipo)) err('Tipo inválido');
    const imp = importe(d.importe); if (imp <= 0) err('Indicá el importe');
    const c = cajaPara(d.caja_id); if (c.estado !== 'ABIERTA') err('La caja ya está cerrada');
    run('INSERT INTO caja_movimientos(caja_id, fecha, tipo, concepto, importe, usuario) VALUES (?,?,?,?,?,?)', [c.id, ahora(), tipo, txt(d.concepto, 100) || (tipo === 'RETIRO' ? 'Retiro de efectivo' : 'Cambio'), imp, operador()]);
    return { ok: true };
  }, { perm: ['caja'] });
  R('POST', '/api/caja/cerrar', 'caja_cerrar', ({ d }) => {
    if (!lleno(d.contado)) err('Contá el efectivo de la caja y escribí cuánto hay');
    const contado = importe(d.contado, 'efectivo contado');
    const c = cajaPara(d.caja_id); if (c.estado !== 'ABIERTA') err('La caja ya estaba cerrada');
    const r = resumenCaja(c);
    run("UPDATE cajas SET estado = 'CERRADA', cierre = ?, efectivo_esperado = ?, efectivo_contado = ?, diferencia = ?, observacion = ? WHERE id = ?",
      [ahora(), r.esperado, contado, r2(contado - r.esperado), String(d.observacion || '').trim(), c.id]);
    return { ok: true, id: c.id, diferencia: r2(contado - r.esperado) };
  }, { perm: ['caja'] });

  /* ---------------------------------------------------------------- ventas en el local (y cambios) */
  R('POST', '/api/ventas', 'venta_crear', ({ d }) => {
    const caja = miCaja(); if (!caja) err('Primero abrí la caja (con el fondo de cambio)');
    const todos = d.items || [], lleva = todos.filter(it => !it.devuelve), devuelve = todos.filter(it => it.devuelve);
    if (devuelve.length && !puede('cambios')) err('No tenés permiso para hacer cambios o devoluciones');
    const items = armarItems(lleva);
    for (const it of devuelve) { const v = variante(it.variante_id); const precio = lleno(it.precio) ? importe(it.precio, 'precio') : v.precio_final; items.push([v, -cant(it.cantidad || 1), precio]); }
    if (!items.length) err('No hay nada para cobrar');
    const subtotal = r2(items.reduce((a, [, c, p]) => a + c * p, 0));
    const positivo = r2(items.filter(([, c]) => c > 0).reduce((a, [, c, p]) => a + c * p, 0));
    const desc = positivo > 0 ? descuento(d, positivo) : 0;
    if (desc > Math.max(0, subtotal) + 0.009) err('El descuento es mayor que lo que tiene que pagar');
    const total = r2(subtotal - desc);
    const medios = mediosPago(d.pagos || d.medios, total < 0);
    const suma = r2(medios.reduce((a, [, m]) => a + m, 0));
    if (Math.abs(suma - total) > 0.009) err(`Los medios de pago suman ${moneyTxt(suma)} y el total es ${moneyTxt(total)}`);
    if (total > 0 && medios.some(([, m]) => m < 0)) err('Revisá los importes de los medios de pago');
    const clienteId = int(d.cliente_id || 0) || null;
    controlarCuenta(clienteId, medios);
    const canal = String(d.canal || 'LOCAL').toUpperCase();
    const vid = run('INSERT INTO ventas(fecha, caja_id, cliente_id, canal, subtotal, descuento, total, nota, tipo, usuario) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [ahora(), caja.id, clienteId, CANALES.includes(canal) ? canal : 'LOCAL', subtotal, desc, total, txt(d.nota, 200), devuelve.length ? 'CAMBIO' : 'VENTA', operador()]).lastrowid;
    for (const [v, c, precio] of items) {
      run('INSERT INTO venta_items(venta_id, variante_id, descripcion, cantidad, precio, costo, total) VALUES (?,?,?,?,?,?,?)', [vid, v.id, v.descripcion, c, precio, v.costo_final, r2(c * precio)]);
      moverStock(v.id, -c, c > 0 ? 'VENTA' : 'DEVOLUCION', v.costo_final, c > 0 ? '' : `Cambio / devolución (venta ${vid})`, { ventaId: vid });
    }
    for (const [medio, monto] of medios) pago(medio, monto, monto > 0 ? 'Venta' : 'Devolución', { ventaId: vid, cajaId: caja.id, cuentaDe: clienteId });
    return { ok: true, id: vid, total, saldo_cliente: clienteId ? saldoCliente(clienteId) : null };
  }, { perm: ['caja'] });
  R('GET', '/api/ventas/<int:vid>', 'venta_ver', ({ params }) => {
    const v = q1('SELECT v.*, c.nombre AS cliente FROM ventas v LEFT JOIN clientes c ON c.id = v.cliente_id WHERE v.id = ?', [params.vid]);
    if (!v) err(`No existe la venta N° ${params.vid}`);
    v.items = q('SELECT * FROM venta_items WHERE venta_id = ? ORDER BY id', [params.vid]);
    v.pagos = q("SELECT medio, monto FROM pagos WHERE venta_id = ? AND estado = 'ACTIVO'", [params.vid]);
    return v;
  }, { perm: ['caja', 'informes'] });
  /* FACTURA ELECTRÓNICA (la pide el Puente ARCA de la compu de la caja; acá sólo se anota el resultado) */
  const FAC_CAMPOS = ['fac_ref', 'fac_estado', 'fac_numero', 'fac_cae', 'fac_vto', 'fac_doc', 'fac_obs', 'nc_estado', 'nc_numero', 'nc_cae'];
  R('POST', '/api/ventas/<int:vid>/factura', 'venta_factura', ({ params, d }) => {
    const v = q1('SELECT id FROM ventas WHERE id = ?', [params.vid]); if (!v) err(`No existe la venta N° ${params.vid}`);
    const set = FAC_CAMPOS.filter(k => d[k] !== undefined);
    if (set.length) run(`UPDATE ventas SET ${set.map(k => k + ' = ?').join(', ')} WHERE id = ?`, [...set.map(k => txt(d[k], 300)), params.vid]);
    return { ok: true };
  }, { perm: ['caja'] });
  R('GET', '/api/ventas-factura-pendientes', 'ventas_fac_pend', () =>
    q("SELECT id, total, estado, anulada_motivo, fac_ref, fac_estado, fac_numero, nc_estado FROM ventas WHERE fac_estado = 'PENDIENTE' OR nc_estado = 'PENDIENTE' ORDER BY id LIMIT 200"), { perm: ['caja'] });
  R('GET', '/api/ventas', 'ventas_listar', ({ args }) => {
    const sql = 'SELECT v.*, c.nombre AS cliente FROM ventas v LEFT JOIN clientes c ON c.id = v.cliente_id WHERE ';
    let out;
    if (args.caja_id || !puede('informes')) {
      const cj = (args.caja_id || miCaja()) ? cajaPara(args.caja_id) : null;
      out = q(sql + 'v.caja_id = ? ORDER BY v.id DESC', [cj ? cj.id : 0]);
    } else {
      const desde = fechaOk(args.desde || hoy()), hasta = fechaOk(args.hasta || hoy()) + ' 23:59:59';
      out = q(sql + 'v.fecha BETWEEN ? AND ? ORDER BY v.id DESC LIMIT 2000', [desde, hasta]);
    }
    out.forEach(v => { v.items = q('SELECT descripcion, cantidad, precio, total FROM venta_items WHERE venta_id = ?', [v.id]); v.pagos = q('SELECT medio, monto FROM pagos WHERE venta_id = ?', [v.id]); });
    return out;
  }, { perm: ['caja', 'informes'] });
  R('POST', '/api/ventas/<int:vid>/anular', 'venta_anular', ({ params, d }) => {
    const motivo = txt(d.motivo, 200); if (motivo.length < 4) err('Escribí el motivo de la anulación (queda registrado)');
    const v = q1('SELECT v.*, c.estado AS caja_estado FROM ventas v LEFT JOIN cajas c ON c.id = v.caja_id WHERE v.id = ?', [params.vid]);
    if (!v || v.estado !== 'ACTIVA') err('La venta no existe o ya estaba anulada');
    if (v.caja_estado === 'CERRADA' && G.rol !== 'ADMIN') err('Esa caja ya se cerró con su arqueo: sólo el administrador puede anular la venta');
    for (const it of q('SELECT * FROM venta_items WHERE venta_id = ?', [params.vid])) {
      if (!it.variante_id) continue;
      if (it.cantidad < 0 && getConfig().stock_negativo !== '1') { const vv = variante(it.variante_id); if (vv.stock < -it.cantidad - 0.0001) err(`No se puede anular: ${vv.descripcion} (que había entrado por el cambio) ya se vendió`); }
      moverStock(it.variante_id, it.cantidad, 'ANULACION', it.costo, motivo, { ventaId: params.vid });
    }
    anularPagos('venta_id = ?', [params.vid]);
    run("UPDATE ventas SET estado = 'ANULADA', anulada_motivo = ?, anulada_por = ?, anulada_fecha = ? WHERE id = ?", [motivo, operador(), ahora(), params.vid]);
    // tenía factura (o estaba por tenerla): la nota de crédito la hace el Puente ARCA de la caja (ahora o cuando abran esa compu)
    if (['AUTORIZADA', 'PENDIENTE'].includes(v.fac_estado) && !v.nc_estado) run("UPDATE ventas SET nc_estado = 'PENDIENTE' WHERE id = ?", [params.vid]);
    return { ok: true, nota_credito: ['AUTORIZADA', 'PENDIENTE'].includes(v.fac_estado) };
  }, { perm: ['anular'] });

  /* ---------------------------------------------------------------- pedidos (Instagram / WhatsApp) y apartados */
  R('POST', '/api/pedidos', 'pedido_guardar', ({ d }) => {
    let clienteId = int(d.cliente_id || 0) || null;
    if (!clienteId && (d.cliente || {}).nombre) clienteId = guardarCliente(d.cliente);
    if (!clienteId) err('Elegí o cargá el cliente');
    const tipo = d.tipo === 'APARTADO' ? 'APARTADO' : 'PEDIDO';
    const entrega = d.entrega === 'ENVIO' && tipo === 'PEDIDO' ? 'ENVIO' : 'RETIRO';
    let canal = String(d.canal || (tipo === 'APARTADO' ? 'LOCAL' : 'INSTAGRAM')).toUpperCase(); canal = CANALES.includes(canal) ? canal : 'OTRO';
    let viejo = null;
    if (d.id) {
      viejo = q1('SELECT * FROM pedidos WHERE id = ?', [int(d.id)]); if (!viejo) err('El pedido no existe');
      if (['ENTREGADO', 'CANCELADO'].includes(viejo.estado)) err(`El pedido ya está ${viejo.estado.toLowerCase()}: no se puede modificar`);
    }
    const stockItems = [], libres = [];
    for (const it of d.items || []) { if (it.variante_id) stockItems.push(it); else if (txt(it.descripcion)) libres.push(it); }
    if (!stockItems.length && !libres.length) err('Agregá al menos un producto al pedido');
    if (viejo) devolverStockPedido(viejo.id, 'Modificación del pedido');
    const armados = armarItems(stockItems, true), renglones = [];
    armados.forEach(([v, c, precio], i) => { const it = stockItems[i]; renglones.push([v.id, v.descripcion, c, precio, v.costo_final, it.personalizado ? 1 : 0, String(it.grabado || '').trim().slice(0, 500), it.diseno || '', it.grabado_estado || '']); });
    for (const it of libres) renglones.push([null, txt(it.descripcion, 120), cant(it.cantidad || 1), importe(it.precio, 'precio'), importe(it.costo, 'costo'), it.personalizado ? 1 : 0, String(it.grabado || '').trim().slice(0, 500), it.diseno || '', it.grabado_estado || '']);
    const subtotal = r2(renglones.reduce((a, r) => a + r[2] * r[3], 0));
    const envio = entrega === 'ENVIO' ? importe(d.envio, 'costo de envío') : 0;
    const desc = descuento(d, subtotal), total = r2(subtotal - desc + envio);
    let fe = d.fecha_entrega ? fechaOk(d.fecha_entrega, 'fecha de entrega') : '';
    if (tipo === 'APARTADO' && !fe) fe = iso(hoyN() + int(num(getConfig().dias_apartado || 15)));
    const par = [clienteId, canal, entrega, entrega === 'ENVIO' ? txt(d.direccion, 200) : '', envio, txt(d.transporte, 60), fe, subtotal, desc, total, String(d.notas || '').trim().slice(0, 1000)];
    let pid, anteriores = {};
    if (viejo) {
      pid = viejo.id;
      run('UPDATE pedidos SET cliente_id=?, canal=?, entrega=?, direccion=?, envio=?, transporte=?, fecha_entrega=?, subtotal=?, descuento=?, total=?, notas=? WHERE id=?', [...par, pid]);
      q('SELECT * FROM pedido_items WHERE pedido_id = ?', [pid]).forEach(r => { anteriores[r.descripcion + '\u0001' + r.grabado] = [r.diseno, r.grabado_estado]; });
      run('DELETE FROM pedido_items WHERE pedido_id = ?', [pid]);
    } else {
      pid = run('INSERT INTO pedidos(cliente_id, canal, entrega, direccion, envio, transporte, fecha_entrega, subtotal, descuento, total, notas, fecha, usuario, creado, tipo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [...par, hoy(), operador(), ahora(), tipo]).lastrowid;
    }
    for (const [vid, desc_, c, precio, costo, pers, grab, dis, gest] of renglones) {
      const [dis0, gest0] = anteriores[desc_ + '\u0001' + grab] || ['', ''];
      run('INSERT INTO pedido_items(pedido_id, variante_id, descripcion, cantidad, precio, costo, total, personalizado, grabado, diseno, grabado_estado) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [pid, vid, desc_, c, precio, costo, r2(c * precio), pers, grab, dis || dis0, pers ? (gest || gest0 || 'PENDIENTE') : '']);
      if (vid) moverStock(vid, -c, 'PEDIDO', costo, `Pedido ${pid}`, { pedidoId: pid });
    }
    const medios = mediosPago(d.pagos);
    if (medios.length) {
      if (r2(medios.reduce((a, [, m]) => a + m, 0)) > total + 0.009) err('La seña es mayor que el total del pedido');
      if (medios.some(([, m]) => m < 0)) err('Importe inválido');
      registrarPagos(medios, pid, 'Seña');
    }
    const out = pedidoVer(pid);
    return { ok: true, id: pid, total: out.total, saldo: out.saldo };
  }, { perm: ['pedidos'] });
  R('GET', '/api/pedidos', 'pedidos_listar', ({ args }) => {
    const estado = String(args.estado || 'abiertos').toUpperCase(), t = String(args.q || '').trim();
    let sql = "SELECT p.*, c.nombre AS cliente, c.telefono, c.instagram, (SELECT COALESCE(SUM(monto),0) FROM pagos g WHERE g.pedido_id = p.id AND g.estado = 'ACTIVO') AS pagado, " +
      "(SELECT GROUP_CONCAT(CAST(i.cantidad AS INTEGER) || ' ' || i.descripcion, ' · ') FROM pedido_items i WHERE i.pedido_id = p.id) AS resumen " +
      'FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id WHERE p.tipo = ? AND ';
    const par = [args.tipo === 'APARTADO' ? 'APARTADO' : 'PEDIDO'];
    if (estado === 'ABIERTOS') sql += "p.estado IN ('NUEVO','PREPARANDO','LISTO','ENVIADO')";
    else if (ESTADOS_PED.includes(estado)) { sql += 'p.estado = ?'; par.push(estado); }
    else sql += '1=1';
    if (t) { sql += ' AND (c.nombre LIKE ? OR c.instagram LIKE ? OR c.telefono LIKE ? OR CAST(p.id AS TEXT) = ?)'; par.push(`%${t}%`, `%${t.replace(/^@+/, '')}%`, `%${t}%`, t.replace(/^#+/, '')); }
    const orden = estado === 'ABIERTOS' ? " ORDER BY p.fecha_entrega = '', p.fecha_entrega, p.id" : ' ORDER BY p.id DESC LIMIT 500';
    return q(sql + orden, par).map(p => {
      p.saldo = r2(p.total - p.pagado);
      p.atrasado = !!(p.fecha_entrega && p.fecha_entrega < hoy() && ['NUEVO', 'PREPARANDO', 'LISTO'].includes(p.estado));
      p.vencido = p.atrasado && p.tipo === 'APARTADO';
      return p;
    });
  }, { perm: ['pedidos', 'informes'] });
  R('GET', '/api/pedidos/<int:pid>', 'pedido_ver', ({ params }) => pedidoVer(params.pid), { perm: ['pedidos', 'informes'] });
  R('POST', '/api/pedidos/<int:pid>/estado', 'pedido_estado', ({ params, d }) => {
    const pid = params.pid, est = String(d.estado || '').toUpperCase();
    if (!ESTADOS_PED.includes(est)) err('Estado inválido');
    const p = pedidoVer(pid);
    if (['ENTREGADO', 'CANCELADO'].includes(p.estado) && !(ABIERTOS.includes(est) && G.rol === 'ADMIN')) err(`El pedido ya está ${p.estado.toLowerCase()}`);
    if (p.estado === 'CANCELADO' && ABIERTOS.includes(est)) for (const it of p.items) if (it.variante_id) moverStock(it.variante_id, -it.cantidad, 'PEDIDO', it.costo, `Pedido ${pid} reactivado`, { pedidoId: pid });
    if (est === 'CANCELADO') {
      if (!puede('anular')) err('No tenés permiso para cancelar pedidos');
      const motivo = txt(d.motivo, 200); if (motivo.length < 4) err('Escribí por qué se cancela (queda registrado)');
      devolverStockPedido(pid, 'Cancelado: ' + motivo);
      const sena = d.sena || (d.devolver_pagos ? 'devolver' : 'queda');
      if (sena === 'devolver') anularPagos('pedido_id = ?', [pid]);
      else if (sena === 'favor') {
        anularPagos("pedido_id = ? AND medio IN ('CUENTA','SALDO')", [pid]);
        const real = r2(val("SELECT COALESCE(SUM(monto),0) FROM pagos WHERE pedido_id = ? AND estado = 'ACTIVO'", [pid]));
        if (real > 0.009) run('INSERT INTO cuenta_mov(cliente_id, fecha, tipo, importe, concepto, pedido_id, usuario) VALUES (?,?,?,?,?,?,?)',
          [p.cliente_id, ahora(), 'A_FAVOR', -real, `Seña del ${p.tipo === 'APARTADO' ? 'apartado' : 'pedido'} #${pid} (cancelado)`, pid, operador()]);
      } else anularPagos("pedido_id = ? AND medio IN ('CUENTA','SALDO')", [pid]);
      run("UPDATE pedidos SET estado = 'CANCELADO', cancelado_motivo = ? WHERE id = ?", [motivo, pid]);
    } else if (est === 'ENTREGADO') {
      if (p.saldo > 0.009 && !d.forzar) err(`Todavía debe ${moneyTxt(p.saldo)}. Registrá el pago antes de entregar.`);
      run("UPDATE pedidos SET estado = 'ENTREGADO', entregado = ? WHERE id = ?", [ahora(), pid]);
      if (p.saldo > 0.009) registrarActividad(G.usuario, 'ENTREGÓ PEDIDO DEBIENDO', `Pedido ${pid} debe ${moneyTxt(p.saldo)}`);
    } else {
      const seg = txt(d.seguimiento, 80);
      run("UPDATE pedidos SET estado = ?, seguimiento = CASE WHEN ? != '' THEN ? ELSE seguimiento END WHERE id = ?", [est, seg, seg, pid]);
    }
    return { ok: true };
  }, { perm: ['pedidos'] });
  R('POST', '/api/pedidos/<int:pid>/pagos', 'pedido_pagar', ({ params, d }) => {
    const medios = mediosPago(d.pagos); if (!medios.length) err('Indicá cuánto paga');
    const p = pedidoVer(params.pid);
    if (p.estado === 'CANCELADO') err('El pedido está cancelado');
    const suma = r2(medios.reduce((a, [, m]) => a + m, 0));
    if (suma > p.saldo + 0.009) err(`Paga más de lo que debe (el saldo es ${moneyTxt(p.saldo)})`);
    if (medios.some(([, m]) => m < 0)) err('Importe inválido');
    registrarPagos(medios, params.pid, txt(d.concepto, 40) || (suma >= p.saldo - 0.009 ? 'Saldo' : 'Pago parcial'));
    return { ok: true, saldo: pedidoVer(params.pid).saldo };
  }, { perm: ['pedidos', 'caja'] });
  R('POST', '/api/pagos/<int:gid>/anular', 'pago_anular', ({ params, d }) => {
    const motivo = txt(d.motivo, 200); if (motivo.length < 4) err('Escribí el motivo (queda registrado)');
    const x = q1('SELECT g.*, c.estado AS caja_estado FROM pagos g LEFT JOIN cajas c ON c.id = g.caja_id WHERE g.id = ?', [params.gid]);
    if (!x || x.estado !== 'ACTIVO' || !(x.pedido_id || x.cliente_id)) err('El pago no existe o ya estaba anulado');
    if (x.caja_estado === 'CERRADA' && G.rol !== 'ADMIN') err('Ese pago entró en una caja ya cerrada: sólo el administrador lo puede anular');
    anularPagos('id = ?', [params.gid]);
    run("UPDATE pagos SET concepto = TRIM(concepto || ' · ANULADO: ' || ?) WHERE id = ?", [motivo, params.gid]);
    return { ok: true };
  }, { perm: ['anular'] });

  /* ---------------------------------------------------------------- catálogo en texto (para pegar en WhatsApp) */
  const precioTxt = lista => { const pr = [...new Set(lista)].sort((a, b) => a - b); if (!pr.length) return ''; const f = x => moneyTxt(x).replace(',00', ''); return f(pr[0]) + (pr.length === 1 ? '' : ' a ' + f(pr[pr.length - 1])); };
  R('GET', '/api/catalogo/texto', 'catalogo_texto', () => {
    const cfg = getConfig(), prods = listarProductos('p.activo = 1 AND p.en_catalogo = 1', [], false);
    const lineas = [`*${cfg.nombre_consultorio || ''}*`, '']; let cat = null;
    for (const p of prods) {
      const vs = p.variantes.filter(v => v.activo && v.stock > 0); if (!vs.length) continue;
      if (p.categoria !== cat) { cat = p.categoria; lineas.push('', `*${String(cat || 'Otros').toUpperCase()}*`); }
      const tl = ordenarTalles(new Set(vs.filter(v => v.talle).map(v => v.talle))), cl = [...new Set(vs.filter(v => v.color).map(v => v.color))];
      let extra = [tl.length ? 'talles ' + tl.join(' ') : '', cl.join(', ')].filter(Boolean).join('; ');
      if (!extra) extra = vs.filter(v => v.nombre).map(v => v.nombre).join(', ');
      lineas.push(`• ${p.nombre} — ${precioTxt(vs.map(v => v.precio_final))}${extra ? ' (' + extra + ')' : ''}`);
    }
    if (cfg.catalogo_pie) lineas.push('', cfg.catalogo_pie);
    const link = cfg.catalogo_online === '1' ? N().linkCatalogo() : '';
    if (link) lineas.push('', 'Mirá todo con fotos: ' + link);
    return { texto: lineas.join('\n').trim() };
  });
  /* catálogo online: el resumen que se publica para que lo vean los clientes (sin costos, sin stock exacto, sin datos de nadie) */
  function armarCatalogoOnline() {
    const cfg = getConfig();
    const tienda = { nombre: cfg.nombre_consultorio || '', whatsapp: cfg.whatsapp || cfg.telefono || '', instagram: String(cfg.instagram || '').replace(/^@+/, ''),
      domicilio: cfg.domicilio || '', titulo: cfg.catalogo_titulo || 'Catálogo', pie: cfg.catalogo_pie || '', texto: cfg.catalogo_online_texto || '', logo: cfg.logo_tienda === 'bordo' ? 'bordo' : 'dorado' };
    if (cfg.catalogo_online !== '1') return { v: 1, apagado: true, tienda };
    const precios = cfg.catalogo_online_precios === '1';
    const prods = listarProductos('p.activo = 1 AND p.en_catalogo = 1', [], false);
    const cats = {}, out = [];
    const fotosDe = pid => q('SELECT archivo, variante_id FROM fotos WHERE producto_id = ? ORDER BY orden, id LIMIT 6', [pid]);
    for (const p of prods) {
      const vs = p.variantes.filter(v => v.activo && v.stock > 0); if (!vs.length) continue;
      if (p.categoria_id) cats[p.categoria_id] = p.categoria || 'Otros';
      const pr = vs.map(v => v.precio_final);
      out.push({ id: p.id, n: p.nombre, c: p.categoria_id || 0, d: String(p.descripcion || '').slice(0, 400), m: p.marca || '',
        p: precios ? Math.min(...pr) : null, p2: precios ? Math.max(...pr) : null,
        f: fotosDe(p.id).map(f => f.archivo),
        v: vs.map(v => ({ t: v.talle || '', c: v.color || '', n: v.nombre || '', p: precios ? v.precio_final : null, u: v.stock <= 1 ? 1 : 0 })) });
    }
    const orden = q('SELECT id, nombre FROM categorias WHERE activo = 1 ORDER BY orden, nombre').filter(c => cats[c.id]).map(c => ({ id: c.id, n: c.nombre }));
    if (out.some(p => !p.c)) orden.push({ id: 0, n: 'Otros' });
    return { v: 1, tienda, categorias: orden, productos: out, precios };
  }
  R('POST', '/api/catalogo/publicar', 'catalogo_publicar', async () => { const d = await N().publicarCatalogo(true); return { ok: true, productos: d && d.productos ? d.productos.length : 0, link: N().linkCatalogo() }; }, { sinTx: true });

  /* ---------------------------------------------------------------- gastos */
  R('GET', '/api/gastos', 'gastos_listar', ({ args }) => q('SELECT * FROM gastos WHERE fecha BETWEEN ? AND ? ORDER BY fecha DESC, id DESC', [fechaOk(args.desde || hoy().slice(0, 8) + '01'), fechaOk(args.hasta || hoy())]), { perm: ['gastos', 'informes'] });
  R('POST', '/api/gastos', 'gasto_guardar', ({ d }) => {
    const monto = importe(d.monto); if (monto <= 0) err('Indicá el importe del gasto');
    const medio = String(d.medio || 'EFECTIVO').toUpperCase();
    const par = [fechaOk(d.fecha || hoy()), txt(d.categoria, 40) || 'Otros', txt(d.descripcion, 200), monto, MEDIOS.includes(medio) ? medio : 'EFECTIVO'];
    if (d.id) run('UPDATE gastos SET fecha=?, categoria=?, descripcion=?, monto=?, medio=? WHERE id=?', [...par, int(d.id)]);
    else {
      let caja = null;
      if (d.de_la_caja) {
        caja = miCaja(); if (!caja) err('No tenés una caja abierta para sacar el efectivo');
        run('INSERT INTO caja_movimientos(caja_id, fecha, tipo, concepto, importe, usuario) VALUES (?,?,?,?,?,?)', [caja.id, ahora(), 'RETIRO', `Gasto: ${par[1]} ${par[2]}`.trim().slice(0, 100), monto, operador()]);
      }
      run('INSERT INTO gastos(fecha, categoria, descripcion, monto, medio, caja_id, usuario, creado) VALUES (?,?,?,?,?,?,?,?)', [...par, caja ? caja.id : null, operador(), ahora()]);
    }
    return { ok: true };
  }, { perm: ['gastos'] });
  R('DELETE', '/api/gastos/<int:gid>', 'gasto_borrar', ({ params }) => { run('DELETE FROM gastos WHERE id = ?', [params.gid]); return { ok: true }; }, { perm: ['gastos'] });

  /* ---------------------------------------------------------------- informes por día, semana, mes y año */
  R('GET', '/api/informe', 'informe', ({ args }) => {
    const agrupar = ['dia', 'semana', 'mes', 'anio'].includes(args.agrupar) ? args.agrupar : 'dia';
    const desde = fechaOk(args.desde || hoy().slice(0, 8) + '01'), hasta = fechaOk(args.hasta || hoy());
    const rng = [desde, hasta + ' 23:59:59'];
    const K = col => ({ anio: `substr(${col},1,4)`, mes: `substr(${col},1,7)`, semana: `date(substr(${col},1,10), 'weekday 0', '-6 days')` }[agrupar] || `substr(${col},1,10)`);
    const per = {};
    const P = k => per[k] || (per[k] = { periodo: k, cobrado: 0, medios: {}, ventas: 0, ventas_total: 0, pedidos: 0, pedidos_total: 0, vendido: 0, descuentos: 0, costo: 0, gastos: 0, envios: 0, fiado: 0, devoluciones: 0, cobrado_cuentas: 0 });
    for (const r of q(`SELECT ${K('fecha')} AS k, medio, SUM(monto) AS t, SUM(CASE WHEN cliente_id IS NOT NULL THEN monto ELSE 0 END) AS cc FROM pagos WHERE estado = 'ACTIVO' AND fecha BETWEEN ? AND ? GROUP BY k, medio`, rng)) {
      const x = P(r.k);
      if (r.medio === 'CUENTA') { x.fiado = r2(x.fiado + r.t); continue; }
      if (r.medio === 'SALDO') continue;
      x.medios[r.medio] = r2(r.t); x.cobrado = r2(x.cobrado + r.t); x.cobrado_cuentas = r2(x.cobrado_cuentas + (r.cc || 0));
    }
    for (const r of q(`SELECT ${K('v.fecha')} AS k, SUM(-i.total) AS t FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE v.estado = 'ACTIVA' AND i.cantidad < 0 AND v.fecha BETWEEN ? AND ? GROUP BY k`, rng)) P(r.k).devoluciones = r2(r.t);
    for (const r of q(`SELECT ${K('fecha')} AS k, COUNT(*) AS n, SUM(total) AS t, SUM(descuento) AS d FROM ventas WHERE estado = 'ACTIVA' AND fecha BETWEEN ? AND ? GROUP BY k`, rng)) Object.assign(P(r.k), { ventas: r.n, ventas_total: r2(r.t), descuentos: r2(r.d) });
    for (const r of q(`SELECT ${K('entregado')} AS k, COUNT(*) AS n, SUM(total) AS t, SUM(descuento) AS d, SUM(envio) AS e FROM pedidos WHERE estado = 'ENTREGADO' AND entregado BETWEEN ? AND ? GROUP BY k`, rng)) {
      const x = P(r.k); Object.assign(x, { pedidos: r.n, pedidos_total: r2(r.t), envios: r2(r.e) }); x.descuentos = r2(x.descuentos + (r.d || 0));
    }
    for (const r of q(`SELECT ${K('v.fecha')} AS k, SUM(i.cantidad * i.costo) AS c FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE v.estado = 'ACTIVA' AND v.fecha BETWEEN ? AND ? GROUP BY k`, rng)) P(r.k).costo = r2(r.c);
    for (const r of q(`SELECT ${K('p.entregado')} AS k, SUM(i.cantidad * i.costo) AS c FROM pedido_items i JOIN pedidos p ON p.id = i.pedido_id WHERE p.estado = 'ENTREGADO' AND p.entregado BETWEEN ? AND ? GROUP BY k`, rng)) { const x = P(r.k); x.costo = r2(x.costo + (r.c || 0)); }
    for (const r of q(`SELECT ${K('fecha')} AS k, SUM(monto) AS t FROM gastos WHERE fecha BETWEEN ? AND ? GROUP BY k`, [desde, hasta])) P(r.k).gastos = r2(r.t);
    const lista = Object.values(per).sort((a, b) => a.periodo < b.periodo ? -1 : a.periodo > b.periodo ? 1 : 0);
    for (const x of lista) { x.vendido = r2(x.ventas_total + x.pedidos_total); x.ganancia = r2(x.vendido - x.costo - x.gastos); }
    const tot = {};
    for (const k of ['cobrado', 'ventas', 'ventas_total', 'pedidos', 'pedidos_total', 'vendido', 'descuentos', 'costo', 'gastos', 'envios', 'ganancia', 'fiado', 'devoluciones', 'cobrado_cuentas']) tot[k] = r2(lista.reduce((a, x) => a + x[k], 0));
    tot.medios = {};
    for (const x of lista) for (const [k, v] of Object.entries(x.medios)) tot.medios[k] = r2((tot.medios[k] || 0) + v);
    const prods = {};
    for (const r of q("SELECT i.descripcion AS d, SUM(i.cantidad) AS c, SUM(i.total) AS t, SUM(i.cantidad * i.costo) AS co FROM venta_items i JOIN ventas v ON v.id = i.venta_id " +
      "WHERE v.estado = 'ACTIVA' AND v.fecha BETWEEN ? AND ? GROUP BY i.descripcion " +
      "UNION ALL SELECT i.descripcion, SUM(i.cantidad), SUM(i.total), SUM(i.cantidad * i.costo) FROM pedido_items i JOIN pedidos p ON p.id = i.pedido_id " +
      "WHERE p.estado = 'ENTREGADO' AND p.entregado BETWEEN ? AND ? GROUP BY i.descripcion", [...rng, ...rng])) {
      const x = prods[r.d] || (prods[r.d] = { producto: r.d, cantidad: 0, total: 0, costo: 0 });
      x.cantidad = r2(x.cantidad + r.c); x.total = r2(x.total + r.t); x.costo = r2(x.costo + (r.co || 0));
    }
    Object.values(prods).forEach(x => { x.ganancia = r2(x.total - x.costo); });
    const porCanal = q("SELECT canal, COUNT(*) AS n, SUM(total) AS total FROM (SELECT canal, total FROM ventas WHERE estado = 'ACTIVA' AND fecha BETWEEN ? AND ? " +
      "UNION ALL SELECT canal, total FROM pedidos WHERE estado = 'ENTREGADO' AND entregado BETWEEN ? AND ?) GROUP BY canal ORDER BY total DESC", [...rng, ...rng]);
    const porCat = q("SELECT COALESCE(c.nombre, 'Otros') AS categoria, SUM(x.cantidad) AS cantidad, SUM(x.total) AS total FROM (" +
      "SELECT i.variante_id, i.cantidad, i.total FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE v.estado = 'ACTIVA' AND v.fecha BETWEEN ? AND ? " +
      "UNION ALL SELECT i.variante_id, i.cantidad, i.total FROM pedido_items i JOIN pedidos p ON p.id = i.pedido_id WHERE p.estado = 'ENTREGADO' AND p.entregado BETWEEN ? AND ?) x " +
      'LEFT JOIN variantes v ON v.id = x.variante_id LEFT JOIN productos p ON p.id = v.producto_id LEFT JOIN categorias c ON c.id = p.categoria_id GROUP BY 1 ORDER BY total DESC', [...rng, ...rng]);
    const stock = q1('SELECT SUM(v.stock * COALESCE(v.costo, p.costo)) AS costo, SUM(v.stock * COALESCE(v.precio, p.precio)) AS venta, SUM(v.stock) AS unidades ' +
      'FROM variantes v JOIN productos p ON p.id = v.producto_id WHERE v.activo = 1 AND p.activo = 1 AND v.stock > 0') || {};
    const diferencias = q("SELECT id, nombre_usuario, apertura, diferencia FROM cajas WHERE estado = 'CERRADA' AND ABS(diferencia) > 0.009 AND apertura BETWEEN ? AND ? ORDER BY id", rng);
    const gastosCat = q('SELECT categoria, SUM(monto) AS total FROM gastos WHERE fecha BETWEEN ? AND ? GROUP BY categoria ORDER BY total DESC', [desde, hasta]);
    const compras = val("SELECT COALESCE(SUM(total),0) FROM compras WHERE estado = 'ACTIVA' AND fecha BETWEEN ? AND ?", [desde, hasta]);
    const cu = q1("SELECT COALESCE(SUM(CASE WHEN s > 0 THEN s END),0) AS a, COALESCE(SUM(CASE WHEN s < 0 THEN -s END),0) AS b, COUNT(CASE WHEN s > 0.009 THEN 1 END) AS c FROM " +
      "(SELECT SUM(importe) AS s FROM cuenta_mov WHERE estado = 'ACTIVO' GROUP BY cliente_id)");
    const porTalle = q("SELECT CASE WHEN v.talle = '' THEN '(sin talle)' ELSE v.talle END AS talle, SUM(i.cantidad) AS cantidad, SUM(i.total) AS total " +
      'FROM venta_items i JOIN ventas x ON x.id = i.venta_id JOIN variantes v ON v.id = i.variante_id ' +
      "WHERE x.estado = 'ACTIVA' AND x.fecha BETWEEN ? AND ? GROUP BY 1 HAVING SUM(i.cantidad) != 0 ORDER BY cantidad DESC", rng);
    return { agrupar, desde, hasta, periodos: lista, totales: tot, por_producto: Object.values(prods).sort((a, b) => b.cantidad - a.cantidad), por_canal: porCanal, por_categoria: porCat,
      stock: { costo: r2(stock.costo), venta: r2(stock.venta), unidades: r2(stock.unidades) }, diferencias, gastos_cat: gastosCat, compras: r2(compras), por_talle: porTalle,
      cuentas: { deben: r2(cu.a), a_favor: r2(cu.b), clientes_deben: cu.c } };
  }, { perm: ['informes'] });

  /* ---------------------------------------------------------------- inicio y avisos */
  R('GET', '/api/inicio', 'inicio', () => {
    const h = hoy(), out = {};
    if (puede('informes')) {
      const v = q1("SELECT COUNT(*) AS a, COALESCE(SUM(total),0) AS b FROM ventas WHERE estado = 'ACTIVA' AND fecha >= ?", [h]);
      out.hoy = { medios: q(`SELECT medio, SUM(monto) AS total FROM pagos WHERE estado = 'ACTIVO' AND fecha >= ? AND ${SQL_REAL} GROUP BY medio`, [h]), ventas: [v.a, v.b] };
      out.hoy.cobrado = r2(out.hoy.medios.reduce((a, x) => a + x.total, 0));
      out.semana = q(`SELECT substr(fecha,1,10) AS dia, SUM(monto) AS total FROM pagos WHERE estado = 'ACTIVO' AND fecha >= ? AND ${SQL_REAL} GROUP BY dia ORDER BY dia`, [haceDias(13)]);
    }
    if (puede('pedidos')) {
      out.pedidos = {}; q("SELECT estado, COUNT(*) AS n FROM pedidos WHERE tipo = 'PEDIDO' AND estado IN ('NUEVO','PREPARANDO','LISTO','ENVIADO') GROUP BY estado").forEach(r => { out.pedidos[r.estado] = r.n; });
      const a = q1("SELECT COUNT(*) AS a, COUNT(CASE WHEN fecha_entrega < ? THEN 1 END) AS b FROM pedidos WHERE tipo = 'APARTADO' AND estado IN ('NUEVO','PREPARANDO','LISTO')", [h]);
      out.apartados = [a.a, a.b];
      out.para_entregar = q("SELECT p.*, c.nombre AS cliente, (SELECT COALESCE(SUM(monto),0) FROM pagos g WHERE g.pedido_id = p.id AND g.estado = 'ACTIVO') AS pagado " +
        "FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id WHERE p.tipo = 'PEDIDO' AND p.estado IN ('NUEVO','PREPARANDO','LISTO') AND p.fecha_entrega != '' " +
        'AND p.fecha_entrega <= ? ORDER BY p.fecha_entrega', [iso(hoyN() + 3)]);
    }
    if (puede('fiado') || puede('clientes')) {
      const c = q1("SELECT COUNT(*) AS a, COALESCE(SUM(s),0) AS b FROM (SELECT SUM(importe) AS s FROM cuenta_mov WHERE estado = 'ACTIVO' GROUP BY cliente_id HAVING SUM(importe) > 0.009)");
      out.cuentas = { clientes: c.a, deben: r2(c.b) };
    }
    if (puede('productos') || puede('compras')) out.stock_bajo = stockBajo();
    out.tiene_productos = !!q1('SELECT 1 AS x FROM productos LIMIT 1');
    return out;
  });
  R('GET', '/api/notificaciones', 'notificaciones', () => {
    const out = [], s = n => n === 1 ? '' : 's';
    if (puede('pedidos')) {
      let n = val("SELECT COUNT(*) FROM pedidos WHERE tipo = 'PEDIDO' AND estado IN ('NUEVO','PREPARANDO','LISTO') AND fecha_entrega != '' AND fecha_entrega < ?", [hoy()]);
      if (n) out.push({ ico: 'alerta', texto: `${n} pedido${s(n)} atrasado${s(n)}`, ir: 'pedidos' });
      n = val("SELECT COUNT(*) FROM pedidos WHERE tipo = 'APARTADO' AND estado IN ('NUEVO','PREPARANDO','LISTO') AND fecha_entrega < ?", [hoy()]);
      if (n) out.push({ ico: 'percha', texto: `${n} apartado${s(n)} vencido${s(n)}`, ir: 'apartados' });
    }
    if (puede('productos')) { const n = stockBajo().length; if (n) out.push({ ico: 'alerta', texto: `${n} producto${s(n)} con poco stock o sin stock`, ir: 'productos' }); }
    return out;
  });

  /* ---------------------------------------------------------------- configuración y usuarios */
  R('GET', '/api/config', 'config_leer', ({ cfg, lic }) => Object.assign({}, cfg, { licencia_estado: lic }), { admin: true });
  R('POST', '/api/config', 'config_guardar', ({ d, lic }) => {
    for (const [k, v] of Object.entries(d)) if (k in DEFAULT_CONFIG && (['licencia', 'nombre_consultorio'].includes(k) || !lic.bloqueado)) ponerConfig(k, k === 'licencia' ? String(v).trim() : String(v));
    return { ok: true };
  }, { admin: true });
  R('GET', '/api/usuarios', 'usuarios_listar', () => ({
    usuarios: q('SELECT u.id, u.usuario, u.nombre, u.rol, u.activo, u.permisos, (SELECT MAX(fecha) FROM actividad x WHERE x.usuario = u.usuario) AS ultima FROM usuarios u ORDER BY u.rol, u.usuario'),
    permisos: PERMISOS.map(([k, grupo, t]) => ({ k, grupo, t })), presets: PRESETS,
  }), { admin: true });
  /* usuarios: además de la fila, cada uno tiene su cuenta en la nube (mail interno) y su permiso de entrada (miembros) */
  R('POST', '/api/usuarios', 'usuario_guardar', async ({ d }) => {
    const usuario = strip(d.usuario).toLowerCase();
    if (!usuario) err('Indicá el nombre de usuario');
    if (!usuario.includes('@') && N().slug(usuario) !== usuario) err('Escribí el usuario sin espacios ni acentos (por ejemplo: vendedora, sofi.perez)');
    const rol = d.rol === 'ADMIN' ? 'ADMIN' : 'USUARIO';
    const validos = new Set(PERMISOS.map(p => p[0]));
    const permisos = rol !== 'ADMIN' ? (d.permisos || []).filter(k => validos.has(k)).join(',') : '';
    const activo = d.activo === undefined ? 1 : (d.activo ? 1 : 0);
    if (q1('SELECT id FROM usuarios WHERE usuario = ? AND id != ?', [usuario, int(d.id || 0)])) err('Ese nombre de usuario ya existe');
    const fila = d.id ? q1('SELECT * FROM usuarios WHERE id = ?', [int(d.id)]) : null;
    if (d.id && !fila) err('El usuario no existe');
    if (fila && fila.id === G.id && (rol !== 'ADMIN' || !activo)) err('No podés quitarte el rol de administrador ni desactivarte a vos mismo');
    if (fila && fila.usuario !== usuario && fila.usuario.includes('@')) err('El usuario principal (el mail) no se puede renombrar');
    if (!fila && usuario.includes('@')) err('Para los empleados usá un nombre de usuario (sin @). El mail es sólo para la cuenta principal.');
    let cuenta = null;
    if (!fila) { if ((d.clave || '').length < 6) err('La contraseña debe tener al menos 6 letras o números'); cuenta = await N().crearUsuarioNube(usuario, d.clave); }
    else if (d.clave) {
      if (fila.usuario.includes('@')) err('La contraseña de la cuenta principal (el mail) se cambia en "Cambiar mi contraseña" o con "¿Olvidaste la contraseña?" en el ingreso.');
      if (d.clave.length < 6) err('La contraseña debe tener al menos 6 letras o números');
      cuenta = await N().crearUsuarioNube(usuario, d.clave);      // contraseña nueva = cuenta nueva (la vieja deja de servir)
    }
    const uidViejo = fila && fila.uid, uid = cuenta ? cuenta.uid : (fila && fila.uid), email = cuenta ? cuenta.email : (fila && fila.email_auth);
    await N().ponerMiembro(uid, { usuario, rol, activo: !!activo });
    if (uidViejo && uidViejo !== uid) await N().ponerMiembro(uidViejo, null);
    if (!usuario.includes('@')) { await N().ponerLogin(usuario, activo ? email : null); if (fila && fila.usuario !== usuario) await N().ponerLogin(fila.usuario, null); }
    await N().hacer(() => {
      cargarG();
      if (fila) run('UPDATE usuarios SET usuario = ?, nombre = ?, rol = ?, activo = ?, permisos = ?, uid = ?, email_auth = ? WHERE id = ?', [usuario, d.nombre || '', rol, activo, permisos, uid, email, fila.id]);
      else run('INSERT INTO usuarios(usuario, nombre, rol, permisos, uid, email_auth) VALUES (?,?,?,?,?,?)', [usuario, d.nombre || '', rol, permisos, uid, email]);
      registrarActividad(G.usuario, ACCIONES.usuario_guardar, `usuario: ${usuario}`);
    });
    return { ok: true };
  }, { admin: true, sinTx: true });
  R('DELETE', '/api/usuarios/<int:uid>', 'usuario_borrar', async ({ params }) => {
    if (params.uid === G.id) err('No podés eliminar el usuario con el que estás trabajando');
    const u = q1('SELECT * FROM usuarios WHERE id = ?', [params.uid]); if (!u) err('El usuario no existe');
    if (u.rol === 'ADMIN' && !val("SELECT COUNT(*) FROM usuarios WHERE rol = 'ADMIN' AND activo = 1 AND id != ?", [params.uid])) err('No se puede eliminar el único administrador');
    if (u.uid) await N().ponerMiembro(u.uid, null);
    if (!u.usuario.includes('@')) await N().ponerLogin(u.usuario, null);
    await N().hacer(() => { cargarG(); run('DELETE FROM usuarios WHERE id = ?', [params.uid]); registrarActividad(G.usuario, 'ELIMINÓ el usuario', u.usuario); });
    return { ok: true };
  }, { admin: true, sinTx: true });
  const strip = v => typeof v === 'string' ? v.trim() : (v === null || v === undefined ? '' : String(v));

  /* ---------------------------------------------------------------- términos */
  R('GET', '/api/legal', 'legal_ver', ({ cfg }) => ({ version: LEGAL_VERSION, aceptado: legalAceptado(cfg), fecha: cfg.legal_fecha || '', usuario: cfg.legal_usuario || '', admin: G.rol === 'ADMIN', textos: window.PLANTILLAS.textosLegales() }));
  R('POST', '/api/legal/aceptar', 'legal_aceptar', ({ d }) => {
    if (G.rol !== 'ADMIN') return { error: 'Los términos los tiene que aceptar un usuario ADMINISTRADOR', __status: 403 };
    if (!d.acepto) return { error: 'Tildá la casilla "Leí y acepto" para seguir', __status: 400 };
    const a = ahora();
    [['legal_version', LEGAL_VERSION], ['legal_fecha', a], ['legal_usuario', G.usuario]].forEach(([k, v]) => ponerConfig(k, v));
    registrarActividad(G.usuario, 'Aceptó los términos de uso y el aviso de privacidad', 'Versión ' + LEGAL_VERSION);
    return { ok: true, version: LEGAL_VERSION, fecha: a };
  });

  window.SERVIDOR = {
    atender, inicializar, R, RUTAS, ErrorNegocio, err, q, q1, val, run, hoy, ahora, aFecha, iso, hoyN, r2, int, num, getConfig, puede, G: () => G, cargarG,
    variante, codigoAuto, listarProductos, ordenarTalles, resumenCaja, pedidoVer, moneyTxt, precioTxt, MEDIOS_TXT, MEDIOS, estadoLicencia, registrarActividad,
    LEGAL_VERSION, PERMISOS, DEFAULT_CONFIG, armarCatalogoOnline, miCaja,
  };
})();
