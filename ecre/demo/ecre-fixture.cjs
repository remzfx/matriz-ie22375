'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { crearMotorEcre } = require('../apps-script/Codigo.gs');

/* =========================================================================
 * Doble sintético en memoria de Google Sheets / Apps Script (100 % ficticio)
 * ========================================================================= */
function crearEntornoAppsScriptSintetico(opciones = {}) {
  let relojMs = opciones.ahoraInicialMs || Date.parse('2026-04-15T09:00:00-05:00');
  let bloqueado = false;
  let fallarEscrituraRespuestas = false;
  let contadorFlush = 0;

  const propiedades = new Map(Object.entries(opciones.propiedades || {}));
  const hojas = new Map();

  function crearHoja(nombre) {
    const matriz = [];
    let filasCongeladas = 0;
    const sh = {
      getName: () => nombre,
      getLastRow: () => matriz.length,
      getLastColumn: () => matriz.reduce((max, f) => Math.max(max, f.length), 0),
      setFrozenRows: (n) => { filasCongeladas = n; },
      getFrozenRows: () => filasCongeladas,
      appendRow: (fila) => {
        if (nombre === 'RESPUESTAS' && fallarEscrituraRespuestas) {
          throw new Error('Fallo sintético de escritura en Google Sheets');
        }
        matriz.push(fila.map(v => (v === undefined ? '' : v)));
      },
      getRange: (row, col, numRows = 1, numCols = 1) => ({
        createTextFinder: id => {
          const finder={matchEntireCell:()=>finder,matchCase:()=>finder,useRegularExpression:()=>finder,
            findAll:()=>matriz.slice(row-1,row-1+numRows).flatMap((r,i)=>String(r[col-1])===id?[{getRow:()=>row+i}]:[])};
          return finder;
        },
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const filaOrig = matriz[row - 1 + r] || [];
            const sub = [];
            for (let c = 0; c < numCols; c++) {
              sub.push(filaOrig[col - 1 + c] === undefined ? '' : filaOrig[col - 1 + c]);
            }
            out.push(sub);
          }
          return out;
        },
        setValues: (vals) => {
          for (let r = 0; r < numRows; r++) {
            const idxFila = row - 1 + r;
            while (matriz.length <= idxFila) matriz.push([]);
            for (let c = 0; c < numCols; c++) {
              matriz[idxFila][col - 1 + c] = vals[r][c];
            }
          }
        },
        setValue: (val) => {
          while (matriz.length < row) matriz.push([]);
          matriz[row - 1][col - 1] = val;
        },
        setFontWeight: () => {}
      }),
      _matriz: matriz
    };
    hojas.set(nombre, sh);
    return sh;
  }

  const libro = {
    getSheetByName: (n) => hojas.get(n) || null,
    insertSheet: (n) => {
      if (hojas.has(n)) throw new Error('Hoja duplicada: ' + n);
      return crearHoja(n);
    }
  };

  let seqUuid = 1;
  const env = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => libro,
      openById: (id) => (id === 'ID_INEXISTENTE' ? null : libro),
      flush: () => { contadorFlush++; }
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => {
          if (bloqueado) return false;
          bloqueado = true;
          return true;
        },
        releaseLock: () => { bloqueado = false; }
      })
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (propiedades.has(k) ? propiedades.get(k) : null),
        setProperty: (k, v) => { propiedades.set(k, String(v)); }
      })
    },
    HtmlService: {
      XFrameOptionsMode: { DEFAULT: 'DEFAULT' },
      createHtmlOutputFromFile: (archivo) => {
        const estadoHtml = { archivo, titulo: '', metas: [], xframe: '' };
        const api = {
          setTitle: (t) => { estadoHtml.titulo = t; return api; },
          addMetaTag: (k, v) => { estadoHtml.metas.push([k, v]); return api; },
          setXFrameOptionsMode: (m) => { estadoHtml.xframe = m; return api; },
          _inspeccionar: () => estadoHtml
        };
        return api;
      }
    },
    Session: {
      getActiveUser: () => ({ getEmail: () => opciones.emailActivo || '' }),
      getEffectiveUser: () => ({ getEmail: () => opciones.emailEfectivo || 'propietario.sintetico@ie22375.test' })
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest: (_alg, texto) => Array.from(crypto.createHash('sha256').update(String(texto), 'utf8').digest()),
      getUuid: () => crypto.randomUUID(),
      base64EncodeWebSafe: (str) => Buffer.from(String(str), 'utf8').toString('base64url'),
      base64DecodeWebSafe: (b64) => Buffer.from(String(b64), 'base64url'),
      newBlob: (buf) => ({ getDataAsString: () => Buffer.from(buf).toString('utf8') }),
      formatDate: (d) => d.toISOString()
    },
    now: () => new Date(relojMs)
  };

  if (opciones.cache) env.CacheService={getScriptCache:()=>({
    get:k=>opciones.cache.get(k)||null,put:(k,v)=>opciones.cache.set(k,v),
    remove:k=>opciones.cache.delete(k),removeAll:keys=>keys.forEach(k=>opciones.cache.delete(k))
  })};
  const motor = crearMotorEcre(env);

  return {
    motor,
    libro,
    hojas,
    propiedades,
    avanzarTiempoMs: (ms) => { relojMs += ms; },
    fijarBloqueoOcupado: (valor) => { bloqueado = Boolean(valor); },
    fijarFalloEscrituraRespuestas: (valor) => { fallarEscrituraRespuestas = Boolean(valor); },
    obtenerFlushCount: () => contadorFlush
  };
}

