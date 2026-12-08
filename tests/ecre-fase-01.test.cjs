'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const { ECRE_ESQUEMA } = require('../ecre/apps-script/Codigo.gs');

const { crearEntornoAppsScriptSintetico, sembrarBaseFicticiaCompleta } = require('../ecre/demo/ecre-fixture.cjs');

/* =========================================================================
 * DOM sintético ligero para ejecutar Digitacion.html y Menu.html en node:vm
 * ========================================================================= */
function montarDomHtml(rutaRelativa, { motor, search = '', hash = '#sesion=TOKEN', hashPublico, memSession = new Map() }) {
  const html = fs.readFileSync(path.join(ROOT, rutaRelativa), 'utf8');
  const elementosPorId = new Map();
  const todosElementos = [];
  const docListeners = {};
  const winListeners = {};

  function crearNodo(tag, id = '', clasesIniciales = [], attrsIniciales = {}) {
    const clases = new Set(clasesIniciales.filter(Boolean));
    const attrs = { ...attrsIniciales };
    if (id) attrs.id = id;
    const listeners = {};
    const nodo = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: id || '',
      children: [],
      parentNode: null,
      style: {},
      textContent: '',
      disabled: Boolean(attrsIniciales.disabled),
      _value: attrsIniciales.value !== undefined ? String(attrsIniciales.value) : '',
      selectedIndex: -1,
      get options() {
        return this.tagName === 'SELECT' ? this.children.filter(c => c.tagName === 'OPTION') : [];
      },
      get value() {
        if (this.tagName === 'SELECT') {
          const opts = this.options;
          if (opts.length === 0) return '';
          if (this.selectedIndex >= 0 && opts[this.selectedIndex]) return opts[this.selectedIndex].value;
          return this._value;
        }
        return this._value;
      },
      set value(v) {
        const str = String(v == null ? '' : v);
        this._value = str;
        if (this.tagName === 'SELECT') {
          const idx = this.options.findIndex(o => o.value === str);
          this.selectedIndex = idx;
        }
      },
      classList: {
        add: (...cs) => cs.forEach(c => c && clases.add(c)),
        remove: (...cs) => cs.forEach(c => clases.delete(c)),
        contains: (c) => clases.has(c),
        toggle: (c, f) => {
          if (f === undefined) {
            if (clases.has(c)) { clases.delete(c); return false; }
            clases.add(c); return true;
          }
          if (f) clases.add(c); else clases.delete(c);
          return Boolean(f);
        }
      },
      get className() { return [...clases].join(' '); },
      set className(str) {
        clases.clear();
        String(str || '').split(/\s+/).filter(Boolean).forEach(c => clases.add(c));
      },
      setAttribute(k, v) {
        attrs[k] = String(v);
        if (k === 'id' && v) { this.id = String(v); elementosPorId.set(String(v), this); }
        if (k === 'class') this.className = String(v);
      },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute(k) { delete attrs[k]; },
      appendChild(hijo) {
        hijo.parentNode = this;
        this.children.push(hijo);
        if (hijo.id) elementosPorId.set(hijo.id, hijo);
        if (this.tagName === 'SELECT' && hijo.tagName === 'OPTION' && this.selectedIndex === -1) {
          this.selectedIndex = 0;
          this._value = hijo.value;
        }
        return hijo;
      },
      addEventListener(tipo, fn) {
        if (!listeners[tipo]) listeners[tipo] = [];
        listeners[tipo].push(fn);
      },
      dispatchEvent(ev) {
        const evento = {
          type: ev.type,
          target: ev.target || this,
          key: ev.key || '',
          ctrlKey: Boolean(ev.ctrlKey),
          altKey: Boolean(ev.altKey),
          metaKey: Boolean(ev.metaKey),
          defaultPrevented: false,
          preventDefault() { this.defaultPrevented = true; },
          ...ev
        };
        (listeners[evento.type] || []).forEach(fn => fn(evento));
        return !evento.defaultPrevented;
      },
      click() {
        if (this.disabled) return;
        this.dispatchEvent({ type: 'click', target: this });
      },
      focus() { documento.activeElement = this; },
      scrollIntoView() {},
      querySelectorAll(selector) {
        const res = [];
        function recorrer(actual) {
          for (const h of actual.children) {
            if (coincideSelector(h, selector)) res.push(h);
            recorrer(h);
          }
        }
        recorrer(this);
        return res;
      },
      querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
      }
    };
    Object.defineProperty(nodo, 'textContent', {
      get() {
        if (this.children.length === 0) return this._texto || '';
        return (this._texto || '') + this.children.map(c => c.textContent).join('');
      },
      set(v) {
        this._texto = String(v == null ? '' : v);
        this.children = [];
        if (this.tagName === 'SELECT') this.selectedIndex = -1;
      }
    });
    todosElementos.push(nodo);
    if (id) elementosPorId.set(id, nodo);
    return nodo;
  }

  function coincideSelector(nodo, sel) {
    if (sel.startsWith('.')) return nodo.classList.contains(sel.slice(1));
    if (sel.startsWith('#')) return nodo.id === sel.slice(1);
    const mAttr = /^\[([^=\]]+)="([^"]*)"\]$/.exec(sel);
    if (mAttr) return nodo.getAttribute(mAttr[1]) === mAttr[2];
    return nodo.tagName === sel.toUpperCase();
  }

  /* Extraer nodos estáticos con id o clases relevantes del HTML */
  for (const m of html.matchAll(/<([a-zA-Z0-9]+)\b([^>]*)>/g)) {
    const tag = m[1].toUpperCase();
    const rawAttrs = m[2];
    const idMatch = /\bid="([^"]+)"/.exec(rawAttrs);
    const classMatch = /\bclass="([^"]+)"/.exec(rawAttrs);
    const valMatch = /\bvalue="([^"]*)"/.exec(rawAttrs);
    const dataEtapa = /\bdata-etapa="([^"]+)"/.exec(rawAttrs);
    const dataModulo = /\bdata-modulo="([^"]+)"/.exec(rawAttrs);
    const disabled = /(?:^|\s)disabled(?:\s|=|$)/.test(rawAttrs);
    if (idMatch || classMatch) {
      const attrs = {};
      if (valMatch) attrs.value = valMatch[1];
      if (dataEtapa) attrs['data-etapa'] = dataEtapa[1];
      if (dataModulo) attrs['data-modulo'] = dataModulo[1];
      if (disabled) attrs.disabled = true;
      crearNodo(tag, idMatch ? idMatch[1] : '', classMatch ? classMatch[1].split(/\s+/) : [], attrs);
    }
  }

  /* Poblar opciones iniciales de selects estáticos */
  for (const sm of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/gi)) {
    const selNodo = elementosPorId.get(sm[1]);
    if (!selNodo) continue;
    for (const om of sm[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)) {
      const v = /\bvalue="([^"]*)"/.exec(om[1]);
      const opt = crearNodo('OPTION', '', [], { value: v ? v[1] : om[2].trim() });
      opt.textContent = om[2].trim();
      selNodo.appendChild(opt);
    }
  }

  const memLocal = new Map();
  const crearStorage = (mapa) => ({
    get length() { return mapa.size; },
    key: (i) => Array.from(mapa.keys())[i] ?? null,
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => { mapa.set(k, String(v)); },
    removeItem: (k) => { mapa.delete(k); }
  });

  function crearRunnerGoogle(onOk, onErr) {
    const r = {
      withSuccessHandler: (fn) => crearRunnerGoogle(fn, onErr),
      withFailureHandler: (fn) => crearRunnerGoogle(onOk, fn),
      ecreAutenticarAdmin: (p) => Promise.resolve().then(() => onOk && onOk(motor.autenticarAdmin(p))),
      ecreObtenerEstadoMenu: (p) => Promise.resolve().then(() => onOk && onOk(motor.obtenerEstadoMenu(p))),
      ecreInicializarBase: (p) => Promise.resolve().then(() => onOk && onOk(motor.inicializarBase(p))),
      ecreGuardarConfiguracionAnio: (p) => Promise.resolve().then(() => onOk && onOk(motor.guardarConfiguracionAnio(p))),
      ecreCrearSesionDigitacion: (p) => Promise.resolve().then(() => onOk && onOk(motor.crearSesionDigitacion(p))),
      ecreCerrarSesionDigitacion: (p) => Promise.resolve().then(() => onOk && onOk(motor.cerrarSesionDigitacion(p))),
      ecreSincronizarMenu: (p) => Promise.resolve().then(() => onOk && onOk(motor.obtenerEstadoMenu(p))),
      ecreValidarSesionDigitacion: (p) => Promise.resolve().then(() => onOk && onOk(motor.validarSesionDigitacion(p))),
      ecreListarEstudiantesDigitacion: (p) => Promise.resolve().then(() => onOk && onOk(motor.listarEstudiantesDigitacion(p))),
      ecreVerificarSolicitudDigitacion: (p) => Promise.resolve().then(() => onOk && onOk(motor.verificarSolicitudDigitacion(p))),
      ecreGuardarRespuestasDigitacion: (p) => Promise.resolve().then(() => onOk && onOk(motor.guardarRespuestasDigitacion(p)))
    };
    return r;
  }

  const head = crearNodo('HEAD', 'head');
  const documento = {
    head,
    activeElement: crearNodo('BODY', 'body'),
    getElementById: (id) => elementosPorId.get(id) || null,
    createElement: (tag) => crearNodo(tag),
    querySelectorAll: (sel) => todosElementos.filter(n => coincideSelector(n, sel)),
    addEventListener: (tipo, fn) => {
      if (!docListeners[tipo]) docListeners[tipo] = [];
      docListeners[tipo].push(fn);
    },
    dispatchKeydown: (key, extra = {}) => {
      const ev = {
        type: 'keydown',
        key,
        target: extra.target || documento.activeElement || { tagName: 'DIV' },
        ctrlKey: Boolean(extra.ctrlKey),
        altKey: Boolean(extra.altKey),
        metaKey: Boolean(extra.metaKey),
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; }
      };
      (docListeners.keydown || []).forEach(fn => fn(ev));
      return ev;
    }
  };

  const abiertas = [];
  const ventana = {
    document: documento,
    location: { hostname: 'script.google.com', pathname: '/macros/s/SYNTHETIC/exec', search, hash },
    sessionStorage: crearStorage(memSession),
    localStorage: crearStorage(memLocal),
    URLSearchParams,
    URL,
    Uint32Array,
    crypto: { getRandomValues: (arr) => crypto.randomFillSync(arr) },
    navigator: { clipboard: { writeText: async () => {} } },
    addEventListener: (tipo, fn) => {
      if (!winListeners[tipo]) winListeners[tipo] = [];
      winListeners[tipo].push(fn);
    },
    open: (url) => { abiertas.push(url); },
    setTimeout,
    clearTimeout,
    google: { script: { run: crearRunnerGoogle(null, null),
      url: hashPublico === undefined ? undefined : {getLocation: fn => queueMicrotask(() => fn({hash: hashPublico}))}
    } }
  };
  ventana.window = ventana;

  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const ctxVm = vm.createContext(ventana);
  for (const codigo of scripts) {
    vm.runInContext(codigo, ctxVm, { filename: rutaRelativa });
  }

  async function estabilizar(ciclos = 6) {
    for (let i = 0; i < ciclos; i++) {
      await new Promise(r => setImmediate(r));
    }
  }

  return { html, documento, ventana, elementosPorId, estabilizar, abiertas, winListeners };
}

/* =========================================================================
 * PRUEBAS AUTOMATIZADAS — PROYECTO ECRE 1.0 (FASE INICIAL)
 * ========================================================================= */

