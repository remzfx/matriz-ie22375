/* ECRE 1.0 — Backend independiente Google Apps Script · I.E. N.° 22375 Santa Rosa
 * Envíos completos e idempotentes; la capacidad real depende del despliegue. */
'use strict';

var ECRE_ESQUEMA_ = {
  VERSION: '1.3.0',
  LIBRO_SUGERIDO: 'ECRE_IE22375',
  HOJAS: {
    CONFIGURACION: [
      'CLAVE', 'VALOR', 'TIPO', 'DESCRIPCION', 'ACTUALIZADO_EN', 'ACTUALIZADO_POR'
    ],
    PADRON: [
      'ESTUDIANTE_ID', 'CODIGO_ESTUDIANTE', 'APELLIDOS', 'NOMBRES',
      'NIVEL', 'GRADO', 'SECCION', 'ORDEN', 'ESTADO', 'ANIO_LECTIVO', 'ACTUALIZADO_EN'
    ],
    EVALUACIONES: [
      'EVALUACION_ID', 'ANIO_LECTIVO', 'ETAPA', 'NIVEL', 'GRADO',
      'SECCIONES_HABILITADAS', 'AREA_CODIGO', 'AREA_NOMBRE',
      'CANTIDAD_PREGUNTAS', 'ALTERNATIVAS', 'PERMITE_BLANCO',
      'ESTADO', 'DESCRIPCION', 'ACTUALIZADO_EN', 'INSTRUMENTO_JSON', 'REEMPLAZA_ID'
    ],
    BLOQUES: ['BLOQUE_ID','EVALUACION_ID','CODIGO_BLOQUE','NOMBRE_BLOQUE','ORDEN','CANTIDAD_PREGUNTAS','ALTERNATIVAS','PERMITE_BLANCO','OBLIGATORIO','ESTADO','VERSION','ACTUALIZADO_EN'],
    RESPUESTAS: [
      'REGISTRO_ID', 'SOLICITUD_ID', 'EVALUACION_ID', 'ANIO_LECTIVO',
      'ETAPA', 'NIVEL', 'GRADO', 'SECCION', 'AREA_CODIGO', 'AREA_NOMBRE',
      'ESTUDIANTE_ID', 'ESTUDIANTE_NOMBRE', 'CANTIDAD_PREGUNTAS',
      'CONTEO_MARCADAS', 'CONTEO_BLANCO', 'RESPUESTAS_CADENA', 'RESPUESTAS_JSON',
      'SESION_ID', 'ESTACION', 'FECHA_HORA_SERVIDOR', 'INTEGRIDAD_SHA256', 'ESTADO_REGISTRO', 'BLOQUE_ID', 'BLOQUE_VERSION', 'BLOQUE_CONFIG_JSON'
    ],
    SESIONES: [
      'SESION_ID', 'TOKEN_HASH', 'CODIGO_PREFIJO', 'ANIO_LECTIVO',
      'ETAPAS_PERMITIDAS', 'NIVELES_PERMITIDOS', 'GRADOS_PERMITIDOS',
      'SECCIONES_PERMITIDAS', 'EVALUACIONES_PERMITIDAS', 'DESCRIPCION_AULA',
      'ESTADO', 'CREADA_EN', 'EXPIRA_EN', 'CREADA_POR', 'CERRADA_EN', 'INSTRUMENTOS_AUTORIZADOS'
    ],
    AUDITORIA: [
      'EVENTO_ID', 'FECHA_HORA_SERVIDOR', 'TIPO_EVENTO', 'ACTOR_TIPO',
      'SESION_ID', 'ESTACION', 'EVALUACION_ID', 'ESTUDIANTE_ID',
      'SOLICITUD_ID', 'RESULTADO', 'CODIGO', 'DETALLE'
    ]
  }
};

