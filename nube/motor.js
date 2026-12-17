/* RoFac · Tienda de ropa en la nube — MOTOR (misma base que el Gimnasio en la nube)
   El programa es el mismo que el de la PC (mismas pantallas y reglas). Lo que cambia es dónde viven los datos:
   - Cada equipo (tablet, celular, notebook) tiene una copia de la base (SQLite dentro del navegador, sql.js) guardada en el equipo.
   - La copia "oficial" está en Firebase (Firestore) de la tienda: tiendas/{TIENDA}.
   - Las FOTOS de las prendas no van en la base: cada una es un documento aparte (tiendas/{TIENDA}/img/{nombre}), se bajan sólo
     cuando se ven y quedan guardadas en el equipo. Así la base es liviana aunque haya miles de fotos.
   - CATÁLOGO ONLINE: cada vez que cambian productos, precios, fotos o stock, se publica un resumen en catalogo/{TIENDA}
     (sólo lo que está a la venta, sin costos ni datos de clientes) que lee la página catalogo.html, abierta a todos.
     · El documento de la tienda lleva el número de revisión (rev) y los últimos números usados de cada tabla (seq).
     · Las filas van agrupadas de a 50 en documentos  tiendas/{TIENDA}/filas/{tabla}~{grupo}  (así se lee poco y se gasta poco).
   - Cada cosa que se guarda (una venta, un pedido, cargar una prenda) es UNA transacción: si otro equipo guardó algo
     justo antes, primero se trae lo nuevo y se vuelve a hacer. Así nunca se pisan los datos ni se repiten los números.
   - Cuando otro equipo guarda algo, este equipo se entera solo (escucha el documento de la tienda) y baja sólo lo que cambió.
   - Sin internet se puede MIRAR todo (con lo último que bajó), pero no se puede guardar.
   Pruebas sin Firebase: si nube/config.js no tiene la apiKey, usa una "nube de mentira" dentro del navegador (modo prueba). */