test('1. Inicialización idempotente del esquema ECRE_IE22375 sin pérdida de datos ni duplicación de encabezados', () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const { adminToken } = sembrarBaseFicticiaCompleta(ctx);

  /* Modificar año a 2027 y registrar una respuesta antes de reinicializar múltiples veces */
  assert.equal(ctx.motor.guardarConfiguracionAnio({ adminToken, anioLectivo: '2027' }).ok, true);
  const filasPadronAntes = ctx.libro.getSheetByName('PADRON').getLastRow();
  const filasConfigAntes = ctx.libro.getSheetByName('CONFIGURACION').getLastRow();

  /* Simular también una hoja antigua a la que le faltaba la última columna de AUDITORIA */
  const shAud = ctx.libro.getSheetByName('AUDITORIA');
  shAud._matriz[0] = ECRE_ESQUEMA.HOJAS.AUDITORIA.slice(0, -1);

  for (let intento = 1; intento <= 3; intento++) {
    const res = ctx.motor.inicializarBase({ adminToken });
    assert.equal(res.ok, true);
  }

  for (const [nombreHoja, encabezadosEsperados] of Object.entries(ECRE_ESQUEMA.HOJAS)) {
    const sh = ctx.libro.getSheetByName(nombreHoja);
    assert.ok(sh, `Debe existir la hoja ${nombreHoja}`);
    assert.equal(sh.getFrozenRows(), 1);
    const primeraFila = sh.getRange(1, 1, 1, encabezadosEsperados.length).getValues()[0];
    assert.deepEqual(primeraFila, encabezadosEsperados);
    /* Ninguna fila de datos puede repetir el encabezado */
    for (let r = 1; r < sh._matriz.length; r++) {
      assert.notEqual(sh._matriz[r][0], encabezadosEsperados[0]);
    }
  }

  assert.equal(ctx.libro.getSheetByName('PADRON').getLastRow(), filasPadronAntes);
  assert.equal(ctx.libro.getSheetByName('CONFIGURACION').getLastRow(), filasConfigAntes);

  const estadoMenu = ctx.motor.obtenerEstadoMenu({ adminToken });
  assert.equal(estadoMenu.institucion.anioLectivo, '2027', 'No debe sobrescribir el año configurado');
});

test('2. Separación de seguridad Admin vs Digitación y no exposición de padrón completo ni identificadores sensibles', () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const { adminToken, sesionToken } = sembrarBaseFicticiaCompleta(ctx);

  /* doGet separa vistas por defecto a Digitacion */
  assert.equal(ctx.motor.doGet({})._inspeccionar().archivo, 'Digitacion');
  assert.equal(ctx.motor.doGet({ parameter: { vista: 'menu' } })._inspeccionar().archivo, 'Menu');

  /* Un token de digitación jamás puede ejecutar operaciones administrativas */
  for (const accion of ['obtenerEstadoMenu', 'inicializarBase', 'guardarConfiguracionAnio', 'crearSesionDigitacion', 'cerrarSesionDigitacion']) {
    const intento = ctx.motor[accion]({ adminToken: sesionToken, anioLectivo: '2028' });
    assert.equal(intento.ok, false);
    assert.equal(intento.codigo, 'ADMIN_NO_AUTORIZADO');
  }

  /* Sesión limitada exclusivamente a ENTRADA y SECUNDARIA 2° A */
  const sesLimitada = ctx.motor.crearSesionDigitacion({
    adminToken,
    anioLectivo: '2026',
    etapasPermitidas: 'ENTRADA',
    nivelesPermitidos: 'SECUNDARIA',
    gradosPermitidos: '2',
    seccionesPermitidas: 'A',
    duracionMin: 60
  });
  assert.equal(sesLimitada.ok, true);

  /* El token no se almacena en texto plano en la hoja SESIONES */
  const matrizSesiones = JSON.stringify(ctx.libro.getSheetByName('SESIONES')._matriz);
  assert.equal(matrizSesiones.includes(sesLimitada.sesionToken), false);

  /* Consultar otra sección o nivel con esa sesión se rechaza en servidor */
  const fueraAlcance = ctx.motor.listarEstudiantesDigitacion({
    sesionToken: sesLimitada.sesionToken,
    nivel: 'SECUNDARIA',
    grado: '2',
    seccion: 'B'
  });
  assert.equal(fueraAlcance.ok, false);
  assert.equal(fueraAlcance.codigo, 'ALCANCE_NO_AUTORIZADO');

  /* Consultar el aula permitida devuelve solo estudiantes activos de 2° A y omite CODIGO_ESTUDIANTE / retirados */
  const aulaPermitida = ctx.motor.listarEstudiantesDigitacion({
    sesionToken: sesLimitada.sesionToken,
    nivel: 'SECUNDARIA',
    grado: '2',
    seccion: 'A'
  });
  assert.equal(aulaPermitida.ok, true);
  assert.equal(aulaPermitida.estudiantes.length, 2);
  for (const est of aulaPermitida.estudiantes) {
    assert.deepEqual(Object.keys(est).sort(), ['apellidos', 'estudianteId', 'nombreCompleto', 'nombres', 'orden']);
    assert.equal('codigoEstudiante' in est, false);
    assert.equal('dni' in est, false);
  }
});

test('3. Menú Principal conserva encabezado aprobado, tarjetas ECRE, módulos pendientes honestos y año configurable', async () => {
  const ctx = crearEntornoAppsScriptSintetico();
  sembrarBaseFicticiaCompleta(ctx, 'CLAVE-MENU-2026');

  const ui = montarDomHtml('ecre/apps-script/Menu.html', { motor: ctx.motor, hash: '' });
  await ui.estabilizar();

  /* Antes de autenticar, muestra acceso administrativo y mantiene oculto el panel */
  assert.equal(ui.documento.getElementById('panelAccesoAdmin').classList.contains('hidden'), false);
  assert.equal(ui.documento.getElementById('contenidoMenuPrincipal').classList.contains('hidden'), true);

  /* Encabezado institucional aprobado */
  assert.match(ui.html, /I\.E\. N\.° 22375 — Santa Rosa/);
  assert.match(ui.html, />ECRE</);
  assert.match(ui.html, /Evaluación Censal Regional de Estudiantes/);
  assert.match(ui.html, /ENTRADA[\s\S]*Diagnóstica/);
  assert.match(ui.html, /PROCESO[\s\S]*Seguimiento/);
  assert.match(ui.html, /SALIDA[\s\S]*Evaluación final/);

  /* Accesos secundarios requeridos y pendientes claramente identificados */
  for (const pendiente of ['Registro de resultados', 'Estadísticas', 'Comparativo ECRE', 'Reportes institucionales']) {
    const botones = ui.documento.querySelectorAll('.btn-pendiente').filter(b => b.getAttribute('data-modulo') === pendiente);
    assert.equal(botones.length, 1, `Debe existir botón pendiente para ${pendiente}`);
    botones[0].click();
    assert.match(ui.documento.getElementById('avisoModuloPendiente').textContent, new RegExp(pendiente));
    assert.match(ui.documento.getElementById('avisoModuloPendiente').textContent, /PENDIENTE/);
  }

  /* Autenticar y cambiar el año lectivo a 2028 */
  ui.documento.getElementById('inputClaveAdmin').value = 'CLAVE-MENU-2026';
  ui.documento.getElementById('formAccesoAdmin').dispatchEvent({ type: 'submit' });
  await ui.estabilizar();

  assert.equal(ui.documento.getElementById('contenidoMenuPrincipal').classList.contains('hidden'), false);
  assert.equal(ui.documento.getElementById('metricEvalENTRADA').textContent, '7');

  ui.documento.getElementById('inputAnioLectivo').value = '2028';
  ui.documento.getElementById('btnGuardarAnio').click();
  await ui.estabilizar();
  assert.equal(ui.documento.getElementById('inputAnioLectivo').value, '2028');
});

test('4. Selección de evaluación, filtrado de estudiantes y cantidad variable de preguntas y alternativas', async () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const { sesionToken } = sembrarBaseFicticiaCompleta(ctx);

  const ui = montarDomHtml('ecre/apps-script/Digitacion.html', {
    motor: ctx.motor,
    hash: `#sesion=${sesionToken}&etapa=ENTRADA`
  });
  await ui.estabilizar();

  for (const id of ['inputEstacionInicial']) {
    const opciones = Array.from(ui.documento.getElementById(id).options, opt => opt.value).filter(Boolean);
    assert.deepEqual(opciones, Array.from({length:40}, (_, i) => 'PC-' + String(i+1).padStart(2,'0')));
  }
  const selNivel = ui.documento.getElementById('selNivel');
  const selGrado = ui.documento.getElementById('selGrado');
  const selSeccion = ui.documento.getElementById('selSeccion');
  const selArea = ui.documento.getElementById('selArea');
  const selEst = ui.documento.getElementById('selEstudiante');
  const contPreg = ui.documento.getElementById('contenedorPreguntas');

  /* En Primaria 2° A: Comunicación tiene 4 preguntas y 3 alternativas (A, B, C) + En blanco */
  selNivel.value = 'PRIMARIA';
  selNivel.dispatchEvent({ type: 'change' });
  await ui.estabilizar();

  assert.equal(selGrado.value, '2');
  assert.equal(selSeccion.value, 'A');
  assert.equal(selArea.value, 'COM');
  assert.equal(contPreg.children.length, 4);
  const opcionesPrimaria = contPreg.children[0].querySelectorAll('.opt-letter').map(b => b.getAttribute('data-valor'));
  assert.deepEqual(opcionesPrimaria, ['A', 'B', 'C']);
  assert.equal(selEst.options.length, 2); /* Opción base + 1 estudiante activo de Primaria 2° A */
  assert.match(selEst.options[1].textContent, /CHÁVEZ PEÑA/);

  /* Cambiar a Secundaria 2° A: verifica las 6 áreas habilitadas y distinta cantidad de preguntas */
  selNivel.value = 'SECUNDARIA';
  selNivel.dispatchEvent({ type: 'change' });
  await ui.estabilizar();

  const areasCodigos = selArea.options.map(o => o.value);
  assert.deepEqual(areasCodigos, ['MAT', 'COM', 'DPCC', 'CCSS', 'ING', 'CYT']);
  assert.equal(selArea.value, 'COM', 'Conserva Comunicación al existir también en Secundaria');
  assert.equal(contPreg.children.length, 8); /* COM = 8 preguntas */
  assert.equal(selEst.options.length, 3); /* Opción base + 2 activos de Secundaria 2° A */

  /* Cambiar área a Ciencia y Tecnología (10 preguntas, A-D) */
  selArea.value = 'CYT';
  selArea.dispatchEvent({ type: 'change' });
  await ui.estabilizar();
  assert.equal(contPreg.children.length, 10);
  const opcionesSec = contPreg.children[0].querySelectorAll('.opt-letter').map(b => b.getAttribute('data-valor'));
  assert.deepEqual(opcionesSec, ['A', 'B', 'C', 'D']);
});