function ecreConfigPorDefecto_(anio) {
  return [
    ['ESQUEMA_VERSION', ECRE_ESQUEMA_.VERSION, 'TEXTO', 'Versión del esquema ECRE', '', 'SISTEMA'],
    ['INSTITUCION_NOMBRE', 'I.E. N.° 22375 — Santa Rosa', 'TEXTO', 'Nombre oficial de la institución', '', 'SISTEMA'],
    ['INSTITUCION_LUGAR', 'San José de los Molinos — Ica', 'TEXTO', 'Ubicación institucional', '', 'SISTEMA'],
    ['SISTEMA_TITULO', 'ECRE', 'TEXTO', 'Sigla del módulo', '', 'SISTEMA'],
    ['SISTEMA_SUBTITULO', 'Evaluación Censal Regional de Estudiantes', 'TEXTO', 'Denominación completa', '', 'SISTEMA'],
    ['ANIO_LECTIVO', String(anio), 'NUMERO', 'Año académico activo configurable', '', 'SISTEMA'],
    ['SESION_DURACION_MIN', '120', 'NUMERO', 'Vigencia por defecto (minutos) de sesiones de digitación', '', 'SISTEMA'],
    ['ALTERNATIVAS_DEFECTO', JSON.stringify(['A', 'B', 'C', 'D']), 'JSON', 'Alternativas por defecto por pregunta', '', 'SISTEMA'],
    ['ETAPAS_HABILITADAS', JSON.stringify([
      { codigo: 'ENTRADA', nombre: 'Entrada', subtitulo: 'Diagnóstica', activa: true },
      { codigo: 'PROCESO', nombre: 'Proceso', subtitulo: 'Seguimiento', activa: true },
      { codigo: 'SALIDA', nombre: 'Salida', subtitulo: 'Evaluación final', activa: true }
    ]), 'JSON', 'Etapas configurables ECRE', '', 'SISTEMA'],
    ['NIVELES_ESTRUCTURA', JSON.stringify({
      PRIMARIA: {
        nombre: 'Primaria',
        grados: [
          { grado: '1', etiqueta: '1.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '2', etiqueta: '2.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '3', etiqueta: '3.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '4', etiqueta: '4.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '5', etiqueta: '5.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '6', etiqueta: '6.° grado', secciones: ['A', 'B', 'ÚNICA'] }
        ]
      },
      SECUNDARIA: {
        nombre: 'Secundaria',
        grados: [
          { grado: '1', etiqueta: '1.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '2', etiqueta: '2.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '3', etiqueta: '3.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '4', etiqueta: '4.° grado', secciones: ['A', 'B', 'ÚNICA'] },
          { grado: '5', etiqueta: '5.° grado', secciones: ['A', 'B', 'ÚNICA'] }
        ]
      }
    }), 'JSON', 'Estructura configurable de niveles, grados y secciones', '', 'SISTEMA'],
    ['PLANTILLAS_INSTRUMENTOS', JSON.stringify({
      COM: [['LEC','Lectura',18], ['ESC','Escritura',7]],
      MAT: [['C1','Cuadernillo 1',21], ['C2','Cuadernillo 2',21]],
      DPCC: [['GENERAL','General',30]], CCSS: [['GENERAL','General',30]],
      ING: [['GENERAL','General',30]], CYT: [['GENERAL','General',30]]
    }), 'JSON', 'Plantillas iniciales editables de instrumentos', '', 'SISTEMA'],
    ['AREAS_CATALOGO', JSON.stringify([
      { codigo: 'MAT', nombre: 'Matemática', niveles: ['PRIMARIA', 'SECUNDARIA'] },
      { codigo: 'COM', nombre: 'Comunicación', niveles: ['PRIMARIA', 'SECUNDARIA'] },
      { codigo: 'DPCC', nombre: 'DPCC', niveles: ['SECUNDARIA'] },
      { codigo: 'CCSS', nombre: 'Ciencias Sociales', niveles: ['PRIMARIA', 'SECUNDARIA'] },
      { codigo: 'ING', nombre: 'Inglés', niveles: ['SECUNDARIA'] },
      { codigo: 'CYT', nombre: 'Ciencia y Tecnología', niveles: ['PRIMARIA', 'SECUNDARIA'] }
    ]), 'JSON', 'Catálogo configurable de áreas participantes', '', 'SISTEMA']
  ];
}

function crearMotorEcre_(customEnv) {
  /* Timeout acotado en LockService (4.5 s) para no retener los 30 slots simultáneos de Apps Script */
  var LOCK_WAIT_GUARDADO_MS = customEnv && Number(customEnv.lockWaitMs) > 0 ? Number(customEnv.lockWaitMs) : 4500;
  var LOCK_WAIT_ADMIN_MS = 10000;
  var CACHE_KEY_CATALOGO = 'ecre_v1_catalogo';

  function env_() {
    if (customEnv) return customEnv;
    return {
      SpreadsheetApp: SpreadsheetApp,
      LockService: LockService,
      PropertiesService: PropertiesService,
      CacheService: typeof CacheService !== 'undefined' ? CacheService : null,
      HtmlService: HtmlService,
      Session: Session,
      Utilities: Utilities,
      now: function () { return new Date(); }
    };
  }

  function ahora_() {
    var e = env_();
    return e.now ? e.now() : new Date();
  }

  function isoServidor_(d) {
    var fecha = d || ahora_();
    var e = env_();
    if (e.Utilities && typeof e.Utilities.formatDate === 'function') {
      try {
        return e.Utilities.formatDate(fecha, 'America/Lima', "yyyy-MM-dd'T'HH:mm:ssXXX");
      } catch (_) {}
    }
    return fecha.toISOString();
  }

  function textoLimpio_(v, maxLen) {
    var s = String(v == null ? '' : v).trim();
    return maxLen && s.length > maxLen ? s.slice(0, maxLen) : s;
  }

  function claveNorm_(v) {
    return textoLimpio_(v, 120).toUpperCase();
  }

  function seccionNorm_(v) {
    var s = textoLimpio_(v, 40).toUpperCase();
    return (s === 'UNICA' || s === 'ÚNICA') ? 'ÚNICA' : s;
  }

  function sha256Hex_(texto) {
    var e = env_();
    var bytes = e.Utilities.computeDigest(
      e.Utilities.DigestAlgorithm.SHA_256,
      String(texto),
      e.Utilities.Charset.UTF_8
    );
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
      hex += ('0' + b.toString(16)).slice(-2);
    }
    return hex;
  }

  function uuidCorto_(prefijo) {
    var e = env_();
    var raw = e.Utilities && typeof e.Utilities.getUuid === 'function'
      ? e.Utilities.getUuid().replace(/-/g, '')
      : (Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2));
    return (prefijo ? prefijo + '-' : '') + raw.slice(0, 12).toUpperCase();
  }

  function props_() {
    return env_().PropertiesService.getScriptProperties();
  }

  /* Caché rápida de servidor (CacheService) para minimizar lecturas repetidas a Google Sheets */
  function scriptCache_() {
    try {
      var cs = env_().CacheService;
      return cs && typeof cs.getScriptCache === 'function' ? cs.getScriptCache() : null;
    } catch (_) {
      return null;
    }
  }

  function cacheGetJson_(clave) {
    var c = scriptCache_();
    if (!c) return null;
    try {
      var raw = c.get(clave);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function cachePutJson_(clave, valor, ttlSeg) {
    var c = scriptCache_();
    if (!c) return;
    try {
      var str = JSON.stringify(valor);
      if (str.length < 95000) c.put(clave, str, ttlSeg || 120);
    } catch (_) {}
  }

  function cacheRemove_(claves) {
    var c = scriptCache_();
    if (!c) return;
    try {
      if (Array.isArray(claves)) {
        if (typeof c.removeAll === 'function') c.removeAll(claves);
        else claves.forEach(function (k) { c.remove(k); });
      } else if (claves) {
        c.remove(String(claves));
      }
    } catch (_) {}
  }

  function claveCacheSolicitud_(solicitudId) {
    return 'ecre_mb_sol_' + sha256Hex_(solicitudId).slice(0, 32);
  }

  function claveCacheDuplicado_(evaluacionId, estudianteId) {
    return 'ecre_dup_' + sha256Hex_(evaluacionId + '|' + estudianteId).slice(0, 32);
  }

  function claveCacheAula_(anio, nivel, grado, seccion) {
    return 'ecre_aula_' + [anio, nivel, grado, seccion].join('_');
  }

  function abrirLibro_() {
    var e = env_();
    var p = props_();
    var id = p ? textoLimpio_(p.getProperty('ECRE_SPREADSHEET_ID'), 120) : '';
    var ss = id ? e.SpreadsheetApp.openById(id) : e.SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      var err = new Error('No se encontró el libro ECRE. Configure ECRE_SPREADSHEET_ID en Propiedades del script o vincule el proyecto a la hoja.');
      err.code = 'LIBRO_NO_CONFIGURADO';
      throw err;
    }
    return ss;
  }

  function leerTabla_(sh) {
    if (!sh || sh.getLastRow() < 1 || sh.getLastColumn() < 1) return { headers: [], rows: [] };
    var values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
    var headers = values[0].map(function (h) { return claveNorm_(h); });
    var rows = [];
    for (var r = 1; r < values.length; r++) {
      var fila = values[r];
      var vacia = true;
      var obj = { _rowNumber: r + 1 };
      for (var c = 0; c < headers.length; c++) {
        var val = fila[c];
        if (val !== '' && val != null) vacia = false;
        if (headers[c]) obj[headers[c]] = val;
      }
      if (!vacia) rows.push(obj);
    }
    return { headers: headers, rows: rows };
  }

  function auditar_(ss, datos) {
    try {
      var libro = ss || abrirLibro_();
      var sh = libro.getSheetByName('AUDITORIA');
      if (!sh) return;
      sh.appendRow([
        uuidCorto_('EVT'),
        isoServidor_(),
        claveNorm_(datos.tipo || 'EVENTO'),
        claveNorm_(datos.actor || 'SISTEMA'),
        textoLimpio_(datos.sesionId, 60),
        textoLimpio_(datos.estacion, 40),
        textoLimpio_(datos.evaluacionId, 80),
        textoLimpio_(datos.estudianteId, 80),
        textoLimpio_(datos.solicitudId, 80),
        claveNorm_(datos.resultado || 'OK'),
        claveNorm_(datos.codigo || 'OK'),
        textoLimpio_(datos.detalle, 300)
      ]);
    } catch (_) {}
  }

  /* Inicialización idempotente: nunca borra filas ni duplica encabezados. */
  function inicializarEsquemaInterno_(ss, actor) {
    var ts = isoServidor_();
    var hojasCreadas = [];
    var hojasVerificadas = [];
    var columnasAgregadas = [];
    var nombresHojas = Object.keys(ECRE_ESQUEMA_.HOJAS);

    for (var i = 0; i < nombresHojas.length; i++) {
      var nombre = nombresHojas[i];
      var esperadas = ECRE_ESQUEMA_.HOJAS[nombre];
      var sh = ss.getSheetByName(nombre);
      if (!sh) {
        sh = ss.insertSheet(nombre);
        sh.getRange(1, 1, 1, esperadas.length).setValues([esperadas]);
        sh.getRange(1, 1, 1, esperadas.length).setFontWeight('bold');
        sh.setFrozenRows(1);
        hojasCreadas.push(nombre);
        continue;
      }
      if (sh.getLastRow() === 0 || sh.getLastColumn() === 0) {
        sh.getRange(1, 1, 1, esperadas.length).setValues([esperadas]);
        sh.getRange(1, 1, 1, esperadas.length).setFontWeight('bold');
        sh.setFrozenRows(1);
        hojasVerificadas.push(nombre);
        continue;
      }
      var actuales = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(claveNorm_);
      var ultimoNoVacio = 0;
      for (var u = 0; u < actuales.length; u++) {
        if (actuales[u]) ultimoNoVacio = u + 1;
      }
      var faltantes = [];
      for (var k = 0; k < esperadas.length; k++) {
        if (actuales.indexOf(esperadas[k]) === -1) faltantes.push(esperadas[k]);
      }
      if (faltantes.length > 0) {
        var colInicio = ultimoNoVacio + 1;
        sh.getRange(1, colInicio, 1, faltantes.length).setValues([faltantes]);
        sh.getRange(1, colInicio, 1, faltantes.length).setFontWeight('bold');
        columnasAgregadas.push(nombre + ':' + faltantes.join(','));
      }
      sh.setFrozenRows(1);
      hojasVerificadas.push(nombre);
    }

    var shCfg = ss.getSheetByName('CONFIGURACION');
    var tablaCfg = leerTabla_(shCfg);
    var existentes = {};
    for (var r = 0; r < tablaCfg.rows.length; r++) {
      existentes[claveNorm_(tablaCfg.rows[r].CLAVE)] = true;
    }
    var anioInicial = ahora_().getFullYear();
    var porDefecto = ecreConfigPorDefecto_(anioInicial);
    var clavesInsertadas = 0;
    for (var d = 0; d < porDefecto.length; d++) {
      var item = porDefecto[d];
      if (!existentes[claveNorm_(item[0])]) {
        shCfg.appendRow([item[0], item[1], item[2], item[3], ts, actor || 'SISTEMA']);
        clavesInsertadas++;
      }
    }

    var versionAnterior = tablaCfg.rows.find(function(r){return r.CLAVE === 'ESQUEMA_VERSION';});
    if (versionAnterior && ['1.0.0','1.1.0','1.2.0'].indexOf(String(versionAnterior.VALOR)) >= 0)
      shCfg.getRange(versionAnterior._rowNumber,tablaCfg.headers.indexOf('VALOR')+1).setValue(ECRE_ESQUEMA_.VERSION);
    cacheRemove_(CACHE_KEY_CATALOGO);
    if (typeof env_().SpreadsheetApp.flush === 'function') env_().SpreadsheetApp.flush();
    auditar_(ss, {
      tipo: 'ESQUEMA_INICIALIZADO',
      actor: actor || 'ADMIN',
      resultado: 'OK',
      codigo: 'ESQUEMA_OK',
      detalle: 'Creadas=' + hojasCreadas.length + ';Verificadas=' + hojasVerificadas.length + ';ClavesNuevas=' + clavesInsertadas
    });

    return {
      ok: true,
      esquemaVersion: ECRE_ESQUEMA_.VERSION,
      hojasCreadas: hojasCreadas,
      hojasVerificadas: hojasVerificadas,
      columnasAgregadas: columnasAgregadas,
      clavesInsertadas: clavesInsertadas,
      fechaHoraServidor: ts
    };
  }

  function exigirEsquemaListo_(ss) {
    var requeridas = Object.keys(ECRE_ESQUEMA_.HOJAS);
    for (var i = 0; i < requeridas.length; i++) {
      var sh = ss.getSheetByName(requeridas[i]);
      if (!sh || sh.getLastRow() < 1) {
        var err = new Error('La base ECRE aún no ha sido inicializada por el administrador.');
        err.code = 'BASE_NO_INICIALIZADA';
        throw err;
      }
    }
  }

  function leerMapaConfig_(ss) {
    var sh = ss.getSheetByName('CONFIGURACION');
    var t = leerTabla_(sh);
    var out = {};
    for (var i = 0; i < t.rows.length; i++) {
      var k = claveNorm_(t.rows[i].CLAVE);
      if (k) out[k] = t.rows[i].VALOR;
    }
    return out;
  }

  function parseJsonSeguro_(raw, fallback) {
    try { return raw ? JSON.parse(String(raw)) : fallback; } catch (_) { return fallback; }
  }

  /* Catálogo cacheado (CONFIGURACION + EVALUACIONES) para evitar lecturas por envío */
  function obtenerCatalogoOptimizado_(ssOpt, forzarRefresco) {
    if (!forzarRefresco) {
      var enCache = cacheGetJson_(CACHE_KEY_CATALOGO);
      if (enCache && enCache.cfg && Array.isArray(enCache.evaluaciones)) return enCache;
    }
    var ss = ssOpt || abrirLibro_();
    exigirEsquemaListo_(ss);
    var cfg = leerMapaConfig_(ss);
    var tablaEval = leerTabla_(ss.getSheetByName('EVALUACIONES'));
    var evaluaciones = tablaEval.rows.map(function (ev) {
      return {
        EVALUACION_ID: String(ev.EVALUACION_ID || '').trim(),
        ANIO_LECTIVO: String(ev.ANIO_LECTIVO || '').trim(),
        ETAPA: claveNorm_(ev.ETAPA),
        NIVEL: claveNorm_(ev.NIVEL),
        GRADO: String(ev.GRADO || '').trim(),
        SECCIONES_HABILITADAS: String(ev.SECCIONES_HABILITADAS || '*'),
        AREA_CODIGO: claveNorm_(ev.AREA_CODIGO),
        AREA_NOMBRE: textoLimpio_(ev.AREA_NOMBRE, 80),
        CANTIDAD_PREGUNTAS: parseInt(ev.CANTIDAD_PREGUNTAS, 10) || 0,
        ALTERNATIVAS: String(ev.ALTERNATIVAS || 'A,B,C,D'),
        PERMITE_BLANCO: claveNorm_(ev.PERMITE_BLANCO || 'SI'),
        INSTRUMENTO_JSON: String(ev.INSTRUMENTO_JSON || ''),
        REEMPLAZA_ID: String(ev.REEMPLAZA_ID || ''),
        ESTADO: claveNorm_(ev.ESTADO)
      };
    });
    var paquete = { cfg: cfg, evaluaciones: evaluaciones };
    cachePutJson_(CACHE_KEY_CATALOGO, paquete, 180);
    return paquete;
  }

  /* Padrón cacheado por aula autorizada para reutilizar la lectura durante la digitación simultánea */
  function obtenerEstudiantesAulaOptimizados_(ssOpt, anio, nivel, grado, seccion, forzarRefresco) {
    var claveAula = claveCacheAula_(anio, nivel, grado, seccion);
    if (!forzarRefresco) {
      var cacheAula = cacheGetJson_(claveAula);
      if (Array.isArray(cacheAula)) return cacheAula;
    }
    var ss = ssOpt || abrirLibro_();
    exigirEsquemaListo_(ss);
    var shPad = ss.getSheetByName('PADRON');
    var lastRow = shPad.getLastRow();
    var estudiantes = [];
    if (lastRow >= 2) {
      var vals = shPad.getRange(2, 1, lastRow - 1, 10).getValues();
      for (var i = 0; i < vals.length; i++) {
        var st = vals[i];
        var estEstado = claveNorm_(st[8] || 'ACTIVO');
        if (estEstado !== 'ACTIVO' && estEstado !== 'MATRICULADO') continue;
        if (String(st[9]).trim() !== String(anio).trim()) continue;
        if (claveNorm_(st[4]) !== nivel) continue;
        if (String(st[5]).trim() !== grado) continue;
        if (seccionNorm_(st[6]) !== seccion) continue;

        var idEst = textoLimpio_(st[0], 80);
        var apellidos = textoLimpio_(st[2], 120);
        var nombres = textoLimpio_(st[3], 120);
        if (!idEst || (!apellidos && !nombres)) continue;
        estudiantes.push({
          estudianteId: idEst,
          apellidos: apellidos,
          nombres: nombres,
          nombreCompleto: apellidos && nombres ? (apellidos + ', ' + nombres) : (apellidos || nombres),
          orden: Number(st[7]) > 0 ? Number(st[7]) : 9999
        });
      }
    }
    estudiantes.sort(function (a, b) {
      if (a.orden !== b.orden) return a.orden - b.orden;
      return a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');
    });
    cachePutJson_(claveAula, estudiantes, 180);
    return estudiantes;
  }

  /* Seguridad administrativa: separación estricta respecto de Digitación. */
  function secretoAdmin_() {
    var p = props_();
    var sec = p.getProperty('ECRE_ADMIN_SECRET');
    if (!sec) {
      sec = uuidCorto_('SEC') + uuidCorto_('K');
      p.setProperty('ECRE_ADMIN_SECRET', sec);
    }
    return sec;
  }

  function emitirTokenAdmin_(actor) {
    var exp = ahora_().getTime() + 4 * 60 * 60 * 1000;
    var cuerpo = JSON.stringify({ rol: 'ADMIN_ECRE', actor: actor || 'ADMIN', exp: exp });
    var b64 = env_().Utilities.base64EncodeWebSafe(cuerpo);
    var firma = sha256Hex_(b64 + '.' + secretoAdmin_());
    return { token: b64 + '.' + firma, expiraEn: isoServidor_(new Date(exp)) };
  }

  function verificarAdmin_(adminToken) {
    var p = props_();
    var tok = textoLimpio_(adminToken, 600);
    if (tok && tok.indexOf('.') > 0) {
      var partes = tok.split('.');
      if (partes.length === 2) {
        var esperada = sha256Hex_(partes[0] + '.' + secretoAdmin_());
        if (esperada === partes[1]) {
          try {
            var bytes = env_().Utilities.base64DecodeWebSafe(partes[0]);
            var json = env_().Utilities.newBlob(bytes).getDataAsString();
            var claims = JSON.parse(json);
            if (claims && claims.rol === 'ADMIN_ECRE' && Number(claims.exp) > ahora_().getTime()) {
              return { ok: true, actor: claims.actor || 'ADMIN' };
            }
          } catch (_) {}
        }
      }
    }
    try {
      var s = env_().Session;
      var activo = s && s.getActiveUser ? textoLimpio_(s.getActiveUser().getEmail(), 120).toLowerCase() : '';
      var permitidos = textoLimpio_(p.getProperty('ECRE_ADMIN_EMAILS'), 500).toLowerCase()
        .split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      if (activo && permitidos.indexOf(activo) !== -1) {
        return { ok: true, actor: activo };
      }
    } catch (_) {}
    return { ok: false };
  }

  function exigirAdmin_(payload) {
    var token = payload && typeof payload === 'object' ? payload.adminToken : '';
    var ver = verificarAdmin_(token);
    if (!ver.ok) {
      var err = new Error('Acceso administrativo no autorizado o sesión administrativa vencida.');
      err.code = 'ADMIN_NO_AUTORIZADO';
      throw err;
    }
    return ver;
  }

  function autenticarAdmin_(payload) {
    var clave = payload && typeof payload === 'object' ? String(payload.clave || '') : '';
    var p = props_();
    var hashGuardado = textoLimpio_(p.getProperty('ECRE_ADMIN_CLAVE_HASH'), 128);
    var salt = textoLimpio_(p.getProperty('ECRE_ADMIN_SALT'), 64);

    if (!hashGuardado) {
      var verCuenta = verificarAdmin_('');
      if (verCuenta.ok) {
        var emitidoCuenta = emitirTokenAdmin_(verCuenta.actor);
        return { ok: true, adminToken: emitidoCuenta.token, expiraEn: emitidoCuenta.expiraEn, modo: 'CUENTA_GOOGLE' };
      }
      return {
        ok: false,
        codigo: 'ADMIN_NO_CONFIGURADO',
        mensaje: 'Configure primero ECRE_ADMIN_CLAVE_HASH o ECRE_ADMIN_EMAILS en las Propiedades del script (ver guía de instalación).'
      };
    }

    if (!clave || clave.length > 200) {
      return { ok: false, codigo: 'CREDENCIAL_INVALIDA', mensaje: 'Ingrese la clave administrativa ECRE.' };
    }
    var candidato = sha256Hex_(salt + ':' + clave);
    if (candidato !== hashGuardado) {
      return { ok: false, codigo: 'CREDENCIAL_INVALIDA', mensaje: 'Clave administrativa incorrecta.' };
    }
    var emitido = emitirTokenAdmin_('ADMIN_CLAVE');
    return { ok: true, adminToken: emitido.token, expiraEn: emitido.expiraEn, modo: 'CLAVE_ADMIN' };
  }

  function listaAlcance_(valor) {
    var limpio = textoLimpio_(valor, 800);
    if (!limpio || limpio === '*') return ['*'];
    return limpio.split(',').map(function (x) {
      var item = textoLimpio_(x, 120).toUpperCase();
      return (item === 'UNICA' || item === 'ÚNICA') ? 'ÚNICA' : item;
    }).filter(Boolean);
  }

  function permiteEnLista_(lista, valorNorm) {
    if (!lista || lista.length === 0 || lista.indexOf('*') !== -1) return true;
    return lista.indexOf(valorNorm) !== -1;
  }

  function bloquesPara_(ev, filas) {
    if (ev.INSTRUMENTO_JSON) {
      var instrumento = JSON.parse(ev.INSTRUMENTO_JSON);
      var revision = sha256Hex_(String(ev.INSTRUMENTO_JSON));
      return instrumento.bloques.filter(function (b) { return b.activo; }).map(function(b, i) {
        var bloque = {bloqueId:b.id,nombre:b.nombre,codigo:b.id,orden:i+1,version:String(instrumento.version),
          cantidadPreguntas:b.preguntas,alternativas:b.alternativas,permiteBlanco:b.blanco,obligatorio:b.obligatorio,
          revisionInstrumento:revision};
        bloque.revision = sha256Hex_(JSON.stringify(bloque));
        return bloque;
      });
    }
    var propios = filas.filter(function(f){return String(f.EVALUACION_ID) === String(ev.EVALUACION_ID);});
    var legacy = propios.length === 0;
    if (legacy) propios = [Object.assign({},ev,{BLOQUE_ID:'GENERAL',CODIGO_BLOQUE:'GENERAL',NOMBRE_BLOQUE:'General',ORDEN:1,OBLIGATORIO:'SI',VERSION:'1',ESTADO:'HABILITADO'})];
    var ids = new Set();
    return propios.filter(function(f){return ['ACTIVO','HABILITADO','HABILITADA'].indexOf(claveNorm_(f.ESTADO)) >= 0;}).map(function(f){
      var id = String(f.BLOQUE_ID || '').trim(), cant = Number(f.CANTIDAD_PREGUNTAS);
      var raw=String(f.ALTERNATIVAS || (legacy?'A,B,C,D':'')).trim();
      var alts=raw.startsWith('[')?JSON.parse(raw):raw.split(',');
      if (!Array.isArray(alts) || alts.some(function(v){return typeof v!=='string' || !v.trim() || v.length>120;})) throw Error('Alternativas inválidas.');
      alts=alts.map(claveNorm_);
      if (!id || ids.has(id) || !Number.isInteger(cant) || cant<1 || cant>200 ||
          !f.VERSION || !f.NOMBRE_BLOQUE || !alts.length || new Set(alts).size!==alts.length || alts.indexOf('BLANCO')!==-1)
        throw Error('Configuración de bloques inválida.');
      ids.add(id);
      var b={bloqueId:id,nombre:String(f.NOMBRE_BLOQUE),codigo:String(f.CODIGO_BLOQUE||id),orden:Number(f.ORDEN)||0,
        version:String(f.VERSION),cantidadPreguntas:cant,alternativas:alts,permiteBlanco:claveNorm_(f.PERMITE_BLANCO || (legacy?'SI':''))==='SI',obligatorio:claveNorm_(f.OBLIGATORIO)==='SI'};
      b.revision=sha256Hex_(JSON.stringify(b));
      return b;
    }).sort(function(a,b){return a.orden-b.orden || a.bloqueId.localeCompare(b.bloqueId);});
  }

  function alternativasDeEval_(raw) {
    var texto = textoLimpio_(raw, 80);
    if (!texto) return ['A', 'B', 'C', 'D'];
    if (texto.charAt(0) === '[') {
      var arr = parseJsonSeguro_(texto, ['A', 'B', 'C', 'D']);
      return arr.map(claveNorm_).filter(Boolean);
    }
    return texto.split(',').map(claveNorm_).filter(Boolean);
  }

  function validarSesionOptimizada_(ssOpt, sesionToken, auditarRechazo) {
    var limpio = textoLimpio_(sesionToken, 160);
    if (!limpio) {
      return { ok: false, codigo: 'SESION_REQUERIDA', mensaje: 'Ingrese el código de autorización temporal de digitación.' };
    }
    var tokenHash = sha256Hex_(limpio);
    var encontrada = buscarEntidad_(ssOpt || abrirLibro_(), 'SESIONES', 'TOKEN_HASH', tokenHash);
    if (!encontrada) {
      if (auditarRechazo) auditar_(ssOpt, { tipo: 'SESION_INVALIDA', actor: 'DIGITACION', resultado: 'RECHAZADO', codigo: 'SESION_INVALIDA', detalle: 'Token desconocido' });
      return { ok: false, codigo: 'SESION_INVALIDA', mensaje: 'El código de sesión ingresado no es válido.' };
    }

    /* Verificar lápida inmediata de sesión cerrada en caché */
    var cerradaMarca = cacheGetJson_('ecre_ses_cerrada_' + encontrada.SESION_ID);
    var estado = cerradaMarca ? 'CERRADA' : claveNorm_(encontrada.ESTADO);
    if (estado !== 'ABIERTA') {
      if (auditarRechazo) {
        auditar_(ssOpt, {
          tipo: 'SESION_NO_ABIERTA', actor: 'DIGITACION', sesionId: encontrada.SESION_ID,
          resultado: 'RECHAZADO', codigo: 'SESION_CERRADA', detalle: 'Estado=' + estado
        });
      }
      return { ok: false, codigo: 'SESION_CERRADA', mensaje: 'La sesión de digitación se encuentra cerrada.' };
    }

    var expMs = Date.parse(String(encontrada.EXPIRA_EN || ''));
    if (!expMs || ahora_().getTime() >= expMs) {
      try {
        var ss = ssOpt || abrirLibro_();
        var shSes = ss.getSheetByName('SESIONES');
        var tabla = leerTabla_(shSes);
        var colEstado = tabla.headers.indexOf('ESTADO') + 1;
        if (colEstado > 0 && encontrada._rowNumber) shSes.getRange(encontrada._rowNumber, colEstado).setValue('EXPIRADA');
      } catch (_) {}
      if (auditarRechazo) {
        auditar_(ssOpt, {
          tipo: 'SESION_EXPIRADA', actor: 'DIGITACION', sesionId: encontrada.SESION_ID,
          resultado: 'RECHAZADO', codigo: 'SESION_EXPIRADA', detalle: 'Expiró=' + encontrada.EXPIRA_EN
        });
      }
      return { ok: false, codigo: 'SESION_EXPIRADA', mensaje: 'La sesión temporal de digitación ha expirado. Solicite una nueva autorización al docente PIP.' };
    }

    var autorizados = parseJsonSeguro_(encontrada.INSTRUMENTOS_AUTORIZADOS, {});
    return {
      ok: true,
      sesion: {
        sesionId: String(encontrada.SESION_ID),
        anioLectivo: String(encontrada.ANIO_LECTIVO),
        descripcionAula: String(encontrada.DESCRIPCION_AULA || 'Aula de Innovación Pedagógica'),
        expiraEn: String(encontrada.EXPIRA_EN),
        etapas: listaAlcance_(encontrada.ETAPAS_PERMITIDAS),
        niveles: listaAlcance_(encontrada.NIVELES_PERMITIDOS),
        grados: listaAlcance_(encontrada.GRADOS_PERMITIDOS),
        secciones: listaAlcance_(encontrada.SECCIONES_PERMITIDAS),
        evaluaciones: listaAlcance_(encontrada.EVALUACIONES_PERMITIDAS),
        instrumentos: autorizados,
        jornada: autorizados.__jornada || null
      }
    };
  }

  function marcaInstrumento_(ev) {
    return sha256Hex_(JSON.stringify([ev.ANIO_LECTIVO,ev.ETAPA,ev.NIVEL,ev.GRADO,ev.SECCIONES_HABILITADAS,
      ev.AREA_CODIGO,ev.ESTADO,ev.INSTRUMENTO_JSON].map(function(v){return String(v);})));
  }

  function evaluacionPermitidaEnSesion_(ev, ses, soloConsulta) {
    if (ses.jornada && !Object.prototype.hasOwnProperty.call(ses.jornada.porEvaluacion,ev.EVALUACION_ID)) return false;
    if (ev.INSTRUMENTO_JSON && !soloConsulta && ses.instrumentos[ev.EVALUACION_ID] !== marcaInstrumento_(ev)) return false;
    if (claveNorm_(ev.ESTADO) !== 'HABILITADA') return false;
    if (String(ev.ANIO_LECTIVO).trim() !== String(ses.anioLectivo).trim()) return false;
    if (!permiteEnLista_(ses.etapas, claveNorm_(ev.ETAPA))) return false;
    if (!permiteEnLista_(ses.niveles, claveNorm_(ev.NIVEL))) return false;
    if (!permiteEnLista_(ses.grados, claveNorm_(ev.GRADO))) return false;
    if (!permiteEnLista_(ses.evaluaciones, claveNorm_(ev.EVALUACION_ID))) return false;
    return true;
  }

  function validarSesionDigitacion_(payload) {
    var token = payload && typeof payload === 'object' ? payload.sesionToken : '';
    var ver = validarSesionOptimizada_(null, token, true);
    if (!ver.ok) return ver;

    var ses = ver.sesion;
    var paqueteCat = obtenerCatalogoOptimizado_(null, true);
    var cfg = paqueteCat.cfg;
    var etapasCfg = parseJsonSeguro_(cfg.ETAPAS_HABILITADAS, []).filter(function (e) {
      return e && e.activa !== false && permiteEnLista_(ses.etapas, claveNorm_(e.codigo));
    });
    var nivelesRaw = parseJsonSeguro_(cfg.NIVELES_ESTRUCTURA, {});
    var nivelesFiltrados = {};
    Object.keys(nivelesRaw).forEach(function (nivKey) {
      var nk = claveNorm_(nivKey);
      if (!permiteEnLista_(ses.niveles, nk)) return;
      var defNivel = nivelesRaw[nivKey] || {};
      var grados = (defNivel.grados || []).filter(function (g) {
        return permiteEnLista_(ses.grados, claveNorm_(g.grado));
      }).map(function (g) {
        var secs = (g.secciones || []).map(seccionNorm_).filter(function (sec) {
          return permiteEnLista_(ses.secciones, sec);
        });
        return { grado: String(g.grado), etiqueta: String(g.etiqueta || (g.grado + '.°')), secciones: secs };
      }).filter(function (g) { return g.secciones.length > 0; });
      if (grados.length > 0) {
        nivelesFiltrados[nk] = { nombre: String(defNivel.nombre || nk), grados: grados };
      }
    });

    var filasBloques = leerTabla_(abrirLibro_().getSheetByName('BLOQUES')).rows;
    var areasCfg = parseJsonSeguro_(cfg.AREAS_CATALOGO, []);
    var reemplazadas = new Set(paqueteCat.evaluaciones.map(function(ev) { return ev.REEMPLAZA_ID; }));
    var evaluaciones = [];
    for (var i = 0; i < paqueteCat.evaluaciones.length; i++) {
      var ev = paqueteCat.evaluaciones[i];
      if (!evaluacionPermitidaEnSesion_(ev, ses) || reemplazadas.has(ev.EVALUACION_ID) || !areaHabilitada_(ev,areasCfg)) continue;
      var seccionesEv = listaAlcance_(ev.SECCIONES_HABILITADAS);
      if (ses.jornada) seccionesEv = ses.jornada.porEvaluacion[ev.EVALUACION_ID].filter(function(sec){return permiteEnLista_(seccionesEv,sec);});
      seccionesEv = seccionesEv.filter(function (s) {
        return s === '*' || permiteEnLista_(ses.secciones, s);
      });
      if (seccionesEv.length === 0) continue;
      var bloques = bloquesPara_(ev, filasBloques);
      if (ses.jornada && ses.jornada.fijo) {
        var alcanceBloque = ses.jornada.fijo;
        bloques = bloques.filter(function(b){return b.bloqueId===alcanceBloque.bloqueId && b.revision===alcanceBloque.revisiones[ev.EVALUACION_ID];});
      }
      if (!bloques.length) continue;
      var cant = bloques[0].cantidadPreguntas;
      var evNivel = claveNorm_(ev.NIVEL);
      var evGrado = String(ev.GRADO).trim();
      if (!nivelesFiltrados[evNivel]) {
        nivelesFiltrados[evNivel] = { nombre: evNivel.charAt(0) + evNivel.slice(1).toLowerCase(), grados: [] };
      }
      var defGrado = null;
      for (var gIdx = 0; gIdx < nivelesFiltrados[evNivel].grados.length; gIdx++) {
        if (nivelesFiltrados[evNivel].grados[gIdx].grado === evGrado) {
          defGrado = nivelesFiltrados[evNivel].grados[gIdx];
          break;
        }
      }
      if (!defGrado) {
        defGrado = {
          grado: evGrado,
          etiqueta: evGrado + '.° grado',
          secciones: seccionesEv.indexOf('*') !== -1 ? ['A', 'B', 'ÚNICA'].filter(function (s) { return permiteEnLista_(ses.secciones, s); }) : seccionesEv.slice()
        };
        if (defGrado.secciones.length > 0) nivelesFiltrados[evNivel].grados.push(defGrado);
      } else {
        seccionesEv.forEach(function (s) {
          if (s !== '*' && defGrado.secciones.indexOf(s) === -1) defGrado.secciones.push(s);
        });
      }
      evaluaciones.push({
        evaluacionId: String(ev.EVALUACION_ID).trim(),
        anioLectivo: String(ev.ANIO_LECTIVO).trim(),
        etapa: claveNorm_(ev.ETAPA),
        nivel: evNivel,
        grado: evGrado,
        seccionesHabilitadas: seccionesEv,
        areaCodigo: claveNorm_(ev.AREA_CODIGO),
        areaNombre: textoLimpio_((areaDeInstrumento_(ev,areasCfg) || {}).nombre || ev.AREA_NOMBRE, 80),
        bloques: bloques,
        cantidadPreguntas: cant,
        alternativas: alternativasDeEval_(ev.ALTERNATIVAS),
        permiteBlanco: claveNorm_(ev.PERMITE_BLANCO || 'SI') !== 'NO'
      });
    }

    return {
      ok: true,
      institucion: {
        nombre: String(cfg.INSTITUCION_NOMBRE || 'I.E. N.° 22375 — Santa Rosa'),
        titulo: String(cfg.SISTEMA_TITULO || 'ECRE'),
        subtitulo: String(cfg.SISTEMA_SUBTITULO || 'Evaluación Censal Regional de Estudiantes'),
        anioLectivo: ses.anioLectivo
      },
      sesion: {
        sesionId: ses.sesionId,
        descripcionAula: ses.descripcionAula,
        expiraEn: ses.expiraEn,
        anioLectivo: ses.anioLectivo,
        contextoFijo: ses.jornada && ses.jornada.fijo ? {etapa:ses.etapas[0],nivel:ses.niveles[0],
          areaCodigo:ses.jornada.fijo.areaCodigo,bloqueId:ses.jornada.fijo.bloqueId} : null
      },
      etapas: etapasCfg,
      niveles: nivelesFiltrados,
      areasCatalogo: areasCfg,
      evaluaciones: evaluaciones,
      fechaHoraServidor: isoServidor_()
    };
  }

  function listarEstudiantesDigitacion_(payload) {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, codigo: 'DATOS_INVALIDOS', mensaje: 'Solicitud de estudiantes inválida.' };
    }
    var ver = validarSesionOptimizada_(null, payload.sesionToken, true);
    if (!ver.ok) return ver;
    var ses = ver.sesion;

    var nivel = claveNorm_(payload.nivel);
    var grado = textoLimpio_(payload.grado, 10);
    var seccion = seccionNorm_(payload.seccion);
    if (!nivel || !grado || !seccion) {
      return { ok: false, codigo: 'FILTRO_INCOMPLETO', mensaje: 'Seleccione nivel, grado y sección.' };
    }
    if ((ses.jornada && ses.jornada.grupos.indexOf([nivel,grado,seccion].join('|'))<0) || !permiteEnLista_(ses.niveles, nivel) || !permiteEnLista_(ses.grados, claveNorm_(grado)) || !permiteEnLista_(ses.secciones, seccion)) {
      auditar_(null, {
        tipo: 'LISTADO_FUERA_DE_ALCANCE', actor: 'DIGITACION', sesionId: ses.sesionId,
        resultado: 'RECHAZADO', codigo: 'ALCANCE_NO_AUTORIZADO', detalle: nivel + '|' + grado + '|' + seccion
      });
      return { ok: false, codigo: 'ALCANCE_NO_AUTORIZADO', mensaje: 'La sesión actual no autoriza consultar ese grado o sección.' };
    }

    var estudiantes = obtenerEstudiantesAulaOptimizados_(null, ses.anioLectivo, nivel, grado, seccion, false);
    return {
      ok: true,
      estudiantes: estudiantes,
      total: estudiantes.length,
      fechaHoraServidor: isoServidor_()
    };
  }

  /* Recuperación segura sin LockService cuando se perdió la respuesta HTTP de una solicitud ya enviada */
  function buscarEntidad_(ss, nombre, columna, id) {
    var sh = ss.getSheetByName(nombre);
    if (!sh || sh.getLastRow() < 2) return null;
    var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var col = headers.indexOf(columna) + 1;
    if (!col) return null;
    var hits = sh.getRange(2, col, sh.getLastRow()-1, 1).createTextFinder(id)
      .matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll();
    if (hits.length !== 1) return null;
    var n = hits[0].getRow(), values = sh.getRange(n, 1, 1, headers.length).getValues()[0];
    var obj = {_rowNumber:n};
    headers.forEach(function(key,i){obj[key]=values[i];});
    return obj;
  }

  // Search only identifier columns; transfer full rows only for candidate receipts.
  function filasCoincidentes_(hoja, ultima, columna, id) {
    if (ultima < 2) return [];
    var celdas = hoja.getRange(2, columna, ultima - 1, 1).createTextFinder(id)
      .matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll();
    return celdas.map(function (celda) { return hoja.getRange(celda.getRow(), 1, 1, 25).getValues()[0]; });
  }

  function verificarSolicitudDigitacion_(payload) {
    return guardarRespuestasDigitacion_(payload, true);
  }

  function estudianteDeAula_(est, ses, nivel, grado, seccion) {
    return est && ['ACTIVO','MATRICULADO'].indexOf(claveNorm_(est.ESTADO || 'ACTIVO')) !== -1 &&
      String(est.ANIO_LECTIVO) === ses.anioLectivo && claveNorm_(est.NIVEL) === nivel &&
      String(est.GRADO) === grado && seccionNorm_(est.SECCION) === seccion;
  }

  function verificarRecibo_(hoja, ses, payload, solicitudId, evaluacionId, estudianteId, seccion, respuestas, evaluacion) {
    var filas = filasCoincidentes_(hoja,hoja.getLastRow(),2,solicitudId);
    for (var f of filas) {
      if (claveNorm_(f[21]) !== 'REGISTRADO') continue;
      if (String(f[17]) !== ses.sesionId || String(f[2]) !== evaluacionId || String(f[7]) !== seccion ||
          String(f[10]) !== estudianteId || String(f[16]) !== JSON.stringify(respuestas))
        return {ok:false,codigo:'SOLICITUD_CONFLICTO'};

      var historico = !f[22] && !f[23] && !f[24];
      var bloque = historico ? null : parseJsonSeguro_(f[24],null);
      var id = payload.bloqueId || 'GENERAL';
      var digest = sha256Hex_(JSON.stringify([evaluacionId,seccion,estudianteId,respuestas]));
      if (historico) {
        var general = bloquesPara_(evaluacion,[])[0];
        if (id !== 'GENERAL' || (payload.bloqueId && (payload.bloqueVersion !== general.version || payload.bloqueRevision !== general.revision)))
          return {ok:false,codigo:'SOLICITUD_CONFLICTO'};
      } else {
        if (!bloque || bloque.bloqueId !== id || id !== String(f[22]) || bloque.version !== String(f[23]) ||
            (payload.bloqueId ? bloque.version !== payload.bloqueVersion || bloque.revision !== payload.bloqueRevision : id !== 'GENERAL'))
          return {ok:false,codigo:'SOLICITUD_CONFLICTO'};
        var datos = Object.assign({},bloque);
        delete datos.revision;
        if (sha256Hex_(JSON.stringify(datos)) !== bloque.revision) return {ok:false,codigo:'SOLICITUD_CONFLICTO'};
        digest = sha256Hex_(JSON.stringify([evaluacionId,id,bloque.version,bloque.revision,seccion,estudianteId,respuestas]));
      }
      if (digest !== String(f[20])) return {ok:false,codigo:'SOLICITUD_CONFLICTO'};
      return {ok:true,encontrado:true,idempotentReplay:true,registroId:String(f[0]),solicitudId:solicitudId,
        evaluacionId:evaluacionId,estudianteId:estudianteId,fechaHoraServidor:String(f[19]),historicoSinConfiguracion:historico,
        bloqueId:id,bloqueVersion:historico ? payload.bloqueVersion : bloque.version,
        bloqueRevision:historico ? payload.bloqueRevision : bloque.revision,integridadSha256:digest,
        cantidadPreguntas:Number(f[12]),conteoMarcadas:Number(f[13]),conteoBlanco:Number(f[14])};
    }
    return {ok:true,encontrado:false,codigo:'NO_REGISTRADO_AUN'};
  }

  function guardarRespuestasDigitacion_(payload, soloConsulta) {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, codigo: 'DATOS_INVALIDOS', mensaje: 'Datos de envío no válidos.' };
    }
    var sesionToken = textoLimpio_(payload.sesionToken, 160);
    var solicitudId = textoLimpio_(payload.solicitudId, 80);
    var evaluacionId = textoLimpio_(payload.evaluacionId, 80);
    var etapa = claveNorm_(payload.etapa);
    var nivel = claveNorm_(payload.nivel);
    var grado = textoLimpio_(payload.grado, 10);
    var seccion = seccionNorm_(payload.seccion);
    var areaCodigo = claveNorm_(payload.areaCodigo);
    var estudianteId = textoLimpio_(payload.estudianteId, 80);
    var estacion = textoLimpio_(payload.estacion || 'ESTACION_AIP', 40);
    var respuestasRaw = payload.respuestas;

    if (!/^[A-Za-z0-9_-]{8,80}$/.test(solicitudId)) {
      return { ok: false, codigo: 'SOLICITUD_INVALIDA', mensaje: 'Identificador de solicitud inválido.' };
    }
    if (!evaluacionId || !etapa || !nivel || !grado || !seccion || !areaCodigo || !estudianteId) {
      return { ok: false, codigo: 'DATOS_INCOMPLETOS', mensaje: 'Complete todos los selectores de evaluación, aula y estudiante.' };
    }
    if (!Array.isArray(respuestasRaw) || respuestasRaw.length < 1 || respuestasRaw.length > 200) {
      return { ok: false, codigo: 'RESPUESTAS_INVALIDAS', mensaje: 'La hoja de respuestas está vacía o excede el límite permitido.' };
    }

    var respuestas = [];
    for (var i = 0; i < respuestasRaw.length; i++) {
      var item = respuestasRaw[i];
      if (typeof item !== 'string' || !item.trim()) {
        return {
          ok: false,
          codigo: 'PREGUNTAS_PENDIENTES',
          mensaje: 'La pregunta N.° ' + (i + 1) + ' aún figura como pendiente. Marque una alternativa o elija explícitamente «En blanco».'
        };
      }
      respuestas.push(claveNorm_(item));
    }

    /* Fase 1 (Fuera del Lock): validar sesión, alcance, evaluación, alternativas y estudiante usando caché */
    var verSes = validarSesionOptimizada_(null, sesionToken, true);
    if (!verSes.ok) return verSes;
    var ses = verSes.sesion;

    if (!permiteEnLista_(ses.etapas, etapa) ||
        !permiteEnLista_(ses.niveles, nivel) ||
        !permiteEnLista_(ses.grados, claveNorm_(grado)) ||
        !permiteEnLista_(ses.secciones, seccion) ||
        !permiteEnLista_(ses.evaluaciones, claveNorm_(evaluacionId))) {
      auditar_(null, {
        tipo: 'ENVIO_FUERA_DE_ALCANCE', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
        evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
        resultado: 'RECHAZADO', codigo: 'ALCANCE_NO_AUTORIZADO', detalle: etapa + '|' + nivel + '|' + grado + '|' + seccion
      });
      return { ok: false, codigo: 'ALCANCE_NO_AUTORIZADO', mensaje: 'Esta sesión no autoriza registrar respuestas en la evaluación o sección indicada.' };
    }

    var libro = abrirLibro_();
    var evalFila = buscarEntidad_(libro, 'EVALUACIONES', 'EVALUACION_ID', evaluacionId);
    if (!evalFila || !evaluacionPermitidaEnSesion_(evalFila, ses, soloConsulta)) {
      auditar_(null, {
        tipo: 'EVALUACION_NO_HABILITADA', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
        evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
        resultado: 'RECHAZADO', codigo: 'EVALUACION_NO_HABILITADA', detalle: 'No habilitada o inexistente'
      });
      return { ok: false, codigo: 'EVALUACION_NO_HABILITADA', mensaje: 'La evaluación seleccionada no está habilitada para recepción.' };
    }

    var secsEval = listaAlcance_(evalFila.SECCIONES_HABILITADAS);
    if (claveNorm_(evalFila.ETAPA) !== etapa ||
        claveNorm_(evalFila.NIVEL) !== nivel ||
        String(evalFila.GRADO).trim() !== grado ||
        claveNorm_(evalFila.AREA_CODIGO) !== areaCodigo ||
        !permiteEnLista_(secsEval, seccion) ||
        (ses.jornada && ses.jornada.porEvaluacion[evaluacionId].indexOf(seccion)<0)) {
      return { ok: false, codigo: 'CONTEXTO_INCONSISTENTE', mensaje: 'Los datos de etapa, nivel, grado, sección o área no coinciden con la evaluación seleccionada.' };
    }

    var hojaBloques=libro.getSheetByName('BLOQUES');
    var hojaRespuestas=libro.getSheetByName('RESPUESTAS');
    if (!hojaBloques || !hojaRespuestas || JSON.stringify(hojaRespuestas.getRange(1,1,1,25).getValues()[0]) !== JSON.stringify(ECRE_ESQUEMA_.HOJAS.RESPUESTAS))
      return {ok:false,codigo:'ESQUEMA_PENDIENTE',mensaje:'Verifique los encabezados del esquema multibloque.'};
    var fijo = ses.jornada && ses.jornada.fijo;
    if (fijo && !/^PC-(0[1-9]|[1-3][0-9]|40)$/.test(estacion))
      return {ok:false,codigo:'ESTACION_INVALIDA',mensaje:'Seleccione una estación de PC-01 a PC-40.'};
    if (fijo && (String(payload.anioLectivo || '')!==ses.anioLectivo || payload.bloqueId!==fijo.bloqueId || payload.bloqueRevision!==fijo.revisiones[evaluacionId] || areaCodigo!==fijo.areaCodigo))
      return {ok:false,codigo:'BLOQUE_NO_AUTORIZADO',mensaje:'El bloque no coincide con la jornada.'};
    if (soloConsulta) {
      var alumno = buscarEntidad_(libro,'PADRON','ESTUDIANTE_ID',estudianteId);
      if (!estudianteDeAula_(alumno,ses,nivel,grado,seccion)) return {ok:false,codigo:'ESTUDIANTE_INVALIDO'};
      return verificarRecibo_(hojaRespuestas,ses,payload,solicitudId,evaluacionId,estudianteId,seccion,respuestas,evalFila);
    }
    if (!instrumentoVigente_(libro,evalFila)) return {ok:false,codigo:'INSTRUMENTO_NO_VIGENTE',mensaje:'El instrumento ya no está habilitado. Sus respuestas locales se conservan.'};
    var filasBloques = evalFila.INSTRUMENTO_JSON ? [] : leerTabla_(hojaBloques).rows;
    var bloques = bloquesPara_(evalFila, filasBloques);
    var bloque=bloques.find(function(b){return b.bloqueId===(payload.bloqueId || 'GENERAL');});
    var antiguo = !payload.bloqueId && !payload.bloqueVersion && !payload.bloqueRevision;
    var aceptaLegacy = antiguo && !evalFila.INSTRUMENTO_JSON && !filasBloques.some(function (f) { return String(f.EVALUACION_ID) === evaluacionId; });
    if (!bloque || (!(aceptaLegacy && bloque.bloqueId==='GENERAL') && (payload.bloqueVersion!==bloque.version || payload.bloqueRevision!==bloque.revision)))
      return {ok:false,codigo:'BLOQUE_NO_VIGENTE',mensaje:'Revise el bloque y la versión del instrumento.'};
    var totalEsperado = bloque.cantidadPreguntas;
    if (respuestas.length !== totalEsperado) {
      return {
        ok: false,
        codigo: 'CANTIDAD_PREGUNTAS_INVALIDA',
        mensaje: 'Se esperaban exactamente ' + totalEsperado + ' respuestas y se recibieron ' + respuestas.length + '.'
      };
    }

    var altsPermitidas = bloque.alternativas;
    var permiteBlanco = bloque.permiteBlanco;
    var conteoMarcadas = 0;
    var conteoBlanco = 0;
    for (var q = 0; q < respuestas.length; q++) {
      var r = respuestas[q];
      if (r === 'BLANCO') {
        if (!permiteBlanco) {
          return { ok: false, codigo: 'BLANCO_NO_PERMITIDO', mensaje: 'La pregunta N.° ' + (q + 1) + ' no admite respuesta en blanco en esta evaluación.' };
        }
        conteoBlanco++;
      } else if (altsPermitidas.indexOf(r) !== -1) {
        conteoMarcadas++;
      } else {
        return {
          ok: false,
          codigo: 'ALTERNATIVA_INVALIDA',
          mensaje: 'Alternativa no válida en la pregunta N.° ' + (q + 1) + ': ' + r + '.'
        };
      }
    }

    var est = buscarEntidad_(libro, 'PADRON', 'ESTUDIANTE_ID', estudianteId);
    var estObj = estudianteDeAula_(est,ses,nivel,grado,seccion) &&
      {nombreCompleto:[est.APELLIDOS,est.NOMBRES].filter(Boolean).join(', ')};
    if (!estObj) {
      auditar_(null, {
        tipo: 'ESTUDIANTE_INVALIDO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
        evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
        resultado: 'RECHAZADO', codigo: 'ESTUDIANTE_INVALIDO', detalle: nivel + '|' + grado + '|' + seccion
      });
      return { ok: false, codigo: 'ESTUDIANTE_INVALIDO', mensaje: 'El estudiante seleccionado no pertenece al grado/sección indicado o no se encuentra activo.' };
    }

    var integridadSha256 = sha256Hex_(JSON.stringify([evaluacionId, bloque.bloqueId, bloque.version, bloque.revision, seccion, estudianteId, respuestas]));
    function coincideFila(f) {
      if (String(f[17]) !== ses.sesionId || String(f[2]) !== evaluacionId || String(f[7]) !== seccion ||
          String(f[10]) !== estudianteId || String(f[16]) !== JSON.stringify(respuestas)) return false;
      if (!f[22] && !f[23] && !f[24] && bloque.bloqueId === 'GENERAL')
        return String(f[20]) === sha256Hex_(JSON.stringify([evaluacionId,seccion,estudianteId,respuestas]));
      return String(f[22]) === bloque.bloqueId && String(f[23]) === bloque.version &&
        String(f[24]) === JSON.stringify(bloque) && String(f[20]) === integridadSha256;
    }
    var claveSolCache = claveCacheSolicitud_(solicitudId);
    var claveDupCache = claveCacheDuplicado_(JSON.stringify([evaluacionId,bloque.bloqueId]), estudianteId);

    /* Atajo rápido pre-lock de idempotencia mediante CacheService */
    var previoSolCache = cacheGetJson_(claveSolCache);
    if (previoSolCache) {
      if (previoSolCache.sesionId === ses.sesionId && previoSolCache.evaluacionId === evaluacionId &&
          previoSolCache.estudianteId === estudianteId &&
          previoSolCache.integridadSha256 === integridadSha256) {
        auditar_(null, {
          tipo: 'REINTENTO_IDEMPOTENTE', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
          evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
          resultado: 'OK', codigo: 'CONFIRMADO_PREVIAMENTE', detalle: previoSolCache.registroId
        });
        return {
          ok: true,
          encontrado: true,
          idempotentReplay: true,
          codigo: 'CONFIRMADO_PREVIAMENTE',
          registroId: previoSolCache.registroId,
          solicitudId: solicitudId,
          evaluacionId: evaluacionId,
          estudianteId: estudianteId,
          bloqueId:bloque.bloqueId, bloqueVersion:bloque.version, bloqueRevision:bloque.revision,
          integridadSha256: integridadSha256,
          fechaHoraServidor: previoSolCache.fechaHoraServidor,
          cantidadPreguntas: previoSolCache.cantidadPreguntas,
          conteoMarcadas: previoSolCache.conteoMarcadas,
          conteoBlanco: previoSolCache.conteoBlanco
        };
      }
      return { ok: false, codigo: 'SOLICITUD_CONFLICTO', mensaje: 'El identificador de solicitud ya fue empleado con datos distintos.' };
    }

    var previoDupCache = cacheGetJson_(claveDupCache);
    if (previoDupCache && previoDupCache.solicitudId && previoDupCache.solicitudId !== solicitudId) {
      auditar_(null, {
        tipo: 'DUPLICADO_RECHAZADO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
        evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
        resultado: 'RECHAZADO', codigo: 'REGISTRO_DUPLICADO', detalle: 'Registro previo=' + previoDupCache.registroId
      });
      return {
        ok: false,
        codigo: 'REGISTRO_DUPLICADO',
        mensaje: 'Ya existe un examen almacenado para este estudiante en esta evaluación. Por seguridad no se sobrescribió el registro previo.'
      };
    }

    /* Preparar fila completa en memoria antes de solicitar el bloqueo */
    var registroId = uuidCorto_('REG');
    var cadenaOriginal = respuestas.map(function (val, idx) { return (idx + 1) + ':' + val; }).join('|');
    var jsonOriginal = JSON.stringify(respuestas);

    /* Fase 2 (Sección crítica mínima con LockService): verificar unicidad en RESPUESTAS, escribir y confirmar */
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_GUARDADO_MS)) {
      return {
        ok: false,
        retryable: true,
        codigo: 'SERVIDOR_OCUPADO',
        sugerirEsperaMs: 450 + Math.floor(Math.random() * 550),
        mensaje: 'Alta concurrencia momentánea en el servidor. Reintentando de forma segura sin perder sus respuestas.'
      };
    }

    var eventoAuditoriaPostLock = null;
    var respuestaFinal = null;
    var ssRef = null;

    try {
      /* Comprobar que la sesión no se haya cerrado o vencido durante la espera del bloqueo */
      if (cacheGetJson_('ecre_ses_cerrada_' + ses.sesionId) || ahora_().getTime() >= Date.parse(ses.expiraEn)) {
        return { ok: false, codigo: 'SESION_CERRADA', mensaje: 'La sesión de digitación se cerró o expiró antes de completar el registro.' };
      }

      ssRef = libro;
      var vigente = validarSesionOptimizada_(ssRef, sesionToken, false);
      if (!vigente.ok) return vigente;
      if (JSON.stringify(vigente.sesion) !== JSON.stringify(ses)) return {ok:false, codigo:'ALCANCE_MODIFICADO'};
      var evalVigente=buscarEntidad_(ssRef,'EVALUACIONES','EVALUACION_ID',evaluacionId);
      if (!evalVigente || !evaluacionPermitidaEnSesion_(evalVigente,vigente.sesion) || !instrumentoVigente_(ssRef,evalVigente) ||
          String(evalVigente.AREA_CODIGO)!==String(evalFila.AREA_CODIGO) || String(evalVigente.GRADO)!==String(evalFila.GRADO) ||
          String(evalVigente.NIVEL)!==String(evalFila.NIVEL) || String(evalVigente.ETAPA)!==String(evalFila.ETAPA) ||
          !permiteEnLista_(listaAlcance_(evalVigente.SECCIONES_HABILITADAS),seccion))
        return {ok:false,codigo:'EVALUACION_NO_HABILITADA'};
      var bloquesVigentes = evalVigente.INSTRUMENTO_JSON ? [] : leerTabla_(hojaBloques).rows;
      if ((aceptaLegacy && bloquesVigentes.some(function (f) { return String(f.EVALUACION_ID) === evaluacionId; })) ||
          !bloquesPara_(evalVigente,bloquesVigentes).some(function(b){return b.revision===bloque.revision;}))
        return {ok:false,codigo:'BLOQUE_NO_VIGENTE',mensaje:'La configuración del bloque cambió durante el envío.'};
      var shResp = ssRef.getSheetByName('RESPUESTAS');
      if (!shResp || shResp.getLastRow() < 1) {
        var errNoInit = new Error('La base ECRE aún no ha sido inicializada.');
        errNoInit.code = 'BASE_NO_INICIALIZADA';
        throw errNoInit;
      }

      var lastRow = shResp.getLastRow();
      if (lastRow >= 2) {
        var filasResp = filasCoincidentes_(shResp, lastRow, 2, solicitudId);
        if (!filasResp.some(function(f){return claveNorm_(f[21] || 'REGISTRADO') === 'REGISTRADO';})) filasResp = filasCoincidentes_(shResp, lastRow, 11, estudianteId);
        for (var rIdx = 0; rIdx < filasResp.length; rIdx++) {
          var prev = filasResp[rIdx];
          if (claveNorm_(prev[21] || 'REGISTRADO') !== 'REGISTRADO') continue;

          if (String(prev[1]).trim() === solicitudId) {
            if (coincideFila(prev)) {
              var reciboPrevio = {
                sesionId: ses.sesionId,
                registroId: String(prev[0]),
                solicitudId: solicitudId,
                evaluacionId: evaluacionId,
                estudianteId: estudianteId,
                bloqueId:bloque.bloqueId, bloqueVersion:bloque.version, bloqueRevision:bloque.revision,
          integridadSha256: integridadSha256,
                fechaHoraServidor: String(prev[19]),
                cantidadPreguntas: Number(prev[12]),
                conteoMarcadas: Number(prev[13]),
                conteoBlanco: Number(prev[14])
              };
              if (prev[22]) cachePutJson_(claveSolCache, reciboPrevio, 21600);
              eventoAuditoriaPostLock = {
                tipo: 'REINTENTO_IDEMPOTENTE', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
                evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
                resultado: 'OK', codigo: 'CONFIRMADO_PREVIAMENTE', detalle: reciboPrevio.registroId
              };
              respuestaFinal = {
                ok: true,
                encontrado: true,
                idempotentReplay: true,
                codigo: 'CONFIRMADO_PREVIAMENTE',
                registroId: reciboPrevio.registroId,
                historicoSinConfiguracion: !prev[22],
                solicitudId: solicitudId,
                evaluacionId: evaluacionId,
                estudianteId: estudianteId,
                bloqueId:bloque.bloqueId, bloqueVersion:bloque.version, bloqueRevision:bloque.revision,
          integridadSha256: String(prev[20]),
                fechaHoraServidor: reciboPrevio.fechaHoraServidor,
                cantidadPreguntas: reciboPrevio.cantidadPreguntas,
                conteoMarcadas: reciboPrevio.conteoMarcadas,
                conteoBlanco: reciboPrevio.conteoBlanco
              };
              break;
            }
            eventoAuditoriaPostLock = {
              tipo: 'SOLICITUD_CONFLICTO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
              evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
              resultado: 'RECHAZADO', codigo: 'SOLICITUD_CONFLICTO', detalle: 'Mismo solicitudId con carga distinta'
            };
            respuestaFinal = { ok: false, codigo: 'SOLICITUD_CONFLICTO', mensaje: 'El identificador de solicitud ya fue empleado con datos distintos.' };
            break;
          }

          if (String(prev[22] || 'GENERAL') === bloque.bloqueId && String(prev[2]).trim() === evaluacionId &&
              String(prev[10]).trim() === estudianteId) {
            cachePutJson_(claveDupCache, { registroId: String(prev[0]), solicitudId: String(prev[1]).trim() }, 21600);
            eventoAuditoriaPostLock = {
              tipo: 'DUPLICADO_RECHAZADO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
              evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
              resultado: 'RECHAZADO', codigo: 'REGISTRO_DUPLICADO', detalle: 'Registro previo=' + prev[0]
            };
            respuestaFinal = {
              ok: false,
              codigo: 'REGISTRO_DUPLICADO',
              mensaje: 'Ya existe un examen almacenado para este estudiante en esta evaluación. Por seguridad no se sobrescribió el registro previo.'
            };
            break;
          }
        }
      }

      if (!respuestaFinal) {
        var tsServidor = isoServidor_();
        var nuevaFila = [
          registroId,
          solicitudId,
          evaluacionId,
          String(ses.anioLectivo),
          etapa,
          nivel,
          grado,
          seccion,
          areaCodigo,
           evalFila.AREA_NOMBRE,
          estudianteId,
          estObj.nombreCompleto,
          totalEsperado,
          conteoMarcadas,
          conteoBlanco,
          cadenaOriginal,
          jsonOriginal,
          ses.sesionId,
          estacion,
          tsServidor,
          integridadSha256,
          'REGISTRADO', bloque.bloqueId, bloque.version, JSON.stringify(bloque)
        ];

        /* Escritura directa en fila exacta + flush + verificación física de almacenamiento */
        var filaDestino = lastRow + 1;
        shResp.appendRow(nuevaFila);
        if (typeof env_().SpreadsheetApp.flush === 'function') env_().SpreadsheetApp.flush();

        var filaVerif = shResp.getLastRow() >= filaDestino
          ? shResp.getRange(filaDestino, 1, 1, 25).getValues()[0]
          : null;
        var verificado = filaVerif && String(filaVerif[16]) === jsonOriginal &&
          String(filaVerif[22]) === bloque.bloqueId && String(filaVerif[23]) === bloque.version && String(filaVerif[24]) === JSON.stringify(bloque) &&
          String(filaVerif[2]) === evaluacionId && String(filaVerif[21]) === 'REGISTRADO' &&
          String(filaVerif[0]) === registroId &&
          String(filaVerif[1]) === solicitudId &&
          String(filaVerif[10]) === estudianteId &&
          String(filaVerif[20]) === integridadSha256;

        if (!verificado) {
          throw new Error('La verificación física posterior a la escritura no encontró el registro confirmado.');
        }

        var reciboConfirmado = {
          sesionId: ses.sesionId,
          registroId: registroId,
          solicitudId: solicitudId,
          evaluacionId: evaluacionId,
          estudianteId: estudianteId,
          bloqueId:bloque.bloqueId, bloqueVersion:bloque.version, bloqueRevision:bloque.revision,
          integridadSha256: integridadSha256,
          fechaHoraServidor: tsServidor,
          cantidadPreguntas: totalEsperado,
          conteoMarcadas: conteoMarcadas,
          conteoBlanco: conteoBlanco
        };
        cachePutJson_(claveSolCache, reciboConfirmado, 21600);
        cachePutJson_(claveDupCache, { registroId: registroId, solicitudId: solicitudId }, 21600);

        eventoAuditoriaPostLock = {
          tipo: 'EXAMEN_REGISTRADO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
          evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
          resultado: 'OK', codigo: 'ALMACENADO', detalle: registroId
        };
        respuestaFinal = {
          ok: true,
          idempotentReplay: false,
          codigo: 'ALMACENADO',
          registroId: registroId,
          solicitudId: solicitudId,
          evaluacionId: evaluacionId,
          estudianteId: estudianteId,
          bloqueId:bloque.bloqueId, bloqueVersion:bloque.version, bloqueRevision:bloque.revision,
          integridadSha256: integridadSha256,
          fechaHoraServidor: tsServidor,
          cantidadPreguntas: totalEsperado,
          conteoMarcadas: conteoMarcadas,
          conteoBlanco: conteoBlanco
        };
      }
    } catch (err) {
      return {
        ok: false,
        retryable: true,
        codigo: err && err.code ? err.code : 'ERROR_ALMACENAMIENTO',
        sugerirEsperaMs: 600 + Math.floor(Math.random() * 600),
        mensaje: 'No se pudo almacenar el examen en el servidor. Sus respuestas se conservan protegidas para reintentar con seguridad.'
      };
    } finally {
      /* Liberar LockService inmediatamente antes de registrar en AUDITORIA */
      try { lock.releaseLock(); } catch (_) {}
    }

    if (eventoAuditoriaPostLock) {
      auditar_(ssRef, eventoAuditoriaPostLock);
    }
    return respuestaFinal;
  }

  /* Operaciones administrativas del Menú Principal ECRE */
  function requeridasFaltantes_(ss, lista) {
    var faltan = [];
    for (var i = 0; i < lista.length; i++) {
      var sh = ss.getSheetByName(lista[i]);
      if (!sh || sh.getLastRow() < 1) faltan.push(lista[i]);
    }
    return faltan;
  }

  function obtenerEstadoMenu_(payload) {
    var admin = exigirAdmin_(payload);
    var ss = abrirLibro_();
    var urlWebApp = !customEnv && typeof ScriptApp !== 'undefined' ? ScriptApp.getService().getUrl() : '';
    var requerido = Object.keys(ECRE_ESQUEMA_.HOJAS);
    var faltan = requeridasFaltantes_(ss, requerido);
    if (faltan.length > 0) {
      return {
        ok: true,
        inicializada: false,
        urlWebApp: urlWebApp,
        hojasFaltantes: faltan,
        institucion: {
          nombre: 'I.E. N.° 22375 — Santa Rosa',
          lugar: 'San José de los Molinos — Ica',
          titulo: 'ECRE',
          subtitulo: 'Evaluación Censal Regional de Estudiantes',
          anioLectivo: String(ahora_().getFullYear())
        },
        etapas: parseJsonSeguro_(ecreConfigPorDefecto_(ahora_().getFullYear())[8][1], []),
        resumenEtapas: { ENTRADA: { evaluaciones: 0, registros: 0 }, PROCESO: { evaluaciones: 0, registros: 0 }, SALIDA: { evaluaciones: 0, registros: 0 } },
        sesionesActivas: [],
        actor: admin.actor,
        fechaHoraServidor: isoServidor_()
      };
    }

    /* Sincronizar invalida caché de catálogo y sesiones para reflejar ediciones manuales en la hoja */
    cacheRemove_(CACHE_KEY_CATALOGO);
    var paqueteCat = obtenerCatalogoOptimizado_(ss, true);
    var cfg = paqueteCat.cfg;
    var anio = String(cfg.ANIO_LECTIVO || ahora_().getFullYear()).trim();
    var etapas = parseJsonSeguro_(cfg.ETAPAS_HABILITADAS, []);
    var niveles = parseJsonSeguro_(cfg.NIVELES_ESTRUCTURA, {});
    var areas = parseJsonSeguro_(cfg.AREAS_CATALOGO, []);

    var tablaResp = leerTabla_(ss.getSheetByName('RESPUESTAS'));
    var tablaSes = leerTabla_(ss.getSheetByName('SESIONES'));
    var tablaPad = leerTabla_(ss.getSheetByName('PADRON'));

    var disponibles = opcionesJornada_(ss,paqueteCat,anio,tablaPad.rows);
    var idsDisponibles = new Set(disponibles.map(function(d){return d.ev.EVALUACION_ID;}));
    var resumenEtapas = {
      ENTRADA: { evaluaciones: 0, registros: 0 },
      PROCESO: { evaluaciones: 0, registros: 0 },
      SALIDA: { evaluaciones: 0, registros: 0 }
    };
    var evaluacionesAnio = [];
    for (var i = 0; i < paqueteCat.evaluaciones.length; i++) {
      var ev = paqueteCat.evaluaciones[i];
      if (String(ev.ANIO_LECTIVO).trim() !== anio) continue;
      var et = claveNorm_(ev.ETAPA);
      if (idsDisponibles.has(ev.EVALUACION_ID) && resumenEtapas[et]) resumenEtapas[et].evaluaciones++;
      evaluacionesAnio.push({
        evaluacionId: String(ev.EVALUACION_ID),
        etapa: et,
        nivel: claveNorm_(ev.NIVEL),
        grado: String(ev.GRADO),
        seccionesHabilitadas: String(ev.SECCIONES_HABILITADAS || '*'),
        areaCodigo: claveNorm_(ev.AREA_CODIGO),
        areaNombre: String(ev.AREA_NOMBRE || ''),
        cantidadPreguntas: Number(ev.CANTIDAD_PREGUNTAS) || 0,
        estado: claveNorm_(ev.ESTADO)
      });
    }

    var totalRespuestasAnio = 0;
    for (var r = 0; r < tablaResp.rows.length; r++) {
      var rp = tablaResp.rows[r];
      if (String(rp.ANIO_LECTIVO).trim() !== anio) continue;
      if (claveNorm_(rp.ESTADO_REGISTRO || 'REGISTRADO') !== 'REGISTRADO') continue;
      totalRespuestasAnio++;
      var etResp = claveNorm_(rp.ETAPA);
      if (resumenEtapas[etResp]) resumenEtapas[etResp].registros++;
    }

    var ahoraMs = ahora_().getTime();
    var sesionesActivas = [];
    for (var s = 0; s < tablaSes.rows.length; s++) {
      var filaSes = tablaSes.rows[s];
      if (claveNorm_(filaSes.ESTADO) !== 'ABIERTA') continue;
      var expMs = Date.parse(String(filaSes.EXPIRA_EN || ''));
      if (!expMs || ahoraMs >= expMs) continue;
      sesionesActivas.push({
        sesionId: String(filaSes.SESION_ID),
        anioLectivo:String(filaSes.ANIO_LECTIVO).trim(),
        codigoPrefijo: String(filaSes.CODIGO_PREFIJO || ''),
        etapasPermitidas: String(filaSes.ETAPAS_PERMITIDAS || '*'),
        nivelesPermitidos: String(filaSes.NIVELES_PERMITIDOS || '*'),
        gradosPermitidos: String(filaSes.GRADOS_PERMITIDOS || '*'),
        seccionesPermitidas: String(filaSes.SECCIONES_PERMITIDAS || '*'),
        descripcionAula: String(filaSes.DESCRIPCION_AULA || ''),
        creadaEn: String(filaSes.CREADA_EN || ''),
        expiraEn: String(filaSes.EXPIRA_EN || ''),
        grupos: (parseJsonSeguro_(filaSes.INSTRUMENTOS_AUTORIZADOS,{}).__jornada || {}).grupos || []
      });
    }

    var estudiantesAnio = 0;
    for (var p = 0; p < tablaPad.rows.length; p++) {
      var st = tablaPad.rows[p];
      var estEstado = claveNorm_(st.ESTADO || 'ACTIVO');
      if (String(st.ANIO_LECTIVO).trim() === anio && (estEstado === 'ACTIVO' || estEstado === 'MATRICULADO')) {
        estudiantesAnio++;
      }
    }

    return {
      ok: true,
      inicializada: true,
      urlWebApp: urlWebApp,
      esquemaVersion: String(cfg.ESQUEMA_VERSION || ECRE_ESQUEMA_.VERSION),
      institucion: {
        nombre: String(cfg.INSTITUCION_NOMBRE || 'I.E. N.° 22375 — Santa Rosa'),
        lugar: String(cfg.INSTITUCION_LUGAR || 'San José de los Molinos — Ica'),
        titulo: String(cfg.SISTEMA_TITULO || 'ECRE'),
        subtitulo: String(cfg.SISTEMA_SUBTITULO || 'Evaluación Censal Regional de Estudiantes'),
        anioLectivo: anio,
        duracionSesionMin: Number(cfg.SESION_DURACION_MIN) || 120
      },
      etapas: etapas,
      niveles: niveles,
      areasCatalogo: areas,
      resumenEtapas: resumenEtapas,
      totales: {
        estudiantesActivos: estudiantesAnio,
        evaluacionesAnio: evaluacionesAnio.length,
        respuestasRegistradas: totalRespuestasAnio,
        sesionesAbiertas: sesionesActivas.filter(function(s){return s.anioLectivo===anio;}).length
      },
      evaluaciones: evaluacionesAnio,
      gruposJornada: disponibles.flatMap(function(d){
        return d.secciones.map(function(sec){return {etapa:d.ev.ETAPA,grupo:[d.ev.NIVEL,d.ev.GRADO,sec].join('|')};});
      }).filter(function(d,i,arr){return arr.findIndex(function(a){return a.etapa===d.etapa && a.grupo===d.grupo;})===i;}),
      instrumentosJornada: Array.from(new Set(paqueteCat.evaluaciones.map(function(ev){return String(ev.ANIO_LECTIVO).trim();}))).flatMap(function(otroAnio) {
        return (otroAnio===anio ? disponibles : opcionesJornada_(ss,paqueteCat,otroAnio,tablaPad.rows)).flatMap(function(d) {
          return d.bloques.map(function(b){return {anioLectivo:otroAnio,etapa:d.ev.ETAPA,nivel:d.ev.NIVEL,grado:d.ev.GRADO,secciones:d.secciones,
            areaCodigo:d.ev.AREA_CODIGO,areaNombre:d.ev.AREA_NOMBRE,bloqueId:b.bloqueId,bloqueNombre:b.nombre,preguntas:b.cantidadPreguntas};});
        });
      }),
      sesionesActivas: sesionesActivas,
      actor: admin.actor,
      fechaHoraServidor: isoServidor_()
    };
  }

  function inicializarBaseAdmin_(payload) {
    var admin = exigirAdmin_(payload);
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_ADMIN_MS)) {
      return { ok: false, retryable: true, codigo: 'SERVIDOR_OCUPADO', mensaje: 'Servidor ocupado; reintente en unos segundos.' };
    }
    try {
      var ss = abrirLibro_();
      return inicializarEsquemaInterno_(ss, admin.actor);
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }
  }

  function areaDeInstrumento_(ev, areas) {
    var codigo = claveNorm_(ev.AREA_CODIGO);
    return areas.find(function(a) { return a.codigo === codigo || (a.alias || []).indexOf(codigo) >= 0; });
  }

  function areaHabilitada_(ev, areas) {
    var area = areaDeInstrumento_(ev,areas);
    return area ? area.activo !== false : !ev.INSTRUMENTO_JSON;
  }

  function idsColumna_(hoja, columna) {
    var col = hoja.getRange(1,1,1,hoja.getLastColumn()).getValues()[0].indexOf(columna)+1;
    var cantidad = hoja.getLastRow()-1;
    return col && cantidad ? hoja.getRange(2,col,cantidad,1).getValues().map(function(f){ return String(f[0]); }) : [];
  }

  function instrumentoVigente_(libro, ev) {
    var hoja = libro.getSheetByName('EVALUACIONES');
    var col = hoja.getRange(1,1,1,hoja.getLastColumn()).getValues()[0].indexOf('REEMPLAZA_ID')+1;
    if (col && hoja.getLastRow()>1 && hoja.getRange(2,col,hoja.getLastRow()-1,1).createTextFinder(String(ev.EVALUACION_ID))
      .matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll().length) return false;
    return areaHabilitada_(ev,parseJsonSeguro_(leerMapaConfig_(libro).AREAS_CATALOGO,[]));
  }

  function errorMotor_(mensaje, codigo) {
    var error = new Error(mensaje);
    error.code = codigo || 'MOTOR_INVALIDO';
    throw error;
  }

  function textoMotor_(v, max, etiqueta) {
    if (typeof v !== 'string' || !v.trim() || v.trim().length > max || /^[=+@-]|[\u0000-\u001f]/.test(v.trim()))
      errorMotor_(etiqueta + ' no válido.');
    return v.trim();
  }

  function bloquesMotor_(bloques) {
    if (!Array.isArray(bloques) || bloques.length < 1 || bloques.length > 32) errorMotor_('Indique entre 1 y 32 bloques.');
    var ids = new Set();
    return bloques.map(function(b) {
      if (!b || typeof b !== 'object' || !/^[A-Z0-9][A-Z0-9_-]{0,31}$/.test(b.id || '') || ids.has(b.id))
        errorMotor_('Cada bloque requiere un código único.');
      ids.add(b.id);
      if (!Number.isInteger(b.preguntas) || b.preguntas < 1 || b.preguntas > 200 ||
          !Array.isArray(b.alternativas) || !b.alternativas.length || b.alternativas.length > 24 ||
          ['blanco','obligatorio','activo'].some(function(k){ return typeof b[k] !== 'boolean'; }))
        errorMotor_('Revise cantidad, alternativas y opciones del bloque ' + b.id + '.');
      var alternativas = b.alternativas.map(function(v){ return claveNorm_(textoMotor_(v,40,'Alternativa')); });
      if (alternativas.indexOf('BLANCO') >= 0 || new Set(alternativas).size !== alternativas.length)
        errorMotor_('Las alternativas deben ser únicas; BLANCO se configura por separado.');
      return {id:b.id,nombre:textoMotor_(b.nombre,80,'Nombre del bloque'),preguntas:b.preguntas,alternativas:alternativas,
        blanco:b.blanco,obligatorio:b.obligatorio,activo:b.activo};
    });
  }

  function estadoMotor_(ss) {
    exigirEsquemaListo_(ss);
    var cfg = leerMapaConfig_(ss);
    var areas = parseJsonSeguro_(cfg.AREAS_CATALOGO,[]);
    var tabla = leerTabla_(ss.getSheetByName('EVALUACIONES'));
    if (JSON.stringify(tabla.headers) !== JSON.stringify(ECRE_ESQUEMA_.HOJAS.EVALUACIONES))
      errorMotor_('Inicialice las hojas para habilitar el motor.','MOTOR_ESQUEMA');
    var filasBloques = leerTabla_(ss.getSheetByName('BLOQUES')).rows;
    var reemplazadas = new Set(tabla.rows.map(function(ev){return String(ev.REEMPLAZA_ID || '');}));
    var respondidas = new Set(idsColumna_(ss.getSheetByName('RESPUESTAS'),'EVALUACION_ID'));
    var instrumentos = tabla.rows.map(function(ev) {
      var id = String(ev.EVALUACION_ID);
      var guardado = ev.INSTRUMENTO_JSON ? JSON.parse(ev.INSTRUMENTO_JSON) : null;
      var filas = filasBloques.filter(function(b){ return String(b.EVALUACION_ID) === id; });
      var bloques = guardado ? guardado.bloques : filas.length ? filas.sort(function(a,b){ return Number(a.ORDEN)-Number(b.ORDEN); }).map(function(b) {
        var activo = ['ACTIVO','HABILITADO','HABILITADA'].indexOf(claveNorm_(b.ESTADO)) >= 0;
        var forma = bloquesPara_(ev,[Object.assign({},b,{ESTADO:'HABILITADO'})])[0];
        return {id:forma.bloqueId,nombre:forma.nombre,preguntas:forma.cantidadPreguntas,alternativas:forma.alternativas,
          blanco:forma.permiteBlanco,obligatorio:forma.obligatorio,activo:activo};
      }) : bloquesPara_(ev,[]).map(function(b) {
        return {id:b.bloqueId,nombre:b.nombre,preguntas:b.cantidadPreguntas,alternativas:b.alternativas,
          blanco:b.permiteBlanco,obligatorio:b.obligatorio,activo:true};
      });
      return {id:id,anio:String(ev.ANIO_LECTIVO),etapa:claveNorm_(ev.ETAPA),nivel:claveNorm_(ev.NIVEL),grado:String(ev.GRADO),
        area:claveNorm_(ev.AREA_CODIGO),secciones:String(ev.SECCIONES_HABILITADAS || '*'),activo:claveNorm_(ev.ESTADO)==='HABILITADA',
        version:guardado ? guardado.version : 1, fecha:guardado && guardado.fecha || String(ev.ACTUALIZADO_EN || ''),
        autor:guardado && guardado.autor || '', motivo:guardado && guardado.motivo || '', reemplaza:String(ev.REEMPLAZA_ID || ''),
        archivado:reemplazadas.has(id),tieneRespuestas:respondidas.has(id),bloques:bloques,
        revision:sha256Hex_(JSON.stringify([ev,bloques]))};
    });
    return {ok:true,areas:areas,revisionAreas:sha256Hex_(JSON.stringify(areas)),anio:String(cfg.ANIO_LECTIVO),
      etapas:parseJsonSeguro_(cfg.ETAPAS_HABILITADAS,[]),niveles:parseJsonSeguro_(cfg.NIVELES_ESTRUCTURA,{}),
      plantillas:parseJsonSeguro_(cfg.PLANTILLAS_INSTRUMENTOS,{}),alternativasDefecto:parseJsonSeguro_(cfg.ALTERNATIVAS_DEFECTO,['A','B','C','D']),instrumentos:instrumentos};
  }

  function validarInstrumentoMotor_(c, estado) {
    if (!c || typeof c !== 'object' || typeof c.activo !== 'boolean' || !/^20\d{2}$/.test(c.anio || ''))
      errorMotor_('Complete el contexto y el estado del instrumento.');
    var grado = Object.prototype.hasOwnProperty.call(estado.niveles,c.nivel) && estado.niveles[c.nivel].grados.find(function(g){return String(g.grado)===c.grado;});
    var area = estado.areas.find(function(a){ return a.codigo===c.area; });
    if (!grado || !area || area.activo === false || (area.niveles || []).indexOf(c.nivel)<0 ||
        !estado.etapas.some(function(e){return e.codigo===c.etapa && e.activa !== false;}))
      errorMotor_('El nivel, grado, etapa o área no está habilitado.');
    var secciones = listaAlcance_(typeof c.secciones==='string' ? c.secciones : '');
    if (!secciones.length || (secciones.indexOf('*')>=0 ? secciones.length!==1 :
        secciones.some(function(sec){return (grado.secciones || []).indexOf(sec)<0;})))
      errorMotor_('Las secciones deben pertenecer al grado seleccionado.');
    var bloques = bloquesMotor_(c.bloques);
    if (c.activo && !bloques.some(function(b){return b.activo;})) errorMotor_('Un instrumento habilitado requiere un bloque habilitado.');
    return {anio:String(c.anio),etapa:c.etapa,nivel:c.nivel,grado:c.grado,area:area.codigo,nombreArea:area.nombre,
      secciones:secciones.join(','),activo:c.activo,bloques:bloques};
  }

  function guardarAreaMotor_(ss, p, estado, admin) {
    if (p.revision !== estado.revisionAreas) errorMotor_('El catálogo de áreas cambió. Vuelva a consultarlo.','MOTOR_CONFLICTO');
    var motivo = textoMotor_(p.motivo,200,'Motivo');
    var a = p.area;
    if (!a || !/^[A-Z][A-Z0-9_-]{0,23}$/.test(a.codigo || '') || typeof a.activo !== 'boolean' ||
        !Array.isArray(a.niveles) || !a.niveles.length || a.niveles.some(function(n){return !Object.prototype.hasOwnProperty.call(estado.niveles,n);}))
      errorMotor_('Revise código, estado y niveles del área.');
    var indice = p.codigoAnterior ? estado.areas.findIndex(function(item){return item.codigo===p.codigoAnterior;}) : -1;
    if (p.codigoAnterior && indice<0) errorMotor_('El área ya no existe.','MOTOR_CONFLICTO');
    if (estado.areas.some(function(item,i){return i!==indice && (item.codigo===a.codigo || (item.alias || []).indexOf(a.codigo)>=0);}))
      errorMotor_('El código ya corresponde a un área.');
    if (indice < 0 && estado.instrumentos.some(function(i){return i.area===a.codigo;})) errorMotor_('El código corresponde a un instrumento histórico.');
    var anterior = estado.areas[indice] || {};
    var alias = Array.from(new Set((anterior.alias || []).concat(anterior.codigo || []))).filter(function(c){return c!==a.codigo;});
    var area = {codigo:a.codigo,nombre:textoMotor_(a.nombre,80,'Nombre del área'),niveles:Array.from(new Set(a.niveles)),activo:a.activo,alias:alias};
    if (anterior.plantilla || a.plantilla) area.plantilla = a.plantilla ? bloquesMotor_(a.plantilla) : anterior.plantilla;
    if (indice < 0) estado.areas.push(area); else estado.areas[indice] = area;
    var json = JSON.stringify(estado.areas);
    if (json.length > 45000) errorMotor_('El catálogo excede el tamaño admitido.');
    var cfg = ss.getSheetByName('CONFIGURACION');
    var fila = buscarEntidad_(ss,'CONFIGURACION','CLAVE','AREAS_CATALOGO');
    if (!fila) errorMotor_('Inicialice el catálogo.','MOTOR_ESQUEMA');
    cfg.getRange(fila._rowNumber,2,1,5).setValues([[json,'JSON',fila.DESCRIPCION,isoServidor_(),admin.actor]]);
    env_().SpreadsheetApp.flush();
    cacheRemove_(CACHE_KEY_CATALOGO);
    auditar_(ss,{tipo:'AREA_CONFIGURADA',actor:admin.actor,resultado:'OK',codigo:area.codigo,detalle:motivo});
    return {ok:true,codigoArea:area.codigo};
  }

  function motorEvaluaciones_(p) {
    var admin = exigirAdmin_(p);
    if (p.accion === 'leer') return estadoMotor_(abrirLibro_());
    if (p.accion === 'validar') return {ok:true,instrumento:validarInstrumentoMotor_(p.instrumento,estadoMotor_(abrirLibro_()))};
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_ADMIN_MS)) return {ok:false,codigo:'SERVIDOR_OCUPADO',retryable:true};
    try {
      var ss = abrirLibro_();
      var estado = estadoMotor_(ss);
      if (p.accion === 'area') return guardarAreaMotor_(ss,p,estado,admin);
      if (['crear','editar','version'].indexOf(p.accion)<0) errorMotor_('Operación desconocida.');
      var c = validarInstrumentoMotor_(p.instrumento,estado);
      var motivo = textoMotor_(p.motivo,200,'Motivo');
      var actual = p.accion === 'crear' ? null : estado.instrumentos.find(function(i){return i.id===p.id;});
      if (p.accion !== 'crear' && (!actual || actual.archivado || actual.revision!==p.revision))
        errorMotor_('El instrumento cambió. Vuelva a consultarlo.','MOTOR_CONFLICTO');
      if (actual && actual.tieneRespuestas && p.accion==='editar')
        errorMotor_('El instrumento tiene respuestas. Cree una nueva versión.','MOTOR_HISTORICO');
      var area = estado.areas.find(function(a){return a.codigo===c.area;});
      function mismoContexto(i) {
        return i.anio===c.anio && i.etapa===c.etapa && i.nivel===c.nivel && i.grado===c.grado &&
          (i.area===c.area || (area.alias || []).indexOf(i.area)>=0);
      }
      if (p.accion==='version' && (!mismoContexto(actual) || actual.secciones!==c.secciones))
        errorMotor_('Una versión conserva su contexto y secciones. Para otro grupo, use Copiar.');
      if (estado.instrumentos.some(function(i) {
        return !i.archivado && i!==actual && mismoContexto(i) &&
          (i.secciones==='*' || c.secciones==='*' || i.secciones.split(',').some(function(sec){return c.secciones.split(',').indexOf(sec)>=0;}));
      })) errorMotor_('Ya existe un instrumento para una de las secciones del contexto.','MOTOR_DUPLICADO');
      var id = p.accion==='editar' ? actual.id : uuidCorto_('EV');
      var version = actual ? actual.version + (p.accion==='version' ? 1 : 0) : 1;
      var reemplaza = p.accion==='version' ? actual.id : actual && actual.reemplaza || '';
      var fecha = isoServidor_();
      var json = JSON.stringify({version:version,bloques:c.bloques,fecha:fecha,autor:admin.actor,motivo:motivo});
      if (json.length > 45000) errorMotor_('El instrumento excede el tamaño admitido.');
      var fila = [id,c.anio,c.etapa,c.nivel,c.grado,c.secciones,c.area,c.nombreArea,c.bloques[0].preguntas,
        JSON.stringify(c.bloques[0].alternativas),c.bloques[0].blanco?'SI':'NO',c.activo?'HABILITADA':'CERRADA',motivo,fecha,json,reemplaza];
      var hoja = ss.getSheetByName('EVALUACIONES');
      var n = p.accion==='editar' ? buscarEntidad_(ss,'EVALUACIONES','EVALUACION_ID',id)._rowNumber : hoja.getLastRow()+1;
      hoja.getRange(n,1,1,fila.length).setValues([fila]);
      env_().SpreadsheetApp.flush();
      cacheRemove_(CACHE_KEY_CATALOGO);
      auditar_(ss,{tipo:'INSTRUMENTO_'+p.accion.toUpperCase(),actor:admin.actor,evaluacionId:id,resultado:'OK',codigo:'VERSION_'+version,detalle:motivo});
      return {ok:true,id:id,version:version};
    } finally {
      lock.releaseLock();
    }
  }

  function prepararBloquesIniciales_(payload) {
    exigirAdmin_(payload);
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_ADMIN_MS)) return {ok:false, retryable:true, codigo:'SERVIDOR_OCUPADO'};
    try {
      var ss = abrirLibro_();
      exigirEsquemaListo_(ss);
      var hoja = ss.getSheetByName('BLOQUES');
      var tabla = leerTabla_(hoja);
      var respuestas = ss.getSheetByName('RESPUESTAS');
      var cabecera = ECRE_ESQUEMA_.HOJAS.RESPUESTAS;
      if (JSON.stringify(tabla.headers) !== JSON.stringify(ECRE_ESQUEMA_.HOJAS.BLOQUES) ||
          JSON.stringify(respuestas.getRange(1,1,1,cabecera.length).getValues()[0]) !== JSON.stringify(cabecera))
        return {ok:false, codigo:'ESQUEMA_PENDIENTE', mensaje:'Verifique los encabezados de BLOQUES y RESPUESTAS.'};

      var cfg = leerMapaConfig_(ss);
      var anio = String(payload.anioLectivo || '');
      if (!/^\d{4}$/.test(anio) || anio !== String(cfg.ANIO_LECTIVO))
        return {ok:false, codigo:'ANIO_INVALIDO', mensaje:'Aplique primero el año académico.'};
      var protegidas = new Set(tabla.rows.map(function (b) { return String(b.EVALUACION_ID).trim(); }));
      var total = respuestas.getLastRow()-1;
      if (total > 0) respuestas.getRange(2,3,total,1).getValues().forEach(function (fila) {
        protegidas.add(String(fila[0]).trim());
      });

      var filas = [], ids = new Set(), preservadas = 0, preparadas = 0;
      var fecha = isoServidor_();
      var plantillas = parseJsonSeguro_(cfg.PLANTILLAS_INSTRUMENTOS, {});
      var areas = parseJsonSeguro_(cfg.AREAS_CATALOGO, []);
      for (var ev of leerTabla_(ss.getSheetByName('EVALUACIONES')).rows) {
        var id = String(ev.EVALUACION_ID || '').trim();
        if (!id || ids.has(id))
          return {ok:false, codigo:'EVALUACION_INVALIDA', mensaje:'Revise los identificadores únicos de EVALUACIONES.'};
        ids.add(id);
        var codigo = claveNorm_(ev.AREA_CODIGO);
        var area = areaDeInstrumento_(ev,areas);
        var plantilla = area && area.plantilla;
        var base = Object.prototype.hasOwnProperty.call(plantillas,codigo) && plantillas[codigo];
        if (String(ev.ANIO_LECTIVO) !== anio || !areaHabilitada_(ev,areas) || (!plantilla && !base)) continue;
        if (protegidas.has(id) || ev.INSTRUMENTO_JSON) { preservadas++; continue; }
        var nuevas = plantilla ? plantilla.map(function (b,i) {
          return [b.id,id,b.id,b.nombre,i+1,b.preguntas,JSON.stringify(b.alternativas),b.blanco?'SI':'NO',
            b.obligatorio?'SI':'NO',b.activo?'HABILITADO':'CERRADO','1',fecha];
        }) : base.map(function (b,i) {
          return [b[0],id,b[0],b[1],i+1,b[2],ev.ALTERNATIVAS || cfg.ALTERNATIVAS_DEFECTO,ev.PERMITE_BLANCO || 'SI',
            'SI','HABILITADO','1',fecha];
        });
        bloquesPara_(ev,nuevas.map(function (fila) {
          return Object.fromEntries(tabla.headers.map(function (campo,i) { return [campo,fila[i]]; }));
        }));
        filas.push.apply(filas,nuevas);
        preparadas++;
      }
      if (filas.length) {
        hoja.getRange(hoja.getLastRow()+1,1,filas.length,tabla.headers.length).setValues(filas);
        env_().SpreadsheetApp.flush();
      }
      return {ok:true, evaluacionesPreparadas:preparadas, evaluacionesPreservadas:preservadas, bloquesAgregados:filas.length};
    } finally {
      lock.releaseLock();
    }
  }

  function guardarConfiguracionAnio_(payload) {
    var admin = exigirAdmin_(payload);
    var anio = textoLimpio_(payload && payload.anioLectivo, 10);
    if (!/^\d{4}$/.test(anio) || Number(anio) < 2024 || Number(anio) > 2100) {
      return { ok: false, codigo: 'ANIO_INVALIDO', mensaje: 'Ingrese un año académico válido de cuatro dígitos (por ejemplo, 2026 o 2027).' };
    }
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_ADMIN_MS)) {
      return { ok: false, retryable: true, codigo: 'SERVIDOR_OCUPADO', mensaje: 'Servidor ocupado; reintente.' };
    }
    try {
      var ss = abrirLibro_();
      exigirEsquemaListo_(ss);
      var sh = ss.getSheetByName('CONFIGURACION');
      var t = leerTabla_(sh);
      var ts = isoServidor_();
      var filaExistente = null;
      for (var i = 0; i < t.rows.length; i++) {
        if (claveNorm_(t.rows[i].CLAVE) === 'ANIO_LECTIVO') {
          filaExistente = t.rows[i];
          break;
        }
      }
      if (filaExistente) {
        var colVal = t.headers.indexOf('VALOR') + 1;
        var colAct = t.headers.indexOf('ACTUALIZADO_EN') + 1;
        var colPor = t.headers.indexOf('ACTUALIZADO_POR') + 1;
        if (colVal > 0) sh.getRange(filaExistente._rowNumber, colVal).setValue(anio);
        if (colAct > 0) sh.getRange(filaExistente._rowNumber, colAct).setValue(ts);
        if (colPor > 0) sh.getRange(filaExistente._rowNumber, colPor).setValue(admin.actor);
      } else {
        sh.appendRow(['ANIO_LECTIVO', anio, 'NUMERO', 'Año académico activo configurable', ts, admin.actor]);
      }
      cacheRemove_(CACHE_KEY_CATALOGO);
      if (typeof env_().SpreadsheetApp.flush === 'function') env_().SpreadsheetApp.flush();
      auditar_(ss, {
        tipo: 'ANIO_ACTUALIZADO', actor: admin.actor, resultado: 'OK', codigo: 'ANIO_OK', detalle: 'ANIO_LECTIVO=' + anio
      });
      return { ok: true, anioLectivo: anio, fechaHoraServidor: ts };
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }
  }

  function opcionesJornada_(ss, paquete, anio, padron) {
    var cfg = paquete.cfg;
    var etapas = new Set(parseJsonSeguro_(cfg.ETAPAS_HABILITADAS,[]).filter(function(e){return e.activa!==false;}).map(function(e){return e.codigo;}));
    var niveles = parseJsonSeguro_(cfg.NIVELES_ESTRUCTURA,{});
    var areas = parseJsonSeguro_(cfg.AREAS_CATALOGO,[]);
    var reemplazadas = new Set(paquete.evaluaciones.map(function(ev){return ev.REEMPLAZA_ID;}));
    var bloques = leerTabla_(ss.getSheetByName('BLOQUES')).rows;
    var aulas = new Set(padron.filter(function(st){
      return String(st.ANIO_LECTIVO)===anio && ['ACTIVO','MATRICULADO'].indexOf(claveNorm_(st.ESTADO || 'ACTIVO'))>=0;
    }).map(function(st){return [claveNorm_(st.NIVEL),String(st.GRADO),seccionNorm_(st.SECCION)].join('|');}));
    var disponibles = [];
    paquete.evaluaciones.forEach(function(ev){
      if (ev.ANIO_LECTIVO!==anio || ev.ESTADO!=='HABILITADA' || !etapas.has(ev.ETAPA) ||
          reemplazadas.has(ev.EVALUACION_ID) || !areaHabilitada_(ev,areas)) return;
      var nivel = niveles[ev.NIVEL];
      var grado = nivel && nivel.grados.find(function(g){return String(g.grado)===ev.GRADO;});
      if (!grado) return;
      var autorizadas = listaAlcance_(ev.SECCIONES_HABILITADAS);
      var secciones = grado.secciones.map(seccionNorm_).filter(function(sec){
        return aulas.has([ev.NIVEL,ev.GRADO,sec].join('|')) && permiteEnLista_(autorizadas,sec);
      });
      var activos;
      try { activos = bloquesPara_(ev,bloques); }
      catch (_) { return; } // Un instrumento incompleto no puede autorizar una jornada.
      if (secciones.length && activos.length) disponibles.push({ev:ev,secciones:secciones,bloques:activos});
    });
    return disponibles;
  }

  function filtroJornada_(valor, permitidos) {
    if (valor == null || valor === '*') return ['*'];
    if (typeof valor !== 'string' || !valor.trim()) return null;
    var partes = valor.split(',').map(function(p){return claveNorm_(p)==='UNICA' ? 'ÚNICA' : claveNorm_(p);});
    return partes.every(function(p){return p && permitidos.has(p);}) ? Array.from(new Set(partes)) : null;
  }

  function resolverJornada_(ss, paquete, anio, p, exigirFijo) {
    var cfg = paquete.cfg;
    var niveles = parseJsonSeguro_(cfg.NIVELES_ESTRUCTURA,{});
    var gradosInstitucion = new Set(), seccionesInstitucion = new Set();
    Object.keys(niveles).forEach(function(n){
      niveles[n].grados.forEach(function(g){
        gradosInstitucion.add(String(g.grado));
        g.secciones.forEach(function(sec){seccionesInstitucion.add(seccionNorm_(sec));});
      });
    });
    var filtros = [
      filtroJornada_(p.etapasPermitidas,new Set(parseJsonSeguro_(cfg.ETAPAS_HABILITADAS,[]).filter(function(e){return e.activa!==false;}).map(function(e){return e.codigo;}))),
      filtroJornada_(p.nivelesPermitidos,new Set(Object.keys(niveles))),
      filtroJornada_(p.gradosPermitidos,gradosInstitucion),
      filtroJornada_(p.seccionesPermitidas,seccionesInstitucion),
      filtroJornada_(p.evaluacionesPermitidas,new Set(paquete.evaluaciones.map(function(ev){return claveNorm_(ev.EVALUACION_ID);})))
    ];
    var usaGrupos = Object.prototype.hasOwnProperty.call(p,'grupos');
    if (filtros.some(function(f){return !f;}) || (usaGrupos ? !Array.isArray(p.grupos) || !p.grupos.length ||
        p.grupos.some(function(g){return typeof g!=='string';}) : p.gradosPermitidos == null || p.seccionesPermitidas == null))
      return {ok:false,codigo:'ALCANCE_INVALIDO',mensaje:'Seleccione grados y secciones válidos de la jornada.'};

    var solicitaFijo = exigirFijo || Object.prototype.hasOwnProperty.call(p,'areaCodigo') || Object.prototype.hasOwnProperty.call(p,'bloqueId');
    if (solicitaFijo && (!p.areaCodigo || !p.bloqueId || filtros[0].length!==1 || filtros[0][0]==='*' || filtros[1].length!==1 || filtros[1][0]==='*'))
      return {ok:false,codigo:'INSTRUMENTO_REQUERIDO',mensaje:'Seleccione una etapa, un nivel, un área y un bloque.'};
    var fijo = solicitaFijo ? {areaCodigo:p.areaCodigo,bloqueId:p.bloqueId,revisiones:Object.create(null)} : null;
    var elegidos = usaGrupos ? new Set(p.grupos) : null;
    var grupos = new Set(), gruposPorEvaluacion = Object.create(null), instrumentos = Object.create(null), etapas = new Set();
    opcionesJornada_(ss,paquete,anio,leerTabla_(ss.getSheetByName('PADRON')).rows).forEach(function(d){
      var ev = d.ev;
      if (!permiteEnLista_(filtros[0],ev.ETAPA) || !permiteEnLista_(filtros[1],ev.NIVEL) ||
          !permiteEnLista_(filtros[2],ev.GRADO) || !permiteEnLista_(filtros[4],claveNorm_(ev.EVALUACION_ID))) return;
      var compatibles = d.secciones.filter(function(sec){
        var grupo = [ev.NIVEL,ev.GRADO,sec].join('|');
        return permiteEnLista_(filtros[3],sec) && (!elegidos || elegidos.has(grupo));
      });
      if (!compatibles.length) return;
      if (fijo) {
        var bloque = ev.AREA_CODIGO===fijo.areaCodigo && d.bloques.find(function(b){return b.bloqueId===fijo.bloqueId;});
        if (!bloque) return;
        fijo.revisiones[ev.EVALUACION_ID] = bloque.revision;
      }
      gruposPorEvaluacion[ev.EVALUACION_ID] = compatibles;
      compatibles.forEach(function(sec){
        var grupo=[ev.NIVEL,ev.GRADO,sec].join('|');
        if (fijo && grupos.has(grupo)) fijo.ambiguo=true;
        grupos.add(grupo);
      });
      if (ev.INSTRUMENTO_JSON) instrumentos[ev.EVALUACION_ID] = marcaInstrumento_(ev);
      etapas.add(ev.ETAPA);
    });
    if (fijo && fijo.ambiguo) return {ok:false,codigo:'INSTRUMENTO_AMBIGUO',mensaje:'Revise los instrumentos superpuestos antes de iniciar.'};
    if (elegidos && Array.from(elegidos).some(function(g){return !grupos.has(g);}))
      return {ok:false,codigo:'GRUPOS_NO_DISPONIBLES',mensaje:'Uno o más grupos no tienen una evaluación disponible para esta jornada.'};
    if (!grupos.size) return {ok:false,codigo:'JORNADA_SIN_EVALUACIONES',mensaje:'No hay evaluaciones habilitadas para los grupos solicitados.'};
    var partes = Array.from(grupos).map(function(g){return g.split('|');});
    if (!filtros.slice(1,4).every(function(f,i){return f.every(function(v){return v==='*' || partes.some(function(g){return g[i]===v;});});}))
      return {ok:false,codigo:'GRUPOS_NO_DISPONIBLES',mensaje:'Uno o más grados o secciones no están disponibles.'};
    return {ok:true,grupos:Array.from(grupos),etapas:Array.from(etapas).join(','),
      niveles:Array.from(new Set(partes.map(function(g){return g[0];}))).join(','),
      grados:Array.from(new Set(partes.map(function(g){return g[1];}))).join(','),
      secciones:Array.from(new Set(partes.map(function(g){return g[2];}))).join(','),
      evaluaciones:filtros[4].join(','),instrumentos:instrumentos,gruposPorEvaluacion:gruposPorEvaluacion,fijo:fijo};
  }

  function crearSesionDigitacion_(payload, exigirFijo) {
    var admin = exigirAdmin_(payload);
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_ADMIN_MS)) {
      return { ok: false, retryable: true, codigo: 'SERVIDOR_OCUPADO', mensaje: 'Servidor ocupado; reintente.' };
    }
    try {
      var ss = abrirLibro_();
      exigirEsquemaListo_(ss);
      var cfg = leerMapaConfig_(ss);
      var anio = textoLimpio_(payload.anioLectivo || cfg.ANIO_LECTIVO || ahora_().getFullYear(), 10);
      var duracionMin = Number(payload.duracionMin == null ? (cfg.SESION_DURACION_MIN || 120) : payload.duracionMin);
      if (!Number.isInteger(duracionMin) || duracionMin<10 || duracionMin>720)
        return {ok:false,codigo:'VIGENCIA_INVALIDA',mensaje:'Indique una vigencia de 10 a 720 minutos.'};
      var alcance = resolverJornada_(ss,obtenerCatalogoOptimizado_(ss,true),anio,payload,exigirFijo);
      if (!alcance.ok) return alcance;
      var etapas=alcance.etapas, niveles=alcance.niveles, grados=alcance.grados, secciones=alcance.secciones, evaluaciones=alcance.evaluaciones;
      var descripcion = textoLimpio_(payload.descripcionAula || 'Aula de Innovación Pedagógica', 120);

      var e = env_();
      var entropia = (e.Utilities && typeof e.Utilities.getUuid === 'function'
        ? (e.Utilities.getUuid() + e.Utilities.getUuid())
        : (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2))
      ).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      var sesionId = 'SES-' + entropia.slice(0, 10);
      var secreto1 = entropia.slice(10, 16) || uuidCorto_('').slice(0, 6);
      var secreto2 = entropia.slice(16, 22) || uuidCorto_('').slice(6, 12);
      var tokenPlano = 'ECRE-' + secreto1 + '-' + secreto2;
      var tokenHash = sha256Hex_(tokenPlano);
      var prefijo = 'ECRE-' + secreto1.slice(0, 3) + '***';

      var ahoraFecha = ahora_();
      var creadaEn = isoServidor_(ahoraFecha);
      var expiraEn = isoServidor_(new Date(ahoraFecha.getTime() + duracionMin * 60 * 1000));

      var shSes = ss.getSheetByName('SESIONES');
      alcance.instrumentos.__jornada = {grupos:alcance.grupos,porEvaluacion:alcance.gruposPorEvaluacion,fijo:alcance.fijo};
      var pins = JSON.stringify(alcance.instrumentos);
      if (pins.length > 45000) return {ok:false,codigo:'ALCANCE_EXTENSO',mensaje:'Limite la sesión a menos instrumentos.'};
      var columnasSesion = shSes.getRange(1,1,1,shSes.getLastColumn()).getValues()[0];
      if (columnasSesion.indexOf('INSTRUMENTOS_AUTORIZADOS') !== 15) return {ok:false,codigo:'ESQUEMA_PENDIENTE',mensaje:'Inicialice las hojas antes de crear sesiones.'};
      shSes.appendRow([
        sesionId, tokenHash, prefijo, anio,
        etapas, niveles, grados, secciones, evaluaciones,
        descripcion, 'ABIERTA', creadaEn, expiraEn, admin.actor, '', pins
      ]);
      if (typeof env_().SpreadsheetApp.flush === 'function') env_().SpreadsheetApp.flush();

      auditar_(ss, {
        tipo: 'SESION_CREADA', actor: admin.actor, sesionId: sesionId,
        resultado: 'OK', codigo: 'SESION_ABIERTA', detalle: 'Etapas=' + etapas + ';Niveles=' + niveles + ';Expira=' + expiraEn
      });

      return {
        ok: true,
        sesionId: sesionId,
        sesionToken: tokenPlano,
        codigoPrefijo: prefijo,
        anioLectivo: anio,
        etapasPermitidas: etapas,
        nivelesPermitidos: niveles,
        gradosPermitidos: grados,
        seccionesPermitidas: secciones,
        descripcionAula: descripcion,
        creadaEn: creadaEn,
        expiraEn: expiraEn
      };
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }
  }

  function conciliarEnvio_(p) {
    exigirAdmin_(p);
    var id = String(p.sesionId || ''), solicitud = String(p.solicitudId || '');
    if (!/^SES-[A-Z0-9]+$/.test(id) || !/^[A-Za-z0-9_-]{8,80}$/.test(solicitud))
      return {ok:false,codigo:'REFERENCIA_INVALIDA',mensaje:'Revise las referencias de la jornada y el envío.'};
    var lock=env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_ADMIN_MS)) return {ok:false,codigo:'SERVIDOR_OCUPADO',mensaje:'Vuelva a consultar en unos segundos.'};
    try {
      var ss=abrirLibro_();
      var sesion=buscarEntidad_(ss,'SESIONES','SESION_ID',id);
      if (!sesion) return {ok:false,codigo:'SESION_INVALIDA',mensaje:'No se encontró la jornada.'};
      if (claveNorm_(sesion.ESTADO)==='ABIERTA' && Date.parse(sesion.EXPIRA_EN)>ahora_().getTime())
        return {ok:false,codigo:'JORNADA_ABIERTA',mensaje:'La jornada sigue activa. Use la verificación desde el formulario.'};
      var hoja=ss.getSheetByName('RESPUESTAS');
      var filas=filasCoincidentes_(hoja,hoja.getLastRow(),2,solicitud);
      var f=filas[0];
      if (!f) return {ok:true,encontrado:false,estado:'NO_REGISTRADO'};
      var respuestas=f && parseJsonSeguro_(f[16],null);
      var evalFila=f && buscarEntidad_(ss,'EVALUACIONES','EVALUACION_ID',String(f[2]));
      var bloque=f && parseJsonSeguro_(f[24],null);
      var recibo=filas.length===1 && f[17]===id && evalFila && Array.isArray(respuestas) &&
        verificarRecibo_(hoja,{sesionId:id},bloque ? {bloqueId:bloque.bloqueId,bloqueVersion:bloque.version,bloqueRevision:bloque.revision} : {},
          solicitud,String(f[2]),String(f[10]),String(f[7]),respuestas,evalFila);
      if (!recibo || !recibo.ok || !recibo.encontrado || !recibo.registroId || !Number.isFinite(Date.parse(recibo.fechaHoraServidor)))
        return {ok:false,codigo:'REVISION_REQUERIDA',mensaje:'El envío requiere revisión administrativa.'};
      return {ok:true,encontrado:true,estado:'REGISTRADO',registroId:recibo.registroId,fechaHoraServidor:recibo.fechaHoraServidor};
    } finally { lock.releaseLock(); }
  }

  function cerrarSesionDigitacion_(payload) {
    var admin = exigirAdmin_(payload);
    var sesionId = textoLimpio_(payload && payload.sesionId, 60);
    if (!sesionId) return { ok: false, codigo: 'SESION_INVALIDA', mensaje: 'Indique la sesión a cerrar.' };
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(LOCK_WAIT_ADMIN_MS)) {
      return { ok: false, retryable: true, codigo: 'SERVIDOR_OCUPADO', mensaje: 'Servidor ocupado; reintente.' };
    }
    try {
      var ss = abrirLibro_();
      exigirEsquemaListo_(ss);
      var shSes = ss.getSheetByName('SESIONES');
      var t = leerTabla_(shSes);
      var fila = null;
      for (var i = 0; i < t.rows.length; i++) {
        if (String(t.rows[i].SESION_ID) === sesionId) {
          fila = t.rows[i];
          break;
        }
      }
      if (!fila) return { ok: false, codigo: 'SESION_NO_ENCONTRADA', mensaje: 'No se encontró la sesión indicada.' };
      var colEstado = t.headers.indexOf('ESTADO') + 1;
      var colCerrada = t.headers.indexOf('CERRADA_EN') + 1;
      var ts = isoServidor_();
      if (colEstado > 0) shSes.getRange(fila._rowNumber, colEstado).setValue('CERRADA');
      if (colCerrada > 0) shSes.getRange(fila._rowNumber, colCerrada).setValue(ts);
      cachePutJson_('ecre_ses_cerrada_' + sesionId, { cerradaEn: ts }, 21600);
      if (typeof env_().SpreadsheetApp.flush === 'function') env_().SpreadsheetApp.flush();
      auditar_(ss, {
        tipo: 'SESION_CERRADA', actor: admin.actor, sesionId: sesionId,
        resultado: 'OK', codigo: 'SESION_CERRADA', detalle: 'Cerrada manualmente'
      });
      return { ok: true, sesionId: sesionId, cerradaEn: ts };
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }
  }

  function servirVista_(e) {
    var vista = claveNorm_(e && e.parameter && e.parameter.vista);
    var htmlSvc = env_().HtmlService;
    var archivo = (vista === 'MENU' || vista === 'PANEL') ? 'Menu' : 'Digitacion';
    var titulo = archivo === 'Menu'
      ? 'ECRE — Menú Principal · I.E. N.° 22375 Santa Rosa'
      : 'ECRE — Formulario de Digitación · I.E. N.° 22375 Santa Rosa';
    return htmlSvc.createHtmlOutputFromFile(archivo)
      .setTitle(titulo)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(htmlSvc.XFrameOptionsMode.DEFAULT);
  }

  function configurarClaveInicialPropietario_(nuevaClave, spreadsheetIdOpcional) {
    var s = env_().Session;
    var activo = s && s.getActiveUser ? textoLimpio_(s.getActiveUser().getEmail(), 120).toLowerCase() : '';
    var efectivo = s && s.getEffectiveUser ? textoLimpio_(s.getEffectiveUser().getEmail(), 120).toLowerCase() : '';
    if (!activo || !efectivo || activo !== efectivo) {
      throw new Error('Operación exclusiva para ejecución directa del propietario en el editor de Apps Script.');
    }
    var p = props_();
    if (p.getProperty('ECRE_ADMIN_CLAVE_HASH')) {
      throw new Error('ECRE_ADMIN_CLAVE_HASH ya existe. Modifíquelo manualmente desde Configuración del proyecto > Propiedades del script si requiere rotación.');
    }
    var clave = String(nuevaClave || '').trim();
    if (clave.length < 8) {
      throw new Error('Defina una clave administrativa de al menos 8 caracteres.');
    }
    var salt = uuidCorto_('SALT');
    var hash = sha256Hex_(salt + ':' + clave);
    p.setProperty('ECRE_ADMIN_SALT', salt);
    p.setProperty('ECRE_ADMIN_CLAVE_HASH', hash);
    p.setProperty('ECRE_ADMIN_EMAILS', activo);
    if (spreadsheetIdOpcional) {
      p.setProperty('ECRE_SPREADSHEET_ID', String(spreadsheetIdOpcional).trim());
    }
    var ss = abrirLibro_();
    return inicializarEsquemaInterno_(ss, activo);
  }

  function ejecutarSeguro_(fn) {
    try {
      return fn();
    } catch (err) {
      var codigo = err && err.code ? String(err.code) : 'ERROR_SERVIDOR';
      var publicos = ['ADMIN_NO_AUTORIZADO', 'LIBRO_NO_CONFIGURADO', 'BASE_NO_INICIALIZADA'];
      if (/^MOTOR_/.test(codigo)) publicos.push(codigo);
      var mensaje = publicos.indexOf(codigo) !== -1
        ? String(err.message)
        : 'No se pudo completar la operación en el servidor ECRE.';
      return {
        ok: false,
        codigo: codigo,
        retryable: codigo === 'SERVIDOR_OCUPADO' || codigo === 'ERROR_SERVIDOR',
        mensaje: mensaje
      };
    }
  }

  return {
    doGet: servirVista_,
    autenticarAdmin: function (p) { return ejecutarSeguro_(function () { return autenticarAdmin_(p); }); },
    obtenerEstadoMenu: function (p) { return ejecutarSeguro_(function () { return obtenerEstadoMenu_(p); }); },
    inicializarBase: function (p) { return ejecutarSeguro_(function () { return inicializarBaseAdmin_(p); }); },
    motorEvaluaciones: function (p) { return ejecutarSeguro_(function () { return motorEvaluaciones_(p); }); },
    prepararBloquesIniciales: function (p) { return ejecutarSeguro_(function () { return prepararBloquesIniciales_(p); }); },
    guardarConfiguracionAnio: function (p) { return ejecutarSeguro_(function () { return guardarConfiguracionAnio_(p); }); },
    crearSesionDigitacion: function (p, exigirFijo) { return ejecutarSeguro_(function () { return crearSesionDigitacion_(p, exigirFijo); }); },
    conciliarEnvio: function (p) { return ejecutarSeguro_(function () { return conciliarEnvio_(p); }); },
    cerrarSesionDigitacion: function (p) { return ejecutarSeguro_(function () { return cerrarSesionDigitacion_(p); }); },
    validarSesionDigitacion: function (p) { return ejecutarSeguro_(function () { return validarSesionDigitacion_(p); }); },
    listarEstudiantesDigitacion: function (p) { return ejecutarSeguro_(function () { return listarEstudiantesDigitacion_(p); }); },
    verificarSolicitudDigitacion: function (p) { return ejecutarSeguro_(function () { return verificarSolicitudDigitacion_(p); }); },
    guardarRespuestasDigitacion: function (p) { return ejecutarSeguro_(function () { return guardarRespuestasDigitacion_(p); }); },
    configurarClaveInicialPropietario: configurarClaveInicialPropietario_,
    esquema: ECRE_ESQUEMA_
  };
}

