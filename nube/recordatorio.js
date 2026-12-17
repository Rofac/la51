/* RoFac · Recordatorio de copia de seguridad (apps en la nube).
   Cada 7 días sin bajar una copia, al ADMINISTRADOR le aparece un cartel arriba con "Bajar copia ahora".
   - "Ahora no": lo esconde hasta mañana en este equipo.
   - "No mostrar más": pide confirmación (queda claro que guardar copias es responsabilidad del negocio)
     y queda anotado en el Registro de actividad. Se vuelve a prender en Configuración.
   La fecha de la última copia se guarda en la nube (config copia_ultima), así cuenta para todos los equipos. */
(function () {
  const DIAS = 7;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const fecha = f => f ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : '';
  const clave = () => 'rofac_copia_despues:' + ((window.NUBE && NUBE.GID) || '');
  const admin = () => { try { return typeof esAdmin === 'function' && esAdmin(); } catch (e) { return false; } };

  /* al bajar la copia (desde el cartel o desde Configuración) se anota la fecha */
  function engancharDescarga() {
    if (!window.NUBE || NUBE._copiaEnganchada) return;
    const orig = NUBE.descargarCopia;
    NUBE.descargarCopia = function () {
      const r = orig.apply(this, arguments);
      api('/api/copia/hecha', {}).then(() => { quitarCartel(); pintarConfig(); }).catch(() => {});
      return r;
    };
    NUBE._copiaEnganchada = true;
  }

  function quitarCartel() { const c = document.getElementById('avisoCopia'); if (c) c.remove(); }

  async function revisar() {
    if (!admin()) return;
    let e; try { e = await api('/api/copia/estado'); } catch (x) { return; }
    if (e.off || e.dias < DIAS) return;
    const despues = lsGet(clave()); if (despues && despues > new Date().toISOString().slice(0, 10)) return;
    const main = document.getElementById('main'); if (!main || document.getElementById('avisoCopia')) return;
    const d = document.createElement('div');
    d.id = 'avisoCopia';
    d.style.cssText = 'margin:12px 16px 0;padding:12px 14px;border-radius:12px;background:#fff7e0;border:1px solid #f0d58a;color:#5d4500;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:14px';
    d.innerHTML = `<div style="flex:1;min-width:220px"><b>💾 Guardá una copia de tus datos.</b> ${e.ultima ? `La última copia se bajó el <b>${fecha(e.ultima)}</b> (hace ${e.dias} días).` : 'Todavía no bajaste ninguna copia.'}
        <div style="font-size:12.5px;margin-top:3px;opacity:.85">Tus datos están en la nube, pero tener una copia propia te protege si algo falla o si se borra algo por error. Lleva un segundo.</div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn pri" id="acBajar">Bajar copia ahora</button>
        <button class="btn" id="acDespues">Ahora no</button>
        <button class="btn link" id="acNunca" style="font-size:12.5px">No mostrar más</button></div>`;
    main.parentNode.insertBefore(d, main);
    d.querySelector('#acBajar').onclick = () => { NUBE.descargarCopia(); toast('Copia descargada: guardala en un lugar seguro (pendrive, Google Drive, mail)'); };
    d.querySelector('#acDespues').onclick = () => { const m = new Date(); m.setDate(m.getDate() + 1); lsSet(clave(), m.toISOString().slice(0, 10)); quitarCartel(); };
    d.querySelector('#acNunca').onclick = async () => {
      const ok = typeof confirmar === 'function'
        ? await confirmar('¿Dejar de mostrar este aviso?<br><br>Entiendo que <b>guardar copias de los datos es responsabilidad del negocio</b> y que puedo bajarlas cuando quiera desde Datos &gt; Configuración.', 'Sí, no mostrar más')
        : window.confirm('¿Dejar de mostrar este aviso? Guardar copias de los datos es responsabilidad del negocio.');
      if (!ok) return;
      try { await api('/api/copia/aviso', { off: 1 }); quitarCartel(); toast('Listo: no se muestra más. Lo podés volver a prender en Configuración.'); } catch (x) { if (typeof fallo === 'function') fallo(x); }
    };
  }

  /* en Configuración: última copia y la casilla para prender / apagar el aviso */
  async function pintarConfig() {
    const el = document.getElementById('copiaInfo'); if (!el) return;
    let e; try { e = await api('/api/copia/estado'); } catch (x) { return; }
    el.innerHTML = `<div class="muted" style="margin-top:8px">${e.ultima ? `Última copia: <b>${fecha(e.ultima)}</b>.` : 'Todavía no se bajó ninguna copia.'}</div>
      ${e.admin ? `<label class="chk" style="margin-top:6px"><input type="checkbox" id="copiaAvisar" ${e.off ? '' : 'checked'}> Recordarme cada ${DIAS} días que baje una copia</label>` : ''}`;
    const c = el.querySelector('#copiaAvisar');
    if (c) c.onchange = async () => {
      try { await api('/api/copia/aviso', { off: c.checked ? 0 : 1 }); toast(c.checked ? 'Te lo vamos a recordar cada 7 días' : 'Aviso apagado'); }
      catch (x) { c.checked = !c.checked; if (typeof fallo === 'function') fallo(x); }
    };
  }

  window.RECORDATORIO = { revisar, pintarConfig };
  /* espera a que el programa termine de entrar (usuario cargado) y revisa una vez */
  let n = 0;
  const t = setInterval(() => {
    n++;
    let listo = false; try { listo = typeof ME !== 'undefined' && ME && document.getElementById('main'); } catch (e) {}
    if (listo) { clearInterval(t); engancharDescarga(); setTimeout(revisar, 1500); }
    else if (n > 600) clearInterval(t);
  }, 1000);
  /* Configuración se dibuja más tarde: cuando aparece #copiaInfo, se completa */
  new MutationObserver(() => { const el = document.getElementById('copiaInfo'); if (el && !el.dataset.listo) { el.dataset.listo = '1'; pintarConfig(); } })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