test('5. Digitación por teclado y mouse, diferencia pendiente vs blanco, corrección, prevención de pérdida y limpieza conservando contexto', async () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const { sesionToken } = sembrarBaseFicticiaCompleta(ctx);

  const ui = montarDomHtml('ecre/apps-script/Digitacion.html', {
    motor: ctx.motor,
    hash: `#sesion=${sesionToken}&etapa=ENTRADA`
  });
  await ui.estabilizar();

  /* Ubicarse en Secundaria 2° A — Matemática (5 preguntas) */
  const selNivel = ui.documento.getElementById('selNivel');
  selNivel.value = 'SECUNDARIA';
  selNivel.dispatchEvent({ type: 'change' });
  await ui.estabilizar();

  const selEst = ui.documento.getElementById('selEstudiante');
  const selArea = ui.documento.getElementById('selArea');
  selArea.value = 'MAT';
  selArea.dispatchEvent({ type: 'change' });
  await ui.estabilizar();
  const contPreg = ui.documento.getElementById('contenedorPreguntas');
  selEst.value = 'EST-FICT-S2A-01';
  selEst.dispatchEvent({ type: 'change' });

  assert.equal(ui.documento.getElementById('pillPendientes').textContent, 'Pendientes: 5');

  /* P1 y P2 por teclado ('a', 'c') con avance automático; P3 en blanco con Espacio; P4 con mouse en 'D' */
  ui.documento.dispatchKeydown('a');
  ui.documento.dispatchKeydown('c');
  ui.documento.dispatchKeydown(' '); /* Respuesta explícita en blanco */

  assert.equal(contPreg.children[0].getAttribute('data-estado'), 'marcada');
  assert.equal(contPreg.children[2].getAttribute('data-estado'), 'blanco');
  assert.equal(contPreg.children[3].getAttribute('data-estado'), 'pendiente');
  assert.equal(ui.documento.getElementById('pillPendientes').textContent, 'Pendientes: 2');
  assert.equal(ui.documento.getElementById('pillMarcadas').textContent, 'Alternativas: 2');
  assert.equal(ui.documento.getElementById('pillBlanco').textContent, 'En blanco: 1');

  /* Intentar enviar con preguntas pendientes es bloqueado y salta a la primera pendiente (P4) */
  ui.documento.getElementById('btnRevisarEnviar').click();
  assert.equal(ui.documento.getElementById('modalConfirmarEnvio').classList.contains('hidden'), true);
  assert.match(ui.documento.getElementById('zonaMensajes').textContent, /pendiente/i);

  /* Prevención de pérdida accidental al intentar cambiar de área con respuestas sin enviar */
  selArea.value = 'COM';
  selArea.dispatchEvent({ type: 'change' });
  assert.equal(ui.documento.getElementById('modalCambioContexto').classList.contains('hidden'), false);
  assert.equal(selArea.value, 'MAT', 'El selector debe revertirse mientras no se confirme el descarte');
  ui.documento.getElementById('btnCancelarCambio').click();
  assert.equal(ui.documento.getElementById('pillPendientes').textContent, 'Pendientes: 2');

  /* Marcar P4 con mouse ('D') y P5 con teclado ('b') */
  const btnP4D = contPreg.children[3].querySelector('[data-valor="D"]');
  btnP4D.click();
  ui.documento.dispatchKeydown('b');
  assert.equal(ui.documento.getElementById('pillPendientes').textContent, '0 pendientes · Lista');

  /* Navegar hacia atrás con flecha arriba a P2 y corregir 'C' -> 'B'; probar Supr y volver a marcar */
  ui.documento.dispatchKeydown('ArrowUp'); /* P4 */
  ui.documento.dispatchKeydown('ArrowUp'); /* P3 */
  ui.documento.dispatchKeydown('ArrowUp'); /* P2 */
  ui.documento.dispatchKeydown('Delete');
  assert.equal(ui.documento.getElementById('pillPendientes').textContent, 'Pendientes: 1');
  ui.documento.dispatchKeydown('b');
  assert.equal(ui.documento.getElementById('pillPendientes').textContent, '0 pendientes · Lista');

  /* Mientras un SELECT tiene el foco, presionar 'a' NO debe alterar respuestas */
  ui.documento.dispatchKeydown('a', { target: selEst });

  /* Abrir confirmación, verificar que NO se muestran puntajes ni respuestas correctas, y guardar */
  ui.documento.getElementById('btnRevisarEnviar').click();
  assert.equal(ui.documento.getElementById('modalConfirmarEnvio').classList.contains('hidden'), false);
  assert.doesNotMatch(ui.html, /respuesta correcta|puntaje obtenido|calificaci[oó]n obtenida/i);

  ui.documento.getElementById('btnConfirmarGuardar').click();
  await ui.estabilizar(10);

  /* Verificar almacenamiento sin transformación en RESPUESTAS */
  const shResp = ctx.libro.getSheetByName('RESPUESTAS');
  assert.equal(shResp.getLastRow(), 2);
  const filaGuardada = shResp.getRange(2, 1, 1, 22).getValues()[0];
  assert.equal(filaGuardada[15], '1:A|2:B|3:BLANCO|4:D|5:B');
  assert.equal(filaGuardada[16], JSON.stringify(['A', 'B', 'BLANCO', 'D', 'B']));

  /* Verificar conservación de contexto (etapa, nivel, área, grado, sección) y limpieza de estudiante y respuestas */
  assert.equal(ui.documento.getElementById('selEtapa').value, 'ENTRADA');
  assert.equal(selNivel.value, 'SECUNDARIA');
  assert.equal(ui.documento.getElementById('selGrado').value, '2');
  assert.equal(ui.documento.getElementById('selSeccion').value, 'A');
  assert.equal(selArea.value, 'MAT');
  assert.equal(selEst.value, '');
  assert.equal(ui.documento.getElementById('pillPendientes').textContent, 'Pendientes: 5');
  assert.match(ui.documento.getElementById('zonaExito').textContent, /almacenado correctamente/);
  assert.equal(ui.documento.getElementById('chipContadorEstacion').textContent, 'Bloques confirmados: 1');

  /* Procesar inmediatamente un segundo estudiante consecutivo en la misma estación */
  selEst.value = 'EST-FICT-S2A-02';
  selEst.dispatchEvent({ type: 'change' });
  for (const tecla of ['d', 'c', 'b', 'a', '0']) ui.documento.dispatchKeydown(tecla);
  ui.documento.getElementById('btnRevisarEnviar').click();
  ui.documento.getElementById('btnConfirmarGuardar').click();
  await ui.estabilizar(10);

  assert.equal(shResp.getLastRow(), 3);
  assert.equal(ui.documento.getElementById('chipContadorEstacion').textContent, 'Bloques confirmados: 2');
});

test('6. Validación de datos, duplicados, reintentos idempotentes, errores de almacenamiento y sesión cerrada/expirada', async () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const { adminToken, sesionToken, sesionId } = sembrarBaseFicticiaCompleta(ctx);

  const basePayload = {
    sesionToken,
    solicitudId: 'SOL-PRUEBA-0001',
    evaluacionId: 'EV-2026-ENT-S2-MAT',
    etapa: 'ENTRADA',
    nivel: 'SECUNDARIA',
    grado: '2',
    seccion: 'A',
    areaCodigo: 'MAT',
    estudianteId: 'EST-FICT-S2A-01',
    estacion: 'PC-04',
    respuestas: ['A', 'B', 'C', 'D', 'BLANCO']
  };

  /* Validaciones de datos inválidos */
  assert.equal(ctx.motor.guardarRespuestasDigitacion({ ...basePayload, respuestas: ['A', 'B'] }).codigo, 'CANTIDAD_PREGUNTAS_INVALIDA');
  assert.equal(ctx.motor.guardarRespuestasDigitacion({ ...basePayload, respuestas: ['A', 'B', 'C', 'D', ''] }).codigo, 'PREGUNTAS_PENDIENTES');
  assert.equal(ctx.motor.guardarRespuestasDigitacion({ ...basePayload, respuestas: ['A', 'B', 'C', 'D', 'E'] }).codigo, 'ALTERNATIVA_INVALIDA');
  assert.equal(ctx.motor.guardarRespuestasDigitacion({ ...basePayload, estudianteId: 'EST-FICT-S2B-01' }).codigo, 'ESTUDIANTE_INVALIDO');
  assert.equal(ctx.motor.guardarRespuestasDigitacion({ ...basePayload, evaluacionId: 'EV-2026-PRO-S2-MAT', etapa: 'PROCESO' }).codigo, 'ALCANCE_NO_AUTORIZADO');

  /* Error de almacenamiento en UI: NUNCA muestra mensaje de éxito ni borra las respuestas */
  const ui = montarDomHtml('ecre/apps-script/Digitacion.html', {
    motor: ctx.motor,
    hash: `#sesion=${sesionToken}&etapa=ENTRADA`
  });
  await ui.estabilizar();
  ui.documento.getElementById('selNivel').value = 'SECUNDARIA';
  ui.documento.getElementById('selNivel').dispatchEvent({ type: 'change' });
  await ui.estabilizar();
  ui.documento.getElementById('selArea').value = 'MAT';
  ui.documento.getElementById('selArea').dispatchEvent({ type: 'change' });
  await ui.estabilizar();
  ui.documento.getElementById('selEstudiante').value = 'EST-FICT-S2A-01';
  ui.documento.getElementById('selEstudiante').dispatchEvent({ type: 'change' });
  for (const k of ['a', 'b', 'c', 'd', ' ']) ui.documento.dispatchKeydown(k);

  ctx.fijarFalloEscrituraRespuestas(true);
  ui.documento.getElementById('btnRevisarEnviar').click();
  ui.documento.getElementById('btnConfirmarGuardar').click();
  /* Esperar el backoff de reintento automático (350 ms) */
  // Wait for the bounded retry sequence, including server-suggested jitter.
  for (let i=0; i<200 && ui.documento.getElementById('btnConfirmarGuardar').disabled; i++)
    await new Promise(r=>setTimeout(r,100));
  await ui.estabilizar(8);

  assert.equal(ui.documento.getElementById('zonaExito').classList.contains('hidden'), true, 'Prohibido mostrar éxito falso');
  assert.equal(ui.documento.getElementById('zonaMensajes').classList.contains('hidden'), false);
  assert.equal(ui.documento.getElementById('selEstudiante').value, 'EST-FICT-S2A-01', 'Estudiante debe conservarse para reintentar');
  assert.equal(ui.documento.getElementById('pillPendientes').textContent, '0 pendientes · Lista', 'Respuestas deben conservarse');
  assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(), 1);

  /* Restaurar almacenamiento y reintentar desde UI con el mismo borrador */
  ctx.fijarFalloEscrituraRespuestas(false);
  ui.documento.getElementById('btnRevisarEnviar').click();
  ui.documento.getElementById('btnConfirmarGuardar').click();
  await ui.estabilizar(10);
  assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(), 2);
  assert.equal(ui.documento.getElementById('zonaExito').classList.contains('hidden'), false);

  /* Reintento idempotente directo en servidor con la misma solicitudId y carga para S2A-02 */
  const p2 = { ...basePayload, estudianteId: 'EST-FICT-S2A-02', solicitudId: 'SOL-IDEMP-2026' };
  const primero = ctx.motor.guardarRespuestasDigitacion(p2);
  assert.equal(primero.ok, true);
  assert.equal(primero.idempotentReplay, false);

  const repetidoIgual = ctx.motor.guardarRespuestasDigitacion(p2);
  assert.equal(repetidoIgual.ok, true);
  assert.equal(repetidoIgual.idempotentReplay, true);
  assert.equal(repetidoIgual.registroId, primero.registroId);
  assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(), 3, 'No debe duplicar fila en reintento idempotente');

  /* Mismo solicitudId con respuestas distintas -> conflicto */
  const repetidoAlterado = ctx.motor.guardarRespuestasDigitacion({ ...p2, respuestas: ['D', 'D', 'D', 'D', 'D'] });
  assert.equal(repetidoAlterado.ok, false);
  assert.equal(repetidoAlterado.codigo, 'SOLICITUD_CONFLICTO');

  /* Envío duplicado del mismo estudiante y evaluación con nuevo solicitudId -> rechazado sin sobrescribir */
  const duplicado = ctx.motor.guardarRespuestasDigitacion({
    ...p2,
    solicitudId: 'SOL-NUEVA-DISTINTA',
    respuestas: ['D', 'C', 'B', 'A', 'A']
  });
  assert.equal(duplicado.ok, false);
  assert.equal(duplicado.codigo, 'REGISTRO_DUPLICADO');
  const jsonAlmacenado = ctx.libro.getSheetByName('RESPUESTAS').getRange(3, 17, 1, 1).getValues()[0][0];
  assert.equal(jsonAlmacenado, JSON.stringify(p2.respuestas), 'Prohibido sobrescribir el registro original');

  /* Sesión cerrada rechaza nuevos envíos */
  assert.equal(ctx.motor.cerrarSesionDigitacion({ adminToken, sesionId }).ok, true);
  const trasCierre = ctx.motor.guardarRespuestasDigitacion({
    ...basePayload,
    seccion: 'B',
    estudianteId: 'EST-FICT-S2B-01',
    solicitudId: 'SOL-TRAS-CIERRE'
  });
  assert.equal(trasCierre.ok, false);
  assert.equal(trasCierre.codigo, 'SESION_CERRADA');

  /* Sesión expirada por reloj de servidor rechaza nuevos envíos */
  const sesCorta = ctx.motor.crearSesionDigitacion({ adminToken, anioLectivo: '2026', gradosPermitidos:'*', seccionesPermitidas:'*', duracionMin: 15 });
  ctx.avanzarTiempoMs(16 * 60 * 1000);
  const trasExpirar = ctx.motor.validarSesionDigitacion({ sesionToken: sesCorta.sesionToken });
  assert.equal(trasExpirar.ok, false);
  assert.equal(trasExpirar.codigo, 'SESION_EXPIRADA');
});

