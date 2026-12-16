// =========================================================================
// MÓDULO IMPRESIÓN PDF DE ETIQUETAS QR OPTIMIZADAS EN HOJA CARTA (V6.76)
// =========================================================================
(function () {
  const JSPDF_CDN = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
  const LETTER_W = 215.9; // mm (8.5 in)
  const LETTER_H = 279.4; // mm (11.0 in)
  const MARGIN_X = 7.95;  // Área útil horizontal exacta: 200.0 mm
  const MARGIN_Y = 7.7;   // Área útil vertical exacta: 264.0 mm
  const USABLE_W = 200.0;
  const USABLE_H = 264.0;

  const PRESETS_CARTA = {
    ESTANDAR: {
      nombre: "Estándar Industrial (Recomendado)",
      cols: 4,
      rows: 5,
      porHoja: 20,
      cellW: USABLE_W / 4, // 50.0 mm
      cellH: USABLE_H / 5, // 52.8 mm
      qrMm: 33.0,
      idFont: 10.0,
      idFontSmall: 8.4,
      idY: 5.5,
      qrY: 7.0,
      metaFont1: 6.7,
      metaFont2: 6.1,
      metaFont3: 5.7,
      metaY1: 43.4,
      metaY2: 46.8,
      metaY3: 50.0,
      desc: "5,0 × 5,3 cm • QR 3,3 cm • 20/hoja Carta"
    },
    COMPACTO: {
      nombre: "Compacto (Máximo Ahorro)",
      cols: 5,
      rows: 6,
      porHoja: 30,
      cellW: USABLE_W / 5, // 40.0 mm
      cellH: USABLE_H / 6, // 44.0 mm
      qrMm: 26.5,
      idFont: 8.5,
      idFontSmall: 7.2,
      idY: 4.6,
      qrY: 5.8,
      metaFont1: 5.9,
      metaFont2: 5.4,
      metaFont3: 5.1,
      metaY1: 35.4,
      metaY2: 38.4,
      metaY3: 41.2,
      desc: "4,0 × 4,4 cm • QR 2,65 cm • 30/hoja Carta"
    },
    GRANDE: {
      nombre: "Grande (Alta Visibilidad / Exterior)",
      cols: 3,
      rows: 4,
      porHoja: 12,
      cellW: USABLE_W / 3, // 66.66 mm
      cellH: USABLE_H / 4, // 66.0 mm
      qrMm: 43.0,
      idFont: 12.2,
      idFontSmall: 10.2,
      idY: 6.8,
      qrY: 8.5,
      metaFont1: 8.2,
      metaFont2: 7.4,
      metaFont3: 6.9,
      metaY1: 55.4,
      metaY2: 59.2,
      metaY3: 62.8,
      desc: "6,7 × 6,6 cm • QR 4,3 cm • 12/hoja Carta"
    }
  };

  let jspdfLoadPromise = null;
  let contextoActualPDF = { modo: "PLANTA", seccion: "ALL", grupo: "ALL", ids: [] };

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

  // Limpia emojis y caracteres fuera de Latin-1 para que Helvetica vectorial en PDF salga perfecto
  function limpiarTextoPDF(str) {
    return String(str == null ? "" : str)
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function truncarParaAnchoPDF(doc, texto, maxWidthMm) {
    const limpio = limpiarTextoPDF(texto);
    if (!limpio) return "";
    if (doc.getTextWidth(limpio) <= maxWidthMm) return limpio;
    let t = limpio;
    while (t.length > 3 && doc.getTextWidth(t + "...") > maxWidthMm) {
      t = t.slice(0, -1);
    }
    return t.trim() + "...";
  }

  function obtenerConstructorJsPDF() {
    if (window.jspdf && typeof window.jspdf.jsPDF === "function") return window.jspdf.jsPDF;
    if (typeof window.jsPDF === "function") return window.jsPDF;
    return null;
  }

  function cargarJsPDF() {
    const existing = obtenerConstructorJsPDF();
    if (existing) return Promise.resolve(existing);
    if (jspdfLoadPromise) return jspdfLoadPromise;

    jspdfLoadPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = JSPDF_CDN;
      s.async = true;
      s.onload = () => resolve(obtenerConstructorJsPDF());
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
    return jspdfLoadPromise;
  }

  function obtenerEquiposFisicosOrdenados() {
    if (typeof config === "undefined" || !config || !config.equipos) return [];
    return Object.keys(config.equipos)
      .filter((id) => typeof esEquipoVirtualComunicacion !== "function" || !esEquipoVirtualComunicacion(id))
      .sort(ordenarNat)
      .map((id) => ({ id, ...config.equipos[id] }));
  }

  function resolverListaEquiposParaPDF() {
    const todos = obtenerEquiposFisicosOrdenados();
    const selAlcance = document.getElementById("pdfQrAlcanceSel");
    const selSec = document.getElementById("pdfQrSecSel");
    const selGrp = document.getElementById("pdfQrGrpSel");
    const alcance = selAlcance ? selAlcance.value : contextoActualPDF.modo;

    if (alcance === "INDIVIDUAL" && Array.isArray(contextoActualPDF.ids) && contextoActualPDF.ids.length > 0) {
      const setIds = new Set(contextoActualPDF.ids);
      return todos.filter((e) => setIds.has(e.id));
    }
    if (alcance === "DANADOS") {
      const mapa = (config && config.telemetria && config.telemetria.equiposSinQR) || {};
      return todos.filter((e) => (mapa[e.id] || 0) >= 1);
    }
    const sec = selSec ? selSec.value : "ALL";
    const grp = selGrp ? selGrp.value : "ALL";

    if (alcance === "PLANTA") return todos;
    return todos.filter((e) => {
      if (sec !== "ALL" && e.seccion !== sec) return false;
      if (grp !== "ALL" && e.grupo !== grp) return false;
      return true;
    });
  }

  function asegurarModalPDFQRs() {
    if (document.getElementById("modalPDFQRsCartaSySO")) return;
    const modal = document.createElement("div");
    modal.id = "modalPDFQRsCartaSySO";
    modal.className = "modal-overlay hidden";
    modal.style.zIndex = "2150";
    modal.innerHTML = `
      <div class="modal-content" style="border:2px solid var(--primary); max-width:540px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <h3 style="color:var(--primary);margin:0;">🖨️ Imprimir Etiquetas QR (PDF Hoja Carta)</h3>
          <button type="button" class="btn-small btn-dark" onclick="cerrarModalPDFQRsSySO()">✖</button>
        </div>
        <p class="text-muted" style="font-size:12px;margin-bottom:10px;">
          Genera un PDF exacto en tamaño <b>Carta (21,6 × 27,9 cm)</b> con bordes punteados compartidos para cortar recto sin desperdiciar papel.
        </p>

        <div class="form-group" style="margin-bottom:8px;">
          <label style="font-size:12px;">1. Qué equipos incluir:</label>
          <select id="pdfQrAlcanceSel" onchange="actualizarResumenPDFQRsSySO()" style="padding:8px;font-size:13px;">
            <option value="PLANTA">🌎 Toda la Planta (todos los equipos físicos)</option>
            <option value="FILTRO">📍 Filtrar por Sección y/o Grupo</option>
            <option value="DANADOS">🏷️ Solo Cola de QRs Dañados</option>
            <option value="INDIVIDUAL">🎯 Equipo Seleccionado</option>
          </select>
        </div>

        <div id="pdfQrFiltrosBox" class="form-grid-pc hidden" style="margin-bottom:8px;">
          <div>
            <label style="font-size:11.5px;">Sección:</label>
            <select id="pdfQrSecSel" onchange="actualizarResumenPDFQRsSySO()" style="padding:7px;font-size:12.5px;"></select>
          </div>
          <div>
            <label style="font-size:11.5px;">Grupo:</label>
            <select id="pdfQrGrpSel" onchange="actualizarResumenPDFQRsSySO()" style="padding:7px;font-size:12.5px;"></select>
          </div>
        </div>

        <div class="form-group" style="margin-bottom:8px;">
          <label style="font-size:12px;">2. Tamaño de Etiqueta en Hoja Carta:</label>
          <select id="pdfQrPresetSel" onchange="actualizarResumenPDFQRsSySO()" style="padding:8px;font-size:13px;">
            <option value="ESTANDAR" selected>⭐ Estándar (4×5 = 20/hoja • 5,0×5,3 cm • QR 3,3 cm) — Recomendado</option>
            <option value="COMPACTO">📦 Compacto (5×6 = 30/hoja • 4,0×4,4 cm • QR 2,65 cm) — Máx. ahorro</option>
            <option value="GRANDE">🔎 Grande (3×4 = 12/hoja • 6,7×6,6 cm • QR 4,3 cm) — Exterior / Altura</option>
          </select>
        </div>

        <div class="form-grid-pc" style="margin-bottom:8px;">
          <div>
            <label style="font-size:11.5px;">Copias por equipo:</label>
            <input type="number" id="pdfQrCopiasInp" value="1" min="1" max="20" oninput="actualizarResumenPDFQRsSySO()" style="padding:7px;font-size:13px;">
          </div>
          <div>
            <label style="font-size:11.5px;" title="Útil si reutilizas una hoja adhesiva a la que ya le cortaste etiquetas de arriba">Saltar primeras casillas vacías:</label>
            <input type="number" id="pdfQrSkipInp" value="0" min="0" max="29" oninput="actualizarResumenPDFQRsSySO()" style="padding:7px;font-size:13px;">
          </div>
        </div>

        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:10px;font-size:12px;">
          <label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer;font-weight:normal;color:var(--text);">
            <input type="checkbox" id="pdfQrIncluirDetalleChk" checked style="width:auto;transform:scale(1.15);">
            <span>Incluir sección, tipo y ubicación</span>
          </label>
          <label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer;font-weight:normal;color:var(--text);">
            <input type="checkbox" id="pdfQrGuiasCorteChk" checked style="width:auto;transform:scale(1.15);">
            <span>Líneas punteadas de corte</span>
          </label>
        </div>

        <div id="pdfQrResumenBox" style="background:var(--input-bg);border:1.5px solid var(--primary);border-radius:8px;padding:9px 11px;font-size:12.5px;margin-bottom:12px;"></div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="btnDescargarPDFQRsCarta" class="btn btn-success" style="flex:1.6;min-width:170px;margin:0;padding:11px;font-size:13.5px;" onclick="generarYDescargarPDFQRsCarta(false)">📥 Descargar PDF (Carta)</button>
          <button type="button" id="btnAbrirPDFQRsCarta" class="btn btn-primary" style="flex:1.1;min-width:130px;margin:0;padding:11px;font-size:13px;" onclick="generarYDescargarPDFQRsCarta(true)">🖨️ Ver / Imprimir</button>
        </div>
        <p class="text-muted" style="font-size:11px;margin-top:8px;text-align:center;">
          💡 Al imprimir el PDF, elige <b>Papel: Carta</b> y <b>Escala: 100% (Tamaño real)</b> para conservar las medidas exactas.
        </p>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function poblarSelectoresModalPDF() {
    const selSec = document.getElementById("pdfQrSecSel");
    const selGrp = document.getElementById("pdfQrGrpSel");
    if (selSec && typeof config !== "undefined" && config) {
      const optsS = ['<option value="ALL">🌎 Todas las Secciones</option>']
        .concat((config.secciones || []).slice().sort(ordenarNat).map((s) => `<option value="${escHtml(s)}">${escHtml(s)}</option>`));
      selSec.innerHTML = optsS.join("");
    }
    if (selGrp && typeof config !== "undefined" && config) {
      const grps = Object.keys(config.grupos || {})
        .filter((g) => g !== "Todos" && (typeof esGrupoComunicacionNombre !== "function" || !esGrupoComunicacionNombre(g)))
        .sort(ordenarNat);
      const optsG = ['<option value="ALL">🔧 Todos los Grupos</option>']
        .concat(grps.map((g) => `<option value="${escHtml(g)}">${escHtml(g)}</option>`));
      selGrp.innerHTML = optsG.join("");
    }
  }

  window.actualizarResumenPDFQRsSySO = function () {
    const selAlcance = document.getElementById("pdfQrAlcanceSel");
    const filtrosBox = document.getElementById("pdfQrFiltrosBox");
    const presetKey = (document.getElementById("pdfQrPresetSel") && document.getElementById("pdfQrPresetSel").value) || "ESTANDAR";
    const preset = PRESETS_CARTA[presetKey] || PRESETS_CARTA.ESTANDAR;
    const copias = Math.max(1, Math.min(20, parseInt((document.getElementById("pdfQrCopiasInp") || {}).value, 10) || 1));
    const skip = Math.max(0, Math.min(preset.porHoja - 1, parseInt((document.getElementById("pdfQrSkipInp") || {}).value, 10) || 0));

    const alcance = selAlcance ? selAlcance.value : "PLANTA";
    if (filtrosBox) filtrosBox.classList.toggle("hidden", alcance !== "FILTRO");

    const lista = resolverListaEquiposParaPDF();
    const totalEtiquetas = lista.length * copias;
    const totalCeldas = totalEtiquetas + skip;
    const hojas = totalEtiquetas > 0 ? Math.ceil(totalCeldas / preset.porHoja) : 0;
    const sobranUltHoja = hojas > 0 ? (hojas * preset.porHoja) - totalCeldas : 0;

    const box = document.getElementById("pdfQrResumenBox");
    if (!box) return;

    if (lista.length === 0) {
      box.innerHTML = `<span style="color:var(--danger);font-weight:bold;">⚠️ No hay equipos en esta selección para generar el PDF.</span>`;
      return;
    }

    const muestra = lista.slice(0, 4).map((e) => e.id).join(", ") + (lista.length > 4 ? ` (+${lista.length - 4} más)` : "");
    box.innerHTML = `
      <div><b>📄 Resumen:</b> <span style="color:var(--primary);font-weight:bold;">${totalEtiquetas} etiqueta(s)</span> ➔ <b>${hojas} hoja(s) Carta</b> (${preset.cols}×${preset.rows} = ${preset.porHoja}/hoja)</div>
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">
        📏 Medida real: <b>${preset.desc}</b>${sobranUltHoja > 0 ? ` • Quedan ${sobranUltHoja} espacio(s) libres en la última hoja` : " • ¡Hoja llena al 100%!"}
      </div>
      <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">🏷️ Equipos: ${escHtml(muestra)}</div>
    `;
  };

  window.abrirGeneradorPDFQRsSySO = function (opts = {}) {
    asegurarModalPDFQRs();
    poblarSelectoresModalPDF();

    const modo = opts.modo || "PLANTA";
    contextoActualPDF = {
      modo,
      seccion: opts.seccion || "ALL",
      grupo: opts.grupo || "ALL",
      ids: Array.isArray(opts.ids) ? opts.ids : []
    };

    const selAlcance = document.getElementById("pdfQrAlcanceSel");
    const optInd = selAlcance ? selAlcance.querySelector('option[value="INDIVIDUAL"]') : null;
    if (optInd) {
      if (contextoActualPDF.ids.length > 0) {
        optInd.textContent = `🎯 Equipo Seleccionado (${contextoActualPDF.ids.slice(0, 3).join(", ")})`;
        optInd.disabled = false;
      } else {
        optInd.textContent = "🎯 Equipo Seleccionado (toca QR en un equipo)";
        optInd.disabled = true;
      }
    }

    if (selAlcance) {
      if (modo === "SECCION" || modo === "GRUPO") {
        selAlcance.value = "FILTRO";
      } else {
        selAlcance.value = modo;
      }
    }

    const selSec = document.getElementById("pdfQrSecSel");
    const selGrp = document.getElementById("pdfQrGrpSel");
    if (selSec) selSec.value = contextoActualPDF.seccion || "ALL";
    if (selGrp) selGrp.value = contextoActualPDF.grupo || "ALL";

    const inpCopias = document.getElementById("pdfQrCopiasInp");
    const inpSkip = document.getElementById("pdfQrSkipInp");
    if (inpCopias) inpCopias.value = "1";
    if (inpSkip) inpSkip.value = "0";

    window.actualizarResumenPDFQRsSySO();
    document.getElementById("modalPDFQRsCartaSySO").classList.remove("hidden");
  };

  window.cerrarModalPDFQRsSySO = function () {
    const m = document.getElementById("modalPDFQRsCartaSySO");
    if (m) m.classList.add("hidden");
  };

  window.generarYDescargarPDFQRsCarta = async function (abrirEnPestana = false) {
    if (typeof QRious === "undefined") {
      return alert("⏳ La librería de códigos QR todavía está cargando. Intenta de nuevo en 2 segundos.");
    }
    const listaBase = resolverListaEquiposParaPDF();
    if (listaBase.length === 0) return alert("⚠️ No hay equipos en esta selección.");

    const presetKey = (document.getElementById("pdfQrPresetSel") && document.getElementById("pdfQrPresetSel").value) || "ESTANDAR";
    const preset = PRESETS_CARTA[presetKey] || PRESETS_CARTA.ESTANDAR;
    const copias = Math.max(1, Math.min(20, parseInt((document.getElementById("pdfQrCopiasInp") || {}).value, 10) || 1));
    const skip = Math.max(0, Math.min(preset.porHoja - 1, parseInt((document.getElementById("pdfQrSkipInp") || {}).value, 10) || 0));
    const incluirDetalle = !document.getElementById("pdfQrIncluirDetalleChk") || document.getElementById("pdfQrIncluirDetalleChk").checked;
    const guiasCorte = !document.getElementById("pdfQrGuiasCorteChk") || document.getElementById("pdfQrGuiasCorteChk").checked;

    const btnDown = document.getElementById("btnDescargarPDFQRsCarta");
    const btnOpen = document.getElementById("btnAbrirPDFQRsCarta");
    if (btnDown) { btnDown.disabled = true; btnDown.innerText = "⏳ Generando PDF..."; }
    if (btnOpen) btnOpen.disabled = true;

    try {
      const JsPDFCtor = await cargarJsPDF();
      if (!JsPDFCtor) {
        throw new Error("No se pudo cargar el motor PDF (jsPDF). Verifica tu conexión a internet.");
      }

      // Expandir copias
      const etiquetas = [];
      listaBase.forEach((eq) => {
        for (let c = 0; c < copias; c++) etiquetas.push(eq);
      });

      const doc = new JsPDFCtor({
        orientation: "portrait",
        unit: "mm",
        format: "letter",
        compress: true
      });

      const qrGen = new QRious({ size: 360, level: "H", padding: 14 });
      const cacheQRImg = {};
      const totalCeldas = etiquetas.length + skip;
      const totalPaginas = Math.ceil(totalCeldas / preset.porHoja);

      const dibujarPiePagina = (numPag) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(120, 120, 120);
        const pie = `Gestion SySO • Hoja Carta (215,9 x 279,4 mm) • ${preset.cols}x${preset.rows} (${preset.porHoja}/hoja) • Imprimir a Escala 100% (Tamano Real) • Pag. ${numPag}/${totalPaginas}`;
        doc.text(pie, LETTER_W / 2, LETTER_H - 3.2, { align: "center" });
      };

      dibujarPiePagina(1);

      for (let i = 0; i < etiquetas.length; i++) {
        const eq = etiquetas[i];
        const slotGlobal = i + skip;
        const pageIndex = Math.floor(slotGlobal / preset.porHoja);
        const slotEnHoja = slotGlobal % preset.porHoja;
        const col = slotEnHoja % preset.cols;
        const row = Math.floor(slotEnHoja / preset.cols);

        if (i > 0 && slotEnHoja === 0) {
          doc.addPage("letter", "portrait");
          dibujarPiePagina(pageIndex + 1);
        }

        const x = MARGIN_X + col * preset.cellW;
        const y = MARGIN_Y + row * preset.cellH;
        const cx = x + preset.cellW / 2;
        const maxTxtW = preset.cellW - 3.6;

        // 1. Línea punteada de corte compartida (aprovecha 100% del papel sin espacio muerto)
        if (guiasCorte) {
          doc.setDrawColor(165, 165, 165);
          doc.setLineWidth(0.2);
          if (typeof doc.setLineDashPattern === "function") doc.setLineDashPattern([1.4, 1.4], 0);
          doc.rect(x, y, preset.cellW, preset.cellH);
          if (typeof doc.setLineDashPattern === "function") doc.setLineDashPattern([], 0);
        }

        // 2. Código ID en negrita arriba
        const idLimpio = limpiarTextoPDF(eq.id);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(idLimpio.length > 13 ? preset.idFontSmall : preset.idFont);
        doc.setTextColor(15, 23, 42);
        doc.text(truncarParaAnchoPDF(doc, idLimpio, maxTxtW), cx, y + preset.idY, { align: "center" });

        // 3. Código QR de alta corrección (nivel H) centrado
        if (!cacheQRImg[eq.id]) {
          qrGen.value = eq.id;
          cacheQRImg[eq.id] = qrGen.toDataURL("image/png");
        }
        const qrX = x + (preset.cellW - preset.qrMm) / 2;
        doc.addImage(cacheQRImg[eq.id], "PNG", qrX, y + preset.qrY, preset.qrMm, preset.qrMm, eq.id, "FAST");

        // 4. Datos de identificación legibles debajo del QR
        if (incluirDetalle) {
          const linea1 = `${eq.seccion || ""} - ${eq.grupo || ""}`;
          const linea2 = eq.capacidad ? `${eq.tipo || ""} (${eq.capacidad})` : (eq.tipo || "");
          const linea3 = (eq.ubicacion && eq.ubicacion !== "S/D" && eq.ubicacion !== "Pendiente en terreno") ? eq.ubicacion : "";

          doc.setFont("helvetica", "bold");
          doc.setFontSize(preset.metaFont1);
          doc.setTextColor(31, 78, 120);
          doc.text(truncarParaAnchoPDF(doc, linea1, maxTxtW), cx, y + preset.metaY1, { align: "center" });

          if (linea2) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(preset.metaFont2);
            doc.setTextColor(30, 30, 30);
            doc.text(truncarParaAnchoPDF(doc, linea2, maxTxtW), cx, y + preset.metaY2, { align: "center" });
          }

          if (linea3) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(preset.metaFont3);
            doc.setTextColor(95, 95, 95);
            doc.text(truncarParaAnchoPDF(doc, linea3, maxTxtW), cx, y + preset.metaY3, { align: "center" });
          }
        }
      }

      const selAlcance = document.getElementById("pdfQrAlcanceSel");
      const alcance = selAlcance ? selAlcance.value : "PLANTA";
      let sufijo = alcance === "DANADOS" ? "Danados" : (alcance === "PLANTA" ? "Toda_La_Planta" : (listaBase.length === 1 ? listaBase[0].id : "Lote"));
      if (alcance === "FILTRO") {
        const s = (document.getElementById("pdfQrSecSel") || {}).value || "ALL";
        const g = (document.getElementById("pdfQrGrpSel") || {}).value || "ALL";
        sufijo = [s !== "ALL" ? s : "", g !== "ALL" ? g : ""].filter(Boolean).join("_") || "Planta";
      }
      const nombreArchivo = `QRs_SySO_${sufijo.replace(/[^a-zA-Z0-9_-]+/g, "_")}_Carta_${presetKey}.pdf`;

      if (abrirEnPestana) {
        const blobUrl = doc.output("bloburl");
        const w = window.open(blobUrl, "_blank");
        if (!w) doc.save(nombreArchivo);
      } else {
        doc.save(nombreArchivo);
      }

      if (typeof mostrarToastGuardado === "function") {
        mostrarToastGuardado(`🖨️ PDF Carta generado (${etiquetas.length} QRs en ${totalPaginas} hoja/s)`);
      }
    } catch (err) {
      alert("❌ No se pudo generar el PDF de etiquetas QR:\n" + (err.message || err));
    } finally {
      if (btnDown) { btnDown.disabled = false; btnDown.innerText = "📥 Descargar PDF (Carta)"; }
      if (btnOpen) btnOpen.disabled = false;
    }
  };

  function inyectarBotonPDFEnBarraEquipos() {
    const vistaEq = document.getElementById("view-equipos");
    if (!vistaEq) return;
    const barra = vistaEq.querySelector(".card-top-bar .action-btns");
    if (!barra || document.getElementById("btnImprimirPDFCartaEquipos")) return;

    const btn = document.createElement("button");
    btn.id = "btnImprimirPDFCartaEquipos";
    btn.type = "button";
    btn.className = "btn-small btn-primary";
    btn.style.cssText = "padding:7px 10px;";
    btn.innerText = "🖨️ PDF QRs Carta";
    btn.onclick = () => window.abrirGeneradorPDFQRsSySO({ modo: "PLANTA" });
    barra.insertBefore(btn, barra.firstChild);
  }

  function iniciarModuloPDFQRsV676() {
    asegurarModalPDFQRs();
    inyectarBotonPDFEnBarraEquipos();

    // Conectar todos los puntos de impresión existentes al nuevo generador PDF Carta
    window.descargarLoteQRs = function (grupo, seccion) {
      window.abrirGeneradorPDFQRsSySO({
        modo: "FILTRO",
        seccion: seccion && seccion !== "ALL" ? seccion : "ALL",
        grupo: grupo && grupo !== "ALL" ? grupo : "ALL"
      });
    };

    window.imprimirColaQRsDanados = function () {
      window.abrirGeneradorPDFQRsSySO({ modo: "DANADOS" });
    };

    // Agregar botón PDF junto a "Descargar Etiqueta QR" tras crear un equipo nuevo
    const zonaQR = document.getElementById("zonaQR");
    if (zonaQR && !document.getElementById("btnPDFDesdeAltaQR")) {
      const btnAlt = document.createElement("button");
      btnAlt.id = "btnPDFDesdeAltaQR";
      btnAlt.type = "button";
      btnAlt.className = "btn btn-primary";
      btnAlt.style.cssText = "margin-top:8px;margin-bottom:0;";
      btnAlt.innerText = "🖨️ Imprimir en PDF (Hoja Carta)";
      btnAlt.onclick = () => {
        const lbl = document.getElementById("lblQR") ? document.getElementById("lblQR").innerText : "";
        const id = lbl.split(" - ")[0].trim();
        if (id) window.abrirGeneradorPDFQRsSySO({ modo: "INDIVIDUAL", ids: [id] });
      };
      zonaQR.appendChild(btnAlt);
    }

    setInterval(inyectarBotonPDFEnBarraEquipos, 5000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarModuloPDFQRsV676, 800));
  } else {
    setTimeout(iniciarModuloPDFQRsV676, 800);
  }
})();
