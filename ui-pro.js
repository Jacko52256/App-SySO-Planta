// =========================================================================
// MÓDULO UI PRO (V6.80): PANTALLA COMPLETA MÓVIL + PALETA SOBRIA + QR ARRIBA + RECORRIDO
// =========================================================================
(function () {
  function inyectarEstilosProfesionalesV677() {
    let tag = document.getElementById("sysoThemeProV680");
    if (!tag) {
      tag = document.createElement("style");
      tag.id = "sysoThemeProV680";
      document.head.appendChild(tag);
    }

    tag.textContent = `
      /* === 1. PALETA INDUSTRIAL SOBRIA Y UNIFICADA (MODO DÍA) === */
      :root {
        --bg: #f1f5f9;
        --primary: #1e3a5f;
        --primary-soft: #2563eb;
        --accent: #d97706;
        --danger: #dc2626;
        --success: #15803d;
        --edit: #0369a1;
        --text: #0f172a;
        --text-muted: #475569;
        --card-bg: #ffffff;
        --input-bg: #f8fafc;
        --border: #d8e1ec;
        --warn-bg: #fef3c7;
        --warn-text: #92400e;
        --danger-bg: #fee2e2;
        --danger-text: #991b1b;
        --info-bg: #e0f2fe;
        --info-text: #075985;
      }

      /* === 2. PALETA INDUSTRIAL SOBRIA (MODO NOCHE — ADIÓS CIAN NEÓN) === */
      body.dark-mode {
        --bg: #0b1120;
        --card-bg: #151f32;
        --input-bg: #0f172a;
        --primary: #3b82f6;
        --primary-soft: #60a5fa;
        --accent: #f59e0b;
        --danger: #ef4444;
        --success: #22c55e;
        --edit: #38bdf8;
        --text: #f1f5f9;
        --text-muted: #94a3b8;
        --border: #26354d;
        --warn-bg: rgba(245, 158, 11, 0.16);
        --warn-text: #fcd34d;
        --danger-bg: rgba(239, 68, 68, 0.18);
        --danger-text: #fca5a5;
        --info-bg: rgba(56, 189, 248, 0.16);
        --info-text: #7dd3fc;
      }

      /* Cabecera y barra inferior sobrias en Modo Noche (sin fosforescencia) */
      .header {
        background: #1e3a5f !important;
        color: #f8fafc !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }
      body.dark-mode .header {
        background: #131d31 !important;
        color: #f8fafc !important;
        border-bottom: 1px solid #26354d;
      }
      .version-badge {
        background: rgba(255, 255, 255, 0.16) !important;
        color: #f8fafc !important;
        border: 1px solid rgba(255, 255, 255, 0.25);
        font-size: 10.5px !important;
        padding: 2px 7px !important;
        border-radius: 6px !important;
      }
      .cloud-badge {
        background: rgba(15, 23, 42, 0.35) !important;
        color: #cbd5e1 !important;
        border: 1px solid rgba(255, 255, 255, 0.14);
      }
      body.dark-mode .cloud-badge {
        background: rgba(34, 197, 94, 0.14) !important;
        color: #86efac !important;
        border: 1px solid rgba(34, 197, 94, 0.3);
      }

      /* Botones de cabecera: solo S.O.S. en rojo intenso; Avisos y Ayuda integrados */
      #btnAvisosHeader,
      .btn-help-header {
        background: rgba(255, 255, 255, 0.12) !important;
        color: #f8fafc !important;
        border: 1px solid rgba(255, 255, 255, 0.24) !important;
        box-shadow: none !important;
        padding: 6px 9px !important;
        font-size: 11.5px !important;
      }
      body.dark-mode #btnAvisosHeader,
      body.dark-mode .btn-help-header {
        background: #1e293b !important;
        color: #e2e8f0 !important;
        border: 1px solid #334155 !important;
      }
      .btn-sos-header {
        background: #dc2626 !important;
        color: #ffffff !important;
        border: 1.5px solid rgba(255, 255, 255, 0.65) !important;
        padding: 6px 10px !important;
        font-size: 11.5px !important;
        animation: none !important;
        box-shadow: 0 2px 6px rgba(220, 38, 38, 0.35) !important;
      }

      /* Barra inferior limpia */
      .tab-bar {
        background: #1e3a5f !important;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
      }
      body.dark-mode .tab-bar {
        background: #131d31 !important;
        border-top: 1px solid #26354d;
      }
      .tab-btn,
      body.dark-mode .tab-btn {
        color: #94a3b8 !important;
        opacity: 1 !important;
      }
      .tab-btn.active,
      body.dark-mode .tab-btn.active {
        color: #ffffff !important;
        border-bottom: 3px solid #38bdf8 !important;
      }

      /* Acordeones y sub-grupos con jerarquía tonal (sin turquesas chillones) */
      .accordion-header {
        background: #1e3a5f !important;
        color: #f8fafc !important;
      }
      body.dark-mode .accordion-header {
        background: #1c2a42 !important;
        color: #f1f5f9 !important;
      }
      .sub-grupo-header {
        background: #2c4c76 !important;
        color: #f8fafc !important;
      }
      body.dark-mode .sub-grupo-header {
        background: #233554 !important;
        color: #e2e8f0 !important;
      }

      /* Botones con contraste uniforme y paleta calmada */
      .btn-primary, body.dark-mode .btn-primary {
        background: #2563eb !important;
        color: #ffffff !important;
      }
      .btn-info, .btn-s-edit, body.dark-mode .btn-info, body.dark-mode .btn-s-edit {
        background: #334155 !important;
        color: #f8fafc !important;
      }
      .btn-success, body.dark-mode .btn-success {
        background: #15803d !important;
        color: #ffffff !important;
      }
      .btn-warning, body.dark-mode .btn-warning {
        background: #d97706 !important;
        color: #ffffff !important;
      }
      .btn-danger, .btn-s-del, body.dark-mode .btn-danger, body.dark-mode .btn-s-del {
        background: #dc2626 !important;
        color: #ffffff !important;
      }
      .btn-dark, body.dark-mode .btn-dark {
        background: #1e293b !important;
        color: #e2e8f0 !important;
        border: 1px solid #334155 !important;
      }
      .btn-outline {
        border: 1.5px solid var(--border) !important;
        color: var(--text) !important;
        background: transparent !important;
      }
      body.dark-mode .btn-outline {
        border-color: #3b5274 !important;
        color: #e2e8f0 !important;
      }
      /* Fix contraste > 10:1 para botones QR dentro de barras azul oscuro de Equipos */
      .accordion-header .btn-outline,
      .sub-grupo-header .btn-outline,
      body.dark-mode .accordion-header .btn-outline,
      body.dark-mode .sub-grupo-header .btn-outline {
        background: rgba(255, 255, 255, 0.16) !important;
        color: #ffffff !important;
        border: 1.5px solid rgba(255, 255, 255, 0.72) !important;
      }
      .accordion-header .btn-warning,
      .sub-grupo-header .btn-warning,
      body.dark-mode .accordion-header .btn-warning,
      body.dark-mode .sub-grupo-header .btn-warning {
        background: #fbbf24 !important;
        color: #0f172a !important;
      }

      /* Tarjetas más limpias */
      .card {
        border: 1px solid var(--border) !important;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08) !important;
      }
      .chart-card {
        border: 1px solid var(--border) !important;
      }
      #cardCreatorIA {
        border: 1.5px solid #3b82f6 !important;
      }
      #cardCreatorIA > .accordion > .accordion-header {
        background: #1e3a5f !important;
        color: #ffffff !important;
      }
      body.dark-mode #cardCreatorIA > .accordion > .accordion-header {
        background: #1d2f4d !important;
        color: #f8fafc !important;
      }

      /* === 3. CÁMARA QR ARRIBA DE LA PANTALLA (ALINEADA AL LENTE Y SIN CORTES) === */
      #qr-wrapper.syso-qr-top-overlay {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100vw !important;
        max-width: 100vw !important;
        height: 100dvh !important;
        margin: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        background: #090d16 !important;
        z-index: 2650 !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: flex-start !important;
        align-items: center !important;
        padding: 0 !important;
        overflow: hidden !important;
      }
      #qr-wrapper.syso-qr-top-overlay .qr-top-controls {
        width: 100% !important;
        max-width: 560px;
        background: #111827 !important;
        color: #f8fafc !important;
        padding: 10px 12px !important;
        display: flex !important;
        justify-content: space-between !important;
        align-items: center !important;
        gap: 8px !important;
        flex-wrap: nowrap !important;
        border-bottom: 1px solid #26354d;
        flex-shrink: 0;
      }
      #qr-wrapper.syso-qr-top-overlay #qr-reader {
        width: 100% !important;
        max-width: 560px !important;
        max-height: 68dvh !important;
        background: #000 !important;
        overflow: hidden !important;
        flex-shrink: 0;
      }
      #qr-wrapper.syso-qr-top-overlay #qr-reader video {
        width: 100% !important;
        max-height: 68dvh !important;
        object-fit: cover !important;
      }
      #sysoQrFooterHint {
        width: 100%;
        max-width: 560px;
        padding: 12px 14px;
        text-align: center;
        color: #cbd5e1;
        font-size: 13px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }

      /* === 4. DISEÑO MÓVIL ESPACIOSO PARA EL PANEL CEREBRO IA === */
      #cardCreatorIA .accordion-content {
        padding: 10px !important;
      }
      #panelCerebroIAUnificadoV670 {
        border: none !important;
        background: transparent !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      #sysoCompaTabsBar button {
        white-space: nowrap !important;
        word-break: keep-all !important;
        font-size: 13px !important;
        padding: 9px 6px !important;
        border-radius: 8px !important;
      }
      .syso-ia-kpi-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        margin-bottom: 10px;
      }
      .syso-ia-kpi {
        background: var(--input-bg);
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 8px 6px;
        text-align: center;
      }
      .syso-ia-kpi b {
        display: block;
        font-size: 17px;
        line-height: 1.15;
        color: var(--text);
      }
      .syso-ia-kpi span {
        font-size: 11px;
        color: var(--text-muted);
      }
      .syso-ia-block {
        background: var(--input-bg);
        border: 1px solid var(--border);
        border-radius: 9px;
        padding: 10px 11px;
        margin-top: 9px;
      }
      .syso-ia-block summary {
        font-weight: 700;
        font-size: 13px;
        color: var(--text);
        cursor: pointer;
        line-height: 1.35;
      }
      .syso-ia-row {
        padding: 9px 0;
        border-bottom: 1px solid var(--border);
        font-size: 13px;
        line-height: 1.4;
      }
      .syso-ia-row:last-child {
        border-bottom: none;
        padding-bottom: 2px;
      }
      .syso-pill-tag {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 6px;
        font-size: 11px;
        font-weight: 700;
        border: 1px solid var(--border);
        background: var(--card-bg);
        color: var(--text);
        margin-right: 4px;
      }
      .syso-pill-danger {
        background: var(--danger-bg);
        color: var(--danger-text);
        border-color: rgba(220, 38, 38, 0.35);
      }
      .syso-pill-warn {
        background: var(--warn-bg);
        color: var(--warn-text);
        border-color: rgba(217, 119, 6, 0.35);
      }
      .syso-pill-info {
        background: var(--info-bg);
        color: var(--info-text);
        border-color: rgba(56, 189, 248, 0.35);
      }

      /* Clases base para Hilo de Recorrido (en PC mantiene su marco espacioso intacto) */
      .syso-ruta-box {
        border: 1.5px solid var(--border);
        border-radius: 10px;
        padding: 12px;
        background: var(--input-bg);
        margin-bottom: 4px;
      }
      .syso-ruta-inner {
        background: var(--card-bg);
        border: 1px solid var(--border);
        border-radius: 9px;
        padding: 12px;
      }
      .syso-ruta-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin-top: 10px;
      }

      /* === 5. PANTALLA COMPLETA EN CELULAR (SIN BORDES VACÍOS LATERALES — PC INTACTO) === */
      @media (max-width: 767px) {
        html, body {
          overflow-x: hidden !important;
          max-width: 100vw !important;
        }
        .app-shell {
          width: 100% !important;
          max-width: 100% !important;
          padding: 0 !important;
          margin: 0 !important;
        }
        .header {
          padding: 10px 10px !important;
          border-radius: 0 !important;
          gap: 6px !important;
        }
        .header-left h2 {
          font-size: 18px !important;
        }

        /* Tarjetas de borde a borde (estilo app nativa, recupera +24px a +70px de ancho útil) */
        .card {
          margin: 6px 0 !important;
          padding: 12px 10px !important;
          border-radius: 0 !important;
          border-left: none !important;
          border-right: none !important;
          width: 100% !important;
          max-width: 100% !important;
        }
        .card-top-bar {
          margin-bottom: 10px !important;
        }
        .card-top-bar h3, .card > h3 {
          font-size: 17px !important;
        }

        /* Eliminar cajas anidadas dentro de Control (adiós doble/triple borde) */
        .syso-ruta-box {
          border: none !important;
          border-radius: 0 !important;
          background: transparent !important;
          padding: 2px 0 !important;
          margin-bottom: 0 !important;
        }
        .syso-ruta-inner {
          padding: 11px 10px !important;
          border-radius: 8px !important;
        }
        .grid-selectores-ruta {
          gap: 10px !important;
          margin-bottom: 12px !important;
          padding-bottom: 12px !important;
        }

        /* Historial y gráficos más amplios sin encierro lateral */
        .chart-card {
          padding: 10px 8px !important;
          margin-bottom: 10px !important;
          border-radius: 8px !important;
        }
        .chart-row {
          padding: 9px 9px !important;
          font-size: 13px !important;
        }
        .kpi-grid {
          gap: 6px !important;
          margin-bottom: 10px !important;
        }
        .kpi-box {
          padding: 10px 4px !important;
        }
        .kpi-num {
          font-size: 22px !important;
        }
        .kpi-lbl {
          font-size: 12px !important;
        }

        /* Acordeones y listas ocupando todo el ancho disponible */
        .accordion {
          margin-bottom: 8px !important;
          border-radius: 8px !important;
        }
        .accordion-header {
          padding: 12px 10px !important;
          font-size: 14px !important;
        }
        .accordion-content {
          padding: 10px 8px !important;
        }
        .sub-grupo-header {
          margin: 4px 2px !important;
          padding: 10px 10px !important;
          font-size: 13.5px !important;
        }
        .sub-accordion-content {
          padding: 0 2px !important;
        }
        .list-item {
          padding: 10px 4px !important;
        }

        /* Centro IA espacioso en celular */
        #cardCreatorIA .accordion-content {
          padding: 10px 8px !important;
        }
        .syso-ia-block {
          padding: 10px 9px !important;
        }

        /* Modales amplios en celular sin desperdiciar bordes */
        .modal-overlay {
          padding: 6px !important;
        }
        .modal-content {
          padding: 14px 12px !important;
          border-radius: 10px !important;
          max-width: 100% !important;
        }

        /* Tipografía y botones cómodos para tocar con el dedo */
        label {
          font-size: 13.5px !important;
        }
        input[type="text"], input[type="number"], input[type="password"],
        input[type="month"], input[type="date"], select, textarea {
          font-size: 15px !important;
          padding: 11px 10px !important;
          min-height: 44px;
        }
        .btn {
          padding: 13px 10px !important;
          font-size: 15px !important;
          min-height: 46px;
        }
        .btn-small {
          padding: 8px 10px !important;
          font-size: 12.5px !important;
          min-height: 36px;
        }
        .tab-bar {
          padding: 7px 2px !important;
        }
        .tab-btn {
          font-size: 12px !important;
        }
      }

      /* === 6. BLINDAJE ANTI-DESBORDE PARA TELÉFONOS MUY ANGOSTOS (<= 375px) === */
      @media (max-width: 375px) {
        .header {
          padding: 8px 7px !important;
        }
        .header-left h2 {
          font-size: 16.5px !important;
        }
        #btnAvisosHeader, .btn-help-header, .btn-sos-header {
          padding: 5px 7px !important;
          font-size: 10.5px !important;
        }
        .card {
          padding: 10px 7px !important;
        }
        .syso-ruta-inner {
          padding: 10px 8px !important;
        }
        .btn {
          font-size: 14px !important;
          padding: 11px 8px !important;
          min-height: 42px;
        }
        .btn-small {
          padding: 7px 8px !important;
          font-size: 11.5px !important;
          min-height: 34px;
        }
        #sysoCompaTabsBar button {
          font-size: 11.5px !important;
          padding: 8px 4px !important;
        }
      }
      @media (max-width: 330px) {
        .syso-ruta-actions {
          grid-template-columns: 1fr !important;
        }
      }
    `;
  }

  // =========================================================================
  // 2. CÁMARA QR ARRIBA DE TODO (ALINEADA CON EL LENTE DEL CELULAR)
  // =========================================================================
  function asegurarPieCamaraQR() {
    const wrapper = document.getElementById("qr-wrapper");
    if (!wrapper) return;
    if (!document.getElementById("sysoQrFooterHint")) {
      const foot = document.createElement("div");
      foot.id = "sysoQrFooterHint";
      foot.innerHTML = `
        <div>Apunte la cámara superior del celular al código QR del equipo.</div>
        <button type="button" class="btn-small btn-outline" style="color:#f8fafc !important;border-color:#475569 !important;padding:9px 16px;font-size:13px;" onclick="detenerCamaraQR(true); if(typeof abrirListaEnSectorActual==='function') abrirListaEnSectorActual();">⌨️ Elegir equipo desde Lista</button>
      `;
      wrapper.appendChild(foot);
    }
  }

  function actualizarCamaraQRArribaV677() {
    if (window._sysoQrTopBoundV677) return;
    window._sysoQrTopBoundV677 = true;

    const origDetener = typeof window.detenerCamaraQR === "function" ? window.detenerCamaraQR : null;

    window.detenerCamaraQR = async function (fueCanceladoManual = false) {
      const wrapper = document.getElementById("qr-wrapper");
      if (wrapper) wrapper.classList.remove("syso-qr-top-overlay");
      document.body.style.overflow = "";
      if (origDetener) return await origDetener.apply(this, arguments);
      if (wrapper) wrapper.style.display = "none";
    };

    window.activarQR = async function () {
      try {
        if (typeof camaraQRActiva !== "undefined" && camaraQRActiva) {
          await window.detenerCamaraQR(true);
          return;
        }
      } catch (e) {}

      if (typeof Html5Qrcode === "undefined") {
        alert("⏳ El lector QR aún está cargando. Intenta nuevamente en 2 segundos.");
        return;
      }

      try { esCargaManual = false; } catch (e) {}
      const wrapper = document.getElementById("qr-wrapper");
      if (!wrapper) return;

      asegurarPieCamaraQR();
      wrapper.classList.add("syso-qr-top-overlay");
      wrapper.style.display = "flex";
      document.body.style.overflow = "hidden";
      window.scrollTo(0, 0);

      const boxSide = Math.max(190, Math.min(255, Math.round(Math.min(window.innerWidth, window.innerHeight * 0.55) * 0.68)));

      try {
        html5QrcodeScanner = new Html5Qrcode("qr-reader");
        camaraQRActiva = true;
        await html5QrcodeScanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: boxSide, height: boxSide } },
          async (txt) => {
            await window.detenerCamaraQR(false);
            if (navigator.vibrate) navigator.vibrate(150);
            if (typeof procesarEscaneo === "function") procesarEscaneo(txt);
          }
        );
      } catch (err) {
        await window.detenerCamaraQR(false);
        alert("No se pudo abrir la cámara. Verifique el permiso del navegador.");
      }
    };
  }

  // =========================================================================
  // 3. HILO DE RECORRIDO INTELIGENTE SEGÚN NIVEL DE ACCESO (V6.79)
  //    - 1 Sección + 1 Grupo (Inspector focalizado): directo al siguiente equipo
  //    - Múltiples Secciones o Grupos (Admins / Multi-acceso): sin equipo
  //      preestablecido al inicio; al elegir Sección y Grupo pregunta si desea
  //      iniciar o continuar el recorrido.
  // =========================================================================
  function escHtmlUI(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escJsUI(str) {
    return String(str == null ? "" : str).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  function ordenarNatUI(a, b) {
    return typeof sortNatural === "function"
      ? sortNatural(a, b)
      : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
  }

  function instalarHiloRecorridoInteligenteV679() {
    window.limpiarFiltroHiloRecorrido = function () {
      window.filtroRutaSec = "";
      window.filtroRutaGrp = "";
      if (typeof window.renderPanelContinuidadRecorrido === "function") {
        window.renderPanelContinuidadRecorrido();
      }
    };

    window.cambiarFiltroHiloRecorrido = function (tipo, valor) {
      if (tipo === "SEC") window.filtroRutaSec = valor || "";
      if (tipo === "GRP") window.filtroRutaGrp = valor || "";
      if (typeof window.renderPanelContinuidadRecorrido === "function") {
        window.renderPanelContinuidadRecorrido();
      }
    };

    window.renderPanelContinuidadRecorrido = function () {
      try { if (typeof asegurarUnidadesVerificacionComunicacion === "function") asegurarUnidadesVerificacionComunicacion(); } catch (e) {}
      const container = document.getElementById("moduloDinamico");
      const idAct = document.getElementById("idEquipo") ? document.getElementById("idEquipo").value : "";
      const uAct = (typeof usuarioActual !== "undefined") ? usuarioActual : null;
      if (!container || !uAct || typeof config === "undefined" || !config) return;

      if (idAct && config.equipos && config.equipos[idAct]) {
        if (typeof mostrarCamposInferioresControl === "function") mostrarCamposInferioresControl(true);
        return;
      }
      if (typeof mostrarCamposInferioresControl === "function") mostrarCamposInferioresControl(false);

      const mesActual = typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().mesISO : "";
      const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
      const controlesMesUsuario = db.filter((r) =>
        (typeof parsearMesDeRegistro === "function" ? parsearMesDeRegistro(r) === mesActual : true) &&
        config.equipos && config.equipos[r.ID_Equipo] &&
        (typeof usuarioTienePermisoEquipo === "function" ? usuarioTienePermisoEquipo(uAct, config.equipos[r.ID_Equipo]) : true)
      );
      const visitadosSet = new Set(controlesMesUsuario.map((r) => r.ID_Equipo));

      const secsHabilitadas = (config.secciones || [])
        .filter((s) => uAct.rol === "Admin" || !uAct.secciones || uAct.secciones.includes("Todas") || uAct.secciones.includes(s))
        .sort(ordenarNatUI);

      const grpsHabilitados = Object.keys(config.grupos || {})
        .filter((g) => g !== "Todos" && (uAct.rol === "Admin" || !uAct.grupo || uAct.grupo.includes("Todos") || uAct.grupo.includes(g)))
        .sort(ordenarNatUI);

      const tieneMultiplesSecs = secsHabilitadas.length > 1;
      const tieneMultiplesGrps = grpsHabilitados.length > 1;
      const tieneMultiplesAccesos = tieneMultiplesSecs || tieneMultiplesGrps;

      // Auto-asignar únicamente cuando el usuario tiene 1 sola opción en ese eje
      if (!tieneMultiplesSecs) window.filtroRutaSec = secsHabilitadas[0] || "";
      else if (window.filtroRutaSec && !secsHabilitadas.includes(window.filtroRutaSec)) window.filtroRutaSec = "";

      if (!tieneMultiplesGrps) window.filtroRutaGrp = grpsHabilitados[0] || "";
      else if (window.filtroRutaGrp && !grpsHabilitados.includes(window.filtroRutaGrp)) window.filtroRutaGrp = "";

      const faltaElegirSec = tieneMultiplesSecs && !window.filtroRutaSec;
      const faltaElegirGrp = tieneMultiplesGrps && !window.filtroRutaGrp;
      const faltaCompletarSeleccion = faltaElegirSec || faltaElegirGrp;

      const misEquiposFiltrados = Object.keys(config.equipos || {}).sort(ordenarNatUI).filter((id) => {
        const eq = config.equipos[id];
        if (!eq) return false;
        if (typeof usuarioTienePermisoEquipo === "function" && !usuarioTienePermisoEquipo(uAct, eq)) return false;
        if (window.filtroRutaSec && eq.seccion !== window.filtroRutaSec) return false;
        if (window.filtroRutaGrp && eq.grupo !== window.filtroRutaGrp) return false;
        return true;
      });

      const pendientesIds = misEquiposFiltrados.filter((id) => !visitadosSet.has(id));
      const totalFiltro = misEquiposFiltrados.length;
      const hechosFiltro = totalFiltro - pendientesIds.length;
      const pctMes = totalFiltro > 0 ? Math.min(100, Math.round((hechosFiltro / totalFiltro) * 100)) : 0;

      // Calcular el siguiente sugerido dentro del filtro elegido
      const controlesEnFiltro = controlesMesUsuario.filter((r) => {
        if (window.filtroRutaSec && r.Seccion !== window.filtroRutaSec) return false;
        if (window.filtroRutaGrp && r.Grupo !== window.filtroRutaGrp) return false;
        return true;
      });
      const ultimoReg = controlesEnFiltro.length > 0 ? controlesEnFiltro[controlesEnFiltro.length - 1] : null;

      let siguienteSugeridoId = pendientesIds[0] || null;
      if (ultimoReg && pendientesIds.length > 0) {
        const pendMismaSecGrp = pendientesIds.filter((id) => {
          const e = config.equipos[id];
          return e && e.seccion === ultimoReg.Seccion && e.grupo === ultimoReg.Grupo;
        });
        if (pendMismaSecGrp.length > 0) {
          const posteriores = pendMismaSecGrp.filter((id) => ordenarNatUI(id, ultimoReg.ID_Equipo) > 0);
          siguienteSugeridoId = posteriores.length > 0 ? posteriores[0] : pendMismaSecGrp[0];
        }
      }

      // Selectores claros (solo se muestran si el usuario tiene múltiples accesos)
      let selectoresHTML = "";
      if (tieneMultiplesAccesos) {
        let colSecHtml = "";
        if (tieneMultiplesSecs) {
          const optsSec = `<option value="">-- Elegir Sección (${secsHabilitadas.length}) --</option>` + secsHabilitadas.map((s) => {
            const pendS = Object.keys(config.equipos || {}).filter((k) => {
              const e = config.equipos[k];
              return e && e.seccion === s &&
                (!window.filtroRutaGrp || e.grupo === window.filtroRutaGrp) &&
                !visitadosSet.has(k) &&
                (typeof usuarioTienePermisoEquipo === "function" ? usuarioTienePermisoEquipo(uAct, e) : true);
            }).length;
            return `<option value="${escHtmlUI(s)}" ${window.filtroRutaSec === s ? "selected" : ""}>📍 ${escHtmlUI(s)} (${pendS} pend.)</option>`;
          }).join("");
          colSecHtml = `
            <div>
              <label style="font-size:12px; margin-bottom:4px;">1° Seleccionar Sección:</label>
              <select onchange="cambiarFiltroHiloRecorrido('SEC', this.value)" style="padding:9px 10px; font-size:13.5px;">${optsSec}</select>
            </div>`;
        }

        let colGrpHtml = "";
        if (tieneMultiplesGrps) {
          const optsGrp = `<option value="">-- Elegir Grupo (${grpsHabilitados.length}) --</option>` + grpsHabilitados.map((g) => {
            const pendG = Object.keys(config.equipos || {}).filter((k) => {
              const e = config.equipos[k];
              return e && e.grupo === g &&
                (!window.filtroRutaSec || e.seccion === window.filtroRutaSec) &&
                !visitadosSet.has(k) &&
                (typeof usuarioTienePermisoEquipo === "function" ? usuarioTienePermisoEquipo(uAct, e) : true);
            }).length;
            return `<option value="${escHtmlUI(g)}" ${window.filtroRutaGrp === g ? "selected" : ""}>🔧 ${escHtmlUI(g)} (${pendG} pend.)</option>`;
          }).join("");
          colGrpHtml = `
            <div>
              <label style="font-size:12px; margin-bottom:4px;">${tieneMultiplesSecs ? "2°" : "1°"} Seleccionar Grupo:</label>
              <select onchange="cambiarFiltroHiloRecorrido('GRP', this.value)" style="padding:9px 10px; font-size:13.5px;">${optsGrp}</select>
            </div>`;
        }

        selectoresHTML = `<div class="grid-selectores-ruta">${colSecHtml}${colGrpHtml}</div>`;
      }

      const tituloAmbito = (window.filtroRutaSec || window.filtroRutaGrp)
        ? `${window.filtroRutaSec || "Todas"} • ${window.filtroRutaGrp || "Todos"}`
        : "Planta Completa";

      let cuerpoSugerenciaHTML = "";

      if (faltaCompletarSeleccion) {
        // Estado limpio inicial para Admins / usuarios multi-acceso: SIN equipo preestablecido
        const mensajePaso = (faltaElegirSec && faltaElegirGrp)
          ? "Selecciona una <b>Sección</b> y un <b>Grupo</b> arriba para iniciar o continuar un recorrido, o escanea directamente cualquier QR:"
          : (faltaElegirSec
              ? `Ya elegiste <b>${escHtmlUI(window.filtroRutaGrp)}</b>. Selecciona ahora la <b>Sección</b> para ver los equipos pendientes, o escanea un QR:`
              : `Ya elegiste <b>${escHtmlUI(window.filtroRutaSec)}</b>. Selecciona ahora el <b>Grupo</b> para ver el recorrido, o escanea un QR:`);

        cuerpoSugerenciaHTML = `
          <div class="syso-ruta-inner">
            <div style="font-weight:bold; color:var(--text); font-size:14.5px; margin-bottom:5px;">🧭 ¿Dónde deseas controlar hoy?</div>
            <p class="text-muted" style="font-size:13px; line-height:1.45; margin-bottom:4px;">${mensajePaso}</p>
            <div class="syso-ruta-actions">
              <button type="button" class="btn btn-primary" style="margin:0;" onclick="activarQR()">📷 Escanear QR</button>
              <button type="button" class="btn btn-outline" style="margin:0;" onclick="abrirListaEnSectorActual()">⌨️ Lista (${pendientesIds.length})</button>
            </div>
          </div>`;
      } else if (totalFiltro === 0) {
        cuerpoSugerenciaHTML = `
          <div class="alert-warning" style="margin-bottom:0; font-size:13px;">
            No hay equipos o unidades registradas en <b>${escHtmlUI(tituloAmbito)}</b>.
            ${tieneMultiplesAccesos ? `<div style="margin-top:8px;"><button type="button" class="btn-small btn-outline" onclick="limpiarFiltroHiloRecorrido()">🔄 Elegir otro sector</button></div>` : ""}
          </div>`;
      } else if (pendientesIds.length === 0) {
        cuerpoSugerenciaHTML = `
          <div style="border:1.5px solid var(--success); border-radius:9px; padding:12px; background:var(--card-bg); text-align:center;">
            <div style="font-size:14.5px; font-weight:bold; color:var(--success);">🎉 ¡Sector Completado (${hechosFiltro}/${totalFiltro})!</div>
            <p class="text-muted" style="font-size:12px; margin-top:4px;">Todos los controles de <b>${escHtmlUI(tituloAmbito)}</b> ya fueron verificados este mes.</p>
            ${tieneMultiplesAccesos ? `<button type="button" class="btn-small btn-outline" style="margin-top:8px; padding:7px 12px;" onclick="limpiarFiltroHiloRecorrido()">🔄 Cambiar Sección / Grupo</button>` : ""}
          </div>`;
      } else {
        const eqSig = config.equipos[siguienteSugeridoId];
        const esVirtual = typeof esEquipoVirtualComunicacion === "function" && esEquipoVirtualComunicacion(siguienteSugeridoId);
        const idEsc = escJsUI(siguienteSugeridoId);

        // Para usuarios multi-acceso, preguntar explícitamente si desea continuar/iniciar el recorrido en el sector elegido
        const encabezadoAccion = tieneMultiplesAccesos
          ? (hechosFiltro > 0
              ? `🧭 ¿Desea continuar el recorrido en ${escHtmlUI(tituloAmbito)}?`
              : `🧭 ¿Desea iniciar el recorrido en ${escHtmlUI(tituloAmbito)}?`)
          : `⏭️ Siguiente ${esVirtual ? "Verificación de Comunicación" : "Equipo Pendiente"}:`;

        const txtBtnPrincipal = tieneMultiplesAccesos
          ? (hechosFiltro > 0
              ? (esVirtual ? "▶️ Sí, continuar verificación" : `▶️ Sí, continuar con ${escHtmlUI(siguienteSugeridoId)}`)
              : (esVirtual ? "▶️ Sí, iniciar verificación" : `▶️ Sí, iniciar con ${escHtmlUI(siguienteSugeridoId)}`))
          : (esVirtual ? "▶️ Iniciar Verificación" : `▶️ Cargar ${escHtmlUI(siguienteSugeridoId)}`);

        const btnCambiarSector = tieneMultiplesAccesos
          ? `<button type="button" class="btn-small btn-outline" style="padding:5px 9px; font-size:11.5px;" onclick="limpiarFiltroHiloRecorrido()">🔄 Cambiar</button>`
          : "";

        cuerpoSugerenciaHTML = `
          <div class="syso-ruta-inner">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:5px;">
              <span style="font-size:13px; font-weight:bold; color:var(--primary);">${encabezadoAccion}</span>
              ${btnCambiarSector}
            </div>
            <div style="font-size:16.5px; font-weight:bold; color:var(--text); margin-top:2px;">
              ${escHtmlUI(siguienteSugeridoId)} — ${escHtmlUI(eqSig.seccion)} <small class="text-muted">(${escHtmlUI(eqSig.grupo)})</small>
            </div>
            <div style="font-size:13px; color:var(--text-muted); margin-top:4px;">
              📍 ${escHtmlUI(eqSig.ubicacion || "Sin ubicación")} | ${escHtmlUI(eqSig.tipo || "")}
            </div>
            <div style="margin-top:11px;">
              <button type="button" class="btn btn-success" style="margin:0 0 8px 0;" onclick="esCargaManual=false; procesarEscaneo('${idEsc}'); actualizarEstadoRequisitoFoto();">${txtBtnPrincipal}</button>
              <div class="syso-ruta-actions" style="margin-top:0; ${esVirtual ? "grid-template-columns:1fr;" : ""}">
                ${!esVirtual ? `<button type="button" class="btn btn-primary" style="margin:0;" onclick="activarQR()">📷 Escanear QR</button>` : ""}
                <button type="button" class="btn btn-outline" style="margin:0;" onclick="abrirListaEnSectorActual()">⌨️ Lista (${pendientesIds.length})</button>
              </div>
            </div>
          </div>`;
      }

      container.innerHTML = `
        <div class="syso-ruta-box">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
            <span style="font-size:14px; font-weight:bold; color:var(--text);">🧭 Hilo de Recorrido (${escHtmlUI(mesActual)}) — ${escHtmlUI(tituloAmbito)}</span>
            <span style="font-size:13px; font-weight:bold; color:var(--text-muted);">${hechosFiltro} / ${totalFiltro} (${pctMes}%)</span>
          </div>
          <div class="progress-bar-container" style="height:8px; margin-bottom:10px;">
            <div class="progress-bar-fill" style="width:${pctMes}%;"></div>
          </div>
          ${selectoresHTML}
          ${cuerpoSugerenciaHTML}
        </div>
      `;
    };
  }

  function iniciarUIProV677() {
    inyectarEstilosProfesionalesV677();
    actualizarCamaraQRArribaV677();
    instalarHiloRecorridoInteligenteV679();
    // Eliminar cualquier banner morado viejo si quedó en el DOM
    const oldBar = document.getElementById("bannerAlertaIAAutonoma");
    if (oldBar) oldBar.remove();
    // Si la pestaña Control ya está visible con sesión activa, refrescar de inmediato
    const vCtrl = document.getElementById("view-control");
    if (vCtrl && vCtrl.classList.contains("active") && typeof window.renderPanelContinuidadRecorrido === "function") {
      window.renderPanelContinuidadRecorrido();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarUIProV677, 150));
  } else {
    setTimeout(iniciarUIProV677, 150);
  }
})();
