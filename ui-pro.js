// =========================================================================
// MÓDULO UI PRO (V6.78): PALETA INDUSTRIAL SOBRIA + CÁMARA QR ARRIBA SIN CORTE
// =========================================================================
(function () {
  function inyectarEstilosProfesionalesV677() {
    let tag = document.getElementById("sysoThemeProV678");
    if (!tag) {
      tag = document.createElement("style");
      tag.id = "sysoThemeProV678";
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

  function iniciarUIProV677() {
    inyectarEstilosProfesionalesV677();
    actualizarCamaraQRArribaV677();
    // Eliminar cualquier banner morado viejo si quedó en el DOM
    const oldBar = document.getElementById("bannerAlertaIAAutonoma");
    if (oldBar) oldBar.remove();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarUIProV677, 150));
  } else {
    setTimeout(iniciarUIProV677, 150);
  }
})();
