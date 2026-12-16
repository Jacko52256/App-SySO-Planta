// =========================================================================
// MÓDULO HISTORIAL + OJO VISUAL AUTÓNOMO + PUENTE MENTOR Y COMPA IA (V6.75)
// =========================================================================
(function () {
  const FB_URL = "https://syso-industrial-default-rtdb.firebaseio.com";
  const AUTO_ON_KEY = "SySO_IA_AutoPilot_On";
  const AUTO_LAST_TS_KEY = "SySO_IA_AutoLastTS";
  const AUTO_LAST_SIG_KEY = "SySO_IA_AutoLastSig";
  const ACK_SIG_KEY = "SySO_IA_AckAnomaliaSig";
  const LAST_REPORT_KEY = "SySO_IA_UltimoReporteV670";

  const PALABRAS_FALLA_BASE = [
    "obstruido", "obstruida", "roto", "rota", "danado", "danada", "vencido", "vencida",
    "agotado", "agotada", "despresurizado", "despresurizada", "falta", "faltante",
    "sin presion", "apaga", "no enciende", "no funciona", "fuga", "pierde", "perdida",
    "oxido", "corrosion", "trabado", "trabada", "bloqueado", "bloqueada", "ilegible",
    "mal estado", "deteriorado", "deteriorada", "flojo", "floja", "caido", "caida",
    "quemado", "quemada", "descargado", "descargada", "sin precinto", "tapado", "tapada"
  ];

  window.histSeccionesAbiertas = window.histSeccionesAbiertas || {};
  window.histGruposAbiertos = window.histGruposAbiertos || {};

  let indiceHistorial = {};
  let modoHistorialActual = "CONTROLADOS";
  let registroEnEdicion = null;
  let motivosFallaEditHist = {};
  let fallaEditActiva = null;
  let ultimoInformeTexto = "";
  let ultimoDiagnosticoObj = null;
  let anomaliasMargenPorVista = {};
  let auditoriaEnCurso = false;
  let mapaAccionesIA = {};
  const SENSOR_PENDING_EXIT_KEY = "SySO_Sensor_PendingExit_V670";
  const OJO_VIS_LOG_KEY = "SySO_OjoVisual_AuditLog_V673";
  const OJO_VIS_DAILY_KEY = "SySO_OjoVisual_DailyCount_V673";
  const HTML2CANVAS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
  let html2canvasPromise = null;
  let ojoVisualEnCurso = false;
  let ultimoOjoVisualTS = 0;
  let ultimoClicFrustracion = { clave: "", tsList: [] };
  let sensoresPlantaNube = [];
  let enviosSensorLocal = {};
  let ventanaEnviosSensor = [];
  let guardadoRecienteTS = 0;
  let ultimoLatidoVisibleTS = Date.now();
  let sensoresInstalados = false;

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normTexto(str) {
    return String(str || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function ordenarNat(a, b) {
    return typeof sortNatural === "function"
      ? sortNatural(a, b)
      : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
  }

  function usuarioActivo() {
    try { return typeof usuarioActual !== "undefined" ? usuarioActual : null; } catch (e) { return null; }
  }

  function esCreadorSeguro() {
    try { return typeof esUsuarioCreador === "function" && esUsuarioCreador(); } catch (e) { return false; }
  }

  function esAdminSeguro() {
    const u = usuarioActivo();
    return !!(esCreadorSeguro() || (u && u.rol === "Admin"));
  }

  function obtenerPalabrasFallaTotales() {
    const aprendidas = (typeof config !== "undefined" && config && config.iaConfig && Array.isArray(config.iaConfig.palabrasFallaAprendidas))
      ? config.iaConfig.palabrasFallaAprendidas
      : [];
    const set = new Set();
    PALABRAS_FALLA_BASE.concat(aprendidas).forEach((p) => {
      const limpia = normTexto(p).trim();
      if (limpia.length >= 4) set.add(limpia);
    });
    return Array.from(set);
  }

  function detectarContradiccionRegistro(r) {
    if (!r) return null;
    const vals = Object.values(r.Controles || {});
    const esFalla = vals.includes("Falla");
    const esRecarga = vals.includes("Recarga") || String(r.Observaciones || "").includes("[EN RECARGA]");
    const obsRaw = String(r.Observaciones || "").trim();
    const obsNorm = normTexto(obsRaw);

    if (!esFalla && !esRecarga && obsNorm) {
      const palabras = obtenerPalabrasFallaTotales();
      for (let i = 0; i < palabras.length; i++) {
        const pal = palabras[i];
        const re = new RegExp(`(^|[^a-z0-9])${pal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`);
        if (re.test(obsNorm)) {
          return `Marcado OK pero la nota menciona "${obsRaw.slice(0, 40)}"`;
        }
      }
    }
    if (esFalla && !String(r.Detalle_Fallas || "").trim()) {
      return "Marcado con Falla pero sin motivo detallado";
    }
    return null;
  }

  function puedeEditarRegistro(r) {
    const u = usuarioActivo();
    if (!u || !r) return false;
    if (u.rol === "Admin") return true;
    const hoy = typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().soloFecha : "";
    const esMismoDia = hoy && String(r.Fecha || "").startsWith(hoy);
    const esPropio = String(r.Inspector || "").trim().toLowerCase() === String(u.nombre || "").trim().toLowerCase();
    return !!(esMismoDia && esPropio);
  }

  function obtenerInputBuscadorHistorial() {
    const vista = document.getElementById("view-historial");
    if (!vista) return null;
    let inp = document.getElementById("buscadorHistorial")
      || document.getElementById("inputBuscarHistorial")
      || document.getElementById("buscadorHistorialV665");
    if (!inp) {
      const todos = vista.querySelectorAll('input[type="text"], input[type="search"]');
      for (let i = 0; i < todos.length; i++) {
        if ((todos[i].placeholder || "").toLowerCase().includes("buscar")) {
          inp = todos[i];
          break;
        }
      }
    }
    if (!inp) {
      const lista = document.getElementById("listaBitacora");
      if (lista && lista.parentElement) {
        inp = document.createElement("input");
        inp.type = "text";
        inp.id = "buscadorHistorialV665";
        inp.placeholder = "🔎 Buscar en Historial por código, sección, falla o inspector...";
        inp.style.cssText = "margin-bottom:10px; border:2px solid var(--primary);";
        lista.parentElement.insertBefore(inp, lista);
      }
    }
    if (inp && !inp.dataset.boundV670) {
      inp.dataset.boundV670 = "1";
      inp.removeAttribute("onkeyup");
      inp.removeAttribute("oninput");
      let t = null;
      inp.addEventListener("input", () => {
        clearTimeout(t);
        t = setTimeout(() => {
          if (typeof window.renderHistorial === "function") window.renderHistorial();
        }, 160);
      });
    }
    return inp;
  }

  // =========================================================================
  // 1. HISTORIAL AGRUPADO 1° SECCIÓN ➔ 2° GRUPO (CARGA BAJO DEMANDA)
  // =========================================================================
  function construirTarjetasGrupoHistorial(sec, grp) {
    const bloqueSec = indiceHistorial[sec];
    const items = (bloqueSec && bloqueSec.grupos[grp]) || [];
    const soyAdmin = esAdminSeguro();
    const uAct = usuarioActivo();

    if (modoHistorialActual === "PENDIENTES") {
      return items.map((eq) => {
        const puedeCtrl = typeof usuarioTienePermisoEquipo === "function" && uAct ? usuarioTienePermisoEquipo(uAct, eq) : false;
        const btnIr = puedeCtrl
          ? `<button type="button" class="btn-small btn-primary" data-hact="ir-control" data-id="${escHtml(eq.id)}">▶️ Verificar</button>`
          : "";
        return `<div style="display:flex;justify-content:space-between;border-bottom:1px dashed var(--border);padding:8px 6px;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="min-width:170px;flex:1;">
            <b style="color:var(--warn-text);font-size:13.5px;">⏳ ${escHtml(eq.id)} (PENDIENTE)</b><br>
            <small class="text-muted">📍 ${escHtml(eq.ubicacion || "S/D")} | ${escHtml(eq.tipo || "")}</small>
          </div>
          <div class="action-btns">${btnIr}</div>
        </div>`;
      }).join("");
    }

    return items.map((r) => {
      const vals = Object.values(r.Controles || {});
      const isFalla = vals.includes("Falla");
      const isRecarga = vals.includes("Recarga") || (r.Observaciones && r.Observaciones.includes("[EN RECARGA]"));
      const color = isFalla ? "var(--danger)" : (isRecarga ? "var(--warn-text)" : "var(--success)");
      const estadoBadge = isFalla ? "🚨 FALLA" : (isRecarga ? "🔧 EN RECARGA" : "✅ OK");
      const contradiccion = detectarContradiccionRegistro(r);

      const btnFoto = (isFalla || r.tieneFotoEvidencia)
        ? `<button type="button" class="btn-small btn-s-edit" data-hact="foto" data-uid="${escHtml(r.uid || "")}" data-id="${escHtml(r.ID_Equipo)}" data-fecha="${escHtml(r.Fecha)}">📸 Foto</button>`
        : "";
      const btnEdit = puedeEditarRegistro(r)
        ? `<button type="button" class="btn-small btn-warning" style="color:#000;" data-hact="editar" data-uid="${escHtml(r.uid || "")}" data-id="${escHtml(r.ID_Equipo)}" data-fecha="${escHtml(r.Fecha)}">✏️ Editar</button>`
        : "";
      const btnDel = soyAdmin
        ? `<button type="button" class="btn-small btn-s-del" data-hact="borrar" data-uid="${escHtml(r.uid || "")}" data-id="${escHtml(r.ID_Equipo)}" data-fecha="${escHtml(r.Fecha)}">🗑️</button>`
        : "";

      const lineaFalla = r.Detalle_Fallas
        ? `<br><small style="color:var(--danger);font-weight:bold;">⚠️ Falla: ${escHtml(r.Detalle_Fallas)}</small>`
        : "";
      const lineaRep = (Array.isArray(r.Reposiciones) && r.Reposiciones.length > 0)
        ? `<br><small style="color:var(--edit);font-weight:bold;">💊 Mov. Botiquín: ${escHtml(r.Reposiciones.map(x => `${x.producto} (Usado:${x.consumido}/Rep:${x.repuesto} -> Stock:${x.stockFinal})`).join(", "))}</small>`
        : "";
      const lineaObs = r.Observaciones
        ? `<br><small style="color:var(--text);">💬 Nota: ${escHtml(r.Observaciones)}</small>`
        : "";
      const lineaEdit = r.EditadoPor
        ? `<br><small style="color:var(--edit);font-style:italic;">✏️ Editado por ${escHtml(r.EditadoPor)} (${escHtml(r.EditadoFecha || "")})</small>`
        : "";
      const lineaAlertaIA = contradiccion
        ? `<br><span style="display:inline-block;margin-top:3px;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:6px;padding:2px 6px;font-size:11px;font-weight:bold;">🧠 Alerta IA: ${escHtml(contradiccion)}</span>`
        : "";

      return `<div style="display:flex;justify-content:space-between;border-bottom:1px dashed var(--border);padding:9px 6px;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="min-width:190px;flex:1;">
          <b style="color:${color};font-size:13.5px;">${escHtml(r.ID_Equipo)} (${estadoBadge})</b><br>
          <small class="text-muted">👷 ${escHtml(r.Inspector || "S/D")} | 🕒 ${escHtml(r.Fecha || "")}</small>
          ${lineaFalla}${lineaRep}${lineaObs}${lineaEdit}${lineaAlertaIA}
        </div>
        <div class="action-btns" style="justify-content:flex-end;">${btnFoto}${btnEdit}${btnDel}</div>
      </div>`;
    }).join("");
  }

  function construirGruposSeccionHistorial(sec, abrirTodos) {
    const bloqueSec = indiceHistorial[sec];
    if (!bloqueSec) return "";
    const gruposOrd = Object.keys(bloqueSec.grupos).sort(ordenarNat);

    return gruposOrd.map((grp) => {
      const items = bloqueSec.grupos[grp];
      const claveG = `${sec}__${grp}`;
      const abierto = abrirTodos || !!window.histGruposAbiertos[claveG];
      let fallasGrp = 0;
      let alertasIAGrp = 0;
      if (modoHistorialActual === "CONTROLADOS") {
        items.forEach((r) => {
          if (Object.values(r.Controles || {}).includes("Falla")) fallasGrp++;
          if (detectarContradiccionRegistro(r)) alertasIAGrp++;
        });
      }
      const icono = typeof window.obtenerPerfilVisualGrupo === "function" ? window.obtenerPerfilVisualGrupo(grp).icono : "🔧";
      const badgeFalla = fallasGrp > 0 ? `<span class="badge-vencido">🚨 ${fallasGrp} Falla</span>` : "";
      const badgeIA = alertasIAGrp > 0 ? `<span style="background:#f59e0b;color:#000;padding:2px 6px;border-radius:10px;font-size:10.5px;font-weight:bold;">🧠 ${alertasIAGrp} Revisar</span>` : "";
      const cuerpo = abierto ? construirTarjetasGrupoHistorial(sec, grp) : "";

      return `<div class="sub-accordion ${abierto ? "active" : ""}" data-hsec="${escHtml(sec)}" data-hgrp="${escHtml(grp)}">
        <div class="sub-grupo-header" data-hact="toggle-grp" data-hsec="${escHtml(sec)}" data-hgrp="${escHtml(grp)}" style="flex-wrap:nowrap;">
          <div class="acc-title-wrap"><span class="acc-title-text">${icono} ${escHtml(grp)} (${items.length})</span>${badgeFalla}${badgeIA}</div>
          <span class="hgrp-arrow" style="font-size:11px;flex-shrink:0;">${abierto ? "▲" : "▼"}</span>
        </div>
        <div class="sub-accordion-content" data-rendered="${abierto ? "1" : "0"}">${cuerpo}</div>
      </div>`;
    }).join("");
  }

  function renderHistorialAgrupadoV670() {
    if (typeof obtenerRegistrosFiltradosHistorial !== "function") return;
    const fEst = document.getElementById("filtroHistEstado") ? document.getElementById("filtroHistEstado").value : "ALL";
    const inpBusq = obtenerInputBuscadorHistorial();
    const txtBusq = inpBusq ? inpBusq.value.toLowerCase().trim() : "";

    const filtradosBase = obtenerRegistrosFiltradosHistorial();
    let ok = 0, fallas = 0, vencidos = 0;
    filtradosBase.forEach((r) => {
      const isFalla = Object.values(r.Controles || {}).includes("Falla");
      if (isFalla) fallas++; else ok++;
      if ((r.Observaciones && r.Observaciones.includes("[VENCIDO]")) || (r.Detalle_Fallas && (r.Detalle_Fallas.includes("VENCIDO") || r.Detalle_Fallas.includes("AGOTADO")))) {
        vencidos++;
      }
    });
    const dOk = document.getElementById("dashOk");
    const dFal = document.getElementById("dashFallas");
    const dVen = document.getElementById("dashVencidos");
    if (dOk) dOk.innerText = ok;
    if (dFal) dFal.innerText = fallas;
    if (dVen) dVen.innerText = vencidos;
    if (typeof renderGraficosAvancePlanta === "function") renderGraficosAvancePlanta(filtradosBase);

    const lista = document.getElementById("listaBitacora");
    if (!lista) return;
    lista.style.maxHeight = "65vh";

    const nuevoIndice = {};
    let totalItems = 0;

    if (fEst === "PENDIENTES") {
      modoHistorialActual = "PENDIENTES";
      const pendientes = typeof obtenerEquiposPendientesDelMes === "function" ? obtenerEquiposPendientesDelMes() : [];
      pendientes.forEach((eq) => {
        if (txtBusq) {
          const hay = `${eq.id || ""} ${eq.seccion || ""} ${eq.grupo || ""} ${eq.ubicacion || ""} ${eq.tipo || ""}`.toLowerCase();
          if (!hay.includes(txtBusq)) return;
        }
        const sec = eq.seccion || "Sin Sección";
        const grp = eq.grupo || "Sin Grupo";
        if (!nuevoIndice[sec]) nuevoIndice[sec] = { total: 0, fallas: 0, alertasIA: 0, grupos: {} };
        if (!nuevoIndice[sec].grupos[grp]) nuevoIndice[sec].grupos[grp] = [];
        nuevoIndice[sec].grupos[grp].push(eq);
        nuevoIndice[sec].total++;
        totalItems++;
      });
    } else {
      modoHistorialActual = "CONTROLADOS";
      [...filtradosBase].reverse().forEach((r) => {
        if (txtBusq) {
          const hay = `${r.ID_Equipo || ""} ${r.Seccion || ""} ${r.Grupo || ""} ${r.Inspector || ""} ${r.Detalle_Fallas || ""} ${r.Observaciones || ""} ${r.Ubicacion || ""}`.toLowerCase();
          if (!hay.includes(txtBusq)) return;
        }
        const sec = r.Seccion || "Sin Sección";
        const grp = r.Grupo || "Sin Grupo";
        const esFalla = Object.values(r.Controles || {}).includes("Falla");
        const hayIA = !!detectarContradiccionRegistro(r);
        if (!nuevoIndice[sec]) nuevoIndice[sec] = { total: 0, fallas: 0, alertasIA: 0, grupos: {} };
        if (!nuevoIndice[sec].grupos[grp]) nuevoIndice[sec].grupos[grp] = [];
        nuevoIndice[sec].grupos[grp].push(r);
        nuevoIndice[sec].total++;
        if (esFalla) nuevoIndice[sec].fallas++;
        if (hayIA) nuevoIndice[sec].alertasIA++;
        totalItems++;
      });
    }

    indiceHistorial = nuevoIndice;
    const seccionesOrd = Object.keys(indiceHistorial).sort(ordenarNat);

    if (totalItems === 0) {
      lista.innerHTML = fEst === "PENDIENTES"
        ? '<p style="text-align:center;padding:15px;color:var(--success);font-weight:bold;">🎉 No hay pendientes para este filtro.</p>'
        : '<p class="text-muted" style="text-align:center;padding:15px;">No hay controles registrados para este filtro.</p>';
      return;
    }

    const abrirTodos = txtBusq.length > 0;

    const htmlSecciones = seccionesOrd.map((sec) => {
      const b = indiceHistorial[sec];
      const siglaS = typeof obtenerSiglaSeccion === "function" ? obtenerSiglaSeccion(sec) : "";
      const abierta = abrirTodos || !!window.histSeccionesAbiertas[sec];
      const badgeFalla = b.fallas > 0 ? `<span class="badge-vencido">🚨 ${b.fallas} Falla</span>` : "";
      const badgeIA = b.alertasIA > 0 ? `<span style="background:#f59e0b;color:#000;padding:2px 7px;border-radius:10px;font-size:10.5px;font-weight:bold;">🧠 ${b.alertasIA} Revisar</span>` : "";
      const cuerpoSec = abierta ? construirGruposSeccionHistorial(sec, abrirTodos) : "";

      return `<div class="accordion ${abierta ? "active" : ""}" data-hsec="${escHtml(sec)}">
        <div class="accordion-header" data-hact="toggle-sec" data-hsec="${escHtml(sec)}" style="flex-wrap:nowrap;">
          <div class="acc-title-wrap"><span class="acc-title-text">📍 ${escHtml(sec)} ${siglaS ? `[${escHtml(siglaS)}]` : ""} (${b.total})</span>${badgeFalla}${badgeIA}</div>
          <span class="hsec-arrow" style="font-size:11px;flex-shrink:0;">${abierta ? "▲" : "▼"}</span>
        </div>
        <div class="accordion-content" style="padding:0;" data-rendered="${abierta ? "1" : "0"}">${cuerpoSec}</div>
      </div>`;
    });

    lista.innerHTML = htmlSecciones.join("");
  }

  function vincularEventosDelegadosHistorial() {
    const lista = document.getElementById("listaBitacora");
    if (!lista || lista.dataset.delegadoV670) return;
    lista.dataset.delegadoV670 = "1";

    lista.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-hact]");
      if (!btn || !lista.contains(btn)) return;
      const act = btn.dataset.hact;

      if (act === "toggle-sec") {
        const sec = btn.dataset.hsec;
        const acc = btn.closest(".accordion");
        if (!acc) return;
        const abriendo = !acc.classList.contains("active");
        window.histSeccionesAbiertas[sec] = abriendo;
        const content = acc.querySelector(".accordion-content");
        if (abriendo && content && content.dataset.rendered !== "1") {
          content.innerHTML = construirGruposSeccionHistorial(sec, false);
          content.dataset.rendered = "1";
        }
        acc.classList.toggle("active", abriendo);
        const arr = btn.querySelector(".hsec-arrow");
        if (arr) arr.textContent = abriendo ? "▲" : "▼";
        return;
      }

      if (act === "toggle-grp") {
        const sec = btn.dataset.hsec;
        const grp = btn.dataset.hgrp;
        const sub = btn.closest(".sub-accordion");
        if (!sub) return;
        const abriendo = !sub.classList.contains("active");
        window.histGruposAbiertos[`${sec}__${grp}`] = abriendo;
        const content = sub.querySelector(".sub-accordion-content");
        if (abriendo && content && content.dataset.rendered !== "1") {
          content.innerHTML = construirTarjetasGrupoHistorial(sec, grp);
          content.dataset.rendered = "1";
        }
        sub.classList.toggle("active", abriendo);
        const arr = btn.querySelector(".hgrp-arrow");
        if (arr) arr.textContent = abriendo ? "▲" : "▼";
        return;
      }

      ev.stopPropagation();
      if (act === "ir-control") {
        if (typeof nav === "function") nav("control", document.getElementById("tabBtnControl"));
        if (typeof cargarSiguienteEquipoDirecto === "function") cargarSiguienteEquipoDirecto(btn.dataset.id);
        return;
      }
      if (act === "foto") {
        if (typeof window.verFotoEvidenciaHistorial === "function") {
          window.verFotoEvidenciaHistorial(btn.dataset.uid, btn.dataset.id, btn.dataset.fecha);
        }
        return;
      }
      if (act === "borrar") {
        if (typeof window.borrarRegistroBitacora === "function") {
          window.borrarRegistroBitacora(btn.dataset.uid, btn.dataset.id, btn.dataset.fecha);
        }
        return;
      }
      if (act === "editar") {
        abrirModalEditarHistorial(btn.dataset.uid, btn.dataset.id, btn.dataset.fecha);
      }
    });
  }

  // =========================================================================
  // 2. MODAL DE EDICIÓN + ASISTENTE DE TIPO DE FALLA (IGUAL QUE EN CONTROL)
  // =========================================================================
  function obtenerOpcionesFallaSeguras(nombreParam, nombreGrupo) {
    try {
      if (typeof obtenerOpcionesFallaParaParametro === "function") {
        const ops = obtenerOpcionesFallaParaParametro(nombreParam, nombreGrupo);
        if (Array.isArray(ops) && ops.length > 0) return ops;
      }
    } catch (e) {}
    return [
      `${nombreParam} dañado / roto`,
      `${nombreParam} faltante / incompleto`,
      `${nombreParam} obstruido o inaccesible`
    ];
  }

  function asegurarModalesEditarHistorial() {
    if (!document.getElementById("modalEditarHistorialSySO")) {
      const modal = document.createElement("div");
      modal.id = "modalEditarHistorialSySO";
      modal.className = "modal-overlay hidden";
      // No cerrar al tocar o soltar el mouse en el fondo oscuro (evita salidas accidentales al seleccionar texto)
      modal.innerHTML = `
        <div class="modal-content" style="border:2px solid var(--edit); max-width:540px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
            <h3 style="color:var(--primary);margin:0;">✏️ Editar Control Registrado</h3>
            <button type="button" class="btn-small btn-dark" onclick="cerrarModalEditarHistorialSySO()">✖</button>
          </div>
          <div id="infoMetaEditHist" style="background:var(--input-bg);border:1px solid var(--border);border-radius:8px;padding:8px 10px;font-size:12px;margin-bottom:10px;"></div>
          <div id="alertaContradiccionEditHist" class="alert-warning hidden" style="font-size:12px;"></div>
          <div id="contenedorPuntosEditHist" class="form-grid-pc" style="margin-bottom:10px;"></div>
          <div class="form-group" style="margin-bottom:10px;">
            <label style="font-size:12px;color:var(--danger);">⚠️ Detalle de Fallas (se completa al elegir el tipo de falla):</label>
            <input type="text" id="inputEditHistFallas" placeholder="Seleccione Falla en un punto arriba o escriba aquí..." style="padding:8px;font-size:13px;">
          </div>
          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12px;">📝 Observaciones / Nota:</label>
            <textarea id="inputEditHistObs" style="height:70px;padding:8px;font-size:13px;" placeholder="Observaciones del control..."></textarea>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="btnGuardarEditHist" class="btn btn-success" style="flex:2;min-width:160px;margin:0;padding:11px;" onclick="guardarEdicionHistorialSySO()">💾 Guardar Cambios</button>
            <button type="button" class="btn btn-outline" style="flex:1;min-width:100px;margin:0;padding:11px;" onclick="cerrarModalEditarHistorialSySO()">Cancelar</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    if (!document.getElementById("modalAsistenteFallaEditHist")) {
      const mFalla = document.createElement("div");
      mFalla.id = "modalAsistenteFallaEditHist";
      mFalla.className = "modal-overlay hidden";
      mFalla.style.zIndex = "2200";
      mFalla.innerHTML = `
        <div class="modal-content" style="border:3px solid var(--danger); max-width:500px;">
          <h3 style="color:var(--danger); margin-bottom:4px;">🚨 Indicar Tipo de Falla</h3>
          <p id="subtituloFallaEditHist" class="text-muted" style="font-size:12.5px; margin-bottom:12px;"></p>
          <label style="font-size:12.5px; margin-bottom:6px;">Seleccione qué falla corresponde (puede marcar una o varias):</label>
          <div id="contenedorChipsFallaEditHist" style="display:flex; flex-direction:column; gap:7px; margin-bottom:12px;"></div>
          <div class="form-group" style="margin-bottom:14px;">
            <label style="font-size:12px;">Otro detalle específico:</label>
            <input type="text" id="inputFallaCustomEditHist" placeholder="Escriba si desea agregar otro motivo...">
          </div>
          <button type="button" class="btn btn-danger" style="font-size:15px; padding:12px;" onclick="confirmarFallaEnEdicionHist()">✅ Confirmar Falla</button>
          <button type="button" class="btn btn-outline" style="margin-bottom:0; padding:11px; font-size:13.5px;" onclick="cancelarFallaEnEdicionHist()">↩️ Fue un error / Volver a OK (Cerrar)</button>
        </div>
      `;
      document.body.appendChild(mFalla);
    }
  }

  function reconstruirDetalleFallasEditHist() {
    const inpF = document.getElementById("inputEditHistFallas");
    if (!inpF) return;
    const partes = [];
    document.querySelectorAll("#contenedorPuntosEditHist .sel-edit-hist-pt").forEach((sel) => {
      const clave = sel.dataset.clave;
      const nom = sel.dataset.nombre;
      const badgeEl = document.getElementById(`motivoEditHist_${clave}`);
      if (sel.value === "Falla") {
        const mot = motivosFallaEditHist[clave] || "";
        partes.push(mot ? `${nom}: ${mot}` : nom);
        if (badgeEl) {
          badgeEl.classList.remove("hidden");
          badgeEl.innerHTML = mot
            ? `<span style="color:var(--danger);font-weight:bold;">⚠️ ${escHtml(mot)}</span> <button type="button" class="btn-small btn-s-edit" style="padding:2px 7px;font-size:10.5px;" onclick="abrirSelectorFallaEditHist('${escHtml(clave)}')">✏️ Cambiar</button>`
            : `<button type="button" class="btn-small btn-s-del" style="padding:3px 8px;font-size:11px;" onclick="abrirSelectorFallaEditHist('${escHtml(clave)}')">🚨 Elegir tipo de falla</button>`;
        }
      } else if (badgeEl) {
        badgeEl.classList.add("hidden");
        badgeEl.innerHTML = "";
      }
    });
    inpF.value = partes.join(" | ");
  }

  window.abrirSelectorFallaEditHist = function (clave) {
    if (!registroEnEdicion) return;
    asegurarModalesEditarHistorial();
    const sel = document.querySelector(`#contenedorPuntosEditHist .sel-edit-hist-pt[data-clave="${CSS.escape(clave)}"]`);
    if (!sel) return;
    const nombreParam = sel.dataset.nombre || clave;
    fallaEditActiva = { clave, nombreParam };

    const sub = document.getElementById("subtituloFallaEditHist");
    if (sub) {
      sub.innerHTML = `Equipo / Unidad: <b>${escHtml(registroEnEdicion.idEquipo)}</b> (${escHtml(registroEnEdicion.grupo || "")})<br>Punto observado: <b style="color:var(--danger);">${escHtml(nombreParam)}</b>`;
    }

    const customInp = document.getElementById("inputFallaCustomEditHist");
    if (customInp) customInp.value = "";

    const opciones = obtenerOpcionesFallaSeguras(nombreParam, registroEnEdicion.grupo || "");
    const previos = motivosFallaEditHist[clave] ? motivosFallaEditHist[clave].split(",").map((s) => s.trim()).filter(Boolean) : [];
    const extrasNoEnLista = previos.filter((p) => !opciones.includes(p));
    if (customInp && extrasNoEnLista.length > 0) customInp.value = extrasNoEnLista.join(", ");

    const cont = document.getElementById("contenedorChipsFallaEditHist");
    if (cont) {
      cont.innerHTML = "";
      opciones.slice(0, 12).forEach((op) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip-falla-opt" + (previos.includes(op) ? " selected" : "");
        btn.innerHTML = `<span>⚠️ ${escHtml(op)}</span><span>✓</span>`;
        btn.dataset.val = op;
        btn.onclick = () => btn.classList.toggle("selected");
        cont.appendChild(btn);
      });
    }

    document.getElementById("modalAsistenteFallaEditHist").classList.remove("hidden");
  };

  window.confirmarFallaEnEdicionHist = function () {
    if (!fallaEditActiva) return;
    const seleccionados = Array.from(document.querySelectorAll("#contenedorChipsFallaEditHist .chip-falla-opt.selected"))
      .map((b) => b.dataset.val);
    const customInp = document.getElementById("inputFallaCustomEditHist");
    const rawCustom = customInp ? customInp.value.trim() : "";
    if (rawCustom) {
      const txtLimpio = typeof aprenderTerminoNuevo === "function"
        ? aprenderTerminoNuevo("motivosFalla", rawCustom)
        : rawCustom;
      seleccionados.push(txtLimpio);
    }
    if (seleccionados.length === 0) {
      return alert("⚠️ Seleccione al menos una opción o escriba el motivo de la falla.");
    }
    motivosFallaEditHist[fallaEditActiva.clave] = seleccionados.join(", ");
    document.getElementById("modalAsistenteFallaEditHist").classList.add("hidden");
    fallaEditActiva = null;
    reconstruirDetalleFallasEditHist();
    actualizarAvisoContradiccionModal();
  };

  window.cancelarFallaEnEdicionHist = function () {
    if (fallaEditActiva) {
      const sel = document.querySelector(`#contenedorPuntosEditHist .sel-edit-hist-pt[data-clave="${CSS.escape(fallaEditActiva.clave)}"]`);
      if (sel) sel.value = "OK";
      delete motivosFallaEditHist[fallaEditActiva.clave];
    }
    document.getElementById("modalAsistenteFallaEditHist").classList.add("hidden");
    fallaEditActiva = null;
    reconstruirDetalleFallasEditHist();
    actualizarAvisoContradiccionModal();
  };

  function actualizarAvisoContradiccionModal() {
    const box = document.getElementById("alertaContradiccionEditHist");
    const obsEl = document.getElementById("inputEditHistObs");
    if (!box || !obsEl) return;
    const selects = document.querySelectorAll("#contenedorPuntosEditHist select");
    const tempCtrls = {};
    let i = 0;
    selects.forEach((s) => { tempCtrls[`c_${i++}`] = s.value; });
    const contra = detectarContradiccionRegistro({ Controles: tempCtrls, Observaciones: obsEl.value.trim(), Detalle_Fallas: "x" });
    if (contra) {
      box.innerHTML = `🧠 <b>Posible contradicción:</b> ${escHtml(contra)}. Si corresponde una falla, cambia el punto afectado a <b>🚨 Con Falla</b> para elegir el motivo.`;
      box.classList.remove("hidden");
    } else {
      box.classList.add("hidden");
    }
  }

  function precargarMotivosExistentes(r, paramsGrupo, clavesCtrl) {
    motivosFallaEditHist = {};
    const raw = String(r.Detalle_Fallas || "").trim();
    if (!raw) return;
    const segmentos = raw.split("|").map((s) => s.trim()).filter(Boolean);
    const totalPts = Math.max(paramsGrupo.length, clavesCtrl.length);
    for (let i = 0; i < totalPts; i++) {
      const clave = clavesCtrl[i] || `Control_${i + 1}`;
      const nom = paramsGrupo[i] || clave;
      const pref = `${nom.toLowerCase()}:`;
      const encontrado = segmentos.find((seg) => seg.toLowerCase().startsWith(pref));
      if (encontrado) {
        motivosFallaEditHist[clave] = encontrado.slice(pref.length).trim();
      }
    }
  }

  function abrirModalEditarHistorial(uid, idEquipo, fecha) {
    asegurarModalesEditarHistorial();
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const idx = db.findIndex((r) => (uid && r.uid === uid) || (r.ID_Equipo === idEquipo && r.Fecha === fecha));
    if (idx === -1) return alert("⚠️ No se encontró el registro en memoria local. Sincroniza la nube e intenta de nuevo.");

    const r = db[idx];
    if (!puedeEditarRegistro(r)) return alert("⛔ Solo los Administradores (o el inspector original en el mismo día) pueden editar este control.");
    registroEnEdicion = { uid: r.uid || "", idEquipo: r.ID_Equipo, fecha: r.Fecha, grupo: r.Grupo || "" };

    const meta = document.getElementById("infoMetaEditHist");
    if (meta) {
      meta.innerHTML = `<b>${escHtml(r.ID_Equipo)}</b> — ${escHtml(r.Seccion)} (${escHtml(r.Grupo)})<br>👷 Inspector original: <b>${escHtml(r.Inspector)}</b> | 🕒 ${escHtml(r.Fecha)}`;
    }

    const contPuntos = document.getElementById("contenedorPuntosEditHist");
    const paramsGrupo = (typeof config !== "undefined" && config.grupos && config.grupos[r.Grupo]) || [];
    const clavesCtrl = Object.keys(r.Controles || {});
    const totalPts = Math.max(paramsGrupo.length, clavesCtrl.length);
    precargarMotivosExistentes(r, paramsGrupo, clavesCtrl);

    if (contPuntos) {
      if (totalPts === 0) {
        contPuntos.innerHTML = '<p class="text-muted" style="font-size:12px;">Sin puntos específicos configurados para este grupo.</p>';
      } else {
        const htmlPts = [];
        for (let i = 0; i < totalPts; i++) {
          const clave = clavesCtrl[i] || `Control_${i + 1}`;
          const nombreP = paramsGrupo[i] || clave;
          const valActual = (r.Controles && r.Controles[clave]) || "OK";
          htmlPts.push(`
            <div class="form-group" style="margin-bottom:6px;">
              <label style="font-size:11.5px;">${escHtml(nombreP)}:</label>
              <select class="sel-edit-hist-pt" data-clave="${escHtml(clave)}" data-nombre="${escHtml(nombreP)}" style="padding:7px;font-size:13px;">
                <option value="OK" ${valActual === "OK" ? "selected" : ""}>✅ OK / Verificado</option>
                <option value="Recarga" ${valActual === "Recarga" ? "selected" : ""}>🔧 En Recarga / Taller</option>
                <option value="Falla" ${valActual === "Falla" ? "selected" : ""}>🚨 Con Falla / Pendiente</option>
              </select>
              <div id="motivoEditHist_${escHtml(clave)}" class="hidden" style="margin-top:4px;font-size:11.5px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;"></div>
            </div>
          `);
        }
        contPuntos.innerHTML = htmlPts.join("");
        contPuntos.querySelectorAll("select").forEach((s) => {
          s.addEventListener("change", function () {
            const cl = this.dataset.clave;
            if (this.value === "Falla") {
              reconstruirDetalleFallasEditHist();
              window.abrirSelectorFallaEditHist(cl);
            } else {
              delete motivosFallaEditHist[cl];
              reconstruirDetalleFallasEditHist();
            }
            actualizarAvisoContradiccionModal();
          });
        });
      }
    }

    const inpF = document.getElementById("inputEditHistFallas");
    const inpO = document.getElementById("inputEditHistObs");
    reconstruirDetalleFallasEditHist();
    if (inpF && !inpF.value && r.Detalle_Fallas) inpF.value = r.Detalle_Fallas;
    if (inpO) {
      inpO.value = r.Observaciones || "";
      inpO.oninput = actualizarAvisoContradiccionModal;
    }

    actualizarAvisoContradiccionModal();
    document.getElementById("modalEditarHistorialSySO").classList.remove("hidden");
  }

  function cerrarModalEditarHistorial() {
    registroEnEdicion = null;
    fallaEditActiva = null;
    motivosFallaEditHist = {};
    const mF = document.getElementById("modalAsistenteFallaEditHist");
    if (mF) mF.classList.add("hidden");
    const modal = document.getElementById("modalEditarHistorialSySO");
    if (modal) modal.classList.add("hidden");
  }
  window.cerrarModalEditarHistorialSySO = cerrarModalEditarHistorial;

  window.guardarEdicionHistorialSySO = async function () {
    if (!registroEnEdicion) return;
    const btn = document.getElementById("btnGuardarEditHist");
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const idx = db.findIndex((r) =>
      (registroEnEdicion.uid && r.uid === registroEnEdicion.uid) ||
      (r.ID_Equipo === registroEnEdicion.idEquipo && r.Fecha === registroEnEdicion.fecha)
    );
    if (idx === -1) return cerrarModalEditarHistorial();

    const r = db[idx];
    const nuevosControles = {};
    const fallasAuto = [];
    let hayFalla = false;
    let hayRecarga = false;
    let claveFallaSinMotivo = null;

    document.querySelectorAll("#contenedorPuntosEditHist .sel-edit-hist-pt").forEach((sel) => {
      const clave = sel.dataset.clave;
      const nom = sel.dataset.nombre;
      const val = sel.value;
      nuevosControles[clave] = val;
      if (val === "Falla") {
        hayFalla = true;
        if (!motivosFallaEditHist[clave] && !claveFallaSinMotivo) claveFallaSinMotivo = clave;
        fallasAuto.push(motivosFallaEditHist[clave] ? `${nom}: ${motivosFallaEditHist[clave]}` : nom);
      }
      if (val === "Recarga") hayRecarga = true;
    });

    const inpF = document.getElementById("inputEditHistFallas");
    const inpO = document.getElementById("inputEditHistObs");
    let detalleFallas = inpF ? inpF.value.trim().replace(/;/g, ",") : "";
    let obs = inpO ? inpO.value.trim().replace(/;/g, ",").replace(/(\r\n|\n|\r)/gm, " ") : "";

    if (hayFalla && claveFallaSinMotivo && !detalleFallas) {
      window.abrirSelectorFallaEditHist(claveFallaSinMotivo);
      return;
    }
    if (hayFalla && !detalleFallas) detalleFallas = fallasAuto.join(" | ");
    if (!hayFalla) detalleFallas = "";
    if (hayRecarga && !obs.includes("[EN RECARGA]")) obs = (obs ? obs + " " : "") + "[EN RECARGA]";
    if (!hayRecarga && obs.includes("[EN RECARGA]")) obs = obs.replace(/\[EN RECARGA(\s*\/\s*TALLER)?\]/g, "").trim();

    const u = usuarioActivo();
    const reloj = typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar() : { fechaHora: new Date().toLocaleString(), soloFecha: "" };
    if (!r.uid && typeof generarClaveUnicaInspeccion === "function") r.uid = generarClaveUnicaInspeccion(r);
    if (!r.uid) r.uid = `INSP_${Date.now()}_${String(r.ID_Equipo || "EQ").replace(/[^A-Za-z0-9_-]/g, "")}`;

    r.Controles = nuevosControles;
    r.Detalle_Fallas = detalleFallas;
    r.Observaciones = obs;
    r.EditadoPor = u ? u.nombre : "Admin";
    r.EditadoFecha = reloj.fechaHora;
    r.synced = false;

    guardadoRecienteTS = Date.now();
    if (btn) { btn.disabled = true; btn.innerText = "⏳ Guardando..."; }

    try {
      const putRes = await fetch(`${FB_URL}/syso_inspections/${encodeURIComponent(r.uid)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r)
      });
      if (putRes.ok) r.synced = true;
    } catch (e) {}

    db[idx] = r;
    if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(DB_KEY, JSON.stringify(db));
    else localStorage.setItem(DB_KEY, JSON.stringify(db));

    const regsEquipo = db.filter((x) => x.ID_Equipo === r.ID_Equipo).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const ultimoReg = regsEquipo[regsEquipo.length - 1];
    if (ultimoReg && typeof config !== "undefined" && config) {
      const ultVals = Object.values(ultimoReg.Controles || {});
      const ultFalla = ultVals.includes("Falla");
      const ultRec = ultVals.includes("Recarga") || String(ultimoReg.Observaciones || "").includes("[EN RECARGA]");
      if (!config.fallas) config.fallas = {};
      if (!config.enRecarga) config.enRecarga = {};
      if (ultFalla) config.fallas[r.ID_Equipo] = ultimoReg.Detalle_Fallas || "Falla registrada";
      else delete config.fallas[r.ID_Equipo];
      if (ultRec) config.enRecarga[r.ID_Equipo] = reloj.soloFecha || "En Recarga";
      else delete config.enRecarga[r.ID_Equipo];

      if (!config.telemetria) config.telemetria = {};
      config.telemetria.registrosEditados = (config.telemetria.registrosEditados || 0) + 1;

      if (typeof parchearSubnodoConfigNube === "function") {
        await parchearSubnodoConfigNube("fallas", { [r.ID_Equipo]: ultFalla ? config.fallas[r.ID_Equipo] : null });
        await parchearSubnodoConfigNube("enRecarga", { [r.ID_Equipo]: ultRec ? config.enRecarga[r.ID_Equipo] : null });
        await parchearSubnodoConfigNube("telemetria", config.telemetria);
      }
    }

    if (btn) { btn.disabled = false; btn.innerText = "💾 Guardar Cambios"; }
    cerrarModalEditarHistorial();
    renderHistorialAgrupadoV670();
    evaluarVigilanciaAutonoma(false);
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado(`✅ Control de ${r.ID_Equipo} actualizado`);
  };

  // =========================================================================
  // 3. ACCIONES DIRECTAS DE SALTO Y DELEGACIÓN DESDE EL CEREBRO IA (V6.70)
  // =========================================================================
  window.irDirectoAEquipoIA = function (idEquipo, modo = "EDITAR_EQ") {
    if (!idEquipo || typeof config === "undefined" || !config.equipos || !config.equipos[idEquipo]) {
      return alert(`⚠️ No se encontró el equipo ${idEquipo} en el inventario.`);
    }
    const eq = config.equipos[idEquipo];
    if (modo === "CONTROL") {
      if (typeof nav === "function") nav("control", document.getElementById("tabBtnControl"));
      setTimeout(() => {
        if (typeof cargarSiguienteEquipoDirecto === "function") cargarSiguienteEquipoDirecto(idEquipo);
        else if (typeof procesarEscaneo === "function") procesarEscaneo(idEquipo);
      }, 150);
      return;
    }

    // Abrir módulo Equipos, desplegar la Sección y Grupo exactos y abrir el formulario de edición
    window.seccionesAbiertasInventario = window.seccionesAbiertasInventario || {};
    window.gruposAbiertosInventario = window.gruposAbiertosInventario || {};
    window.seccionesAbiertasInventario[eq.seccion] = true;
    window.gruposAbiertosInventario[`${eq.seccion}__${eq.grupo}`] = true;

    if (typeof nav === "function") nav("equipos", document.getElementById("tabBtnEquipos"));
    setTimeout(() => {
      if (typeof window.renderListas === "function") window.renderListas(true);
      if (modo === "EDITAR_EQ" && typeof cargarEdicionQR === "function") {
        cargarEdicionQR(idEquipo);
        setTimeout(() => {
          const inpUbi = document.getElementById("qrUbicacion");
          if (inpUbi && (!eq.ubicacion || eq.ubicacion === "S/D" || eq.ubicacion === "Pendiente en terreno")) {
            inpUbi.focus();
            inpUbi.style.border = "2px solid #dc3545";
            setTimeout(() => { inpUbi.style.border = ""; }, 4000);
          }
        }, 280);
      } else {
        const card = document.querySelector(`[data-eq-card="${CSS.escape(idEquipo)}"]`);
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "center" });
          card.style.background = "rgba(255,193,7,0.22)";
          setTimeout(() => { card.style.background = ""; }, 3500);
        }
      }
    }, 180);
  };

  window.irDirectoAHistorialIA = function (idEquipo, uid = "", fecha = "", abrirEditor = true) {
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    let reg = db.find((r) => (uid && r.uid === uid) || (r.ID_Equipo === idEquipo && (!fecha || r.Fecha === fecha)));
    if (!reg) {
      const listaEq = db.filter((r) => r.ID_Equipo === idEquipo).sort((a, b) => (b.ts || 0) - (a.ts || 0));
      reg = listaEq[0] || null;
    }

    if (reg) {
      window.histSeccionesAbiertas[reg.Seccion] = true;
      window.histGruposAbiertos[`${reg.Seccion}__${reg.Grupo}`] = true;
    }
    if (typeof nav === "function") nav("historial", document.getElementById("tabBtnHistorial"));
    setTimeout(() => {
      const inp = obtenerInputBuscadorHistorial();
      if (inp && idEquipo) inp.value = idEquipo;
      renderHistorialAgrupadoV670();
      if (abrirEditor && reg) {
        setTimeout(() => abrirModalEditarHistorial(reg.uid || "", reg.ID_Equipo, reg.Fecha), 220);
      }
    }, 180);
  };

  window.irDirectoAUsuarioIA = function (nombreUsuario) {
    if (typeof config === "undefined" || !Array.isArray(config.usuarios)) return;
    const u = config.usuarios.find((x) => x.nombre === nombreUsuario);
    if (!u) return;
    const lU = document.getElementById("listaUsuarios");
    const acc = lU ? lU.closest(".accordion") : null;
    if (acc) acc.classList.add("active");
    if (typeof cargarEdicionUsu === "function") {
      cargarEdicionUsu(u.id);
      setTimeout(() => {
        const pinEl = document.getElementById("nuevoUsuPin");
        if (pinEl) pinEl.focus();
      }, 200);
    }
  };

  window.delegarHallazgoIA = function (claveAccion, canal) {
    const info = mapaAccionesIA[claveAccion];
    if (!info) return;
    const mensaje = info.mensajeDelegacion || info.texto || "";

    if (canal === "COPIAR") {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(mensaje)
          .then(() => {
            if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("📋 Lista copiada para pasar al encargado");
            else alert("✅ Lista copiada.");
          })
          .catch(() => prompt("Copia este mensaje:", mensaje));
      } else {
        prompt("Copia este mensaje:", mensaje);
      }
      return;
    }

    if (canal === "WHATSAPP") {
      const url = `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
      window.open(url, "_blank");
      return;
    }

    if (canal === "AVISO") {
      if (typeof window.abrirModalNotificacionesSySO !== "function") {
        return alert("⚠️ El módulo de Avisos (avisos-syso.js) no está cargado. Puedes usar WhatsApp o Copiar.");
      }
      window.abrirModalNotificacionesSySO();
      setTimeout(() => {
        const det = document.getElementById("detailsNuevoAvisoSySO");
        if (det) det.open = true;
        const catEl = document.getElementById("avisoCatInput");
        if (catEl) catEl.value = "AVISO";
        const secEl = document.getElementById("avisoSecInput");
        if (secEl && info.seccionUnica) secEl.value = info.seccionUnica;
        const grpEl = document.getElementById("avisoGrpInput");
        if (grpEl && info.grupoUnico) grpEl.value = info.grupoUnico;
        const titEl = document.getElementById("avisoTituloInput");
        if (titEl) titEl.value = (info.tituloAviso || "Corrección pendiente SySO").slice(0, 88);
        const cueEl = document.getElementById("avisoCuerpoInput");
        if (cueEl) {
          cueEl.value = mensaje;
          cueEl.focus();
        }
      }, 250);
    }
  };

  function armarTextoListaEquipos(titulo, items) {
    const porSec = {};
    items.forEach((it) => {
      const s = it.seccion || "Sin Sección";
      if (!porSec[s]) porSec[s] = [];
      porSec[s].push(it);
    });
    const lineas = [`*${titulo}*`, ""];
    Object.keys(porSec).sort(ordenarNat).forEach((sec) => {
      lineas.push(`📍 *${sec}:*`);
      porSec[sec].forEach((it) => {
        const extra = it.detalle ? ` — ${it.detalle}` : "";
        const ubi = it.ubicacion && it.ubicacion !== "S/D" && it.ubicacion !== "Pendiente en terreno" ? ` (Ubic: ${it.ubicacion})` : "";
        lineas.push(`• *${it.id}* [${it.grupo || ""}]${ubi}${extra}`);
      });
      lineas.push("");
    });
    lineas.push("Por favor actualizar o verificar desde la app Gestión SySO.");
    return lineas.join("\n");
  }

  function registrarAccionDelegacion(clave, tituloAviso, items, mensajeDirecto = "") {
    const secs = [...new Set((items || []).map((x) => x.seccion).filter(Boolean))];
    const grps = [...new Set((items || []).map((x) => x.grupo).filter(Boolean))];
    mapaAccionesIA[clave] = {
      tituloAviso,
      seccionUnica: secs.length === 1 ? secs[0] : "ALL",
      grupoUnico: grps.length === 1 ? grps[0] : "ALL",
      mensajeDelegacion: mensajeDirecto || armarTextoListaEquipos(tituloAviso, items || [])
    };
  }

  function extraerEquiposMencionadosEnTexto(texto) {
    if (!texto || typeof config === "undefined" || !config.equipos) return [];
    const encontrados = [];
    const upper = String(texto).toUpperCase();
    Object.keys(config.equipos).forEach((id) => {
      if (id.length >= 4 && upper.includes(id.toUpperCase())) encontrados.push(id);
    });
    return encontrados.sort(ordenarNat);
  }

  // =========================================================================
  // 4. CEREBRO IA UNIFICADO + VIGILANCIA AUTÓNOMA + APRENDIZAJE REAL (V6.70)
  // =========================================================================
  function obtenerLlaveGeminiSeguraV670() {
    try {
      if (typeof obtenerLlaveGeminiDesencriptada === "function") {
        const k = obtenerLlaveGeminiDesencriptada();
        if (k && k.length > 15) return k;
      }
    } catch (e) {}
    try {
      const obf = (typeof config !== "undefined" && config && config.iaConfig && config.iaConfig.apiKeyObf)
        || localStorage.getItem("SySO_Gemini_Key_Backup_Obf")
        || "";
      if (obf) return atob(obf).split("").reverse().join("");
    } catch (e) {}
    return "";
  }

  function pilotoAutomaticoActivo() {
    return localStorage.getItem(AUTO_ON_KEY) !== "false";
  }

  function parseColorRGBA(str) {
    if (!str) return null;
    const m = String(str).match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    return { r: parseFloat(m[1]), g: parseFloat(m[2]), b: parseFloat(m[3]), a: m[4] === undefined ? 1 : parseFloat(m[4]) };
  }

  function luminanciaRelativaRGB(c) {
    const ch = [c.r, c.g, c.b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }

  function obtenerFondoEfectivoRGB(el) {
    let cur = el;
    for (let depth = 0; depth < 8 && cur && cur.nodeType === 1; depth++) {
      const bg = parseColorRGBA(window.getComputedStyle(cur).backgroundColor);
      if (bg && bg.a >= 0.65) return bg;
      cur = cur.parentElement;
    }
    return document.body.classList.contains("dark-mode") ? { r: 11, g: 15, b: 25, a: 1 } : { r: 238, g: 242, b: 246, a: 1 };
  }

  function calcularContrasteElementoDOM(el, styleObj) {
    try {
      const fg = parseColorRGBA((styleObj || window.getComputedStyle(el)).color);
      if (!fg || fg.a < 0.5) return null;
      const bg = obtenerFondoEfectivoRGB(el);
      const l1 = luminanciaRelativaRGB(fg);
      const l2 = luminanciaRelativaRGB(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    } catch (e) {
      return null;
    }
  }

  window.ejecutarRadiografiaMargenesDOM = function () {
    const anchoVentana = window.innerWidth;
    const altoVentana = window.innerHeight;
    const hallazgosMargen = [];
    const hallazgosDiseno = [];

    const scrollHorizontalPx = Math.max(0, Math.round(document.documentElement.scrollWidth - anchoVentana));
    if (scrollHorizontalPx > 2) {
      hallazgosMargen.push(`Desborde horizontal global (+${scrollHorizontalPx}px en ${anchoVentana}x${altoVentana})`);
    }

    const vistaActiva = document.querySelector(".view.active");
    const nombreVista = vistaActiva ? vistaActiva.id.replace("view-", "") : "general";

    // Incluir botones Y enlaces con estilo de botón (ej. tel: y WhatsApp), inputs, selects y cabeceras
    const els = document.querySelectorAll(
      ".header button, .view.active .card, .view.active button, .view.active a.btn-small, .view.active a.btn, .view.active select, .view.active input, .view.active .accordion-header, .view.active .sub-grupo-header"
    );
    let revisados = 0;

    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (el.closest(".hidden")) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      revisados++;
      const nom = (el.innerText || el.placeholder || el.id || el.tagName).replace(/\s+/g, " ").trim().slice(0, 38);

      // 1. Cortes de borde derecho/izquierdo de pantalla
      if (rect.right > anchoVentana + 2) {
        hallazgosMargen.push(`[${nombreVista}] Corte borde derecho (+${Math.round(rect.right - anchoVentana)}px): "${nom}"`);
      } else if (rect.left < -2) {
        hallazgosMargen.push(`[${nombreVista}] Desborde izquierdo (${Math.round(rect.left)}px): "${nom}"`);
      }

      // 2. Desborde respecto a la tarjeta padre (.card)
      const cardPadre = el.closest(".card");
      if (cardPadre && el !== cardPadre) {
        const rc = cardPadre.getBoundingClientRect();
        if (rc.width > 0 && rect.right > rc.right + 3) {
          hallazgosMargen.push(`[${nombreVista}] Supera margen de tarjeta (+${Math.round(rect.right - rc.right)}px): "${nom}"`);
        }
      }

      // 3. Texto recortado o botón excesivamente comprimido en 3+ líneas
      const st = window.getComputedStyle(el);
      const esBotonOEnlace = el.tagName === "BUTTON" || el.tagName === "A";
      if ((esBotonOEnlace || el.tagName === "SELECT") && st.overflowX === "hidden" && el.scrollWidth > el.clientWidth + 6) {
        hallazgosDiseno.push(`[${nombreVista}] Texto recortado en ${el.tagName}: "${nom}"`);
      }
      if (esBotonOEnlace && (el.classList.contains("btn-small") || el.classList.contains("btn"))) {
        const lh = parseFloat(st.lineHeight) || (parseFloat(st.fontSize) * 1.3) || 18;
        const padV = (parseFloat(st.paddingTop) || 0) + (parseFloat(st.paddingBottom) || 0);
        const lineasEst = (rect.height - padV) / lh;
        if (lineasEst > 2.75 && nom.length > 6) {
          hallazgosDiseno.push(`[${nombreVista}] Botón muy comprimido (${Math.round(lineasEst)} líneas): "${nom}"`);
        }
      }

      // 3b. Botón demasiado pequeño para tocar con el dedo en celular
      if (anchoVentana <= 560 && esBotonOEnlace && (el.classList.contains("btn-small") || el.classList.contains("btn"))) {
        if ((rect.height < 25 || rect.width < 25) && nom.length > 1) {
          hallazgosDiseno.push(`[${nombreVista}] Botón muy pequeño en móvil (${Math.round(rect.width)}x${Math.round(rect.height)}px): "${nom}"`);
        }
      }

      // 3c. Contraste de color bajo (Modo Día / Modo Noche) en botones y cabeceras
      if (esBotonOEnlace || el.classList.contains("accordion-header") || el.classList.contains("sub-grupo-header")) {
        const ratio = calcularContrasteElementoDOM(el, st);
        if (ratio !== null && ratio < 2.6 && nom.length > 2) {
          hallazgosDiseno.push(`[${nombreVista}] Bajo contraste (${ratio.toFixed(1)}:1, difícil de leer): "${nom}"`);
        }
      }
    }

    // 4. Botones encimados o con alturas desiguales en una misma fila horizontal
    const contenedoresBotones = document.querySelectorAll(".header-actions, .view.active .action-btns, .view.active .card > div, .view.active .accordion-content > div");
    contenedoresBotones.forEach((barra) => {
      if (barra.closest(".hidden")) return;
      const stB = window.getComputedStyle(barra);
      if (stB.display !== "flex" && stB.display !== "grid") return;
      const hijos = Array.from(barra.children).filter((b) => {
        if (b.tagName !== "BUTTON" && b.tagName !== "A") return false;
        const r = b.getBoundingClientRect();
        return r.width > 10 && r.height > 10;
      });
      if (hijos.length < 2) return;

      for (let i = 0; i < hijos.length; i++) {
        for (let j = i + 1; j < hijos.length; j++) {
          const a = hijos[i].getBoundingClientRect();
          const b = hijos[j].getBoundingClientRect();
          const na = (hijos[i].innerText || "Botón").replace(/\s+/g, " ").trim().slice(0, 24);
          const nb = (hijos[j].innerText || "Botón").replace(/\s+/g, " ").trim().slice(0, 24);

          const solapa = !(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1);
          if (solapa) {
            hallazgosMargen.push(`[${nombreVista}] Botones encimados: "${na}" y "${nb}"`);
          } else if (Math.abs(a.top - b.top) <= 8 && Math.abs(a.height - b.height) > 10) {
            hallazgosDiseno.push(`[${nombreVista}] Botones paralelos con altura desigual (${Math.round(a.height)}px vs ${Math.round(b.height)}px): "${na}" / "${nb}"`);
          }
        }
      }
    });

    // 5. Auditoría de simetría en listas de filas (Contactos, Usuarios, Secciones, Grupos, Equipos)
    const listasCont = document.querySelectorAll(
      ".view.active #boxContactosLecturaAjustes, .view.active #listaUsuarios, .view.active #listaSecciones, .view.active #listaGrupos, .view.active .sub-accordion.active .sub-accordion-content"
    );
    listasCont.forEach((cont) => {
      if (cont.closest(".hidden")) return;
      const rCont = cont.getBoundingClientRect();
      if (rCont.width === 0 || rCont.height === 0) return;

      const filas = Array.from(cont.children).filter((ch) => {
        const r = ch.getBoundingClientRect();
        return r.width > 50 && r.height > 16 && ch.querySelector("a.btn-small, button.btn-small");
      });
      if (filas.length < 2) return;

      const filasEnLinea = [];
      const filasQuebradas = [];
      const anchosUnicoBoton = [];

      filas.slice(0, 20).forEach((fila) => {
        const btns = Array.from(fila.querySelectorAll(":scope > a.btn-small, :scope > button.btn-small, :scope > .action-btns > a.btn-small, :scope > .action-btns > button.btn-small"))
          .filter((b) => b.getBoundingClientRect().width > 10);
        const lblEl = fila.querySelector(":scope > span, :scope > div:first-child");
        if (!lblEl || btns.length === 0) return;
        const rLbl = lblEl.getBoundingClientRect();
        const rBtn = btns[0].getBoundingClientRect();
        const nomFila = (lblEl.innerText || "").replace(/\s+/g, " ").trim().slice(0, 32);
        const nomBtn = (btns[0].innerText || "").replace(/\s+/g, " ").trim().slice(0, 26);

        if (rBtn.top > rLbl.bottom - 3) {
          filasQuebradas.push({ nomFila, nomBtn });
        } else {
          filasEnLinea.push({ nomFila, nomBtn });
          if (btns.length === 1) {
            anchosUnicoBoton.push({ w: Math.round(rBtn.width), left: Math.round(rBtn.left), nomBtn });
          }
        }
      });

      // Si algunas filas quedan en 1 línea y otra salta el botón abajo (caso Hospital / Urgencias)
      if (filasEnLinea.length > 0 && filasQuebradas.length > 0) {
        const ej = filasQuebradas[0];
        hallazgosDiseno.push(`[${nombreVista}] Desalineación de fila (botón bajó a otra línea): "${ej.nomFila}" -> "${ej.nomBtn}"`);
      }

      // Si botones equivalentes de una columna tienen anchos distintos (> 10px diferencia)
      if (anchosUnicoBoton.length >= 2) {
        const ws = anchosUnicoBoton.map((x) => x.w);
        const minW = Math.min(...ws);
        const maxW = Math.max(...ws);
        if (maxW - minW > 10) {
          hallazgosDiseno.push(`[${nombreVista}] Botones con tamaños desparejos en lista (${minW}px a ${maxW}px, ej. "${anchosUnicoBoton[0].nomBtn}")`);
        }
      }
    });

    const margenesUnicos = [...new Set(hallazgosMargen)].slice(0, 10);
    const disenosUnicos = [...new Set(hallazgosDiseno)].slice(0, 10);
    const todosUnicos = [...new Set(margenesUnicos.concat(disenosUnicos))].slice(0, 15);
    anomaliasMargenPorVista[nombreVista] = todosUnicos;

    return {
      pantalla: `${anchoVentana}x${altoVentana}px`,
      vistaActiva: nombreVista,
      elementosRevisados: revisados,
      problemasMargen: margenesUnicos,
      problemasDiseno: disenosUnicos,
      problemas: todosUnicos
    };
  };

  // =========================================================================
  // 4B. SENSORES GLOBALES EN TODOS LOS USUARIOS (MÁRGENES, TRABAS, ERRORES, SALIDAS)
  // =========================================================================
  function hashCortoSensor(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return "EVT_" + (h >>> 0).toString(36);
  }

  function obtenerInfoDispositivoSensor() {
    const ua = navigator.userAgent || "";
    let os = "PC";
    if (/Android/i.test(ua)) os = "Android";
    else if (/iPhone|iPad|iPod/i.test(ua)) os = "iPhone/iOS";
    else if (/Windows/i.test(ua)) os = "PC Windows";
    else if (/Mac/i.test(ua)) os = "Mac";
    const modo = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone
      ? "App"
      : "Web";
    return {
      os,
      modo,
      pantalla: `${window.innerWidth}x${window.innerHeight}px`,
      etiqueta: `${os} (${modo}) ${window.innerWidth}x${window.innerHeight}px`
    };
  }

  function obtenerNombreVistaActiva() {
    const v = document.querySelector(".view.active");
    return v ? v.id.replace("view-", "") : "inicio";
  }

  function obtenerNombreUsuarioSensor() {
    const u = usuarioActivo();
    if (u && u.nombre) return u.nombre;
    return localStorage.getItem("SySO_LastDeviceUser") || "Sin sesión";
  }

  function enviarEventoSensorANube(tipo, modulo, detalle, claveExtra = "", usarKeepalive = false, extraCampos = null) {
    try {
      const usuario = obtenerNombreUsuarioSensor();
      const disp = obtenerInfoDispositivoSensor();
      const detalleLimpio = String(detalle || "").replace(/\s+/g, " ").trim().slice(0, 220);
      if (!detalleLimpio) return;

      const firmaKey = hashCortoSensor(`${usuario}|${tipo}|${modulo}|${claveExtra || detalleLimpio.slice(0, 80)}`);
      const ahora = Date.now();

      // Antispam: máximo 1 envío cada 45s por mismo evento y máximo 8 envíos cada 5 min
      const prev = enviosSensorLocal[firmaKey];
      if (prev && (ahora - prev.ts) < 45000 && !usarKeepalive) {
        prev.veces = (prev.veces || 1) + 1;
        return;
      }
      ventanaEnviosSensor = ventanaEnviosSensor.filter((t) => (ahora - t) < 5 * 60 * 1000);
      if (ventanaEnviosSensor.length >= 8 && !usarKeepalive) return;
      ventanaEnviosSensor.push(ahora);

      const veces = (prev ? prev.veces : 0) + 1;
      enviosSensorLocal[firmaKey] = { ts: ahora, veces };

      const fechaStr = typeof obtenerFechaHoraEstandar === "function"
        ? obtenerFechaHoraEstandar().fechaHora
        : new Date().toLocaleString();

      const payload = {
        id: firmaKey,
        tipo,
        modulo: String(modulo || obtenerNombreVistaActiva()),
        detalle: detalleLimpio,
        usuario,
        rol: (usuarioActivo() && usuarioActivo().rol) || "Sin sesión",
        dispositivo: disp.etiqueta,
        pantalla: disp.pantalla,
        version: (window.SYSO_APP_VERSION || "V6.75"),
        veces,
        fecha: fechaStr,
        ts: ahora,
        ...(extraCampos && typeof extraCampos === "object" ? extraCampos : {})
      };

      fetch(`${FB_URL}/syso_master_config/sensoresPlanta/${encodeURIComponent(firmaKey)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: !!usarKeepalive
      }).catch(() => {});

      if (typeof config !== "undefined" && config) {
        if (!config.sensoresPlanta || typeof config.sensoresPlanta !== "object") config.sensoresPlanta = {};
        config.sensoresPlanta[firmaKey] = payload;
      }
      // Reflejar inmediatamente en la sesión local si es Jack Wiens
      if (esCreadorSeguro()) {
        const idx = sensoresPlantaNube.findIndex((x) => x.id === firmaKey);
        if (idx >= 0) sensoresPlantaNube[idx] = payload;
        else sensoresPlantaNube.unshift(payload);
      }
    } catch (e) {}
  }

  function detectarTrabajoSinGuardarEnCurso() {
    if ((Date.now() - guardadoRecienteTS) < 4000) return null;

    // 1. Editor de Historial abierto
    const modHist = document.getElementById("modalEditarHistorialSySO");
    if (modHist && !modHist.classList.contains("hidden") && registroEnEdicion) {
      return {
        modulo: "historial",
        contexto: `Editando control de ${registroEnEdicion.idEquipo} sin guardar`,
        clave: `edit_hist_${registroEnEdicion.idEquipo}`
      };
    }

    // 2. Control de equipo abierto con datos ingresados o equipo cargado
    const vistaCtrl = document.getElementById("view-control");
    const idEqEl = document.getElementById("idEquipo");
    const zonaInf = document.getElementById("zonaInferiorControl");
    if (vistaCtrl && vistaCtrl.classList.contains("active") && idEqEl && idEqEl.value && zonaInf && !zonaInf.classList.contains("hidden")) {
      const obs = (document.getElementById("observaciones") && document.getElementById("observaciones").value.trim()) || "";
      const tieneFoto = typeof fotoActualBase64 !== "undefined" && !!fotoActualBase64;
      const hayFallaMarcada = !!document.querySelector('#view-control select[id^="dynChk_"] option:checked[value="Falla"]');
      if (obs || tieneFoto || hayFallaMarcada) {
        return {
          modulo: "control",
          contexto: `Control de ${idEqEl.value} abierto con datos/foto sin guardar`,
          clave: `ctrl_${idEqEl.value}`
        };
      }
    }

    // 3. Formulario de Alta/Edición de Equipo abierto con campos llenos
    const accAlta = document.getElementById("accFormAltaQR");
    if (accAlta && accAlta.classList.contains("active")) {
      const ubi = (document.getElementById("qrUbicacion") && document.getElementById("qrUbicacion").value.trim()) || "";
      const tip = (document.getElementById("qrTipo") && document.getElementById("qrTipo").value.trim()) || "";
      if (ubi || tip) {
        return {
          modulo: "equipos",
          contexto: `Formulario de registro/edición de equipo con datos sin guardar`,
          clave: "alta_eq"
        };
      }
    }

    // 4. Redactor de Aviso abierto con texto
    const detAv = document.getElementById("detailsNuevoAvisoSySO");
    const modAv = document.getElementById("modalNotificacionesSySO");
    if (modAv && !modAv.classList.contains("hidden") && detAv && detAv.open) {
      const tAv = (document.getElementById("avisoTituloInput") && document.getElementById("avisoTituloInput").value.trim()) || "";
      const cAv = (document.getElementById("avisoCuerpoInput") && document.getElementById("avisoCuerpoInput").value.trim()) || "";
      if (tAv || cAv) {
        return {
          modulo: "avisos",
          contexto: `Redacción de aviso "${tAv.slice(0, 30)}" sin enviar`,
          clave: "aviso_draft"
        };
      }
    }
    return null;
  }

  function ejecutarSensorMargenesTodos(vistaNombre) {
    try {
      const u = usuarioActivo();
      if (!u) return;
      const rad = window.ejecutarRadiografiaMargenesDOM();
      const mod = vistaNombre || (rad && rad.vistaActiva) || obtenerNombreVistaActiva();
      if (rad && Array.isArray(rad.problemasMargen) && rad.problemasMargen.length > 0) {
        enviarEventoSensorANube(
          "MARGEN_UX",
          mod,
          rad.problemasMargen.slice(0, 3).join(" | "),
          `margen_${mod}_${rad.pantalla}`
        );
      }
      if (rad && Array.isArray(rad.problemasDiseno) && rad.problemasDiseno.length > 0) {
        enviarEventoSensorANube(
          "DISENO_UX",
          mod,
          rad.problemasDiseno.slice(0, 3).join(" | "),
          `diseno_${mod}_${rad.pantalla}_${rad.problemasDiseno[0].slice(0, 35)}`
        );
      }
      const huboHallazgoGeom = !!(rad && rad.problemas && rad.problemas.length > 0);
      programarOjoVisualAutonomoSilencioso(mod, huboHallazgoGeom ? rad.problemas.slice(0, 3) : []);
    } catch (e) {}
  }

  function instalarSensoresGlobalesPlanta() {
    if (sensoresInstalados) return;
    sensoresInstalados = true;

    // 0. Recuperar salida inesperada pendiente de la sesión anterior (si la app se cerró de golpe)
    try {
      const pendRaw = localStorage.getItem(SENSOR_PENDING_EXIT_KEY);
      if (pendRaw) {
        localStorage.removeItem(SENSOR_PENDING_EXIT_KEY);
        const pend = JSON.parse(pendRaw);
        if (pend && pend.ts && (Date.now() - pend.ts) < 24 * 60 * 60 * 1000) {
          enviarEventoSensorANube("SALIDA_INESPERADA", pend.modulo, pend.detalle, pend.clave);
        }
      }
    } catch (e) {}

    // 1. Sensor de Errores JS y Promesas no controladas
    window.addEventListener("error", (ev) => {
      try {
        const msg = String((ev && ev.message) || "").trim();
        if (!msg || msg === "Script error.") return;
        const src = ev.filename ? String(ev.filename).split("/").pop() : "app";
        const lin = ev.lineno ? `:${ev.lineno}` : "";
        enviarEventoSensorANube("ERROR_JS", obtenerNombreVistaActiva(), `${msg} (${src}${lin})`, msg.slice(0, 60));
      } catch (e) {}
    });

    window.addEventListener("unhandledrejection", (ev) => {
      try {
        const r = ev && ev.reason;
        const msg = String((r && r.message) || r || "").trim();
        if (!msg || /AbortError|The user aborted|Failed to fetch|NetworkError/i.test(msg)) return;
        enviarEventoSensorANube("ERROR_JS", obtenerNombreVistaActiva(), `Promesa fallida: ${msg}`, msg.slice(0, 60));
      } catch (e) {}
    });

    // 2. Sensor de Trabas / Clics Lentos (> 650 ms para responder)
    document.addEventListener("click", (ev) => {
      try {
        if (!usuarioActivo()) return;
        const target = ev.target && ev.target.closest ? ev.target.closest("button, .accordion-header, .sub-grupo-header, .tab-btn") : null;
        if (!target) return;
        const t0 = performance.now();
        const etiqueta = (target.innerText || target.id || target.tagName).replace(/\s+/g, " ").trim().slice(0, 36);
        const vista = obtenerNombreVistaActiva();

        // Detector de frustración ("rage clicks"): 4+ toques seguidos en el mismo botón en < 2.5s
        const ahoraClick = Date.now();
        const claveClick = `${vista}|${etiqueta}`;
        if (ultimoClicFrustracion.clave === claveClick) {
          ultimoClicFrustracion.tsList = ultimoClicFrustracion.tsList.filter((t) => (ahoraClick - t) < 2500);
          ultimoClicFrustracion.tsList.push(ahoraClick);
        } else {
          ultimoClicFrustracion = { clave: claveClick, tsList: [ahoraClick] };
        }
        if (ultimoClicFrustracion.tsList.length >= 4 && !/increment|sumar|agregar/i.test(etiqueta)) {
          ultimoClicFrustracion.tsList = [];
          enviarEventoSensorANube(
            "FRUSTRACION_UX",
            vista,
            `Tocó repetidamente "${etiqueta}" (4+ veces en 2.5s) — posible traba o confusión de uso`,
            `rage_${vista}_${etiqueta}`
          );
        }

        requestAnimationFrame(() => {
          const dt = Math.round(performance.now() - t0);
          if (dt > 650) {
            enviarEventoSensorANube(
              "TRABA_UI",
              vista,
              `Botón "${etiqueta}" tardó ${dt} ms en responder`,
              `click_${vista}_${etiqueta}`
            );
          }
        });
      } catch (e) {}
    }, { passive: true });

    // 3. Sensor de Congelamientos del hilo principal (latido cada 4s solo con pantalla visible)
    ultimoLatidoVisibleTS = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        ultimoLatidoVisibleTS = Date.now();
      } else {
        const trabajo = detectarTrabajoSinGuardarEnCurso();
        if (trabajo && usuarioActivo()) {
          try {
            localStorage.setItem(SENSOR_PENDING_EXIT_KEY, JSON.stringify({
              modulo: trabajo.modulo,
              detalle: `App minimizada/cerrada con trabajo pendiente: ${trabajo.contexto}`,
              clave: `hide_${trabajo.clave}`,
              ts: Date.now()
            }));
          } catch (e) {}
        }
      }
    });

    setInterval(() => {
      if (document.visibilityState !== "visible") {
        ultimoLatidoVisibleTS = Date.now();
        return;
      }
      const ahora = Date.now();
      const demora = ahora - ultimoLatidoVisibleTS;
      ultimoLatidoVisibleTS = ahora;
      if (demora > 6500 && usuarioActivo()) {
        const congeladoSeg = ((demora - 4000) / 1000).toFixed(1);
        enviarEventoSensorANube(
          "TRABA_UI",
          obtenerNombreVistaActiva(),
          `Interfaz congelada ~${congeladoSeg}s en módulo ${obtenerNombreVistaActiva()}`,
          `freeze_${obtenerNombreVistaActiva()}`
        );
      }
    }, 4000);

    // 4. Sensor de Salidas Inesperadas (cierre de pestaña / botón Atrás con trabajo sin guardar)
    window.addEventListener("pagehide", () => {
      const trabajo = detectarTrabajoSinGuardarEnCurso();
      if (trabajo && usuarioActivo()) {
        enviarEventoSensorANube(
          "SALIDA_INESPERADA",
          trabajo.modulo,
          `Cierre repentino de la app: ${trabajo.contexto}`,
          `exit_${trabajo.clave}`,
          true
        );
      }
    });

    window.addEventListener("popstate", () => {
      const trabajo = detectarTrabajoSinGuardarEnCurso();
      if (trabajo && usuarioActivo()) {
        enviarEventoSensorANube(
          "SALIDA_INESPERADA",
          trabajo.modulo,
          `Pulsó botón Atrás del equipo con ${trabajo.contexto}`,
          `back_${trabajo.clave}`
        );
      }
    });

    // 5. Sensor de cambio de orientación o tamaño de pantalla
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => ejecutarSensorMargenesTodos(obtenerNombreVistaActiva()), 850);
    }, { passive: true });

    // 6. Ojo Visual Automático al abrir acordeones, desplegables o modales (en TODOS los dispositivos)
    let uiScanTimer = null;
    document.addEventListener("click", (ev) => {
      try {
        if (!usuarioActivo()) return;
        const disparador = ev.target && ev.target.closest
          ? ev.target.closest(".accordion-header, .sub-grupo-header, summary, .btn-sos-header, #btnAvisosHeader")
          : null;
        if (!disparador) return;
        clearTimeout(uiScanTimer);
        uiScanTimer = setTimeout(() => {
          ejecutarSensorMargenesTodos(obtenerNombreVistaActiva());
          if (esCreadorSeguro()) {
            const paq = recopilarAnomaliasInstantaneas();
            actualizarAvisoProactivoCreador(paq);
          }
        }, 420);
      } catch (e) {}
    }, { passive: true });

    // Envolver guardarRegistro para evitar falsos positivos al guardar un control
    if (typeof window.guardarRegistro === "function" && !window._sysoSaveSensorWrapV670) {
      const origSave = window.guardarRegistro;
      window._sysoSaveSensorWrapV670 = true;
      window.guardarRegistro = async function () {
        guardadoRecienteTS = Date.now();
        try { localStorage.removeItem(SENSOR_PENDING_EXIT_KEY); } catch (e) {}
        return await origSave.apply(this, arguments);
      };
    }
  }

  async function cargarSensoresPlantaDesdeNube() {
    if (!esCreadorSeguro()) return [];
    try {
      const res = await fetch(`${FB_URL}/syso_master_config/sensoresPlanta.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return sensoresPlantaNube;
      const data = (await res.json()) || {};
      const lista = Object.values(data)
        .filter((x) => x && x.id && x.detalle)
        .sort((a, b) => (b.ts || 0) - (a.ts || 0));

      // Auto-poda en Firebase si supera 50 registros históricos de sensores
      if (lista.length > 40) {
        const sobrantes = lista.slice(40);
        sobrantes.forEach((ev) => {
          fetch(`${FB_URL}/syso_master_config/sensoresPlanta/${encodeURIComponent(ev.id)}.json`, { method: "DELETE" }).catch(() => {});
        });
      }
      sensoresPlantaNube = lista.slice(0, 40);
    } catch (e) {}
    return sensoresPlantaNube;
  }

  window.resolverEventoSensorIA = async function (idEvento) {
    if (!esCreadorSeguro() || !idEvento) return;
    const evPrev = sensoresPlantaNube.find((x) => x.id === idEvento);
    const fotoId = evPrev && evPrev.fotoId ? evPrev.fotoId : "";
    sensoresPlantaNube = sensoresPlantaNube.filter((x) => x.id !== idEvento);
    if (typeof config !== "undefined" && config && config.sensoresPlanta) delete config.sensoresPlanta[idEvento];
    try {
      await fetch(`${FB_URL}/syso_master_config/sensoresPlanta/${encodeURIComponent(idEvento)}.json`, { method: "DELETE" });
      if (fotoId) {
        fetch(`${FB_URL}/syso_photos/${encodeURIComponent(fotoId)}.json`, { method: "DELETE" }).catch(() => {});
      }
    } catch (e) {}
    const paq = recopilarAnomaliasInstantaneas();
    actualizarAvisoProactivoCreador(paq);
    renderResultadoPanelUnificado(
      paq,
      ultimoDiagnosticoObj ? ultimoDiagnosticoObj.parsed : null,
      ultimoDiagnosticoObj ? ultimoDiagnosticoObj.textoIA : "",
      ultimoDiagnosticoObj ? ultimoDiagnosticoObj.modeloUsado : "",
      false
    );
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("✅ Reporte de sensor marcado como resuelto");
  };

  window.limpiarTodosSensoresIA = async function () {
    if (!esCreadorSeguro()) return;
    if (!confirm("🧹 ¿Limpiar todos los reportes de sensores de planta ya revisados?")) return;
    const fotosABorrar = (sensoresPlantaNube || []).map((x) => x.fotoId).filter(Boolean);
    sensoresPlantaNube = [];
    if (typeof config !== "undefined" && config) config.sensoresPlanta = {};
    try {
      await fetch(`${FB_URL}/syso_master_config/sensoresPlanta.json`, { method: "DELETE" });
      fotosABorrar.forEach((fid) => {
        fetch(`${FB_URL}/syso_photos/${encodeURIComponent(fid)}.json`, { method: "DELETE" }).catch(() => {});
      });
    } catch (e) {}
    const paq = recopilarAnomaliasInstantaneas();
    actualizarAvisoProactivoCreador(paq);
    renderResultadoPanelUnificado(
      paq,
      ultimoDiagnosticoObj ? ultimoDiagnosticoObj.parsed : null,
      ultimoDiagnosticoObj ? ultimoDiagnosticoObj.textoIA : "",
      ultimoDiagnosticoObj ? ultimoDiagnosticoObj.modeloUsado : "",
      false
    );
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("🧹 Sensores de planta limpiados");
  };

  window.copiarReporteSensoresPlantaIA = function () {
    const lista = sensoresPlantaNube || [];
    if (lista.length === 0) return alert("✅ No hay reportes activos de sensores en toda la planta.");
    const texto = [
      `=== REPORTE DE SENSORES DE TODA LA PLANTA (SySO ${window.SYSO_APP_VERSION || "V6.75"}) ===`,
      `Total incidentes activos: ${lista.length}`,
      ``
    ].concat(lista.map((e, i) =>
      `${i + 1}. [${e.tipo} | ${e.modulo}] Usuario: ${e.usuario} (${e.dispositivo}) | Veces: ${e.veces || 1}x | Fecha: ${e.fecha}\n   Detalle: ${e.detalle}${e.solucion ? `\n   Solución IA: ${e.solucion}` : ""}`
    )).join("\n");
    if (navigator.clipboard) {
      navigator.clipboard.writeText(texto)
        .then(() => typeof mostrarToastGuardado === "function" && mostrarToastGuardado("📋 Reporte de sensores copiado — listo para pegar en Gemini"))
        .catch(() => prompt("Copia el reporte de sensores:", texto));
    } else {
      prompt("Copia el reporte de sensores:", texto);
    }
  };

  function recopilarAnomaliasInstantaneas() {
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const mesActual = (document.getElementById("filtroHistMes") && document.getElementById("filtroHistMes").value)
      || (typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().mesISO : "");
    const controlesMes = db.filter((r) => (typeof parsearMesDeRegistro === "function" ? parsearMesDeRegistro(r) === mesActual : true));

    const anomalias = [];
    const contradiccionesLista = [];
    const resumenControles = controlesMes.slice(-80).map((r) => {
      const vals = Object.values(r.Controles || {});
      const estado = vals.includes("Falla") ? "FALLA" : (vals.includes("Recarga") ? "RECARGA" : "OK");
      const contra = detectarContradiccionRegistro(r);
      if (contra) {
        const itemC = {
          id: r.ID_Equipo, uid: r.uid || "", fecha: r.Fecha || "",
          seccion: r.Seccion || "", grupo: r.Grupo || "", inspector: r.Inspector || "",
          detalle: contra
        };
        contradiccionesLista.push(itemC);
        anomalias.push({ tipo: "CONTRADICCION", modulo: "Historial", id: r.ID_Equipo, detalle: `${r.ID_Equipo} (${r.Inspector}): ${contra}` });
      }
      if (r.Alerta_Fraude && String(r.Alerta_Fraude).includes("SÍ")) {
        anomalias.push({ tipo: "TIEMPO_RAPIDO", modulo: "Control", id: r.ID_Equipo, detalle: `${r.ID_Equipo} controlado en <15s por ${r.Inspector}` });
      }
      return {
        id: r.ID_Equipo, sec: r.Seccion, grp: r.Grupo, estado,
        falla: r.Detalle_Fallas || "", nota: r.Observaciones || "",
        insp: r.Inspector, fecha: r.Fecha, editado: r.EditadoPor || ""
      };
    });

    // Inventario detallado con códigos exactos (NO solo conteos)
    const idsFisicos = Object.keys((config && config.equipos) || {})
      .filter((id) => typeof esEquipoVirtualComunicacion !== "function" || !esEquipoVirtualComunicacion(id))
      .sort(ordenarNat);

    const equiposSinUbicacion = [];
    const equiposVencidosLista = [];
    const fallasActivasLista = [];
    const sinFotoPorSeccion = {};
    let sinFotoRef = 0;

    idsFisicos.forEach((id) => {
      const eq = config.equipos[id];
      const sinUbi = !eq.ubicacion || eq.ubicacion === "S/D" || eq.ubicacion === "Pendiente en terreno";
      if (sinUbi) {
        equiposSinUbicacion.push({
          id, seccion: eq.seccion || "Sin Sección", grupo: eq.grupo || "",
          tipo: eq.tipo || "", ubicacion: eq.ubicacion || "", detalle: "Falta cargar ubicación exacta"
        });
      }
      if (!eq.tieneFotoRef) {
        sinFotoRef++;
        const s = eq.seccion || "Sin Sección";
        if (!sinFotoPorSeccion[s]) sinFotoPorSeccion[s] = [];
        sinFotoPorSeccion[s].push({ id, seccion: s, grupo: eq.grupo || "", ubicacion: eq.ubicacion || "", detalle: "Sin foto de referencia" });
      }
      if (typeof verificarEquipoTieneVencidos === "function") {
        const infoV = verificarEquipoTieneVencidos(eq);
        if (infoV && infoV.vencido) {
          equiposVencidosLista.push({
            id, seccion: eq.seccion || "", grupo: eq.grupo || "",
            ubicacion: eq.ubicacion || "", detalle: infoV.detalle || "Vencido / Agotado"
          });
        }
      }
      if (config.fallas && config.fallas[id]) {
        fallasActivasLista.push({
          id, seccion: eq.seccion || "", grupo: eq.grupo || "",
          ubicacion: eq.ubicacion || "", detalle: String(config.fallas[id])
        });
      }
    });

    if (equiposSinUbicacion.length > 0) {
      anomalias.push({
        tipo: "SIN_UBICACION",
        modulo: "Equipos",
        detalle: `${equiposSinUbicacion.length} equipo(s) sin ubicación: ${equiposSinUbicacion.map((x) => x.id).join(", ")}`
      });
    }

    Object.keys(anomaliasMargenPorVista).forEach((v) => {
      (anomaliasMargenPorVista[v] || []).forEach((p) => {
        anomalias.push({ tipo: "MARGEN_UX", modulo: v, detalle: p });
      });
    });

    const pinesDebiles = ((config && config.usuarios) || [])
      .filter((u) => u.activo !== false && (!u.pin || String(u.pin).length < 4 || String(u.pin) === "1234"))
      .map((u) => ({ nombre: u.nombre, id: u.id, secciones: (u.secciones || ["Todas"]).join(", ") }));

    const perf = window._sysoPerfStatsV663 || {};
    if (perf.ultimoRenderEquiposMs > 350) {
      anomalias.push({ tipo: "RENDIMIENTO", modulo: "Equipos", detalle: `Render Equipos lento (${perf.ultimoRenderEquiposMs} ms)` });
    }
    if (perf.localStorageKB > 3000) {
      anomalias.push({ tipo: "MEMORIA", modulo: "Sistema", detalle: `Memoria local alta (${perf.localStorageKB} KB)` });
    }

    // Sumar reportes reales captados por los sensores en teléfonos/PCs de otros usuarios
    (sensoresPlantaNube || []).slice(0, 20).forEach((ev) => {
      anomalias.push({
        tipo: `SENSOR_${ev.tipo}`,
        modulo: ev.modulo || "App",
        detalle: `[${ev.usuario} • ${ev.pantalla || ev.dispositivo}] ${ev.detalle}${ev.veces > 1 ? ` (${ev.veces}x)` : ""}`
      });
    });

    const firma = anomalias.map((a) => `${a.tipo}:${a.detalle}`).sort().join("|");

    return {
      version: (window.SYSO_APP_VERSION || "V6.75"),
      mesAnalizado: mesActual,
      firmaAnomalias: firma,
      anomaliasLocales: anomalias,
      detallesAccionables: {
        sensoresPlanta: sensoresPlantaNube.slice(0, 30),
        contradicciones: contradiccionesLista,
        sinUbicacion: equiposSinUbicacion,
        fallasActivas: fallasActivasLista,
        vencidosOAgotados: equiposVencidosLista,
        pinesDebiles,
        sinFotoPorSeccion
      },
      inventario: {
        totalEquiposFisicos: idsFisicos.length,
        secciones: (config && config.secciones) || [],
        fallasActivas: fallasActivasLista.length,
        fallasActivasDetalle: fallasActivasLista.slice(0, 20),
        vencidosOAgotados: equiposVencidosLista.length,
        vencidosDetalle: equiposVencidosLista.slice(0, 20),
        sinUbicacion: equiposSinUbicacion.length,
        sinUbicacionCodigos: equiposSinUbicacion.slice(0, 30),
        sinFotoRef,
        pinesDebiles: pinesDebiles.map((u) => u.nombre)
      },
      telemetriaUso: (config && config.telemetria) || {},
      rendimiento: perf,
      memoriaPrevia: {
        reglasAprendidas: (config && config.iaConfig && config.iaConfig.reglasAprendidas) || [],
        palabrasFallaAprendidas: (config && config.iaConfig && config.iaConfig.palabrasFallaAprendidas) || []
      },
      controlesDelMes: resumenControles
    };
  }

  function actualizarAvisoProactivoCreador(paquete) {
    if (!esCreadorSeguro()) return;
    const total = paquete.anomaliasLocales.length;
    const ackSig = localStorage.getItem(ACK_SIG_KEY) || "";
    const hayNuevas = total > 0 && paquete.firmaAnomalias !== ackSig;

    const tabAj = document.getElementById("tabBtnAjustes");
    if (tabAj) {
      let badge = document.getElementById("badgeAlertaIATab");
      if (hayNuevas) {
        tabAj.style.position = "relative";
        if (!badge) {
          badge = document.createElement("span");
          badge.id = "badgeAlertaIATab";
          badge.style.cssText = "position:absolute;top:2px;right:18%;background:#6366f1;color:#fff;border:1.5px solid #fff;border-radius:10px;padding:0 5px;font-size:10px;font-weight:bold;line-height:15px;";
          tabAj.appendChild(badge);
        }
        badge.textContent = `🧠${total}`;
      } else if (badge) {
        badge.remove();
      }
    }

    let bar = document.getElementById("bannerAlertaIAAutonoma");
    if (hayNuevas) {
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "bannerAlertaIAAutonoma";
        bar.style.cssText = "max-width:936px;margin:8px auto 0 auto;background:linear-gradient(90deg,#4f46e5,#6366f1);color:#fff;padding:8px 12px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;box-shadow:0 2px 8px rgba(79,70,229,0.3);";
        const shell = document.querySelector(".app-shell");
        if (shell) shell.insertBefore(bar, shell.firstChild);
      }
      const ejemplo = paquete.anomaliasLocales[0] ? paquete.anomaliasLocales[0].detalle : "";
      bar.innerHTML = `
        <div style="flex:1;min-width:190px;">
          <b>🧠 IA detectó ${total} anomalía(s):</b> ${escHtml(ejemplo)}${total > 1 ? ` (+${total - 1} más)` : ""}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn-small btn-warning" style="color:#000;" onclick="irACerebroIAUnificado()">🔎 Ver y Corregir</button>
          <button type="button" class="btn-small btn-dark" onclick="marcarAnomaliasIARevisadas()">✅ Revisado</button>
        </div>`;
    } else if (bar) {
      bar.remove();
    }
  }

  window.irACerebroIAUnificado = function () {
    if (typeof nav === "function") nav("ajustes", document.getElementById("tabBtnAjustes"));
    const card = document.getElementById("cardCreatorIA");
    if (card) {
      const acc = card.querySelector(".accordion");
      if (acc) acc.classList.add("active");
      unificarPanelCerebroIA();
      const paq = recopilarAnomaliasInstantaneas();
      renderResultadoPanelUnificado(
        paq,
        ultimoDiagnosticoObj ? ultimoDiagnosticoObj.parsed : null,
        ultimoDiagnosticoObj ? ultimoDiagnosticoObj.textoIA : "",
        ultimoDiagnosticoObj ? ultimoDiagnosticoObj.modeloUsado : "",
        false
      );
      renderMemoriaEvolutivaVisible();
      setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }
  };

  window.marcarAnomaliasIARevisadas = function () {
    const paq = recopilarAnomaliasInstantaneas();
    localStorage.setItem(ACK_SIG_KEY, paq.firmaAnomalias);
    actualizarAvisoProactivoCreador(paq);
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("✅ Anomalías marcadas como revisadas");
  };

  window.togglePilotoAutomaticoIA = function (activo) {
    localStorage.setItem(AUTO_ON_KEY, activo ? "true" : "false");
    if (typeof mostrarToastGuardado === "function") {
      mostrarToastGuardado(activo ? "🤖 Vigilancia Autónoma IA activada" : "⏸️ Vigilancia Autónoma IA pausada");
    }
  };

  function extraerJsonSeguro(texto) {
    try {
      const limpio = String(texto || "").replace(/```json\s*/gi, "").replace(/```/g, "").trim();
      const ini = limpio.indexOf("{");
      const fin = limpio.lastIndexOf("}");
      if (ini !== -1 && fin > ini) return JSON.parse(limpio.slice(ini, fin + 1));
    } catch (e) {}
    return null;
  }

  async function guardarAprendizajeEnNube(parsed, modeloUsado, paquete) {
    if (typeof config === "undefined" || !config) return;
    if (!config.iaConfig) config.iaConfig = {};
    if (!Array.isArray(config.iaConfig.reglasAprendidas)) config.iaConfig.reglasAprendidas = [];
    if (!Array.isArray(config.iaConfig.palabrasFallaAprendidas)) config.iaConfig.palabrasFallaAprendidas = [];
    if (!Array.isArray(config.iaConfig.bitacoraAprendizaje)) config.iaConfig.bitacoraAprendizaje = [];

    let huboCambio = false;
    const fechaHoy = typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().fechaHora : new Date().toLocaleString();

    if (parsed && Array.isArray(parsed.nuevasPalabrasFalla)) {
      const actuales = new Set(obtenerPalabrasFallaTotales());
      parsed.nuevasPalabrasFalla.forEach((p) => {
        const clean = normTexto(p).trim();
        if (clean.length >= 4 && clean.length <= 28 && !actuales.has(clean)) {
          config.iaConfig.palabrasFallaAprendidas.push(clean);
          actuales.add(clean);
          huboCambio = true;
        }
      });
      if (config.iaConfig.palabrasFallaAprendidas.length > 40) {
        config.iaConfig.palabrasFallaAprendidas = config.iaConfig.palabrasFallaAprendidas.slice(-40);
      }
    }

    if (parsed && parsed.aprendizajeNuevo && String(parsed.aprendizajeNuevo).trim().length > 8) {
      const regla = String(parsed.aprendizajeNuevo).trim().slice(0, 180);
      const yaExiste = config.iaConfig.reglasAprendidas.some((r) => normTexto(r.texto || r) === normTexto(regla));
      if (!yaExiste) {
        config.iaConfig.reglasAprendidas.push({ fecha: fechaHoy.split(",")[0], texto: regla });
        if (config.iaConfig.reglasAprendidas.length > 18) {
          config.iaConfig.reglasAprendidas = config.iaConfig.reglasAprendidas.slice(-18);
        }
        huboCambio = true;
      }
    }

    config.iaConfig.bitacoraAprendizaje.push({
      fecha: fechaHoy,
      modelo: modeloUsado,
      anomalias: paquete.anomaliasLocales.length,
      resumen: (parsed && parsed.resumen ? parsed.resumen : "Análisis completado").slice(0, 220)
    });
    if (config.iaConfig.bitacoraAprendizaje.length > 10) {
      config.iaConfig.bitacoraAprendizaje = config.iaConfig.bitacoraAprendizaje.slice(-10);
    }

    try {
      if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(CFG_KEY, JSON.stringify(config));
      if (typeof parchearSubnodoConfigNube === "function") {
        await parchearSubnodoConfigNube("iaConfig", {
          reglasAprendidas: config.iaConfig.reglasAprendidas,
          palabrasFallaAprendidas: config.iaConfig.palabrasFallaAprendidas,
          bitacoraAprendizaje: config.iaConfig.bitacoraAprendizaje
        });
      }
    } catch (e) {}

    if (huboCambio && document.getElementById("view-historial") && document.getElementById("view-historial").classList.contains("active")) {
      renderHistorialAgrupadoV670();
    }
    renderMemoriaEvolutivaVisible();
  }

  function renderBarraDelegacion(clave) {
    return `
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
        <button type="button" class="btn-small btn-success" style="padding:4px 8px;font-size:11px;" onclick="delegarHallazgoIA('${escHtml(clave)}','WHATSAPP')">📲 Pasar por WhatsApp</button>
        <button type="button" class="btn-small btn-primary" style="padding:4px 8px;font-size:11px;" onclick="delegarHallazgoIA('${escHtml(clave)}','AVISO')">🔔 Enviar Aviso Push</button>
        <button type="button" class="btn-small btn-dark" style="padding:4px 8px;font-size:11px;" onclick="delegarHallazgoIA('${escHtml(clave)}','COPIAR')">📋 Copiar lista</button>
      </div>`;
  }

  function construirBloquesAccionables(paquete) {
    mapaAccionesIA = {};
    const det = paquete.detallesAccionables || {};
    const bloques = [];

    // 0. Sensores globales de toda la planta (Márgenes, Trabas, Errores JS y Salidas inesperadas de TODOS los usuarios)
    if (det.sensoresPlanta && det.sensoresPlanta.length > 0) {
      const iconMap = {
        OJO_VISUAL: { ico: "👁️", nom: "Ojo Visual IA", col: "#be185d" },
        MENTOR_UX: { ico: "🎓", nom: "Mentor Novatos", col: "#059669" },
        USABILIDAD_UX: { ico: "🧭", nom: "Usabilidad UX", col: "#0891b2" },
        EMBUDO_UX: { ico: "📉", nom: "Abandono Flujo", col: "#9333ea" },
        MARGEN_UX: { ico: "📐", nom: "Margen/Corte", col: "#7c3aed" },
        DISENO_UX: { ico: "🎨", nom: "Diseño/Alineación", col: "#db2777" },
        FRUSTRACION_UX: { ico: "😤", nom: "Clics Repetidos", col: "#ea580c" },
        TRABA_UI: { ico: "🐢", nom: "Traba/Lentitud", col: "#d97706" },
        ERROR_JS: { ico: "💥", nom: "Error Técnico", col: "#dc2626" },
        SALIDA_INESPERADA: { ico: "🚪", nom: "Salida sin guardar", col: "#0284c7" }
      };
      const filasSens = det.sensoresPlanta.map((ev) => {
        const m = iconMap[ev.tipo] || { ico: "📡", nom: ev.tipo || "Sensor", col: "#4f46e5" };
        const lineaSol = ev.solucion
          ? `<br><span style="color:var(--primary);font-size:11px;">🛠️ ${escHtml(ev.solucion)}</span>`
          : "";
        const btnCap = ev.fotoId
          ? `<button type="button" class="btn-small btn-info" style="padding:3px 8px;font-size:10.5px;" onclick="verCapturaOjoVisualSensorIA('${escHtml(ev.fotoId)}','${escHtml(ev.usuario || "")}','${escHtml(ev.modulo || "")}')">👁️ Ver Captura</button>`
          : "";
        return `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;flex-wrap:wrap;padding:6px 0;border-bottom:1px dashed var(--border);">
            <div style="flex:1;min-width:190px;font-size:11.5px;line-height:1.35;">
              <span style="background:${m.col};color:#fff;padding:1px 6px;border-radius:5px;font-size:10px;font-weight:bold;">${m.ico} ${m.nom}</span>
              <b> ${escHtml(ev.usuario)}</b> <small class="text-muted">(${escHtml(ev.dispositivo || ev.pantalla || "")})</small>
              ${ev.veces > 1 ? `<span style="background:#fee2e2;color:#b91c1c;padding:1px 5px;border-radius:5px;font-size:10px;font-weight:bold;">${ev.veces}x</span>` : ""}
              <br><b>[${escHtml(ev.modulo)}]</b> ${escHtml(ev.detalle)}${lineaSol}
              <br><small class="text-muted">🕒 ${escHtml(ev.fecha || "")}</small>
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
              ${btnCap}
              <button type="button" class="btn-small btn-success" style="padding:3px 8px;font-size:10.5px;" onclick="resolverEventoSensorIA('${escHtml(ev.id)}')">✅ Resuelto</button>
            </div>
          </div>`;
      }).join("");

      bloques.push(`
        <details style="background:var(--card-bg);border:1.5px solid #4f46e5;border-left:5px solid #4f46e5;border-radius:8px;padding:8px 10px;margin-top:8px;" open>
          <summary style="font-weight:bold;font-size:12px;color:#4f46e5;cursor:pointer;">📡 Sensores de Toda la Planta (${det.sensoresPlanta.length} reporte(s) de usuarios)</summary>
          <div style="margin-top:4px;max-height:260px;overflow-y:auto;">${filasSens}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="btn-small btn-info" style="padding:4px 9px;font-size:11px;" onclick="copiarReporteSensoresPlantaIA()">📋 Copiar para Gemini</button>
            <button type="button" class="btn-small btn-dark" style="padding:4px 9px;font-size:11px;" onclick="limpiarTodosSensoresIA()">🧹 Limpiar todos</button>
          </div>
        </details>`);
    }

    // 1. Equipos sin ubicación (con código exacto, botón directo a editar y delegación)
    if (det.sinUbicacion && det.sinUbicacion.length > 0) {
      registrarAccionDelegacion("SIN_UBI", `📍 Equipos sin ubicación exacta (${det.sinUbicacion.length})`, det.sinUbicacion);
      const filas = det.sinUbicacion.map((it) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 0;border-bottom:1px dashed var(--border);">
          <div><b>${escHtml(it.id)}</b> — <small class="text-muted">📍 ${escHtml(it.seccion)} (${escHtml(it.grupo)})</small></div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn-small btn-warning" style="color:#000;padding:3px 8px;font-size:11px;" onclick="irDirectoAEquipoIA('${escHtml(it.id)}','EDITAR_EQ')">✏️ Editar en Equipos</button>
            <button type="button" class="btn-small btn-info" style="padding:3px 8px;font-size:11px;" onclick="irDirectoAEquipoIA('${escHtml(it.id)}','CONTROL')">📋 Ir a Control</button>
          </div>
        </div>`).join("");
      bloques.push(`
        <div style="background:var(--card-bg);border:1.5px solid #f59e0b;border-left:5px solid #f59e0b;border-radius:8px;padding:8px 10px;margin-top:8px;">
          <div style="font-weight:bold;font-size:12px;color:#b45309;margin-bottom:4px;">📍 Equipos sin ubicación exacta (${det.sinUbicacion.length}):</div>
          ${filas}
          ${renderBarraDelegacion("SIN_UBI")}
        </div>`);
    }

    // 2. Contradicciones en Historial (OK con nota de falla)
    if (det.contradicciones && det.contradicciones.length > 0) {
      registrarAccionDelegacion("CONTRADICCIONES", `🧠 Controles a corregir en Historial (${det.contradicciones.length})`, det.contradicciones);
      const filas = det.contradicciones.map((it) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 0;border-bottom:1px dashed var(--border);">
          <div style="flex:1;min-width:170px;"><b>${escHtml(it.id)}</b> <small class="text-muted">(${escHtml(it.seccion)} • ${escHtml(it.inspector)})</small><br><small style="color:#b45309;">⚠️ ${escHtml(it.detalle)}</small></div>
          <button type="button" class="btn-small btn-warning" style="color:#000;padding:4px 9px;font-size:11px;" onclick="irDirectoAHistorialIA('${escHtml(it.id)}','${escHtml(it.uid)}','${escHtml(it.fecha)}',true)">✏️ Corregir en Historial</button>
        </div>`).join("");
      bloques.push(`
        <div style="background:var(--card-bg);border:1.5px solid #dc3545;border-left:5px solid #dc3545;border-radius:8px;padding:8px 10px;margin-top:8px;">
          <div style="font-weight:bold;font-size:12px;color:var(--danger);margin-bottom:4px;">🧠 Contradicciones detectadas en Controles (${det.contradicciones.length}):</div>
          ${filas}
          ${renderBarraDelegacion("CONTRADICCIONES")}
        </div>`);
    }

    // 3. Fallas activas en planta
    if (det.fallasActivas && det.fallasActivas.length > 0) {
      registrarAccionDelegacion("FALLAS_ACTIVAS", `🚨 Fallas activas para mantenimiento (${det.fallasActivas.length})`, det.fallasActivas);
      const filas = det.fallasActivas.map((it) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 0;border-bottom:1px dashed var(--border);">
          <div style="flex:1;min-width:170px;"><b>${escHtml(it.id)}</b> <small class="text-muted">(${escHtml(it.seccion)} • ${escHtml(it.ubicacion || "Sin ubic.")})</small><br><small style="color:var(--danger);">🚨 ${escHtml(it.detalle)}</small></div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn-small btn-info" style="padding:3px 8px;font-size:11px;" onclick="irDirectoAHistorialIA('${escHtml(it.id)}','','',false)">📊 Historial</button>
            <button type="button" class="btn-small btn-dark" style="padding:3px 8px;font-size:11px;" onclick="irDirectoAEquipoIA('${escHtml(it.id)}','VER_EQ')">📦 Ver Equipo</button>
          </div>
        </div>`).join("");
      bloques.push(`
        <details style="background:var(--card-bg);border:1px solid #dc3545;border-left:5px solid #dc3545;border-radius:8px;padding:7px 10px;margin-top:8px;" open>
          <summary style="font-weight:bold;font-size:12px;color:var(--danger);cursor:pointer;">🚨 Fallas activas en planta (${det.fallasActivas.length}) — Ver / Pasar a encargado</summary>
          <div style="margin-top:4px;">${filas}${renderBarraDelegacion("FALLAS_ACTIVAS")}</div>
        </details>`);
    }

    // 4. Equipos vencidos o botiquines agotados
    if (det.vencidosOAgotados && det.vencidosOAgotados.length > 0) {
      registrarAccionDelegacion("VENCIDOS", `⏱️ Equipos vencidos o insumos agotados (${det.vencidosOAgotados.length})`, det.vencidosOAgotados);
      const filas = det.vencidosOAgotados.map((it) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 0;border-bottom:1px dashed var(--border);">
          <div style="flex:1;min-width:170px;"><b>${escHtml(it.id)}</b> <small class="text-muted">(${escHtml(it.seccion)} • ${escHtml(it.grupo)})</small><br><small style="color:#b45309;">⏱️ ${escHtml(it.detalle)}</small></div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn-small btn-warning" style="color:#000;padding:3px 8px;font-size:11px;" onclick="irDirectoAEquipoIA('${escHtml(it.id)}','EDITAR_EQ')">✏️ Editar</button>
            <button type="button" class="btn-small btn-info" style="padding:3px 8px;font-size:11px;" onclick="irDirectoAEquipoIA('${escHtml(it.id)}','CONTROL')">📋 Control</button>
          </div>
        </div>`).join("");
      bloques.push(`
        <details style="background:var(--card-bg);border:1px solid #d97706;border-left:5px solid #d97706;border-radius:8px;padding:7px 10px;margin-top:8px;">
          <summary style="font-weight:bold;font-size:12px;color:#b45309;cursor:pointer;">⏱️ Vencidos o insumos agotados (${det.vencidosOAgotados.length}) — Ver códigos y delegar</summary>
          <div style="margin-top:4px;">${filas}${renderBarraDelegacion("VENCIDOS")}</div>
        </details>`);
    }

    // 5. Usuarios con PIN débil
    if (det.pinesDebiles && det.pinesDebiles.length > 0) {
      const filas = det.pinesDebiles.map((u) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;padding:4px 0;border-bottom:1px dashed var(--border);">
          <span>🔐 <b>${escHtml(u.nombre)}</b> <small class="text-muted">(${escHtml(u.secciones)})</small></span>
          <button type="button" class="btn-small btn-s-edit" style="padding:3px 8px;font-size:11px;" onclick="irDirectoAUsuarioIA('${escHtml(u.nombre)}')">✏️ Cambiar PIN</button>
        </div>`).join("");
      bloques.push(`
        <details style="background:var(--card-bg);border:1px solid #6366f1;border-left:5px solid #6366f1;border-radius:8px;padding:7px 10px;margin-top:8px;">
          <summary style="font-weight:bold;font-size:12px;color:#6366f1;cursor:pointer;">🔐 Personal con PIN débil o 1234 (${det.pinesDebiles.length})</summary>
          <div style="margin-top:4px;">${filas}</div>
        </details>`);
    }

    // 6. Equipos sin foto de referencia agrupados por sección (para pasar por encargado de sección)
    const secsSinFoto = Object.keys(det.sinFotoPorSeccion || {}).sort(ordenarNat);
    if (secsSinFoto.length > 0) {
      const filasSec = secsSinFoto.map((sec, idx) => {
        const listaS = det.sinFotoPorSeccion[sec];
        const cl = `SINFOTO_${idx}`;
        registrarAccionDelegacion(cl, `📷 Equipos sin foto de referencia en ${sec} (${listaS.length})`, listaS);
        const muestra = listaS.slice(0, 6).map((x) => x.id).join(", ") + (listaS.length > 6 ? ` (+${listaS.length - 6} más)` : "");
        return `
          <div style="padding:6px 0;border-bottom:1px dashed var(--border);">
            <div style="font-size:11.5px;"><b>📍 ${escHtml(sec)} (${listaS.length}):</b> <span class="text-muted">${escHtml(muestra)}</span></div>
            ${renderBarraDelegacion(cl)}
          </div>`;
      }).join("");
      bloques.push(`
        <details style="background:var(--card-bg);border:1px solid var(--border);border-left:5px solid #0284c7;border-radius:8px;padding:7px 10px;margin-top:8px;">
          <summary style="font-weight:bold;font-size:12px;color:#0284c7;cursor:pointer;">📷 Equipos sin foto de referencia (${paquete.inventario.sinFotoRef}) — Pasar lista por sección</summary>
          <div style="margin-top:4px;">${filasSec}</div>
        </details>`);
    }

    return bloques.join("");
  }

  function renderResultadoPanelUnificado(paquete, parsed, textoBruto, modeloUsado, esAuto) {
    const box = document.getElementById("resultadoCerebroIAUnificado");
    if (!box) return;

    const totalLoc = paquete.anomaliasLocales.length;
    const estadoColor = parsed && parsed.estadoGeneral === "CRITICO"
      ? "var(--danger)"
      : (totalLoc > 0 || (parsed && parsed.estadoGeneral === "ATENCION") ? "#d97706" : "var(--success)");

    const htmlAccionables = construirBloquesAccionables(paquete);

    let bloqueGemini = "";
    if (parsed) {
      const listaAnom = Array.isArray(parsed.anomalias) && parsed.anomalias.length > 0
        ? parsed.anomalias.map((a, idxA) => {
            const idsMencionados = [...new Set(
              (Array.isArray(a.equiposAfectados) ? a.equiposAfectados : [])
                .concat(extraerEquiposMencionadosEnTexto(`${a.problema || ""} ${a.solucionSugerida || ""}`))
                .filter((id) => typeof config !== "undefined" && config.equipos && config.equipos[id])
            )];

            const claveGem = `GEM_ANOM_${idxA}`;
            const itemsParaMsg = idsMencionados.map((id) => ({
              id,
              seccion: config.equipos[id].seccion || "",
              grupo: config.equipos[id].grupo || "",
              ubicacion: config.equipos[id].ubicacion || "",
              detalle: a.problema || ""
            }));
            const msgGem = itemsParaMsg.length > 0
              ? armarTextoListaEquipos(`🛠️ Revisión SySO (${a.modulo || "Planta"})`, itemsParaMsg)
              : `*🛠️ Revisión SySO (${a.modulo || "Planta"})*\n• Problema: ${a.problema || ""}\n• Acción sugerida: ${a.solucionSugerida || ""}`;
            registrarAccionDelegacion(claveGem, `🛠️ Revisión SySO: ${a.modulo || "Planta"}`, itemsParaMsg, msgGem);

            const esHist = normTexto(a.modulo).includes("historial");
            const btnsEquipos = idsMencionados.slice(0, 6).map((id) =>
              esHist
                ? `<button type="button" class="btn-small btn-warning" style="color:#000;padding:3px 7px;font-size:10.5px;" onclick="irDirectoAHistorialIA('${escHtml(id)}','','',true)">✏️ ${escHtml(id)}</button>`
                : `<button type="button" class="btn-small btn-warning" style="color:#000;padding:3px 7px;font-size:10.5px;" onclick="irDirectoAEquipoIA('${escHtml(id)}','EDITAR_EQ')">✏️ ${escHtml(id)}</button>`
            ).join("");

            return `
              <div style="border-left:4px solid ${a.gravedad === "ALTA" ? "var(--danger)" : "#f59e0b"};background:var(--card-bg);padding:7px 9px;border-radius:6px;margin-bottom:6px;font-size:12px;">
                <b>[${escHtml(a.modulo || "App")}]</b> ${escHtml(a.problema || "")}<br>
                <span style="color:var(--primary);">🛠️ Solución:</span> ${escHtml(a.solucionSugerida || "")}
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
                  ${btnsEquipos}
                  <button type="button" class="btn-small btn-success" style="padding:3px 7px;font-size:10.5px;" onclick="delegarHallazgoIA('${escHtml(claveGem)}','WHATSAPP')">📲 WhatsApp</button>
                  <button type="button" class="btn-small btn-primary" style="padding:3px 7px;font-size:10.5px;" onclick="delegarHallazgoIA('${escHtml(claveGem)}','AVISO')">🔔 Aviso</button>
                </div>
              </div>`;
          }).join("")
        : '<div style="color:var(--success);font-size:12px;font-weight:bold;">✅ Gemini no encontró fallas estructurales nuevas.</div>';

      const bloqueAprend = parsed.aprendizajeNuevo
        ? `<div style="margin-top:6px;padding:6px 8px;background:rgba(99,102,241,0.1);border-radius:6px;font-size:11.5px;"><b>📚 Nuevo aprendizaje guardado:</b> ${escHtml(parsed.aprendizajeNuevo)}</div>`
        : "";

      bloqueGemini = `
        <div style="margin-top:10px;border-top:1px dashed var(--border);padding-top:8px;">
          <div style="font-size:12px;margin-bottom:6px;">
            <b style="color:${estadoColor};">🧠 Diagnóstico Gemini (${escHtml(modeloUsado)}${esAuto ? " • Automático" : ""}):</b> ${escHtml(parsed.resumen || "")}
          </div>
          ${listaAnom}
          ${bloqueAprend}
        </div>`;
    } else if (textoBruto) {
      bloqueGemini = `<div style="margin-top:10px;border-top:1px dashed var(--border);padding-top:8px;font-size:12px;line-height:1.45;"><b>🧠 Diagnóstico Gemini (${escHtml(modeloUsado)}):</b><br>${escHtml(textoBruto).replace(/\n/g, "<br>")}</div>`;
    }

    const htmlLocal = `
      <div style="font-size:12px;line-height:1.45;">
        <b>🔎 Radiografía en Vivo (${escHtml(paquete.mesAnalizado)}):</b>
        ${paquete.inventario.totalEquiposFisicos} equipos físicos |
        ${paquete.inventario.fallasActivas} falla(s) activa(s) |
        ${paquete.inventario.vencidosOAgotados} venc./agot. |
        <b style="color:${totalLoc > 0 ? "var(--danger)" : "var(--success)"};">${totalLoc} anomalía(s) detectada(s)</b>
        ${htmlAccionables}
      </div>`;

    box.innerHTML = `<div style="background:var(--input-bg);border:1.5px solid #6366f1;border-radius:8px;padding:10px;">${htmlLocal}${bloqueGemini}</div>`;
    box.classList.remove("hidden");
  }

  window.ejecutarCerebroIAUnificado = async function (silencioso = false) {
    if (auditoriaEnCurso) return;
    auditoriaEnCurso = true;
    const btn = document.getElementById("btnAnalizarTodoIAV670");
    if (btn && !silencioso) {
      btn.disabled = true;
      btn.innerText = "⏳ Analizando app, datos y márgenes...";
    }

    try {
      if (typeof ejecutarSimulacion10000Agentes5Anios === "function") {
        ejecutarSimulacion10000Agentes5Anios(true);
      }
    } catch (e) {}

    window.ejecutarRadiografiaMargenesDOM();
    await cargarSensoresPlantaDesdeNube();
    const paquete = recopilarAnomaliasInstantaneas();
    actualizarAvisoProactivoCreador(paquete);

    const apiKey = obtenerLlaveGeminiSeguraV670();
    if (!apiKey) {
      ultimoInformeTexto = `INFORME IA LOCAL SYSO ${window.SYSO_APP_VERSION || "V6.75"} (${paquete.mesAnalizado})\nAnomalías:\n${paquete.anomaliasLocales.map(a => `- [${a.modulo}] ${a.detalle}`).join("\n") || "Ninguna"}`;
      renderResultadoPanelUnificado(paquete, null, "", "", silencioso);
      if (btn && !silencioso) { btn.disabled = false; btn.innerText = "🧠 Analizar Todo con IA"; }
      auditoriaEnCurso = false;
      return;
    }

    const paqueteParaGemini = {
      version: paquete.version,
      mesAnalizado: paquete.mesAnalizado,
      anomaliasLocales: paquete.anomaliasLocales,
      inventario: paquete.inventario,
      telemetriaUso: paquete.telemetriaUso,
      rendimiento: paquete.rendimiento,
      memoriaPrevia: paquete.memoriaPrevia,
      sensoresDeTodaLaPlanta: (sensoresPlantaNube || []).slice(0, 25),
      sistemaNerviosoUX: (typeof window.sysoObtenerResumenNerviosoUX === "function") ? window.sysoObtenerResumenNerviosoUX() : {},
      adaptacionesActivas: (typeof config !== "undefined" && config && config.iaConfig && config.iaConfig.adaptacionesActivas) || {},
      controlesDelMes: paquete.controlesDelMes
    };

    const prompt = `Eres el Cerebro IA autónomo de la app industrial Gestión SySO (${paquete.version}).
Analiza los datos reales, los reportes de sensores de todos los usuarios de la planta (sensoresDeTodaLaPlanta: cortes de pantalla en celulares, trabas, errores JS y salidas sin guardar), contradicciones, códigos exactos sin ubicación, vencidos y fallas.
REGLA OBLIGATORIA: SIEMPRE nombra los códigos exactos de los equipos afectados (están en inventario.sinUbicacionCodigos, inventario.fallasActivasDetalle, inventario.vencidosDetalle y controlesDelMes) y colócalos también en el arreglo "equiposAfectados". No repitas reglas que ya estén en memoriaPrevia.

Devuelve ÚNICAMENTE un JSON válido (sin texto adicional fuera del JSON) con esta estructura exacta:
{
  "estadoGeneral": "OK" | "ATENCION" | "CRITICO",
  "resumen": "Resumen claro en 1 o 2 frases para el administrador Jack Wiens.",
  "anomalias": [
    {
      "gravedad": "ALTA" | "MEDIA",
      "modulo": "Control | Historial | Equipos | Ajustes | UX",
      "equiposAfectados": ["CODIGO-EXACTO-1"],
      "problema": "Descripción exacta nombrando los códigos de equipo y secciones afectadas.",
      "solucionSugerida": "Cambio o acción concreta recomendada."
    }
  ],
  "nuevasPalabrasFalla": ["palabra_en_espanol_sin_tildes"],
  "aprendizajeNuevo": "Una regla práctica nueva aprendida del uso real de esta planta (o cadena vacía si no hay nada nuevo)."
}

DATOS REALES DE LA APP:
${JSON.stringify(paqueteParaGemini)}`;

    const modActivo = (typeof config !== "undefined" && config.iaConfig && config.iaConfig.modeloActivo) || "";
    const candidatos = [modActivo, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]
      .filter((m, idx, arr) => m && arr.indexOf(m) === idx && !/omni|tts|live|image|audio/i.test(m));

    let textoIA = "";
    let modeloUsado = "";

    for (let i = 0; i < candidatos.length; i++) {
      const mod = candidatos[i];
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mod)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1200 }
          })
        });
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
          ? data.candidates[0].content.parts.map((p) => p.text || "").join("\n").trim()
          : "";
        if (txt) {
          textoIA = txt;
          modeloUsado = mod;
          break;
        }
      } catch (e) {}
    }

    const parsed = extraerJsonSeguro(textoIA);
    ultimoDiagnosticoObj = { paquete, parsed, textoIA, modeloUsado, ts: Date.now() };

    const lineasAnom = parsed && Array.isArray(parsed.anomalias)
      ? parsed.anomalias.map((a, i) => `${i + 1}. [${a.gravedad} - ${a.modulo}] ${a.problema} -> Solución: ${a.solucionSugerida}`).join("\n")
      : (textoIA || "Sin hallazgos adicionales.");

    ultimoInformeTexto = [
      `=== REPORTE CEREBRO IA UNIFICADO (GESTIÓN SySO ${window.SYSO_APP_VERSION || "V6.75"}) ===`,
      `Fecha: ${new Date().toLocaleString()} | Modelo: ${modeloUsado || "Local"}`,
      `Planta: ${paquete.inventario.totalEquiposFisicos} equipos | Fallas activas: ${paquete.inventario.fallasActivas} | Venc./Agot.: ${paquete.inventario.vencidosOAgotados}`,
      `Rendimiento: Arranque ${paquete.rendimiento.arranqueMs || 0} ms | Equipos ${paquete.rendimiento.ultimoRenderEquiposMs || 0} ms | Clic ${paquete.rendimiento.ultimoClicMs || 0} ms`,
      ``,
      `ANOMALÍAS LOCALES DETECTADAS (${paquete.anomaliasLocales.length}):`,
      paquete.anomaliasLocales.map((a) => `- [${a.modulo}] ${a.detalle}`).join("\n") || "- Ninguna",
      ``,
      `DIAGNÓSTICO GEMINI:`,
      parsed ? parsed.resumen : "",
      lineasAnom,
      parsed && parsed.aprendizajeNuevo ? `\nAPRENDIZAJE NUEVO: ${parsed.aprendizajeNuevo}` : ""
    ].filter(Boolean).join("\n");

    try { localStorage.setItem(LAST_REPORT_KEY, ultimoInformeTexto); } catch (e) {}
    localStorage.setItem(AUTO_LAST_TS_KEY, String(Date.now()));
    localStorage.setItem(AUTO_LAST_SIG_KEY, paquete.firmaAnomalias);

    if (parsed) {
      await guardarAprendizajeEnNube(parsed, modeloUsado, paquete);
      if (parsed.anomalias && parsed.anomalias.length > 0 && paquete.anomaliasLocales.length === 0) {
        paquete.anomaliasLocales.push({ tipo: "GEMINI", modulo: parsed.anomalias[0].modulo || "App", detalle: parsed.anomalias[0].problema });
        paquete.firmaAnomalias = `GEMINI:${parsed.anomalias[0].problema}`;
      }
    }

    renderResultadoPanelUnificado(paquete, parsed, textoIA, modeloUsado || "Local", silencioso);
    actualizarAvisoProactivoCreador(paquete);

    if (btn && !silencioso) {
      btn.disabled = false;
      btn.innerText = "🧠 Analizar Todo con IA";
      if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("✅ Análisis IA completo finalizado");
    }
    auditoriaEnCurso = false;
  };

  window.copiarReporteIAUnificado = function () {
    const texto = ultimoInformeTexto || localStorage.getItem(LAST_REPORT_KEY) || "";
    if (!texto) {
      const paq = recopilarAnomaliasInstantaneas();
      const base = `=== REPORTE RÁPIDO SYSO ${window.SYSO_APP_VERSION || "V6.75"} ===\nEquipos: ${paq.inventario.totalEquiposFisicos} | Anomalías: ${paq.anomaliasLocales.length}\n` +
        (paq.anomaliasLocales.map((a) => `- [${a.modulo}] ${a.detalle}`).join("\n") || "Sin anomalías.");
      if (navigator.clipboard) navigator.clipboard.writeText(base).then(() => mostrarToastGuardado && mostrarToastGuardado("📋 Reporte rápido copiado"));
      else prompt("Copia el reporte:", base);
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(texto)
        .then(() => {
          if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("📋 Reporte IA copiado — listo para pegar en Gemini");
          else alert("✅ Reporte IA copiado.");
        })
        .catch(() => prompt("Copia el reporte:", texto));
    } else {
      prompt("Copia el reporte:", texto);
    }
  };

  window.borrarReglaAprendidaIA = async function (idx) {
    if (!esCreadorSeguro() || !config || !config.iaConfig || !Array.isArray(config.iaConfig.reglasAprendidas)) return;
    config.iaConfig.reglasAprendidas.splice(idx, 1);
    if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(CFG_KEY, JSON.stringify(config));
    if (typeof parchearSubnodoConfigNube === "function") {
      await parchearSubnodoConfigNube("iaConfig", { reglasAprendidas: config.iaConfig.reglasAprendidas });
    }
    renderMemoriaEvolutivaVisible();
  };

  function renderMemoriaEvolutivaVisible() {
    const cont = document.getElementById("listaPalabrasAprendidas");
    if (!cont || typeof config === "undefined" || !config) return;

    const reglas = (config.iaConfig && Array.isArray(config.iaConfig.reglasAprendidas)) ? config.iaConfig.reglasAprendidas : [];
    const palabrasFalla = (config.iaConfig && Array.isArray(config.iaConfig.palabrasFallaAprendidas)) ? config.iaConfig.palabrasFallaAprendidas : [];
    const notasAp = (config.aprendidos && Array.isArray(config.aprendidos.notas)) ? config.aprendidos.notas : [];
    const medsAp = (config.aprendidos && Array.isArray(config.aprendidos.medicamentos)) ? config.aprendidos.medicamentos : [];

    const chips = [];
    reglas.forEach((r, idx) => {
      const txt = typeof r === "string" ? r : `${r.fecha ? `[${r.fecha}] ` : ""}${r.texto || ""}`;
      chips.push(`<div style="width:100%;background:rgba(99,102,241,0.1);border:1px solid #6366f1;border-radius:6px;padding:6px 8px;font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <span>🧠 ${escHtml(txt)}</span>
        <button type="button" onclick="borrarReglaAprendidaIA(${idx})" style="background:none;border:none;color:var(--danger);font-weight:bold;cursor:pointer;" title="Quitar">✖</button>
      </div>`);
    });

    if (palabrasFalla.length > 0) {
      chips.push(`<div style="width:100%;font-size:11px;color:var(--text-muted);margin-top:4px;"><b>🔎 Palabras de falla aprendidas:</b> ${palabrasFalla.map((p) => `<span style="display:inline-block;background:var(--warn-bg);color:var(--warn-text);padding:1px 6px;border-radius:6px;margin:2px;">${escHtml(p)}</span>`).join("")}</div>`);
    }

    const vocab = medsAp.slice(-8).concat(notasAp.slice(-6));
    if (vocab.length > 0) {
      chips.push(`<div style="width:100%;font-size:11px;color:var(--text-muted);margin-top:2px;"><b>📝 Vocabulario de planta:</b> ${vocab.map((v) => `<span style="display:inline-block;background:var(--input-bg);border:1px solid var(--border);padding:1px 6px;border-radius:6px;margin:2px;">${escHtml(v)}</span>`).join("")}</div>`);
    }

    cont.innerHTML = chips.length > 0
      ? chips.join("")
      : '<span class="text-muted" style="font-size:11.5px;">Aún sin aprendizajes guardados. Ejecuta "🧠 Analizar Todo con IA" para iniciar la memoria evolutiva.</span>';
  }

  // =========================================================================
  // 4C. CORRECCIÓN RESPONSIVE CONTACTOS DE EMERGENCIA (PC + CELULAR SIMÉTRICO)
  // =========================================================================
  function instalarRenderContactosSimetricoV672() {
    window.renderContactosSoloLecturaAjustes = function () {
      try { if (typeof asegurarEstructuraEmergencias === "function") asegurarEstructuraEmergencias(); } catch (e) {}
      const box = document.getElementById("boxContactosLecturaAjustes");
      if (!box || typeof config === "undefined" || !config) return;

      const limpiarTel = (t) => typeof limpiarTelefonoParaLlamada === "function"
        ? limpiarTelefonoParaLlamada(t)
        : String(t || "").replace(/[^0-9+]/g, "");

      const btnsEm = (config.contactosEmergencia || []).map((c) => `
        <div style="padding:8px 0; border-bottom:1px solid var(--border); display:grid; grid-template-columns:minmax(0, 1fr) 168px; align-items:center; gap:8px;">
          <span style="min-width:0; line-height:1.28; word-break:break-word; font-size:12.5px;"><b>${c.categoria === "INCENDIO" ? "🔥" : "🚑"} ${escHtml(c.nombre)}</b></span>
          <a href="tel:${escHtml(limpiarTel(c.telefono))}" class="btn-small btn-primary" style="text-decoration:none; width:100%; justify-content:center; padding:8px 8px; font-size:12px; white-space:nowrap !important; font-variant-numeric:tabular-nums;">📞 Llamar (${escHtml(c.telefono)})</a>
        </div>`
      ).join("");

      const puedeEditarCom = typeof esUsuarioComunicacionOAdmin === "function" && usuarioActivo()
        ? esUsuarioComunicacionOAdmin(usuarioActivo())
        : esAdminSeguro();

      const notaEdicion = puedeEditarCom
        ? `<button type="button" class="btn btn-info" style="margin-top:10px; margin-bottom:0; padding:10px; font-size:12.5px;" onclick="nav('control', document.getElementById('tabBtnControl')); cambiarFiltroHiloRecorrido('GRP', obtenerNombreGrupoComunicacionOficial());">✏️ Ir a Control de Comunicación para Editar Contactos y Nómina</button>`
        : `<p class="text-muted" style="font-size:11.5px; margin-top:8px;">La actualización mensual de teléfonos e importación de nómina se realiza desde el grupo <b>Comunicación</b> en la pestaña Control.</p>`;

      box.innerHTML = `
        ${btnsEm}
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px; align-items:stretch;">
          <button type="button" class="btn btn-success" style="margin:0; padding:9px 8px; font-size:12px; display:flex; align-items:center; justify-content:center;" onclick="descargarExcelEmpleadosActivos()">📥 Excel Empleados Activos</button>
          <button type="button" class="btn btn-primary" style="margin:0; padding:9px 8px; font-size:12px; display:flex; align-items:center; justify-content:center;" onclick="imprimirListaEvacuacionBomberos()">🚒 Planilla Evacuación Bomberos</button>
        </div>
        ${notaEdicion}
      `;
    };
  }

  // =========================================================================
  // 4D. OJO VISUAL AUTÓNOMO SILENCIOSO CON GEMINI VISION (TODOS LOS USUARIOS)
  // =========================================================================
  function ojoVisualPlantaHabilitado() {
    if (typeof config !== "undefined" && config && config.iaConfig && config.iaConfig.ojoVisualPlantaActivo === false) {
      return false;
    }
    return true;
  }

  window.toggleOjoVisualPlantaIA = async function (activo) {
    if (!esCreadorSeguro() || typeof config === "undefined" || !config) return;
    if (!config.iaConfig) config.iaConfig = {};
    config.iaConfig.ojoVisualPlantaActivo = !!activo;
    if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(CFG_KEY, JSON.stringify(config));
    if (typeof parchearSubnodoConfigNube === "function") {
      await parchearSubnodoConfigNube("iaConfig", { ojoVisualPlantaActivo: !!activo });
    }
    if (typeof mostrarToastGuardado === "function") {
      mostrarToastGuardado(activo ? "👁️ Ojo Visual silencioso activado en toda la planta" : "⏸️ Ojo Visual silencioso pausado");
    }
  };

  window.verCapturaOjoVisualSensorIA = async function (fotoId, usuarioNom = "", moduloNom = "") {
    if (!fotoId) return;
    const modal = document.getElementById("modalFotoRef");
    const imgEl = document.getElementById("imgModalFotoRef") || (modal ? modal.querySelector("img") : null);
    const titEl = document.getElementById("tituloModalFotoRef");
    if (!modal || !imgEl) return;

    if (titEl) titEl.innerText = `👁️ Captura Automática (${usuarioNom || "Usuario"} • ${moduloNom || "App"})`;
    imgEl.src = "";
    modal.classList.remove("hidden");

    try {
      const res = await fetch(`${FB_URL}/syso_photos/${encodeURIComponent(fotoId)}.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (data && data.img) {
        imgEl.src = data.img;
      } else {
        modal.classList.add("hidden");
        alert("⚠️ La captura automática ya no está disponible en la nube.");
      }
    } catch (e) {
      modal.classList.add("hidden");
      alert("❌ No se pudo cargar la captura automática.");
    }
  };

  function cargarHtml2CanvasBajoDemanda() {
    if (typeof window.html2canvas === "function") return Promise.resolve(window.html2canvas);
    if (html2canvasPromise) return html2canvasPromise;
    html2canvasPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = HTML2CANVAS_CDN;
      s.async = true;
      s.onload = () => resolve(typeof window.html2canvas === "function" ? window.html2canvas : null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
    return html2canvasPromise;
  }

  function obtenerSubcontextoVisualActual() {
    const vista = obtenerNombreVistaActiva();
    const modalAbierto = document.querySelector(".modal-overlay:not(.hidden)");
    if (modalAbierto && modalAbierto.id) return `modal_${modalAbierto.id}`;
    const accAbierto = document.querySelector(".view.active .accordion.active .acc-title-text");
    if (accAbierto) {
      const txt = (accAbierto.textContent || "").replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ ]/g, "").trim().slice(0, 22);
      if (txt) return `acc_${txt}`;
    }
    return vista;
  }

  function puedeEjecutarOjoVisualAhora(firmaPantalla, forzarPorAnomalia) {
    if (ojoVisualEnCurso) return false;
    if (!ojoVisualPlantaHabilitado()) return false;
    if (!usuarioActivo()) return false;
    if (document.visibilityState !== "visible") return false;

    const vista = obtenerNombreVistaActiva();
    if (!vista || vista === "login" || vista === "init") return false;

    // Nunca interferir mientras el operario escribe, edita o escanea un QR
    const tagAct = document.activeElement ? document.activeElement.tagName : "";
    if (tagAct === "INPUT" || tagAct === "TEXTAREA" || tagAct === "SELECT") return false;
    try { if (typeof camaraQRActiva !== "undefined" && camaraQRActiva) return false; } catch (e) {}
    try { if (typeof edicionActivaLock !== "undefined" && edicionActivaLock) return false; } catch (e) {}

    // No capturar si el panel privado Cerebro IA está abierto en la pantalla de Jack
    const cardIA = document.getElementById("cardCreatorIA");
    const accIA = cardIA ? cardIA.querySelector(".accordion.active") : null;
    if (vista === "ajustes" && accIA) return false;

    const apiKey = obtenerLlaveGeminiSeguraV670();
    if (!apiKey) return false;

    const ahora = Date.now();
    // Enfriamiento mínimo entre capturas silenciosas en el mismo dispositivo: 3 minutos (45s si hubo anomalía geométrica)
    const cooldownMs = forzarPorAnomalia ? 45000 : 180000;
    if ((ahora - ultimoOjoVisualTS) < cooldownMs) return false;

    // Límite diario seguro por dispositivo: máx. 4 auditorías visuales silenciosas por día (protege cuota y batería)
    const hoyKey = new Date().toISOString().slice(0, 10);
    try {
      const daily = JSON.parse(localStorage.getItem(OJO_VIS_DAILY_KEY) || "{}");
      if (daily.fecha === hoyKey && (daily.conteo || 0) >= 4) return false;
    } catch (e) {}

    // Evitar re-auditar exactamente la misma (versión + vista + subcontexto + resolución + tema) en 7 días
    try {
      const log = JSON.parse(localStorage.getItem(OJO_VIS_LOG_KEY) || "{}");
      const prevTS = log[firmaPantalla] || 0;
      if (prevTS && (ahora - prevTS) < (7 * 24 * 60 * 60 * 1000)) return false;
    } catch (e) {}

    return true;
  }

  function registrarOjoVisualEjecutado(firmaPantalla) {
    const ahora = Date.now();
    ultimoOjoVisualTS = ahora;
    const hoyKey = new Date().toISOString().slice(0, 10);
    try {
      const daily = JSON.parse(localStorage.getItem(OJO_VIS_DAILY_KEY) || "{}");
      const conteo = daily.fecha === hoyKey ? (daily.conteo || 0) + 1 : 1;
      localStorage.setItem(OJO_VIS_DAILY_KEY, JSON.stringify({ fecha: hoyKey, conteo }));
    } catch (e) {}
    try {
      const log = JSON.parse(localStorage.getItem(OJO_VIS_LOG_KEY) || "{}");
      log[firmaPantalla] = ahora;
      const keys = Object.keys(log);
      if (keys.length > 35) {
        keys.sort((a, b) => (log[a] || 0) - (log[b] || 0)).slice(0, keys.length - 35).forEach((k) => delete log[k]);
      }
      localStorage.setItem(OJO_VIS_LOG_KEY, JSON.stringify(log));
    } catch (e) {}
  }

  let ojoVisualIdleTimer = null;
  function programarOjoVisualAutonomoSilencioso(vistaNombre, pistasGeometricas = []) {
    clearTimeout(ojoVisualIdleTimer);
    if (!ojoVisualPlantaHabilitado() || !usuarioActivo()) return;

    const ver = window.SYSO_APP_VERSION || "V6.75";
    const sub = obtenerSubcontextoVisualActual();
    const tema = document.body.classList.contains("dark-mode") ? "dark" : "light";
    const pantalla = `${window.innerWidth}x${window.innerHeight}`;
    const firmaPantalla = `${ver}|${vistaNombre || obtenerNombreVistaActiva()}|${sub}|${pantalla}|${tema}`;
    const forzar = Array.isArray(pistasGeometricas) && pistasGeometricas.length > 0;

    if (!puedeEjecutarOjoVisualAhora(firmaPantalla, forzar)) return;

    ojoVisualIdleTimer = setTimeout(() => {
      const lanzar = () => ejecutarOjoVisualAutonomoSilencioso(vistaNombre || obtenerNombreVistaActiva(), firmaPantalla, pistasGeometricas);
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(lanzar, { timeout: 3500 });
      } else {
        lanzar();
      }
    }, 2600);
  }

  async function ejecutarOjoVisualAutonomoSilencioso(vistaNombre, firmaPantalla, pistasGeometricas = []) {
    const forzar = Array.isArray(pistasGeometricas) && pistasGeometricas.length > 0;
    if (!puedeEjecutarOjoVisualAhora(firmaPantalla, forzar)) return;

    ojoVisualEnCurso = true;
    try {
      const h2c = await cargarHtml2CanvasBajoDemanda();
      if (!h2c) return;

      // Re-verificar que el usuario no empezó a escribir ni abrió la cámara mientras cargaba la librería
      if (!puedeEjecutarOjoVisualAhora(firmaPantalla, forzar)) return;

      const canvasCap = await h2c(document.body, {
        logging: false,
        useCORS: true,
        allowTaint: false,
        scale: 0.72,
        x: 0,
        y: window.scrollY || 0,
        width: window.innerWidth,
        height: window.innerHeight,
        windowWidth: window.innerWidth,
        windowHeight: window.innerHeight,
        ignoreElements: (el) => {
          if (!el || !el.id) return false;
          return el.id === "cardCreatorIA" || el.id === "bannerAlertaIAAutonoma" || el.id === "toastFeedback";
        },
        onclone: (docClon) => {
          // Blindaje de privacidad: enmascarar cualquier PIN o clave API antes de renderizar
          docClon.querySelectorAll('input[type="password"], #inputGeminiApiKey, #loginPin, #nuevoUsuPin').forEach((inp) => {
            inp.value = "••••";
          });
        }
      });

      const dataUrl = canvasCap.toDataURL("image/jpeg", 0.58);
      if (!dataUrl || dataUrl.length < 2000) return;
      const b64Clean = dataUrl.split(",")[1];

      // Marcar como auditada antes de consultar para no reintentar en bucle si hay mala señal
      registrarOjoVisualEjecutado(firmaPantalla);

      const apiKey = obtenerLlaveGeminiSeguraV670();
      if (!apiKey) return;

      const disp = obtenerInfoDispositivoSensor();
      const tema = document.body.classList.contains("dark-mode") ? "Modo Noche" : "Modo Día";
      const subctx = obtenerSubcontextoVisualActual();
      const pistasTxt = pistasGeometricas.length > 0 ? pistasGeometricas.join(" ; ") : "Ninguna detectada por geometría";

      const promptSilencioso = `Eres el Ojo Visual IA autónomo de la app industrial "Gestión SySO" (${window.SYSO_APP_VERSION || "V6.75"}).
Observa esta captura tomada silenciosamente en un dispositivo real:
- Vista: ${vistaNombre} (${subctx})
- Dispositivo y pantalla: ${disp.etiqueta} | ${tema}
- Pistas del escáner geométrico: ${pistasTxt}

Evalúa como un diseñador UI/UX experto si hay problemas REALES que afecten la estética, lectura o practicidad:
- Botones desparejos en tamaño o altura, o algún botón que bajó a otro renglón rompiendo la fila.
- Textos cortados, superpuestos, muy apretados o con bajo contraste (difíciles de leer en ${tema}).
- Desorden visual, espacios mal aprovechados o fricciones evidentes de uso.
NO inventes problemas menores si la pantalla se ve limpia, ordenada y bien alineada.

Devuelve ÚNICAMENTE un JSON válido (sin texto fuera del JSON):
{
  "hayProblemas": true | false,
  "hallazgos": [
    {
      "categoria": "DISENO | ALINEACION | CONTRASTE | PRACTICIDAD | ANOMALIA",
      "gravedad": "ALTA | MEDIA",
      "problema": "Descripción breve y exacta de lo que se ve mal (máx 140 caracteres).",
      "solucion": "Ajuste concreto recomendado (máx 130 caracteres)."
    }
  ]
}`;

      const modActivo = (typeof config !== "undefined" && config.iaConfig && config.iaConfig.modeloActivo) || "";
      const candidatos = [modActivo, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]
        .filter((m, idx, arr) => m && arr.indexOf(m) === idx && !/tts|audio/i.test(m));

      let textoResp = "";
      for (let i = 0; i < candidatos.length; i++) {
        const mod = candidatos[i];
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mod)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: promptSilencioso },
                  { inlineData: { mimeType: "image/jpeg", data: b64Clean } }
                ]
              }],
              generationConfig: { temperature: 0.15, maxOutputTokens: 550 }
            })
          });
          if (!res.ok) continue;
          const data = await res.json();
          const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
            ? data.candidates[0].content.parts.map((p) => p.text || "").join("\n").trim()
            : "";
          if (txt) {
            textoResp = txt;
            break;
          }
        } catch (err) {}
      }

      const parsed = extraerJsonSeguro(textoResp);
      if (!parsed || !parsed.hayProblemas || !Array.isArray(parsed.hallazgos) || parsed.hallazgos.length === 0) {
        return;
      }

      // Guardar la captura liviana en /syso_photos/OJO_... (nodo ya autorizado) para que Jack pueda verla
      const fotoId = "OJO_" + hashCortoSensor(firmaPantalla);
      try {
        await fetch(`${FB_URL}/syso_photos/${encodeURIComponent(fotoId)}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ img: dataUrl, ts: Date.now() })
        });
      } catch (e) {}

      // Enviar hasta los 2 hallazgos más importantes a Sensores de Toda la Planta
      parsed.hallazgos.slice(0, 2).forEach((h, idxH) => {
        const prob = String(h.problema || "").trim();
        if (!prob) return;
        const cat = String(h.categoria || "DISENO").toUpperCase();
        const sol = String(h.solucion || "").trim().slice(0, 150);
        enviarEventoSensorANube(
          "OJO_VISUAL",
          `${vistaNombre} (${tema})`,
          `[${cat}] ${prob}`,
          `ojo_${firmaPantalla}_${idxH}`,
          false,
          { fotoId, solucion: sol, gravedad: h.gravedad || "MEDIA" }
        );
      });

      if (esCreadorSeguro()) {
        const paq = recopilarAnomaliasInstantaneas();
        actualizarAvisoProactivoCreador(paq);
      }
    } catch (e) {
      // Silencioso: nunca interrumpir ni mostrar alertas al operario
    } finally {
      ojoVisualEnCurso = false;
    }
  }

  function unificarPanelCerebroIA() {
    if (!esCreadorSeguro()) return;
    const cardIA = document.getElementById("cardCreatorIA");
    if (!cardIA) return;

    const titHeader = cardIA.querySelector(".acc-title-text");
    if (titHeader) titHeader.textContent = "🤖 Cerebro IA Autónomo y Diagnóstico (Jack Wiens)";

    ["panelAuditorIAGeminiV665", "panelCerebroIAUnificadoV666", "panelCerebroIAUnificadoV667", "panelCerebroIAUnificadoV668", "panelCerebroIAUnificadoV669"].forEach((oldId) => {
      const el = document.getElementById(oldId);
      if (el) el.remove();
    });

    const panelGemelo = document.getElementById("panelGemeloAutonomo");
    const tarjetaSimuladorVieja = panelGemelo ? panelGemelo.closest(".chart-card") : null;
    if (tarjetaSimuladorVieja) tarjetaSimuladorVieja.classList.add("hidden");

    const btnCopiarViejo = cardIA.querySelector('button[onclick*="copiarInformeDiagnosticoIA"]');
    if (btnCopiarViejo) btnCopiarViejo.classList.add("hidden");

    const boxVel = document.getElementById("boxTelemetriaTiemposV663");
    if (boxVel) {
      const bTit = boxVel.querySelector("b");
      if (bTit && bTit.textContent.includes("Monitor de Velocidad")) {
        bTit.textContent = `⚡ Monitor de Velocidad y Tiempos (${window.SYSO_APP_VERSION || "V6.75"})`;
      }
    }

    if (!document.getElementById("panelCerebroIAUnificadoV670") && tarjetaSimuladorVieja && tarjetaSimuladorVieja.parentElement) {
      const autoOn = pilotoAutomaticoActivo();
      const ojoOn = ojoVisualPlantaHabilitado();
      const div = document.createElement("div");
      div.id = "panelCerebroIAUnificadoV670";
      div.className = "chart-card";
      div.style.cssText = "border:2px solid #6366f1;";
      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
          <b style="color:#6366f1;font-size:13px;">🧠 Centro IA Unificado (Vigilancia, Ojo Visual y Delegación)</b>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <label style="display:flex;align-items:center;gap:4px;font-size:11.5px;margin:0;cursor:pointer;color:var(--text);">
              <input type="checkbox" id="chkPilotoAutoIA" ${autoOn ? "checked" : ""} onchange="togglePilotoAutomaticoIA(this.checked)" style="width:auto;transform:scale(1.1);">
              <span>🤖 Piloto Auto</span>
            </label>
            <label style="display:flex;align-items:center;gap:4px;font-size:11.5px;margin:0;cursor:pointer;color:var(--text);" title="Captura y audita visualmente pantallas en silencio en todos los dispositivos de la planta">
              <input type="checkbox" id="chkOjoVisualPlantaIA" ${ojoOn ? "checked" : ""} onchange="toggleOjoVisualPlantaIA(this.checked)" style="width:auto;transform:scale(1.1);">
              <span>👁️ Ojo Visual en Planta</span>
            </label>
          </div>
        </div>
        <p class="text-muted" style="font-size:11.5px;margin-bottom:8px;">Observa en silencio el diseño, contraste, trabas, clics repetidos y datos en los celulares de toda la planta, sin que nadie tenga que subir capturas.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <button type="button" id="btnAnalizarTodoIAV670" class="btn-small" style="background:#6366f1;padding:9px 10px;font-size:12px;" onclick="ejecutarCerebroIAUnificado(false)">🧠 Analizar Todo con IA</button>
          <button type="button" class="btn-small btn-info" style="padding:9px 10px;font-size:12px;" onclick="copiarReporteIAUnificado()">📋 Copiar para Gemini</button>
        </div>
        <div id="resultadoCerebroIAUnificado" class="hidden"></div>
      `;
      tarjetaSimuladorVieja.insertAdjacentElement("afterend", div);

      const paqActual = recopilarAnomaliasInstantaneas();
      renderResultadoPanelUnificado(
        paqActual,
        ultimoDiagnosticoObj ? ultimoDiagnosticoObj.parsed : null,
        ultimoDiagnosticoObj ? ultimoDiagnosticoObj.textoIA : "",
        ultimoDiagnosticoObj ? ultimoDiagnosticoObj.modeloUsado : "",
        false
      );
    }

    renderMemoriaEvolutivaVisible();
    if (typeof window.sysoIntegrarCompaIAEnPanel === "function") {
      window.sysoIntegrarCompaIAEnPanel();
    }
  }

  function evaluarVigilanciaAutonoma(permitirGemini = true) {
    if (!esCreadorSeguro()) return;
    const paquete = recopilarAnomaliasInstantaneas();
    actualizarAvisoProactivoCreador(paquete);

    if (!permitirGemini || !pilotoAutomaticoActivo() || auditoriaEnCurso) return;
    if (!obtenerLlaveGeminiSeguraV670()) return;

    const ahora = Date.now();
    const ultTS = parseInt(localStorage.getItem(AUTO_LAST_TS_KEY) || "0", 10);
    const ultSig = localStorage.getItem(AUTO_LAST_SIG_KEY) || "";
    const pasoMinimo = (ahora - ultTS) > 15 * 60 * 1000;
    const pasoDia = (ahora - ultTS) > 24 * 60 * 60 * 1000;
    const hayAnomaliaNueva = paquete.anomaliasLocales.length > 0 && paquete.firmaAnomalias !== ultSig;

    if ((hayAnomaliaNueva && pasoMinimo) || (pasoDia && paquete.controlesDelMes.length > 0)) {
      window.ejecutarCerebroIAUnificado(true);
    }
  }

  // =========================================================================
  // 5. INICIALIZACIÓN V6.70
  // =========================================================================
  function fijarVersionV670() {
    const ver = window.SYSO_APP_VERSION || "V6.75";
    document.title = `Gestión SySO ${ver} - Industrial Cloud IA`;
    const badge = document.querySelector(".version-badge");
    if (badge) badge.innerText = ver;
  }

  function instalarEscudoArrastreModalesGlobal() {
    if (window._sysoModalDragGuardV670) return;
    window._sysoModalDragGuardV670 = true;
    let inicioDentroDeModal = false;

    document.addEventListener("mousedown", (ev) => {
      inicioDentroDeModal = !!(ev.target && ev.target.closest && ev.target.closest(".modal-content"));
    }, true);

    document.addEventListener("touchstart", (ev) => {
      inicioDentroDeModal = !!(ev.target && ev.target.closest && ev.target.closest(".modal-content"));
    }, { capture: true, passive: true });

    document.addEventListener("click", (ev) => {
      if (inicioDentroDeModal && ev.target && ev.target.classList && ev.target.classList.contains("modal-overlay")) {
        ev.stopImmediatePropagation();
        ev.preventDefault();
      }
      inicioDentroDeModal = false;
    }, true);
  }

  // Puente limpio para el módulo compañero (compa-ia.js)
  window.sysoEnviarEventoSensorPlanta = enviarEventoSensorANube;
  window.sysoObtenerPaqueteIA = recopilarAnomaliasInstantaneas;
  window.sysoObtenerSensoresPlanta = function () { return sensoresPlantaNube || []; };
  window.sysoRecargarSensoresPlanta = cargarSensoresPlantaDesdeNube;
  window.sysoObtenerLlaveGemini = obtenerLlaveGeminiSeguraV670;
  window.sysoDetectarContradiccion = detectarContradiccionRegistro;
  window.sysoRefrescarAvisoCreador = function () {
    try { actualizarAvisoProactivoCreador(recopilarAnomaliasInstantaneas()); } catch (e) {}
  };

  function iniciarModuloV670() {
    instalarRenderContactosSimetricoV672();
    instalarEscudoArrastreModalesGlobal();
    instalarSensoresGlobalesPlanta();
    asegurarModalesEditarHistorial();
    vincularEventosDelegadosHistorial();
    obtenerInputBuscadorHistorial();
    window.renderHistorial = renderHistorialAgrupadoV670;

    if (typeof window.renderPanelTelemetriaIA === "function" && !window._sysoTelWrapV670) {
      const origTel = window.renderPanelTelemetriaIA;
      window._sysoTelWrapV670 = true;
      window.renderPanelTelemetriaIA = function () {
        const r = origTel.apply(this, arguments);
        unificarPanelCerebroIA();
        renderMemoriaEvolutivaVisible();
        return r;
      };
    }

    if (typeof window.nav === "function" && !window._sysoNavIAWrapV670) {
      const origNav = window.nav;
      window._sysoNavIAWrapV670 = true;
      window.nav = function (vista) {
        const vistaAnterior = obtenerNombreVistaActiva();
        if (vista && vista !== vistaAnterior) {
          const trabajoPend = detectarTrabajoSinGuardarEnCurso();
          if (trabajoPend && usuarioActivo()) {
            enviarEventoSensorANube(
              "SALIDA_INESPERADA",
              trabajoPend.modulo,
              `Salió a "${vista}" dejando ${trabajoPend.contexto}`,
              `nav_${trabajoPend.clave}`
            );
          }
        }
        const r = origNav.apply(this, arguments);
        setTimeout(() => {
          ejecutarSensorMargenesTodos(vista);
          if (esCreadorSeguro()) {
            if (vista === "ajustes") {
              cargarSensoresPlantaDesdeNube().then(() => unificarPanelCerebroIA());
            }
            evaluarVigilanciaAutonoma(false);
          }
        }, 650);
        return r;
      };
    }

    if (typeof window.borrarRegistroBitacora === "function" && !window._sysoDelWrapV670) {
      const origBorrar = window.borrarRegistroBitacora;
      window._sysoDelWrapV670 = true;
      window.borrarRegistroBitacora = async function () {
        const dbAntes = (JSON.parse(localStorage.getItem(DB_KEY) || "[]")).length;
        const r = await origBorrar.apply(this, arguments);
        const dbDesp = (JSON.parse(localStorage.getItem(DB_KEY) || "[]")).length;
        if (dbDesp < dbAntes && typeof config !== "undefined" && config) {
          if (!config.telemetria) config.telemetria = {};
          config.telemetria.registrosBorrados = (config.telemetria.registrosBorrados || 0) + 1;
          if (typeof parchearSubnodoConfigNube === "function") parchearSubnodoConfigNube("telemetria", config.telemetria);
        }
        return r;
      };
    }

    fijarVersionV670();
    unificarPanelCerebroIA();

    setTimeout(() => {
      fijarVersionV670();
      unificarPanelCerebroIA();
      if (document.getElementById("view-historial") && document.getElementById("view-historial").classList.contains("active")) {
        renderHistorialAgrupadoV670();
      }
      if (typeof window.renderContactosSoloLecturaAjustes === "function") {
        window.renderContactosSoloLecturaAjustes();
      }
      ejecutarSensorMargenesTodos(obtenerNombreVistaActiva());
      if (esCreadorSeguro()) {
        cargarSensoresPlantaDesdeNube().then(() => {
          unificarPanelCerebroIA();
          evaluarVigilanciaAutonoma(true);
        });
      }
    }, 1200);

    setInterval(() => {
      if (!esCreadorSeguro()) return;
      if (!document.getElementById("panelCerebroIAUnificadoV670")) unificarPanelCerebroIA();
      if (document.visibilityState === "visible") {
        cargarSensoresPlantaDesdeNube().then(() => evaluarVigilanciaAutonoma(true));
      }
    }, 45000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarModuloV670, 650));
  } else {
    setTimeout(iniciarModuloV670, 650);
  }
})();