test('7. Operaciones concurrentes simuladas (15 estaciones AIP, contención LockService y carrera de duplicados)', async () => {
  /* Nota: simulación local contra el motor ECRE; la concurrencia real sobre Apps Script se validará en el AIP. */
  const ctx = crearEntornoAppsScriptSintetico();
  const { sesionToken } = sembrarBaseFicticiaCompleta(ctx);

  const shPadron = ctx.libro.getSheetByName('PADRON');
  for (let i = 1; i <= 15; i++) {
    const id = `EST-AIP15-${String(i).padStart(2, '0')}`;
    shPadron.appendRow([id, `FICT-AIP-${i}`, `APELLIDO_${i}`, `Estudiante ${i}`, 'SECUNDARIA', '5', 'ÚNICA', i + 1, 'ACTIVO', '2026', '2026-04-01']);
  }

  /* Contención de LockService: mientras está tomado, responde SERVIDOR_OCUPADO (retryable: true) */
  ctx.fijarBloqueoOcupado(true);
  const enContencion = ctx.motor.guardarRespuestasDigitacion({
    sesionToken,
    solicitudId: 'SOL-CONTENCION-PC01',
    evaluacionId: 'EV-2026-SAL-S5-MAT',
    etapa: 'SALIDA',
    nivel: 'SECUNDARIA',
    grado: '5',
    seccion: 'ÚNICA',
    areaCodigo: 'MAT',
    estudianteId: 'EST-AIP15-01',
    estacion: 'PC-01',
    respuestas: new Array(12).fill('A')
  });
  assert.equal(enContencion.ok, false);
  assert.equal(enContencion.retryable, true);
  assert.equal(enContencion.codigo, 'SERVIDOR_OCUPADO');
  ctx.fijarBloqueoOcupado(false);

  /* 15 envíos de las 15 PC + 1 intento simultáneo duplicado sobre EST-AIP15-07 desde otra PC */
  const tareas = [];
  for (let pc = 1; pc <= 15; pc++) {
    const num = String(pc).padStart(2, '0');
    const alts = ['A', 'B', 'C', 'D', 'BLANCO'];
    const respuestas = Array.from({ length: 12 }, (_, q) => alts[(pc + q) % alts.length]);
    tareas.push(Promise.resolve().then(() => ctx.motor.guardarRespuestasDigitacion({
      sesionToken,
      solicitudId: `SOL-LOTE15-PC${num}`,
      evaluacionId: 'EV-2026-SAL-S5-MAT',
      etapa: 'SALIDA',
      nivel: 'SECUNDARIA',
      grado: '5',
      seccion: 'ÚNICA',
      areaCodigo: 'MAT',
      estudianteId: `EST-AIP15-${num}`,
      estacion: `PC-${num}`,
      respuestas
    })));
  }
  tareas.push(Promise.resolve().then(() => ctx.motor.guardarRespuestasDigitacion({
    sesionToken,
    solicitudId: 'SOL-CARRERA-DUPLICADA-PC15',
    evaluacionId: 'EV-2026-SAL-S5-MAT',
    etapa: 'SALIDA',
    nivel: 'SECUNDARIA',
    grado: '5',
    seccion: 'ÚNICA',
    areaCodigo: 'MAT',
    estudianteId: 'EST-AIP15-07',
    estacion: 'PC-15',
    respuestas: new Array(12).fill('D')
  })));

  const resultados = await Promise.all(tareas);
  const exitosos = resultados.filter(r => r.ok);
  const rechazadosDup = resultados.filter(r => !r.ok && r.codigo === 'REGISTRO_DUPLICADO');

  assert.equal(exitosos.length, 15, 'Las 15 estaciones con estudiantes distintos deben almacenarse íntegras');
  assert.equal(rechazadosDup.length, 1, 'El intento concurrente sobre el mismo estudiante debe rechazarse');
  assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(), 16); /* 1 encabezado + 15 registros */
});

