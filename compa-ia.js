// =========================================================================
// MÓDULO COMPA IA (V6.75): AUTO-ADAPTACIÓN AUTÓNOMA SIN BOTONES MANUALES +
// MENTOR IA PARA NUEVOS USUARIOS + SISTEMA NERVIOSO UX (5 SENTIDOS)
// =========================================================================
(function () {
  const CHAT_MEM_KEY = "SySO_CompaIA_ChatMem_V675";
  const UX_STATS_KEY = "SySO_CompaIA_UXStats_V675";
  const AUTO_DECISION_KEY = "SySO_CompaIA_AutoDecisions_V675";
  const MENTOR_DISMISS_KEY = "SySO_MentorIA_DismissedUsers_V675";
  const TAB_ACTIVA_KEY = "SySO_CompaIA_PanelTab_V675";

  let chatHistorial = [];
  let chatEnCurso = false;
  let tabPanelActual = localStorage.getItem(TAB_ACTIVA_KEY) || "COMPA";
  let ultimaOrdenMejoraTexto = "";
  let compaAccionesMap = {};
  let nerviosoInstalado = false;
  let ultimoCoachToastTS = 0;
  let temaTogglesTS = [];
  let qrCanceladosSesion = 0;
  let fallasRevertidasSesion = 0;

  // Estado dinámico que la IA ajusta SOLA en cada dispositivo (sin botones manuales ni conflictos)
  let perfilAutoActual = {
    confortTactilMovil: false,
    altoContrasteLegible: false,
    compactarTarjetasLargas: false,
    motivos: []
  };

  // Estado local en tiempo real de los 5 Sentidos UX
  let estadoSentidos = {
    ultimoToqueMuerto: { sig: "", ts: 0, count: 0 },
    dudasSelect: {},
    navHops: [],
    tareaActiva: null,
    abandonosSesion: {}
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
    try { return typeof usuarioActual !== "undefined" ? usuarioActual : null; } catch (e) { return null; }
  }

  function esCreadorSeguro() {
    try { return typeof esUsuarioCreador === "function" && esUsuarioCreador(); } catch (e) { return false; }
  }

  function vistaActivaNombre() {
    const v = document.querySelector(".view.active");
    return v ? v.id.replace("view-", "") : "inicio";
  }

  function emitirSensor(tipo, modulo, detalle, clave, extraCampos = null) {
    try {
      if (typeof window.sysoEnviarEventoSensorPlanta === "function") {
        window.sysoEnviarEventoSensorPlanta(tipo, modulo, detalle, clave, false, extraCampos);
      }
    } catch (e) {}
  }

  function cargarStatsUX() {
    try {
      const s = JSON.parse(localStorage.getItem(UX_STATS_KEY) || "null");
      if (s && typeof s === "object") return s;
    } catch (e) {}
    return {
      toquesMuertos: 0,
      dudasSelectores: 0,
      buclesNavegacion: 0,
      ayudasMentorMostradas: 0,
      tareasCompletadas: 0,
      toquesTotalesTareas: 0,
      scrollTotalTareas: 0,
      tiempoTotalSegTareas: 0,
      embudos: {
        control: { ini: 0, ok: 0, ab: 0 },
        editarHist: { ini: 0, ok: 0, ab: 0 },
        camaraQR: { ini: 0, ok: 0, ab: 0 }
      }
    };
  }

  function guardarStatsUX(st) {
    try { localStorage.setItem(UX_STATS_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function cargarBitacoraAutoDecisiones() {
    try {
      const arr = JSON.parse(localStorage.getItem(AUTO_DECISION_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function registrarAutoDecision(texto) {
    if (!texto) return;
    const arr = cargarBitacoraAutoDecisiones();
    const hora = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (arr.length > 0 && arr[0].texto === texto) return;
    arr.unshift({ hora, texto });
    try { localStorage.setItem(AUTO_DECISION_KEY, JSON.stringify(arr.slice(0, 12))); } catch (e) {}
  }

  window.sysoObtenerResumenNerviosoUX = function () {
    const st = cargarStatsUX();
    const n = Math.max(1, st.tareasCompletadas || 0);
    return {
      toquesMuertosLocal: st.toquesMuertos || 0,
      dudasSelectoresLocal: st.dudasSelectores || 0,
      buclesNavegacionLocal: st.buclesNavegacion || 0,
      ayudasMentorLocal: st.ayudasMentorMostradas || 0,
      perfilAutoDispositivo: perfilAutoActual,
      tareasMedias: {
        completadas: st.tareasCompletadas || 0,
        promedioToques: st.tareasCompletadas ? Math.round(st.toquesTotalesTareas / n) : 0,
        promedioScrollPx: st.tareasCompletadas ? Math.round(st.scrollTotalTareas / n) : 0,
        promedioSeg: st.tareasCompletadas ? Math.round(st.tiempoTotalSegTareas / n) : 0
      },
      embudos: st.embudos || {}
    };
  };

  // =========================================================================
  // 1. MOTOR AUTO-ADAPTATIVO REAL (100% AUTOMÁTICO POR DISPOSITIVO, 0 CONFLICTO)
  // =========================================================================
  function detectarNecesidadContrasteEnVista() {
    try {
      if (temaTogglesTS.length >= 2) return true;
      const sens = typeof window.sysoObtenerSensoresPlanta === "function" ? window.sysoObtenerSensoresPlanta() : [];
      const u = usuarioActivo();
      const nomU = u ? u.nombre : "";
      const alertaContrastePropia = sens.some((e) =>
        (e.tipo === "DISENO_UX" || e.tipo === "OJO_VISUAL") &&
        /contraste|dif[ií]cil de leer/i.test(String(e.detalle || "")) &&
        (!nomU || e.usuario === nomU)
      );
      return alertaContrastePropia;
    } catch (e) {
      return false;
    }
  }

  function evaluarYAplicarAutoAdaptacion(forzarLog = false) {
    const ancho = window.innerWidth || 1024;
    const alto = window.innerHeight || 800;
    const st = cargarStatsUX();
    const promScroll = st.tareasCompletadas > 0 ? Math.round(st.scrollTotalTareas / st.tareasCompletadas) : 0;

    // Decisión automática 1: Confort Táctil (solo celulares angostos o con toques fallidos)
    const activarTactil = (ancho <= 480) || (ancho <= 560 && (st.toquesMuertos || 0) >= 2);

    // Decisión automática 2: Alto Contraste (solo si hay señal de baja legibilidad o alternó tema varias veces)
    const activarContraste = detectarNecesidadContrasteEnVista();

    // Decisión automática 3: Compactación de Scroll (solo si hay mucho scroll o pantalla muy bajita)
    // SIN CONFLICTO: cuando Confort Táctil está activo, la compactación solo reduce márgenes de tarjetas,
    // jamás achica los botones ni selectores táctiles.
    const activarCompacto = (promScroll >= 2800) || (alto <= 670 && ancho <= 560);

    const motivos = [];
    if (activarTactil) {
      motivos.push(ancho <= 480 ? `Confort Táctil activado solo (móvil ${ancho}px)` : `Confort Táctil activado por ${st.toquesMuertos} toques fallidos`);
    }
    if (activarContraste) {
      motivos.push("Alto Contraste activado solo por señal de lectura/contraste");
    }
    if (activarCompacto) {
      motivos.push(promScroll >= 2800 ? `Compactación de tarjetas activada (${promScroll}px scroll medio)` : `Compactación de tarjetas activada (pantalla compacta ${alto}px)`);
    }

    const cambio =
      perfilAutoActual.confortTactilMovil !== activarTactil ||
      perfilAutoActual.altoContrasteLegible !== activarContraste ||
      perfilAutoActual.compactarTarjetasLargas !== activarCompacto;

    perfilAutoActual = {
      confortTactilMovil: activarTactil,
      altoContrasteLegible: activarContraste,
      compactarTarjetasLargas: activarCompacto,
      motivos
    };

    if ((cambio || forzarLog) && motivos.length > 0) {
      registrarAutoDecision(motivos.join(" • "));
    }

    let css = "";

    if (activarCompacto) {
      // Reduce solo relleno externo de tarjetas/listas sin tocar jamás el tamaño táctil de botones
      css += `
        .card { padding: 10px 12px !important; margin: 7px 8px !important; }
        .form-group { margin-bottom: 8px !important; }
        .chart-card { padding: 8px 10px !important; margin-bottom: 8px !important; }
      `;
    }

    if (activarTactil) {
      css += `
        @media (max-width: 560px) {
          .btn-small { min-height: 36px !important; padding: 8px 11px !important; font-size: 12.5px !important; }
          .action-btns { gap: 8px !important; }
          select, input[type="text"], input[type="number"], input[type="month"], input[type="date"] { min-height: 42px !important; }
          .accordion-header, .sub-grupo-header { min-height: 44px !important; }
        }
      `;
    }

    if (activarContraste) {
      css += `
        .text-muted { opacity: 1 !important; color: #334155 !important; font-weight: 500; }
        body.dark-mode .text-muted { color: #cbd5e1 !important; }
        .card { border: 1.5px solid var(--border) !important; }
        .btn-outline { border-width: 2.2px !important; font-weight: 700 !important; }
        body.dark-mode .btn-primary, body.dark-mode .btn-info, body.dark-mode .btn-success { color: #020617 !important; font-weight: 800 !important; }
      `;
    }

    let styleTag = document.getElementById("sysoAdaptStylesV675");
    if (!styleTag) {
      const oldTag = document.getElementById("sysoAdaptStylesV674");
      if (oldTag) oldTag.remove();
      styleTag = document.createElement("style");
      styleTag.id = "sysoAdaptStylesV675";
      document.head.appendChild(styleTag);
    }
    styleTag.textContent = css;

    // Protecciones base SIEMPRE activas automáticamente (cero configuración manual)
    instalarEscudoAntiContradiccionPermanente();
    renderTarjetaMentorNuevoUsuario();
  }

  // Escudo Anti-Contradicción SIEMPRE encendido para todos los usuarios (sin interruptor)
  function instalarEscudoAntiContradiccionPermanente() {
    const obsEl = document.getElementById("observaciones");
    if (!obsEl || obsEl.dataset.compaAntiContraV675) return;
    obsEl.dataset.compaAntiContraV675 = "1";

    const revisarContraEnVivo = () => {
      let box = document.getElementById("sysoAlertaContraControlV675");
      if (typeof window.sysoDetectarContradiccion !== "function") {
        if (box) box.remove();
        return;
      }
      const idAct = document.getElementById("idEquipo") ? document.getElementById("idEquipo").value : "";
      if (!idAct) { if (box) box.remove(); return; }

      const ctrls = {};
      document.querySelectorAll('#view-control select[id^="dynChk_"]').forEach((s, i) => { ctrls[`c_${i}`] = s.value; });
      const contra = window.sysoDetectarContradiccion({ Controles: ctrls, Observaciones: obsEl.value.trim(), Detalle_Fallas: "ok" });
      if (contra) {
        if (!box) {
          box = document.createElement("div");
          box.id = "sysoAlertaContraControlV675";
          box.className = "alert-warning";
          box.style.cssText = "margin-top:6px;margin-bottom:0;font-size:12px;";
          obsEl.insertAdjacentElement("afterend", box);
        }
        box.innerHTML = `🧠 <b>Asistente SySO:</b> Escribiste <i>"${escHtml(obsEl.value.trim().slice(0, 45))}"</i>, pero todos los puntos arriba figuran <b>OK</b>. Si el equipo tiene un problema, cambia el punto afectado a <b>🚨 Con Falla</b> para que quede registrado correctamente.`;
      } else if (box) {
        box.remove();
      }
    };

    obsEl.addEventListener("input", revisarContraEnVivo);
    document.addEventListener("change", (ev) => {
      if (ev.target && ev.target.id && ev.target.id.startsWith("dynChk_")) revisarContraEnVivo();
    });
  }

  // =========================================================================
  // 2. MENTOR IA ADAPTATIVO PARA USUARIOS NUEVOS (DETECCIÓN + GUÍA + GRADUACIÓN)
  // =========================================================================
  function obtenerPerfilExperienciaUsuario(usu = usuarioActivo()) {
    if (!usu || !usu.nombre) return { nivel: "SIN_SESION", controles: 0, etiqueta: "Sin sesión" };
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const nomNorm = String(usu.nombre || "").trim().toLowerCase();
    let controles = 0;
    for (let i = 0; i < db.length; i++) {
      if (db[i] && String(db[i].Inspector || "").trim().toLowerCase() === nomNorm) controles++;
    }
    if (controles < 5) return { nivel: "NUEVO", controles, etiqueta: `🌱 Nuevo (${controles}/5 controles)` };
    if (controles < 15) return { nivel: "EN_PROGRESO", controles, etiqueta: `📘 En práctica (${controles} controles)` };
    return { nivel: "AUTONOMO", controles, etiqueta: `🏆 Autónomo (${controles} controles)` };
  }

  function obtenerMapaAprendizajePlanta() {
    const usuarios = ((typeof config !== "undefined" && config && config.usuarios) || []).filter((u) => u.activo !== false);
    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const conteoPorNom = {};
    db.forEach((r) => {
      if (r && r.Inspector) {
        const k = String(r.Inspector).trim().toLowerCase();
        conteoPorNom[k] = (conteoPorNom[k] || 0) + 1;
      }
    });

    const nuevos = [];
    const enProgreso = [];
    const autonomos = [];

    usuarios.forEach((u) => {
      const k = String(u.nombre || "").trim().toLowerCase();
      const c = conteoPorNom[k] || 0;
      const item = { nombre: u.nombre, rol: u.rol || "Inspector", secciones: (u.secciones || ["Todas"]).join(", "), controles: c };
      if (c < 5) nuevos.push(item);
      else if (c < 15) enProgreso.push(item);
      else autonomos.push(item);
    });

    return { nuevos, enProgreso, autonomos };
  }

  function usuarioOcultoGuiaBienvenida(nombre) {
    try {
      const m = JSON.parse(localStorage.getItem(MENTOR_DISMISS_KEY) || "{}");
      return !!m[String(nombre || "").toLowerCase()];
    } catch (e) {
      return false;
    }
  }

  window.sysoOcultarGuiaMentorNuevo = function () {
    const u = usuarioActivo();
    if (u && u.nombre) {
      try {
        const m = JSON.parse(localStorage.getItem(MENTOR_DISMISS_KEY) || "{}");
        m[String(u.nombre).toLowerCase()] = true;
        localStorage.setItem(MENTOR_DISMISS_KEY, JSON.stringify(m));
      } catch (e) {}
    }
    const card = document.getElementById("sysoMentorBienvenidaCardV675");
    if (card) card.remove();
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("✅ Guía oculta. Si necesitas ayuda, toca 🤖 Ayuda IA arriba.");
  };

  function renderTarjetaMentorNuevoUsuario() {
    const u = usuarioActivo();
    const existente = document.getElementById("sysoMentorBienvenidaCardV675");
    if (!u || esCreadorSeguro()) {
      if (existente) existente.remove();
      return;
    }

    const exp = obtenerPerfilExperienciaUsuario(u);
    const enControl = vistaActivaNombre() === "control";
    if (!enControl || exp.nivel !== "NUEVO" || usuarioOcultoGuiaBienvenida(u.nombre)) {
      if (existente) existente.remove();
      return;
    }

    const viewCtrl = document.getElementById("view-control");
    const cardCtrl = viewCtrl ? viewCtrl.querySelector(".card") : null;
    if (!cardCtrl) return;

    const grps = (Array.isArray(u.grupo) ? u.grupo : [u.grupo || "Todos"]).join(" ").toLowerCase();
    const esBotiquin = grps.includes("botiqu") || grps.includes("auxilio") || grps.includes("pa ");
    const esCom = grps.includes("comunica");
    const esAdmin = u.rol === "Admin";

    let paso2 = "Revisa los puntos: si todo está bien deja <b>✅ OK</b> (la foto es opcional). Solo si hay un problema elige <b>🚨 Con Falla</b> y toma foto.";
    if (esBotiquin) {
      paso2 = "Si se usaron medicamentos anótalos en <b>➖ Usado / ➕ Repuesto</b> (o toca <b>✅ Botiquín Intacto</b>). El consumo normal <b>NO es Falla</b>.";
    } else if (esCom) {
      paso2 = "Verifica los teléfonos de emergencia y personal de tu sección, toca <b>✅ Vigente</b> donde corresponda y guarda el control mensual.";
    }

    const pasosHtml = `
      <ol style="margin:6px 0 8px 18px;padding:0;font-size:12px;line-height:1.45;color:var(--text);">
        <li><b>Elige el equipo:</b> Toca <b>📷 Escanear QR</b> (o <b>⌨️ Lista</b> si la etiqueta está dañada).</li>
        <li><b>Registra el estado:</b> ${paso2}</li>
        <li><b>Guarda y sigue:</b> Pulsa <b>✅ Guardar Control</b> y la app te indicará el siguiente equipo pendiente.${esAdmin ? " Como <b>Admin</b> también puedes gestionar equipos y avisos." : ""}</li>
      </ol>`;

    let box = existente;
    if (!box) {
      box = document.createElement("div");
      box.id = "sysoMentorBienvenidaCardV675";
      box.style.cssText = "background:linear-gradient(135deg, rgba(5,150,105,0.10), rgba(2,132,199,0.08)); border:1.5px solid #059669; border-left:5px solid #059669; border-radius:10px; padding:10px 12px; margin-bottom:12px;";
      const topBar = cardCtrl.querySelector(".card-top-bar");
      if (topBar) topBar.insertAdjacentElement("afterend", box);
      else cardCtrl.insertBefore(box, cardCtrl.firstChild);
    }

    const faltan = Math.max(1, 5 - exp.controles);
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
        <b style="color:#059669;font-size:13px;">🎓 Guía Rápida para ${escHtml(u.nombre.split(" ")[0])} (${exp.controles}/5 controles iniciales)</b>
        <button type="button" class="btn-small btn-dark" style="padding:3px 8px;font-size:10.5px;" onclick="sysoOcultarGuiaMentorNuevo()">✅ Ya entendí</button>
      </div>
      ${pasosHtml}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
        <small class="text-muted" style="font-size:11px;">Esta ayuda desaparecerá sola tras completar ${faltan} control(es) más.</small>
        <button type="button" class="btn-small btn-info" style="padding:4px 9px;font-size:11px;" onclick="if(typeof abrirModalAyuda==='function') abrirModalAyuda();">🤖 Tengo una duda</button>
      </div>
    `;
  }

  // Burbuja discreta de Coaching en Tiempo Real cuando un usuario tropieza
  function mostrarCoachEnVivo(claveTipo, titulo, mensaje, accionBtn = null) {
    const u = usuarioActivo();
    if (!u) return;
    const exp = obtenerPerfilExperienciaUsuario(u);
    // Para usuarios expertos solo intervenimos en casos críticos (QR o contradicción), no en tips básicos
    if (exp.nivel === "AUTONOMO" && claveTipo !== "QR_DIFICIL" && claveTipo !== "ABANDONO") return;

    const ahora = Date.now();
    if ((ahora - ultimoCoachToastTS) < 18000) return; // Nunca saturar con consejos seguidos
    ultimoCoachToastTS = ahora;

    const st = cargarStatsUX();
    st.ayudasMentorMostradas = (st.ayudasMentorMostradas || 0) + 1;
    guardarStatsUX(st);

    // Reportar silenciosamente a Jack que el Mentor asistió a este usuario
    if (!esCreadorSeguro()) {
      emitirSensor(
        "MENTOR_UX",
        vistaActivaNombre(),
        `Mentor asistió a ${u.nombre} (${exp.etiqueta}): ${titulo}`,
        `mentor_${claveTipo}_${u.nombre}`,
        { solucion: "Seguimiento de curva de aprendizaje del usuario nuevo" }
      );
    }

    let pill = document.getElementById("sysoMentorCoachPillV675");
    if (!pill) {
      pill = document.createElement("div");
      pill.id = "sysoMentorCoachPillV675";
      pill.style.cssText =
        "position:fixed; bottom:74px; left:10px; right:10px; max-width:520px; margin:0 auto; z-index:2600; " +
        "background:var(--card-bg); color:var(--text); border:2px solid #059669; border-left:6px solid #059669; " +
        "border-radius:10px; padding:10px 12px; box-shadow:0 6px 20px rgba(0,0,0,0.28); font-size:12px; line-height:1.4;";
      document.body.appendChild(pill);
    }

    window._sysoCoachActionCallback = accionBtn && typeof accionBtn.fn === "function" ? accionBtn.fn : null;
    const btnAccHtml = accionBtn
      ? `<button type="button" class="btn-small btn-success" style="padding:4px 10px;font-size:11px;" onclick="if(window._sysoCoachActionCallback) window._sysoCoachActionCallback(); document.getElementById('sysoMentorCoachPillV675').remove();">${escHtml(accionBtn.label)}</button>`
      : "";

    pill.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div style="flex:1;">
          <b style="color:#059669;">🎓 ${escHtml(titulo)}</b><br>
          <span>${escHtml(mensaje)}</span>
        </div>
        <button type="button" onclick="this.closest('#sysoMentorCoachPillV675').remove()" style="background:none;border:none;color:var(--text-muted);font-weight:bold;font-size:15px;cursor:pointer;padding:0 4px;">✖</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px;">
        ${btnAccHtml}
        <button type="button" class="btn-small btn-info" style="padding:4px 9px;font-size:11px;" onclick="document.getElementById('sysoMentorCoachPillV675').remove(); if(typeof abrirModalAyuda==='function') abrirModalAyuda();">🤖 Abrir Ayuda IA</button>
      </div>
    `;

    clearTimeout(window._sysoCoachPillTimer);
    window._sysoCoachPillTimer = setTimeout(() => {
      const p = document.getElementById("sysoMentorCoachPillV675");
      if (p) p.remove();
    }, 11000);
  }

  // =========================================================================
  // 3. LOS 5 SENTIDOS DEL SISTEMA NERVIOSO UX (CONECTADOS AL MENTOR Y AUTO-AJUSTE)
  // =========================================================================
  function iniciarTareaMedicion(tipo, idRef) {
    estadoSentidos.tareaActiva = {
      tipo,
      id: idRef || "",
      inicioTS: Date.now(),
      toques: 0,
      scrollPx: 0,
      ultimoScrollY: window.scrollY || 0
    };
    const st = cargarStatsUX();
    if (st.embudos && st.embudos[tipo]) {
      st.embudos[tipo].ini++;
      guardarStatsUX(st);
    }
  }

  function cerrarTareaMedicion(completada, motivoAbandono = "") {
    const t = estadoSentidos.tareaActiva;
    if (!t) return;
    estadoSentidos.tareaActiva = null;
    const st = cargarStatsUX();

    if (completada) {
      const seg = Math.min(600, Math.max(1, Math.round((Date.now() - t.inicioTS) / 1000)));
      st.tareasCompletadas = (st.tareasCompletadas || 0) + 1;
      st.toquesTotalesTareas = (st.toquesTotalesTareas || 0) + t.toques;
      st.scrollTotalTareas = (st.scrollTotalTareas || 0) + Math.round(t.scrollPx);
      st.tiempoTotalSegTareas = (st.tiempoTotalSegTareas || 0) + seg;
      if (st.embudos && st.embudos[t.tipo]) st.embudos[t.tipo].ok++;
      guardarStatsUX(st);

      // Si el usuario acaba de graduarse (control #5), felicitarlo brevemente y ocultar guía
      const exp = obtenerPerfilExperienciaUsuario();
      if (exp.controles === 5 && !esCreadorSeguro()) {
        if (typeof mostrarToastGuardado === "function") {
          mostrarToastGuardado("🏆 ¡Excelente! Completaste 5 controles — ya dominas Gestión SySO");
        }
        renderTarjetaMentorNuevoUsuario();
      }

      if (t.toques >= 26 || t.scrollPx >= 3600) {
        emitirSensor(
          "USABILIDAD_UX",
          t.tipo === "control" ? "control" : "historial",
          `Esfuerzo alto al completar ${t.tipo}${t.id ? ` (${t.id})` : ""}: ${t.toques} toques, ${Math.round(t.scrollPx)}px scroll en ${seg}s`,
          `esfuerzo_${t.tipo}_${window.innerWidth}px`,
          { solucion: "Auto-Compactación de tarjetas activada en este dispositivo" }
        );
        evaluarYAplicarAutoAdaptacion(true);
      }
    } else {
      if (st.embudos && st.embudos[t.tipo]) st.embudos[t.tipo].ab++;
      guardarStatsUX(st);
      const vecesAb = (estadoSentidos.abandonosSesion[t.tipo] || 0) + 1;
      estadoSentidos.abandonosSesion[t.tipo] = vecesAb;
      if (vecesAb >= 2) {
        emitirSensor(
          "EMBUDO_UX",
          vistaActivaNombre(),
          `Abandono repetido (${vecesAb}x) en flujo "${t.tipo}" sin guardar${motivoAbandono ? ` (${motivoAbandono})` : ""}`,
          `abandono_${t.tipo}`,
          { solucion: "Revisar si el formulario es confuso para usuarios nuevos" }
        );
      }
    }
  }

  function esElementoInteractivo(el) {
    if (!el || el.nodeType !== 1) return false;
    return !!el.closest(
      "button, a, input, select, textarea, label, summary, [onclick], [role='button'], " +
      ".accordion-header, .sub-grupo-header, .radar-box, .pos-thumb-box, .dropdown-item, " +
      ".cloud-badge, [data-act], [data-hact], .modal-overlay"
    );
  }

  function instalarSistemaNerviosoUX() {
    if (nerviosoInstalado) return;
    nerviosoInstalado = true;

    // Sentido 1 (Toques Muertos) + Sentido 4 (Conteo de toques)
    document.addEventListener("click", (ev) => {
      try {
        if (!usuarioActivo()) return;
        const target = ev.target;
        if (!target || target.nodeType !== 1) return;

        if (estadoSentidos.tareaActiva) estadoSentidos.tareaActiva.toques++;

        if (target === document.body || target === document.documentElement) return;
        if (esElementoInteractivo(target)) return;

        const txt = (target.innerText || "").replace(/\s+/g, " ").trim();
        if (!txt || txt.length < 3 || txt.length > 65) return;
        const vista = vistaActivaNombre();
        if (vista === "login" || vista === "init") return;

        const sig = `${vista}|${target.tagName}|${txt.slice(0, 34)}`;
        const ahora = Date.now();
        const prev = estadoSentidos.ultimoToqueMuerto;

        if (prev.sig === sig && (ahora - prev.ts) < 4200) {
          prev.count++;
          prev.ts = ahora;
          if (prev.count === 2) {
            const st = cargarStatsUX();
            st.toquesMuertos = (st.toquesMuertos || 0) + 1;
            guardarStatsUX(st);

            emitirSensor(
              "USABILIDAD_UX",
              vista,
              `Toque muerto (2+ toques sin efecto) sobre "${txt.slice(0, 42)}" — parece botón o área táctil justa`,
              `dead_${sig}`,
              { solucion: "La IA ajustó el confort táctil automáticamente; revisar si conviene volverlo botón" }
            );

            // Auto-ajuste inmediato + Coaching si es usuario nuevo
            evaluarYAplicarAutoAdaptacion(true);
            mostrarCoachEnVivo(
              "TOQUE_MUERTO",
              "Tip de uso",
              `El texto "${txt.slice(0, 32)}" es solo informativo. Toca los botones de colores para abrir o guardar.`
            );
          }
        } else {
          estadoSentidos.ultimoToqueMuerto = { sig, ts: ahora, count: 1 };
        }
      } catch (e) {}
    }, { passive: true });

    // Sentido 2: Dudas y cambios repetidos en selectores -> Coaching inmediato
    document.addEventListener("change", (ev) => {
      try {
        if (!usuarioActivo()) return;
        const el = ev.target;
        if (!el || el.tagName !== "SELECT") return;
        const vista = vistaActivaNombre();
        const lblEl = el.previousElementSibling;
        const nomCampo = (lblEl && lblEl.innerText ? lblEl.innerText : (el.id || "selector")).replace(/\s+/g, " ").trim().slice(0, 32);
        const clave = `${vista}|${el.id || nomCampo}`;
        const ahora = Date.now();

        if (!estadoSentidos.dudasSelect[clave]) estadoSentidos.dudasSelect[clave] = [];
        estadoSentidos.dudasSelect[clave] = estadoSentidos.dudasSelect[clave].filter((t) => (ahora - t) < 16000);
        estadoSentidos.dudasSelect[clave].push(ahora);

        if (estadoSentidos.dudasSelect[clave].length >= 3) {
          estadoSentidos.dudasSelect[clave] = [];
          const st = cargarStatsUX();
          st.dudasSelectores = (st.dudasSelectores || 0) + 1;
          guardarStatsUX(st);

          emitirSensor(
            "USABILIDAD_UX",
            vista,
            `Vacilación detectada: cambió 3+ veces el selector "${nomCampo}" en pocos segundos`,
            `duda_${clave}`,
            { solucion: "El Mentor explicó las opciones al usuario; evaluar aclarar etiqueta" }
          );

          if (el.id && el.id.startsWith("dynChk_")) {
            mostrarCoachEnVivo(
              "DUDA_SELECT",
              "¿Duda con el estado del equipo?",
              "Usa ✅ OK si está en regla, 🔧 En Recarga si fue llevado a taller, o 🚨 Con Falla si requiere reparación o falta algo."
            );
          }
        }
      } catch (e) {}
    }, { passive: true });

    // Sentido 4: Medición ligera de desplazamiento vertical
    window.addEventListener("scroll", () => {
      const t = estadoSentidos.tareaActiva;
      if (!t) return;
      const y = window.scrollY || 0;
      t.scrollPx += Math.abs(y - t.ultimoScrollY);
      t.ultimoScrollY = y;
    }, { passive: true });

    // Detectar alternancia repetida de Modo Día/Noche (señal de lectura difícil)
    if (typeof window.toggleDarkMode === "function" && !window._sysoCompaDarkWrapV675) {
      const origDark = window.toggleDarkMode;
      window._sysoCompaDarkWrapV675 = true;
      window.toggleDarkMode = function () {
        const r = origDark.apply(this, arguments);
        const ahora = Date.now();
        temaTogglesTS = temaTogglesTS.filter((t) => (ahora - t) < 120000);
        temaTogglesTS.push(ahora);
        setTimeout(() => evaluarYAplicarAutoAdaptacion(true), 200);
        return r;
      };
    }

    // Sentido 3 (Recorridos en círculo / Ping-Pong) + Aviso Anti-Abandono SIEMPRE activo + Coaching
    if (typeof window.nav === "function" && !window._sysoCompaNavWrapV675) {
      const origNav = window.nav;
      window._sysoCompaNavWrapV675 = true;
      window.nav = function (vista) {
        const anterior = vistaActivaNombre();
        if (usuarioActivo() && vista && vista !== anterior) {
          const ahora = Date.now();
          estadoSentidos.navHops.push({ v: vista, ts: ahora });
          estadoSentidos.navHops = estadoSentidos.navHops.filter((h) => (ahora - h.ts) < 24000).slice(-12);

          if (estadoSentidos.navHops.length >= 5) {
            const ruta = estadoSentidos.navHops.map((h) => h.v);
            const unicos = new Set(ruta);
            if (unicos.size >= 2 && unicos.size <= 3) {
              const st = cargarStatsUX();
              st.buclesNavegacion = (st.buclesNavegacion || 0) + 1;
              guardarStatsUX(st);
              emitirSensor(
                "USABILIDAD_UX",
                vista,
                `Recorrido en círculo (${ruta.slice(-5).join(" ➔ ")}) en <24s — posible búsqueda de función`,
                `pingpong_${Array.from(unicos).sort().join("_")}`,
                { solucion: "El Mentor ofreció orientación rápida entre pestañas" }
              );
              estadoSentidos.navHops = [];
              mostrarCoachEnVivo(
                "PING_PONG",
                "¿Buscas alguna opción?",
                "📋 Control sirve para inspeccionar equipos, 📊 Historial para ver lo pendiente/editar y ⚙️ Ajustes para tu perfil y alertas."
              );
            }
          }

          // Protección Anti-Abandono siempre activa (cero botón manual)
          if (estadoSentidos.tareaActiva && anterior === "control") {
            const idEq = document.getElementById("idEquipo") ? document.getElementById("idEquipo").value : "";
            const obs = document.getElementById("observaciones") ? document.getElementById("observaciones").value.trim() : "";
            if (idEq && obs) {
              cerrarTareaMedicion(false, `cambió a ${vista}`);
              mostrarCoachEnVivo(
                "ABANDONO",
                `Control de ${idEq} sin guardar`,
                "Saliste de Control dejando notas escritas. Puedes volver en 1 toque para terminarlo.",
                { label: "↩️ Volver a Control", fn: () => typeof nav === "function" && nav("control", document.getElementById("tabBtnControl")) }
              );
            } else {
              estadoSentidos.tareaActiva = null;
            }
          }
        }
        const res = origNav.apply(this, arguments);
        setTimeout(() => {
          evaluarYAplicarAutoAdaptacion(false);
          if (vista === "control") renderTarjetaMentorNuevoUsuario();
        }, 300);
        return res;
      };
    }

    // Enganchar escaneo, guardado, cámara QR cancelada y fallas revertidas
    if (typeof window.procesarEscaneo === "function" && !window._sysoCompaScanWrapV675) {
      const origScan = window.procesarEscaneo;
      window._sysoCompaScanWrapV675 = true;
      window.procesarEscaneo = function (id) {
        const r = origScan.apply(this, arguments);
        if (id) iniciarTareaMedicion("control", String(id).trim().toUpperCase());
        setTimeout(instalarEscudoAntiContradiccionPermanente, 300);
        return r;
      };
    }

    if (typeof window.guardarRegistro === "function" && !window._sysoCompaSaveWrapV675) {
      const origSave = window.guardarRegistro;
      window._sysoCompaSaveWrapV675 = true;
      window.guardarRegistro = async function () {
        const res = await origSave.apply(this, arguments);
        const idDesp = document.getElementById("idEquipo") ? document.getElementById("idEquipo").value : "";
        if (!idDesp && estadoSentidos.tareaActiva && estadoSentidos.tareaActiva.tipo === "control") {
          cerrarTareaMedicion(true);
        }
        return res;
      };
    }

    if (typeof window.detenerCamaraQR === "function" && !window._sysoCompaQRStopWrapV675) {
      const origStopQR = window.detenerCamaraQR;
      window._sysoCompaQRStopWrapV675 = true;
      window.detenerCamaraQR = async function (fueCanceladoManual) {
        const r = await origStopQR.apply(this, arguments);
        if (fueCanceladoManual) {
          qrCanceladosSesion++;
          if (qrCanceladosSesion >= 2) {
            qrCanceladosSesion = 0;
            mostrarCoachEnVivo(
              "QR_DIFICIL",
              "¿Cuesta escanear el código QR?",
              "Si hay poca luz o la etiqueta está gastada, puedes tocar '🔦 Linterna' o elegir el equipo directo desde la Lista.",
              { label: "⌨️ Abrir Lista", fn: () => typeof window.abrirListaEnSectorActual === "function" && window.abrirListaEnSectorActual() }
            );
          }
        }
        return r;
      };
    }

    if (typeof window.cancelarFallaYVolverAOk === "function" && !window._sysoCompaFallaRevWrapV675) {
      const origRev = window.cancelarFallaYVolverAOk;
      window._sysoCompaFallaRevWrapV675 = true;
      window.cancelarFallaYVolverAOk = function () {
        const r = origRev.apply(this, arguments);
        fallasRevertidasSesion++;
        if (fallasRevertidasSesion >= 2) {
          fallasRevertidasSesion = 0;
          mostrarCoachEnVivo(
            "FALLA_REVERT",
            "Guía rápida de estados",
            "Marca 🚨 Con Falla solo si el equipo necesita reparación o le falta un elemento. Si fue a recarga usa 🔧 En Recarga; consumo normal de botiquín va en OK."
          );
        }
        return r;
      };
    }

    // Re-evaluación automática al girar el celular o cambiar tamaño de ventana
    let rzTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(() => evaluarYAplicarAutoAdaptacion(false), 500);
    }, { passive: true });
  }

  // =========================================================================
  // 4. AUTO-CONCIENCIA COMPLETA ("SABE TODO DE SÍ MISMA" + CURVA DE NOVATOS)
  // =========================================================================
  function construirAutoConcienciaCompaIA() {
    const paq = typeof window.sysoObtenerPaqueteIA === "function" ? window.sysoObtenerPaqueteIA() : {};
    const sensores = typeof window.sysoObtenerSensoresPlanta === "function" ? window.sysoObtenerSensoresPlanta() : [];
    const uxLocal = window.sysoObtenerResumenNerviosoUX();
    const mapaAprend = obtenerMapaAprendizajePlanta();

    const db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
    const mesActual = (paq && paq.mesAnalizado) || (typeof obtenerFechaHoraEstandar === "function" ? obtenerFechaHoraEstandar().mesISO : "");
    const ctrlSet = new Set(db.filter((r) => (typeof parsearMesDeRegistro === "function" ? parsearMesDeRegistro(r) === mesActual : true)).map((r) => r.ID_Equipo));
    const coberturaPorSeccion = {};
    const eqs = (typeof config !== "undefined" && config && config.equipos) || {};
    Object.keys(eqs).forEach((id) => {
      if (typeof esEquipoVirtualComunicacion === "function" && esEquipoVirtualComunicacion(id)) return;
      const s = eqs[id].seccion || "Sin Sección";
      if (!coberturaPorSeccion[s]) coberturaPorSeccion[s] = { total: 0, hechos: 0 };
      coberturaPorSeccion[s].total++;
      if (ctrlSet.has(id)) coberturaPorSeccion[s].hechos++;
    });

    return {
      identidad: {
        nombre: "Compa IA de Gestión SySO",
        version: window.SYSO_APP_VERSION || "V6.75",
        build: window.SYSO_APP_BUILD || "675",
        modoAdaptacion: "100% Automático por dispositivo (sin botones manuales ni conflictos) + Mentor IA graduable para usuarios nuevos",
        dispositivoActual: `${window.innerWidth}x${window.innerHeight}px | ${document.body.classList.contains("dark-mode") ? "Modo Noche" : "Modo Día"}`
      },
      plantaEnVivo: {
        mesActual,
        coberturaPorSeccion,
        inventario: paq.inventario || {},
        aprendizajeUsuarios: {
          nuevosSinGraduar: mapaAprend.nuevos.slice(0, 20),
          enPractica: mapaAprend.enProgreso.length,
          autonomosGraduados: mapaAprend.autonomos.length
        },
        ultimosControlesMes: (paq.controlesDelMes || []).slice(-18)
      },
      loQueSientoAhora: {
        anomaliasActivas: (paq.anomaliasLocales || []).slice(0, 20),
        sensoresPlantaUsuarios: sensores.slice(0, 25).map((e) => ({
          tipo: e.tipo, usuario: e.usuario, dispositivo: e.dispositivo, modulo: e.modulo,
          detalle: e.detalle, veces: e.veces || 1, solucion: e.solucion || "", fecha: e.fecha
        })),
        sistemaNerviosoLocal: uxLocal,
        decisionesAutoRecientes: cargarBitacoraAutoDecisiones().slice(0, 6),
        rendimiento: window._sysoPerfStatsV663 || {}
      },
      memoriaAprendida: (typeof config !== "undefined" && config && config.iaConfig && config.iaConfig.reglasAprendidas) || []
    };
  }

  // =========================================================================
  // 5. INTERFAZ EN 3 PESTAÑAS LIMPIAS (COMPAÑERO IA | AUDITORÍA | AUTO-AJUSTE Y MENTOR)
  // =========================================================================
  function cargarMemoriaChat() {
    if (chatHistorial.length > 0) return;
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_MEM_KEY) || "[]");
      if (Array.isArray(saved)) chatHistorial = saved.slice(-12);
    } catch (e) {}
  }

  function guardarMemoriaChat() {
    try { localStorage.setItem(CHAT_MEM_KEY, JSON.stringify(chatHistorial.slice(-12))); } catch (e) {}
  }

  function construirSaludoVivoCompa() {
    const con = construirAutoConcienciaCompaIA();
    const inv = con.plantaEnVivo.inventario || {};
    const sens = con.loQueSientoAhora.sensoresPlantaUsuarios || [];
    const nuevosCnt = (con.plantaEnVivo.aprendizajeUsuarios.nuevosSinGraduar || []).length;

    const puntos = [];
    if (inv.fallasActivas > 0) puntos.push(`🚨 <b>${inv.fallasActivas}</b> falla(s) activa(s)`);
    if (inv.sinUbicacion > 0) puntos.push(`📍 <b>${inv.sinUbicacion}</b> equipo(s) sin ubicación`);
    if (sens.length > 0) puntos.push(`📡 <b>${sens.length}</b> reporte(s) de celulares`);
    if (nuevosCnt > 0) puntos.push(`🎓 <b>${nuevosCnt}</b> usuario(s) nuevo(s) con Mentor activo`);

    const estadoTxt = puntos.length > 0
      ? `Ahora mismo estoy vigilando: ${puntos.join(", ")}.`
      : `Todo está estable y sin alertas activas en los dispositivos.`;

    return `Hola Jack, soy tu <b>Compa IA (${escHtml(con.identidad.version)})</b>. ${estadoTxt} El <b>Auto-Ajuste</b> y el <b>Mentor de Novatos</b> trabajan solos en cada teléfono sin que tengas que tocar interruptores. ¿Qué revisamos?`;
  }

  window.sysoCambiarTabCentroIA = function (tab) {
    tabPanelActual = tab || "COMPA";
    try { localStorage.setItem(TAB_ACTIVA_KEY, tabPanelActual); } catch (e) {}

    const wrap = document.getElementById("sysoCompaTabsBar");
    if (wrap) {
      wrap.querySelectorAll("button[data-iatab]").forEach((b) => {
        const act = b.dataset.iatab === tabPanelActual;
        b.style.background = act ? "#6366f1" : "var(--input-bg)";
        b.style.color = act ? "#fff" : "var(--text)";
        b.style.borderColor = act ? "#6366f1" : "var(--border)";
      });
    }

    const secCompa = document.getElementById("sysoTabBodyCompa");
    const secAudit = document.getElementById("sysoTabBodyAuditoria");
    const secAdapt = document.getElementById("sysoTabBodyAdaptaciones");

    if (secCompa) secCompa.classList.toggle("hidden", tabPanelActual !== "COMPA");
    if (secAudit) secAudit.classList.toggle("hidden", tabPanelActual !== "AUDITORIA");
    if (secAdapt) secAdapt.classList.toggle("hidden", tabPanelActual !== "ADAPTACIONES");

    if (tabPanelActual === "COMPA") renderChatCompaIA();
    if (tabPanelActual === "ADAPTACIONES") renderPestanaAutoAjusteYMentor();
  };

  function renderChatCompaIA() {
    cargarMemoriaChat();
    const box = document.getElementById("sysoCompaChatMessages");
    if (!box) return;
    compaAccionesMap = {};

    const saludoHtml = `
      <div style="background:rgba(99,102,241,0.1);border:1px solid #6366f1;border-radius:10px;padding:9px 11px;font-size:12px;line-height:1.45;margin-bottom:8px;">
        ${construirSaludoVivoCompa()}
      </div>`;

    const msgsHtml = chatHistorial.map((m, idxM) => {
      if (m.rol === "user") {
        return `
          <div style="display:flex;justify-content:flex-end;margin-bottom:7px;">
            <div style="max-width:86%;background:#2F5597;color:#fff;padding:8px 11px;border-radius:12px 12px 2px 12px;font-size:12px;line-height:1.4;word-break:break-word;">
              ${escHtml(m.texto)}
            </div>
          </div>`;
      }

      const textoHtml = escHtml(m.texto || "")
        .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/\n/g, "<br>");

      let btnsHtml = "";
      if (Array.isArray(m.acciones) && m.acciones.length > 0) {
        const btns = m.acciones.slice(0, 4).map((ac, idxA) => {
          const idAc = `CA_${idxM}_${idxA}`;
          compaAccionesMap[idAc] = ac;
          const colorBtn = ac.tipo === "PREPARAR_AVISO"
            ? "#0284c7"
            : (ac.tipo === "ORDEN_MEJORA" ? "#7c3aed" : (ac.tipo === "RECALIBRAR_AUTO" ? "#059669" : "#d97706"));
          return `<button type="button" class="btn-small" style="background:${colorBtn};color:#fff;padding:4px 9px;font-size:11px;" onclick="sysoEjecutarAccionCompaIA('${idAc}')">${escHtml(ac.etiqueta || "Ejecutar")}</button>`;
        }).join("");
        btnsHtml = `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:7px;">${btns}</div>`;
      }

      return `
        <div style="display:flex;justify-content:flex-start;margin-bottom:8px;">
          <div style="max-width:92%;background:var(--card-bg);border:1.5px solid var(--border);border-left:4px solid #6366f1;padding:8px 10px;border-radius:2px 12px 12px 12px;font-size:12px;line-height:1.45;word-break:break-word;">
            <div style="font-size:10.5px;font-weight:bold;color:#6366f1;margin-bottom:3px;">🤖 Compa IA ${m.modelo ? `• ${escHtml(m.modelo)}` : ""}</div>
            <div>${textoHtml}</div>
            ${btnsHtml}
          </div>
        </div>`;
    }).join("");

    box.innerHTML = saludoHtml + msgsHtml;
    box.scrollTop = box.scrollHeight;
  }

  window.sysoLimpiarChatCompaIA = function () {
    chatHistorial = [];
    guardarMemoriaChat();
    renderChatCompaIA();
  };

  window.sysoForzarRecalibracionAutoIA = function () {
    evaluarYAplicarAutoAdaptacion(true);
    renderPestanaAutoAjusteYMentor();
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("🔄 Auto-Ajuste recalibrado en este dispositivo");
  };

  window.sysoEjecutarAccionCompaIA = async function (idAc) {
    const ac = compaAccionesMap[idAc];
    if (!ac) return;

    if (ac.tipo === "RECALIBRAR_AUTO") {
      window.sysoForzarRecalibracionAutoIA();
      return;
    }
    if (ac.tipo === "IR_EQUIPO" && ac.valor && typeof window.irDirectoAEquipoIA === "function") {
      window.irDirectoAEquipoIA(ac.valor, "EDITAR_EQ");
      return;
    }
    if (ac.tipo === "IR_HISTORIAL" && ac.valor && typeof window.irDirectoAHistorialIA === "function") {
      window.irDirectoAHistorialIA(ac.valor, "", "", true);
      return;
    }
    if (ac.tipo === "PREPARAR_AVISO") {
      if (typeof window.abrirModalNotificacionesSySO !== "function") {
        return alert("El módulo de Avisos no está cargado.");
      }
      window.abrirModalNotificacionesSySO();
      setTimeout(() => {
        const det = document.getElementById("detailsNuevoAvisoSySO");
        if (det) det.open = true;
        const titEl = document.getElementById("avisoTituloInput");
        if (titEl) titEl.value = String(ac.titulo || "Guía rápida de uso SySO").slice(0, 88);
        const cueEl = document.getElementById("avisoCuerpoInput");
        if (cueEl) { cueEl.value = String(ac.valor || ""); cueEl.focus(); }
      }, 240);
      return;
    }
    if (ac.tipo === "ORDEN_MEJORA") {
      const txt = `=== ORDEN DE MEJORA TÉCNICA PROPUESTA POR COMPA IA (${window.SYSO_APP_VERSION || "V6.75"}) ===\nFecha: ${new Date().toLocaleString()}\n\n${ac.valor || ultimaOrdenMejoraTexto || ""}`;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(txt)
          .then(() => typeof mostrarToastGuardado === "function" && mostrarToastGuardado("📋 Orden de mejora copiada — lista para pegar en Gemini"))
          .catch(() => prompt("Copia esta orden de mejora:", txt));
      } else {
        prompt("Copia esta orden de mejora:", txt);
      }
    }
  };

  async function consultarGeminiCompaIA(preguntaUsuario, soloTexto = false) {
    const apiKey = typeof window.sysoObtenerLlaveGemini === "function" ? window.sysoObtenerLlaveGemini() : "";
    if (!apiKey) return { error: "Falta guardar tu llave de Google AI Studio arriba." };

    if (typeof window.sysoRecargarSensoresPlanta === "function") {
      try { await window.sysoRecargarSensoresPlanta(); } catch (e) {}
    }
    const autoConciencia = construirAutoConcienciaCompaIA();
    const ultimosTurnos = chatHistorial.slice(-6).map((m) => `${m.rol === "user" ? "Jack" : "Compa IA"}: ${m.texto}`).join("\n");

    const prompt = `Eres "Compa IA", un compañero de trabajo inteligente, autónomo y cercano para Jack Wiens dentro de "Gestión SySO" (${autoConciencia.identidad.version}).
Tu sistema ya se auto-ajusta solo en cada dispositivo (sin botones manuales que compitan entre sí) y tiene un Mentor IA automático que acompaña a los usuarios nuevos (0 a 4 controles) hasta que se gradúan.

ESTILO:
- Habla en español claro, directo y humano, como un colega técnico de confianza.
- Usa los datos reales del JSON: nombra códigos exactos de equipos, usuarios nuevos sin graduar, reportes del Mentor o sensores UX de compañeros.
- Si conviene mandar un aviso útil a los nuevos usuarios o a un sector, ofrece una acción "PREPARAR_AVISO".
- Si un problema requiere código nuevo en GitHub, ofrece una acción "ORDEN_MEJORA" lista para el desarrollador.

${soloTexto ? "Responde en texto claro y conciso (máximo 180 palabras)." : `Devuelve ÚNICAMENTE un JSON válido (sin texto fuera del JSON) con esta forma exacta:
{
  "respuesta": "Tu respuesta natural y concreta para Jack (puedes usar **negritas** y saltos de línea).",
  "acciones": [
    {
      "tipo": "IR_EQUIPO | IR_HISTORIAL | PREPARAR_AVISO | ORDEN_MEJORA | RECALIBRAR_AUTO",
      "etiqueta": "Texto corto del botón",
      "valor": "Código de equipo, texto del aviso o detalle técnico",
      "titulo": "Solo si es PREPARAR_AVISO"
    }
  ]
}`}

CONVERSACIÓN RECIENTE:
${ultimosTurnos || "(Inicio de charla)"}

MENSAJE ACTUAL DE JACK WIENS:
${preguntaUsuario}

AUTO-CONCIENCIA COMPLETA DE LA APP EN TIEMPO REAL:
${JSON.stringify(autoConciencia)}`;

    const modActivo = (typeof config !== "undefined" && config.iaConfig && config.iaConfig.modeloActivo) || "";
    const candidatos = [modActivo, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]
      .filter((m, idx, arr) => m && arr.indexOf(m) === idx && !/omni|tts|live|image|audio/i.test(m));

    for (let i = 0; i < candidatos.length; i++) {
      const mod = candidatos[i];
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mod)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 1100 }
          })
        });
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
          ? data.candidates[0].content.parts.map((p) => p.text || "").join("\n").trim()
          : "";
        if (!txt) continue;

        if (soloTexto) return { respuesta: txt, acciones: [], modelo: mod };

        try {
          const limpio = txt.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
          const ini = limpio.indexOf("{");
          const fin = limpio.lastIndexOf("}");
          if (ini !== -1 && fin > ini) {
            const parsed = JSON.parse(limpio.slice(ini, fin + 1));
            if (parsed && parsed.respuesta) {
              return {
                respuesta: String(parsed.respuesta),
                acciones: Array.isArray(parsed.acciones) ? parsed.acciones : [],
                modelo: mod
              };
            }
          }
        } catch (eParse) {}
        return { respuesta: txt, acciones: [], modelo: mod };
      } catch (e) {}
    }
    return { error: "No pude conectar con Gemini en este momento. Revisa tu conexión o llave API." };
  }

  window.sysoEnviarPreguntaCompaIA = async function (textoForzado = "") {
    if (chatEnCurso) return;
    const inp = document.getElementById("sysoCompaChatInput");
    const btn = document.getElementById("sysoCompaChatSendBtn");
    const pregunta = String(textoForzado || (inp ? inp.value : "")).trim();
    if (!pregunta) return;

    cargarMemoriaChat();
    chatHistorial.push({ rol: "user", texto: pregunta, ts: Date.now() });
    guardarMemoriaChat();
    if (inp && !textoForzado) inp.value = "";
    renderChatCompaIA();

    chatEnCurso = true;
    if (btn) { btn.disabled = true; btn.innerText = "⏳"; }
    const box = document.getElementById("sysoCompaChatMessages");
    const typingEl = document.createElement("div");
    typingEl.id = "sysoCompaTyping";
    typingEl.style.cssText = "font-size:11.5px;color:#6366f1;font-weight:bold;padding:6px 4px;";
    typingEl.textContent = "🧠 Compa IA revisando planta, usuarios nuevos y sensores...";
    if (box) { box.appendChild(typingEl); box.scrollTop = box.scrollHeight; }

    const res = await consultarGeminiCompaIA(pregunta, false);
    if (typingEl && typingEl.parentElement) typingEl.remove();

    if (res.error) {
      chatHistorial.push({ rol: "ia", texto: `⚠️ ${res.error}`, acciones: [], ts: Date.now() });
    } else {
      const ordenAct = (res.acciones || []).find((a) => a.tipo === "ORDEN_MEJORA");
      if (ordenAct && ordenAct.valor) ultimaOrdenMejoraTexto = ordenAct.valor;
      chatHistorial.push({ rol: "ia", texto: res.respuesta, acciones: res.acciones || [], modelo: res.modelo || "", ts: Date.now() });
    }
    guardarMemoriaChat();
    renderChatCompaIA();

    if (btn) { btn.disabled = false; btn.innerText = "Enviar"; }
    chatEnCurso = false;
  };

  function renderPestanaAutoAjusteYMentor() {
    const body = document.getElementById("sysoTabBodyAdaptaciones");
    if (!body) return;
    const ux = window.sysoObtenerResumenNerviosoUX();
    const mapaAp = obtenerMapaAprendizajePlanta();
    const sensores = typeof window.sysoObtenerSensoresPlanta === "function" ? window.sysoObtenerSensoresPlanta() : [];
    const asistenciasMentor = sensores.filter((s) => s.tipo === "MENTOR_UX");
    const decisiones = cargarBitacoraAutoDecisiones();

    const listaNuevosHtml = mapaAp.nuevos.length > 0
      ? mapaAp.nuevos.slice(0, 12).map((u) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px dashed var(--border);font-size:11.5px;gap:6px;">
            <span>🌱 <b>${escHtml(u.nombre)}</b> <small class="text-muted">(${escHtml(u.secciones)})</small></span>
            <span style="background:rgba(5,150,105,0.12);color:#059669;padding:1px 7px;border-radius:8px;font-weight:bold;font-size:10.5px;">${u.controles}/5 controles</span>
          </div>`).join("")
      : '<div style="font-size:11.5px;color:var(--success);font-weight:bold;">🏆 Todos los usuarios activos ya superaron su etapa inicial.</div>';

    const decHtml = decisiones.length > 0
      ? decisiones.slice(0, 5).map((d) => `<div style="font-size:11px;padding:3px 0;border-bottom:1px dashed var(--border);"><b>[${escHtml(d.hora)}]</b> ${escHtml(d.texto)}</div>`).join("")
      : '<div class="text-muted" style="font-size:11px;">Este dispositivo está en parámetros óptimos (sin ajustes extra necesarios ahora).</div>';

    const badgesEstado = [
      `<span style="background:#059669;color:#fff;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:bold;">🧠 Escudo Anti-Contradicción: Siempre ON</span>`,
      `<span style="background:#059669;color:#fff;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:bold;">🛡️ Anti-Abandono: Siempre ON</span>`,
      `<span style="background:${perfilAutoActual.confortTactilMovil ? "#0284c7" : "#64748b"};color:#fff;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:bold;">👆 Confort Táctil: ${perfilAutoActual.confortTactilMovil ? "Auto-ON" : "Auto-Standby"}</span>`,
      `<span style="background:${perfilAutoActual.altoContrasteLegible ? "#0284c7" : "#64748b"};color:#fff;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:bold;">🌗 Alto Contraste: ${perfilAutoActual.altoContrasteLegible ? "Auto-ON" : "Auto-Standby"}</span>`,
      `<span style="background:${perfilAutoActual.compactarTarjetasLargas ? "#0284c7" : "#64748b"};color:#fff;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:bold;">📐 Compactación: ${perfilAutoActual.compactarTarjetasLargas ? "Auto-ON" : "Auto-Standby"}</span>`
    ].join(" ");

    body.innerHTML = `
      <div style="background:rgba(5,150,105,0.08);border:1.5px solid #059669;border-radius:8px;padding:9px 10px;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <b style="color:#059669;font-size:12.5px;">🤖 Auto-Ajuste Autónomo (Sin botones manuales ni conflictos)</b>
          <button type="button" class="btn-small btn-info" style="padding:3px 8px;font-size:10.5px;" onclick="sysoForzarRecalibracionAutoIA()">🔄 Recalibrar</button>
        </div>
        <p class="text-muted" style="font-size:11px;margin-bottom:6px;">Cada celular y PC se calibra solo cada 3 minutos según su pantalla, contraste y toques reales. No tienes que activar ni recordar nada.</p>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">${badgesEstado}</div>
        <div style="background:var(--card-bg);border:1px solid var(--border);border-radius:6px;padding:6px 8px;">
          <div style="font-size:11px;font-weight:bold;color:var(--primary);margin-bottom:3px;">📝 Decisiones automáticas recientes en este equipo:</div>
          ${decHtml}
        </div>
      </div>

      <div style="background:var(--card-bg);border:1.5px solid #0284c7;border-radius:8px;padding:9px 10px;margin-bottom:8px;">
        <div style="font-weight:bold;color:#0284c7;font-size:12.5px;margin-bottom:5px;">🎓 Radar de Aprendizaje de Nuevos Usuarios (Mentor IA Automático)</div>
        <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:6px;text-align:center;margin-bottom:8px;font-size:11px;">
          <div style="background:var(--input-bg);padding:6px;border-radius:6px;border:1px solid var(--border);"><b>🌱 ${mapaAp.nuevos.length}</b><br><small class="text-muted">Nuevos (0-4)</small></div>
          <div style="background:var(--input-bg);padding:6px;border-radius:6px;border:1px solid var(--border);"><b>📘 ${mapaAp.enProgreso.length}</b><br><small class="text-muted">En práctica</small></div>
          <div style="background:var(--input-bg);padding:6px;border-radius:6px;border:1px solid var(--border);"><b>🏆 ${mapaAp.autonomos.length}</b><br><small class="text-muted">Autónomos</small></div>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;"><b>Usuarios con Guía Mentor activa ahora</b> (se gradúan solos al 5° control):</div>
        <div style="max-height:150px;overflow-y:auto;">${listaNuevosHtml}</div>
        ${asistenciasMentor.length > 0 ? `<div style="margin-top:6px;font-size:11px;color:#059669;font-weight:bold;">💡 El Mentor asistió ${asistenciasMentor.length} vez/veces en vivo a compañeros (ver detalle en pestaña Auditoría).</div>` : ""}
      </div>

      <div style="background:var(--input-bg);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:11.5px;">
        <b style="color:var(--primary);">🧠 Pulso del Sistema Nervioso UX (Este equipo):</b>
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:6px;margin-top:5px;">
          <div>👆 <b>Toques muertos:</b> ${ux.toquesMuertosLocal}</div>
          <div>🤔 <b>Dudas select.:</b> ${ux.dudasSelectoresLocal}</div>
          <div>🔁 <b>Recorridos círculo:</b> ${ux.buclesNavegacionLocal}</div>
          <div>📏 <b>Esfuerzo medio:</b> ${ux.tareasMedias.promedioToques} toq. / ${ux.tareasMedias.promedioSeg}s</div>
        </div>
      </div>

      <button type="button" class="btn-small btn-info" style="width:100%;padding:9px;font-size:12px;" onclick="sysoGenerarOrdenMejoraGlobal()">📋 Copiar Radiografía de Usabilidad, Diseño y Aprendizaje</button>
    `;
  }

  window.sysoGenerarOrdenMejoraGlobal = function () {
    const con = construirAutoConcienciaCompaIA();
    const sens = con.loQueSientoAhora.sensoresPlantaUsuarios || [];
    const nuevos = (con.plantaEnVivo.aprendizajeUsuarios.nuevosSinGraduar || []).map((u) => `${u.nombre} (${u.controles}/5)`).join(", ") || "Ninguno";
    const texto = [
      `=== INFORME DE COMPA IA — AUTO-AJUSTE, MENTOR Y USABILIDAD (${con.identidad.version}) ===`,
      `Fecha: ${new Date().toLocaleString()} | Dispositivo: ${con.identidad.dispositivoActual}`,
      `Auto-Ajuste local: Tactil=${perfilAutoActual.confortTactilMovil}, Contraste=${perfilAutoActual.altoContrasteLegible}, Compacto=${perfilAutoActual.compactarTarjetasLargas}`,
      `Usuarios nuevos en aprendizaje (0-4 controles): ${nuevos}`,
      ``,
      `SEÑALES CAPTADAS EN TODA LA PLANTA (${sens.length}):`,
      sens.map((s, i) => `${i + 1}. [${s.tipo} | ${s.modulo}] ${s.usuario} (${s.dispositivo}) ${s.veces}x: ${s.detalle}${s.solucion ? ` -> ${s.solucion}` : ""}`).join("\n") || "- Sin incidencias activas.",
      ``,
      `ANOMALÍAS DE INVENTARIO/DATOS (${(con.loQueSientoAhora.anomaliasActivas || []).length}):`,
      (con.loQueSientoAhora.anomaliasActivas || []).map((a) => `- [${a.modulo}] ${a.detalle}`).join("\n") || "- Ninguna."
    ].join("\n");

    if (navigator.clipboard) {
      navigator.clipboard.writeText(texto)
        .then(() => typeof mostrarToastGuardado === "function" && mostrarToastGuardado("📋 Informe completo copiado — listo para pegar aquí"))
        .catch(() => prompt("Copia el informe:", texto));
    } else {
      prompt("Copia el informe:", texto);
    }
  };

  window.sysoIntegrarCompaIAEnPanel = function () {
    if (!esCreadorSeguro()) return;
    const panel = document.getElementById("panelCerebroIAUnificadoV670");
    if (!panel) return;

    if (document.getElementById("sysoCompaTabsBar")) {
      if (tabPanelActual === "COMPA") renderChatCompaIA();
      if (tabPanelActual === "ADAPTACIONES") renderPestanaAutoAjusteYMentor();
      return;
    }

    const encabezado = panel.children[0];
    const hijosRestantes = Array.from(panel.children).slice(1);

    const tabsBar = document.createElement("div");
    tabsBar.id = "sysoCompaTabsBar";
    tabsBar.style.cssText = "display:grid;grid-template-columns:repeat(3, 1fr);gap:6px;margin:8px 0 10px 0;";
    tabsBar.innerHTML = `
      <button type="button" data-iatab="COMPA" class="btn-small" style="padding:8px 4px;font-size:11.5px;border:1.5px solid #6366f1;" onclick="sysoCambiarTabCentroIA('COMPA')">💬 Compañero IA</button>
      <button type="button" data-iatab="AUDITORIA" class="btn-small" style="padding:8px 4px;font-size:11.5px;border:1.5px solid var(--border);" onclick="sysoCambiarTabCentroIA('AUDITORIA')">📡 Auditoría</button>
      <button type="button" data-iatab="ADAPTACIONES" class="btn-small" style="padding:8px 4px;font-size:11.5px;border:1.5px solid var(--border);" onclick="sysoCambiarTabCentroIA('ADAPTACIONES')">🎓 Auto-Ajuste</button>
    `;

    const bodyCompa = document.createElement("div");
    bodyCompa.id = "sysoTabBodyCompa";
    bodyCompa.innerHTML = `
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('¿Cómo viene la planta hoy y qué requiere mi atención primero?')">📋 Parte de hoy</button>
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('¿Cómo van los usuarios nuevos aprendiendo la app y quién tuvo más dudas?')">🎓 Usuarios nuevos</button>
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('¿Qué estás sintiendo en la usabilidad y diseño en los celulares de los compañeros?')">🧭 Qué sientes en UX</button>
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('Hazme una propuesta de 3 mejoras concretas para evolucionar la app')">🚀 Proponer mejoras</button>
      </div>
      <div id="sysoCompaChatMessages" style="max-height:300px;overflow-y:auto;background:var(--input-bg);border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;"></div>
      <div style="display:flex;gap:6px;align-items:center;">
        <input type="text" id="sysoCompaChatInput" placeholder="Háblame como a un compañero: pregunta lo que quieras..." style="flex:1;padding:9px 10px;font-size:13px;" onkeydown="if(event.key==='Enter') sysoEnviarPreguntaCompaIA()">
        <button type="button" id="sysoCompaChatSendBtn" class="btn-small" style="background:#6366f1;padding:9px 13px;font-size:12px;" onclick="sysoEnviarPreguntaCompaIA()">Enviar</button>
        <button type="button" class="btn-small btn-dark" style="padding:9px 9px;font-size:12px;" title="Limpiar charla" onclick="sysoLimpiarChatCompaIA()">🧹</button>
      </div>
    `;

    const bodyAudit = document.createElement("div");
    bodyAudit.id = "sysoTabBodyAuditoria";
    hijosRestantes.forEach((el) => bodyAudit.appendChild(el));

    const bodyAdapt = document.createElement("div");
    bodyAdapt.id = "sysoTabBodyAdaptaciones";

    if (encabezado) encabezado.insertAdjacentElement("afterend", tabsBar);
    else panel.insertBefore(tabsBar, panel.firstChild);
    tabsBar.insertAdjacentElement("afterend", bodyCompa);
    bodyCompa.insertAdjacentElement("afterend", bodyAudit);
    bodyAudit.insertAdjacentElement("afterend", bodyAdapt);

    window.sysoCambiarTabCentroIA(tabPanelActual);
  };

  function conectarModoAnalistaEnAyudaSuperior() {
    if (typeof window.consultarAsistenteAyudaLibre !== "function" || window._sysoCompaAyudaWrapV675) return;
    const origAyuda = window.consultarAsistenteAyudaLibre;
    window._sysoCompaAyudaWrapV675 = true;

    window.consultarAsistenteAyudaLibre = async function () {
      const esAnalista = esCreadorSeguro() && typeof modoChatIAActual !== "undefined" && modoChatIAActual === "ANALISTA";
      if (!esAnalista) return await origAyuda.apply(this, arguments);

      const inp = document.getElementById("inputPreguntaAyuda");
      const box = document.getElementById("respuestaGraficaAyuda");
      const q = inp ? inp.value.trim() : "";
      if (!q || !box) return await origAyuda.apply(this, arguments);

      box.innerHTML = '<div style="color:#6366f1;font-weight:bold;">🧠 Compa IA analizando el estado completo de la app, sensores y usuarios nuevos...</div>';
      box.classList.remove("hidden");

      const res = await consultarGeminiCompaIA(q, true);
      if (res.error) {
        box.innerHTML = `<div class="alert-warning" style="margin:0;">⚠️ ${escHtml(res.error)}</div>`;
        return;
      }
      const htmlResp = escHtml(res.respuesta).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
      box.innerHTML = `
        <div style="font-size:11px;font-weight:bold;color:#6366f1;margin-bottom:5px;">🤖 Compa IA • Modo Analista (${escHtml(res.modelo || "Gemini")})</div>
        <div>${htmlResp}</div>
        <div style="margin-top:8px;">
          <button type="button" class="btn-small" style="background:#6366f1;padding:5px 10px;font-size:11px;" onclick="document.getElementById('modalAyudaIA').classList.add('hidden'); irACerebroIAUnificado(); sysoCambiarTabCentroIA('COMPA');">💬 Seguir charla en Centro IA</button>
        </div>`;
    };
  }

  // =========================================================================
  // 6. INICIALIZACIÓN Y CICLO PERIÓDICO AUTÓNOMO (CADA 3 MINUTOS)
  // =========================================================================
  function iniciarCompaIAV675() {
    instalarSistemaNerviosoUX();
    evaluarYAplicarAutoAdaptacion(true);
    conectarModoAnalistaEnAyudaSuperior();

    if (esCreadorSeguro()) {
      window.sysoIntegrarCompaIAEnPanel();
    }

    // Re-evaluación automática periódica cada 3 minutos en todos los dispositivos
    setInterval(() => {
      if (document.visibilityState === "visible") {
        evaluarYAplicarAutoAdaptacion(false);
        if (esCreadorSeguro() && document.getElementById("panelCerebroIAUnificadoV670") && !document.getElementById("sysoCompaTabsBar")) {
          window.sysoIntegrarCompaIAEnPanel();
        }
      }
    }, 180000);

    // Chequeo ligero de cambio de usuario/sesión para mostrar u ocultar la guía de novatos al instante
    let ultimoUsuarioNom = usuarioActivo() ? usuarioActivo().nombre : "";
    setInterval(() => {
      const actualNom = usuarioActivo() ? usuarioActivo().nombre : "";
      if (actualNom !== ultimoUsuarioNom) {
        ultimoUsuarioNom = actualNom;
        setTimeout(() => {
          evaluarYAplicarAutoAdaptacion(false);
          if (esCreadorSeguro()) window.sysoIntegrarCompaIAEnPanel();
        }, 450);
      }
    }, 2500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarCompaIAV675, 900));
  } else {
    setTimeout(iniciarCompaIAV675, 900);
  }
})();
