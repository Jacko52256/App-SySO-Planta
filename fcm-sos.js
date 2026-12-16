// =========================================================================
// MÓDULO WEB PUSH FCM + CARGA BAJO DEMANDA EQUIPOS + PERMISOS ADMIN (Auto-Versión)
// =========================================================================
(function () {
  const WORKER_URL = "https://syso-fcm-bridge.jackmich555.workers.dev";
  const VAPID_KEY = "BJmOKEuskg8L3AHro8c6XoHuH45f9AHs0Rfl3VuojzF7ZR-UyoKAAySguLeVfRGU0qcBKLxSLBi_OeUkZZIMaiA";
  const FIREBASE_CFG = {
    apiKey: "AIzaSyDpWyi18A5KJdJLS9RGEK0fVmkm4DcoKqU",
    authDomain: "syso-industrial.firebaseapp.com",
    databaseURL: "https://syso-industrial-default-rtdb.firebaseio.com",
    projectId: "syso-industrial",
    storageBucket: "syso-industrial.firebasestorage.app",
    messagingSenderId: "89972723899",
    appId: "1:89972723899:web:731db5a9c03a3ff3e5599e"
  };

  const SYNC_META_KEY = "SySO_FCM_SyncMeta_V661";
  const SYNC_TTL_MS = 12 * 60 * 60 * 1000;
  let sdkPromise = null;
  let registrandoAhora = false;
  let renderEquiposPendiente = true;
  let renderAjustesPendiente = true;
  let indiceInventario = {};

  const perfStats = window._sysoPerfStatsV663 || {
    arranqueMs: 0,
    ultimoRenderEquiposMs: 0,
    ultimoClicMs: 0,
    nubePingMs: null,
    configKB: null,
    histKB: null,
    localStorageKB: 0
  };
  window._sysoPerfStatsV663 = perfStats;

  window.obtenerUrlFirebasePlanta = function () {
    return FIREBASE_CFG.databaseURL;
  };

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escJs(str) {
    return String(str == null ? "" : str).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  function cargarScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error("No se pudo cargar " + src));
      document.head.appendChild(s);
    });
  }

  function cargarFirebaseSDK() {
    if (!sdkPromise) {
      sdkPromise = cargarScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js")
        .then(() => cargarScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js"));
    }
    return sdkPromise;
  }

  function obtenerDatosUsuarioActual() {
    try {
      if (typeof usuarioActual !== "undefined" && usuarioActual) {
        return {
          usuario: usuarioActual.nombre || "Brigadista",
          rol: usuarioActual.rol || "Inspector",
          grupos: Array.isArray(usuarioActual.grupo) ? usuarioActual.grupo : [usuarioActual.grupo || "Todos"],
          secciones: Array.isArray(usuarioActual.secciones) && usuarioActual.secciones.length ? usuarioActual.secciones : ["Todas"]
        };
      }
    } catch (e) {}
    const ult = localStorage.getItem("SySO_LastDeviceUser") || "Brigadista";
    return { usuario: ult, rol: "Inspector", grupos: ["Todos"], secciones: ["Todas"] };
  }

  function esCreadorSeguro() {
    try {
      if (typeof esUsuarioCreador === "function") return esUsuarioCreador();
    } catch (e) {}
    return false;
  }

  function esAdminSeguro() {
    try {
      if (esCreadorSeguro()) return true;
      if (typeof usuarioActual !== "undefined" && usuarioActual && usuarioActual.rol === "Admin") return true;
    } catch (e) {}
    return false;
  }

  async function fetchConTimeout(url, options, ms = 4000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      return await fetch(url, { ...options, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  // =========================================================================
  // 1. MOTOR WEB PUSH FCM (CLOUDFLARE WORKER, SIN NTFY)
  // =========================================================================
  function necesitaReSincronizarToken() {
    const token = localStorage.getItem("SySO_FCM_Token");
    if (!token) return true;
    try {
      const meta = JSON.parse(localStorage.getItem(SYNC_META_KEY) || "null");
      if (!meta || !meta.ts) return true;
      const p = obtenerDatosUsuarioActual();
      const firma = `${p.usuario}|${p.rol}|${p.grupos.join(",")}`;
      if (meta.firma !== firma) return true;
      return (Date.now() - meta.ts) > SYNC_TTL_MS;
    } catch (e) {
      return true;
    }
  }

  async function registrarDispositivoFCM(silencioso = false) {
    if (registrandoAhora) return { ok: false, motivo: "en-curso" };
    const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const esStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      if (!silencioso) {
        if (esIOS && !esStandalone) {
          alert("📱 En iPhone primero debes agregar Gestión SySO a la pantalla de inicio desde Safari y abrirla desde ese ícono.");
        } else {
          alert("⚠️ Este navegador no admite notificaciones Push en segundo plano. Usa Google Chrome actualizado.");
        }
      }
      return { ok: false, motivo: "no-soporte" };
    }

    let permiso = Notification.permission;
    if (permiso !== "granted") {
      if (silencioso) return { ok: false, motivo: "sin-permiso" };
      if (permiso === "denied") {
        alert("🔒 Las notificaciones están bloqueadas. Activa 'Notificaciones ➔ Permitir' junto a la barra de direcciones y vuelve a intentar.");
        return { ok: false, motivo: "denegado" };
      }
      permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        alert("⚠️ Debes tocar 'Permitir' para recibir alertas con la app cerrada.");
        return { ok: false, motivo: "rechazado" };
      }
    }

    registrandoAhora = true;
    try {
      await cargarFirebaseSDK();
      const swReg = await navigator.serviceWorker.register("./firebase-messaging-sw.js", { scope: "./" });
      await navigator.serviceWorker.ready;

      if (!firebase.apps || firebase.apps.length === 0) {
        firebase.initializeApp(FIREBASE_CFG);
      }
      const messaging = firebase.messaging();

      if (!window._sysoFcmForegroundBound) {
        window._sysoFcmForegroundBound = true;
        messaging.onMessage((payload) => {
          const tipo = (payload && payload.data && payload.data.tipo) || "";
          if (String(tipo).toLowerCase().includes("prueba")) {
            try { if (typeof sonarSirenaWebAudio === "function") sonarSirenaWebAudio(); } catch (e) {}
            if (typeof mostrarToastGuardado === "function") mostrarToastGuardado("🔔 Prueba Push FCM recibida correctamente");
            return;
          }
          try { if (typeof verificarSOSActivoEnNube === "function") verificarSOSActivoEnNube(); } catch (e) {}
        });
      }

      const token = await messaging.getToken({
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration: swReg
      });
      if (!token) throw new Error("Firebase no devolvió un token Push válido.");

      const perfil = obtenerDatosUsuarioActual();
      const res = await fetchConTimeout(`${WORKER_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          usuario: perfil.usuario,
          rol: perfil.rol,
          grupos: perfil.grupos,
          secciones: perfil.secciones
        })
      }, 6000);

      if (!res.ok) throw new Error("El puente Cloudflare devolvió HTTP " + res.status);

      const firma = `${perfil.usuario}|${perfil.rol}|${perfil.grupos.join(",")}`;
      localStorage.setItem("SySO_FCM_Token", token);
      localStorage.setItem("SySO_SOS_Guard_Active", "true");
      localStorage.setItem(SYNC_META_KEY, JSON.stringify({ firma, ts: Date.now() }));
      actualizarEstadoVisualBotonGuardia();
      return { ok: true, token };
    } catch (err) {
      if (!silencioso) {
        alert("❌ No se pudo vincular este dispositivo al canal Push FCM:\n" + (err.message || err));
      }
      return { ok: false, motivo: String(err.message || err) };
    } finally {
      registrandoAhora = false;
    }
  }

  window.probarPushFCMBloqueado = async function () {
    const token = localStorage.getItem("SySO_FCM_Token");
    if (!token) {
      alert("⚠️ Primero toca 'Activar Guardia S.O.S. Push' para registrar este celular.");
      return;
    }
    const btn = document.getElementById("btnProbarPushFCM");
    if (btn) {
      btn.disabled = true;
      btn.innerText = "⏳ Bloquea la pantalla o cierra Chrome (5s)...";
    }
    if (typeof mostrarToastGuardado === "function") {
      mostrarToastGuardado("⏳ Enviando prueba en 5 segundos... ¡Bloquea tu pantalla ahora!");
    }
    setTimeout(async () => {
      try {
        const perfil = obtenerDatosUsuarioActual();
        const res = await fetchConTimeout(`${WORKER_URL}/send-sos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo: "Prueba S.O.S.",
            seccion: "Prueba de Sistema",
            reporta: perfil.usuario,
            hora: new Date().toLocaleTimeString(),
            sosId: String(Date.now()),
            titulo: "🧪 PRUEBA ALERTA S.O.S. (SySO)",
            cuerpo: "Web Push FCM funcionando correctamente con la pantalla bloqueada."
          })
        }, 7000);
        const data = await res.json();
        if (btn) {
          btn.disabled = false;
          btn.innerText = `✅ Prueba enviada (${data.enviados || 0} cel.) — Probar de nuevo`;
        }
      } catch (e) {
        if (btn) {
          btn.disabled = false;
          btn.innerText = "🧪 Probar Alerta Push (Cuenta regresiva 5s)";
        }
        alert("❌ Error enviando prueba Push: " + (e.message || e));
      }
    }, 5000);
  };

  function inyectarBotonPruebaCreador() {
    const btnGuardia = document.getElementById("btnActivarGuardiaSOS");
    if (!btnGuardia) return;
    let btnTest = document.getElementById("btnProbarPushFCM");
    if (!esCreadorSeguro()) {
      if (btnTest) btnTest.remove();
      return;
    }
    if (!btnTest) {
      btnTest = document.createElement("button");
      btnTest.id = "btnProbarPushFCM";
      btnTest.type = "button";
      btnTest.className = "btn btn-info";
      btnTest.style.cssText = "margin-top:6px; font-size:13px;";
      btnTest.innerText = "🧪 Probar Alerta Push (Cuenta regresiva 5s)";
      btnTest.onclick = window.probarPushFCMBloqueado;
      btnGuardia.insertAdjacentElement("afterend", btnTest);
    }
  }

  window.actualizarEstadoVisualBotonGuardia = function () {
    const btn = document.getElementById("btnActivarGuardiaSOS");
    if (!btn) return;
    const activa = localStorage.getItem("SySO_SOS_Guard_Active") === "true";
    const tieneToken = !!localStorage.getItem("SySO_FCM_Token");
    const permOK = ("Notification" in window) && Notification.permission === "granted";

    if (activa && tieneToken && permOK) {
      btn.className = "btn btn-success";
      btn.innerHTML = "🛡️ Guardia S.O.S. Push 24/7 Activa (Sin ntfy)";
      try { if (typeof iniciarPulsoSilenciosoSegundoPlano === "function") iniciarPulsoSilenciosoSegundoPlano(); } catch (e) {}
    } else if (activa && !tieneToken) {
      btn.className = "btn btn-warning";
      btn.style.color = "#000";
      btn.innerHTML = "🔔 Tocar para Vincular Alertas Push FCM (Sin ntfy)";
    } else {
      btn.className = "btn btn-danger";
      btn.style.color = "";
      btn.innerHTML = "🔔 Activar Guardia S.O.S. Push 24/7 (App Cerrada)";
    }
    inyectarBotonPruebaCreador();
  };

  window.activarGuardiaSOS247 = async function () {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx && typeof sharedAudioCtx !== "undefined") {
        if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
        if (sharedAudioCtx.state === "suspended") await sharedAudioCtx.resume();
      }
      if (navigator.vibrate) navigator.vibrate(120);
    } catch (e) {}
    try { if ("wakeLock" in navigator) await navigator.wakeLock.request("screen"); } catch (e) {}

    const btn = document.getElementById("btnActivarGuardiaSOS");
    if (btn) btn.innerHTML = "⏳ Vinculando este celular con Firebase Push...";

    const res = await registrarDispositivoFCM(false);
    if (res.ok) {
      try { if (typeof iniciarPulsoSilenciosoSegundoPlano === "function") iniciarPulsoSilenciosoSegundoPlano(); } catch (e) {}
      alert("✅ GUARDIA S.O.S. PUSH 24/7 ACTIVADA EN ESTE TELÉFONO.");
    } else {
      actualizarEstadoVisualBotonGuardia();
    }
  };

  window.dispararSOS = async function (tipoEmergencia) {
    const selSec = document.getElementById("sosSeccion");
    const sec = selSec ? selSec.value : "Planta";
    const perfil = obtenerDatosUsuarioActual();
    const usr = perfil.usuario || "Operario de Planta";
    const horaStr = (typeof obtenerFechaHoraEstandar === "function")
      ? obtenerFechaHoraEstandar().fechaHora.split(", ")[1]
      : new Date().toLocaleTimeString();
    const sosId = Date.now();
    const payloadSOS = { active: true, id: sosId, tipo: tipoEmergencia, seccion: sec, reporta: usr, hora: horaStr };

    if (typeof cerrarModalSOS === "function") cerrarModalSOS();

    const pWorker = fetchConTimeout(`${WORKER_URL}/send-sos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo: tipoEmergencia,
        seccion: sec,
        reporta: usr,
        hora: horaStr,
        sosId: String(sosId),
        titulo: `🚨 ALERTA S.O.S.: ${String(tipoEmergencia).toUpperCase()}`,
        cuerpo: `📍 Sector: ${sec} | Reporta: ${usr} (${horaStr}) — Inicien protocolo de emergencia.`
      })
    }, 3500).catch(() => {});

    const cloudUrl = (typeof CLOUD_SOS_URL !== "undefined")
      ? CLOUD_SOS_URL
      : `${FIREBASE_CFG.databaseURL}/syso_sos_active.json`;

    const pFirebase = fetchConTimeout(cloudUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payloadSOS)
    }, 3500).catch(() => {});

    await Promise.allSettled([pWorker, pFirebase]);
    try { if (typeof verificarSOSActivoEnNube === "function") verificarSOSActivoEnNube(); } catch (e) {}

    let msg = `*🚨 ALERTA S.O.S. TIPO: ${tipoEmergencia.toUpperCase()} 🚨*\n\n📍 *Ubicación:* ${sec}\n👨‍🚒 *Reporta:* ${usr}\n⏰ *Hora:* ${horaStr}\n\n`;
    msg += tipoEmergencia === "Accidente Médico"
      ? `📢 *Atención requerida:* PA Equipo, Primeros Auxilios, Comunicación y Jefes de Brigada.\n\n`
      : `📢 *Atención requerida:* EVACUACIÓN INMEDIATA. Todo el personal de Brigada.\n\n`;
    msg += `🚨 *Brigadistas, inicien el protocolo de emergencia!*`;
    window.location.href = `whatsapp://send?text=${encodeURIComponent(msg)}`;
  };

  // Todos los Administradores pueden finalizar la alerta global S.O.S.
  window.finalizarAlertaSOSGlobalPlanta = async function () {
    if (!esAdminSeguro()) {
      if (typeof apagarMiAlarmaSOS === "function") apagarMiAlarmaSOS();
      return;
    }
    if (!confirm("👑 ¿Desea finalizar y apagar la alerta S.O.S. para TODOS los dispositivos de la planta?")) return;
    if (typeof apagarMiAlarmaSOS === "function") apagarMiAlarmaSOS();

    const perfil = obtenerDatosUsuarioActual();
    const cloudUrl = (typeof CLOUD_SOS_URL !== "undefined")
      ? CLOUD_SOS_URL
      : `${FIREBASE_CFG.databaseURL}/syso_sos_active.json`;

    await Promise.allSettled([
      fetchConTimeout(cloudUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: false, id: 0, finalizadoPor: perfil.usuario || "Admin", ts: Date.now() })
      }, 4000),
      fetchConTimeout(`${WORKER_URL}/send-sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "Finalizada",
          seccion: "Planta",
          reporta: perfil.usuario || "Admin",
          titulo: "✅ ALARMA S.O.S. FINALIZADA",
          cuerpo: `La alerta S.O.S. fue desactivada globalmente por ${perfil.usuario || "Administración"}.`
        })
      }, 4000)
    ]);
    if (typeof cerrarModalSOS === "function") cerrarModalSOS();
    alert("🔕 Alerta S.O.S. finalizada en toda la planta.");
  };

  // =========================================================================
  // 2. PERMISOS COMPLETOS PARA ADMINISTRADORES (SOLO IA EXCLUSIVA CREADOR)
  // =========================================================================
  function habilitarPermisosAdminCompletos() {
    window.borrarGrupo = async function (grp) {
      if (!esAdminSeguro()) return alert("Solo los Administradores pueden eliminar grupos.");
      if (grp === "Todos") return alert("El grupo 'Todos' está protegido por el sistema.");
      if (confirm(`¿Borrar grupo ${grp}?`)) {
        delete config.grupos[grp];
        if (config.prefijos) delete config.prefijos[grp];
        if (config.camposGrupo) delete config.camposGrupo[grp];
        if (typeof guardarYSubirANube === "function") await guardarYSubirANube();
        if (typeof poblarAdmin === "function") poblarAdmin(false);
        renderListasAjustesRapido();
      }
    };

    window.borrarUsuario = async function (id) {
      if (!esAdminSeguro()) return alert("Solo los Administradores pueden eliminar usuarios del padrón.");
      const objetivo = (config.usuarios || []).find((u) => String(u.id) === String(id));
      if (!objetivo) return;
      if (typeof esUsuarioCreador === "function" && esUsuarioCreador(objetivo) && !esCreadorSeguro()) {
        return alert("⛔ No se puede eliminar al perfil creador del sistema.");
      }
      if (typeof usuarioActual !== "undefined" && usuarioActual && String(usuarioActual.id) === String(id)) {
        return alert("⚠️ No puedes eliminar tu propio usuario mientras tienes la sesión abierta.");
      }
      if ((config.usuarios || []).length > 1 && confirm(`¿Borrar usuario ${objetivo.nombre}?`)) {
        config.usuarios = config.usuarios.filter((u) => String(u.id) !== String(id));
        if (typeof parchearSubnodoConfigNube === "function") {
          await parchearSubnodoConfigNube(null, { usuarios: config.usuarios });
        }
        if (typeof poblarAdmin === "function") poblarAdmin(true);
        renderListasAjustesRapido();
      }
    };

    window.borrarSeccion = async function (sec) {
      if (!esAdminSeguro()) return alert("Solo los Administradores pueden eliminar secciones de planta.");
      if (confirm(`¿Borrar sección ${sec}?`)) {
        config.secciones = (config.secciones || []).filter((s) => s !== sec);
        if (config.prefijosSeccion) delete config.prefijosSeccion[sec];
        if (typeof guardarYSubirANube === "function") await guardarYSubirANube();
        if (typeof poblarAdmin === "function") poblarAdmin(false);
        renderListasAjustesRapido();
      }
    };

    window.borrarQR = async function (id) {
      if (!esAdminSeguro()) return alert("Solo los Administradores pueden eliminar equipos del inventario.");
      if (confirm(`¿Borrar equipo ${id} de toda la planta?`)) {
        await ejecutarEliminarInline(id);
      }
    };

    window.borrarRegistroBitacora = async function (uid, id, fecha) {
      if (!esAdminSeguro()) return alert("Solo los Administradores pueden eliminar registros del historial.");
      if (!confirm(`¿Eliminar el control del equipo ${id} (${fecha})?`)) return;
      let db = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
      db = db.filter((r) => !((uid && r.uid === uid) || (r.ID_Equipo === id && r.Fecha === fecha)));
      if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(DB_KEY, JSON.stringify(db));
      else localStorage.setItem(DB_KEY, JSON.stringify(db));
      if (uid) {
        try {
          await fetch(`${FIREBASE_CFG.databaseURL}/syso_inspections/${encodeURIComponent(uid)}.json`, { method: "DELETE" });
        } catch (e) {}
      }
      if (typeof window.renderHistorial === "function") window.renderHistorial();
    };
  }

  // =========================================================================
  // 3. INVENTARIO DE EQUIPOS CON CARGA BAJO DEMANDA (1° SECCIÓN ➔ 2° GRUPO)
  // =========================================================================
  function estaVistaActiva(idVista) {
    const el = document.getElementById(idVista);
    return !!(el && el.classList.contains("active"));
  }

  function ordenarNatural(a, b) {
    return typeof sortNatural === "function"
      ? sortNatural(a, b)
      : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
  }

  function renderListasAjustesRapido() {
    if (typeof config === "undefined" || !config) return;
    const soyAdmin = esAdminSeguro();

    const lG = document.getElementById("listaGrupos");
    if (lG) {
      const filasG = [];
      Object.keys(config.grupos || {}).sort(ordenarNatural).forEach((g) => {
        if (g === "Todos") return;
        const camposAct = typeof obtenerCamposActivosGrupo === "function" ? obtenerCamposActivosGrupo(g) : [];
        const siglaG = typeof obtenerSiglaGrupo === "function" ? obtenerSiglaGrupo(g) : "";
        const gEsc = escJs(g);
        const btnDelG = soyAdmin ? `<button class="btn-small btn-s-del" onclick="borrarGrupo('${gEsc}')">❌</button>` : "";
        filasG.push(`<div class="list-item"><div><b>${escHtml(g)}</b> [Sigla: ${escHtml(siglaG)}]<br><small class="text-muted"><b>Chequeo:</b> ${escHtml((config.grupos[g] || []).join(", "))}</small><br><small class="text-muted" style="font-size:11px;"><b>Ficha:</b> ${camposAct.length ? escHtml(camposAct.join(", ")) : "Básica"}</small></div><div class="action-btns"><button class="btn-small btn-s-edit" onclick="cargarEdicionGrupo('${gEsc}')">✏️</button>${btnDelG}</div></div>`);
      });
      lG.innerHTML = filasG.join("");
    }

    const lU = document.getElementById("listaUsuarios");
    if (lU) {
      const filasU = (config.usuarios || []).map((u) => {
        const secs = (!u.secciones || u.secciones.includes("Todas")) ? "🌎 Todas las Secciones" : `📍 ${u.secciones.join(", ")}`;
        const esObjetivoCreador = typeof esUsuarioCreador === "function" && esUsuarioCreador(u);
        const puedeBorrarEste = soyAdmin && (!esObjetivoCreador || esCreadorSeguro());
        const btnDelU = puedeBorrarEste ? `<button class="btn-small btn-s-del" onclick="borrarUsuario(${u.id})">❌</button>` : "";
        const grpsTxt = Array.isArray(u.grupo) ? u.grupo.join(", ") : String(u.grupo || "Todos");
        return `<div class="list-item"><div><b>${escHtml(u.nombre)}</b> ${u.rol === "Admin" ? "(Admin)" : ""} ${u.activo === false ? '<span style="color:var(--danger);">(Baja)</span>' : ""}<br><small style="color:var(--primary);font-weight:bold;">${escHtml(secs)}</small><br><small class="text-muted">Grupos: [${escHtml(grpsTxt)}]</small></div><div class="action-btns"><button class="btn-small btn-s-edit" onclick="cargarEdicionUsu(${u.id})">✏️</button>${btnDelU}</div></div>`;
      });
      lU.innerHTML = filasU.join("");
    }

    const lS = document.getElementById("listaSecciones");
    if (lS) {
      const filasS = (config.secciones || []).map((s) => {
        const siglaS = typeof obtenerSiglaSeccion === "function" ? obtenerSiglaSeccion(s) : "";
        const sEsc = escJs(s);
        const btnDelS = soyAdmin ? `<button class="btn-small btn-s-del" onclick="borrarSeccion('${sEsc}')">❌</button>` : "";
        return `<div class="list-item"><span><b>${escHtml(s)}</b> <small class="text-muted">[Sigla: ${escHtml(siglaS)}-]</small></span><div class="action-btns"><button class="btn-small btn-s-edit" onclick="cargarEdicionSec('${sEsc}')">✏️</button>${btnDelS}</div></div>`;
      });
      lS.innerHTML = filasS.join("");
    }

    renderAjustesPendiente = false;
  }

  function construirHtmlTarjetasGrupo(sec, grp) {
    const bloqueSec = indiceInventario[sec];
    const items = (bloqueSec && bloqueSec.grupos[grp]) || [];
    const soyAdmin = esAdminSeguro();
    const mapaSinQR = (config.telemetria && config.telemetria.equiposSinQR) || {};

    return items.map((item) => {
      const eq = item.eq;
      const id = item.id;
      const infoV = item.infoV;
      const fallaTxt = config.fallas && config.fallas[id];
      const recargaTxt = config.enRecarga && config.enRecarga[id];
      const extraFicha = [];
      if (eq.capacidad) extraFicha.push(escHtml(eq.capacidad));
      if (eq.ubicacion) extraFicha.push(`📍 ${escHtml(eq.ubicacion)}`);
      if (Array.isArray(eq.insumos) && eq.insumos.length > 0) extraFicha.push(`💊 ${eq.insumos.length} ítems`);
      if ((mapaSinQR[id] || 0) >= 1) extraFicha.push(`🖨️ QR Dañado (${mapaSinQR[id]}x)`);

      const strExtra = extraFicha.length ? `<br><small class="text-muted">${extraFicha.join(" | ")}</small>` : "";
      const expInfo = infoV.vencido
        ? `<br><span style="color:var(--danger);font-size:11px;font-weight:bold;">⚠️ ${escHtml(infoV.detalle)}</span>`
        : (eq.vencimiento ? `<br><span style="color:var(--text-muted);font-size:11px;">Vence: ${escHtml(eq.vencimiento)}</span>` : "");
      const fallaBadge = fallaTxt
        ? `<br><span style="display:inline-flex;align-items:center;gap:4px;background:#fee2e2;color:#b91c1c;padding:2px 6px;border-radius:6px;font-size:11px;font-weight:bold;margin-top:3px;">🚨 ${escHtml(fallaTxt)} <button type="button" data-act="quitar-falla" data-id="${escHtml(id)}" style="background:#b91c1c;color:#fff;border:none;border-radius:4px;padding:0 5px;cursor:pointer;font-size:10px;" title="Limpiar falla">✖</button></span>`
        : "";
      const recBadge = recargaTxt
        ? `<br><span style="color:var(--warn-text);font-size:11px;font-weight:bold;">🔧 En Recarga (${escHtml(recargaTxt)})</span>`
        : "";

      const btnFoto = eq.tieneFotoRef
        ? `<button type="button" class="btn-small" style="background:#6366f1;" data-act="foto" data-id="${escHtml(id)}">📷 Foto</button>`
        : "";
      const btnDel = soyAdmin
        ? `<button type="button" class="btn-small btn-s-del" data-act="eliminar" data-id="${escHtml(id)}">🗑️</button>`
        : "";

      return `<div class="list-item" data-eq-card="${escHtml(id)}" style="padding:8px 8px 8px 10px;border-bottom:1px dashed var(--border);flex-direction:column;align-items:stretch;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="flex:1;min-width:180px;"><b>${escHtml(id)}</b> (${escHtml(eq.tipo || "Sin tipo")})${strExtra}${expInfo}${fallaBadge}${recBadge}</div>
          <div class="action-btns" style="justify-content:flex-end;">
            ${btnFoto}
            <button type="button" class="btn-small btn-warning" style="color:#000;" data-act="qr-uno" data-id="${escHtml(id)}">🖨️ QR</button>
            <button type="button" class="btn-small btn-s-edit" data-act="editar" data-id="${escHtml(id)}">✏️</button>
            <button type="button" class="btn-small btn-dark" data-act="trasladar" data-id="${escHtml(id)}">🚚</button>
            ${btnDel}
          </div>
        </div>
        <div class="inline-eq-panel hidden" style="margin-top:8px;"></div>
      </div>`;
    }).join("");
  }

  function construirHtmlGruposDeSeccion(sec, abrirTodos) {
    const bloqueSec = indiceInventario[sec];
    if (!bloqueSec) return "";
    const gruposOrd = Object.keys(bloqueSec.grupos).sort(ordenarNatural);

    return gruposOrd.map((grp) => {
      const items = bloqueSec.grupos[grp];
      const claveGrp = `${sec}__${grp}`;
      const abierto = abrirTodos || !!(window.gruposAbiertosInventario && window.gruposAbiertosInventario[claveGrp]);
      let alertasGrp = 0;
      for (let i = 0; i < items.length; i++) {
        if (items[i].alerta) alertasGrp++;
      }
      const badgeGrp = alertasGrp > 0 ? `<span class="badge-vencido">⚠️ ${alertasGrp}</span>` : "";
      const iconoGrp = typeof window.obtenerPerfilVisualGrupo === "function" ? window.obtenerPerfilVisualGrupo(grp).icono : "🔧";
      const cuerpoGrp = abierto ? construirHtmlTarjetasGrupo(sec, grp) : "";

      return `<div class="sub-accordion ${abierto ? "active" : ""}" data-sec="${escHtml(sec)}" data-grp="${escHtml(grp)}">
        <div class="sub-grupo-header" data-act="toggle-grp" data-sec="${escHtml(sec)}" data-grp="${escHtml(grp)}" style="flex-wrap:nowrap;">
          <div class="acc-title-wrap"><span class="acc-title-text">${iconoGrp} ${escHtml(grp)} (${items.length})</span>${badgeGrp}</div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            <button type="button" class="btn-small btn-warning" style="color:#000;white-space:nowrap;" data-act="qr-grp" data-sec="${escHtml(sec)}" data-grp="${escHtml(grp)}">🖨️ QR</button>
            <span class="grp-arrow" style="font-size:11px;">${abierto ? "▲" : "▼"}</span>
          </div>
        </div>
        <div class="sub-accordion-content" data-rendered="${abierto ? "1" : "0"}">${cuerpoGrp}</div>
      </div>`;
    }).join("");
  }

  function renderInventarioBajoDemanda() {
    const lQ = document.getElementById("listaEquipos");
    if (!lQ || typeof config === "undefined" || !config || !config.equipos) return;

    const t0 = performance.now();
    const inpBusq = document.getElementById("buscadorEquipos");
    const filtro = inpBusq ? inpBusq.value.toLowerCase().trim() : "";
    const abrirTodos = filtro.length > 0;
    const nuevoIndice = {};

    const ids = Object.keys(config.equipos).sort(ordenarNatural);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (typeof esEquipoVirtualComunicacion === "function" && esEquipoVirtualComunicacion(id)) continue;
      const eq = config.equipos[id];
      if (!eq) continue;

      if (filtro) {
        const strIns = Array.isArray(eq.insumos) ? eq.insumos.map((x) => x.nombre).join(" ") : "";
        const txt = `${id} ${eq.tipo || ""} ${eq.seccion || ""} ${eq.grupo || ""} ${eq.ubicacion || ""} ${eq.capacidad || ""} ${eq.serie || ""} ${strIns}`.toLowerCase();
        if (!txt.includes(filtro)) continue;
      }

      const sec = eq.seccion || "Sin Sección";
      const grp = eq.grupo || "Sin Grupo";
      const infoV = typeof verificarEquipoTieneVencidos === "function"
        ? verificarEquipoTieneVencidos(eq)
        : { vencido: false, detalle: "" };
      const tieneFalla = !!(config.fallas && config.fallas[id]);
      const alerta = !!(infoV.vencido || tieneFalla);

      if (!nuevoIndice[sec]) nuevoIndice[sec] = { total: 0, alertas: 0, grupos: {} };
      if (!nuevoIndice[sec].grupos[grp]) nuevoIndice[sec].grupos[grp] = [];
      nuevoIndice[sec].total++;
      if (alerta) nuevoIndice[sec].alertas++;
      nuevoIndice[sec].grupos[grp].push({ id, eq, infoV, alerta });
    }

    indiceInventario = nuevoIndice;
    const seccionesOrd = Object.keys(indiceInventario).sort(ordenarNatural);

    if (seccionesOrd.length === 0) {
      lQ.innerHTML = `<p class="text-muted" style="text-align:center;padding:16px;">${filtro ? "No se encontraron equipos para esa búsqueda." : "No hay equipos físicos registrados todavía."}</p>`;
    } else {
      const htmlSecciones = seccionesOrd.map((sec) => {
        const b = indiceInventario[sec];
        const siglaS = typeof obtenerSiglaSeccion === "function" ? obtenerSiglaSeccion(sec) : "";
        const abierta = abrirTodos || !!(window.seccionesAbiertasInventario && window.seccionesAbiertasInventario[sec]);
        const badgeSec = b.alertas > 0 ? `<span class="badge-vencido">⚠️ ${b.alertas}</span>` : "";
        const cuerpoSec = abierta ? construirHtmlGruposDeSeccion(sec, abrirTodos) : "";

        return `<div class="accordion ${abierta ? "active" : ""}" data-sec="${escHtml(sec)}">
          <div class="accordion-header" data-act="toggle-sec" data-sec="${escHtml(sec)}" style="flex-wrap:nowrap;">
            <div class="acc-title-wrap"><span class="acc-title-text">📍 ${escHtml(sec)} [${escHtml(siglaS)}] (${b.total})</span>${badgeSec}</div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
              <button type="button" class="btn-small btn-outline" style="border:1.5px solid currentColor;color:inherit;white-space:nowrap;" data-act="qr-sec" data-sec="${escHtml(sec)}">🖨️ QR</button>
              <span class="sec-arrow" style="font-size:11px;">${abierta ? "▲" : "▼"}</span>
            </div>
          </div>
          <div class="accordion-content" style="padding:0;" data-rendered="${abierta ? "1" : "0"}">${cuerpoSec}</div>
        </div>`;
      });
      lQ.innerHTML = htmlSecciones.join("");
    }

    renderEquiposPendiente = false;
    perfStats.ultimoRenderEquiposMs = Math.max(1, Math.round(performance.now() - t0));
  }

  function descargarLoteQRsSeccion(sec) {
    if (typeof QRious === "undefined") return alert("⏳ La librería de QR aún está cargando. Intenta en 2 segundos.");
    const bloqueSec = indiceInventario[sec];
    if (!bloqueSec) return alert("No hay equipos visibles en esta sección.");
    const equipos = [];
    Object.keys(bloqueSec.grupos).sort(ordenarNatural).forEach((g) => {
      bloqueSec.grupos[g].forEach((it) => equipos.push({ id: it.id, ...it.eq }));
    });
    if (equipos.length === 0) return alert("No hay equipos visibles para imprimir.");

    let html = `<html><head><meta charset="utf-8"><title>Lote QRs - ${escHtml(sec)}</title><style>body{font-family:sans-serif;text-align:center;padding:15px;}.no-print{margin-bottom:20px;}.btn-print{background:#2F5597;color:#fff;border:none;padding:12px 24px;font-size:16px;font-weight:bold;border-radius:8px;cursor:pointer;}.qr-box{display:inline-block;border:2px dashed #333;margin:8px;padding:12px;width:200px;vertical-align:top;page-break-inside:avoid;}img{width:100%;}h3{margin:4px 0;font-size:16px;}p{margin:0;font-size:11.5px;color:#333;}@media print{.no-print{display:none;}}</style></head><body><div class="no-print"><button class="btn-print" onclick="window.print()">🖨️ Imprimir ${equipos.length} Etiquetas de ${escHtml(sec)}</button></div><h2>Plancha de Etiquetas: ${escHtml(sec)}</h2>`;
    const gen = new QRious({ size: 240, level: "H" });
    equipos.forEach((eq) => {
      gen.value = eq.id;
      const sub = eq.capacidad ? `${eq.tipo} (${eq.capacidad})` : (eq.tipo || "");
      html += `<div class="qr-box"><h3>${escHtml(eq.id)}</h3><img src="${gen.toDataURL("image/png")}"><p>${escHtml(sub)}<br><b>${escHtml(eq.grupo)} — ${escHtml(eq.seccion)}</b></p></div>`;
    });
    html += `</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Lote_QRs_${sec.replace(/\s+/g, "_")}.html`;
    a.click();
  }

  function descargarQRIndividual(id) {
    if (typeof QRious === "undefined") return alert("⏳ La librería de QR aún está cargando. Intenta en 2 segundos.");
    const gen = new QRious({ size: 300, level: "H", value: id });
    const a = document.createElement("a");
    a.href = gen.toDataURL("image/png");
    a.download = `QR_${id}.png`;
    a.click();
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado(`🖨️ Etiqueta QR_${id}.png descargada`);
  }

  function abrirPanelTrasladoInline(cardEl, id) {
    const panel = cardEl.querySelector(".inline-eq-panel");
    const eq = config.equipos && config.equipos[id];
    if (!panel || !eq) return;
    if (!panel.classList.contains("hidden") && panel.dataset.mode === "traslado") {
      panel.classList.add("hidden");
      panel.innerHTML = "";
      return;
    }
    const opts = (config.secciones || []).slice().sort(ordenarNatural)
      .filter((s) => s !== eq.seccion)
      .map((s) => `<option value="${escHtml(s)}">${escHtml(s)}</option>`).join("");
    if (!opts) return alert("No hay otra sección creada para trasladar este equipo.");

    panel.dataset.mode = "traslado";
    panel.innerHTML = `<div style="background:var(--input-bg);border:1.5px solid var(--edit);border-radius:8px;padding:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
      <span style="font-size:12px;font-weight:bold;color:var(--primary);">🚚 Mover ${escHtml(id)} a:</span>
      <select class="sel-traslado-sec" style="flex:1;min-width:140px;padding:6px;font-size:12.5px;">${opts}</select>
      <button type="button" class="btn-small btn-success" data-act="confirmar-traslado" data-id="${escHtml(id)}">✅ Mover</button>
      <button type="button" class="btn-small btn-dark" data-act="cerrar-inline">Cancelar</button>
    </div>`;
    panel.classList.remove("hidden");
  }

  function abrirPanelEliminarInline(cardEl, id) {
    if (!esAdminSeguro()) return alert("Solo los Administradores pueden eliminar equipos del inventario.");
    const panel = cardEl.querySelector(".inline-eq-panel");
    if (!panel) return;
    if (!panel.classList.contains("hidden") && panel.dataset.mode === "eliminar") {
      panel.classList.add("hidden");
      panel.innerHTML = "";
      return;
    }
    panel.dataset.mode = "eliminar";
    panel.innerHTML = `<div style="background:#fef2f2;border:1.5px solid var(--danger);border-radius:8px;padding:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;">
      <span style="font-size:12px;font-weight:bold;color:#b91c1c;">⚠️ ¿Eliminar definitivamente ${escHtml(id)} de la planta?</span>
      <div class="action-btns">
        <button type="button" class="btn-small btn-s-del" data-act="confirmar-eliminar" data-id="${escHtml(id)}">🗑️ Sí, eliminar</button>
        <button type="button" class="btn-small btn-dark" data-act="cerrar-inline">Cancelar</button>
      </div>
    </div>`;
    panel.classList.remove("hidden");
  }

  async function ejecutarTrasladoInline(cardEl, id) {
    const sel = cardEl.querySelector(".sel-traslado-sec");
    const nuevaSec = sel ? sel.value : "";
    const eq = config.equipos && config.equipos[id];
    if (!eq || !nuevaSec || nuevaSec === eq.seccion) return;
    eq.seccion = nuevaSec;
    if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(CFG_KEY, JSON.stringify(config));
    if (typeof parchearSubnodoConfigNube === "function") {
      await parchearSubnodoConfigNube("equipos", { [id]: eq });
    }
    window.seccionesAbiertasInventario = window.seccionesAbiertasInventario || {};
    window.gruposAbiertosInventario = window.gruposAbiertosInventario || {};
    window.seccionesAbiertasInventario[nuevaSec] = true;
    window.gruposAbiertosInventario[`${nuevaSec}__${eq.grupo}`] = true;
    renderInventarioBajoDemanda();
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado(`🚚 ${id} trasladado a ${nuevaSec}`);
  }

  async function ejecutarEliminarInline(id) {
    if (!esAdminSeguro()) return;
    delete config.equipos[id];
    if (config.fallas) delete config.fallas[id];
    if (config.enRecarga) delete config.enRecarga[id];
    if (typeof guardarFotoReferenciaEnNube === "function") guardarFotoReferenciaEnNube(id, null);
    if (typeof guardarLocalSeguro === "function") guardarLocalSeguro(CFG_KEY, JSON.stringify(config));
    try {
      await fetch(`${FIREBASE_CFG.databaseURL}/syso_master_config/equipos/${encodeURIComponent(id)}.json`, { method: "DELETE" });
      await fetch(`${FIREBASE_CFG.databaseURL}/syso_master_config.json`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastModifiedTS: Date.now() })
      });
    } catch (e) {}
    renderInventarioBajoDemanda();
    if (typeof mostrarToastGuardado === "function") mostrarToastGuardado(`🗑️ Equipo ${id} eliminado`);
  }

  function vincularEventosDelegadosEquipos() {
    const lQ = document.getElementById("listaEquipos");
    if (!lQ || lQ.dataset.delegadoV669) return;
    lQ.dataset.delegadoV669 = "1";

    lQ.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-act]");
      if (!btn || !lQ.contains(btn)) return;
      const act = btn.dataset.act;

      if (act === "toggle-sec") {
        const sec = btn.dataset.sec;
        const acc = btn.closest(".accordion");
        if (!acc) return;
        const abriendo = !acc.classList.contains("active");
        window.seccionesAbiertasInventario = window.seccionesAbiertasInventario || {};
        window.seccionesAbiertasInventario[sec] = abriendo;
        const content = acc.querySelector(".accordion-content");
        if (abriendo && content && content.dataset.rendered !== "1") {
          content.innerHTML = construirHtmlGruposDeSeccion(sec, false);
          content.dataset.rendered = "1";
        }
        acc.classList.toggle("active", abriendo);
        const arrow = btn.querySelector(".sec-arrow");
        if (arrow) arrow.textContent = abriendo ? "▲" : "▼";
        return;
      }

      if (act === "toggle-grp") {
        const sec = btn.dataset.sec;
        const grp = btn.dataset.grp;
        const sub = btn.closest(".sub-accordion");
        if (!sub) return;
        const abriendo = !sub.classList.contains("active");
        window.gruposAbiertosInventario = window.gruposAbiertosInventario || {};
        window.gruposAbiertosInventario[`${sec}__${grp}`] = abriendo;
        const content = sub.querySelector(".sub-accordion-content");
        if (abriendo && content && content.dataset.rendered !== "1") {
          content.innerHTML = construirHtmlTarjetasGrupo(sec, grp);
          content.dataset.rendered = "1";
        }
        sub.classList.toggle("active", abriendo);
        const arrow = btn.querySelector(".grp-arrow");
        if (arrow) arrow.textContent = abriendo ? "▲" : "▼";
        return;
      }

      ev.stopPropagation();
      const id = btn.dataset.id;
      const cardEl = btn.closest("[data-eq-card]");

      if (act === "qr-sec") {
        if (typeof window.abrirGeneradorPDFQRsSySO === "function") return window.abrirGeneradorPDFQRsSySO({ modo: "SECCION", seccion: btn.dataset.sec });
        return descargarLoteQRsSeccion(btn.dataset.sec);
      }
      if (act === "qr-grp") return typeof descargarLoteQRs === "function" && descargarLoteQRs(btn.dataset.grp, btn.dataset.sec);
      if (act === "foto") return typeof window.verFotoReferenciaEquipo === "function" && window.verFotoReferenciaEquipo(id, ev);
      if (act === "qr-uno") {
        if (typeof window.abrirGeneradorPDFQRsSySO === "function") return window.abrirGeneradorPDFQRsSySO({ modo: "INDIVIDUAL", ids: [id] });
        return descargarQRIndividual(id);
      }
      if (act === "editar") return typeof cargarEdicionQR === "function" && cargarEdicionQR(id);
      if (act === "trasladar" && cardEl) return abrirPanelTrasladoInline(cardEl, id);
      if (act === "confirmar-traslado" && cardEl) return ejecutarTrasladoInline(cardEl, id);
      if (act === "eliminar" && cardEl) return abrirPanelEliminarInline(cardEl, id);
      if (act === "confirmar-eliminar") return ejecutarEliminarInline(id);
      if (act === "quitar-falla") return typeof window.quitarFallaManualEquipo === "function" && window.quitarFallaManualEquipo(id, ev);
      if (act === "cerrar-inline" && cardEl) {
        const panel = cardEl.querySelector(".inline-eq-panel");
        if (panel) { panel.classList.add("hidden"); panel.innerHTML = ""; }
      }
    });
  }

  // =========================================================================
  // 4. ACELERADOR GLOBAL Y MONITOR DE TIEMPOS EN CEREBRO IA (EXCLUSIVO CREADOR)
  // =========================================================================
  function calcularMemoriaLocalKB() {
    let totalBytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k) || "";
        totalBytes += (k.length + v.length) * 2;
      }
    } catch (e) {}
    perfStats.localStorageKB = Math.round(totalBytes / 1024);
  }

  function calcularArranqueMs() {
    try {
      const navEntry = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (navEntry && navEntry.domInteractive > 0) {
        perfStats.arranqueMs = Math.round(navEntry.domInteractive);
        return;
      }
    } catch (e) {}
    perfStats.arranqueMs = Math.round(performance.now());
  }

  function aplicarOptimizacionRendimiento() {
    vincularEventosDelegadosEquipos();

    if (typeof window.auditarYCorregirBordesVisualesDOM === "function" && !window._sysoAuditOptV669) {
      const origAudit = window.auditarYCorregirBordesVisualesDOM;
      window._sysoAuditOptV669 = true;
      window.auditarYCorregirBordesVisualesDOM = function (mostrarAlerta) {
        if (mostrarAlerta === true) return origAudit.apply(this, arguments);
        return 0;
      };
    }

    if (!window._sysoRenderListasOptV669) {
      window._sysoRenderListasOptV669 = true;
      window.renderListas = function (forzar) {
        const enEquipos = estaVistaActiva("view-equipos");
        const enAjustes = estaVistaActiva("view-ajustes");

        if (forzar === true || forzar === "equipos" || enEquipos) {
          renderInventarioBajoDemanda();
        } else {
          renderEquiposPendiente = true;
        }

        if (forzar === "ajustes" || enAjustes) {
          renderListasAjustesRapido();
        } else {
          renderAjustesPendiente = true;
        }
      };
    }

    if (typeof window.nav === "function" && !window._sysoNavOptV669) {
      const origNav = window.nav;
      window._sysoNavOptV669 = true;
      window.nav = function (vista) {
        const r = origNav.apply(this, arguments);
        if (vista === "equipos") {
          const lQ = document.getElementById("listaEquipos");
          if (renderEquiposPendiente || (lQ && !lQ.firstChild)) {
            requestAnimationFrame(() => renderInventarioBajoDemanda());
          }
        }
        if (vista === "ajustes") {
          if (renderAjustesPendiente && esAdminSeguro()) {
            requestAnimationFrame(() => renderListasAjustesRapido());
          }
          setTimeout(actualizarCajaTiemposIA, 80);
        }
        return r;
      };
    }

    const inpBusq = document.getElementById("buscadorEquipos");
    if (inpBusq && !inpBusq.dataset.debouncedV669) {
      inpBusq.dataset.debouncedV669 = "1";
      inpBusq.removeAttribute("onkeyup");
      let tBusq = null;
      inpBusq.addEventListener("input", () => {
        clearTimeout(tBusq);
        tBusq = setTimeout(() => renderInventarioBajoDemanda(), 180);
      });
    }

    if (!window._sysoClickPerfBoundV669) {
      window._sysoClickPerfBoundV669 = true;
      document.addEventListener("click", (ev) => {
        if (!ev.target || !ev.target.closest("button, .accordion-header, .sub-grupo-header")) return;
        const t0 = performance.now();
        requestAnimationFrame(() => {
          perfStats.ultimoClicMs = Math.round(performance.now() - t0);
        });
      }, { passive: true });
    }
  }

  window.medirCuelloDeBotellaSySO = async function (mostrarToast = true) {
    const btn = document.getElementById("btnMedirTiemposV663");
    if (btn) btn.innerText = "⏳ Midiendo...";
    calcularArranqueMs();
    calcularMemoriaLocalKB();
    try {
      const base = FIREBASE_CFG.databaseURL;
      const t0 = performance.now();
      const [rCfg, rIns] = await Promise.all([
        fetchConTimeout(`${base}/syso_master_config.json`, {}, 8000),
        fetchConTimeout(`${base}/syso_inspections.json`, {}, 8000)
      ]);
      const [txtCfg, txtIns] = await Promise.all([rCfg.text(), rIns.text()]);
      perfStats.nubePingMs = Math.round(performance.now() - t0);
      perfStats.configKB = Math.round(txtCfg.length / 1024);
      perfStats.histKB = Math.round(txtIns.length / 1024);
      if (mostrarToast && typeof mostrarToastGuardado === "function") {
        mostrarToastGuardado(`⚡ Arranque: ${perfStats.arranqueMs} ms | Equipos: ${perfStats.ultimoRenderEquiposMs} ms`);
      }
    } catch (e) {
      perfStats.nubePingMs = -1;
    }
    actualizarCajaTiemposIA();
  };

  function actualizarCajaTiemposIA() {
    if (!esCreadorSeguro()) return;
    calcularMemoriaLocalKB();

    ["boxTelemetriaTiemposV661", "boxTelemetriaTiemposV662"].forEach((oldId) => {
      const el = document.getElementById(oldId);
      if (el) el.remove();
    });

    const panelTel = document.getElementById("panelTelemetriaIA");
    if (!panelTel || !panelTel.parentElement) return;

    let box = document.getElementById("boxTelemetriaTiemposV663");
    if (!box) {
      box = document.createElement("div");
      box.id = "boxTelemetriaTiemposV663";
      box.className = "chart-card";
      box.style.cssText = "border:1.5px solid var(--edit); margin-bottom:10px; font-size:12px;";
      panelTel.parentElement.insertBefore(box, panelTel);
    }

    const nubeTxt = perfStats.nubePingMs === null
      ? "Tocar Medir"
      : (perfStats.nubePingMs < 0 ? "Error de red" : `${perfStats.nubePingMs} ms`);
    const pesoNubeTxt = (perfStats.configKB !== null)
      ? `Config: ${perfStats.configKB} KB | Hist: ${perfStats.histKB} KB`
      : "—";

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
        <b style="color:var(--primary);">⚡ Monitor de Velocidad y Tiempos (${window.SYSO_APP_VERSION || "V6.71"})</b>
        <button type="button" id="btnMedirTiemposV663" class="btn-small btn-info" onclick="medirCuelloDeBotellaSySO(true)">⚡ Medir Nube y Tiempos</button>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:6px;">
        <div><b>🚀 Arranque:</b> ${perfStats.arranqueMs} ms</div>
        <div><b>📦 Render Equipos:</b> ${perfStats.ultimoRenderEquiposMs} ms</div>
        <div><b>👆 Respuesta Clic:</b> ${perfStats.ultimoClicMs} ms</div>
        <div><b>☁️ Nube Firebase:</b> ${nubeTxt}</div>
        <div><b>💾 Memoria Local:</b> ${perfStats.localStorageKB} KB</div>
        <div><b>📦 Peso Nube:</b> ${pesoNubeTxt}</div>
      </div>
    `;
  }

  function inicializarModuloV669() {
    calcularArranqueMs();
    habilitarPermisosAdminCompletos();
    aplicarOptimizacionRendimiento();

    if (typeof window.aplicarEtiquetaVersionSySO === "function") window.aplicarEtiquetaVersionSySO();
    actualizarEstadoVisualBotonGuardia();
    actualizarCajaTiemposIA();

    if (estaVistaActiva("view-equipos")) {
      renderInventarioBajoDemanda();
    }
    if (estaVistaActiva("view-ajustes") && esAdminSeguro()) {
      renderListasAjustesRapido();
    }

    setTimeout(() => {
      if (("Notification" in window) && Notification.permission === "granted" && localStorage.getItem("SySO_SOS_Guard_Active") === "true") {
        if (necesitaReSincronizarToken()) {
          registrarDispositivoFCM(true);
        }
      }
      actualizarCajaTiemposIA();
    }, 5000);

    setInterval(() => {
      inyectarBotonPruebaCreador();
      if (estaVistaActiva("view-ajustes")) {
        actualizarCajaTiemposIA();
      }
      if (("Notification" in window) && Notification.permission === "granted" && localStorage.getItem("SySO_FCM_Token") && typeof usuarioActual !== "undefined" && usuarioActual) {
        if (necesitaReSincronizarToken()) {
          registrarDispositivoFCM(true);
        }
      }
    }, 25000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(inicializarModuloV669, 250));
  } else {
    setTimeout(inicializarModuloV669, 250);
  }
})();