test('8. Accesibilidad, diseño responsive, objetivos táctiles >= 44 px y aislamiento total respecto del sistema en producción', () => {
  const menuHtml = fs.readFileSync(path.join(ROOT, 'ecre/apps-script/Menu.html'), 'utf8');
  const digHtml = fs.readFileSync(path.join(ROOT, 'ecre/apps-script/Digitacion.html'), 'utf8');
  const demoHtml = fs.readFileSync(path.join(ROOT, 'ecre/index.html'), 'utf8');

  for (const [nombre, fuente] of [['Menu.html', menuHtml], ['Digitacion.html', digHtml], ['index.html', demoHtml]]) {
    assert.match(fuente, /<meta name="viewport" content="width=device-width, initial-scale=1\.0">/, `${nombre}: viewport móvil`);
    assert.match(fuente, /min-height:\s*44px/, `${nombre}: objetivos táctiles mínimos de 44px`);
    assert.match(fuente, /@media\s*\(max-width:/, `${nombre}: reglas responsive móviles`);
  }

  /* Accesibilidad en Digitacion.html: labels asociados, progressbar, diálogos modales y regiones aria-live */
  assert.match(digHtml, /role="progressbar"/);
  assert.match(digHtml, /role="dialog"\s+aria-modal="true"/);
  assert.match(digHtml, /aria-live="polite"/);
  assert.match(digHtml, /aria-live="assertive"/);
  for (const idControl of ['inputCodigoSesion', 'inputEstacionInicial', 'selEtapa', 'selNivel', 'selArea', 'selGrado', 'selSeccion', 'selEstudiante']) {
    assert.match(digHtml, new RegExp(`for="${idControl}"`), `Falta <label for="${idControl}">`);
    assert.match(digHtml, new RegExp(`id="${idControl}"`), `Falta control id="${idControl}"`);
  }

  /* En móvil, el panel de progreso no usa sticky permanente (solo en escritorio >= 1024px) */
  assert.match(digHtml, /@media\s*\(min-width:\s*1024px\)\s*\{\s*\.progress-panel\s*\{\s*position:\s*sticky;/);

  /* Verificación estricta de restricciones: cero modificaciones fuera de ecre/, docs/ y tests/ecre-fase-01.test.cjs */
  const archivosModificados = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean)
    .map(linea => linea.slice(3).trim());

  for (const ruta of archivosModificados) {
    const permitido =
      ruta === 'ecre' ||
      ruta.startsWith('ecre/') ||
      ruta.startsWith('docs/ecre-') ||
      ruta.startsWith('docs/demos/ecre-') ||
      ruta === 'tests/ecre-fase-01.test.cjs';
    assert.equal(permitido, true, `Archivo fuera del alcance aislado de ECRE modificado: ${ruta}`);
  }
});

test('9. Entorno de demostración sintético opera aislado, simula fallos sin falso éxito y se desactiva en dominios de Google', async () => {
  const codigoDemo = fs.readFileSync(path.join(ROOT, 'ecre/demo/ecre-demo-bridge.js'), 'utf8');

  /* En dominio Google real no debe inyectar objeto google.script.run sintético */
  const winGoogle = { location: { hostname: 'n-xyz.googleusercontent.com' } };
  winGoogle.window = winGoogle;
  vm.runInNewContext(codigoDemo, winGoogle);
  assert.equal(winGoogle.google, undefined);

  /* En entorno local monta adaptador sintético completo */
  const store = new Map();
  const winLocal = {
    location: { hostname: 'localhost' },
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: k => { store.delete(k); }
    },
    setTimeout
  };
  winLocal.window = winLocal;
  vm.runInNewContext(codigoDemo, winLocal);
  assert.ok(winLocal.google && winLocal.google.script && winLocal.google.script.run);

  const invocarDemo = (metodo, payload) => new Promise((resolve, reject) => {
    winLocal.google.script.run
      .withSuccessHandler(resolve)
      .withFailureHandler(reject)[metodo](payload);
  });

  const sesion = await invocarDemo('ecreValidarSesionDigitacion', { sesionToken: winLocal.__ECRE_DEMO_TOKEN_ACTIVO__ });
  assert.equal(sesion.ok, true);
  assert.ok(sesion.evaluaciones.length >= 10);

  const aula = await invocarDemo('ecreListarEstudiantesDigitacion', {
    sesionToken: winLocal.__ECRE_DEMO_TOKEN_ACTIVO__,
    nivel: 'SECUNDARIA',
    grado: '2',
    seccion: 'A'
  });
  assert.equal(aula.ok, true);
  assert.ok(aula.estudiantes.every(e => e.estudianteId.startsWith('EST-DEMO-')));

  const bloqueDemo = sesion.evaluaciones.find(e => e.evaluacionId === 'ECRE-2026-ENT-SEC-2-MAT').bloques[0];
  const datosBloqueDemo = {bloqueId:bloqueDemo.bloqueId,bloqueVersion:bloqueDemo.version,bloqueRevision:bloqueDemo.revision};
  assert.equal(bloqueDemo.cantidadPreguntas,21);
  /* Simular error de almacenamiento en demo */
  winLocal.__ECRE_DEMO_CONTROL__.fijarFalloSimulado('STORAGE_ERROR');
  const fallo = await invocarDemo('ecreGuardarRespuestasDigitacion', {
    sesionToken: winLocal.__ECRE_DEMO_TOKEN_ACTIVO__,
    solicitudId: 'SOL-DEMO-0001',
    ...datosBloqueDemo,
    evaluacionId: 'ECRE-2026-ENT-SEC-2-MAT',
    etapa: 'ENTRADA',
    nivel: 'SECUNDARIA',
    grado: '2',
    seccion: 'A',
    areaCodigo: 'MAT',
    estudianteId: 'EST-DEMO-S2A-01',
    estacion: 'PC-01',
    respuestas: new Array(21).fill('A')
  });
  assert.equal(fallo.ok, false);
  assert.equal(fallo.codigo, 'ERROR_ALMACENAMIENTO');

  /* Desactivar fallo y confirmar guardado real en almacén sintético */
  winLocal.__ECRE_DEMO_CONTROL__.fijarFalloSimulado('');
  const guardado = await invocarDemo('ecreGuardarRespuestasDigitacion', {
    sesionToken: winLocal.__ECRE_DEMO_TOKEN_ACTIVO__,
    solicitudId: 'SOL-DEMO-0001',
    ...datosBloqueDemo,
    evaluacionId: 'ECRE-2026-ENT-SEC-2-MAT',
    etapa: 'ENTRADA',
    nivel: 'SECUNDARIA',
    grado: '2',
    seccion: 'A',
    areaCodigo: 'MAT',
    estudianteId: 'EST-DEMO-S2A-01',
    estacion: 'PC-01',
    respuestas: Array.from({length:21}, (_, i) => i < 2 ? 'BLANCO' : 'ABCD'[i%4])
  });
  assert.equal(guardado.ok, true);
  assert.equal(guardado.conteoMarcadas, 19);
  assert.equal(guardado.conteoBlanco, 2);
});
const incluirAntecedentes = process.env.ECRE_ESTRES_HISTORICO === '1';
const cargas = incluirAntecedentes ? [15,35,40,50,70] : [15,35,40];
const perfilesOficiales = {15:'Carga baja',35:'Carga habitual',40:'Carga máxima'};
for(const administrado of [false,true]) for(const clientes of cargas)test((perfilesOficiales[clientes] || 'Antecedente técnico')+
 ' · Ráfaga simultánea con recuperación y recibo: '+clientes+(administrado?' · motor configurable':''),()=>{
 const ctx=crearEntornoAppsScriptSintetico(),{adminToken,sesionToken:legacyToken}=sembrarBaseFicticiaCompleta(ctx);
 let sesionToken=legacyToken;
 const cola=[],confirmados=new Map(),latencias=[];
 let libre=0,reintentos=0,ocupados=0;
 const respuestas=ctx.libro.getSheetByName('RESPUESTAS');
 const evaluacionId='EV-2026-ENT-S2-MAT';
 for(const id of ['C1','C2'])ctx.libro.getSheetByName('BLOQUES').appendRow([id,evaluacionId,id,id,id==='C1'?1:2,5,'A,B,C,D','SI','SI','HABILITADO',1,'']);
 if(administrado){
  const m=(p)=>ctx.motor.motorEvaluaciones({adminToken,...p});
  const original=m({accion:'leer'}).instrumentos.find(i=>i.id===evaluacionId);
  assert.equal(m({accion:'editar',id:evaluacionId,revision:original.revision,instrumento:original,motivo:'Instrumento ficticio para concurrencia'}).ok,true);
  sesionToken=ctx.motor.crearSesionDigitacion({adminToken,anioLectivo:'2026',gradosPermitidos:'*',seccionesPermitidas:'*',evaluacionesPermitidas:evaluacionId}).sesionToken;
 }
 const bloques=ctx.motor.validarSesionDigitacion({sesionToken}).evaluaciones.find(e=>e.evaluacionId===evaluacionId).bloques;
 for(let i=0;i<clientes;i++){
  const id='FICT-EST-'+Math.floor(i/2),bloque=bloques[i%2];
  if(i%2===0)ctx.libro.getSheetByName('PADRON').appendRow([id,'','Prueba','Simulada','SECUNDARIA','2','A',i+1,'ACTIVO','2026','']);
  cola.push({t:0,i,p:{sesionToken,bloqueId:bloque.bloqueId,bloqueVersion:bloque.version,bloqueRevision:bloque.revision,solicitudId:'SOL-FICT-'+i,evaluacionId,etapa:'ENTRADA',nivel:'SECUNDARIA',grado:'2',seccion:'A',areaCodigo:'MAT',estudianteId:id,estacion:'PC-'+String(i+1).padStart(2,'0'),respuestas:Array.from({length:5},(_,q)=>'ABCD'[(q+i)%4])}});
 }
 // Reloj discreto: servicio de 120 ms bajo lock y espera máxima de 4500 ms.
 // Los reintentos se intercalan en la misma cola que las primeras transmisiones.
 while(cola.length){
  cola.sort((a,b)=>a.t-b.t||a.i-b.i);
  const e=cola.shift();
  if(!e.offline&&e.i===0){e.offline=true;e.t+=700;cola.push(e);reintentos++;continue;}
  let r;
  if(e.verificar){r=ctx.motor.verificarSolicitudDigitacion(e.p);assert.equal(r.encontrado,true);}
  else{
   const ocupado=libre-e.t>4500;
   ctx.fijarBloqueoOcupado(ocupado);
   r=ctx.motor.guardarRespuestasDigitacion(e.p);
   ctx.fijarBloqueoOcupado(false);
   if(ocupado){assert.equal(r.codigo,'SERVIDOR_OCUPADO');ocupados++;reintentos++;e.t+=4500+450+(e.i*137)%550;cola.push(e);continue;}
   libre=Math.max(libre,e.t)+120;e.t=libre;
   assert.equal(r.ok,true);
   if(e.i===1){e.verificar=true;e.t+=650;cola.push(e);reintentos++;continue;}
  }
  assert.equal(r.solicitudId,e.p.solicitudId);
  const fila=respuestas._matriz.find(x=>x[0]===r.registroId);
  assert.ok(fila);assert.equal(fila[10],e.p.estudianteId);assert.equal(fila[22],e.p.bloqueId);assert.equal(fila[18],e.p.estacion);assert.deepEqual(JSON.parse(fila[16]),e.p.respuestas);
  confirmados.set(e.i,e.p);latencias.push(e.t);
 }
 assert.equal(confirmados.size,clientes);assert.equal(respuestas.getLastRow()-1,clientes);
 const original=JSON.stringify(respuestas._matriz);
 const p=confirmados.get(0);
 assert.equal(ctx.motor.guardarRespuestasDigitacion({...p,solicitudId:'SOL-OTRA-PC'}).codigo,'REGISTRO_DUPLICADO');
 assert.equal(ctx.motor.guardarRespuestasDigitacion({...p,respuestas:Array(5).fill('B')}).codigo,'SOLICITUD_CONFLICTO');
 assert.equal(JSON.stringify(respuestas._matriz),original);
 latencias.sort((a,b)=>a-b);
 console.log(JSON.stringify({clientes,almacenados:clientes,reintentos,ocupados,desconexiones:1,confirmacionesPerdidas:1,p95SimuladoMs:latencias[Math.ceil(clientes*.95)-1],maxSimuladoMs:latencias.at(-1)}));
});

test('Recibo caliente o frío exige autorización vigente y coincide con la carga y la sesión',()=>{
 const cache=new Map(),ctx=crearEntornoAppsScriptSintetico({cache});
 const {sesionToken,adminToken,sesionId}=sembrarBaseFicticiaCompleta(ctx);
 const p={sesionToken,solicitudId:'SOL-PRUEBA-CACHE',evaluacionId:'EV-2026-ENT-S2-MAT',etapa:'ENTRADA',
  nivel:'SECUNDARIA',grado:'2',seccion:'A',areaCodigo:'MAT',estudianteId:'EST-FICT-S2A-01',respuestas:Array(5).fill('A')};
 const r=ctx.motor.guardarRespuestasDigitacion(p);assert.equal(r.ok,true);
 for(const frio of [false,true]){
  if(frio)cache.clear();
  assert.equal(ctx.motor.verificarSolicitudDigitacion(p).registroId,r.registroId);
  assert.equal(ctx.motor.verificarSolicitudDigitacion({...p,respuestas:Array(5).fill('B')}).ok,false);
  assert.equal(ctx.motor.verificarSolicitudDigitacion({...p,seccion:'B'}).ok,false);
 }
 ctx.motor.cerrarSesionDigitacion({adminToken,sesionId});cache.clear();
 assert.equal(ctx.motor.verificarSolicitudDigitacion(p).codigo,'SESION_CERRADA');
 assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(),2);
});
test('Multibloque por instrumento: validación, revisión, original y unicidad independientes',async()=>{
 const ctx=crearEntornoAppsScriptSintetico(),{sesionToken}=sembrarBaseFicticiaCompleta(ctx);
 const sh=ctx.libro.getSheetByName('BLOQUES'), com='EV-2026-ENT-S2-COM',mat='EV-2026-ENT-S2-MAT';
 const add=(ev,id,n,alts)=>sh.appendRow([id,ev,id,id,sh.getLastRow(),n,alts,'NO','SI','HABILITADO','1','']);
 add(com,'Lectura',18,'A,B,C,D');add(com,'Escritura',7,'S,N');add(mat,'C1',21,'1,2');add(mat,'C2',21,'X,Y');
 const catalog=()=>ctx.motor.validarSesionDigitacion({sesionToken}).evaluaciones;
 const blocks=id=>catalog().find(e=>e.evaluacionId===id).bloques;
 const prepare=(id,b)=>({sesionToken,solicitudId:'SOL-MB-'+b.bloqueId,evaluacionId:id,bloqueId:b.bloqueId,bloqueVersion:b.version,bloqueRevision:b.revision,
  etapa:'ENTRADA',nivel:'SECUNDARIA',grado:'2',seccion:'A',areaCodigo:id===com?'COM':'MAT',estudianteId:'EST-FICT-S2A-01',respuestas:Array(b.cantidadPreguntas).fill(b.alternativas[0])});
 const payloads=[...blocks(com).map(b=>prepare(com,b)),...blocks(mat).map(b=>prepare(mat,b))];
 const jobs=[...payloads,{...payloads[0],solicitudId:'SOL-OTRO-EQUIPO'}];
 const results=await Promise.all(jobs.map(p=>Promise.resolve().then(()=>ctx.motor.guardarRespuestasDigitacion(p))));
 assert.deepEqual(results.map(r=>r.ok),[true,true,true,true,false]);assert.equal(results.at(-1).codigo,'REGISTRO_DUPLICADO');
 const rows=ctx.libro.getSheetByName('RESPUESTAS')._matriz.slice(1);
 assert.deepEqual(rows.map(r=>r[12]),[18,7,21,21]);
 for(const [i,p] of payloads.entries()){
  assert.equal(ctx.motor.verificarSolicitudDigitacion(p).bloqueId,p.bloqueId);
  assert.deepEqual(JSON.parse(rows[i][16]),p.respuestas);assert.equal(JSON.parse(rows[i][24]).revision,p.bloqueRevision);
 }
 assert.equal(ctx.motor.verificarSolicitudDigitacion({...payloads[3],solicitudId:payloads[2].solicitudId}).ok,false);
 sh._matriz[1][3]='Comprensión';sh._matriz[1][5]=24;sh._matriz[1][10]='2';add(com,'Oral',4,'SI,NO');
 const recibo=ctx.motor.verificarSolicitudDigitacion(payloads[0]);
 assert.equal(recibo.registroId,results[0].registroId);
 assert.equal(recibo.bloqueRevision,payloads[0].bloqueRevision);
 assert.equal(ctx.motor.verificarSolicitudDigitacion({...payloads[0],bloqueRevision:'incorrecta'}).codigo,'SOLICITUD_CONFLICTO');
 assert.deepEqual(blocks(com).map(b=>b.cantidadPreguntas),[24,7,4]);
 assert.equal(ctx.motor.guardarRespuestasDigitacion(payloads[0]).codigo,'BLOQUE_NO_VIGENTE');
 const nuevo={...prepare(com,blocks(com)[0]),estudianteId:'EST-FICT-S2A-02',solicitudId:'SOL-LECTURA-24'};
 assert.equal(ctx.motor.guardarRespuestasDigitacion(nuevo).ok,true);assert.equal(JSON.parse(rows[0][24]).cantidadPreguntas,18);
 assert.equal(ctx.motor.guardarRespuestasDigitacion({...nuevo,respuestas:Array(24).fill('Z')}).codigo,'ALTERNATIVA_INVALIDA');
 sh._matriz[1][9]='CERRADO';
 sh._matriz.find(f=>f[0]==='Oral')[4]=0;
 assert.deepEqual(blocks(com).map(b=>b.bloqueId),['Oral','Escritura']);
 assert.equal(ctx.motor.verificarSolicitudDigitacion(payloads[0]).registroId,results[0].registroId);
 assert.equal(ctx.motor.guardarRespuestasDigitacion(nuevo).codigo,'BLOQUE_NO_VIGENTE');
});
test('Migración desde seis hojas: conserva originales, recibos antiguos y clave General',()=>{
 const ctx=crearEntornoAppsScriptSintetico(),{sesionToken,sesionId,adminToken}=sembrarBaseFicticiaCompleta(ctx);
 const sh=ctx.libro.getSheetByName('RESPUESTAS'),ev='EV-2026-ENT-S2-MAT',id='EST-FICT-S2A-01',resp=Array(5).fill('A');
 ctx.hojas.delete('BLOQUES');sh._matriz[0].length=22;
 const digest=crypto.createHash('sha256').update(JSON.stringify([ev,'A',id,resp])).digest('hex');
 const row=['REG-OLD','SOL-LEGACY',ev,'2026','ENTRADA','SECUNDARIA','2','A','MAT','Matemática',id,'Ficticio',5,5,0,'1:A|2:A|3:A|4:A|5:A',JSON.stringify(resp),sesionId,'PC-01','2026-04-15',digest,'REGISTRADO'];
 sh.appendRow(row);
 for(let i=0;i<2;i++)assert.equal(ctx.motor.inicializarBase({adminToken}).ok,true);
 assert.deepEqual(sh._matriz[1],row);assert.equal(ctx.hojas.size,7);
 const p={sesionToken,solicitudId:'SOL-LEGACY',evaluacionId:ev,etapa:'ENTRADA',nivel:'SECUNDARIA',grado:'2',seccion:'A',areaCodigo:'MAT',estudianteId:id,respuestas:resp};
 assert.equal(ctx.motor.verificarSolicitudDigitacion(p).registroId,'REG-OLD');
 assert.equal(ctx.motor.guardarRespuestasDigitacion({...p,solicitudId:'SOL-SEGUNDA'}).codigo,'REGISTRO_DUPLICADO');
 assert.deepEqual(sh._matriz[1],row);
});


