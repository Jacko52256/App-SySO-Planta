// =========================================================================
// MÓDULO HISTORIAL AGRUPADO + EDICIÓN DE REGISTROS + AUDITOR IA REAL (V6.65)
// =========================================================================
(function () {
  const FB_URL = "https://syso-industrial-default-rtdb.firebaseio.com";
  const PALABRAS_FALLA_REGEX = /\b(obstruid[oa]|rot[oa]|danad[oa]|dañad[oa]|vencid[oa]|agotad[oa]|despresurizad[oa]|falta|faltante|sin presion|sin presión|apaga|no enciende|no funciona|fuga|pierde|perdida|pérdida|oxid[oa]|óxido|corrosi[oó]n|trabado|trabada|bloquead[oa]|ilegible|mal estado|deteriorad[oa]|floj[oa]|caid[oa]|caíd[oa]|quemad[oa])\b/i;

  window.histSeccionesAbiertas = window.histSeccionesAbiertas || {};
  window.histGruposAbiertos = window.histGruposAbiertos || {};

  let indiceHistorial = {};
  let modoHistorialActual = "CONTROLADOS";
  let ultimoInformeAuditorTexto = "";
  let registroEnEdicion = null;

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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

  function puedeEditarRegistro(r) {
    const u = usuarioActivo();
    if (!u || !r) return false;
    if (u.rol === "Admin") return true;
    const hoy = typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().soloFecha : "";
    const esMismoDia = hoy && String(r.Fecha || "").startsWith(hoy);
    const esPropio = String(r.Inspector || "").trim().toLowerCase() === String(u.nombre || "").trim().toLowerCase();
    return !!(esMismoDia && esPropio);
  }

  function detectarContradiccionRegistro(r) {
    if (!r) return null;
    const vals = Object.values(r.Controles || {});
    const esFalla = vals.includes("Falla");
    const esRecarga = vals.includes("Recarga") || String(r.Observaciones || "").includes("[EN RECARGA]");
    const obs = String(r.Observaciones || "").trim();
    if (!esFalla && !esRecarga && obs && PALABRAS_FALLA_REGEX.test(obs)) {
      const m = obs.match(PALABRAS_FALLA_REGEX);
      return `Marcado OK pero la nota menciona "${m ? m[0] : obs}"`;
    }
    if (esFalla && !String(r.Detalle_Fallas || "").trim()) {
      return "Marcado con Falla pero sin motivo detallado";
    }
    return null;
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
    if (inp && !inp.dataset.boundV665) {
      inp.dataset.boundV665 = "1";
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
    const soyCreador = esCreadorSeguro();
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
      const btnDel = soyCreador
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

  function renderHistorialAgrupadoV665() {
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
      const ordenados = [...filtradosBase].reverse();
      ordenados.forEach((r) => {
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

    const abrirTodos = txtBusq.length > 0 || totalItems <= 6 || fEst === "FALLA" || fEst === "RECARGA" || fEst === "VENCIDO";

    const barraTop = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;font-size:12px;">
        <span class="text-muted"><b>${totalItems}</b> ${modoHistorialActual === "PENDIENTES" ? "pendiente(s)" : "registro(s)"} en <b>${seccionesOrd.length}</b> sección(es)</span>
        <div style="display:flex;gap:5px;">
          <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:3px 8px;font-size:11px;" data-hact="expandir-todo">📂 Expandir</button>
          <button type="button" class="btn-small btn-outline" style="color:var(--text-muted);border:1px solid var(--border);padding:3px 8px;font-size:11px;" data-hact="contraer-todo">📁 Contraer</button>
        </div>
      </div>`;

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

    lista.innerHTML = barraTop + htmlSecciones.join("");
  }

  function vincularEventosDelegadosHistorial() {
    const lista = document.getElementById("listaBitacora");
    if (!lista || lista.dataset.delegadoV665) return;
    lista.dataset.delegadoV665 = "1";

    lista.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-hact]");
      if (!btn || !lista.contains(btn)) return;
      const act = btn.dataset.hact;

      if (act === "expandir-todo") {
        Object.keys(indiceHistorial).forEach((sec) => {
          window.histSeccionesAbiertas[sec] = true;
          Object.keys(indiceHistorial[sec].grupos).forEach((g) => { window.histGruposAbiertos[`${sec}__${g}`] = true; });
        });
        renderHistorialAgrupadoV665();
        return;
      }

      if (act === "contraer-todo") {
        window.histSeccionesAbiertas = {};
        window.histGruposAbiertos = {};
        const inp = obtenerInputBuscadorHistorial();
        if (inp) inp.value = "";
        renderHistorialAgrupadoV665();
        return;
      }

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
  // 2. MODAL DE EDICIÓN DE REGISTROS DE HISTORIAL (CON SINCRONIZACIÓN FIREBASE)
  // =========================================================================
  function asegurarModalEditarHistorial() {
    if (document.getElementById("modalEditarHistorialSySO")) return;
    const modal = document.createElement("div");
    modal.id = "modalEditarHistorialSySO";
    modal.className = "modal-overlay hidden";
    modal.onclick = (e) => { if (e.target === modal) cerrarModalEditarHistorial(); };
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
          <label style="font-size:12px;color:var(--danger);">⚠️ Detalle de Fallas (si hay algún punto en Falla):</label>
          <input type="text" id="inputEditHistFallas" placeholder="Ej. Extintor obstruido / Luz no enciende" style="padding:8px;font-size:13px;">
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

  function actualizarAvisoContradiccionModal() {
    const box = document.getElementById("alertaContradiccionEditHist");
    const obsEl = document.getElementById("inputEditHistObs");
    if (!box || !obsEl) return;
    const selects = document.querySelectorAll("#contenedorPuntosEditHist select");
    let hayFalla = false;
    selects.forEach((s) => { if (s.value === "Falla") hayFalla = true; });
    const obs = obsEl.value.trim();
    if (!hayFalla && obs && PALABRAS_FALLA_REGEX.test(obs)) {
      const m = obs.match(PALABRAS_FALLA_REGEX);
      box.innerHTML = `🧠 <b>Posible contradicción detectada:</b> Todos los puntos figuran en <b>OK</b> pero la nota dice <i>"${escHtml(m ? m[0] : obs)}"</i>. Si corresponde una falla, cambia el punto afectado a <b>🚨 Con Falla</b>.`;
      box.classList.remove("hidden");
    } else {
      box.classList.add("hidden");
    }
  }

  function abrirModalEditarHistorial(uid, idEquipo, fecha) {
    asegurarModalEditarHistorial();
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const idx = db.findIndex((r) => (uid && r.uid === uid) || (r.ID_Equipo === idEquipo && r.Fecha === fecha));
    if (idx === -1) return alert("⚠️ No se encontró el registro en memoria local. Toca actualizar en la nube e intenta de nuevo.");

    const r = db[idx];
    if (!puedeEditarRegistro(r)) return alert("⛔ Solo los Administradores (o el inspector original en el mismo día) pueden editar este control.");
    registroEnEdicion = { uid: r.uid || "", idEquipo: r.ID_Equipo, fecha: r.Fecha };

    const meta = document.getElementById("infoMetaEditHist");
    if (meta) {
      meta.innerHTML = `<b>${escHtml(r.ID_Equipo)}</b> — ${escHtml(r.Seccion)} (${escHtml(r.Grupo)})<br>👷 Inspector original: <b>${escHtml(r.Inspector)}</b> | 🕒 ${escHtml(r.Fecha)}`;
    }

    const contPuntos = document.getElementById("contenedorPuntosEditHist");
    const paramsGrupo = (typeof config !== "undefined" && config.grupos && config.grupos[r.Grupo]) || [];
    const clavesCtrl = Object.keys(r.Controles || {});
    const totalPts = Math.max(paramsGrupo.length, clavesCtrl.length);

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
            </div>
          `);
        }
        contPuntos.innerHTML = htmlPts.join("");
        contPuntos.querySelectorAll("select").forEach((s) => s.addEventListener("change", actualizarAvisoContradiccionModal));
      }
    }

    const inpF = document.getElementById("inputEditHistFallas");
    const inpO = document.getElementById("inputEditHistObs");
    if (inpF) inpF.value = r.Detalle_Fallas || "";
    if (inpO) {
      inpO.value = r.Observaciones || "";
      inpO.oninput = actualizarAvisoContradiccionModal;
    }

    actualizarAvisoContradiccionModal();
    document.getElementById("modalEditarHistorialSySO").classList.remove("hidden");
  }

  function cerrarModalEditarHistorial() {
    registroEnEdicion = null;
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

    document.querySelectorAll("#contenedorPuntosEditHist .sel-edit-hist-pt").forEach((sel) => {
      const clave = sel.dataset.clave;
      const nom = sel.dataset.nombre;
      const val = sel.value;
      nuevosControles[clave] = val;
      if (val === "Falla") { hayFalla = true; fallasAuto.push(nom); }
      if (val === "Recarga") hayRecarga = true;
    });

    const inpF = document.getElementById("inputEditHistFallas");
    const inpO = document.getElementById("inputEditHistObs");
    let detalleFallas = inpF ? inpF.value.trim().replace(/;/g, ",") : "";
    let obs = inpO ? inpO.value.trim().replace(/;/g, ",").replace(/(\r\n|\n|\r)/gm, " ") : "";

    if (hayFalla && !detalleFallas) {
      detalleFallas = obs ? `${fallasAuto.join(", ")}: ${obs}` : fallasAuto.join(" | ");
    }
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

    // Reconciliar estado actual de fallas y recarga usando el registro más reciente del equipo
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
    renderHistorialAgrupadoV665();
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado(`✅ Control de ${r.ID_Equipo} actualizado`);
  };

  // =========================================================================
  // 3. AUDITOR IA REAL CON GEMINI (DATOS + UX + RADIOGRAFÍA DE MÁRGENES)
  // =========================================================================
  function obtenerLlaveGeminiSeguraV665() {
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

  window.ejecutarRadiografiaMargenesDOM = function () {
    const anchoVentana = window.innerWidth;
    const altoVentana = window.innerHeight;
    const hallazgos = [];
    const scrollHorizontalPx = Math.max(0, Math.round(document.documentElement.scrollWidth - anchoVentana));
    if (scrollHorizontalPx > 2) {
      hallazgos.push(`Desborde horizontal global de la página: +${scrollHorizontalPx}px (pantalla ${anchoVentana}x${altoVentana}px)`);
    }

    const vistaActiva = document.querySelector(".view.active");
    const nombreVista = vistaActiva ? vistaActiva.id : "general";
    const selectores = ".header button, .view.active .card, .view.active button, .view.active select, .view.active input, .view.active .accordion-header, .view.active .sub-grupo-header";
    const els = document.querySelectorAll(selectores);
    let revisados = 0;

    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      revisados++;
      const nombreEl = (el.innerText || el.placeholder || el.id || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40);

      if (rect.right > anchoVentana + 2) {
        hallazgos.push(`Corte en borde derecho (+${Math.round(rect.right - anchoVentana)}px): [${el.tagName}] "${nombreEl}"`);
      } else if (rect.left < -2) {
        hallazgos.push(`Desborde izquierdo (${Math.round(rect.left)}px): [${el.tagName}] "${nombreEl}"`);
      }

      const cardPadre = el.closest(".card");
      if (cardPadre && el !== cardPadre) {
        const rc = cardPadre.getBoundingClientRect();
        if (rc.width > 0 && rect.right > rc.right + 3) {
          hallazgos.push(`Elemento supera el margen de su tarjeta (+${Math.round(rect.right - rc.right)}px): "${nombreEl}"`);
        }
      }

      const st = window.getComputedStyle(el);
      if ((el.tagName === "BUTTON" || el.tagName === "SELECT") && st.overflowX === "hidden" && el.scrollWidth > el.clientWidth + 6) {
        hallazgos.push(`Texto recortado dentro de ${el.tagName} (+${el.scrollWidth - el.clientWidth}px): "${nombreEl}"`);
      }
    }

    // Detectar solapamiento entre botones vecinos
    const barras = document.querySelectorAll(".header-actions, .view.active .action-btns");
    barras.forEach((barra) => {
      const btns = Array.from(barra.querySelectorAll("button, a")).filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) {
          const a = btns[i].getBoundingClientRect();
          const b = btns[j].getBoundingClientRect();
          const solapa = !(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1);
          if (solapa) {
            const na = (btns[i].innerText || btns[i].id || "Botón").replace(/\s+/g, " ").trim().slice(0, 22);
            const nb = (btns[j].innerText || btns[j].id || "Botón").replace(/\s+/g, " ").trim().slice(0, 22);
            hallazgos.push(`Botones encimados/solapados: "${na}" y "${nb}"`);
          }
        }
      }
    });

    return {
      pantalla: `${anchoVentana}x${altoVentana}px`,
      vistaActiva: nombreVista,
      elementosRevisados: revisados,
      scrollHorizontalPx,
      problemas: [...new Set(hallazgos)].slice(0, 20)
    };
  };

  function construirPaqueteAuditoriaReal() {
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const mesActual = (document.getElementById("filtroHistMes") && document.getElementById("filtroHistMes").value)
      || (typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().mesISO : "");
    const controlesMes = db.filter((r) => (typeof parsearMesDeRegistro === "function" ? parsearMesDeRegistro(r) === mesActual : true));

    const contradiccionesLocales = [];
    const resumenControles = controlesMes.slice(-80).map((r) => {
      const vals = Object.values(r.Controles || {});
      const estado = vals.includes("Falla") ? "FALLA" : (vals.includes("Recarga") ? "RECARGA" : "OK");
      const contra = detectarContradiccionRegistro(r);
      if (contra) contradiccionesLocales.push(`${r.ID_Equipo} (${r.Seccion}/${r.Grupo}, Insp: ${r.Inspector}): ${contra}`);
      return {
        id: r.ID_Equipo,
        sec: r.Seccion,
        grp: r.Grupo,
        estado,
        falla: r.Detalle_Fallas || "",
        nota: r.Observaciones || "",
        insp: r.Inspector,
        fecha: r.Fecha,
        fraude: r.Alerta_Fraude || "NO",
        editado: r.EditadoPor ? `${r.EditadoPor} (${r.EditadoFecha})` : ""
      };
    });

    const idsFisicos = Object.keys((config && config.equipos) || {}).filter((id) => typeof esEquipoVirtualComunicacion !== "function" || !esEquipoVirtualComunicacion(id));
    let sinUbicacion = 0, sinFotoRef = 0, vencidosInv = 0;
    idsFisicos.forEach((id) => {
      const eq = config.equipos[id];
      if (!eq.ubicacion || eq.ubicacion === "S/D" || eq.ubicacion === "Pendiente en terreno") sinUbicacion++;
      if (!eq.tieneFotoRef) sinFotoRef++;
      if (typeof verificarEquipoTieneVencidos === "function" && verificarEquipoTieneVencidos(eq).vencido) vencidosInv++;
    });

    return {
      version: "V6.65",
      mesAnalizado: mesActual,
      inventario: {
        totalEquiposFisicos: idsFisicos.length,
        secciones: (config && config.secciones) || [],
        fallasActivas: Object.keys((config && config.fallas) || {}).length,
        vencidosOAgotados: vencidosInv,
        sinUbicacion,
        sinFotoRef
      },
      telemetriaUso: (config && config.telemetria) || {},
      rendimiento: window._sysoPerfStatsV663 || {},
      radiografiaMargenes: window.ejecutarRadiografiaMargenesDOM(),
      contradiccionesDetectadasLocalmente: contradiccionesLocales,
      controlesDelMes: resumenControles
    };
  }

  function formatearRespuestaGeminiHtml(texto) {
    return escHtml(texto)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/^###\s+(.+)$/gm, '<div style="font-weight:bold;color:var(--primary);margin-top:8px;font-size:13px;">$1</div>')
      .replace(/^##\s+(.+)$/gm, '<div style="font-weight:bold;color:var(--primary);margin-top:10px;font-size:13.5px;">$1</div>')
      .replace(/\n/g, "<br>");
  }

  window.ejecutarAuditoriaRealConGemini = async function (soloLocal = false) {
    const boxRes = document.getElementById("resultadoAuditorIAGemini");
    const btnAud = document.getElementById("btnEjecutarAuditorIAGemini");
    if (!boxRes) return;

    const paquete = construirPaqueteAuditoriaReal();
    const rad = paquete.radiografiaMargenes;

    const htmlLocal = `
      <div style="background:var(--card-bg);border:1px solid var(--border);border-radius:8px;padding:9px;margin-bottom:8px;">
        <b style="color:var(--primary);">🔎 Escaneo Instantáneo (${escHtml(paquete.mesAnalizado)} — Pantalla ${escHtml(rad.pantalla)}):</b>
        <ul style="margin:6px 0 0 18px;padding:0;font-size:12px;line-height:1.45;">
          <li><b>Contradicciones en controles:</b> ${paquete.contradiccionesDetectadasLocalmente.length > 0 ? `<span style="color:var(--danger);font-weight:bold;">${paquete.contradiccionesDetectadasLocalmente.length} detectada(s)</span>` : '<span style="color:var(--success);font-weight:bold;">0 detectadas</span>'}</li>
          ${paquete.contradiccionesDetectadasLocalmente.map((c) => `<li style="color:#b45309;">⚠️ ${escHtml(c)}</li>`).join("")}
          <li><b>Márgenes y diseño (${rad.elementosRevisados} elementos):</b> ${rad.problemas.length > 0 ? `<span style="color:var(--danger);font-weight:bold;">${rad.problemas.length} problema(s)</span>` : '<span style="color:var(--success);font-weight:bold;">Sin desbordes ni cortes en esta vista</span>'}</li>
          ${rad.problemas.map((p) => `<li style="color:var(--danger);">📐 ${escHtml(p)}</li>`).join("")}
        </ul>
      </div>`;

    if (soloLocal) {
      ultimoInformeAuditorTexto = `RADIOGRAFÍA SYSO (${paquete.mesAnalizado} - ${rad.pantalla})\nContradicciones: ${paquete.contradiccionesDetectadasLocalmente.join(" | ") || "Ninguna"}\nMárgenes: ${rad.problemas.join(" | ") || "Sin desbordes"}`;
      boxRes.innerHTML = htmlLocal;
      boxRes.classList.remove("hidden");
      return;
    }

    const apiKey = obtenerLlaveGeminiSeguraV665();
    if (!apiKey) {
      boxRes.innerHTML = htmlLocal + '<div class="alert-warning" style="margin:0;">⚠️ Guarda primero tu llave de Google AI Studio arriba para que Gemini realice el razonamiento completo.</div>';
      boxRes.classList.remove("hidden");
      return;
    }

    if (btnAud) { btnAud.disabled = true; btnAud.innerText = "⏳ Gemini auditando app y datos..."; }
    boxRes.innerHTML = htmlLocal + '<div style="padding:10px;text-align:center;font-size:12px;color:var(--primary);font-weight:bold;">🧠 Consultando a Gemini en vivo sobre tus controles, telemetría y márgenes...</div>';
    boxRes.classList.remove("hidden");

    const promptAuditor = `Eres un auditor experto en aplicaciones industriales SySO (Seguridad y Salud Ocupacional), calidad de datos y diseño UX móvil/PC.
Analiza el siguiente JSON real de la app Gestión SySO (${paquete.version}) y responde en español, de forma directa, concreta y sin relleno:

1) 🚨 Contradicciones y Errores en Registros del Mes (revisa si algún equipo marcado OK tiene nota que indica falla, obstrucción, daño, falta de detalle o anomalías de tiempo/duplicados; nombra los códigos exactos).
2) 📐 Márgenes, Botones y Experiencia Visual (analiza la radiografía DOM recibida y advierte qué corregir).
3) ⚙️ Fricciones Operativas y Mejoras de Flujo (analiza telemetría: controles editados/borrados, fallas revertidas, cargas manuales, QRs dañados, cobertura del mes).
4) 🛠️ Top 3 Acciones Concretas para Mejorar la App (en orden de prioridad, listas para pedirle al desarrollador).

DATOS REALES DE LA APP:
${JSON.stringify(paquete)}`;

    const modActivo = (typeof config !== "undefined" && config.iaConfig && config.iaConfig.modeloActivo) || "";
    const candidatos = [modActivo, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]
      .filter((m, idx, arr) => m && arr.indexOf(m) === idx && !/omni|tts|live|image|audio/i.test(m));

    let textoIA = "";
    let modeloUsado = "";
    let ultimoErr = "";

    for (let i = 0; i < candidatos.length; i++) {
      const mod = candidatos[i];
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mod)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptAuditor }] }],
            generationConfig: { temperature: 0.25, maxOutputTokens: 1200 }
          })
        });
        if (!res.ok) {
          ultimoErr = `${mod}: HTTP ${res.status}`;
          continue;
        }
        const data = await res.json();
        const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
          ? data.candidates[0].content.parts.map((p) => p.text || "").join("\n").trim()
          : "";
        if (txt) {
          textoIA = txt;
          modeloUsado = mod;
          break;
        }
      } catch (err) {
        ultimoErr = String(err.message || err);
      }
    }

    if (btnAud) { btnAud.disabled = false; btnAud.innerText = "🧠 Auditar App y Datos con Gemini"; }

    if (!textoIA) {
      boxRes.innerHTML = htmlLocal + `<div class="alert-danger" style="margin:0;font-size:12px;">❌ No se pudo completar la consulta a Gemini (${escHtml(ultimoErr || "Error de conexión")}). El escaneo local superior sigue siendo válido.</div>`;
      return;
    }

    ultimoInformeAuditorTexto = `=== AUDITORÍA REAL GEMINI (${modeloUsado}) — GESTIÓN SySO V6.65 ===\nFecha: ${new Date().toLocaleString()}\n\n${textoIA}`;

    boxRes.innerHTML = htmlLocal + `
      <div style="background:var(--input-bg);border:1.5px solid #6366f1;border-radius:8px;padding:10px;font-size:12.5px;line-height:1.48;word-break:break-word;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
          <b style="color:#6366f1;">🧠 Diagnóstico Real Gemini (${escHtml(modeloUsado)}):</b>
          <button type="button" class="btn-small btn-info" onclick="copiarUltimoDiagnosticoGeminiV665()">📋 Copiar Diagnóstico</button>
        </div>
        <div>${formatearRespuestaGeminiHtml(textoIA)}</div>
      </div>`;

    // Guardar resumen en memoria evolutiva de Firebase
    try {
      if (typeof config !== "undefined" && config) {
        if (!config.iaConfig) config.iaConfig = {};
        if (!Array.isArray(config.iaConfig.bitacoraAprendizaje)) config.iaConfig.bitacoraAprendizaje = [];
        config.iaConfig.bitacoraAprendizaje.push({
          fecha: typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().fechaHora : new Date().toLocaleString(),
          modelo: modeloUsado,
          contradicciones: paquete.contradiccionesDetectadasLocalmente.length,
          problemasMargen: rad.problemas.length,
          resumen: textoIA.slice(0, 320)
        });
        if (config.iaConfig.bitacoraAprendizaje.length > 10) {
          config.iaConfig.bitacoraAprendizaje = config.iaConfig.bitacoraAprendizaje.slice(-10);
        }
        if (typeof parchearSubnodoConfigNube === "function") {
          parchearSubnodoConfigNube("iaConfig", { bitacoraAprendizaje: config.iaConfig.bitacoraAprendizaje });
        }
      }
    } catch (e) {}
  };

  window.copiarUltimoDiagnosticoGeminiV665 = function () {
    if (!ultimoInformeAuditorTexto) return alert("Primero ejecuta el Auditor IA con Gemini.");
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ultimoInformeAuditorTexto)
        .then(() => {
          if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("📋 Diagnóstico IA copiado al portapapeles");
          else alert("✅ Diagnóstico copiado.");
        })
        .catch(() => prompt("Copia el diagnóstico:", ultimoInformeAuditorTexto));
    } else {
      prompt("Copia el diagnóstico:", ultimoInformeAuditorTexto);
    }
  };

  function inyectarPanelAuditorIA() {
    if (!esCreadorSeguro()) return;
    if (document.getElementById("panelAuditorIAGeminiV665")) return;
    const panelGemelo = document.getElementById("panelGemeloAutonomo");
    const tarjetaBase = panelGemelo ? panelGemelo.closest(".chart-card") : null;
    if (!tarjetaBase || !tarjetaBase.parentElement) return;

    const div = document.createElement("div");
    div.id = "panelAuditorIAGeminiV665";
    div.className = "chart-card";
    div.style.cssText = "border:2px solid #6366f1; margin-top:8px;";
    div.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <b style="color:#6366f1;font-size:13px;">🧠 Auditor IA Real (Gemini Live — Contradicciones, UX y Márgenes):</b>
        <div class="action-btns">
          <button type="button" id="btnEjecutarAuditorIAGemini" class="btn-small" style="background:#6366f1;" onclick="ejecutarAuditoriaRealConGemini(false)">🧠 Auditar App y Datos con Gemini</button>
          <button type="button" class="btn-small btn-info" onclick="ejecutarAuditoriaRealConGemini(true)">📐 Radiografía Márgenes</button>
        </div>
      </div>
      <p class="text-muted" style="font-size:11.5px;margin-bottom:8px;">Analiza controles reales del mes (detecta contradicciones como OK con nota de falla), telemetría de fricción y desbordes de márgenes en píxeles reales.</p>
      <div id="resultadoAuditorIAGemini" class="hidden"></div>
    `;
    tarjetaBase.insertAdjacentElement("afterend", div);
  }

  // =========================================================================
  // 4. INICIALIZACIÓN Y CONEXIÓN LIMPIA (V6.65)
  // =========================================================================
  function fijarVersionV665() {
    document.title = "Gestión SySO V6.65 - Industrial Cloud IA";
    const badge = document.querySelector(".version-badge");
    if (badge) badge.innerText = "V6.65";
  }

  function iniciarModuloHistorialIAV665() {
    asegurarModalEditarHistorial();
    vincularEventosDelegadosHistorial();
    obtenerInputBuscadorHistorial();

    // Reemplazar renderHistorial para usar agrupación 1° Sección ➔ 2° Grupo + botón Editar
    window.renderHistorial = renderHistorialAgrupadoV665;

    // Registrar telemetría de borrados en Historial para el Auditor IA
    if (typeof window.borrarRegistroBitacora === "function" && !window._sysoDelWrapV665) {
      const origBorrar = window.borrarRegistroBitacora;
      window._sysoDelWrapV665 = true;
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

    inyectarPanelAuditorIA();
    fijarVersionV665();
    setTimeout(() => {
      fijarVersionV665();
      inyectarPanelAuditorIA();
      if (document.getElementById("view-historial") && document.getElementById("view-historial").classList.contains("active")) {
        renderHistorialAgrupadoV665();
      }
    }, 900);

    setInterval(() => {
      if (esCreadorSeguro() && !document.getElementById("panelAuditorIAGeminiV665")) {
        inyectarPanelAuditorIA();
      }
    }, 4000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarModuloHistorialIAV665, 650));
  } else {
    setTimeout(iniciarModuloHistorialIAV665, 650);
  }
})();
