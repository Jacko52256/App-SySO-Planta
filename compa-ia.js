// =========================================================================
// MÓDULO COMPA IA (V6.74): SISTEMA NERVIOSO UX (5 SENTIDOS) + AUTO-ADAPTACIÓN
// EN VIVO + AUTO-CONCIENCIA COMPLETA + COMPAÑERO CONVERSACIONAL (JACK WIENS)
// =========================================================================
(function () {
  const CHAT_MEM_KEY = "SySO_CompaIA_ChatMem_V674";
  const UX_STATS_KEY = "SySO_CompaIA_UXStats_V674";
  const LOCAL_ADAPT_KEY = "SySO_CompaIA_LocalAdapt_V674";
  const TAB_ACTIVA_KEY = "SySO_CompaIA_PanelTab_V674";

  // Catálogo de 6 Adaptaciones Autónomas Seguras (se aplican en vivo sin editar GitHub)
  const CATALOGO_ADAPTACIONES = {
    confortTactilMovil: {
      icono: "👆",
      titulo: "Confort Táctil en Celulares",
      desc: "Agranda áreas táctiles (mín. 38px) y espaciado de botones en pantallas ≤ 560px para evitar toques fallidos.",
      disparador: "Toques muertos o botones pequeños en móviles"
    },
    altoContrasteLegible: {
      icono: "🌗",
      titulo: "Alto Contraste Reforzado",
      desc: "Refuerza la nitidez de textos secundarios, bordes y etiquetas en Modo Día y Modo Noche.",
      disparador: "Alertas de contraste bajo del Ojo Visual o WCAG"
    },
    compactarTarjetasLargas: {
      icono: "📐",
      titulo: "Compactación Inteligente de Scroll",
      desc: "Reduce espacios verticales innecesarios en Control e Historial para completar tareas con menos desplazamiento.",
      disparador: "Esfuerzo alto de scroll (> 3000px) en controles"
    },
    autocompletarFallasInteligente: {
      icono: "🧠",
      titulo: "Escudo Anti-Contradicción en Vivo",
      desc: "Avisa al inspector en tiempo real si dejó todo OK pero escribió una nota que indica falla (ej. 'Obstruido').",
      disparador: "Contradicciones detectadas en Historial"
    },
    guiaContextualControl: {
      icono: "🧭",
      titulo: "Guía Discreta en Terreno",
      desc: "Muestra un recordatorio compacto en Control (foto solo si hay falla, atajos rápidos) para reducir dudas.",
      disparador: "Dudas repetidas en selectores o recorridos en círculo"
    },
    confirmacionAntiAbandono: {
      icono: "🛡️",
      titulo: "Aviso Suave Anti-Abandono",
      desc: "Si un operario cambia de pestaña dejando un control o edición sin guardar, muestra un aviso rápido para volver.",
      disparador: "Abandonos frecuentes o salidas sin guardar"
    }
  };

  let chatHistorial = [];
  let chatEnCurso = false;
  let tabPanelActual = localStorage.getItem(TAB_ACTIVA_KEY) || "COMPA";
  let ultimaOrdenMejoraTexto = "";
  let compaAccionesMap = {};
  let nerviosoInstalado = false;

  // Estado local en tiempo real de los 5 Sentidos UX
  let estadoSentidos = {
    ultimoToqueMuerto: { sig: "", ts: 0, count: 0 },
    dudasSelect: {},
    navHops: [],
    tareaActiva: null, // { tipo, id, inicioTS, toques, scrollPx, ultimoScrollY }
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
      tareasCompletadas: 0,
      toquesTotalesTareas: 0,
      scrollTotalTareas: 0,
      tiempoTotalSegTareas: 0,
      embudos: {
        control: { ini: 0, ok: 0, ab: 0 },
        editarHist: { ini: 0, ok: 0, ab: 0 },
        altaEquipo: { ini: 0, ok: 0, ab: 0 },
        avisoPush: { ini: 0, ok: 0, ab: 0 },
        camaraQR: { ini: 0, ok: 0, ab: 0 }
      }
    };
  }

  function guardarStatsUX(st) {
    try { localStorage.setItem(UX_STATS_KEY, JSON.stringify(st)); } catch (e) {}
  }

  window.sysoObtenerResumenNerviosoUX = function () {
    const st = cargarStatsUX();
    const n = Math.max(1, st.tareasCompletadas || 0);
    return {
      toquesMuertosLocal: st.toquesMuertos || 0,
      dudasSelectoresLocal: st.dudasSelectores || 0,
      buclesNavegacionLocal: st.buclesNavegacion || 0,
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
  // 1. LOS 5 SENTIDOS DEL SISTEMA NERVIOSO UX (EN TODOS LOS USUARIOS, 0 LAG)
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

      // Sentido 4: Reportar solo si la tarea exigió esfuerzo físico excesivo
      if (t.toques >= 26 || t.scrollPx >= 3600) {
        emitirSensor(
          "USABILIDAD_UX",
          t.tipo === "control" ? "control" : "historial",
          `Esfuerzo alto al completar ${t.tipo}${t.id ? ` (${t.id})` : ""}: ${t.toques} toques, ${Math.round(t.scrollPx)}px scroll en ${seg}s`,
          `esfuerzo_${t.tipo}_${window.innerWidth}px`,
          { solucion: "Activar 'Compactación Inteligente de Scroll' o simplificar pasos del formulario" }
        );
      }
    } else {
      // Sentido 5: Embudo de abandono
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
          { solucion: "Revisar si el formulario es largo o activar 'Aviso Suave Anti-Abandono'" }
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

    // Sentido 1 (Toques Muertos) + Sentido 4 (Conteo de toques en tarea activa)
    document.addEventListener("click", (ev) => {
      try {
        if (!usuarioActivo()) return;
        const target = ev.target;
        if (!target || target.nodeType !== 1) return;

        if (estadoSentidos.tareaActiva) {
          estadoSentidos.tareaActiva.toques++;
        }

        // Ignorar clicks sobre fondo vacío o elementos interactivos reales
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
              `Toque muerto (2+ toques sin efecto) sobre "${txt.slice(0, 42)}" — parece botón o área táctil muy justa`,
              `dead_${sig}`,
              { solucion: "Convertir en elemento interactivo o activar 'Confort Táctil en Celulares'" }
            );

            // Auto-reflejo protector local en teléfonos muy angostos tras 3 toques muertos
            if (window.innerWidth <= 420 && st.toquesMuertos >= 3) {
              activarReflejoLocalTactil();
            }
          }
        } else {
          estadoSentidos.ultimoToqueMuerto = { sig, ts: ahora, count: 1 };
        }
      } catch (e) {}
    }, { passive: true });

    // Sentido 2: Dudas y cambios repetidos (Flip-Flop) en selectores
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
            { solucion: "Aclarar etiquetas del selector o activar 'Guía Discreta en Terreno'" }
          );
        }
      } catch (e) {}
    }, { passive: true });

    // Sentido 4: Medición ligera de desplazamiento vertical durante tarea activa
    window.addEventListener("scroll", () => {
      const t = estadoSentidos.tareaActiva;
      if (!t) return;
      const y = window.scrollY || 0;
      t.scrollPx += Math.abs(y - t.ultimoScrollY);
      t.ultimoScrollY = y;
    }, { passive: true });

    // Sentido 3 (Recorridos en círculo / Ping-Pong) + Aviso Suave Anti-Abandono
    if (typeof window.nav === "function" && !window._sysoCompaNavWrap) {
      const origNav = window.nav;
      window._sysoCompaNavWrap = true;
      window.nav = function (vista) {
        const anterior = vistaActivaNombre();
        if (usuarioActivo() && vista && vista !== anterior) {
          const ahora = Date.now();
          estadoSentidos.navHops.push({ v: vista, ts: ahora });
          estadoSentidos.navHops = estadoSentidos.navHops.filter((h) => (ahora - h.ts) < 24000).slice(-12);

          // Detectar 5+ saltos en < 24s volviendo a pestañas ya visitadas (ping-pong)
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
                `Recorrido en círculo (${ruta.slice(-5).join(" ➔ ")}) en <24s — posible dificultad para ubicar una opción`,
                `pingpong_${Array.from(unicos).sort().join("_")}`,
                { solucion: "Revisar accesos rápidos entre esos módulos o unificar acciones relacionadas" }
              );
              estadoSentidos.navHops = [];
            }
          }

          // Cerrar tarea activa como abandono si sale sin guardar
          if (estadoSentidos.tareaActiva && anterior === "control") {
            const idEq = document.getElementById("idEquipo") ? document.getElementById("idEquipo").value : "";
            const obs = document.getElementById("observaciones") ? document.getElementById("observaciones").value.trim() : "";
            if (idEq && obs) {
              cerrarTareaMedicion(false, `cambió a ${vista}`);
              if (estaAdaptacionActiva("confirmacionAntiAbandono") && typeof mostrarToastGuardado === "function") {
                mostrarToastGuardado(`🛡️ Recuerda: dejaste notas en ${idEq} sin guardar en Control`);
              }
            } else {
              estadoSentidos.tareaActiva = null;
            }
          }
        }
        const res = origNav.apply(this, arguments);
        if (vista === "control") {
          setTimeout(aplicarGuiaContextualYEscudoEnControl, 350);
        }
        return res;
      };
    }

    // Enganchar inicio y fin de flujos reales (Control, Edición Historial, QR)
    if (typeof window.procesarEscaneo === "function" && !window._sysoCompaScanWrap) {
      const origScan = window.procesarEscaneo;
      window._sysoCompaScanWrap = true;
      window.procesarEscaneo = function (id) {
        const r = origScan.apply(this, arguments);
        if (id) iniciarTareaMedicion("control", String(id).trim().toUpperCase());
        setTimeout(aplicarGuiaContextualYEscudoEnControl, 300);
        return r;
      };
    }

    if (typeof window.guardarRegistro === "function" && !window._sysoCompaSaveWrap) {
      const origSave = window.guardarRegistro;
      window._sysoCompaSaveWrap = true;
      window.guardarRegistro = async function () {
        const res = await origSave.apply(this, arguments);
        // Si el equipo se limpió tras guardar, la tarea se completó con éxito
        const idDesp = document.getElementById("idEquipo") ? document.getElementById("idEquipo").value : "";
        if (!idDesp && estadoSentidos.tareaActiva && estadoSentidos.tareaActiva.tipo === "control") {
          cerrarTareaMedicion(true);
        }
        return res;
      };
    }

    if (typeof window.guardarEdicionHistorialSySO === "function" && !window._sysoCompaEditHistSaveWrap) {
      const origEditSave = window.guardarEdicionHistorialSySO;
      window._sysoCompaEditHistSaveWrap = true;
      window.guardarEdicionHistorialSySO = async function () {
        const res = await origEditSave.apply(this, arguments);
        const st = cargarStatsUX();
        if (st.embudos && st.embudos.editarHist) { st.embudos.editarHist.ok++; guardarStatsUX(st); }
        return res;
      };
    }

    if (typeof window.activarQR === "function" && !window._sysoCompaQRWrap) {
      const origQR = window.activarQR;
      window._sysoCompaQRWrap = true;
      window.activarQR = function () {
        const st = cargarStatsUX();
        if (st.embudos && st.embudos.camaraQR) { st.embudos.camaraQR.ini++; guardarStatsUX(st); }
        return origQR.apply(this, arguments);
      };
    }
  }

  // =========================================================================
  // 2. MOTOR DE AUTO-ADAPTACIÓN EN VIVO (SEGURO Y REVERSIBLE EN TODA LA PLANTA)
  // =========================================================================
  function obtenerMapaAdaptacionesActivas() {
    const nube = (typeof config !== "undefined" && config && config.iaConfig && config.iaConfig.adaptacionesActivas) || {};
    let local = {};
    try { local = JSON.parse(localStorage.getItem(LOCAL_ADAPT_KEY) || "{}"); } catch (e) {}
    return { ...local, ...nube };
  }

  function estaAdaptacionActiva(clave) {
    const mapa = obtenerMapaAdaptacionesActivas();
    return mapa[clave] === true;
  }

  function activarReflejoLocalTactil() {
    try {
      const loc = JSON.parse(localStorage.getItem(LOCAL_ADAPT_KEY) || "{}");
      if (loc.confortTactilMovil) return;
      loc.confortTactilMovil = true;
      localStorage.setItem(LOCAL_ADAPT_KEY, JSON.stringify(loc));
      aplicarAdaptacionesVisualesEnVivo();
    } catch (e) {}
  }

  function aplicarAdaptacionesVisualesEnVivo() {
    const mapa = obtenerMapaAdaptacionesActivas();
    let css = "";

    if (mapa.confortTactilMovil) {
      css += `
        @media (max-width: 560px) {
          .btn-small { min-height: 36px !important; padding: 8px 11px !important; font-size: 12.5px !important; }
          .action-btns { gap: 8px !important; }
          select, input[type="text"], input[type="number"], input[type="month"], input[type="date"] { min-height: 42px !important; }
          .accordion-header, .sub-grupo-header { min-height: 44px !important; }
        }
      `;
    }

    if (mapa.altoContrasteLegible) {
      css += `
        .text-muted { opacity: 1 !important; color: #334155 !important; font-weight: 500; }
        body.dark-mode .text-muted { color: #cbd5e1 !important; }
        .card { border: 1.5px solid var(--border) !important; }
        .btn-outline { border-width: 2.2px !important; font-weight: 700 !important; }
        body.dark-mode .btn-primary, body.dark-mode .btn-info, body.dark-mode .btn-success { color: #020617 !important; font-weight: 800 !important; }
      `;
    }

    if (mapa.compactarTarjetasLargas) {
      css += `
        .card { padding: 11px 12px !important; margin: 7px 8px !important; }
        .form-group { margin-bottom: 8px !important; }
        .list-item { padding: 7px 6px !important; }
        .chart-card { padding: 8px 10px !important; margin-bottom: 8px !important; }
      `;
    }

    let styleTag = document.getElementById("sysoAdaptStylesV674");
    if (!styleTag) {
      styleTag = document.createElement("style");
      styleTag.id = "sysoAdaptStylesV674";
      document.head.appendChild(styleTag);
    }
    styleTag.textContent = css;

    aplicarGuiaContextualYEscudoEnControl();
  }

  function aplicarGuiaContextualYEscudoEnControl() {
    // 1. Guía discreta en terreno
    const zonaObs = document.getElementById("zonaObservaciones");
    let tipEl = document.getElementById("sysoGuiaContextualTipV674");
    const idEq = document.getElementById("idEquipo") ? document.getElementById("idEquipo").value : "";

    if (estaAdaptacionActiva("guiaContextualControl") && zonaObs && idEq) {
      if (!tipEl) {
        tipEl = document.createElement("div");
        tipEl.id = "sysoGuiaContextualTipV674";
        tipEl.style.cssText = "background:rgba(2,132,199,0.1);border-left:4px solid #0284c7;border-radius:6px;padding:6px 9px;font-size:11.5px;color:var(--text);margin-bottom:8px;";
        tipEl.innerHTML = "🧭 <b>Tip rápido:</b> Si todo está en regla, la foto es opcional. Si encuentras un problema, cambia el punto afectado a <b>🚨 Con Falla</b> para registrarlo correctamente.";
        zonaObs.insertBefore(tipEl, zonaObs.firstChild);
      }
    } else if (tipEl) {
      tipEl.remove();
    }

    // 2. Escudo Anti-Contradicción en tiempo real para TODOS los operarios
    const obsEl = document.getElementById("observaciones");
    if (!obsEl || obsEl.dataset.compaAntiContraBound) return;
    obsEl.dataset.compaAntiContraBound = "1";

    const revisarContraEnVivo = () => {
      let box = document.getElementById("sysoAlertaContraControlV674");
      if (!estaAdaptacionActiva("autocompletarFallasInteligente") || typeof window.sysoDetectarContradiccion !== "function") {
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
          box.id = "sysoAlertaContraControlV674";
          box.className = "alert-warning";
          box.style.cssText = "margin-top:6px;margin-bottom:0;font-size:12px;";
          obsEl.insertAdjacentElement("afterend", box);
        }
        box.innerHTML = `🧠 <b>Verificación inteligente:</b> Escribiste una nota que sugiere un problema (<i>"${escHtml(obsEl.value.trim().slice(0, 45))}"</i>), pero todos los puntos arriba figuran <b>OK</b>. Si corresponde reportar falla, cambia el punto afectado a <b>🚨 Con Falla</b>.`;
      } else if (box) {
        box.remove();
      }
    };

    obsEl.addEventListener("input", revisarContraEnVivo);
    document.addEventListener("change", (ev) => {
      if (ev.target && ev.target.id && ev.target.id.startsWith("dynChk_")) revisarContraEnVivo();
    });
  }

  window.sysoToggleAdaptacionPlanta = async function (clave, activar) {
    if (!esCreadorSeguro() || !CATALOGO_ADAPTACIONES[clave] || typeof config === "undefined" || !config) return;
    if (!config.iaConfig) config.iaConfig = {};
    if (!config.iaConfig.adaptacionesActivas || typeof config.iaConfig.adaptacionesActivas !== "object") {
      config.iaConfig.adaptacionesActivas = {};
    }
    config.iaConfig.adaptacionesActivas[clave] = !!activar;
    if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(CFG_KEY, JSON.stringify(config));
    if (typeof parchearSubnodoConfigNube === "function") {
      await parchearSubnodoConfigNube("iaConfig", { adaptacionesActivas: config.iaConfig.adaptacionesActivas });
    }
    aplicarAdaptacionesVisualesEnVivo();
    renderPestanaAdaptaciones();
    const nom = CATALOGO_ADAPTACIONES[clave].titulo;
    if (typeof mostrarToastGuardado === "function") {
      mostrarToastGuardado(activar ? `⚡ "${nom}" activada en toda la planta` : `↩️ "${nom}" desactivada`);
    }
  };

  // =========================================================================
  // 3. AUTO-CONCIENCIA COMPLETA ("SABE TODO DE SÍ MISMA")
  // =========================================================================
  function construirAutoConcienciaCompaIA() {
    const paq = typeof window.sysoObtenerPaqueteIA === "function" ? window.sysoObtenerPaqueteIA() : {};
    const sensores = typeof window.sysoObtenerSensoresPlanta === "function" ? window.sysoObtenerSensoresPlanta() : [];
    const uxLocal = window.sysoObtenerResumenNerviosoUX();
    const adaptActivas = obtenerMapaAdaptacionesActivas();

    // Calcular cobertura del mes por sección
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

    const activosUsu = ((typeof config !== "undefined" && config && config.usuarios) || [])
      .filter((u) => u.activo !== false)
      .map((u) => ({ nombre: u.nombre, rol: u.rol, secciones: u.secciones || ["Todas"] }));

    return {
      identidad: {
        nombre: "Compa IA de Gestión SySO",
        version: window.SYSO_APP_VERSION || "V6.74",
        build: window.SYSO_APP_BUILD || "674",
        arquitecturaModulos: ["index.html (núcleo + auto-cargador)", "version.json (versionado automático)", "fcm-sos.js (Push FCM + Equipos + Permisos Admin)", "avisos-syso.js (Centro Notificaciones)", "historial-ia.js (Historial Agrupado + Ojo Visual Silencioso)", "compa-ia.js (Sistema Nervioso UX + Auto-Adaptación + Chat Compañero)", "firebase-messaging-sw.js (Caché inteligente + Push offline)"],
        dispositivoActual: `${window.innerWidth}x${window.innerHeight}px | ${document.body.classList.contains("dark-mode") ? "Modo Noche" : "Modo Día"}`
      },
      plantaEnVivo: {
        mesActual,
        coberturaPorSeccion,
        inventario: paq.inventario || {},
        usuariosActivosTotal: activosUsu.length,
        administradores: activosUsu.filter((u) => u.rol === "Admin").map((u) => u.nombre),
        ultimosControlesMes: (paq.controlesDelMes || []).slice(-18)
      },
      loQueSientoAhora: {
        anomaliasActivas: (paq.anomaliasLocales || []).slice(0, 20),
        sensoresPlantaUsuarios: sensores.slice(0, 25).map((e) => ({
          tipo: e.tipo, usuario: e.usuario, dispositivo: e.dispositivo, modulo: e.modulo,
          detalle: e.detalle, veces: e.veces || 1, solucion: e.solucion || "", fecha: e.fecha
        })),
        sistemaNerviosoLocal: uxLocal,
        rendimiento: window._sysoPerfStatsV663 || {}
      },
      adaptacionesDisponiblesYEstado: Object.keys(CATALOGO_ADAPTACIONES).map((k) => ({
        clave: k,
        titulo: CATALOGO_ADAPTACIONES[k].titulo,
        activa: !!adaptActivas[k]
      })),
      memoriaAprendida: (typeof config !== "undefined" && config && config.iaConfig && config.iaConfig.reglasAprendidas) || []
    };
  }

  // =========================================================================
  // 4. INTERFAZ UNIFICADA EN 3 PESTAÑAS + COMPAÑERO CONVERSACIONAL (JACK WIENS)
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
    const adaptOn = con.adaptacionesDisponiblesYEstado.filter((a) => a.activa).length;

    const puntos = [];
    if (inv.fallasActivas > 0) puntos.push(`🚨 <b>${inv.fallasActivas}</b> falla(s) activa(s)`);
    if (inv.sinUbicacion > 0) puntos.push(`📍 <b>${inv.sinUbicacion}</b> equipo(s) sin ubicación`);
    if (inv.vencidosOAgotados > 0) puntos.push(`⏱️ <b>${inv.vencidosOAgotados}</b> vencido(s)/agotado(s)`);
    if (sens.length > 0) puntos.push(`📡 <b>${sens.length}</b> señal(es) captadas en celulares de compañeros`);

    const estadoTxt = puntos.length > 0
      ? `Hoy estoy viendo ${puntos.join(", ")}.`
      : `Todo viene limpio hoy: sin fallas críticas ni señales de fricción en los celulares.`;

    return `Hola Jack, soy tu <b>Compa IA (${escHtml(con.identidad.version)})</b>. ${estadoTxt} Tengo <b>${adaptOn}</b> adaptación(es) activa(s) en planta y los 5 sentidos UX escuchando en silencio. ¿Qué revisamos juntos?`;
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
    if (tabPanelActual === "ADAPTACIONES") renderPestanaAdaptaciones();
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
          const colorBtn = ac.tipo === "ACTIVAR_ADAPTACION"
            ? "#059669"
            : (ac.tipo === "ORDEN_MEJORA" ? "#7c3aed" : (ac.tipo === "PREPARAR_AVISO" ? "#0284c7" : "#d97706"));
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

  window.sysoEjecutarAccionCompaIA = async function (idAc) {
    const ac = compaAccionesMap[idAc];
    if (!ac) return;

    if (ac.tipo === "ACTIVAR_ADAPTACION" && ac.valor && CATALOGO_ADAPTACIONES[ac.valor]) {
      const yaActiva = estaAdaptacionActiva(ac.valor);
      await window.sysoToggleAdaptacionPlanta(ac.valor, !yaActiva);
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
        if (titEl) titEl.value = String(ac.titulo || "Aviso Operativo SySO").slice(0, 88);
        const cueEl = document.getElementById("avisoCuerpoInput");
        if (cueEl) { cueEl.value = String(ac.valor || ""); cueEl.focus(); }
      }, 240);
      return;
    }
    if (ac.tipo === "ORDEN_MEJORA") {
      const txt = `=== ORDEN DE MEJORA TÉCNICA PROPUESTA POR COMPA IA (${window.SYSO_APP_VERSION || "V6.74"}) ===\nFecha: ${new Date().toLocaleString()}\n\n${ac.valor || ultimaOrdenMejoraTexto || ""}`;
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

    const prompt = `Eres "Compa IA", un compañero de trabajo inteligente, proactivo y cercano para Jack Wiens dentro de la aplicación industrial "Gestión SySO" (${autoConciencia.identidad.version}).
Conoces tu propia arquitectura, tus 5 sentidos UX (toques muertos, dudas, recorridos en círculo, esfuerzo, abandonos), tu Ojo Visual silencioso, el estado en vivo de toda la planta, los controles, fallas, usuarios y tus 6 adaptaciones en vivo.

ESTILO:
- Habla en español claro, práctico y humano, como un colega técnico de confianza (sin robótica ni relleno).
- Basa cada afirmación en los datos reales del JSON (nombra códigos de equipos, usuarios y dispositivos concretos).
- Si detectas un problema de usabilidad, diseño o dato que se resuelve con una de las 6 adaptaciones disponibles (confortTactilMovil, altoContrasteLegible, compactarTarjetasLargas, autocompletarFallasInteligente, guiaContextualControl, confirmacionAntiAbandono), sugiérela con una acción ejecutable.
- Si requiere un cambio de código nuevo en GitHub, incluye una acción tipo "ORDEN_MEJORA" con el detalle técnico listo para el desarrollador.

${soloTexto ? "Responde en texto claro y conciso (máximo 180 palabras)." : `Devuelve ÚNICAMENTE un JSON válido (sin texto fuera del JSON) con esta forma exacta:
{
  "respuesta": "Tu respuesta natural y concreta para Jack (puedes usar **negritas** y saltos de línea).",
  "acciones": [
    {
      "tipo": "ACTIVAR_ADAPTACION | IR_EQUIPO | IR_HISTORIAL | PREPARAR_AVISO | ORDEN_MEJORA",
      "etiqueta": "Texto corto del botón (ej: ⚡ Activar Confort Táctil)",
      "valor": "Clave exacta de adaptación, código de equipo, texto del aviso o detalle de la mejora",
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
    typingEl.textContent = "🧠 Compa IA revisando la planta, sensores y arquitectura...";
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

  function renderPestanaAdaptaciones() {
    const body = document.getElementById("sysoTabBodyAdaptaciones");
    if (!body) return;
    const mapa = obtenerMapaAdaptacionesActivas();
    const ux = window.sysoObtenerResumenNerviosoUX();
    const sensores = typeof window.sysoObtenerSensoresPlanta === "function" ? window.sysoObtenerSensoresPlanta() : [];
    const cntUX = sensores.filter((s) => s.tipo === "USABILIDAD_UX" || s.tipo === "EMBUDO_UX" || s.tipo === "FRUSTRACION_UX").length;
    const cntVis = sensores.filter((s) => s.tipo === "OJO_VISUAL" || s.tipo === "DISENO_UX" || s.tipo === "MARGEN_UX").length;

    const filasAdapt = Object.keys(CATALOGO_ADAPTACIONES).map((k) => {
      const a = CATALOGO_ADAPTACIONES[k];
      const on = mapa[k] === true;
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px;border:1.5px solid ${on ? "#059669" : "var(--border)"};background:${on ? "rgba(5,150,105,0.08)" : "var(--card-bg)"};border-radius:8px;margin-bottom:6px;">
          <div style="flex:1;min-width:170px;">
            <div style="font-size:12px;font-weight:bold;color:var(--text);">${a.icono} ${escHtml(a.titulo)}</div>
            <div style="font-size:11px;color:var(--text-muted);line-height:1.3;margin-top:2px;">${escHtml(a.desc)}</div>
          </div>
          <button type="button" class="btn-small ${on ? "btn-success" : "btn-dark"}" style="min-width:86px;padding:6px 10px;font-size:11px;" onclick="sysoToggleAdaptacionPlanta('${k}', ${!on})">
            ${on ? "✅ Activa" : "Activar"}
          </button>
        </div>`;
    }).join("");

    body.innerHTML = `
      <div style="background:var(--input-bg);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:11.5px;">
        <b style="color:var(--primary);">🧠 Pulso del Sistema Nervioso UX (En Vivo):</b>
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:6px;margin-top:6px;">
          <div>👆 <b>Toques muertos:</b> ${ux.toquesMuertosLocal}</div>
          <div>🤔 <b>Dudas select.:</b> ${ux.dudasSelectoresLocal}</div>
          <div>🔁 <b>Recorridos círculo:</b> ${ux.buclesNavegacionLocal}</div>
          <div>📏 <b>Esfuerzo medio:</b> ${ux.tareasMedias.promedioToques} toq. / ${ux.tareasMedias.promedioSeg}s</div>
          <div>🧭 <b>Alertas UX planta:</b> ${cntUX}</div>
          <div>👁️ <b>Alertas Visuales:</b> ${cntVis}</div>
        </div>
      </div>
      <div style="font-size:12px;font-weight:bold;color:var(--primary);margin-bottom:6px;">⚡ Adaptaciones Autónomas en Vivo (Se aplican al instante en toda la planta):</div>
      ${filasAdapt}
      <button type="button" class="btn-small btn-info" style="width:100%;padding:9px;font-size:12px;margin-top:4px;" onclick="sysoGenerarOrdenMejoraGlobal()">📋 Copiar Radiografía Completa de Usabilidad y Diseño para Desarrollador</button>
    `;
  }

  window.sysoGenerarOrdenMejoraGlobal = function () {
    const con = construirAutoConcienciaCompaIA();
    const sens = con.loQueSientoAhora.sensoresPlantaUsuarios || [];
    const adaptOn = con.adaptacionesDisponiblesYEstado.filter((a) => a.activa).map((a) => a.titulo).join(", ") || "Ninguna";
    const texto = [
      `=== INFORME DE COMPA IA — USABILIDAD, DISEÑO Y EVOLUCIÓN (${con.identidad.version}) ===`,
      `Fecha: ${new Date().toLocaleString()} | Dispositivo: ${con.identidad.dispositivoActual}`,
      `Adaptaciones en vivo activas: ${adaptOn}`,
      `Sistema Nervioso Local: Toques muertos=${con.loQueSientoAhora.sistemaNerviosoLocal.toquesMuertosLocal}, Dudas=${con.loQueSientoAhora.sistemaNerviosoLocal.dudasSelectoresLocal}, Ping-Pong=${con.loQueSientoAhora.sistemaNerviosoLocal.buclesNavegacionLocal}`,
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

    // Si ya fue integrado, solo actualizar contenido dinámico
    if (document.getElementById("sysoCompaTabsBar")) {
      if (tabPanelActual === "COMPA") renderChatCompaIA();
      if (tabPanelActual === "ADAPTACIONES") renderPestanaAdaptaciones();
      return;
    }

    // Reorganizar el contenido existente del panel en la pestaña "Auditoría y Sensores" sin perder IDs ni listeners
    const encabezado = panel.children[0];
    const hijosRestantes = Array.from(panel.children).slice(1);

    const tabsBar = document.createElement("div");
    tabsBar.id = "sysoCompaTabsBar";
    tabsBar.style.cssText = "display:grid;grid-template-columns:repeat(3, 1fr);gap:6px;margin:8px 0 10px 0;";
    tabsBar.innerHTML = `
      <button type="button" data-iatab="COMPA" class="btn-small" style="padding:8px 4px;font-size:11.5px;border:1.5px solid #6366f1;" onclick="sysoCambiarTabCentroIA('COMPA')">💬 Compañero IA</button>
      <button type="button" data-iatab="AUDITORIA" class="btn-small" style="padding:8px 4px;font-size:11.5px;border:1.5px solid var(--border);" onclick="sysoCambiarTabCentroIA('AUDITORIA')">📡 Auditoría</button>
      <button type="button" data-iatab="ADAPTACIONES" class="btn-small" style="padding:8px 4px;font-size:11.5px;border:1.5px solid var(--border);" onclick="sysoCambiarTabCentroIA('ADAPTACIONES')">⚡ Adaptaciones</button>
    `;

    // Contenedor Pestaña 1: Compañero IA Conversacional
    const bodyCompa = document.createElement("div");
    bodyCompa.id = "sysoTabBodyCompa";
    bodyCompa.innerHTML = `
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('¿Cómo viene la planta hoy y qué requiere mi atención primero?')">📋 Parte de hoy</button>
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('¿Qué estás sintiendo en la usabilidad y diseño en los celulares de los compañeros?')">🧭 Qué sientes en UX</button>
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('¿Qué adaptaciones en vivo me recomiendas activar ahora mismo y por qué?')">⚡ Qué adaptar</button>
        <button type="button" class="btn-small btn-outline" style="color:var(--primary);border:1px solid var(--primary);padding:4px 8px;font-size:11px;" onclick="sysoEnviarPreguntaCompaIA('Hazme una propuesta de 3 mejoras concretas para evolucionar la app')">🚀 Proponer mejoras</button>
      </div>
      <div id="sysoCompaChatMessages" style="max-height:300px;overflow-y:auto;background:var(--input-bg);border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;"></div>
      <div style="display:flex;gap:6px;align-items:center;">
        <input type="text" id="sysoCompaChatInput" placeholder="Háblame como a un compañero: pregunta lo que quieras..." style="flex:1;padding:9px 10px;font-size:13px;" onkeydown="if(event.key==='Enter') sysoEnviarPreguntaCompaIA()">
        <button type="button" id="sysoCompaChatSendBtn" class="btn-small" style="background:#6366f1;padding:9px 13px;font-size:12px;" onclick="sysoEnviarPreguntaCompaIA()">Enviar</button>
        <button type="button" class="btn-small btn-dark" style="padding:9px 9px;font-size:12px;" title="Limpiar charla" onclick="sysoLimpiarChatCompaIA()">🧹</button>
      </div>
    `;

    // Contenedor Pestaña 2: Auditoría y Sensores (los elementos existentes)
    const bodyAudit = document.createElement("div");
    bodyAudit.id = "sysoTabBodyAuditoria";
    hijosRestantes.forEach((el) => bodyAudit.appendChild(el));

    // Contenedor Pestaña 3: Adaptaciones Autónomas + Pulso UX
    const bodyAdapt = document.createElement("div");
    bodyAdapt.id = "sysoTabBodyAdaptaciones";

    if (encabezado) encabezado.insertAdjacentElement("afterend", tabsBar);
    else panel.insertBefore(tabsBar, panel.firstChild);
    tabsBar.insertAdjacentElement("afterend", bodyCompa);
    bodyCompa.insertAdjacentElement("afterend", bodyAudit);
    bodyAudit.insertAdjacentElement("afterend", bodyAdapt);

    window.sysoCambiarTabCentroIA(tabPanelActual);
  };

  // =========================================================================
  // 5. CONEXIÓN CON EL BOTÓN SUPERIOR "🤖 Ayuda IA" (MODO ANALISTA JACK WIENS)
  // =========================================================================
  function conectarModoAnalistaEnAyudaSuperior() {
    if (typeof window.consultarAsistenteAyudaLibre !== "function" || window._sysoCompaAyudaWrap) return;
    const origAyuda = window.consultarAsistenteAyudaLibre;
    window._sysoCompaAyudaWrap = true;

    window.consultarAsistenteAyudaLibre = async function () {
      const esAnalista = esCreadorSeguro() && typeof modoChatIAActual !== "undefined" && modoChatIAActual === "ANALISTA";
      if (!esAnalista) return await origAyuda.apply(this, arguments);

      const inp = document.getElementById("inputPreguntaAyuda");
      const box = document.getElementById("respuestaGraficaAyuda");
      const q = inp ? inp.value.trim() : "";
      if (!q || !box) return await origAyuda.apply(this, arguments);

      box.innerHTML = '<div style="color:#6366f1;font-weight:bold;">🧠 Compa IA analizando el estado completo de la app y la planta...</div>';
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
  // 6. INICIALIZACIÓN V6.74
  // =========================================================================
  function iniciarCompaIAV674() {
    instalarSistemaNerviosoUX();
    aplicarAdaptacionesVisualesEnVivo();
    conectarModoAnalistaEnAyudaSuperior();

    if (esCreadorSeguro()) {
      window.sysoIntegrarCompaIAEnPanel();
    }

    // Re-aplicar adaptaciones si se sincronizan cambios desde Firebase
    setInterval(() => {
      aplicarAdaptacionesVisualesEnVivo();
      if (esCreadorSeguro() && document.getElementById("panelCerebroIAUnificadoV670") && !document.getElementById("sysoCompaTabsBar")) {
        window.sysoIntegrarCompaIAEnPanel();
      }
    }, 8000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarCompaIAV674, 900));
  } else {
    setTimeout(iniciarCompaIAV674, 900);
  }
})();