test('La preparación inicial es administrativa, idempotente y preserva instrumentos históricos por año',()=>{
  const ctx=crearEntornoAppsScriptSintetico();
  const {adminToken,sesionToken}=sembrarBaseFicticiaCompleta(ctx);
  const sh=ctx.libro.getSheetByName('BLOQUES');
  const evaluaciones=ctx.libro.getSheetByName('EVALUACIONES');
  const historica='EV-2026-ENT-S2-MAT';
  const guardado=ctx.motor.guardarRespuestasDigitacion({
    sesionToken,solicitudId:'SOL-CON-HISTORIA',evaluacionId:historica,etapa:'ENTRADA',nivel:'SECUNDARIA',
    grado:'2',seccion:'A',areaCodigo:'MAT',estudianteId:'EST-FICT-S2A-01',respuestas:Array(5).fill('A')
  });
  assert.equal(guardado.ok,true);
  const respuestas=ctx.libro.getSheetByName('RESPUESTAS');
  const original=structuredClone(respuestas._matriz);
  const plantilla=Array.from(evaluaciones._matriz[1]);
  plantilla[0]='EV-2025-OTRA';plantilla[1]='2025';evaluaciones.appendRow(plantilla);
  const preparar=()=>ctx.motor.prepararBloquesIniciales({adminToken,anioLectivo:'2026'});

  assert.equal(ctx.motor.prepararBloquesIniciales({sesionToken,anioLectivo:'2026'}).codigo,'ADMIN_NO_AUTORIZADO');
  assert.equal(ctx.motor.prepararBloquesIniciales({adminToken,anioLectivo:'2025'}).codigo,'ANIO_INVALIDO');
  ctx.fijarBloqueoOcupado(true);
  assert.equal(preparar().codigo,'SERVIDOR_OCUPADO');
  ctx.fijarBloqueoOcupado(false);
  assert.equal(sh.getLastRow(),1);
  const inicial=preparar();
  assert.equal(inicial.ok,true,JSON.stringify(inicial));
  assert.equal(inicial.bloquesAgregados,12);
  assert.equal(inicial.evaluacionesPreservadas,1);
  assert.equal(preparar().bloquesAgregados,0);

  const b=(id)=>sh._matriz.slice(1).filter(f=>f[1]===id).map(f=>[f[3],f[5],f[6]]);
  assert.deepEqual(b('EV-2026-ENT-S2-COM'),[['Lectura',18,'A,B,C,D'],['Escritura',7,'A,B,C,D']]);
  assert.deepEqual(b('EV-2026-ENT-P2-COM'),[['Lectura',18,'A,B,C'],['Escritura',7,'A,B,C']]);
  assert.deepEqual(b('EV-2026-SAL-S5-MAT'),[['Cuadernillo 1',21,'A,B,C,D'],['Cuadernillo 2',21,'A,B,C,D']]);
  for(const area of ['DPCC','CCSS','ING','CYT']) assert.deepEqual(b('EV-2026-ENT-S2-'+area),[['General',30,'A,B,C,D']]);
  assert.deepEqual(b('EV-2025-OTRA'),[]);
  assert.deepEqual(b(historica),[]);
  assert.deepEqual(respuestas._matriz,original);

  const single=ctx.motor.validarSesionDigitacion({sesionToken}).evaluaciones.find(e=>e.areaCodigo==='DPCC').bloques[0];
  const p={sesionToken,solicitudId:'SOL-GENERAL-30',evaluacionId:'EV-2026-ENT-S2-DPCC',etapa:'ENTRADA',nivel:'SECUNDARIA',
    grado:'2',seccion:'A',areaCodigo:'DPCC',estudianteId:'EST-FICT-S2A-01',respuestas:Array(30).fill('A')};
  assert.equal(ctx.motor.guardarRespuestasDigitacion(p).codigo,'BLOQUE_NO_VIGENTE');
  assert.equal(ctx.motor.guardarRespuestasDigitacion({...p,bloqueId:single.bloqueId,bloqueVersion:single.version,bloqueRevision:single.revision}).ok,true);
});

test('Motor configurable: editor autorizado, contextos independientes y validación sin escrituras', () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const {adminToken,sesionToken} = sembrarBaseFicticiaCompleta(ctx);
  const motor = (p) => ctx.motor.motorEvaluaciones({adminToken,...p});
  const leer = () => motor({accion:'leer'});
  const obtener = id => leer().instrumentos.find(i => i.id===id);
  const guardar = (accion, instrumento, extra={}) => motor({accion,instrumento,motivo:'Prueba ficticia',...extra});
  assert.equal(ctx.motor.motorEvaluaciones({accion:'leer',sesionToken}).codigo,'ADMIN_NO_AUTORIZADO');
  assert.equal(ctx.motor.motorEvaluaciones({accion:'crear',sesionToken}).codigo,'ADMIN_NO_AUTORIZADO');

  const com = obtener('EV-2026-ENT-S2-COM');
  const bloque = (id,nombre,preguntas) => ({id,nombre,preguntas,alternativas:['A','B'],blanco:false,obligatorio:true,activo:true});
  let lectura = bloque('LEC','Lectura',18), escritura = bloque('ESC','Escritura',7);
  for (const preguntas of [7,15,20]) {
    escritura = {...escritura,preguntas,alternativas:['S','N'],obligatorio:false};
    const previo = obtener(com.id);
    const r = guardar('editar',{...previo,bloques:[escritura,{...lectura,preguntas:24}]},{id:com.id,revision:previo.revision});
    assert.equal(r.ok,true,JSON.stringify(r));
    assert.deepEqual(obtener(com.id).bloques.map(b=>b.preguntas),[preguntas,24]);
  }
  assert.equal(guardar('editar',com,{id:com.id,revision:com.revision}).codigo,'MOTOR_CONFLICTO');
  const mat = obtener('EV-2026-ENT-S2-MAT');
  for (const cantidad of [1,2,3]) {
    const vigente = obtener(mat.id);
    const bloques = Array.from({length:cantidad},(_,i)=>bloque('CUAD'+(i+1),'Cuadernillo '+(i+1),21));
    assert.equal(guardar('editar',{...vigente,bloques},{id:mat.id,revision:vigente.revision}).ok,true);
    assert.equal(obtener(mat.id).bloques.length,cantidad);
  }
  const area = {codigo:'ARTE',nombre:'Arte y Cultura',niveles:['SECUNDARIA'],activo:true};
  const revision = leer().revisionAreas;
  assert.equal(motor({accion:'area',revision,area,motivo:'Área ficticia'}).ok,true);
  assert.equal(motor({accion:'area',revision,area,motivo:'Cambio concurrente'}).codigo,'MOTOR_CONFLICTO');
  const origen = {...obtener(com.id),area:'ARTE',bloques:[bloque('GENERAL','General',25)]};
  const copia = guardar('crear',origen);
  assert.equal(copia.ok,true,JSON.stringify(copia));
  for (const [destino,preguntas] of [[{grado:'3'},30],[{etapa:'SALIDA'},40],[{anio:'2027'},36]]) {
    const propuesta = {...origen,...destino,bloques:[bloque('GENERAL','General',preguntas)]};
    const antes = ctx.libro.getSheetByName('EVALUACIONES').getLastRow();
    const validada = motor({accion:'validar',instrumento:JSON.parse(JSON.stringify(propuesta))});
    assert.equal(validada.ok,true);
    assert.equal(ctx.libro.getSheetByName('EVALUACIONES').getLastRow(),antes);
    const r = guardar('crear',validada.instrumento);
    assert.equal(r.ok,true);
    assert.equal(obtener(r.id).bloques[0].preguntas,preguntas);
  }
  assert.equal(guardar('crear',origen).codigo,'MOTOR_DUPLICADO');
  assert.equal(motor({accion:'validar',instrumento:{...origen,bloques:[{...origen.bloques[0],alternativas:['a','A']}]}}).codigo,'MOTOR_INVALIDO');
  assert.equal(obtener(copia.id).bloques[0].preguntas,25);
});

test('Versiones y sesiones conservan los originales y bloquean formularios obsoletos', () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const {adminToken,sesionToken:legacyToken} = sembrarBaseFicticiaCompleta(ctx);
  const motor = (p) => ctx.motor.motorEvaluaciones({adminToken,motivo:'Prueba de versionado',...p});
  const leer = () => motor({accion:'leer'});
  const original = leer().instrumentos.find(i=>i.area==='MAT' && i.etapa==='ENTRADA');
  const edit = (accion, i, bloques) => motor({accion,id:i.id,revision:i.revision,instrumento:{...i,bloques}});
  const sesion = () => ctx.motor.crearSesionDigitacion({adminToken,anioLectivo:'2026',gradosPermitidos:'*',seccionesPermitidas:'*'}).sesionToken;
  const catalogo = token => ctx.motor.validarSesionDigitacion({sesionToken:token}).evaluaciones;
  const get = id => leer().instrumentos.find(i=>i.id===id);
  const payload = (sesionToken,ev,solicitudId,estudianteId='EST-FICT-S2A-01') => {
    const b = ev.bloques[0];
    return {sesionToken,solicitudId,evaluacionId:ev.evaluacionId,etapa:ev.etapa,nivel:ev.nivel,grado:ev.grado,
      seccion:'A',areaCodigo:ev.areaCodigo,estudianteId,bloqueId:b.bloqueId,bloqueVersion:b.version,bloqueRevision:b.revision,
      respuestas:Array(b.cantidadPreguntas).fill(b.alternativas[0])};
  };
  const anterior = payload(legacyToken,catalogo(legacyToken).find(e=>e.evaluacionId===original.id),'SOL-ANTIGUA');
  const bloques = original.bloques.map(b=>({...b,preguntas:7,alternativas:['S','N']}));
  assert.equal(edit('editar',original,bloques).ok,true);
  assert.equal(ctx.motor.guardarRespuestasDigitacion(anterior).ok,false);
  assert.equal(catalogo(legacyToken).some(e=>e.evaluacionId===original.id),false);

  const token1 = sesion();
  const abierta = payload(token1,catalogo(token1).find(e=>e.evaluacionId===original.id),'SOL-ABIERTA');
  const previo = get(original.id);
  assert.equal(edit('editar',previo,[{...bloques[0],preguntas:15}]).ok,true);
  assert.equal(ctx.motor.guardarRespuestasDigitacion(abierta).ok,false);
  const token2 = sesion();
  const usado = payload(token2,catalogo(token2).find(e=>e.evaluacionId===original.id),'SOL-CONSERVADA');
  const registro = ctx.motor.guardarRespuestasDigitacion(usado);
  assert.equal(registro.ok,true,JSON.stringify(registro));
  const hoja = ctx.libro.getSheetByName('RESPUESTAS');
  const historico = structuredClone(hoja._matriz[1]);
  const instrumentoAnterior = get(original.id);
  assert.equal(edit('editar',instrumentoAnterior,bloques).codigo,'MOTOR_HISTORICO');
  const v2 = edit('version',instrumentoAnterior,[{...bloques[0],preguntas:20}]);
  assert.equal(v2.ok,true,JSON.stringify(v2));
  assert.equal(v2.version,2);
  assert.notEqual(v2.id,original.id);
  assert.equal(get(original.id).archivado,true);
  assert.equal(get(original.id).bloques[0].preguntas,15);
  assert.deepEqual(hoja._matriz[1],historico);
  assert.equal(ctx.motor.verificarSolicitudDigitacion(usado).registroId,registro.registroId);
  assert.equal(ctx.motor.guardarRespuestasDigitacion({...usado,solicitudId:'SOL-OBSOLETA',estudianteId:'EST-FICT-S2A-02'}).codigo,'INSTRUMENTO_NO_VIGENTE');
  assert.equal(catalogo(token2).some(e=>[v2.id,original.id].includes(e.evaluacionId)),false);

  const token3 = sesion();
  const nueva = catalogo(token3).find(e=>e.evaluacionId===v2.id);
  assert.equal(nueva.bloques[0].cantidadPreguntas,20);
  const p = payload(token3,nueva,'SOL-DESHABILITADA');
  const e = leer();
  const area = e.areas.find(a=>a.codigo==='MAT');
  assert.equal(motor({accion:'area',revision:e.revisionAreas,codigoAnterior:'MAT',area:{...area,codigo:'MAT2',nombre:'Matemática revisada',activo:false}}).ok,true);
  assert.equal(ctx.motor.guardarRespuestasDigitacion(p).codigo,'INSTRUMENTO_NO_VIGENTE');
  assert.equal(catalogo(token3).some(e=>e.evaluacionId===v2.id),false);
  assert.deepEqual(hoja._matriz[1],historico);
});