var ECRE_MOTOR_GLOBAL_ = null;
function motorEcre_() {
  if (!ECRE_MOTOR_GLOBAL_) ECRE_MOTOR_GLOBAL_ = crearMotorEcre_(null);
  return ECRE_MOTOR_GLOBAL_;
}

/* Puntos de entrada públicos para Google Apps Script (Web App y google.script.run) */
function doGet(e) { return motorEcre_().doGet(e); }
function ecreAutenticarAdmin(payload) { return motorEcre_().autenticarAdmin(payload); }
function ecreObtenerEstadoMenu(payload) { return motorEcre_().obtenerEstadoMenu(payload); }
function ecreInicializarBase(payload) { return motorEcre_().inicializarBase(payload); }
function ecreMotorEvaluaciones(payload) { return motorEcre_().motorEvaluaciones(payload); }
function ecrePrepararBloquesIniciales(payload) { return motorEcre_().prepararBloquesIniciales(payload); }
function ecreGuardarConfiguracionAnio(payload) { return motorEcre_().guardarConfiguracionAnio(payload); }
function ecreCrearSesionDigitacion(payload) { return motorEcre_().crearSesionDigitacion(payload,true); }
function ecreConciliarEnvio(payload) { return motorEcre_().conciliarEnvio(payload); }
function ecreCerrarSesionDigitacion(payload) { return motorEcre_().cerrarSesionDigitacion(payload); }
function ecreSincronizarMenu(payload) { return motorEcre_().obtenerEstadoMenu(payload); }
function ecreValidarSesionDigitacion(payload) { return motorEcre_().validarSesionDigitacion(payload); }
function ecreListarEstudiantesDigitacion(payload) { return motorEcre_().listarEstudiantesDigitacion(payload); }
function ecreVerificarSolicitudDigitacion(payload) { return motorEcre_().verificarSolicitudDigitacion(payload); }
function ecreGuardarRespuestasDigitacion(payload) { return motorEcre_().guardarRespuestasDigitacion(payload); }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ECRE_ESQUEMA: ECRE_ESQUEMA_,
    ecreConfigPorDefecto: ecreConfigPorDefecto_,
    crearMotorEcre: crearMotorEcre_
  };
}