(function () {
  'use strict';
  const CFG = window.CONFIG_NUBE || {};
  const GID = String(CFG.tienda || CFG.gimnasio || 'mi-tienda').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const REAL = !!(CFG.apiKey && CFG.apiKey !== 'PEGAR_AQUI');
  const VER_FB = '10.12.2';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ============================================================ esquema (igual al de la PC: db.py + migraciones) */
  const SCHEMA = `
CREATE TABLE IF NOT EXISTS config (clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario TEXT UNIQUE NOT NULL, nombre TEXT DEFAULT '', clave TEXT DEFAULT '',
  rol TEXT DEFAULT 'USUARIO', permisos TEXT DEFAULT '', activo INTEGER DEFAULT 1, uid TEXT DEFAULT '', email_auth TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS actividad (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, usuario TEXT NOT NULL, accion TEXT NOT NULL, detalle TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_act ON actividad(usuario, fecha);
CREATE TABLE IF NOT EXISTS categorias (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, color TEXT DEFAULT '#8a5a2b', orden INTEGER DEFAULT 0, activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS productos (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, categoria_id INTEGER, descripcion TEXT DEFAULT '', precio REAL DEFAULT 0,
  costo REAL DEFAULT 0, stock_minimo REAL DEFAULT 0, grabable INTEGER DEFAULT 0, temporada TEXT DEFAULT '', marca TEXT DEFAULT '',
  en_catalogo INTEGER DEFAULT 1, activo INTEGER DEFAULT 1, orden INTEGER DEFAULT 0, creado TEXT);
CREATE TABLE IF NOT EXISTS variantes (id INTEGER PRIMARY KEY AUTOINCREMENT, producto_id INTEGER NOT NULL, nombre TEXT DEFAULT '', talle TEXT DEFAULT '', color TEXT DEFAULT '',
  codigo TEXT DEFAULT '', precio REAL, costo REAL, stock REAL DEFAULT 0, activo INTEGER DEFAULT 1, orden INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_var ON variantes(producto_id);
CREATE INDEX IF NOT EXISTS idx_var_cod ON variantes(codigo);
CREATE TABLE IF NOT EXISTS fotos (id INTEGER PRIMARY KEY AUTOINCREMENT, producto_id INTEGER NOT NULL, variante_id INTEGER, archivo TEXT NOT NULL, orden INTEGER DEFAULT 0, creado TEXT);
CREATE INDEX IF NOT EXISTS idx_fotos ON fotos(producto_id);
CREATE TABLE IF NOT EXISTS stock_mov (id INTEGER PRIMARY KEY AUTOINCREMENT, variante_id INTEGER NOT NULL, fecha TEXT NOT NULL, tipo TEXT NOT NULL, cantidad REAL NOT NULL,
  costo REAL DEFAULT 0, motivo TEXT DEFAULT '', venta_id INTEGER, pedido_id INTEGER, compra_id INTEGER, usuario TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_smov ON stock_mov(variante_id, fecha);
CREATE TABLE IF NOT EXISTS clientes (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, telefono TEXT DEFAULT '', instagram TEXT DEFAULT '', email TEXT DEFAULT '',
  direccion TEXT DEFAULT '', localidad TEXT DEFAULT '', cp TEXT DEFAULT '', dni TEXT DEFAULT '', notas TEXT DEFAULT '', creado TEXT, borrado INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS compras (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, proveedor TEXT DEFAULT '', comprobante TEXT DEFAULT '', total REAL DEFAULT 0,
  medio TEXT DEFAULT '', notas TEXT DEFAULT '', estado TEXT DEFAULT 'ACTIVA', usuario TEXT DEFAULT '', creado TEXT);
CREATE TABLE IF NOT EXISTS compra_items (id INTEGER PRIMARY KEY AUTOINCREMENT, compra_id INTEGER NOT NULL, variante_id INTEGER NOT NULL, descripcion TEXT DEFAULT '',
  cantidad REAL NOT NULL, costo REAL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_citems ON compra_items(compra_id);
CREATE TABLE IF NOT EXISTS cajas (id INTEGER PRIMARY KEY AUTOINCREMENT, apertura TEXT NOT NULL, usuario TEXT NOT NULL, nombre_usuario TEXT DEFAULT '', fondo REAL DEFAULT 0,
  estado TEXT DEFAULT 'ABIERTA', cierre TEXT DEFAULT '', efectivo_esperado REAL DEFAULT 0, efectivo_contado REAL DEFAULT 0, diferencia REAL DEFAULT 0, observacion TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS caja_movimientos (id INTEGER PRIMARY KEY AUTOINCREMENT, caja_id INTEGER NOT NULL, fecha TEXT NOT NULL, tipo TEXT NOT NULL, concepto TEXT DEFAULT '',
  importe REAL NOT NULL, usuario TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS ventas (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, caja_id INTEGER, cliente_id INTEGER, canal TEXT DEFAULT 'LOCAL',
  subtotal REAL DEFAULT 0, descuento REAL DEFAULT 0, total REAL DEFAULT 0, nota TEXT DEFAULT '', tipo TEXT DEFAULT 'VENTA', estado TEXT DEFAULT 'ACTIVA',
  anulada_motivo TEXT DEFAULT '', anulada_por TEXT DEFAULT '', anulada_fecha TEXT DEFAULT '', usuario TEXT DEFAULT '',
  fac_ref TEXT DEFAULT '', fac_estado TEXT DEFAULT '', fac_numero TEXT DEFAULT '', fac_cae TEXT DEFAULT '', fac_vto TEXT DEFAULT '', fac_doc TEXT DEFAULT '', fac_obs TEXT DEFAULT '',
  nc_estado TEXT DEFAULT '', nc_numero TEXT DEFAULT '', nc_cae TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_ven ON ventas(fecha);
CREATE TABLE IF NOT EXISTS venta_items (id INTEGER PRIMARY KEY AUTOINCREMENT, venta_id INTEGER NOT NULL, variante_id INTEGER, descripcion TEXT NOT NULL,
  cantidad REAL NOT NULL, precio REAL NOT NULL, costo REAL DEFAULT 0, total REAL NOT NULL);
CREATE INDEX IF NOT EXISTS idx_vitems ON venta_items(venta_id);
CREATE TABLE IF NOT EXISTS pedidos (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, cliente_id INTEGER, canal TEXT DEFAULT 'INSTAGRAM', tipo TEXT DEFAULT 'PEDIDO',
  entrega TEXT DEFAULT 'RETIRO', direccion TEXT DEFAULT '', envio REAL DEFAULT 0, transporte TEXT DEFAULT '', seguimiento TEXT DEFAULT '', fecha_entrega TEXT DEFAULT '',
  estado TEXT DEFAULT 'NUEVO', subtotal REAL DEFAULT 0, descuento REAL DEFAULT 0, total REAL DEFAULT 0, notas TEXT DEFAULT '', entregado TEXT DEFAULT '',
  cancelado_motivo TEXT DEFAULT '', usuario TEXT DEFAULT '', creado TEXT);
CREATE INDEX IF NOT EXISTS idx_ped ON pedidos(estado, fecha_entrega);
CREATE TABLE IF NOT EXISTS pedido_items (id INTEGER PRIMARY KEY AUTOINCREMENT, pedido_id INTEGER NOT NULL, variante_id INTEGER, descripcion TEXT NOT NULL, cantidad REAL NOT NULL,
  precio REAL NOT NULL, costo REAL DEFAULT 0, total REAL NOT NULL, personalizado INTEGER DEFAULT 0, grabado TEXT DEFAULT '', diseno TEXT DEFAULT '', grabado_estado TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_pitems ON pedido_items(pedido_id);
CREATE TABLE IF NOT EXISTS pagos (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, venta_id INTEGER, pedido_id INTEGER, caja_id INTEGER, cliente_id INTEGER,
  medio TEXT NOT NULL, monto REAL NOT NULL, concepto TEXT DEFAULT '', estado TEXT DEFAULT 'ACTIVO', usuario TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_pag ON pagos(fecha);
CREATE INDEX IF NOT EXISTS idx_pag_v ON pagos(venta_id);
CREATE INDEX IF NOT EXISTS idx_pag_p ON pagos(pedido_id);
CREATE TABLE IF NOT EXISTS cuenta_mov (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente_id INTEGER NOT NULL, fecha TEXT NOT NULL, tipo TEXT NOT NULL, importe REAL NOT NULL,
  concepto TEXT DEFAULT '', venta_id INTEGER, pedido_id INTEGER, pago_id INTEGER, estado TEXT DEFAULT 'ACTIVO', usuario TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_cta ON cuenta_mov(cliente_id, estado);
CREATE TABLE IF NOT EXISTS gastos (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, categoria TEXT DEFAULT '', descripcion TEXT DEFAULT '', monto REAL NOT NULL,
  medio TEXT DEFAULT 'EFECTIVO', caja_id INTEGER, usuario TEXT DEFAULT '', creado TEXT);
CREATE TABLE IF NOT EXISTS _local (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS _cambios (tabla TEXT, rid TEXT);
CREATE TABLE IF NOT EXISTS _flags (k TEXT PRIMARY KEY, v INTEGER);
INSERT OR IGNORE INTO _flags(k, v) VALUES ('aplicando', 0);`;

  /* tablas que viajan a la nube, con su clave y cuántas filas van en cada documento */
  const TABLAS = ['config', 'usuarios', 'actividad', 'categorias', 'productos', 'variantes', 'fotos', 'stock_mov', 'clientes', 'compras', 'compra_items',
    'cajas', 'caja_movimientos', 'ventas', 'venta_items', 'pedidos', 'pedido_items', 'pagos', 'cuenta_mov', 'gastos'];
  /* tablas que, si cambian, cambian lo que se ve en el catálogo online */
  const TABLAS_CATALOGO = new Set(['config', 'categorias', 'productos', 'variantes', 'fotos']);
  const PK = t => t === 'config' ? 'clave' : 'id';
  const GRUPO = t => t === 'productos' ? 25 : 50;
  const grupoDe = (t, rid) => t === 'config' ? 0 : Math.floor(Number(rid) / GRUPO(t));
  const docId = (t, g) => t + '~' + g;

  /* ============================================================ base local (sql.js) */
  let SQL = null, db = null, COLS = {};
  const norm = v => v === undefined ? null : v === true ? 1 : v === false ? 0 : v;
  function q(sql, p = []) {
    const st = db.prepare(sql);
    try { st.bind(p.map(norm)); const out = []; while (st.step()) out.push(st.getAsObject()); return out; } finally { st.free(); }
  }
  const q1 = (sql, p) => q(sql, p)[0] || null;
  const val = (sql, p) => { const r = q1(sql, p); return r ? r[Object.keys(r)[0]] : null; };
  function run(sql, p = []) {
    db.run(sql, p.map(norm));
    const ch = db.getRowsModified();
    return { lastrowid: val('SELECT last_insert_rowid() AS i'), changes: ch };
  }
  function columnas(t) { if (!COLS[t]) COLS[t] = q(`PRAGMA table_info(${t})`).map(r => r.name); return COLS[t]; }

  function prepararBase() {
    db.exec(SCHEMA);
    // migraciones automáticas (si una versión vieja de la base no tiene alguna columna, se agrega sin tocar los datos)
    const SQLT = SCHEMA.split(';').filter(s => /CREATE TABLE/.test(s));
    for (const s of SQLT) {
      const m = s.match(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*)\)\s*$/); if (!m) continue;
      const t = m[1]; COLS[t] = null; const hay = columnas(t);
      const defs = m[2].split(/,(?![^(]*\))/).map(x => x.trim()).filter(x => /^\w+\s/.test(x) && !/^(PRIMARY|UNIQUE)/i.test(x));
      for (const d of defs) {
        const nom = d.split(/\s+/)[0];
        if (!hay.includes(nom) && !/PRIMARY KEY/i.test(d)) { db.exec(`ALTER TABLE ${t} ADD COLUMN ${d.replace(/NOT NULL/i, '')}`); COLS[t] = null; }
      }
    }
    for (const t of TABLAS) {
      const pk = PK(t);
      for (const [ev, ref] of [['INSERT', 'NEW'], ['UPDATE', 'NEW'], ['DELETE', 'OLD']]) {
        db.exec(`CREATE TRIGGER IF NOT EXISTS _tr_${t}_${ev} AFTER ${ev} ON ${t} WHEN (SELECT v FROM _flags WHERE k='aplicando') = 0
          BEGIN INSERT INTO _cambios(tabla, rid) VALUES ('${t}', ${ref}.${pk}); END;`);
        if (ev === 'UPDATE' && pk !== 'clave')   // si cambia la clave de la fila, también se anota la vieja
          db.exec(`CREATE TRIGGER IF NOT EXISTS _tr_${t}_UPDK AFTER UPDATE OF ${pk} ON ${t} WHEN (SELECT v FROM _flags WHERE k='aplicando') = 0
            BEGIN INSERT INTO _cambios(tabla, rid) VALUES ('${t}', OLD.${pk}); END;`);
      }
    }
    COLS = {};
  }
  const local = (k, v) => { if (v === undefined) return val('SELECT v FROM _local WHERE k = ?', [k]); run('INSERT OR REPLACE INTO _local(k, v) VALUES (?, ?)', [k, String(v)]); };

  /* ---------------- guardar la base en el equipo (IndexedDB) */
  const IDB = {
    abrir() { return new Promise((ok, no) => { const r = indexedDB.open('rofac_ropa_nube', 1); r.onupgradeneeded = () => { r.result.createObjectStore('bases'); r.result.createObjectStore('imgs'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
    _d: null,
    async db() { if (!this._d) this._d = await this.abrir(); return this._d; },
    async leer(k, st = 'bases') { const d = await this.db(); return new Promise(ok => { const t = d.transaction(st).objectStore(st).get(k); t.onsuccess = () => ok(t.result || null); t.onerror = () => ok(null); }); },
    async escribir(k, v, st = 'bases') { const d = await this.db(); return new Promise(ok => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).put(v, k); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); },
    async borrar(k, st = 'bases') { const d = await this.db(); return new Promise(ok => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).delete(k); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); },
    async vaciar(st) { const d = await this.db(); return new Promise(ok => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).clear(); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); },
  };
  const CLAVE_IDB = 'rop:' + GID + (REAL ? '' : ':prueba');
  let tGuardar = null;
  function guardarPronto(ms = 1500) { clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, ms); }
  async function guardarYa() { clearTimeout(tGuardar); tGuardar = null; if (db && !EN_TX) { try { await IDB.escribir(CLAVE_IDB, db.export()); } catch (e) {} } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && tGuardar) guardarYa(); });

  /* ============================================================ la nube: Firebase de verdad */
  let fb = null;
  async function cargarFirebase() {
    if (fb) return fb;
    const [appM, authM, fsM] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${VER_FB}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${VER_FB}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${VER_FB}/firebase-firestore.js`)]);
    const conf = { apiKey: CFG.apiKey, authDomain: CFG.authDomain, projectId: CFG.projectId, storageBucket: CFG.storageBucket,
      messagingSenderId: CFG.messagingSenderId, appId: CFG.appId };
    const app = appM.initializeApp(conf);
    const auth = authM.getAuth(app); auth.languageCode = 'es';
    try { await authM.setPersistence(auth, authM.indexedDBLocalPersistence); } catch (e) { try { await authM.setPersistence(auth, authM.browserLocalPersistence); } catch (e2) {} }
    fb = { appM, authM, fsM, app, auth, conf, db: fsM.getFirestore(app) };
    return fb;
  }
  const conTiempo = (p, ms, msg) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(msg || 'No hay conexión con la nube'), { code: 'tiempo' })), ms))]);
  const MSG_AUTH = {
    'auth/invalid-email': 'Ese mail no está bien escrito.', 'auth/missing-password': 'Escribí la contraseña.',
    'auth/weak-password': 'La contraseña tiene que tener por lo menos 6 letras o números.',
    'auth/email-already-in-use': 'Ya hay una cuenta con ese mail.', 'auth/invalid-credential': 'Usuario o contraseña incorrectos.',
    'auth/wrong-password': 'Usuario o contraseña incorrectos.', 'auth/user-not-found': 'Usuario o contraseña incorrectos.',
    'auth/too-many-requests': 'Muchos intentos seguidos. Esperá unos minutos y probá de nuevo.',
    'auth/network-request-failed': 'No hay internet. Conectate y probá de nuevo.', 'auth/user-disabled': 'Ese usuario está desactivado.',
    'auth/requires-recent-login': 'Por seguridad, salí y volvé a entrar antes de cambiar la contraseña.',
    'permission-denied': 'No tenés permiso para entrar a esta tienda.', 'unavailable': 'No hay conexión con la nube. Revisá internet.',
  };
  const errorLindo = e => { const x = new Error(MSG_AUTH[e && e.code] || (e && e.message) || 'No se pudo. Probá de nuevo.'); x.code = e && e.code; return x; };

  const B_REAL = {
    async iniciar() {
      const f = await conTiempo(cargarFirebase(), 12000, 'No se pudo conectar con la nube. Revisá internet.');
      return new Promise(ok => { const fin = f.authM.onAuthStateChanged(f.auth, u => { fin(); ok(u ? { uid: u.uid, email: u.email } : null); }); });
    },
    async entrar(email, clave) { const f = await cargarFirebase(); try { const r = await f.authM.signInWithEmailAndPassword(f.auth, email, clave); return { uid: r.user.uid, email: r.user.email }; } catch (e) { throw errorLindo(e); } },
    async crearCuenta(email, clave) { const f = await cargarFirebase(); try { const r = await f.authM.createUserWithEmailAndPassword(f.auth, email, clave); return { uid: r.user.uid, email: r.user.email }; } catch (e) { throw errorLindo(e); } },
    async crearOtro(email, clave) {       // usuario de un empleado: se crea con una "segunda" conexión para no cerrar la sesión del administrador
      const f = await cargarFirebase();
      const nom = 'alta' + Date.now();
      const app2 = f.appM.initializeApp(f.conf, nom), a2 = f.authM.getAuth(app2);
      try { const r = await f.authM.createUserWithEmailAndPassword(a2, email, clave); const uid = r.user.uid; await f.authM.signOut(a2); return uid; }
      catch (e) { throw errorLindo(e); } finally { try { await f.appM.deleteApp(app2); } catch (e) {} }
    },
    async olvide(email) { const f = await cargarFirebase(); try { await f.authM.sendPasswordResetEmail(f.auth, email); } catch (e) { throw errorLindo(e); } },
    async cambiarMiClave(actual, nueva) {
      const f = await cargarFirebase(); const u = f.auth.currentUser;
      try { await f.authM.reauthenticateWithCredential(u, f.authM.EmailAuthProvider.credential(u.email, actual)); }
      catch (e) { throw new Error('La contraseña actual no es correcta'); }
      try { await f.authM.updatePassword(u, nueva); } catch (e) { throw errorLindo(e); }
    },
    async salir() { const f = await cargarFirebase(); await f.authM.signOut(f.auth); },
    ref(...p) { return fb.fsM.doc(fb.db, ...p); },
    async leerDoc(...p) { try { const s = await conTiempo(fb.fsM.getDoc(this.ref(...p)), 15000); return s.exists() ? s.data() : null; } catch (e) { throw errorLindo(e); } },
    async ponerDoc(datos, ...p) { try { await fb.fsM.setDoc(this.ref(...p), datos); } catch (e) { throw errorLindo(e); } },
    async borrarDoc(...p) { try { await fb.fsM.deleteDoc(this.ref(...p)); } catch (e) { throw errorLindo(e); } },
    async crearTienda(datos) { await this.ponerDoc(Object.assign({}, datos, { creado: fb.fsM.serverTimestamp() }), 'tiendas', GID); },
    async traerDesde(rev) {
      const F = fb.fsM;
      const s = await conTiempo(F.getDocs(F.query(F.collection(fb.db, 'tiendas', GID, 'filas'), F.where('_r', '>', rev))), 60000, 'La nube tardó demasiado en responder');
      return s.docs.map(d => d.data());
    },
    escucharTienda(cb) { const F = fb.fsM; return F.onSnapshot(this.ref('tiendas', GID), s => { if (s.exists()) cb(s.data()); }, () => {}); },
    async transaccion(fn) {       // fn(gym) -> { docs: [{id, data}], gym: {...cambios} }
      const F = fb.fsM, gref = this.ref('tiendas', GID);
      return F.runTransaction(fb.db, async tx => {
        const s = await tx.get(gref);
        if (!s.exists()) throw new Error('La tienda no existe en la nube');
        const plan = fn(s.data());
        for (const d of plan.docs) tx.set(this.ref('tiendas', GID, 'filas', d.id), d.data);
        tx.update(gref, plan.gym);
        return plan;
      }, { maxAttempts: 5 });
    },
    async lote(docs) {            // muchos documentos (importaciones): de a 400
      const F = fb.fsM;
      for (let i = 0; i < docs.length; i += 400) {
        const b = F.writeBatch(fb.db);
        docs.slice(i, i + 400).forEach(d => b.set(this.ref('tiendas', GID, 'filas', d.id), d.data));
        await b.commit();
      }
    },
    horaServidor(gym) { return gym && gym.creado && gym.creado.toDate ? gym.creado.toDate().toISOString() : ''; },
  };

  /* ============================================================ modo prueba: nube de mentira (localStorage, compartida entre pestañas) */
  const B_SIM = (() => {
    const K = 'simropa:' + GID;
    const leerTodo = () => { try { return JSON.parse(lsGet(K) || '{}'); } catch (e) { return {}; } };
    const guardarTodo = x => lsSet(K, JSON.stringify(x));
    const S = () => { const x = leerTodo(); x.docs = x.docs || {}; x.users = x.users || {}; return x; };
    const claveRuta = p => p.join('/');
    let yo = null;
    try { yo = JSON.parse(lsGet('simropa_yo:' + GID) || 'null'); } catch (e) {}
    const lento = () => new Promise(r => setTimeout(r, 5));
    const fallaRed = () => { if (window.SIM_SIN_RED) throw Object.assign(new Error('No hay conexión con la nube. Revisá internet.'), { code: 'unavailable' }); };
    return {
      async iniciar() { await lento(); return yo; },
      async entrar(email, clave) { await lento(); fallaRed(); const x = S(); const u = x.users[email.toLowerCase()]; if (!u || u.clave !== clave) throw errorLindo({ code: 'auth/invalid-credential' }); yo = { uid: u.uid, email: email.toLowerCase() }; lsSet('simropa_yo:' + GID, JSON.stringify(yo)); return yo; },
      async crearCuenta(email, clave) { const uid = await this.crearOtro(email, clave); yo = { uid, email: email.toLowerCase() }; lsSet('simropa_yo:' + GID, JSON.stringify(yo)); return yo; },
      async crearOtro(email, clave) {
        await lento(); fallaRed(); const x = S(); email = email.toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw errorLindo({ code: 'auth/invalid-email' });
        if ((clave || '').length < 6) throw errorLindo({ code: 'auth/weak-password' });
        if (x.users[email]) throw errorLindo({ code: 'auth/email-already-in-use' });
        const uid = 'u' + Math.random().toString(16).slice(2, 12); x.users[email] = { clave, uid }; guardarTodo(x); return uid;
      },
      async olvide(email) { await lento(); fallaRed(); if (!S().users[email.toLowerCase()]) throw errorLindo({ code: 'auth/user-not-found' }); window.SIM_MAIL = email; },
      async cambiarMiClave(actual, nueva) { const x = S(); const u = x.users[yo.email]; if (!u || u.clave !== actual) throw new Error('La contraseña actual no es correcta'); if ((nueva || '').length < 6) throw errorLindo({ code: 'auth/weak-password' }); u.clave = nueva; guardarTodo(x); },
      async salir() { yo = null; lsSet('simropa_yo:' + GID, 'null'); },
      async leerDoc(...p) { await lento(); fallaRed(); const d = S().docs[claveRuta(p)]; return d ? JSON.parse(JSON.stringify(d)) : null; },
      async ponerDoc(datos, ...p) { await lento(); fallaRed(); const x = S(); x.docs[claveRuta(p)] = datos; guardarTodo(x); },
      async borrarDoc(...p) { await lento(); fallaRed(); const x = S(); delete x.docs[claveRuta(p)]; guardarTodo(x); },
      async crearTienda(datos) { await this.ponerDoc(Object.assign({}, datos, { creado: new Date().toISOString() }), 'tiendas', GID); },
      async traerDesde(rev) {
        await lento(); fallaRed(); const x = S(), pre = 'tiendas/' + GID + '/filas/';
        window.SIM_LECTURAS = (window.SIM_LECTURAS || 0);
        const out = Object.entries(x.docs).filter(([k, d]) => k.startsWith(pre) && d._r > rev).map(([, d]) => d);
        window.SIM_LECTURAS += out.length || 1;
        return JSON.parse(JSON.stringify(out));
      },
      escucharTienda(cb) {
        let ult = -1;
        const mirar = () => { const g = S().docs['tiendas/' + GID]; if (g && g.rev !== ult) { ult = g.rev; cb(JSON.parse(JSON.stringify(g))); } };
        window.addEventListener('storage', e => { if (e.key === K) mirar(); });
        const t = setInterval(mirar, 1500); mirar();
        return () => clearInterval(t);
      },
      async transaccion(fn) {
        for (let i = 0; i < 5; i++) {
          await lento(); fallaRed();
          const x = S(), g = x.docs['tiendas/' + GID];
          if (!g) throw new Error('La tienda no existe en la nube');
          const plan = fn(JSON.parse(JSON.stringify(g)));
          const y = S();       // ¿alguien escribió mientras tanto? (simula el reintento de Firestore)
          if ((y.docs['tiendas/' + GID] || {}).rev !== g.rev) continue;
          for (const d of plan.docs) y.docs['tiendas/' + GID + '/filas/' + d.id] = d.data;
          const gd = y.docs['tiendas/' + GID];
          for (const [k, v] of Object.entries(plan.gym)) { if (k.includes('.')) { const [a, b] = k.split('.'); gd[a] = gd[a] || {}; gd[a][b] = v; } else gd[k] = v; }
          window.SIM_ESCRITURAS = (window.SIM_ESCRITURAS || 0) + plan.docs.length + 1;
          guardarTodo(y);
          return plan;
        }
        throw new Error('Demasiados equipos guardando a la vez. Probá de nuevo.');
      },
      async lote(docs) { await lento(); fallaRed(); const x = S(); docs.forEach(d => { x.docs['tiendas/' + GID + '/filas/' + d.id] = d.data; }); guardarTodo(x); },
      horaServidor(gym) { return gym && gym.creado || ''; },
    };
  })();
  const B = REAL ? B_REAL : B_SIM;

  /* ============================================================ sincronización */
  let colaTx = Promise.resolve();
  let REV = 0, GYM = null, EN_TX = false, sincronizando = null, quitarEscucha = null, ultSync = 0;
  const avisosCambio = [];

  function aplicarDocs(docs) {
    if (!docs.length) return 0;
    run("UPDATE _flags SET v = 1 WHERE k = 'aplicando'");
    let maxR = 0;
    try {
      db.exec('BEGIN');
      for (const d of docs) {
        maxR = Math.max(maxR, d._r || 0);
        const t = d.t; if (!TABLAS.includes(t)) continue;
        const cols = columnas(t), pk = PK(t);
        if (t === 'config') run('DELETE FROM config');
        else { const g = d.g, n = GRUPO(t); run(`DELETE FROM ${t} WHERE ${pk} >= ? AND ${pk} < ?`, [g * n, (g + 1) * n]); }
        for (const fila of Object.values(d.filas || {})) {
          const ks = Object.keys(fila).filter(k => cols.includes(k));
          if (!ks.length) continue;
          run(`INSERT OR REPLACE INTO ${t}(${ks.join(',')}) VALUES (${ks.map(() => '?').join(',')})`, ks.map(k => fila[k]));
        }
      }
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch (x) {} throw e; }
    finally { run("UPDATE _flags SET v = 0 WHERE k = 'aplicando'"); }
    return maxR;
  }

  /* la sincronización y los guardados van en fila (nunca dos a la vez sobre la base del equipo) */
  function sincronizar() { const p = colaTx.then(() => sincronizarYa()); colaTx = p.catch(() => {}); return p; }
  async function sincronizarYa() {
    if (sincronizando) return sincronizando;
    sincronizando = (async () => {
      try {
        const docs = await B.traerDesde(REV);
        if (docs.length) {
          const m = aplicarDocs(docs);
          if (m > REV) { REV = m; local('rev', REV); }
          guardarPronto();
          avisosCambio.forEach(f => { try { f(); } catch (e) {} });
        }
        ultSync = Date.now();
      } finally { sincronizando = null; }
    })();
    return sincronizando;
  }

  /* ---------------- guardar en la nube: una transacción por operación */
  function filasDelGrupo(t, g) {
    const pk = PK(t), out = {};
    const rs = t === 'config' ? q('SELECT * FROM config') : q(`SELECT * FROM ${t} WHERE ${pk} >= ? AND ${pk} < ?`, [g * GRUPO(t), (g + 1) * GRUPO(t)]);
    rs.forEach(r => { out[String(r[pk])] = r; });
    return out;
  }
  function planDeCambios(nuevoRev) {
    const grupos = new Map();
    for (const c of q('SELECT DISTINCT tabla, rid FROM _cambios')) {
      if (c.rid === null || c.rid === undefined) continue;
      const g = grupoDe(c.tabla, c.rid); grupos.set(docId(c.tabla, g), [c.tabla, g]);
    }
    const docs = [];
    for (const [id, [t, g]] of grupos) docs.push({ id, data: { t, g, filas: filasDelGrupo(t, g), _r: nuevoRev } });
    return docs;
  }
  const seqLocal = () => { const o = {}; q('SELECT name, seq FROM sqlite_sequence').forEach(r => { o[r.name] = r.seq; }); return o; };
  function ponerSeq(seq) {
    for (const [t, n] of Object.entries(seq || {})) {
      if (!TABLAS.includes(t)) continue;
      const hay = val('SELECT seq FROM sqlite_sequence WHERE name = ?', [t]);
      if (hay === null) run('INSERT INTO sqlite_sequence(name, seq) VALUES (?, ?)', [t, n]);
      else if (hay < n) run('UPDATE sqlite_sequence SET seq = ? WHERE name = ?', [n, t]);
    }
  }

  class Desactualizado extends Error {}
  /* hacer(fnLocal): corre fnLocal sobre la base del equipo y sube lo que cambió, todo junto. Devuelve lo que devuelve fnLocal. */
  function hacer(fnLocal) {
    const p = colaTx.then(() => hacerYa(fnLocal));
    colaTx = p.catch(() => {});
    return p;
  }
  async function hacerYa(fnLocal) {
    if (!navigator.onLine && REAL) throw new Error('No hay internet: no se guardó. Revisá la conexión y probá de nuevo.');
    for (let intento = 0; intento < 6; intento++) {
      let resultado, abierto = false, sinCambios = false, tocadas = [];
      const deshacer = () => { if (abierto) { try { db.exec('ROLLBACK TO tx; RELEASE tx'); } catch (e) {} abierto = false; } run('DELETE FROM _cambios'); };
      try {
        EN_TX = true;
        await B.transaccion(gym => {
          deshacer();
          if ((gym.rev || 0) !== REV) throw new Desactualizado('desactualizado');
          db.exec('SAVEPOINT tx'); abierto = true;
          run('DELETE FROM _cambios');
          ponerSeq(gym.seq);
          resultado = fnLocal();
          const nuevo = REV + 1;
          const docs = planDeCambios(nuevo);
          sinCambios = !docs.length; tocadas = docs.map(d => d.data.t);
          if (sinCambios) return { docs: [], gym: { visto: (gym.visto || 0) } };
          if (docs.length > 480) throw new Error('Es demasiado para guardar de una vez. Hacelo en partes más chicas.');
          const sq = seqLocal(), cambiosSeq = {};
          for (const [k, v] of Object.entries(sq)) if (TABLAS.includes(k) && v > ((gym.seq || {})[k] || 0)) cambiosSeq['seq.' + k] = v;
          return { docs, gym: Object.assign({ rev: nuevo }, cambiosSeq) };
        });
        if (abierto) { db.exec('RELEASE tx'); abierto = false; }
        run('DELETE FROM _cambios');
        if (!sinCambios) { REV += 1; local('rev', REV); }
        EN_TX = false;
        guardarPronto(800);
        if (tocadas.some(t => TABLAS_CATALOGO.has(t))) catalogoPronto();
        return resultado;
      } catch (e) {
        deshacer(); EN_TX = false;
        if (e instanceof Desactualizado || (e && e.message === 'desactualizado')) { await sincronizarYa(); continue; }
        if (e && (e.code === 'unavailable' || e.code === 'tiempo' || /offline|network/i.test(e.message || '')))
          throw new Error('No hay conexión con la nube: no se guardó. Revisá internet y probá de nuevo.');
        throw e;
      }
    }
    throw new Error('Varios equipos están guardando a la vez. Probá de nuevo en unos segundos.');
  }

  /* importación grande (pasar los datos de la PC): se suben todas las filas tocadas en lotes y después se avanza la revisión */
  function subirTodo(fnLocal) { const p = colaTx.then(() => subirTodoYa(fnLocal)); colaTx = p.catch(() => {}); return p; }
  async function subirTodoYa(fnLocal) {
    await sincronizarYa();
    run('DELETE FROM _cambios');
    db.exec('SAVEPOINT imp');
    let res;
    try {
      res = fnLocal();
      const gym = await B.leerDoc('tiendas', GID);
      if ((gym.rev || 0) !== REV) throw new Error('Otro equipo guardó algo mientras se preparaba la importación. Probá de nuevo.');
      ponerSeq(gym.seq);
      const nuevo = REV + 1, docs = planDeCambios(nuevo);
      await B.lote(docs);
      const sq = seqLocal(), cambiosSeq = {};
      for (const [k, v] of Object.entries(sq)) if (TABLAS.includes(k)) cambiosSeq['seq.' + k] = Math.max(v, (gym.seq || {})[k] || 0);
      await B.transaccion(g => { if ((g.rev || 0) !== REV) throw new Error('Otro equipo guardó algo durante la importación. Revisá los datos.'); return { docs: [], gym: Object.assign({ rev: nuevo }, cambiosSeq) }; });
      db.exec('RELEASE imp'); run('DELETE FROM _cambios');
      REV = nuevo; local('rev', REV); guardarPronto(300);
      return Object.assign({ documentos: docs.length }, res);
    } catch (e) { try { db.exec('ROLLBACK TO imp; RELEASE imp'); } catch (x) {} run('DELETE FROM _cambios'); throw e; }
  }

  /* ============================================================ sesión */
  let YO = null;       // { uid, email }
  async function cargarBaseLocal() {
    if (!SQL) SQL = await initSqlJs({ locateFile: f => (window.NUBE_BASE || '') + 'lib/' + f });
    const guardada = await IDB.leer(CLAVE_IDB);
    db = guardada ? new SQL.Database(new Uint8Array(guardada)) : new SQL.Database();
    prepararBase();
    REV = Number(local('rev') || 0);
    if (local('gid') && local('gid') !== GID) { db = new SQL.Database(); prepararBase(); REV = 0; }
    local('gid', GID);
  }
  async function empezarEscucha() {
    if (quitarEscucha) return;
    let t = null;
    quitarEscucha = B.escucharTienda(g => {
      GYM = g;
      if ((g.rev || 0) > REV && !EN_TX) { clearTimeout(t); t = setTimeout(() => sincronizar().catch(() => {}), 400); }
    });
  }

  const usuarioDe = (texto) => {    // lo que escribe en "Usuario": un mail (dueño) o un nombre de usuario (empleado)
    texto = (texto || '').trim().toLowerCase();
    return texto;
  };
  const slug = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '');
  const mailEmpleado = (usuario) => `${slug(usuario) || 'usuario'}.${Math.random().toString(36).slice(2, 7)}@${GID}.usuarios-rofac.com`;

  async function entrar(usuario, clave) {
    usuario = usuarioDe(usuario);
    if (!usuario) throw new Error('Escribí tu usuario o tu mail');
    if (!clave) throw new Error('Escribí la contraseña');
    let email = usuario;
    if (!usuario.includes('@')) {
      const l = await B.leerDoc('tiendas', GID, 'login', slug(usuario));
      if (!l || !l.email) throw new Error('Usuario o contraseña incorrectos.');
      email = l.email;
    }
    YO = await B.entrar(email, clave);
    return YO;
  }

  /* ============================================================ arranque */
  const PUB = { nombre: '', color: '', logo: '' };
  async function publico() {
    try { const p = await B.leerDoc('publico', GID); if (p) { Object.assign(PUB, p); lsSet('ropanube_pub:' + GID, JSON.stringify(p)); return p; } return null; }
    catch (e) { try { const p = JSON.parse(lsGet('ropanube_pub:' + GID) || 'null'); if (p) Object.assign(PUB, p); return p ? Object.assign({ sinRed: true }, p) : undefined; } catch (x) { return undefined; } }
  }

  async function abrirSesion() {
    // ya autenticado: ¿es miembro de la tienda? → base local → bajar lo nuevo → escuchar
    let m;
    try { m = await B.leerDoc('tiendas', GID, 'miembros', YO.uid); }
    catch (e) { if (e.code === 'permission-denied') m = null; else m = JSON.parse(lsGet('ropanube_miembro:' + YO.uid) || 'null'); }
    if (!m || m.activo === false) { await B.salir(); YO = null; throw new Error('Tu usuario no tiene acceso a esta tienda (o fue desactivado). Pedíselo al administrador.'); }
    lsSet('ropanube_miembro:' + YO.uid, JSON.stringify(m));
    await cargarBaseLocal();
    try {
      GYM = await B.leerDoc('tiendas', GID);
      await sincronizar();
      empezarEscucha();
    } catch (e) {
      if (!val('SELECT COUNT(*) FROM usuarios')) throw new Error('No hay conexión con la nube y este equipo todavía no tiene los datos. Conectate a internet.');
      NUBE.sinRed = true;
    }
    const u = q1('SELECT * FROM usuarios WHERE uid = ? AND activo = 1', [YO.uid]);
    if (!u) { await B.salir(); YO = null; throw new Error('Tu usuario no está habilitado en esta tienda. Pedíselo al administrador.'); }
    YO.fila = u;
    return u;
  }

  /* cuenta nueva de la tienda: la crea la dueña la primera vez */
  async function crearTienda({ tienda, nombre, email, clave }) {
    tienda = (tienda || '').trim(); nombre = (nombre || '').trim(); email = (email || '').trim().toLowerCase();
    if (!tienda) throw new Error('Escribí el nombre de la tienda');
    if (!email.includes('@')) throw new Error('Escribí tu mail');
    if ((clave || '').length < 6) throw new Error('La contraseña tiene que tener por lo menos 6 letras o números');
    const ya = await publico();
    if (ya) throw new Error('Esta tienda ya tiene su cuenta creada. Entrá con tu mail o usuario.');
    YO = await B.crearCuenta(email, clave);
    await B.crearTienda({ owner: YO.uid, nombre: tienda, rev: 0, seq: {} });
    await B.ponerDoc({ usuario: email, rol: 'ADMIN', activo: true }, 'tiendas', GID, 'miembros', YO.uid);
    await B.ponerDoc({ nombre: tienda, logo: '' }, 'publico', GID);
    Object.assign(PUB, { nombre: tienda });
    await cargarBaseLocal();
    GYM = await B.leerDoc('tiendas', GID);
    await hacer(() => window.SERVIDOR.inicializar({ tienda, nombre: nombre || 'ADMINISTRADOR', email, uid: YO.uid }));
    empezarEscucha();
    YO.fila = q1('SELECT * FROM usuarios WHERE uid = ?', [YO.uid]);
    return YO.fila;
  }

  /* ============================================================ licencia: el "código de equipo" en la nube es el de la tienda */
  let CODIGO = null;
  async function codigoEquipo() {
    if (CODIGO) return CODIGO;
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gym-equipo:nube:' + GID));
    const x = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12).toUpperCase();
    CODIGO = `${x.slice(0, 4)}-${x.slice(4, 8)}-${x.slice(8)}`;
    return CODIGO;
  }
  const FIRMAS = {};     // texto|datos -> true/false (se calcula una vez)
  async function verificarFirma(texto, datos) {
    const k = texto + '|' + datos;
    if (k in FIRMAS) return FIRMAS[k];
    FIRMAS[k] = await window.ED25519.verificarLicencia(texto, datos);
    return FIRMAS[k];
  }

  /* ============================================================ FOTOS de las prendas
     Cada foto se guarda en dos tamaños (grande para verla, chica para las listas), cada uno en su documento:
     tiendas/{TIENDA}/img/{nombre}  y  tiendas/{TIENDA}/img/{nombre}_t   →  { d: 'data:image/jpeg;base64,...' }
     El equipo guarda las que ya bajó (IndexedDB), así cada foto se baja una sola vez. */
  const SIMIMG = {      // modo prueba: las fotos van a una base aparte del navegador (en localStorage no entran)
    abrir() { return new Promise((ok, no) => { const r = indexedDB.open('rofac_ropa_sim', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
    async op(modo, fn) { const d = await this.abrir(); return new Promise(ok => { const t = d.transaction('img', modo); const r = fn(t.objectStore('img')); t.oncomplete = () => ok(r && r.result !== undefined ? r.result : null); t.onerror = () => ok(null); }); },
    leer(k) { return this.op('readonly', s => s.get(k)); }, poner(k, v) { return this.op('readwrite', s => s.put(v, k)); }, borrar(k) { return this.op('readwrite', s => s.delete(k)); },
  };
  const imgClave = (nombre, chica) => String(nombre || '').replace(/[^a-zA-Z0-9._-]/g, '') + (chica ? '_t' : '');
  async function imgSubir(nombre, grande, chica) {
    for (const [k, v] of [[imgClave(nombre, false), grande], [imgClave(nombre, true), chica]]) {
      if (REAL) await B.ponerDoc({ d: v }, 'tiendas', GID, 'img', k); else { if (window.SIM_SIN_RED) throw new Error('No hay conexión con la nube: no se guardó.'); await SIMIMG.poner(GID + '/' + k, v); }
      await IDB.escribir(GID + '/' + k, v, 'imgs');
      MEM.set(k, v);
    }
  }
  async function imgBorrar(nombre) {
    for (const k of [imgClave(nombre, false), imgClave(nombre, true)]) {
      try { if (REAL) await B.borrarDoc('tiendas', GID, 'img', k); else await SIMIMG.borrar(GID + '/' + k); } catch (e) {}
      try { await IDB.borrar(GID + '/' + k, 'imgs'); } catch (e) {}
      MEM.delete(k);
    }
  }
  const MEM = new Map();       // fotos ya cargadas en esta sesión (las chicas pesan ~30 KB)
  const pidiendo = new Map();
  function imagen(nombre, chica = true) {
    const k = imgClave(nombre, chica);
    if (!k) return Promise.resolve('');
    if (MEM.has(k)) return Promise.resolve(MEM.get(k));
    if (pidiendo.has(k)) return pidiendo.get(k);
    const p = (async () => {
      let v = await IDB.leer(GID + '/' + k, 'imgs');
      if (!v) {
        try {
          if (REAL) { const d = await B.leerDoc('tiendas', GID, 'img', k); v = d && d.d; }
          else v = await SIMIMG.leer(GID + '/' + k);
        } catch (e) { v = null; }
        if (!v && !chica) return imagen(nombre, true);           // si no está la grande, la chica
        if (v) IDB.escribir(GID + '/' + k, v, 'imgs');
      }
      if (v) { MEM.set(k, v); if (MEM.size > 400) MEM.delete(MEM.keys().next().value); }
      return v || '';
    })().finally(() => pidiendo.delete(k));
    pidiendo.set(k, p);
    return p;
  }
  /* En las pantallas, <img src="${fotoUrl(...)}">: si la foto ya está en memoria va directo; si no, va un "lugar vacío"
     que se completa solo apenas se baja (lo hace el vigilante de abajo). */
  const VACIA = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
  function fotoSrc(nombre, chica = true) {
    if (!nombre) return '';
    const k = imgClave(nombre, chica);
    return MEM.get(k) || `${VACIA}#foto=${encodeURIComponent(nombre)}${chica ? '~t' : ''}`;
  }
  function completarFotos(raiz) {
    const lista = raiz.querySelectorAll ? raiz.querySelectorAll('img[src*="#foto="]') : [];
    lista.forEach(img => {
      const m = /#foto=([^~]*)(~t)?$/.exec(img.getAttribute('src') || ''); if (!m) return;
      const nombre = decodeURIComponent(m[1]), chica = !!m[2];
      img.dataset.cargando = '1';
      imagen(nombre, chica).then(v => { if (v && img.isConnected && (img.getAttribute('src') || '').includes('#foto=')) img.src = v; });
    });
  }
  new MutationObserver(ms => { for (const m of ms) { m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.tagName === 'IMG') completarFotos(n.parentNode || n); else completarFotos(n); } });
    if (m.type === 'attributes' && m.target.tagName === 'IMG') completarFotos(m.target.parentNode || m.target); } })
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  /* achica la foto en el equipo antes de subirla (grande 1080 px, chica 400 px) */
  async function prepararFoto(archivo) {
    const nombre = (archivo.name || '').toLowerCase();
    if (/\.(heic|heif)$/.test(nombre) && !/^image\/(jpeg|png|webp)/.test(archivo.type || '')) {
      try { await createImageBitmap(archivo); } catch (e) { throw new Error('Las fotos HEIC del iPhone no se pueden leer: en el iPhone, Configuración > Cámara > Formatos > "Más compatible", o mandala por WhatsApp y subila desde ahí'); }
    }
    let bmp;
    try { bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' }); }
    catch (e) {
      try { bmp = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(archivo); }); }
      catch (x) { throw new Error('Ese archivo no es una foto que se pueda leer (usá JPG o PNG)'); }
    }
    const achicar = (max, calidad, tope) => {
      const w0 = bmp.width, h0 = bmp.height, f = Math.min(1, max / Math.max(w0, h0));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * f)); c.height = Math.max(1, Math.round(h0 * f));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
      let q = calidad, d = c.toDataURL('image/jpeg', q);
      while (d.length > tope && q > 0.4) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
      return d;
    };
    return { grande: achicar(1080, 0.8, 600000), chica: achicar(400, 0.75, 90000) };
  }
  const nombreFoto = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('') + '.jpg';

  /* ============================================================ CATÁLOGO ONLINE (lo que ven los clientes) */
  let tCat = null, ultimoCat = '';
  function catalogoPronto(ms = 2500) { clearTimeout(tCat); tCat = setTimeout(() => publicarCatalogo().catch(() => {}), ms); }
  async function publicarCatalogo(forzar = false) {
    clearTimeout(tCat); tCat = null;
    if (!db || !window.SERVIDOR || !window.SERVIDOR.armarCatalogoOnline) return null;
    const datos = window.SERVIDOR.armarCatalogoOnline();
    const txt = JSON.stringify(datos);
    if (!forzar && txt === ultimoCat) return datos;
    if (txt.length > 900000) throw new Error('El catálogo online es demasiado grande. Sacá del catálogo las prendas que ya no vendés.');
    await B.ponerDoc(Object.assign({}, datos, { publicado: new Date().toISOString() }), 'catalogo', GID);
    ultimoCat = txt;
    return datos;
  }
  async function leerCatalogo() { return B.leerDoc('catalogo', GID); }
  const linkCatalogo = () => new URL((window.NUBE_BASE || '') + 'catalogo.html', location.href).href.split('#')[0];

  /* ============================================================ interceptar fetch('/api/…') y window.open('/comprobante/…') */
  const fetchOrig = window.fetch.bind(window);
  const responder = (cuerpo, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async function (url, opt = {}) {
    if (typeof url !== 'string' || !url.startsWith('/api/')) return fetchOrig(url, opt);
    const metodo = (opt.method || 'GET').toUpperCase();
    let cuerpo = null, archivo = null;
    if (opt.body instanceof FormData) {
      const fotos = opt.body.getAll('fotos').filter(f => f && f.size !== undefined);
      if (fotos.length) archivo = { fotos, form: Object.fromEntries([...opt.body.entries()].filter(([k, v]) => typeof v === 'string')) };
      else { const f = opt.body.get('archivo'); if (f) archivo = { nombre: f.name, texto: await f.text() }; }
    }
    else if (opt.body) { try { cuerpo = JSON.parse(opt.body); } catch (e) { cuerpo = {}; } }
    try {
      const r = await window.SERVIDOR.atender(metodo, url, cuerpo, archivo);
      return responder(r.cuerpo, r.status || 200);
    } catch (e) {
      return responder({ error: e.message || String(e) }, e.status || 400);
    }
  };
  const openOrig = window.open.bind(window);
  window.open = function (url, nombre, rasgos) {
    if (typeof url === 'string' && url.startsWith(VACIA + '#foto=')) {      // ver una foto grande
      const w = openOrig('', '_blank');
      const m = /#foto=([^~]*)/.exec(url), n = decodeURIComponent(m ? m[1] : '');
      if (w) { w.document.write('<!doctype html><meta charset="utf-8"><title>Foto</title><body style="margin:0;background:#111;display:flex;align-items:center;justify-content:center;min-height:100vh;color:#ccc;font-family:Arial">Cargando…</body>'); w.document.close(); }
      imagen(n, false).then(v => { if (w) w.document.body.innerHTML = v ? `<img src="${v}" style="max-width:100%;max-height:100vh">` : 'No se pudo cargar la foto'; });
      return w;
    }
    if (typeof url === 'string' && url.startsWith('data:image/')) {
      const w = openOrig('', '_blank'); if (w) { w.document.write(`<!doctype html><meta charset="utf-8"><title>Foto</title><body style="margin:0;background:#111;display:flex;align-items:center;justify-content:center;min-height:100vh"><img src="${url}" style="max-width:100%;max-height:100vh"></body>`); w.document.close(); }
      return w;
    }
    if (typeof url === 'string' && url.startsWith('/')) {
      const w = openOrig('', '_blank', rasgos || '');
      NUBE.pintarDocumento(url, w);
      return w;
    }
    return openOrig(url, nombre, rasgos);
  };
  async function pintarDocumento(url, w) {
    if (!w) { alert('El navegador bloqueó la ventana nueva. Permití las ventanas emergentes para este sitio.'); return; }
    try { w.document.write('<!doctype html><meta charset="utf-8"><body style="font-family:Arial;padding:30px;color:#666">Armando…</body>'); w.document.close(); } catch (e) {}
    let html;
    try { html = await window.PLANTILLAS.render(url); }
    catch (e) { html = `<!doctype html><meta charset="utf-8"><body style="font-family:Arial;padding:30px"><h3>No se pudo armar</h3><p>${String(e.message || e).replace(/</g, '&lt;')}</p></body>`; }
    w.document.open(); w.document.write(html); w.document.close();
    try { w.NUBE_PADRE = window; } catch (e) {}
  }

  /* ============================================================ copia de seguridad: bajar la base completa (se abre con el programa de PC) */
  function descargarCopia() {
    const copia = new SQL.Database(db.export());
    try {
      copia.exec("DROP TABLE IF EXISTS _local; DROP TABLE IF EXISTS _cambios; DROP TABLE IF EXISTS _flags;");
      copia.exec((TABLAS.map(t => ['INSERT', 'UPDATE', 'DELETE', 'UPDK'].map(ev => `DROP TRIGGER IF EXISTS _tr_${t}_${ev};`).join('')).join('')));
      const datos = copia.export();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([datos], { type: 'application/octet-stream' }));
      a.download = `tienda_${window.SERVIDOR.hoy()}.db`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    } finally { copia.close(); }
  }

  /* ============================================================ API pública */
  window.NUBE = {
    GID, REAL, B, PUB,
    get db() { return db; }, get SQL() { return SQL; }, get rev() { return REV; }, get tienda() { return GYM; }, get yo() { return YO; },
    q, q1, val, run, columnas, hacer, subirTodo, sincronizar, guardarYa, entrar, crearTienda, publico, abrirSesion, codigoEquipo, verificarFirma,
    pintarDocumento, descargarCopia, slug, mailEmpleado, TABLAS, local,
    imagen, imgSubir, imgBorrar, fotoSrc, prepararFoto, nombreFoto, publicarCatalogo, leerCatalogo, linkCatalogo, catalogoPronto,
    alCambiar(f) { avisosCambio.push(f); },
    fetchOrig, openOrig, sinRed: false,
    _ponerYo(v) { if (!REAL) YO = v; },          /* sólo para las pruebas automáticas (en modo prueba) */
    async arrancar() {
      if (typeof initSqlJs === 'undefined') throw new Error('Falta la librería de la base de datos (lib/sql-wasm.js)');
      if (!SQL) SQL = await initSqlJs({ locateFile: f => (window.NUBE_BASE || '') + 'lib/' + f });
      YO = await B.iniciar();
      const pub = await publico();
      return { yo: YO, publico: pub };
    },
    async salir(motivo) {
      try { await guardarYa(); } catch (e) {}
      try { await B.salir(); } catch (e) {}
      YO = null;
      try { sessionStorage.setItem('ropanube_motivo', motivo || ''); } catch (e) {}
      location.replace((window.NUBE_BASE || '') + 'index.html');
    },
    async borrarDatosDeEsteEquipo() { await IDB.borrar(CLAVE_IDB); try { await IDB.vaciar('imgs'); } catch (e) {} },
    async olvide(email) { return B.olvide((email || '').trim().toLowerCase()); },
    async cambiarMiClave(a, n) { return B.cambiarMiClave(a, n); },
    async crearUsuarioNube(usuario, clave) { const email = mailEmpleado(usuario); const uid = await B.crearOtro(email, clave); return { uid, email }; },
    async ponerMiembro(uid, datos) { if (datos) await B.ponerDoc(datos, 'tiendas', GID, 'miembros', uid); else await B.borrarDoc('tiendas', GID, 'miembros', uid); },
    async ponerLogin(usuario, email) { if (email) await B.ponerDoc({ email }, 'tiendas', GID, 'login', slug(usuario)); else await B.borrarDoc('tiendas', GID, 'login', slug(usuario)); },
    async ponerPublico(datos) { Object.assign(PUB, datos); lsSet('ropanube_pub:' + GID, JSON.stringify(PUB)); await B.ponerDoc(Object.assign({}, PUB), 'publico', GID); },
    horaServidor() { return B.horaServidor(GYM); },
  };
})();