test('Navegación ECRE: el menú solo adjunta un código que autoriza la etapa elegida', async () => {
  const ctx = crearEntornoAppsScriptSintetico({ahoraInicialMs:Date.now()});
  const {adminToken} = sembrarBaseFicticiaCompleta(ctx);
  const ui = montarDomHtml('ecre/apps-script/Menu.html', {
    motor: ctx.motor, memSession: new Map([['ecre_admin_token_v1', adminToken]])
  });
  await ui.estabilizar();
  const doc = ui.documento;
  if (doc.getElementById('contenidoMenuPrincipal').classList.contains('hidden')) {
    doc.getElementById('inputClaveAdmin').value = 'CLAVE-SINTETICA-TEST';
    doc.getElementById('formAccesoAdmin').dispatchEvent({type:'submit'});
    await ui.estabilizar();
  }
  doc.getElementById('sesEtapa').value = 'ENTRADA';
  doc.getElementById('sesNivel').value = 'SECUNDARIA';
  doc.getElementById('sesNivel').dispatchEvent({type:'change'});
  doc.getElementById('sesVigencia').value = '120';
  doc.getElementById('sesTodosGrados').click();
  doc.getElementById('sesTodasSecciones').click();
  doc.getElementById('formNuevaSesion').dispatchEvent({type:'submit'});
  await ui.estabilizar();

  for (const etapa of ['ENTRADA','PROCESO','SALIDA']) {
    doc.querySelectorAll('.btn-abrir-digitacion').find(b => b.getAttribute('data-etapa')===etapa).click();
    const url = new URL(ui.abiertas.at(-1),'https://script.google.com');
    const hash = new URLSearchParams(url.hash.slice(1));
    assert.equal(url.searchParams.get('vista'),'digitacion');
    assert.equal(hash.get('etapa'),etapa);
    assert.equal(hash.has('sesion'),etapa==='ENTRADA');
  }
});

test('Navegación ECRE: respeta la etapa pública y bloquea sesiones o evaluaciones incompatibles', async () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const {adminToken,sesionToken} = sembrarBaseFicticiaCompleta(ctx);
  const abrir = async (etapa, token, almacen, hashPublico) => {
    const hash = hashPublico === undefined ? '#etapa='+etapa+(token?'&sesion='+token:'') : '';
    const ui = montarDomHtml('ecre/apps-script/Digitacion.html',{motor:ctx.motor,hash,hashPublico,memSession:almacen});
    await ui.estabilizar();
    return ui.documento;
  };
  let d = await abrir('PROCESO',sesionToken);
  assert.equal(d.getElementById('vistaFormulario').classList.contains('hidden'),true);
  assert.match(d.getElementById('zonaMensajes').textContent,/No hay una evaluación habilitada para PROCESO/);

  const soloEntrada = ctx.motor.crearSesionDigitacion({adminToken,etapasPermitidas:'ENTRADA',anioLectivo:'2026',gradosPermitidos:'*',seccionesPermitidas:'*'});
  const almacen = new Map([['ecre_digitacion_sesion_v1',soloEntrada.sesionToken]]);
  d = await abrir('SALIDA',null,almacen);
  assert.equal(d.getElementById('vistaFormulario').classList.contains('hidden'),true);
  assert.match(d.getElementById('zonaMensajes').textContent,/No hay una evaluación habilitada para SALIDA/);

  const hoja = ctx.libro.getSheetByName('EVALUACIONES');
  hoja.getRange(hoja._matriz.findIndex(f=>f[0]==='EV-2026-PRO-S2-MAT')+1,12).setValue('HABILITADA');
  const jornada = ctx.motor.crearSesionDigitacion({adminToken,anioLectivo:'2026',gradosPermitidos:'*',seccionesPermitidas:'*'});
  for (const etapa of ['ENTRADA','PROCESO','SALIDA']) {
    d = await abrir(etapa,null,new Map(),'etapa='+etapa+'&sesion='+jornada.sesionToken);
    assert.equal(d.getElementById('vistaFormulario').classList.contains('hidden'),false);
    assert.equal(d.getElementById('selEtapa').value,etapa);
  }
});

test('Navegación ECRE: el borrador se aísla por etapa y solo se digita con estudiante', async () => {
  const ctx = crearEntornoAppsScriptSintetico({ahoraInicialMs:Date.now()});
  const {sesionId,sesionToken} = sembrarBaseFicticiaCompleta(ctx);
  const memoria = new Map();
  const abrir = async etapa => {
    const ui=montarDomHtml('ecre/apps-script/Digitacion.html',{
      motor:ctx.motor,hash:'#sesion='+sesionToken+'&etapa='+etapa,memSession:memoria
    });
    await ui.estabilizar();
    return ui.documento;
  };
  const claveBase='ecre_digitacion_borrador_temp_v1:'+sesionId;
  const el=(doc,id)=>doc.getElementById(id);
  let doc=await abrir('ENTRADA');
  const boton=el(doc,'contenedorPreguntas').children[0].querySelector('.opt-letter');
  assert.equal(boton.disabled,true);
  doc.dispatchKeydown('a');
  boton.dispatchEvent({type:'click'});
  assert.equal(el(doc,'pillMarcadas').textContent,'Alternativas: 0');
  assert.equal(memoria.has(claveBase+':ENTRADA:PC-01'),false);
  const alumno=el(doc,'selEstudiante');
  alumno.value=alumno.options[1].value;
  alumno.dispatchEvent({type:'change'});
  assert.equal(boton.disabled,false);
  doc.dispatchKeydown('a');
  assert.equal(el(doc,'pillMarcadas').textContent,'Alternativas: 1');
  const anterior=memoria.get(claveBase+':ENTRADA:PC-01');
  assert.ok(anterior);
  // Simula almacenamiento de la versión anterior y comprueba que sobreviva al abrir otra etapa.
  memoria.set(claveBase,anterior);
  memoria.delete(claveBase+':ENTRADA:PC-01');
  doc=await abrir('SALIDA');
  assert.equal(el(doc,'selEtapa').value,'SALIDA');
  assert.equal(el(doc,'pillMarcadas').textContent,'Alternativas: 0');
  const otro=el(doc,'selEstudiante');
  otro.value=otro.options[1].value;
  otro.dispatchEvent({type:'change'});
  el(doc,'contenedorPreguntas').children[0].querySelector('.opt-letter').click();
  assert.ok(memoria.has(claveBase+':SALIDA:PC-01'));
  assert.equal(memoria.get(claveBase),anterior);
  doc=await abrir('ENTRADA');
  assert.equal(el(doc,'selEtapa').value,'ENTRADA');
  assert.equal(el(doc,'pillMarcadas').textContent,'Alternativas: 1');
  assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(),1);
});

test('Jornada ECRE: valida el alcance antes de escribir y conserva grupos exactos', () => {
  const ctx = crearEntornoAppsScriptSintetico();
  const {adminToken} = sembrarBaseFicticiaCompleta(ctx);
  const hoja = ctx.libro.getSheetByName('SESIONES');
  const auditoria = ctx.libro.getSheetByName('AUDITORIA');
  const anterior = [hoja.getLastRow(),auditoria.getLastRow()];
  const base = {adminToken,anioLectivo:'2026',etapasPermitidas:'ENTRADA',duracionMin:180};
  const crear = p => ctx.motor.crearSesionDigitacion({...base,...p});
  for (const p of [{},{grupos:[]},{gradosPermitidos:'*1',seccionesPermitidas:'A'},
    {gradosPermitidos:'2',seccionesPermitidas:'*A'},{gradosPermitidos:'9',seccionesPermitidas:'A'},
    {gradosPermitidos:'2',seccionesPermitidas:'Z'},{gradosPermitidos:'2,',seccionesPermitidas:'A'}]) {
    assert.equal(crear(p).codigo,'ALCANCE_INVALIDO');
  }
  assert.equal(crear({etapasPermitidas:'PROCESO',gradosPermitidos:'*',seccionesPermitidas:'*'}).codigo,'JORNADA_SIN_EVALUACIONES');
  assert.equal(crear({grupos:['SECUNDARIA|2|A','SECUNDARIA|2|ÚNICA']}).codigo,'GRUPOS_NO_DISPONIBLES');
  assert.equal(crear({grupos:['SECUNDARIA|2|A'],duracionMin:9}).codigo,'VIGENCIA_INVALIDA');
  assert.deepEqual([hoja.getLastRow(),auditoria.getLastRow()],anterior);

  // Primaria 2 B pasa a estar disponible, pero esta jornada solo selecciona Primaria 2 A y Secundaria 2 B.
  const evaluaciones = ctx.libro.getSheetByName('EVALUACIONES');
  evaluaciones.getRange(evaluaciones._matriz.findIndex(f=>f[0]==='EV-2026-ENT-P2-COM')+1,6).setValue('A,B');
  ctx.libro.getSheetByName('PADRON').appendRow(['EST-FICT-P2B-01','','Prueba','Simulada','PRIMARIA','2','B',1,'ACTIVO','2026','']);
  const s = crear({grupos:['PRIMARIA|2|A','SECUNDARIA|2|B']});
  assert.equal(s.ok,true);
  assert.equal(Date.parse(s.expiraEn)-Date.parse(s.creadaEn),180*60000);
  const scope = ctx.motor.validarSesionDigitacion({sesionToken:s.sesionToken});
  assert.deepEqual(scope.evaluaciones.find(e=>e.evaluacionId==='EV-2026-ENT-P2-COM').seccionesHabilitadas,['A']);
  assert.deepEqual(scope.evaluaciones.find(e=>e.evaluacionId==='EV-2026-ENT-S2-MAT').seccionesHabilitadas,['B']);
  assert.equal(ctx.motor.listarEstudiantesDigitacion({sesionToken:s.sesionToken,nivel:'PRIMARIA',grado:'2',seccion:'B'}).codigo,'ALCANCE_NO_AUTORIZADO');
  const rechazado = {sesionToken:s.sesionToken,evaluacionId:'EV-2026-ENT-P2-COM',solicitudId:'SOL-CRUCE-GRUPO',etapa:'ENTRADA',
    nivel:'PRIMARIA',grado:'2',seccion:'B',areaCodigo:'COM',estudianteId:'EST-FICT-P2B-01',respuestas:['A','A','A','A']};
  assert.equal(ctx.motor.guardarRespuestasDigitacion(rechazado).ok,false);
  assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(),1);
  assert.equal(ctx.motor.cerrarSesionDigitacion({adminToken,sesionId:s.sesionId}).ok,true);
  assert.equal(ctx.motor.guardarRespuestasDigitacion(rechazado).codigo,'SESION_CERRADA');
  const corta = crear({grupos:['SECUNDARIA|2|A'],duracionMin:10});
  assert.equal(corta.ok,true);
  ctx.avanzarTiempoMs(11*60000);
  assert.equal(ctx.motor.guardarRespuestasDigitacion({...rechazado,sesionToken:corta.sesionToken}).codigo,'SESION_EXPIRADA');
});