function sembrarBaseFicticiaCompleta(ctx, claveAdmin = 'CLAVE-SINTETICA-TEST') {
  /* Configurar propietario en modo editor simulado */
  const ctxProp = crearEntornoAppsScriptSintetico({
    emailActivo: 'pip.ficticio@ie22375.test',
    emailEfectivo: 'pip.ficticio@ie22375.test'
  });
  ctxProp.motor.configurarClaveInicialPropietario(claveAdmin);
  for (const [k, v] of ctxProp.propiedades.entries()) {
    ctx.propiedades.set(k, v);
  }
  const auth = ctx.motor.autenticarAdmin({ clave: claveAdmin });
  assert.equal(auth.ok, true);
  const init = ctx.motor.inicializarBase({ adminToken: auth.adminToken });
  assert.equal(init.ok, true);

  const shPadron = ctx.libro.getSheetByName('PADRON');
  const shEval = ctx.libro.getSheetByName('EVALUACIONES');

  /* Estudiantes exclusivamente ficticios (incluye columna extra para probar que nunca se expone) */
  const estudiantes = [
    ['EST-FICT-S2A-01', 'COD-9001', 'QUISPE MENDOZA', 'Ana Lucía', 'SECUNDARIA', '2', 'A', 1, 'ACTIVO', '2026', '2026-04-01'],
    ['EST-FICT-S2A-02', 'COD-9002', 'ROJAS HUAMÁN', 'Bruno Mateo', 'SECUNDARIA', '2', 'A', 2, 'ACTIVO', '2026', '2026-04-01'],
    ['EST-FICT-S2A-03', 'COD-9003', 'TORRES SALAZAR', 'Carla Sofía', 'SECUNDARIA', '2', 'A', 3, 'RETIRADO', '2026', '2026-04-01'],
    ['EST-FICT-S2B-01', 'COD-9004', 'FLORES VARGAS', 'Diego Martín', 'SECUNDARIA', '2', 'B', 1, 'ACTIVO', '2026', '2026-04-01'],
    ['EST-FICT-P2A-01', 'COD-9005', 'CHÁVEZ PEÑA', 'Elena Valeria', 'PRIMARIA', '2', 'A', 1, 'ACTIVO', '2026', '2026-04-01'],
    ['EST-FICT-S5U-01', 'COD-9006', 'PAREDES CASTRO', 'Fabián Gabriel', 'SECUNDARIA', '5', 'ÚNICA', 1, 'ACTIVO', '2026', '2026-04-01']
  ];
  estudiantes.forEach(f => shPadron.appendRow(f));

  /* Evaluaciones configurables (cantidad variable de preguntas y las 6 áreas solicitadas) */
  const evaluaciones = [
    ['EV-2026-ENT-S2-MAT', '2026', 'ENTRADA', 'SECUNDARIA', '2', 'A,B', 'MAT', 'Matemática', 5, 'A,B,C,D', 'SI', 'HABILITADA', '5 preg prueba', '2026-04-01'],
    ['EV-2026-ENT-S2-COM', '2026', 'ENTRADA', 'SECUNDARIA', '2', 'A,B', 'COM', 'Comunicación', 8, 'A,B,C,D', 'SI', 'HABILITADA', '8 preg prueba', '2026-04-01'],
    ['EV-2026-ENT-S2-DPCC', '2026', 'ENTRADA', 'SECUNDARIA', '2', 'A,B', 'DPCC', 'DPCC', 6, 'A,B,C,D', 'SI', 'HABILITADA', '6 preg DPCC', '2026-04-01'],
    ['EV-2026-ENT-S2-CCSS', '2026', 'ENTRADA', 'SECUNDARIA', '2', 'A,B', 'CCSS', 'Ciencias Sociales', 6, 'A,B,C,D', 'SI', 'HABILITADA', '6 preg CCSS', '2026-04-01'],
    ['EV-2026-ENT-S2-ING', '2026', 'ENTRADA', 'SECUNDARIA', '2', 'A,B', 'ING', 'Inglés', 6, 'A,B,C,D', 'SI', 'HABILITADA', '6 preg ING', '2026-04-01'],
    ['EV-2026-ENT-S2-CYT', '2026', 'ENTRADA', 'SECUNDARIA', '2', 'A,B', 'CYT', 'Ciencia y Tecnología', 10, 'A,B,C,D', 'SI', 'HABILITADA', '10 preg CYT', '2026-04-01'],
    ['EV-2026-ENT-P2-COM', '2026', 'ENTRADA', 'PRIMARIA', '2', 'A', 'COM', 'Comunicación', 4, 'A,B,C', 'SI', 'HABILITADA', 'Primaria 3 alternativas', '2026-04-01'],
    ['EV-2026-PRO-S2-MAT', '2026', 'PROCESO', 'SECUNDARIA', '2', 'A,B', 'MAT', 'Matemática', 6, 'A,B,C,D', 'SI', 'CERRADA', 'Evaluación aún no abierta', '2026-04-01'],
    ['EV-2026-SAL-S5-MAT', '2026', 'SALIDA', 'SECUNDARIA', '5', 'ÚNICA', 'MAT', 'Matemática', 12, 'A,B,C,D', 'SI', 'HABILITADA', 'Salida 5to', '2026-04-01']
  ];
  evaluaciones.forEach(f => shEval.appendRow(f));

  const sesion = ctx.motor.crearSesionDigitacion({
    adminToken: auth.adminToken,
    anioLectivo: '2026',
    etapasPermitidas: '*',
    nivelesPermitidos: '*',
    gradosPermitidos: '*',
    seccionesPermitidas: '*',
    duracionMin: 120,
    descripcionAula: 'AIP 15 PC Sintético'
  });
  assert.equal(sesion.ok, true);

  return { adminToken: auth.adminToken, sesionToken: sesion.sesionToken, sesionId: sesion.sesionId };
}

module.exports = { crearEntornoAppsScriptSintetico, sembrarBaseFicticiaCompleta };
