/* ECRE 1.0 — Backend independiente Google Apps Script · I.E. N.° 22375 Santa Rosa */
'use strict';

var ECRE_ESQUEMA_ = {
  VERSION: '1.0.0',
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
      'ESTADO', 'DESCRIPCION', 'ACTUALIZADO_EN'
    ],
    RESPUESTAS: [
      'REGISTRO_ID', 'SOLICITUD_ID', 'EVALUACION_ID', 'ANIO_LECTIVO',
      'ETAPA', 'NIVEL', 'GRADO', 'SECCION', 'AREA_CODIGO', 'AREA_NOMBRE',
      'ESTUDIANTE_ID', 'ESTUDIANTE_NOMBRE', 'CANTIDAD_PREGUNTAS',
      'CONTEO_MARCADAS', 'CONTEO_BLANCO', 'RESPUESTAS_CADENA', 'RESPUESTAS_JSON',
      'SESION_ID', 'ESTACION', 'FECHA_HORA_SERVIDOR', 'INTEGRIDAD_SHA256', 'ESTADO_REGISTRO'
    ],
    SESIONES: [
      'SESION_ID', 'TOKEN_HASH', 'CODIGO_PREFIJO', 'ANIO_LECTIVO',
      'ETAPAS_PERMITIDAS', 'NIVELES_PERMITIDOS', 'GRADOS_PERMITIDOS',
      'SECCIONES_PERMITIDAS', 'EVALUACIONES_PERMITIDAS', 'DESCRIPCION_AULA',
      'ESTADO', 'CREADA_EN', 'EXPIRA_EN', 'CREADA_POR', 'CERRADA_EN'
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
  function env_() {
    if (customEnv) return customEnv;
    return {
      SpreadsheetApp: SpreadsheetApp,
      LockService: LockService,
      PropertiesService: PropertiesService,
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
      var sh = ss.getSheetByName('AUDITORIA');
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
    /* Si el propietario ejecuta autenticado con su cuenta Google autorizada en ECRE_ADMIN_EMAILS */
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

  function alternativasDeEval_(raw) {
    var texto = textoLimpio_(raw, 80);
    if (!texto) return ['A', 'B', 'C', 'D'];
    if (texto.charAt(0) === '[') {
      var arr = parseJsonSeguro_(texto, ['A', 'B', 'C', 'D']);
      return arr.map(claveNorm_).filter(Boolean);
    }
    return texto.split(',').map(claveNorm_).filter(Boolean);
  }

  function validarSesionInterna_(ss, sesionToken) {
    var limpio = textoLimpio_(sesionToken, 160);
    if (!limpio) {
      return { ok: false, codigo: 'SESION_REQUERIDA', mensaje: 'Ingrese el código de autorización temporal de digitación.' };
    }
    var tokenHash = sha256Hex_(limpio);
    var shSes = ss.getSheetByName('SESIONES');
    var tabla = leerTabla_(shSes);
    var encontrada = null;
    for (var i = 0; i < tabla.rows.length; i++) {
      if (String(tabla.rows[i].TOKEN_HASH || '') === tokenHash) {
        encontrada = tabla.rows[i];
        break;
      }
    }
    if (!encontrada) {
      auditar_(ss, { tipo: 'SESION_INVALIDA', actor: 'DIGITACION', resultado: 'RECHAZADO', codigo: 'SESION_INVALIDA', detalle: 'Token desconocido' });
      return { ok: false, codigo: 'SESION_INVALIDA', mensaje: 'El código de sesión ingresado no es válido.' };
    }
    var estado = claveNorm_(encontrada.ESTADO);
    if (estado !== 'ABIERTA') {
      auditar_(ss, {
        tipo: 'SESION_NO_ABIERTA', actor: 'DIGITACION', sesionId: encontrada.SESION_ID,
        resultado: 'RECHAZADO', codigo: 'SESION_CERRADA', detalle: 'Estado=' + estado
      });
      return { ok: false, codigo: 'SESION_CERRADA', mensaje: 'La sesión de digitación se encuentra cerrada.' };
    }
    var expMs = Date.parse(String(encontrada.EXPIRA_EN || ''));
    if (!expMs || ahora_().getTime() >= expMs) {
      var colEstado = tabla.headers.indexOf('ESTADO') + 1;
      if (colEstado > 0) shSes.getRange(encontrada._rowNumber, colEstado).setValue('EXPIRADA');
      auditar_(ss, {
        tipo: 'SESION_EXPIRADA', actor: 'DIGITACION', sesionId: encontrada.SESION_ID,
        resultado: 'RECHAZADO', codigo: 'SESION_EXPIRADA', detalle: 'Expiró=' + encontrada.EXPIRA_EN
      });
      return { ok: false, codigo: 'SESION_EXPIRADA', mensaje: 'La sesión temporal de digitación ha expirado. Solicite una nueva autorización al docente PIP.' };
    }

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
        evaluaciones: listaAlcance_(encontrada.EVALUACIONES_PERMITIDAS)
      }
    };
  }

  function evaluacionPermitidaEnSesion_(ev, ses) {
    if (claveNorm_(ev.ESTADO) !== 'HABILITADA') return false;
    if (String(ev.ANIO_LECTIVO).trim() !== String(ses.anioLectivo).trim()) return false;
    if (!permiteEnLista_(ses.etapas, claveNorm_(ev.ETAPA))) return false;
    if (!permiteEnLista_(ses.niveles, claveNorm_(ev.NIVEL))) return false;
    if (!permiteEnLista_(ses.grados, claveNorm_(ev.GRADO))) return false;
    if (!permiteEnLista_(ses.evaluaciones, claveNorm_(ev.EVALUACION_ID))) return false;
    return true;
  }

  function validarSesionDigitacion_(payload) {
    var ss = abrirLibro_();
    exigirEsquemaListo_(ss);
    var token = payload && typeof payload === 'object' ? payload.sesionToken : '';
    var ver = validarSesionInterna_(ss, token);
    if (!ver.ok) return ver;

    var ses = ver.sesion;
    var cfg = leerMapaConfig_(ss);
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

    var areasCfg = parseJsonSeguro_(cfg.AREAS_CATALOGO, []);
    var tablaEval = leerTabla_(ss.getSheetByName('EVALUACIONES'));
    var evaluaciones = [];
    for (var i = 0; i < tablaEval.rows.length; i++) {
      var ev = tablaEval.rows[i];
      if (!evaluacionPermitidaEnSesion_(ev, ses)) continue;
      var seccionesEv = listaAlcance_(ev.SECCIONES_HABILITADAS).filter(function (s) {
        return s === '*' || permiteEnLista_(ses.secciones, s);
      });
      if (seccionesEv.length === 0) continue;
      var cant = parseInt(ev.CANTIDAD_PREGUNTAS, 10);
      if (!cant || cant < 1 || cant > 200) continue;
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
        areaNombre: textoLimpio_(ev.AREA_NOMBRE, 80),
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
        anioLectivo: ses.anioLectivo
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
    var ss = abrirLibro_();
    exigirEsquemaListo_(ss);
    var ver = validarSesionInterna_(ss, payload.sesionToken);
    if (!ver.ok) return ver;
    var ses = ver.sesion;

    var nivel = claveNorm_(payload.nivel);
    var grado = textoLimpio_(payload.grado, 10);
    var seccion = seccionNorm_(payload.seccion);
    if (!nivel || !grado || !seccion) {
      return { ok: false, codigo: 'FILTRO_INCOMPLETO', mensaje: 'Seleccione nivel, grado y sección.' };
    }
    if (!permiteEnLista_(ses.niveles, nivel) || !permiteEnLista_(ses.grados, claveNorm_(grado)) || !permiteEnLista_(ses.secciones, seccion)) {
      auditar_(ss, {
        tipo: 'LISTADO_FUERA_DE_ALCANCE', actor: 'DIGITACION', sesionId: ses.sesionId,
        resultado: 'RECHAZADO', codigo: 'ALCANCE_NO_AUTORIZADO', detalle: nivel + '|' + grado + '|' + seccion
      });
      return { ok: false, codigo: 'ALCANCE_NO_AUTORIZADO', mensaje: 'La sesión actual no autoriza consultar ese grado o sección.' };
    }

    var tablaPadron = leerTabla_(ss.getSheetByName('PADRON'));
    var estudiantes = [];
    for (var i = 0; i < tablaPadron.rows.length; i++) {
      var st = tablaPadron.rows[i];
      var estEstado = claveNorm_(st.ESTADO || 'ACTIVO');
      if (estEstado !== 'ACTIVO' && estEstado !== 'MATRICULADO') continue;
      if (String(st.ANIO_LECTIVO).trim() !== String(ses.anioLectivo).trim()) continue;
      if (claveNorm_(st.NIVEL) !== nivel) continue;
      if (String(st.GRADO).trim() !== grado) continue;
      if (seccionNorm_(st.SECCION) !== seccion) continue;

      var idEst = textoLimpio_(st.ESTUDIANTE_ID, 80);
      var apellidos = textoLimpio_(st.APELLIDOS, 120);
      var nombres = textoLimpio_(st.NOMBRES, 120);
      if (!idEst || (!apellidos && !nombres)) continue;
      /* Privacidad estricta: solo identificador estable, orden y apellidos/nombres del grupo autorizado. */
      estudiantes.push({
        estudianteId: idEst,
        apellidos: apellidos,
        nombres: nombres,
        nombreCompleto: apellidos && nombres ? (apellidos + ', ' + nombres) : (apellidos || nombres),
        orden: Number(st.ORDEN) > 0 ? Number(st.ORDEN) : 9999
      });
    }

    estudiantes.sort(function (a, b) {
      if (a.orden !== b.orden) return a.orden - b.orden;
      return a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');
    });

    return {
      ok: true,
      estudiantes: estudiantes,
      total: estudiantes.length,
      fechaHoraServidor: isoServidor_()
    };
  }

  function guardarRespuestasDigitacion_(payload) {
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

    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return {
        ok: false,
        retryable: true,
        codigo: 'SERVIDOR_OCUPADO',
        mensaje: 'El servidor está procesando otros envíos en este instante. Sus respuestas siguen seguras en pantalla; reintente.'
      };
    }

    try {
      var ss = abrirLibro_();
      exigirEsquemaListo_(ss);

      var verSes = validarSesionInterna_(ss, sesionToken);
      if (!verSes.ok) return verSes;
      var ses = verSes.sesion;

      if (!permiteEnLista_(ses.etapas, etapa) ||
          !permiteEnLista_(ses.niveles, nivel) ||
          !permiteEnLista_(ses.grados, claveNorm_(grado)) ||
          !permiteEnLista_(ses.secciones, seccion) ||
          !permiteEnLista_(ses.evaluaciones, claveNorm_(evaluacionId))) {
        auditar_(ss, {
          tipo: 'ENVIO_FUERA_DE_ALCANCE', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
          evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
          resultado: 'RECHAZADO', codigo: 'ALCANCE_NO_AUTORIZADO', detalle: etapa + '|' + nivel + '|' + grado + '|' + seccion
        });
        return { ok: false, codigo: 'ALCANCE_NO_AUTORIZADO', mensaje: 'Esta sesión no autoriza registrar respuestas en la evaluación o sección indicada.' };
      }

      /* Validar evaluación habilitada */
      var tablaEval = leerTabla_(ss.getSheetByName('EVALUACIONES'));
      var evalFila = null;
      for (var eIdx = 0; eIdx < tablaEval.rows.length; eIdx++) {
        if (String(tablaEval.rows[eIdx].EVALUACION_ID).trim() === evaluacionId) {
          evalFila = tablaEval.rows[eIdx];
          break;
        }
      }
      if (!evalFila || !evaluacionPermitidaEnSesion_(evalFila, ses)) {
        auditar_(ss, {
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
          !permiteEnLista_(secsEval, seccion)) {
        return { ok: false, codigo: 'CONTEXTO_INCONSISTENTE', mensaje: 'Los datos de etapa, nivel, grado, sección o área no coinciden con la evaluación seleccionada.' };
      }

      var totalEsperado = parseInt(evalFila.CANTIDAD_PREGUNTAS, 10);
      if (respuestas.length !== totalEsperado) {
        return {
          ok: false,
          codigo: 'CANTIDAD_PREGUNTAS_INVALIDA',
          mensaje: 'Se esperaban exactamente ' + totalEsperado + ' respuestas y se recibieron ' + respuestas.length + '.'
        };
      }

      var altsPermitidas = alternativasDeEval_(evalFila.ALTERNATIVAS);
      var permiteBlanco = claveNorm_(evalFila.PERMITE_BLANCO || 'SI') !== 'NO';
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

      /* Validar estudiante activo en el grupo exacto */
      var tablaPadron = leerTabla_(ss.getSheetByName('PADRON'));
      var estFila = null;
      for (var pIdx = 0; pIdx < tablaPadron.rows.length; pIdx++) {
        var cand = tablaPadron.rows[pIdx];
        var estadoEst = claveNorm_(cand.ESTADO || 'ACTIVO');
        if (String(cand.ESTUDIANTE_ID).trim() === estudianteId &&
            (estadoEst === 'ACTIVO' || estadoEst === 'MATRICULADO') &&
            String(cand.ANIO_LECTIVO).trim() === String(ses.anioLectivo).trim() &&
            claveNorm_(cand.NIVEL) === nivel &&
            String(cand.GRADO).trim() === grado &&
            seccionNorm_(cand.SECCION) === seccion) {
          estFila = cand;
          break;
        }
      }
      if (!estFila) {
        auditar_(ss, {
          tipo: 'ESTUDIANTE_INVALIDO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
          evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
          resultado: 'RECHAZADO', codigo: 'ESTUDIANTE_INVALIDO', detalle: nivel + '|' + grado + '|' + seccion
        });
        return { ok: false, codigo: 'ESTUDIANTE_INVALIDO', mensaje: 'El estudiante seleccionado no pertenece al grado/sección indicado o no se encuentra activo.' };
      }

      var integridadSha256 = sha256Hex_(JSON.stringify([evaluacionId, seccion, estudianteId, respuestas]));

      /* Prevención de solicitudes repetidas y registros duplicados sin sobrescritura */
      var shResp = ss.getSheetByName('RESPUESTAS');
      var tablaResp = leerTabla_(shResp);
      for (var rIdx = 0; rIdx < tablaResp.rows.length; rIdx++) {
        var prev = tablaResp.rows[rIdx];
        if (claveNorm_(prev.ESTADO_REGISTRO || 'REGISTRADO') !== 'REGISTRADO') continue;

        if (String(prev.SOLICITUD_ID).trim() === solicitudId) {
          if (String(prev.EVALUACION_ID).trim() === evaluacionId &&
              String(prev.ESTUDIANTE_ID).trim() === estudianteId &&
              String(prev.INTEGRIDAD_SHA256).trim() === integridadSha256) {
            auditar_(ss, {
              tipo: 'REINTENTO_IDEMPOTENTE', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
              evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
              resultado: 'OK', codigo: 'CONFIRMADO_PREVIAMENTE', detalle: String(prev.REGISTRO_ID)
            });
            return {
              ok: true,
              idempotentReplay: true,
              codigo: 'CONFIRMADO_PREVIAMENTE',
              registroId: String(prev.REGISTRO_ID),
              evaluacionId: evaluacionId,
              estudianteId: estudianteId,
              fechaHoraServidor: String(prev.FECHA_HORA_SERVIDOR),
              cantidadPreguntas: Number(prev.CANTIDAD_PREGUNTAS),
              conteoMarcadas: Number(prev.CONTEO_MARCADAS),
              conteoBlanco: Number(prev.CONTEO_BLANCO)
            };
          }
          auditar_(ss, {
            tipo: 'SOLICITUD_CONFLICTO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
            evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
            resultado: 'RECHAZADO', codigo: 'SOLICITUD_CONFLICTO', detalle: 'Mismo solicitudId con carga distinta'
          });
          return { ok: false, codigo: 'SOLICITUD_CONFLICTO', mensaje: 'El identificador de solicitud ya fue empleado con datos distintos.' };
        }

        if (String(prev.EVALUACION_ID).trim() === evaluacionId &&
            String(prev.ESTUDIANTE_ID).trim() === estudianteId) {
          auditar_(ss, {
            tipo: 'DUPLICADO_RECHAZADO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
            evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
            resultado: 'RECHAZADO', codigo: 'REGISTRO_DUPLICADO', detalle: 'Registro previo=' + prev.REGISTRO_ID
          });
          return {
            ok: false,
            codigo: 'REGISTRO_DUPLICADO',
            mensaje: 'Ya existe un examen almacenado para este estudiante en esta evaluación. Por seguridad no se sobrescribió el registro previo.'
          };
        }
      }

      var registroId = uuidCorto_('REG');
      var tsServidor = isoServidor_();
      var apellidos = textoLimpio_(estFila.APELLIDOS, 120);
      var nombres = textoLimpio_(estFila.NOMBRES, 120);
      var nombreCompleto = apellidos && nombres ? (apellidos + ', ' + nombres) : (apellidos || nombres);
      var cadenaOriginal = respuestas.map(function (r, idx) { return (idx + 1) + ':' + r; }).join('|');
      var jsonOriginal = JSON.stringify(respuestas);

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
        textoLimpio_(evalFila.AREA_NOMBRE, 80),
        estudianteId,
        nombreCompleto,
        totalEsperado,
        conteoMarcadas,
        conteoBlanco,
        cadenaOriginal,
        jsonOriginal,
        ses.sesionId,
        estacion,
        tsServidor,
        integridadSha256,
        'REGISTRADO'
      ];

      shResp.appendRow(nuevaFila);
      if (typeof env_().SpreadsheetApp.flush === 'function') env_().SpreadsheetApp.flush();

      /* Verificación de almacenamiento efectivo antes de confirmar éxito */
      var ultimaFila = shResp.getLastRow();
      var verificacion = ultimaFila >= 2 ? shResp.getRange(ultimaFila, 1, 1, 22).getValues()[0] : null;
      var verificado = verificacion &&
        String(verificacion[0]) === registroId &&
        String(verificacion[20]) === integridadSha256;

      if (!verificado) {
        var verTabla = leerTabla_(shResp);
        for (var vIdx = verTabla.rows.length - 1; vIdx >= 0; vIdx--) {
          if (String(verTabla.rows[vIdx].REGISTRO_ID) === registroId &&
              String(verTabla.rows[vIdx].INTEGRIDAD_SHA256) === integridadSha256) {
            verificado = true;
            break;
          }
        }
      }

      if (!verificado) {
        throw new Error('La verificación posterior a la escritura no encontró el registro confirmado.');
      }

      auditar_(ss, {
        tipo: 'EXAMEN_REGISTRADO', actor: 'DIGITACION', sesionId: ses.sesionId, estacion: estacion,
        evaluacionId: evaluacionId, estudianteId: estudianteId, solicitudId: solicitudId,
        resultado: 'OK', codigo: 'ALMACENADO', detalle: registroId
      });

      return {
        ok: true,
        idempotentReplay: false,
        codigo: 'ALMACENADO',
        registroId: registroId,
        evaluacionId: evaluacionId,
        estudianteId: estudianteId,
        fechaHoraServidor: tsServidor,
        cantidadPreguntas: totalEsperado,
        conteoMarcadas: conteoMarcadas,
        conteoBlanco: conteoBlanco
      };
    } catch (err) {
      return {
        ok: false,
        retryable: true,
        codigo: err && err.code ? err.code : 'ERROR_ALMACENAMIENTO',
        mensaje: 'No se pudo almacenar el examen en el servidor. Sus respuestas se conservan en pantalla para reintentar con seguridad.'
      };
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }
  }

  /* Operaciones administrativas del Menú Principal ECRE */
  function obtenerEstadoMenu_(payload) {
    var admin = exigirAdmin_(payload);
    var ss = abrirLibro_();
    var requerido = Object.keys(ECRE_ESQUEMA_.HOJAS);
    var faltan = requeridasFaltantes_(ss, requerido);
    if (faltan.length > 0) {
      return {
        ok: true,
        inicializada: false,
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

    var cfg = leerMapaConfig_(ss);
    var anio = String(cfg.ANIO_LECTIVO || ahora_().getFullYear()).trim();
    var etapas = parseJsonSeguro_(cfg.ETAPAS_HABILITADAS, []);
    var niveles = parseJsonSeguro_(cfg.NIVELES_ESTRUCTURA, {});
    var areas = parseJsonSeguro_(cfg.AREAS_CATALOGO, []);

    var tablaEval = leerTabla_(ss.getSheetByName('EVALUACIONES'));
    var tablaResp = leerTabla_(ss.getSheetByName('RESPUESTAS'));
    var tablaSes = leerTabla_(ss.getSheetByName('SESIONES'));
    var tablaPad = leerTabla_(ss.getSheetByName('PADRON'));

    var resumenEtapas = {
      ENTRADA: { evaluaciones: 0, registros: 0 },
      PROCESO: { evaluaciones: 0, registros: 0 },
      SALIDA: { evaluaciones: 0, registros: 0 }
    };
    var evaluacionesAnio = [];
    for (var i = 0; i < tablaEval.rows.length; i++) {
      var ev = tablaEval.rows[i];
      if (String(ev.ANIO_LECTIVO).trim() !== anio) continue;
      var et = claveNorm_(ev.ETAPA);
      if (claveNorm_(ev.ESTADO) === 'HABILITADA' && resumenEtapas[et]) resumenEtapas[et].evaluaciones++;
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
      if (String(filaSes.ANIO_LECTIVO).trim() !== anio) continue;
      if (claveNorm_(filaSes.ESTADO) !== 'ABIERTA') continue;
      var expMs = Date.parse(String(filaSes.EXPIRA_EN || ''));
      if (!expMs || ahoraMs >= expMs) continue;
      sesionesActivas.push({
        sesionId: String(filaSes.SESION_ID),
        codigoPrefijo: String(filaSes.CODIGO_PREFIJO || ''),
        etapasPermitidas: String(filaSes.ETAPAS_PERMITIDAS || '*'),
        nivelesPermitidos: String(filaSes.NIVELES_PERMITIDOS || '*'),
        gradosPermitidos: String(filaSes.GRADOS_PERMITIDOS || '*'),
        seccionesPermitidas: String(filaSes.SECCIONES_PERMITIDAS || '*'),
        descripcionAula: String(filaSes.DESCRIPCION_AULA || ''),
        creadaEn: String(filaSes.CREADA_EN || ''),
        expiraEn: String(filaSes.EXPIRA_EN || '')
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
        sesionesAbiertas: sesionesActivas.length
      },
      evaluaciones: evaluacionesAnio,
      sesionesActivas: sesionesActivas,
      actor: admin.actor,
      fechaHoraServidor: isoServidor_()
    };
  }

  function requeridasFaltantes_(ss, lista) {
    var faltan = [];
    for (var i = 0; i < lista.length; i++) {
      var sh = ss.getSheetByName(lista[i]);
      if (!sh || sh.getLastRow() < 1) faltan.push(lista[i]);
    }
    return faltan;
  }

  function inicializarBaseAdmin_(payload) {
    var admin = exigirAdmin_(payload);
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return { ok: false, retryable: true, codigo: 'SERVIDOR_OCUPADO', mensaje: 'Servidor ocupado; reintente en unos segundos.' };
    }
    try {
      var ss = abrirLibro_();
      return inicializarEsquemaInterno_(ss, admin.actor);
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }
  }

  function guardarConfiguracionAnio_(payload) {
    var admin = exigirAdmin_(payload);
    var anio = textoLimpio_(payload && payload.anioLectivo, 10);
    if (!/^\d{4}$/.test(anio) || Number(anio) < 2024 || Number(anio) > 2100) {
      return { ok: false, codigo: 'ANIO_INVALIDO', mensaje: 'Ingrese un año académico válido de cuatro dígitos (por ejemplo, 2026 o 2027).' };
    }
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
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
      if (typeof env_().SpreadsheetApp.flush === 'function') env_().SpreadsheetApp.flush();
      auditar_(ss, {
        tipo: 'ANIO_ACTUALIZADO', actor: admin.actor, resultado: 'OK', codigo: 'ANIO_OK', detalle: 'ANIO_LECTIVO=' + anio
      });
      return { ok: true, anioLectivo: anio, fechaHoraServidor: ts };
    } finally {
      try { lock.releaseLock(); } catch (_) {}
    }
  }

  function crearSesionDigitacion_(payload) {
    var admin = exigirAdmin_(payload);
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      return { ok: false, retryable: true, codigo: 'SERVIDOR_OCUPADO', mensaje: 'Servidor ocupado; reintente.' };
    }
    try {
      var ss = abrirLibro_();
      exigirEsquemaListo_(ss);
      var cfg = leerMapaConfig_(ss);
      var anio = textoLimpio_(payload.anioLectivo || cfg.ANIO_LECTIVO || ahora_().getFullYear(), 10);
      var duracionMin = Math.min(Math.max(parseInt(payload.duracionMin || cfg.SESION_DURACION_MIN || 120, 10) || 120, 10), 720);
      var etapas = textoLimpio_(payload.etapasPermitidas || '*', 120).toUpperCase();
      var niveles = textoLimpio_(payload.nivelesPermitidos || '*', 120).toUpperCase();
      var grados = textoLimpio_(payload.gradosPermitidos || '*', 120).toUpperCase();
      var secciones = textoLimpio_(payload.seccionesPermitidas || '*', 120).toUpperCase();
      var evaluaciones = textoLimpio_(payload.evaluacionesPermitidas || '*', 300).toUpperCase();
      var descripcion = textoLimpio_(payload.descripcionAula || 'Aula de Innovación Pedagógica (15 PC)', 120);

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
      shSes.appendRow([
        sesionId, tokenHash, prefijo, anio,
        etapas, niveles, grados, secciones, evaluaciones,
        descripcion, 'ABIERTA', creadaEn, expiraEn, admin.actor, ''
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

  function cerrarSesionDigitacion_(payload) {
    var admin = exigirAdmin_(payload);
    var sesionId = textoLimpio_(payload && payload.sesionId, 60);
    if (!sesionId) return { ok: false, codigo: 'SESION_INVALIDA', mensaje: 'Indique la sesión a cerrar.' };
    var lock = env_().LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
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

  /* Solo ejecutable desde el editor de Apps Script por el propietario real, nunca desde Web App anónima. */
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
    guardarConfiguracionAnio: function (p) { return ejecutarSeguro_(function () { return guardarConfiguracionAnio_(p); }); },
    crearSesionDigitacion: function (p) { return ejecutarSeguro_(function () { return crearSesionDigitacion_(p); }); },
    cerrarSesionDigitacion: function (p) { return ejecutarSeguro_(function () { return cerrarSesionDigitacion_(p); }); },
    validarSesionDigitacion: function (p) { return ejecutarSeguro_(function () { return validarSesionDigitacion_(p); }); },
    listarEstudiantesDigitacion: function (p) { return ejecutarSeguro_(function () { return listarEstudiantesDigitacion_(p); }); },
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
function ecreGuardarConfiguracionAnio(payload) { return motorEcre_().guardarConfiguracionAnio(payload); }
function ecreCrearSesionDigitacion(payload) { return motorEcre_().crearSesionDigitacion(payload); }
function ecreCerrarSesionDigitacion(payload) { return motorEcre_().cerrarSesionDigitacion(payload); }
function ecreSincronizarMenu(payload) { return motorEcre_().obtenerEstadoMenu(payload); }
function ecreValidarSesionDigitacion(payload) { return motorEcre_().validarSesionDigitacion(payload); }
function ecreListarEstudiantesDigitacion(payload) { return motorEcre_().listarEstudiantesDigitacion(payload); }
function ecreGuardarRespuestasDigitacion(payload) { return motorEcre_().guardarRespuestasDigitacion(payload); }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ECRE_ESQUEMA: ECRE_ESQUEMA_,
    ecreConfigPorDefecto: ecreConfigPorDefecto_,
    crearMotorEcre: crearMotorEcre_
  };
}
