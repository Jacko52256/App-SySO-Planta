// =========================================================================
// MÓDULO WEB PUSH FCM + ACELERADOR Y MONITOR DE TIEMPOS IA (V6.61)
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

  const perfStats = window._sysoPerfStatsV661 || {
    arranqueMs: 0,
    ultimoRenderEquiposMs: 0,
    ultimoClicMs: 0,
    nubePingMs: null,
    configKB: null,
    histKB: null,
    localStorageKB: 0,
    equiposConFotoIncrustada: 0
  };
  window._sysoPerfStatsV661 = perfStats;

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
          grupos: Array.isArray(usuarioActual.grupo) ? usuarioActual.grupo : [usuarioActual.grupo || "Todos"]
        };
      }
    } catch (e) {}
    const ult = localStorage.getItem("SySO_LastDeviceUser") || "Brigadista";
    return { usuario: ult, rol: "Inspector", grupos: ["Todos"] };
  }

  function esCreadorSeguro() {
    try {
      if (typeof esUsuarioCreador === "function") return esUsuarioCreador();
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
          grupos: perfil.grupos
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
      : "https://syso-industrial-default-rtdb.firebaseio.com/syso_sos_active.json";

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

  window.finalizarAlertaSOSGlobalPlanta = async function () {
    if (!esCreadorSeguro()) {
      if (typeof apagarMiAlarmaSOS === "function") apagarMiAlarmaSOS();
      return;
    }
    if (!confirm("👑 ¿Desea finalizar y apagar la alerta S.O.S. para TODOS los dispositivos de la planta?")) return;
    if (typeof apagarMiAlarmaSOS === "function") apagarMiAlarmaSOS();

    const perfil = obtenerDatosUsuarioActual();
    const cloudUrl = (typeof CLOUD_SOS_URL !== "undefined")
      ? CLOUD_SOS_URL
      : "https://syso-industrial-default-rtdb.firebaseio.com/syso_sos_active.json";

    await Promise.allSettled([
      fetchConTimeout(cloudUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: false, id: 0, finalizadoPor: perfil.usuario || "Jack Wiens", ts: Date.now() })
      }, 4000),
      fetchConTimeout(`${WORKER_URL}/send-sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "Finalizada",
          seccion: "Planta",
          reporta: perfil.usuario || "Jack Wiens",
          titulo: "✅ ALARMA S.O.S. FINALIZADA",
          cuerpo: `La alerta S.O.S. fue desactivada globalmente por ${perfil.usuario || "Jefatura"}.`
        })
      }, 4000)
    ]);
    if (typeof cerrarModalSOS === "function") cerrarModalSOS();
    alert("🔕 Alerta S.O.S. finalizada en toda la planta.");
  };

  // =========================================================================
  // ACELERADOR DE INTERFAZ Y MONITOR DE TIEMPOS EN VIVO (CEREBRO IA)
  // =========================================================================
  function calcularMemoriaLocalKB() {
    let totalBytes = 0;
    let fotosIncrustadas = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k) || "";
        totalBytes += (k.length + v.length) * 2;
      }
      if (typeof config !== "undefined" && config && config.equipos) {
        Object.values(config.equipos).forEach((eq) => {
          if (eq && ((eq.fotoRef && eq.fotoRef.length > 200) || (eq.foto && eq.foto.length > 200))) {
            fotosIncrustadas++;
          }
        });
      }
    } catch (e) {}
    perfStats.localStorageKB = Math.round(totalBytes / 1024);
    perfStats.equiposConFotoIncrustada = fotosIncrustadas;
  }

  function calcularArranqueMs() {
    try {
      const nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (nav && nav.domInteractive > 0) {
        perfStats.arranqueMs = Math.round(nav.domInteractive);
        return;
      }
    } catch (e) {}
    perfStats.arranqueMs = Math.round(performance.now());
  }

  function aplicarOptimizacionRendimiento() {
    // 1. Evitar repintado óptico forzado en cada clic (solo correr cuando el usuario toca "Escanear Bordes")
    if (typeof window.auditarYCorregirBordesVisualesDOM === "function" && !window._sysoAuditOptV661) {
      const origAudit = window.auditarYCorregirBordesVisualesDOM;
      window._sysoAuditOptV661 = true;
      window.auditarYCorregirBordesVisualesDOM = function (mostrarAlerta) {
        if (mostrarAlerta === true) return origAudit.apply(this, arguments);
        return 0;
      };
    }

    // 2. Medir tiempo real de renderizado en módulo Equipos
    if (typeof window.renderListas === "function" && !window._sysoRenderListasPerfV661) {
      const origRender = window.renderListas;
      window._sysoRenderListasPerfV661 = true;
      window.renderListas = function () {
        const t0 = performance.now();
        const r = origRender.apply(this, arguments);
        perfStats.ultimoRenderEquiposMs = Math.round(performance.now() - t0);
        actualizarCajaTiemposIA();
        return r;
      };
    }

    // 3. Medir respuesta de clics en botones sin bloquear el hilo principal
    if (!window._sysoClickPerfBoundV661) {
      window._sysoClickPerfBoundV661 = true;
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
    const btn = document.getElementById("btnMedirTiemposV661");
    if (btn) btn.innerText = "⏳ Midiendo nube y memoria...";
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
        mostrarToastGuardado(`⚡ Medición lista: Nube ${perfStats.nubePingMs} ms | Config ${perfStats.configKB} KB`);
      }
    } catch (e) {
      perfStats.nubePingMs = -1;
    }
    actualizarCajaTiemposIA();
  };

  function actualizarCajaTiemposIA() {
    if (!esCreadorSeguro()) return;
    calcularMemoriaLocalKB();

    let box = document.getElementById("boxTelemetriaTiemposV661");
    if (!box) {
      // Buscar el bloque de "Etiquetas QR en cola para reimprimir" dentro de Cerebro IA
      const candidatos = document.querySelectorAll("div, p, span");
      let ancla = null;
      for (let i = 0; i < candidatos.length; i++) {
        const el = candidatos[i];
        if (el.children.length <= 2 && el.textContent && el.textContent.includes("Etiquetas QR en cola para reimprimir")) {
          ancla = el.closest("div") || el;
          break;
        }
      }
      if (!ancla || !ancla.parentElement) return;
      box = document.createElement("div");
      box.id = "boxTelemetriaTiemposV661";
      box.style.cssText = "background:var(--card-bg); border:1.5px solid var(--edit); border-radius:8px; padding:10px; margin:8px 0; font-size:12px;";
      ancla.parentElement.insertBefore(box, ancla);
    }

    const alertaCfg = (perfStats.configKB && perfStats.configKB > 450)
      ? `<div style="color:var(--danger);font-weight:bold;margin-top:4px;">⚠️ Config en nube pesado (${perfStats.configKB} KB) — posible causa de lentitud al abrir.</div>`
      : "";
    const alertaHist = (perfStats.histKB && perfStats.histKB > 800)
      ? `<div style="color:var(--danger);font-weight:bold;margin-top:4px;">⚠️ Historial en nube pesado (${perfStats.histKB} KB) — conviene archivar meses viejos.</div>`
      : "";
    const alertaFotos = perfStats.equiposConFotoIncrustada > 0
      ? `<div style="color:var(--danger);font-weight:bold;margin-top:4px;">⚠️ ${perfStats.equiposConFotoIncrustada} equipo(s) tienen foto pesada incrustada dentro de Config.</div>`
      : "";

    const nubeTxt = perfStats.nubePingMs === null
      ? "Sin medir (toca Medir)"
      : (perfStats.nubePingMs < 0 ? "Error de red" : `${perfStats.nubePingMs} ms`);
    const pesoNubeTxt = (perfStats.configKB !== null)
      ? `Config: ${perfStats.configKB} KB | Historial: ${perfStats.histKB} KB`
      : "—";

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
        <b style="color:var(--primary);">⚡ Monitor de Velocidad y Tiempos (V6.61)</b>
        <button type="button" id="btnMedirTiemposV661" class="btn-small btn-info" onclick="medirCuelloDeBotellaSySO(true)">⚡ Medir Nube y Tiempos</button>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:6px;">
        <div><b>🚀 Arranque:</b> ${perfStats.arranqueMs} ms</div>
        <div><b>📦 Render Equipos:</b> ${perfStats.ultimoRenderEquiposMs} ms</div>
        <div><b>👆 Respuesta Clic:</b> ${perfStats.ultimoClicMs} ms</div>
        <div><b>☁️ Nube Firebase:</b> ${nubeTxt}</div>
        <div><b>💾 Memoria Local:</b> ${perfStats.localStorageKB} KB</div>
        <div><b>📦 Peso Nube:</b> ${pesoNubeTxt}</div>
      </div>
      ${alertaCfg}${alertaHist}${alertaFotos}
    `;
  }

  function inicializarModuloV661() {
    calcularArranqueMs();
    aplicarOptimizacionRendimiento();

    document.title = "Gestión SySO V6.61 - Industrial Cloud IA";
    const badgeVer = document.querySelector(".version-badge");
    if (badgeVer) badgeVer.innerText = "V6.61";
    actualizarEstadoVisualBotonGuardia();
    actualizarCajaTiemposIA();

    // Sincronización Push diferida (solo si venció el TTL de 12h o cambió de usuario)
    setTimeout(() => {
      if (("Notification" in window) && Notification.permission === "granted" && localStorage.getItem("SySO_SOS_Guard_Active") === "true") {
        if (necesitaReSincronizarToken()) {
          registrarDispositivoFCM(true);
        }
      }
      actualizarCajaTiemposIA();
    }, 4500);

    // Chequeo ligero cada 20s (sin recargar SDK ni bloquear botones)
    setInterval(() => {
      inyectarBotonPruebaCreador();
      actualizarCajaTiemposIA();
      if (("Notification" in window) && Notification.permission === "granted" && localStorage.getItem("SySO_FCM_Token") && typeof usuarioActual !== "undefined" && usuarioActual) {
        if (necesitaReSincronizarToken()) {
          registrarDispositivoFCM(true);
        }
      }
    }, 20000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(inicializarModuloV661, 400));
  } else {
    setTimeout(inicializarModuloV661, 400);
  }
})();