test('Demo ECRE: todos los grupos, etapas y áreas configuradas tienen alumnos e instrumentos utilizables', () => {
  const { crearVistaPrevia, CLAVE_DEMO } = require('../ecre/demo/serve-motor.cjs');
  const { ctx } = crearVistaPrevia();
  const { adminToken } = ctx.motor.autenticarAdmin({clave:CLAVE_DEMO});
  const menu = ctx.motor.obtenerEstadoMenu({adminToken});
  assert.equal(menu.ok,true);
  const configurados = Object.entries(menu.niveles).flatMap(([nivel, def]) =>
    def.grados.flatMap(g => g.secciones.map(s => [nivel,g.grado,s].join('|'))));
  const etapas = menu.etapas.filter(e=>e.activa!==false).map(e=>e.codigo);
  assert.deepEqual(etapas,['ENTRADA','PROCESO','SALIDA']);
  assert.equal(configurados.length,33);
  for (const etapa of etapas) {
    assert.deepEqual(new Set(menu.gruposJornada.filter(g=>g.etapa===etapa).map(g=>g.grupo)),new Set(configurados));
  }

  const crear = (grupos, etapasPermitidas='*') => ctx.motor.crearSesionDigitacion({
    adminToken,anioLectivo:menu.institucion.anioLectivo,etapasPermitidas,grupos
  });
  const jornada = crear(configurados);
  assert.equal(jornada.ok,true);
  const { sesionToken } = jornada;
  const lista = ctx.motor.validarSesionDigitacion({sesionToken});
  assert.equal(lista.ok,true);
  for (const grupo of configurados) {
    const [nivel,grado,seccion] = grupo.split('|');
    const r = ctx.motor.listarEstudiantesDigitacion({sesionToken,nivel,grado,seccion});
    const esperados=grupo==='SECUNDARIA|2|A' ? 4 : 3;
    assert.equal(r.total,esperados);
    assert.equal(new Set(r.estudiantes.map(e=>e.estudianteId)).size,esperados);
    const areas = menu.areasCatalogo.filter(a=>a.activo!==false && a.niveles.includes(nivel)).map(a=>a.codigo);
    for (const etapa of etapas) {
      const instrumentos = lista.evaluaciones.filter(e=>e.nivel===nivel && e.grado===grado &&
        e.etapa===etapa && e.seccionesHabilitadas.includes(seccion));
      assert.deepEqual(new Set(instrumentos.map(e=>e.areaCodigo)),new Set(areas));
      assert.ok(instrumentos.every(e=>e.bloques.length>0 && e.bloques.every(b=>b.cantidadPreguntas>0)));
    }
  }

  const evaluaciones = ctx.libro.getSheetByName('EVALUACIONES');
  evaluaciones._matriz.forEach((f,i)=>{
    if (f[2]==='SALIDA' && f[3]==='SECUNDARIA' && f[4]==='1') evaluaciones.getRange(i+1,12).setValue('CERRADA');
  });
  const sesiones = ctx.libro.getSheetByName('SESIONES');
  const antes = sesiones.getLastRow();
  assert.equal(crear(['SECUNDARIA|1|A'],'SALIDA').codigo,'GRUPOS_NO_DISPONIBLES');
  assert.equal(sesiones.getLastRow(),antes);
  assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(),1);
});


test('Jornada con contexto fijo y conciliación posterior de solo lectura', () => {
  const { ctx } = require('../ecre/demo/serve-motor.cjs').crearVistaPrevia();
  const { CLAVE_DEMO } = require('../ecre/demo/serve-motor.cjs');
  const { motor, libro } = ctx;
  const {adminToken} = motor.autenticarAdmin({clave:CLAVE_DEMO});
  const datos={adminToken,anioLectivo:'2026',etapasPermitidas:'SALIDA',nivelesPermitidos:'SECUNDARIA',
    areaCodigo:'COM',bloqueId:'ESC',grupos:['SECUNDARIA|1|A','SECUNDARIA|2|B'],duracionMin:10};
  const def=motor.obtenerEstadoMenu({adminToken}).instrumentosJornada.filter(i=>i.etapa==='SALIDA' && i.nivel==='SECUNDARIA' && i.areaCodigo==='COM');
  assert.ok(def.some(i=>i.bloqueId==='LEC' && i.preguntas===18));
  assert.ok(def.some(i=>i.bloqueId==='ESC' && i.preguntas===7));
  const sesiones=libro.getSheetByName('SESIONES');
  const previo=sesiones.getLastRow();
  for (const alternativo of [{bloqueId:undefined},{bloqueId:'INEXISTENTE'},{nivelesPermitidos:'*'},{grupos:['SECUNDARIA|9|A']}]) {
    assert.equal(motor.crearSesionDigitacion({...datos,...alternativo},true).ok,false);
    assert.equal(sesiones.getLastRow(),previo);
  }
  const jornada=motor.crearSesionDigitacion(datos);
  assert.equal(jornada.ok,true);
  const cat=motor.validarSesionDigitacion(jornada);
  assert.deepEqual(cat.sesion.contextoFijo,{etapa:'SALIDA',nivel:'SECUNDARIA',areaCodigo:'COM',bloqueId:'ESC'});
  assert.deepEqual(cat.evaluaciones.map(ev=>[ev.grado,ev.seccionesHabilitadas,ev.bloques.map(b=>b.bloqueId)]),
    [['1',['A'],['ESC']],['2',['B'],['ESC']]]);
  const ev=cat.evaluaciones[0], bloque=ev.bloques[0];
  const {estudiantes:[est]}=motor.listarEstudiantesDigitacion({...jornada,nivel:ev.nivel,grado:'1',seccion:'A'});
  const envio={sesionToken:jornada.sesionToken,solicitudId:'SOL-FIJO-001',anioLectivo:'2026',
    evaluacionId:ev.evaluacionId,etapa:ev.etapa,nivel:ev.nivel,grado:ev.grado,seccion:'A',areaCodigo:ev.areaCodigo,
    bloqueId:bloque.bloqueId,bloqueVersion:bloque.version,bloqueRevision:bloque.revision,estudianteId:est.estudianteId,
    estacion:'PC-40',respuestas:Array(bloque.cantidadPreguntas).fill(bloque.alternativas[0])};
  const hoja=libro.getSheetByName('RESPUESTAS');
  for (const alternativo of [
    {anioLectivo:'2027'},{etapa:'PROCESO'},{nivel:'PRIMARIA'},{areaCodigo:'MAT'},
    {grado:'2'},{seccion:'B'},{bloqueId:'LEC'},{bloqueRevision:'otra'},{bloqueVersion:'99'},{estacion:'PC-41'}
  ]) assert.equal(motor.guardarRespuestasDigitacion({...envio,...alternativo}).ok,false);
  assert.equal(hoja.getLastRow(),1);
  const ref={adminToken,sesionId:jornada.sesionId,solicitudId:envio.solicitudId};
  assert.equal(motor.conciliarEnvio(ref).codigo,'JORNADA_ABIERTA');
  const confirmacion=motor.guardarRespuestasDigitacion(envio);
  assert.equal(confirmacion.ok,true);
  assert.equal(motor.guardarRespuestasDigitacion(envio).registroId,confirmacion.registroId);
  const corta=motor.crearSesionDigitacion(datos);
  assert.equal(motor.cerrarSesionDigitacion(ref).ok,true);
  assert.equal(motor.guardarRespuestasDigitacion(envio).codigo,'SESION_CERRADA');
  ctx.avanzarTiempoMs(11*60000);
  const contar=name=>libro.getSheetByName(name).getLastRow();
  const antes=[contar('RESPUESTAS'),contar('SESIONES'),contar('AUDITORIA')];
  assert.equal(motor.conciliarEnvio({...ref,adminToken:'invalid'}).ok,false);
  assert.equal(motor.conciliarEnvio({...ref,sesionId:corta.sesionId}).codigo,'REVISION_REQUERIDA');
  assert.equal(motor.conciliarEnvio({...ref,sesionId:corta.sesionId,solicitudId:'SOL-NO-EXISTE'}).encontrado,false);
  assert.deepEqual(motor.conciliarEnvio(ref),{ok:true,encontrado:true,estado:'REGISTRADO',
    registroId:confirmacion.registroId,fechaHoraServidor:confirmacion.fechaHoraServidor});
  assert.deepEqual([contar('RESPUESTAS'),contar('SESIONES'),contar('AUDITORIA')],antes);
});


test('Jornada de otro año conserva su enlace y cierre sin cambiar el año institucional', () => {
  const {ctx}=require('../ecre/demo/serve-motor.cjs').crearVistaPrevia();
  const {motor,libro}=ctx;
  const {adminToken}=motor.autenticarAdmin({clave:'DEMO-ECRE-22375'});
  const leer=()=>motor.obtenerEstadoMenu({adminToken});
  const instrumento=motor.motorEvaluaciones({adminToken,accion:'leer'}).instrumentos.find(i=>i.id==='EV-2026-SAL-S2-COM');
  assert.equal(motor.motorEvaluaciones({adminToken,accion:'crear',instrumento:{...instrumento,anio:'2027'},
    motivo:'Instrumento ficticio para un nuevo año'}).ok,true);
  libro.getSheetByName('PADRON').appendRow(['EST-FUTURO-001','','Estudiante','Ficticio','SECUNDARIA','2','A',1,'ACTIVO','2027','']);
  assert.ok(leer().instrumentosJornada.some(i=>i.anioLectivo==='2027' && i.etapa==='SALIDA' &&
    i.grado==='2' && i.bloqueId==='ESC' && i.secciones.join(',')==='A'));
  const j=motor.crearSesionDigitacion({adminToken,anioLectivo:'2027',etapasPermitidas:'SALIDA',nivelesPermitidos:'SECUNDARIA',
    areaCodigo:'COM',bloqueId:'ESC',grupos:['SECUNDARIA|2|A']},true);
  assert.equal(j.ok,true);
  const menu=leer();
  assert.equal(menu.institucion.anioLectivo,'2026');
  assert.equal(menu.sesionesActivas.find(s=>s.sesionId===j.sesionId).anioLectivo,'2027');
  assert.equal(menu.totales.sesionesAbiertas,1);
  assert.equal(motor.cerrarSesionDigitacion({adminToken,sesionId:j.sesionId}).ok,true);
  assert.equal(leer().sesionesActivas.some(s=>s.sesionId===j.sesionId),false);
});

test('Respuesta perdida seguida de cierre conserva la referencia PIP y no confirma ni reenvía', async () => {
  const ctx=crearEntornoAppsScriptSintetico({ahoraInicialMs:Date.now()});
  const {adminToken,sesionToken,sesionId}=sembrarBaseFicticiaCompleta(ctx);
  let solicitudId, intentos=0;
  const motor={...ctx.motor, guardarRespuestasDigitacion(payload) {
    intentos++;
    solicitudId=payload.solicitudId;
    assert.equal(ctx.motor.guardarRespuestasDigitacion(payload).ok,true);
    assert.equal(ctx.motor.cerrarSesionDigitacion({adminToken,sesionId}).ok,true);
    return {ok:false,retryable:true,codigo:'ERROR_ALMACENAMIENTO'};
  }};
  const memSession=new Map();
  const ui=montarDomHtml('ecre/apps-script/Digitacion.html',{motor,hash:`#sesion=${sesionToken}&etapa=ENTRADA`,memSession});
  const el=id=>ui.documento.getElementById(id);
  await ui.estabilizar();
  for (const [id,value] of [['selNivel','SECUNDARIA'],['selArea','MAT'],['selEstudiante','EST-FICT-S2A-01']]) {
    el(id).value=value; el(id).dispatchEvent({type:'change'}); await ui.estabilizar();
  }
  for (const tecla of ['a','b','c','d',' ']) ui.documento.dispatchKeydown(tecla);
  el('btnRevisarEnviar').click();
  el('btnConfirmarGuardar').click();
  for(let i=0;i<70 && el('btnConfirmarGuardar').disabled;i++) await new Promise(resolve=>setTimeout(resolve,30));
  assert.equal(intentos,1);
  assert.equal(el('zonaExito').classList.contains('hidden'),true);
  assert.equal(el('historialLista').children.length,0);
  assert.equal(el('btnRecuperarEnvio').classList.contains('hidden'),true);
  const ref=JSON.parse(memSession.get('ecre_conciliacion_v1:'+sesionId+':'+solicitudId));
  assert.deepEqual(Object.keys(ref).sort(),['expiraMs','sesionId','solicitudId']);
  assert.equal(ref.solicitudId,solicitudId);
  assert.equal(ctx.motor.conciliarEnvio({...ref,adminToken}).encontrado,true);
  const recargada=montarDomHtml('ecre/apps-script/Digitacion.html',{motor,hash:`#sesion=${sesionToken}&etapa=ENTRADA`,memSession});
  await recargada.estabilizar();
  assert.ok(recargada.documento.getElementById('textoRecuperacionRed').textContent.includes(solicitudId));
  assert.equal(intentos,1);
});
