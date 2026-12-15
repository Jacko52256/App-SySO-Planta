// =========================================================================
// MÓDULO CENTRO DE NOTIFICACIONES Y AVISOS PUSH (Auto-Versión) — INDEPENDIENTE
// =========================================================================
(function () {
  const WORKER_URL = "https://syso-fcm-bridge.jackmich555.workers.dev";
  const LAST_READ_KEY = "SySO_Avisos_LastReadTS";
  const CACHE_AVISOS_KEY = "SySO_Avisos_Cache_V664";
  const SEC_SYNC_KEY = "SySO_FCM_SecSynced_V664";

  let avisosCargados = [];
  let filtroCategoriaActual = "ALL";
  let cargandoAvisos = false;
  let deepLinkAbierto = false;

  const CAT_META = {
    REUNION: { icono: "📅", label: "Reunión", color: "#2563eb", bg: "rgba(37,99,235,0.12)" },
    ACTUALIZACION: { icono: "🔄", label: "Actualización", color: "#0d9488", bg: "rgba(13,148,136,0.12)" },
    CAPACITACION: { icono: "🎓", label: "Capacitación", color: "#7c3aed", bg: "rgba(124,58,237,0.12)" },
    AVISO: { icono: "📢", label: "Aviso General", color: "#d97706", bg: "rgba(217,119,6,0.14)" },
    SOS: { icono: "🚨", label: "Alerta S.O.S.", color: "#dc2626", bg: "rgba(220,38,38,0.14)" },
    FINALIZADA: { icono: "✅", label: "S.O.S. Finalizada", color: "#16a34a", bg: "rgba(22,163,74,0.12)" }
  };

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function usuarioActivo() {
    try {
      return typeof usuarioActual !== "undefined" ? usuarioActual : null;
    } catch (e) {
      return null;
    }
  }

  function esAdminSeguro() {
    const u = usuarioActivo();
    if (u && u.rol === "Admin") return true;
    try {
      return typeof esUsuarioCreador === "function" && esUsuarioCreador();
    } catch (e) {
      return false;
    }
  }

  function avisoEsVisibleParaUsuario(item) {
    const u = usuarioActivo();
    if (!u) return false;
    if (u.rol === "Admin") return true;
    const secDest = item.seccionDestino || "ALL";
    const grpDest = item.grupoDestino || "ALL";
    if (grpDest === "ADMIN_ONLY") return false;
    if (secDest !== "ALL") {
      const secs = Array.isArray(u.secciones) && u.secciones.length ? u.secciones : ["Todas"];
      if (!secs.includes("Todas") && !secs.includes(secDest)) return false;
    }
    if (grpDest !== "ALL") {
      const grps = Array.isArray(u.grupo) && u.grupo.length ? u.grupo : ["Todos"];
      if (!grps.includes("Todos") && !grps.includes(grpDest)) return false;
    }
    return true;
  }

  function crearElementosInterfazAvisos() {
    const headerActions = document.querySelector(".header-actions");
    if (headerActions && !document.getElementById("btnAvisosHeader")) {
      const btn = document.createElement("button");
      btn.id = "btnAvisosHeader";
      btn.type = "button";
      btn.className = "hidden";
      btn.title = "Centro de Notificaciones y Avisos";
      btn.style.cssText =
        "position:relative; background:#0284c7; color:#fff; border:2px solid #fff; border-radius:10px; padding:7px 9px; font-size:12px; font-weight:bold; cursor:pointer; display:flex; flex-direction:column; align-items:center; line-height:1.1; box-shadow:0 3px 8px rgba(0,0,0,0.22);";
      btn.innerHTML =
        '<span style="font-size:17px;">🔔</span><span>Avisos</span>' +
        '<span id="badgeAvisosNoLeidos" class="hidden" style="position:absolute; top:-6px; right:-6px; background:#dc3545; color:#fff; border:2px solid #fff; border-radius:12px; min-width:19px; height:19px; padding:0 4px; font-size:10.5px; font-weight:bold; display:flex; align-items:center; justify-content:center;">0</span>';
      btn.onclick = window.abrirModalNotificacionesSySO;
      headerActions.insertBefore(btn, headerActions.firstChild);
    }

    if (!document.getElementById("modalNotificacionesSySO")) {
      const modal = document.createElement("div");
      modal.id = "modalNotificacionesSySO";
      modal.className = "modal-overlay hidden";
      // Solo cierra por fondo si el clic empezó Y terminó en el fondo (evita cierre al seleccionar texto)
      let downOnBackdrop = false;
      modal.addEventListener("mousedown", function (ev) {
        downOnBackdrop = ev.target === modal;
      });
      modal.addEventListener("click", function (ev) {
        if (ev.target === modal && downOnBackdrop) {
          const det = document.getElementById("detailsNuevoAvisoSySO");
          if (det && det.open) return; // No cerrar accidentalmente mientras redacta un aviso
          window.cerrarModalNotificacionesSySO();
        }
        downOnBackdrop = false;
      });
      modal.innerHTML = `
        <div class="modal-content" style="border:2px solid #0284c7; max-width:560px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
            <h3 style="color:var(--primary); margin:0;">🔔 Centro de Notificaciones</h3>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn-small btn-info" onclick="cargarNotificacionesSySO(true)">🔄 Actualizar</button>
              <button type="button" class="btn-small btn-dark" onclick="cerrarModalNotificacionesSySO()">✖</button>
            </div>
          </div>

          <div id="bloqueRedactorAvisosAdmin" class="hidden" style="margin-bottom:12px;">
            <details id="detailsNuevoAvisoSySO" style="background:var(--input-bg); border:1.5px solid #0284c7; border-radius:8px; padding:10px;">
              <summary style="font-weight:bold; font-size:13px; color:#0284c7; cursor:pointer;">➕ Enviar Nuevo Aviso / Reunión / Actualización</summary>
              <div style="margin-top:10px;">
                <div class="form-grid-pc" style="margin-bottom:8px;">
                  <div>
                    <label style="font-size:11.5px;">Categoría:</label>
                    <select id="avisoCatInput" style="padding:8px; font-size:13px;">
                      <option value="REUNION">📅 Reunión de Brigada</option>
                      <option value="ACTUALIZACION">🔄 Actualización de la App</option>
                      <option value="AVISO">📢 Aviso General</option>
                      <option value="CAPACITACION">🎓 Capacitación / Simulacro</option>
                    </select>
                  </div>
                  <div>
                    <label style="font-size:11.5px;">Sección Destino:</label>
                    <select id="avisoSecInput" style="padding:8px; font-size:13px;"><option value="ALL">🌎 Toda la Planta</option></select>
                  </div>
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label style="font-size:11.5px;">Grupo Destino:</label>
                  <select id="avisoGrpInput" style="padding:8px; font-size:13px;"><option value="ALL">👥 Todos los Grupos</option></select>
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label style="font-size:11.5px;">Título del Aviso:</label>
                  <input type="text" id="avisoTituloInput" placeholder="Ej. Reunión mensual este viernes 08:00 hs" maxlength="90" style="padding:8px; font-size:13px;">
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label style="font-size:11.5px;">Mensaje:</label>
                  <textarea id="avisoCuerpoInput" placeholder="Detalle de lugar, horario o novedades..." style="height:74px; padding:8px; font-size:13px;"></textarea>
                </div>
                <label style="display:flex; align-items:center; gap:8px; font-weight:normal; font-size:12px; margin-bottom:10px; cursor:pointer;">
                  <input type="checkbox" id="avisoEnviarPushChk" checked style="width:auto; transform:scale(1.2);">
                  <span>📲 Enviar también como notificación Push al celular (sin sirena)</span>
                </label>
                <button type="button" id="btnEnviarAvisoSySO" class="btn btn-success" style="margin:0; padding:10px; font-size:13.5px;" onclick="enviarAvisoPushSySO()">🚀 Publicar y Enviar Aviso</button>
              </div>
            </details>
          </div>

          <div id="filtrosAvisosModal" style="display:flex; gap:5px; flex-wrap:wrap; margin-bottom:10px;">
            <button type="button" class="btn-small btn-primary" data-fcat="ALL" onclick="filtrarAvisosModalSySO('ALL')">Todos</button>
            <button type="button" class="btn-small btn-dark" data-fcat="REUNION" onclick="filtrarAvisosModalSySO('REUNION')">📅 Reuniones</button>
            <button type="button" class="btn-small btn-dark" data-fcat="ACTUALIZACION" onclick="filtrarAvisosModalSySO('ACTUALIZACION')">🔄 Actualiz.</button>
            <button type="button" class="btn-small btn-dark" data-fcat="AVISO" onclick="filtrarAvisosModalSySO('AVISO')">📢 Avisos</button>
            <button type="button" class="btn-small btn-dark" data-fcat="SOS" onclick="filtrarAvisosModalSySO('SOS')">🚨 S.O.S.</button>
          </div>

          <div id="listaNotificacionesSySO" style="max-height:52vh; overflow-y:auto; padding-right:2px;"></div>
          <button type="button" class="btn btn-outline" style="margin-top:12px; margin-bottom:0; padding:10px;" onclick="cerrarModalNotificacionesSySO()">Cerrar</button>
        </div>
      `;
      document.body.appendChild(modal);
    }
  }

  function poblarDestinosAviso() {
    const selSec = document.getElementById("avisoSecInput");
    const selGrp = document.getElementById("avisoGrpInput");
    if (selSec && typeof config !== "undefined" && config && Array.isArray(config.secciones)) {
      const prev = selSec.value || "ALL";
      const opts = ['<option value="ALL">🌎 Toda la Planta</option>']
        .concat(config.secciones.slice().sort().map(s => `<option value="${escHtml(s)}">📍 ${escHtml(s)}</option>`));
      selSec.innerHTML = opts.join("");
      selSec.value = prev;
    }
    if (selGrp && typeof config !== "undefined" && config && config.grupos) {
      const prevG = selGrp.value || "ALL";
      const grps = Object.keys(config.grupos).filter(g => g !== "Todos").sort();
      const optsG = [
        '<option value="ALL">👥 Todos los Grupos</option>',
        '<option value="ADMIN_ONLY">👑 Solo Administradores</option>'
      ].concat(grps.map(g => `<option value="${escHtml(g)}">🔧 ${escHtml(g)}</option>`));
      selGrp.innerHTML = optsG.join("");
      selGrp.value = prevG;
    }
  }

  function actualizarVisibilidadYBadge() {
    crearElementosInterfazAvisos();
    const btn = document.getElementById("btnAvisosHeader");
    const badge = document.getElementById("badgeAvisosNoLeidos");
    const u = usuarioActivo();
    if (!btn) return;

    if (!u) {
      btn.classList.add("hidden");
      return;
    }
    btn.classList.remove("hidden");

    const lastRead = parseInt(localStorage.getItem(LAST_READ_KEY) || "0", 10);
    const visibles = avisosCargados.filter(avisoEsVisibleParaUsuario);
    const noLeidos = visibles.filter(it => (it.ts || 0) > lastRead).length;

    if (badge) {
      if (noLeidos > 0) {
        badge.textContent = noLeidos > 9 ? "9+" : String(noLeidos);
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    }
  }

  function renderListaNotificaciones() {
    const cont = document.getElementById("listaNotificacionesSySO");
    if (!cont) return;

    const visibles = avisosCargados.filter(avisoEsVisibleParaUsuario).filter(it => {
      if (filtroCategoriaActual === "ALL") return true;
      if (filtroCategoriaActual === "SOS") return it.categoria === "SOS" || it.categoria === "FINALIZADA";
      if (filtroCategoriaActual === "AVISO") return it.categoria === "AVISO" || it.categoria === "CAPACITACION";
      return it.categoria === filtroCategoriaActual;
    });

    if (visibles.length === 0) {
      cont.innerHTML = '<p class="text-muted" style="text-align:center; padding:22px 10px; font-size:13px;">📭 No hay notificaciones registradas en esta categoría todavía.</p>';
      return;
    }

    const soyAdmin = esAdminSeguro();
    const lastRead = parseInt(localStorage.getItem(LAST_READ_KEY) || "0", 10);

    cont.innerHTML = visibles.map(it => {
      const meta = CAT_META[it.categoria] || CAT_META.AVISO;
      const esNuevo = (it.ts || 0) > lastRead;
      const destParts = [];
      if (it.seccionDestino && it.seccionDestino !== "ALL") destParts.push(`📍 ${it.seccionDestino}`);
      if (it.grupoDestino === "ADMIN_ONLY") destParts.push("👑 Admins");
      else if (it.grupoDestino && it.grupoDestino !== "ALL") destParts.push(`🔧 ${it.grupoDestino}`);
      const destTxt = destParts.length ? destParts.join(" • ") : "🌎 Toda la Planta";
      const cuerpoHtml = escHtml(it.cuerpo || "").replace(/\n/g, "<br>");
      const btnDel = soyAdmin
        ? `<button type="button" class="btn-small btn-s-del" style="padding:3px 7px; font-size:10.5px;" onclick="eliminarAvisoSySO('${escHtml(it.id)}')">🗑️</button>`
        : "";

      return `
        <div style="border:1.5px solid ${esNuevo ? meta.color : "var(--border)"}; border-left:5px solid ${meta.color}; background:var(--card-bg); border-radius:8px; padding:10px; margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">
            <span style="background:${meta.bg}; color:${meta.color}; font-weight:bold; font-size:11px; padding:2px 7px; border-radius:6px;">${meta.icono} ${meta.label}</span>
            <div style="display:flex; align-items:center; gap:6px;">
              <small class="text-muted" style="font-size:11px;">🕒 ${escHtml(it.fecha || "")}</small>
              ${btnDel}
            </div>
          </div>
          <div style="font-weight:bold; font-size:13.5px; color:var(--text); margin-bottom:3px;">${escHtml(it.titulo || "")}</div>
          <div style="font-size:12.5px; color:var(--text); line-height:1.4; margin-bottom:6px; word-break:break-word;">${cuerpoHtml}</div>
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; font-size:11px; color:var(--text-muted); border-top:1px dashed var(--border); padding-top:4px;">
            <span>👤 ${escHtml(it.autor || "SySO")}</span>
            <span>🎯 ${escHtml(destTxt)}</span>
          </div>
        </div>
      `;
    }).join("");
  }

  window.filtrarAvisosModalSySO = function (cat) {
    filtroCategoriaActual = cat || "ALL";
    const bar = document.getElementById("filtrosAvisosModal");
    if (bar) {
      bar.querySelectorAll("button[data-fcat]").forEach(b => {
        const activo = b.dataset.fcat === filtroCategoriaActual;
        b.className = activo ? "btn-small btn-primary" : "btn-small btn-dark";
      });
    }
    renderListaNotificaciones();
  };

  window.cargarNotificacionesSySO = async function (mostrarToast = false) {
    if (cargandoAvisos) return;
    cargandoAvisos = true;
    try {
      const res = await fetch(`${WORKER_URL}/notifications?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.items)) {
        avisosCargados = data.items;
        try { localStorage.setItem(CACHE_AVISOS_KEY, JSON.stringify(avisosCargados)); } catch (e) {}
        if (mostrarToast && typeof mostrarToastGuardado === "function") {
          mostrarToastGuardado(`🔔 ${avisosCargados.length} notificaciones actualizadas`);
        }
      }
    } catch (e) {
      if (avisosCargados.length === 0) {
        try { avisosCargados = JSON.parse(localStorage.getItem(CACHE_AVISOS_KEY) || "[]"); } catch (e2) {}
      }
    } finally {
      cargandoAvisos = false;
      actualizarVisibilidadYBadge();
      const modal = document.getElementById("modalNotificacionesSySO");
      if (modal && !modal.classList.contains("hidden")) {
        renderListaNotificaciones();
      }
    }
  };

  window.abrirModalNotificacionesSySO = async function () {
    crearElementosInterfazAvisos();
    const u = usuarioActivo();
    if (!u) return alert("Inicie sesión para ver las notificaciones de la planta.");

    const bloqueAdmin = document.getElementById("bloqueRedactorAvisosAdmin");
    if (bloqueAdmin) {
      bloqueAdmin.classList.toggle("hidden", !esAdminSeguro());
      if (esAdminSeguro()) poblarDestinosAviso();
    }

    const modal = document.getElementById("modalNotificacionesSySO");
    if (modal) modal.classList.remove("hidden");

    renderListaNotificaciones();
    await window.cargarNotificacionesSySO(false);

    const visibles = avisosCargados.filter(avisoEsVisibleParaUsuario);
    const maxTs = visibles.reduce((acc, it) => Math.max(acc, it.ts || 0), Date.now());
    localStorage.setItem(LAST_READ_KEY, String(maxTs));
    actualizarVisibilidadYBadge();
  };

  window.cerrarModalNotificacionesSySO = function () {
    const modal = document.getElementById("modalNotificacionesSySO");
    if (modal) modal.classList.add("hidden");
  };

  window.enviarAvisoPushSySO = async function () {
    if (!esAdminSeguro()) return alert("Solo Administradores pueden publicar avisos.");
    const tituloEl = document.getElementById("avisoTituloInput");
    const cuerpoEl = document.getElementById("avisoCuerpoInput");
    const catEl = document.getElementById("avisoCatInput");
    const secEl = document.getElementById("avisoSecInput");
    const grpEl = document.getElementById("avisoGrpInput");
    const pushChk = document.getElementById("avisoEnviarPushChk");
    const btn = document.getElementById("btnEnviarAvisoSySO");

    const titulo = tituloEl ? tituloEl.value.trim() : "";
    const cuerpo = cuerpoEl ? cuerpoEl.value.trim() : "";
    if (!titulo || !cuerpo) return alert("⚠️ Completa el Título y el Mensaje del aviso.");

    const u = usuarioActivo();
    const fechaStr = typeof obtenerFechaHoraEstandar === "function"
      ? obtenerFechaHoraEstandar().fechaHora
      : new Date().toLocaleString();

    if (btn) {
      btn.disabled = true;
      btn.innerText = "⏳ Enviando aviso...";
    }
    try {
      const res = await fetch(`${WORKER_URL}/send-notice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoria: catEl ? catEl.value : "AVISO",
          seccionDestino: secEl ? secEl.value : "ALL",
          grupoDestino: grpEl ? grpEl.value : "ALL",
          titulo,
          cuerpo,
          autor: u ? u.nombre : "Administración SySO",
          fecha: fechaStr,
          enviarPush: pushChk ? pushChk.checked : true
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "HTTP " + res.status);

      if (tituloEl) tituloEl.value = "";
      if (cuerpoEl) cuerpoEl.value = "";
      const det = document.getElementById("detailsNuevoAvisoSySO");
      if (det) det.open = false;

      if (data.item) {
        avisosCargados.unshift(data.item);
        localStorage.setItem(LAST_READ_KEY, String(data.item.ts || Date.now()));
      }
      renderListaNotificaciones();
      actualizarVisibilidadYBadge();

      const infoPush = pushChk && pushChk.checked
        ? `Enviado a ${data.enviados || 0} celular(es) y guardado en el buzón.`
        : "Guardado en el buzón de notificaciones.";
      if (typeof mostrarToastGuardado === "function") mostrarToastGuardado(`✅ Aviso publicado. ${infoPush}`);
      else alert(`✅ Aviso publicado.\n${infoPush}`);
    } catch (err) {
      alert("❌ No se pudo enviar el aviso:\n" + (err.message || err));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = "🚀 Publicar y Enviar Aviso";
      }
    }
  };

  window.eliminarAvisoSySO = async function (id) {
    if (!esAdminSeguro()) return alert("Solo Administradores pueden eliminar notificaciones.");
    if (!confirm("¿Eliminar esta notificación del historial de toda la planta?")) return;
    try {
      const res = await fetch(`${WORKER_URL}/delete-notice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Error");
      avisosCargados = avisosCargados.filter(x => x.id !== id);
      try { localStorage.setItem(CACHE_AVISOS_KEY, JSON.stringify(avisosCargados)); } catch (e) {}
      renderListaNotificaciones();
      actualizarVisibilidadYBadge();
      if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("🗑️ Notificación eliminada");
    } catch (e) {
      alert("❌ No se pudo eliminar: " + (e.message || e));
    }
  };

  function sincronizarSeccionesEnTokenFCM() {
    const u = usuarioActivo();
    const token = localStorage.getItem("SySO_FCM_Token");
    if (!u || !token) return;
    const secs = Array.isArray(u.secciones) && u.secciones.length ? u.secciones : ["Todas"];
    const grps = Array.isArray(u.grupo) && u.grupo.length ? u.grupo : ["Todos"];
    const firma = `${u.nombre}|${u.rol}|${secs.join(",")}|${grps.join(",")}`;
    if (localStorage.getItem(SEC_SYNC_KEY) === firma) return;

    fetch(`${WORKER_URL}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, usuario: u.nombre, rol: u.rol, grupos: grps, secciones: secs })
    }).then(r => {
      if (r.ok) localStorage.setItem(SEC_SYNC_KEY, firma);
    }).catch(() => {});
  }

  function iniciarModuloAvisosV669() {
    try { avisosCargados = JSON.parse(localStorage.getItem(CACHE_AVISOS_KEY) || "[]"); } catch (e) {}
    crearElementosInterfazAvisos();
    actualizarVisibilidadYBadge();

    if (usuarioActivo()) {
      window.cargarNotificacionesSySO(false);
      sincronizarSeccionesEnTokenFCM();
    }

    setInterval(() => {
      actualizarVisibilidadYBadge();
      if (usuarioActivo()) {
        sincronizarSeccionesEnTokenFCM();
        if (!deepLinkAbierto && window.location.search.includes("avisos=1")) {
          deepLinkAbierto = true;
          window.abrirModalNotificacionesSySO();
        }
      }
    }, 3000);

    setInterval(() => {
      if (usuarioActivo() && document.visibilityState === "visible") {
        window.cargarNotificacionesSySO(false);
      }
    }, 60000);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && usuarioActivo()) {
        window.cargarNotificacionesSySO(false);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarModuloAvisosV669, 450));
  } else {
    setTimeout(iniciarModuloAvisosV669, 450);
  }
})();
