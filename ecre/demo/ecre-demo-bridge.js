/* Puente de demostración local ECRE 1.0 — Exclusivamente datos sintéticos ficticios.
 * Nunca se incluye en el proyecto Google Apps Script ni contacta servicios reales. */
(function (global) {
  'use strict';

  var host = String((global.location && global.location.hostname) || '').toLowerCase();
  if (host.indexOf('script.google.com') !== -1 || host.indexOf('googleusercontent.com') !== -1) {
    return;
  }
  if (global.google && global.google.script && global.google.script.run) {
    return;
  }

  var DEMO_STORAGE_KEY = 'ecre_demo_sintetico_v1';
  var DEMO_FAULT_KEY = 'ecre_demo_fallo_simulado_v1';
  var DEMO_ADMIN_CLAVE = 'DEMO-ECRE-22375';
  var DEMO_SESION_TOKEN = 'ECRE-DEMO01-AIP15';

  function sha256SimpleDemo(texto) {
    /* Hash determinístico síncrono para el adaptador local de demostración en navegador */
    var str = String(texto);
    var h1 = 0xdeadbeef ^ str.length;
    var h2 = 0x41c6ce57 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    var hex1 = ('00000000' + (h1 >>> 0).toString(16)).slice(-8);
    var hex2 = ('00000000' + (h2 >>> 0).toString(16)).slice(-8);
    return (hex1 + hex2 + hex1 + hex2 + hex1 + hex2 + hex1 + hex2).slice(0, 64);
  }

  function isoDemo(fecha) {
    var d = fecha || new Date();
    return d.toISOString();
  }

  function crearEstadoInicialDemo() {
    var anio = '2026';
    var ahora = new Date();
    var expira = new Date(ahora.getTime() + 4 * 60 * 60 * 1000);
    var ts = isoDemo(ahora);

    return {
      CONFIGURACION: [
        { CLAVE: 'ESQUEMA_VERSION', VALOR: '1.2.0', TIPO: 'TEXTO', DESCRIPCION: 'Versión esquema ECRE', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'INSTITUCION_NOMBRE', VALOR: 'I.E. N.° 22375 — Santa Rosa', TIPO: 'TEXTO', DESCRIPCION: 'Institución educativa', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'INSTITUCION_LUGAR', VALOR: 'San José de los Molinos — Ica', TIPO: 'TEXTO', DESCRIPCION: 'Ubicación', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'SISTEMA_TITULO', VALOR: 'ECRE', TIPO: 'TEXTO', DESCRIPCION: 'Sigla', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'SISTEMA_SUBTITULO', VALOR: 'Evaluación Censal Regional de Estudiantes', TIPO: 'TEXTO', DESCRIPCION: 'Subtítulo', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'ANIO_LECTIVO', VALOR: anio, TIPO: 'NUMERO', DESCRIPCION: 'Año académico configurable', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'SESION_DURACION_MIN', VALOR: '120', TIPO: 'NUMERO', DESCRIPCION: 'Duración por defecto en minutos', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'ETAPAS_HABILITADAS', VALOR: JSON.stringify([
          { codigo: 'ENTRADA', nombre: 'Entrada', subtitulo: 'Diagnóstica', activa: true },
          { codigo: 'PROCESO', nombre: 'Proceso', subtitulo: 'Seguimiento', activa: true },
          { codigo: 'SALIDA', nombre: 'Salida', subtitulo: 'Evaluación final', activa: true }
        ]), TIPO: 'JSON', DESCRIPCION: 'Etapas habilitadas', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'NIVELES_ESTRUCTURA', VALOR: JSON.stringify({
          PRIMARIA: {
            nombre: 'Primaria',
            grados: [
              { grado: '2', etiqueta: '2.° Primaria', secciones: ['A', 'B'] },
              { grado: '4', etiqueta: '4.° Primaria', secciones: ['A', 'ÚNICA'] },
              { grado: '6', etiqueta: '6.° Primaria', secciones: ['ÚNICA'] }
            ]
          },
          SECUNDARIA: {
            nombre: 'Secundaria',
            grados: [
              { grado: '1', etiqueta: '1.° Secundaria', secciones: ['A', 'B'] },
              { grado: '2', etiqueta: '2.° Secundaria', secciones: ['A', 'B'] },
              { grado: '5', etiqueta: '5.° Secundaria', secciones: ['ÚNICA'] }
            ]
          }
        }), TIPO: 'JSON', DESCRIPCION: 'Estructura configurable de aulas demo', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' },
        { CLAVE: 'AREAS_CATALOGO', VALOR: JSON.stringify([
          { codigo: 'MAT', nombre: 'Matemática', niveles: ['PRIMARIA', 'SECUNDARIA'] },
          { codigo: 'COM', nombre: 'Comunicación', niveles: ['PRIMARIA', 'SECUNDARIA'] },
          { codigo: 'DPCC', nombre: 'DPCC', niveles: ['SECUNDARIA'] },
          { codigo: 'CCSS', nombre: 'Ciencias Sociales', niveles: ['PRIMARIA', 'SECUNDARIA'] },
          { codigo: 'ING', nombre: 'Inglés', niveles: ['SECUNDARIA'] },
          { codigo: 'CYT', nombre: 'Ciencia y Tecnología', niveles: ['PRIMARIA', 'SECUNDARIA'] }
        ]), TIPO: 'JSON', DESCRIPCION: 'Catálogo de áreas', ACTUALIZADO_EN: ts, ACTUALIZADO_POR: 'SISTEMA_DEMO' }
      ],
      PADRON: [
        { ESTUDIANTE_ID: 'EST-DEMO-S2A-01', CODIGO_ESTUDIANTE: 'FICT-001', APELLIDOS: 'ALFARO MENDOZA', NOMBRES: 'Lucía Valeria (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '2', SECCION: 'A', ORDEN: 1, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-S2A-02', CODIGO_ESTUDIANTE: 'FICT-002', APELLIDOS: 'CÁRDENAS ROJAS', NOMBRES: 'Mateo Sebastián (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '2', SECCION: 'A', ORDEN: 2, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-S2A-03', CODIGO_ESTUDIANTE: 'FICT-003', APELLIDOS: 'HUAMÁN PALOMINO', NOMBRES: 'Camila Fernanda (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '2', SECCION: 'A', ORDEN: 3, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-S2A-04', CODIGO_ESTUDIANTE: 'FICT-004', APELLIDOS: 'PAREDES QUISPE', NOMBRES: 'Diego Alejandro (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '2', SECCION: 'A', ORDEN: 4, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-S2B-01', CODIGO_ESTUDIANTE: 'FICT-005', APELLIDOS: 'SALAZAR TORRES', NOMBRES: 'Ariana Sofía (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '2', SECCION: 'B', ORDEN: 1, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-S2B-02', CODIGO_ESTUDIANTE: 'FICT-006', APELLIDOS: 'VARGAS FLORES', NOMBRES: 'Joaquín Gabriel (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '2', SECCION: 'B', ORDEN: 2, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-S1A-01', CODIGO_ESTUDIANTE: 'FICT-007', APELLIDOS: 'MEDINA CASTRO', NOMBRES: 'Renata Isabel (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '1', SECCION: 'A', ORDEN: 1, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-S5U-01', CODIGO_ESTUDIANTE: 'FICT-008', APELLIDOS: 'GUTIÉRREZ RAMOS', NOMBRES: 'Nicolás Andrés (Ficticio)', NIVEL: 'SECUNDARIA', GRADO: '5', SECCION: 'ÚNICA', ORDEN: 1, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-P2A-01', CODIGO_ESTUDIANTE: 'FICT-009', APELLIDOS: 'CHÁVEZ DÍAZ', NOMBRES: 'Valentina Mia (Ficticio)', NIVEL: 'PRIMARIA', GRADO: '2', SECCION: 'A', ORDEN: 1, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-P2A-02', CODIGO_ESTUDIANTE: 'FICT-010', APELLIDOS: 'RAMÍREZ SOTO', NOMBRES: 'Thiago Gael (Ficticio)', NIVEL: 'PRIMARIA', GRADO: '2', SECCION: 'A', ORDEN: 2, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-P4A-01', CODIGO_ESTUDIANTE: 'FICT-011', APELLIDOS: 'LOZANO PEÑA', NOMBRES: 'Ximena Abril (Ficticio)', NIVEL: 'PRIMARIA', GRADO: '4', SECCION: 'A', ORDEN: 1, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts },
        { ESTUDIANTE_ID: 'EST-DEMO-P6U-01', CODIGO_ESTUDIANTE: 'FICT-012', APELLIDOS: 'NAVARRO ESPINOZA', NOMBRES: 'Santiago Daniel (Ficticio)', NIVEL: 'PRIMARIA', GRADO: '6', SECCION: 'ÚNICA', ORDEN: 1, ESTADO: 'ACTIVO', ANIO_LECTIVO: anio, ACTUALIZADO_EN: ts }
      ],
      EVALUACIONES: [
        { EVALUACION_ID: 'ECRE-2026-ENT-SEC-2-MAT', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'MAT', AREA_NOMBRE: 'Matemática', CANTIDAD_PREGUNTAS: 10, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo 10 preguntas ágil', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-SEC-2-COM', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'COM', AREA_NOMBRE: 'Comunicación', CANTIDAD_PREGUNTAS: 20, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo 20 preguntas', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-SEC-2-DPCC', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'DPCC', AREA_NOMBRE: 'DPCC', CANTIDAD_PREGUNTAS: 15, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo DPCC', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-SEC-2-CCSS', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'CCSS', AREA_NOMBRE: 'Ciencias Sociales', CANTIDAD_PREGUNTAS: 15, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo CCSS', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-SEC-2-ING', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'ING', AREA_NOMBRE: 'Inglés', CANTIDAD_PREGUNTAS: 12, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo Inglés', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-SEC-2-CYT', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'CYT', AREA_NOMBRE: 'Ciencia y Tecnología', CANTIDAD_PREGUNTAS: 20, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo CyT', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-SEC-5-MAT', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'SECUNDARIA', GRADO: '5', SECCIONES_HABILITADAS: 'ÚNICA', AREA_CODIGO: 'MAT', AREA_NOMBRE: 'Matemática', CANTIDAD_PREGUNTAS: 25, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo 25 preguntas 5to', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-PRI-2-COM', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'PRIMARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'COM', AREA_NOMBRE: 'Comunicación', CANTIDAD_PREGUNTAS: 12, ALTERNATIVAS: 'A,B,C', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo Primaria 3 alternativas A-C', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-ENT-PRI-4-MAT', ANIO_LECTIVO: anio, ETAPA: 'ENTRADA', NIVEL: 'PRIMARIA', GRADO: '4', SECCIONES_HABILITADAS: 'A,ÚNICA', AREA_CODIGO: 'MAT', AREA_NOMBRE: 'Matemática', CANTIDAD_PREGUNTAS: 18, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Demo Primaria 4to', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-PRO-SEC-2-MAT', ANIO_LECTIVO: anio, ETAPA: 'PROCESO', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'MAT', AREA_NOMBRE: 'Matemática', CANTIDAD_PREGUNTAS: 20, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Proceso Seguimiento', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-SAL-SEC-2-MAT', ANIO_LECTIVO: anio, ETAPA: 'SALIDA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'MAT', AREA_NOMBRE: 'Matemática', CANTIDAD_PREGUNTAS: 20, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Salida Final', ACTUALIZADO_EN: ts },
        { EVALUACION_ID: 'ECRE-2026-SAL-SEC-2-COM', ANIO_LECTIVO: anio, ETAPA: 'SALIDA', NIVEL: 'SECUNDARIA', GRADO: '2', SECCIONES_HABILITADAS: 'A,B', AREA_CODIGO: 'COM', AREA_NOMBRE: 'Comunicación', CANTIDAD_PREGUNTAS: 20, ALTERNATIVAS: 'A,B,C,D', PERMITE_BLANCO: 'SI', ESTADO: 'HABILITADA', DESCRIPCION: 'Salida Final', ACTUALIZADO_EN: ts }
      ],
      RESPUESTAS: [],
      SESIONES: [
        {
          SESION_ID: 'SES-DEMO-AIP01',
          TOKEN_HASH: sha256SimpleDemo(DEMO_SESION_TOKEN),
          CODIGO_PREFIJO: 'ECRE-DEM***',
          ANIO_LECTIVO: anio,
          ETAPAS_PERMITIDAS: '*',
          NIVELES_PERMITIDOS: '*',
          GRADOS_PERMITIDOS: '*',
          SECCIONES_PERMITIDAS: '*',
          EVALUACIONES_PERMITIDAS: '*',
          DESCRIPCION_AULA: 'Aula de Innovación Pedagógica — Demo 15 PC',
          ESTADO: 'ABIERTA',
          CREADA_EN: ts,
          EXPIRA_EN: isoDemo(expira),
          CREADA_POR: 'ADMIN_DEMO',
          CERRADA_EN: ''
        }
      ],
      AUDITORIA: [
        {
          EVENTO_ID: 'EVT-DEMO-INIT',
          FECHA_HORA_SERVIDOR: ts,
          TIPO_EVENTO: 'ENTORNO_DEMO_LISTO',
          ACTOR_TIPO: 'SISTEMA_DEMO',
          SESION_ID: 'SES-DEMO-AIP01',
          ESTACION: '',
          EVALUACION_ID: '',
          ESTUDIANTE_ID: '',
          SOLICITUD_ID: '',
          RESULTADO: 'OK',
          CODIGO: 'DEMO_ACTIVO',
          DETALLE: 'Base sintética inicializada con estudiantes ficticios'
        }
      ]
    };
  }

  function leerBaseDemo() {
    try {
      var guardado = localStorage.getItem(DEMO_STORAGE_KEY);
      if (guardado) {
        var existente=JSON.parse(guardado);
        var id='ECRE-2026-SAL-SEC-2-COM';
        if (!existente.EVALUACIONES.some(function(e){return e.EVALUACION_ID===id;})) {
          existente.EVALUACIONES.push(crearEstadoInicialDemo().EVALUACIONES.find(function(e){return e.EVALUACION_ID===id;}));
        }
        return existente;
      }
    } catch (_) {}
    var inicial = crearEstadoInicialDemo();
    prepararBloquesDemo(inicial,cfgMapa(inicial).ANIO_LECTIVO);
    guardarBaseDemo(inicial);
    return inicial;
  }

  function guardarBaseDemo(db) {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  }

  function cfgMapa(db) {
    var m = {};
    (db.CONFIGURACION || []).forEach(function (r) { m[r.CLAVE] = r.VALOR; });
    return m;
  }

  function auditarDemo(db, ev) {
    db.AUDITORIA.push({
      EVENTO_ID: 'EVT-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      FECHA_HORA_SERVIDOR: isoDemo(),
      TIPO_EVENTO: ev.tipo || 'EVENTO',
      ACTOR_TIPO: ev.actor || 'DEMO',
      SESION_ID: ev.sesionId || '',
      ESTACION: ev.estacion || '',
      EVALUACION_ID: ev.evaluacionId || '',
      ESTUDIANTE_ID: ev.estudianteId || '',
      SOLICITUD_ID: ev.solicitudId || '',
      RESULTADO: ev.resultado || 'OK',
      CODIGO: ev.codigo || 'OK',
      DETALLE: ev.detalle || ''
    });
  }

  function listaAlcance(raw) {
    var s = String(raw || '*').trim().toUpperCase();
    if (!s || s === '*') return ['*'];
    return s.split(',').map(function (x) {
      var v = x.trim();
      return v === 'UNICA' ? 'ÚNICA' : v;
    }).filter(Boolean);
  }

  function permitido(lista, val) {
    return lista.indexOf('*') !== -1 || lista.indexOf(String(val || '').toUpperCase()) !== -1;
  }

  function verificarAdminDemo(token) {
    return token && String(token).indexOf('DEMO-ADM-TOKEN-') === 0;
  }

  function bloquesDemo(ev,db) {
    var filas = (db.BLOQUES || []).filter(function (b) { return b.EVALUACION_ID === ev.EVALUACION_ID; });
    if (filas.length) return filas.filter(function (b) { return b.ESTADO === 'HABILITADO'; }).sort(function (a,b) {
      return a.ORDEN-b.ORDEN || a.BLOQUE_ID.localeCompare(b.BLOQUE_ID);
    }).map(function (b) {
      return {bloqueId:b.BLOQUE_ID,nombre:b.NOMBRE_BLOQUE,cantidadPreguntas:b.CANTIDAD_PREGUNTAS,alternativas:b.ALTERNATIVAS.split(','),
        permiteBlanco:b.PERMITE_BLANCO!=='NO',version:String(b.VERSION),revision:'demo-'+sha256SimpleDemo(JSON.stringify(b))};
    });
    var modelos = {
      'ECRE-2026-SAL-SEC-2-MAT':[['C1','Cuadernillo 1',21],['C2','Cuadernillo 2',21]],
      'ECRE-2026-SAL-SEC-2-COM':[['LEC','Lectura',18],['ESC','Escritura',7]]
    };
    return (modelos[ev.EVALUACION_ID] || [['GENERAL','General',ev.CANTIDAD_PREGUNTAS]]).map(function(r){
      return {bloqueId:r[0],nombre:r[1],cantidadPreguntas:r[2],alternativas:r[0]==='ESC'?['S','N']:ev.ALTERNATIVAS.split(','),
        permiteBlanco:ev.PERMITE_BLANCO!=='NO',version:'1',revision:'demo-'+r.join('-')};
    });
  }

  function prepararBloquesDemo(db, anio) {
    var modelos = {
      COM:[['LEC','Lectura',18],['ESC','Escritura',7]],
      MAT:[['C1','Cuadernillo 1',21],['C2','Cuadernillo 2',21]],
      DPCC:[['GENERAL','General',30]], CCSS:[['GENERAL','General',30]],
      ING:[['GENERAL','General',30]], CYT:[['GENERAL','General',30]]
    };
    if (!db.BLOQUES) db.BLOQUES = [];
    var preparadas = 0, preservadas = 0, agregadas = 0;
    db.EVALUACIONES.filter(function (ev) { return String(ev.ANIO_LECTIVO) === anio && modelos[ev.AREA_CODIGO]; }).forEach(function (ev) {
      if (db.BLOQUES.concat(db.RESPUESTAS).some(function (fila) { return fila.EVALUACION_ID === ev.EVALUACION_ID; })) {
        preservadas++;
        return;
      }
      modelos[ev.AREA_CODIGO].forEach(function (b,i) {
        db.BLOQUES.push({BLOQUE_ID:b[0],EVALUACION_ID:ev.EVALUACION_ID,NOMBRE_BLOQUE:b[1],ORDEN:i+1,CANTIDAD_PREGUNTAS:b[2],
          ALTERNATIVAS:ev.ETAPA==='SALIDA' && b[0]==='ESC' ? 'S,N' : ev.ALTERNATIVAS,PERMITE_BLANCO:ev.PERMITE_BLANCO,
          ESTADO:'HABILITADO',VERSION:'1'});
        agregadas++;
      });
      preparadas++;
    });
    return {ok:true,evaluacionesPreparadas:preparadas,evaluacionesPreservadas:preservadas,bloquesAgregados:agregadas};
  }

  function validarSesionDemo(db, sesionToken) {
    var limpio = String(sesionToken || '').trim();
    if (!limpio) return { ok: false, codigo: 'SESION_REQUERIDA', mensaje: 'Ingrese el código temporal de sesión.' };
    var hash = sha256SimpleDemo(limpio);
    var fila = (db.SESIONES || []).find(function (s) { return s.TOKEN_HASH === hash; });
    if (!fila) return { ok: false, codigo: 'SESION_INVALIDA', mensaje: 'Código de sesión no válido en demostración.' };
    if (fila.ESTADO !== 'ABIERTA') return { ok: false, codigo: 'SESION_CERRADA', mensaje: 'La sesión de digitación se encuentra cerrada.' };
    if (Date.now() >= Date.parse(fila.EXPIRA_EN)) {
      fila.ESTADO = 'EXPIRADA';
      guardarBaseDemo(db);
      return { ok: false, codigo: 'SESION_EXPIRADA', mensaje: 'La sesión temporal de digitación ha expirado.' };
    }
    return { ok: true, fila: fila };
  }

  function opcionesJornadaDemo(db, anio) {
    var opciones = [];
    db.EVALUACIONES.filter(function(ev){
      return String(ev.ANIO_LECTIVO)===anio && ev.ESTADO==='HABILITADA' && bloquesDemo(ev,db).length;
    }).forEach(function(ev){
      var aulas = db.PADRON.filter(function(st){
        return st.ESTADO==='ACTIVO' && String(st.ANIO_LECTIVO)===anio && st.NIVEL===ev.NIVEL &&
          st.GRADO===ev.GRADO && permitido(listaAlcance(ev.SECCIONES_HABILITADAS),st.SECCION);
      });
      Array.from(new Set(aulas.map(function(st){return st.SECCION;}))).forEach(function(sec){
        opciones.push({etapa:ev.ETAPA,grupo:[ev.NIVEL,ev.GRADO,sec].join('|'),ev:ev,sec:sec});
      });
    });
    return opciones;
  }

  var apiDemo = {
    ecreAutenticarAdmin: function (p) {
      if (String((p && p.clave) || '') !== DEMO_ADMIN_CLAVE) {
        return { ok: false, codigo: 'CREDENCIAL_INVALIDA', mensaje: 'Clave demo incorrecta. Use DEMO-ECRE-22375.' };
      }
      return {
        ok: true,
        adminToken: 'DEMO-ADM-TOKEN-' + Date.now(),
        expiraEn: isoDemo(new Date(Date.now() + 4 * 3600 * 1000)),
        modo: 'DEMO'
      };
    },

    ecreObtenerEstadoMenu: function (p) {
      if (!verificarAdminDemo(p && p.adminToken)) {
        return { ok: false, codigo: 'ADMIN_NO_AUTORIZADO', mensaje: 'Sesión administrativa requerida.' };
      }
      var db = leerBaseDemo();
      var cfg = cfgMapa(db);
      var anio = String(cfg.ANIO_LECTIVO || '2026');
      var resumen = { ENTRADA: { evaluaciones: 0, registros: 0 }, PROCESO: { evaluaciones: 0, registros: 0 }, SALIDA: { evaluaciones: 0, registros: 0 } };
      var evalsAnio = db.EVALUACIONES.filter(function (e) { return String(e.ANIO_LECTIVO) === anio; });
      evalsAnio.forEach(function (e) {
        if (e.ESTADO === 'HABILITADA' && resumen[e.ETAPA]) resumen[e.ETAPA].evaluaciones++;
      });
      var respsAnio = db.RESPUESTAS.filter(function (r) { return String(r.ANIO_LECTIVO) === anio && r.ESTADO_REGISTRO === 'REGISTRADO'; });
      respsAnio.forEach(function (r) {
        if (resumen[r.ETAPA]) resumen[r.ETAPA].registros++;
      });
      var sesionesAbiertas = db.SESIONES.filter(function (s) {
        return s.ESTADO === 'ABIERTA' && Date.now() < Date.parse(s.EXPIRA_EN);
      }).map(function (s) {
        return {
          sesionId: s.SESION_ID,
          anioLectivo:String(s.ANIO_LECTIVO),
          codigoPrefijo: s.CODIGO_PREFIJO,
          etapasPermitidas: s.ETAPAS_PERMITIDAS,
          nivelesPermitidos: s.NIVELES_PERMITIDOS,
          gradosPermitidos: s.GRADOS_PERMITIDOS,
          seccionesPermitidas: s.SECCIONES_PERMITIDAS,
          descripcionAula: s.DESCRIPCION_AULA,
          creadaEn: s.CREADA_EN,
          expiraEn: s.EXPIRA_EN, grupos: s.GRUPOS || []
        };
      });

      return {
        ok: true,
        inicializada: true,
        esquemaVersion: cfg.ESQUEMA_VERSION || '1.2.0',
        institucion: {
          nombre: cfg.INSTITUCION_NOMBRE,
          lugar: cfg.INSTITUCION_LUGAR,
          titulo: cfg.SISTEMA_TITULO,
          subtitulo: cfg.SISTEMA_SUBTITULO,
          anioLectivo: anio,
          duracionSesionMin: Number(cfg.SESION_DURACION_MIN) || 120
        },
        etapas: JSON.parse(cfg.ETAPAS_HABILITADAS || '[]'),
        niveles: JSON.parse(cfg.NIVELES_ESTRUCTURA || '{}'),
        areasCatalogo: JSON.parse(cfg.AREAS_CATALOGO || '[]'),
        instrumentosJornada: Array.from(new Set(db.EVALUACIONES.map(ev=>String(ev.ANIO_LECTIVO)))).flatMap(function(year){
          return opcionesJornadaDemo(db,year).flatMap(function(g){return bloquesDemo(g.ev,db).map(function(b){
            return {anioLectivo:year,etapa:g.etapa,nivel:g.ev.NIVEL,grado:g.ev.GRADO,secciones:[g.sec],
              areaCodigo:g.ev.AREA_CODIGO,areaNombre:g.ev.AREA_NOMBRE,bloqueId:b.bloqueId,bloqueNombre:b.nombre,preguntas:b.cantidadPreguntas};
          });});
        }),
        gruposJornada: opcionesJornadaDemo(db,anio).map(function(g){return {etapa:g.etapa,grupo:g.grupo};}),
        resumenEtapas: resumen,
        totales: {
          estudiantesActivos: db.PADRON.filter(function (st) { return String(st.ANIO_LECTIVO) === anio; }).length,
          evaluacionesAnio: evalsAnio.length,
          respuestasRegistradas: respsAnio.length,
          sesionesAbiertas: sesionesAbiertas.filter(s=>s.anioLectivo===anio).length
        },
        sesionesActivas: sesionesAbiertas,
        actor: 'ADMIN_DEMO',
        fechaHoraServidor: isoDemo()
      };
    },

    ecreInicializarBase: function (p) {
      if (!verificarAdminDemo(p && p.adminToken)) return { ok: false, codigo: 'ADMIN_NO_AUTORIZADO', mensaje: 'No autorizado.' };
      var db = leerBaseDemo();
      auditarDemo(db, { tipo: 'ESQUEMA_INICIALIZADO', actor: 'ADMIN_DEMO', detalle: 'Verificación idempotente demo' });
      guardarBaseDemo(db);
      return {
        ok: true,
        esquemaVersion: '1.2.0',
        hojasCreadas: [],
        hojasVerificadas: ['CONFIGURACION', 'PADRON', 'EVALUACIONES', 'BLOQUES', 'RESPUESTAS', 'SESIONES', 'AUDITORIA'],
        columnasAgregadas: [],
        clavesInsertadas: 0,
        fechaHoraServidor: isoDemo()
      };
    },

    ecrePrepararBloquesIniciales: function (p) {
      if (!verificarAdminDemo(p && p.adminToken)) return {ok:false,codigo:'ADMIN_NO_AUTORIZADO'};
      var db = leerBaseDemo(), anio = cfgMapa(db).ANIO_LECTIVO;
      if (p.anioLectivo !== anio) return {ok:false,codigo:'ANIO_INVALIDO',mensaje:'Aplique primero el año académico.'};
      var res = prepararBloquesDemo(db,anio);
      if (res.bloquesAgregados) guardarBaseDemo(db);
      return res;
    },

    ecreGuardarConfiguracionAnio: function (p) {
      if (!verificarAdminDemo(p && p.adminToken)) return { ok: false, codigo: 'ADMIN_NO_AUTORIZADO', mensaje: 'No autorizado.' };
      var anio = String((p && p.anioLectivo) || '').trim();
      if (!/^\d{4}$/.test(anio)) return { ok: false, codigo: 'ANIO_INVALIDO', mensaje: 'Año académico inválido.' };
      var db = leerBaseDemo();
      var fila = db.CONFIGURACION.find(function (r) { return r.CLAVE === 'ANIO_LECTIVO'; });
      if (fila) { fila.VALOR = anio; fila.ACTUALIZADO_EN = isoDemo(); }
      auditarDemo(db, { tipo: 'ANIO_ACTUALIZADO', actor: 'ADMIN_DEMO', detalle: 'ANIO_LECTIVO=' + anio });
      guardarBaseDemo(db);
      return { ok: true, anioLectivo: anio, fechaHoraServidor: isoDemo() };
    },

    ecreCrearSesionDigitacion: function (p) {
      if (!verificarAdminDemo(p && p.adminToken)) return { ok: false, codigo: 'ADMIN_NO_AUTORIZADO', mensaje: 'No autorizado.' };
      var db = leerBaseDemo();
      var cfg = cfgMapa(db);
      var anio = String((p && p.anioLectivo) || cfg.ANIO_LECTIVO || '2026');
      var dur=Number(p.duracionMin == null ? 120 : p.duracionMin);
      if (!Number.isInteger(dur) || dur<10 || dur>720) return {ok:false,codigo:'VIGENCIA_INVALIDA'};
      var fijo=p.areaCodigo && p.bloqueId ? {areaCodigo:p.areaCodigo,bloqueId:p.bloqueId,
        etapa:p.etapasPermitidas,nivel:p.nivelesPermitidos} : null;
      if (!fijo) return {ok:false,codigo:'INSTRUMENTO_REQUERIDO',mensaje:'Seleccione un área y un bloque.'};
      var disponibles=opcionesJornadaDemo(db,anio).filter(function(g){
        if (fijo && (g.etapa!==fijo.etapa || g.ev.NIVEL!==fijo.nivel || g.ev.AREA_CODIGO!==fijo.areaCodigo ||
            !bloquesDemo(g.ev,db).some(b=>b.bloqueId===fijo.bloqueId))) return false;
        return permitido(listaAlcance(p.etapasPermitidas),g.etapa) && permitido(listaAlcance(p.nivelesPermitidos),g.ev.NIVEL);
      });
      if (!Array.isArray(p.grupos) || !p.grupos.length ||
          p.grupos.some(function(g){return !disponibles.some(function(d){return d.grupo===g;});}))
        return {ok:false,codigo:'GRUPOS_NO_DISPONIBLES',mensaje:'Seleccione grupos con evaluación disponible.'};
      var porEvaluacion={}, etapas=new Set();
      disponibles.filter(function(g){return p.grupos.indexOf(g.grupo)>=0;}).forEach(function(g){
        (porEvaluacion[g.ev.EVALUACION_ID] ||= []).push(g.sec);
        etapas.add(g.etapa);
      });
      var rand = Math.random().toString(36).slice(2, 8).toUpperCase();
      var tokenPlano = 'ECRE-' + rand + '-AIP';
      var creada = new Date();
      var expira = new Date(creada.getTime() + dur * 60000);
      var sesionId = 'SES-' + rand;
      db.SESIONES.push({
        SESION_ID: sesionId,
        TOKEN_HASH: sha256SimpleDemo(tokenPlano),
        CODIGO_PREFIJO: 'ECRE-' + rand.slice(0, 3) + '***',
        ANIO_LECTIVO: anio,
        ETAPAS_PERMITIDAS: Array.from(etapas).join(','),
        NIVELES_PERMITIDOS: String(p.nivelesPermitidos || '*').toUpperCase(),
        GRADOS_PERMITIDOS: String(p.gradosPermitidos || '*').toUpperCase(),
        SECCIONES_PERMITIDAS: String(p.seccionesPermitidas || '*').toUpperCase(),
        EVALUACIONES_PERMITIDAS: '*', GRUPOS:p.grupos, POR_EVALUACION:porEvaluacion, FIJO:fijo,
        DESCRIPCION_AULA: p.descripcionAula || 'Aula de Innovación Pedagógica',
        ESTADO: 'ABIERTA',
        CREADA_EN: isoDemo(creada),
        EXPIRA_EN: isoDemo(expira),
        CREADA_POR: 'ADMIN_DEMO',
        CERRADA_EN: ''
      });
      auditarDemo(db, { tipo: 'SESION_CREADA', actor: 'ADMIN_DEMO', sesionId: sesionId, detalle: tokenPlano.slice(0, 8) + '***' });
      guardarBaseDemo(db);
      return {
        ok: true,
        sesionId: sesionId,
        sesionToken: tokenPlano,
        codigoPrefijo: 'ECRE-' + rand.slice(0, 3) + '***',
        anioLectivo: anio,
        etapasPermitidas: Array.from(etapas).join(','),
        expiraEn: isoDemo(expira)
      };
    },

    ecreConciliarEnvio: function(p) {
      if (!verificarAdminDemo(p && p.adminToken)) return {ok:false,codigo:'ADMIN_NO_AUTORIZADO',mensaje:'No autorizado.'};
      var db=leerBaseDemo(), ses=db.SESIONES.find(s=>s.SESION_ID===p.sesionId);
      if (!ses) return {ok:false,mensaje:'No se encontró la jornada.'};
      if (ses.ESTADO==='ABIERTA' && Date.parse(ses.EXPIRA_EN)>Date.now()) return {ok:false,mensaje:'La jornada sigue activa.'};
      var r=db.RESPUESTAS.find(r=>r.SESION_ID===p.sesionId && r.SOLICITUD_ID===p.solicitudId && r.ESTADO_REGISTRO==='REGISTRADO');
      return r ? {ok:true,encontrado:true,registroId:r.REGISTRO_ID,fechaHoraServidor:r.FECHA_HORA_SERVIDOR} : {ok:true,encontrado:false};
    },

    ecreCerrarSesionDigitacion: function (p) {
      if (!verificarAdminDemo(p && p.adminToken)) return { ok: false, codigo: 'ADMIN_NO_AUTORIZADO', mensaje: 'No autorizado.' };
      var db = leerBaseDemo();
      var fila = db.SESIONES.find(function (s) { return s.SESION_ID === p.sesionId; });
      if (!fila) return { ok: false, codigo: 'SESION_NO_ENCONTRADA', mensaje: 'Sesión no encontrada.' };
      fila.ESTADO = 'CERRADA';
      fila.CERRADA_EN = isoDemo();
      auditarDemo(db, { tipo: 'SESION_CERRADA', actor: 'ADMIN_DEMO', sesionId: fila.SESION_ID });
      guardarBaseDemo(db);
      return { ok: true, sesionId: fila.SESION_ID, cerradaEn: fila.CERRADA_EN };
    },

    ecreValidarSesionDigitacion: function (p) {
      var db = leerBaseDemo();
      var ver = validarSesionDemo(db, p && p.sesionToken);
      if (!ver.ok) return ver;
      var ses = ver.fila;
      var cfg = cfgMapa(db);
      var etapasSes = listaAlcance(ses.ETAPAS_PERMITIDAS);
      var nivelesSes = listaAlcance(ses.NIVELES_PERMITIDOS);
      var gradosSes = listaAlcance(ses.GRADOS_PERMITIDOS);
      var secsSes = listaAlcance(ses.SECCIONES_PERMITIDAS);

      var etapas = JSON.parse(cfg.ETAPAS_HABILITADAS || '[]').filter(function (e) {
        return permitido(etapasSes, e.codigo);
      });
      var nivelesRaw = JSON.parse(cfg.NIVELES_ESTRUCTURA || '{}');
      var niveles = {};
      Object.keys(nivelesRaw).forEach(function (nk) {
        if (!permitido(nivelesSes, nk)) return;
        var grados = (nivelesRaw[nk].grados || []).filter(function (g) {
          return permitido(gradosSes, g.grado);
        }).map(function (g) {
          return {
            grado: g.grado,
            etiqueta: g.etiqueta,
            secciones: g.secciones.filter(function (s) { return permitido(secsSes, s); })
          };
        }).filter(function (g) { return g.secciones.length > 0; });
        if (grados.length > 0) niveles[nk] = { nombre: nivelesRaw[nk].nombre, grados: grados };
      });

      var evals = db.EVALUACIONES.filter(function (ev) {
        return ev.ESTADO === 'HABILITADA' &&
          String(ev.ANIO_LECTIVO) === String(ses.ANIO_LECTIVO) &&
          permitido(etapasSes, ev.ETAPA) &&
          permitido(nivelesSes, ev.NIVEL) &&
          permitido(gradosSes, ev.GRADO) && (!ses.POR_EVALUACION || Object.hasOwn(ses.POR_EVALUACION,ev.EVALUACION_ID));
      }).map(function (ev) {
        var bloques = bloquesDemo(ev,db).filter(b=>!ses.FIJO || b.bloqueId===ses.FIJO.bloqueId);
        return {
          evaluacionId: ev.EVALUACION_ID,
          anioLectivo: ev.ANIO_LECTIVO,
          etapa: ev.ETAPA,
          nivel: ev.NIVEL,
          grado: ev.GRADO,
          seccionesHabilitadas: (ses.POR_EVALUACION ? ses.POR_EVALUACION[ev.EVALUACION_ID] : listaAlcance(ev.SECCIONES_HABILITADAS)).filter(function (s) { return s === '*' || permitido(secsSes, s); }),
          areaCodigo: ev.AREA_CODIGO,
          areaNombre: ev.AREA_NOMBRE,
          bloques:bloques,
          cantidadPreguntas: bloques.length ? bloques[0].cantidadPreguntas : 0,
          alternativas: bloques.length ? bloques[0].alternativas : [],
          permiteBlanco: bloques.length > 0 && bloques[0].permiteBlanco
        };
      }).filter(function (ev) { return ev.bloques.length > 0 && ev.seccionesHabilitadas.length > 0; });

      return {
        ok: true,
        institucion: {
          nombre: cfg.INSTITUCION_NOMBRE,
          titulo: cfg.SISTEMA_TITULO,
          subtitulo: cfg.SISTEMA_SUBTITULO,
          anioLectivo: ses.ANIO_LECTIVO
        },
        sesion: {
          sesionId: ses.SESION_ID,
          descripcionAula: ses.DESCRIPCION_AULA,
          expiraEn: ses.EXPIRA_EN,
          anioLectivo: ses.ANIO_LECTIVO, contextoFijo:ses.FIJO || null
        },
        etapas: etapas,
        niveles: niveles,
        areasCatalogo: JSON.parse(cfg.AREAS_CATALOGO || '[]'),
        evaluaciones: evals,
        fechaHoraServidor: isoDemo()
      };
    },

    ecreListarEstudiantesDigitacion: function (p) {
      var db = leerBaseDemo();
      var ver = validarSesionDemo(db, p && p.sesionToken);
      if (!ver.ok) return ver;
      var ses = ver.fila;
      var nivel = String(p.nivel || '').toUpperCase();
      var grado = String(p.grado || '').trim();
      var seccion = String(p.seccion || '').toUpperCase();
      if (seccion === 'UNICA') seccion = 'ÚNICA';

      if (ses.GRUPOS && ses.GRUPOS.indexOf([nivel,grado,seccion].join('|'))<0) return {ok:false,codigo:'ALCANCE_NO_AUTORIZADO'};
      var lista = db.PADRON.filter(function (st) {
        return st.ESTADO === 'ACTIVO' &&
          String(st.ANIO_LECTIVO) === String(ses.ANIO_LECTIVO) &&
          st.NIVEL === nivel &&
          String(st.GRADO) === grado &&
          st.SECCION === seccion;
      }).map(function (st) {
        var ap = String(st.APELLIDOS || '').trim();
        var nom = String(st.NOMBRES || '').trim();
        return {
          estudianteId: st.ESTUDIANTE_ID,
          apellidos: ap,
          nombres: nom,
          nombreCompleto: ap + ', ' + nom,
          orden: Number(st.ORDEN) || 999
        };
      }).sort(function (a, b) { return a.orden - b.orden; });

      return { ok: true, estudiantes: lista, total: lista.length, fechaHoraServidor: isoDemo() };
    },

    ecreVerificarSolicitudDigitacion: function (p) {
      var db = leerBaseDemo(), ses = validarSesionDemo(db, p.sesionToken);
      if (!ses.ok) return ses;
      var fila = db.RESPUESTAS.find(function(r){return r.SOLICITUD_ID === p.solicitudId;});
      if (!fila) return {ok:true, encontrado:false};
      if (fila.SESION_ID !== ses.fila.SESION_ID || fila.INTEGRIDAD_SHA256 !== sha256SimpleDemo(JSON.stringify([p.evaluacionId,p.bloqueId,p.bloqueVersion,p.bloqueRevision,p.seccion,p.estudianteId,p.respuestas])))
        return {ok:false,codigo:'SOLICITUD_CONFLICTO'};
      return {ok:true,encontrado:true,registroId:fila.REGISTRO_ID,bloqueId:fila.BLOQUE_ID,bloqueVersion:fila.BLOQUE_VERSION,bloqueRevision:fila.BLOQUE_REVISION,solicitudId:p.solicitudId,evaluacionId:p.evaluacionId,
        estudianteId:p.estudianteId,fechaHoraServidor:fila.FECHA_HORA_SERVIDOR};
    },
    ecreGuardarRespuestasDigitacion: function (p) {
      var falloActivo = '';
      try { falloActivo = localStorage.getItem(DEMO_FAULT_KEY) || ''; } catch (_) {}
      if (falloActivo === 'STORAGE_ERROR') {
        return {
          ok: false,
          retryable: true,
          codigo: 'ERROR_ALMACENAMIENTO',
          mensaje: '[Simulación Demo] Fallo de almacenamiento en Google Sheets. Nunca se reporta éxito falso; sus respuestas siguen intactas.'
        };
      }
      if (falloActivo === 'LOCK_BUSY_ONCE') {
        try { localStorage.removeItem(DEMO_FAULT_KEY); } catch (_) {}
        return {
          ok: false,
          retryable: true,
          codigo: 'SERVIDOR_OCUPADO',
          mensaje: '[Simulación Demo] LockService ocupado temporalmente; reintento automático seguro.'
        };
      }

      var db = leerBaseDemo();
      var ver = validarSesionDemo(db, p && p.sesionToken);
      if (!ver.ok) return ver;
      var ses = ver.fila;

      var ev = db.EVALUACIONES.find(function (x) { return x.EVALUACION_ID === p.evaluacionId && x.ESTADO === 'HABILITADA'; });
      if (!ev) return { ok: false, codigo: 'EVALUACION_NO_HABILITADA', mensaje: 'La evaluación seleccionada no está habilitada.' };

      var seccion = String(p.seccion || '').toUpperCase() === 'UNICA' ? 'ÚNICA' : String(p.seccion || '').toUpperCase();
      if (ses.FIJO && (p.bloqueId!==ses.FIJO.bloqueId || p.areaCodigo!==ses.FIJO.areaCodigo ||
          p.etapa!==ses.FIJO.etapa || p.nivel!==ses.FIJO.nivel || String(ev.GRADO)!==String(p.grado)))
        return {ok:false,codigo:'BLOQUE_NO_AUTORIZADO'};
      if (ses.POR_EVALUACION && (ses.POR_EVALUACION[ev.EVALUACION_ID] || []).indexOf(seccion)<0)
        return {ok:false,codigo:'ALCANCE_NO_AUTORIZADO'};
      var bloque=bloquesDemo(ev,db).find(function(b){return b.bloqueId===(p.bloqueId||'GENERAL');});
      if (!bloque || (p.bloqueId && (p.bloqueVersion!==bloque.version || p.bloqueRevision!==bloque.revision))) return {ok:false,codigo:'BLOQUE_NO_VIGENTE'};
      var respuestas = Array.isArray(p.respuestas) ? p.respuestas : [];
      if (respuestas.length !== bloque.cantidadPreguntas) {
        return { ok: false, codigo: 'CANTIDAD_PREGUNTAS_INVALIDA', mensaje: 'Cantidad de respuestas no coincide con la evaluación.' };
      }
      var alts = bloque.alternativas;
      var marcadas = 0;
      var blanco = 0;
      for (var i = 0; i < respuestas.length; i++) {
        var r = respuestas[i];
        if (!r) return { ok: false, codigo: 'PREGUNTAS_PENDIENTES', mensaje: 'Existen preguntas pendientes.' };
        if (r === 'BLANCO') blanco++;
        else if (alts.indexOf(r) !== -1) marcadas++;
        else return { ok: false, codigo: 'ALTERNATIVA_INVALIDA', mensaje: 'Alternativa inválida en pregunta ' + (i + 1) };
      }

      var est = db.PADRON.find(function (x) {
        return x.ESTUDIANTE_ID === p.estudianteId && x.NIVEL === p.nivel && String(x.GRADO) === String(p.grado) && x.SECCION === seccion;
      });
      if (!est) return { ok: false, codigo: 'ESTUDIANTE_INVALIDO', mensaje: 'El estudiante no corresponde al aula seleccionada.' };

      var integridad = sha256SimpleDemo(JSON.stringify([p.evaluacionId,bloque.bloqueId,bloque.version,bloque.revision,seccion,p.estudianteId,respuestas]));

      for (var k = 0; k < db.RESPUESTAS.length; k++) {
        var prev = db.RESPUESTAS[k];
        if (prev.SOLICITUD_ID === p.solicitudId) {
          if (prev.INTEGRIDAD_SHA256 === integridad && prev.ESTUDIANTE_ID === p.estudianteId) {
            return {
              ok: true,
              idempotentReplay: true,
              codigo: 'CONFIRMADO_PREVIAMENTE',
              registroId: prev.REGISTRO_ID,bloqueId:bloque.bloqueId,bloqueVersion:bloque.version,bloqueRevision:bloque.revision,
              solicitudId: p.solicitudId,
              evaluacionId: prev.EVALUACION_ID,
              estudianteId: prev.ESTUDIANTE_ID,
              fechaHoraServidor: prev.FECHA_HORA_SERVIDOR,
              cantidadPreguntas: prev.CANTIDAD_PREGUNTAS,
              conteoMarcadas: prev.CONTEO_MARCADAS,
              conteoBlanco: prev.CONTEO_BLANCO
            };
          }
          return { ok: false, codigo: 'SOLICITUD_CONFLICTO', mensaje: 'Conflicto de solicitudId.' };
        }
        if ((prev.BLOQUE_ID||'GENERAL')===bloque.bloqueId && prev.EVALUACION_ID === p.evaluacionId && prev.ESTUDIANTE_ID === p.estudianteId) {
          auditarDemo(db, {
            tipo: 'DUPLICADO_RECHAZADO', sesionId: ses.SESION_ID, estacion: p.estacion,
            evaluacionId: p.evaluacionId, estudianteId: p.estudianteId, solicitudId: p.solicitudId,
            resultado: 'RECHAZADO', codigo: 'REGISTRO_DUPLICADO', detalle: prev.REGISTRO_ID
          });
          guardarBaseDemo(db);
          return {
            ok: false,
            codigo: 'REGISTRO_DUPLICADO',
            mensaje: 'Ya existe un examen almacenado para este estudiante en esta evaluación. No se sobrescribió el registro anterior.'
          };
        }
      }

      var regId = 'REG-DEMO-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      var ts = isoDemo();
      var nombreCompleto = String(est.APELLIDOS).trim() + ', ' + String(est.NOMBRES).trim();
      db.RESPUESTAS.push({
        REGISTRO_ID: regId,
        SOLICITUD_ID: p.solicitudId,
        EVALUACION_ID: p.evaluacionId,
        ANIO_LECTIVO: ses.ANIO_LECTIVO,
        ETAPA: p.etapa,
        NIVEL: p.nivel,
        GRADO: p.grado,
        SECCION: seccion,
        AREA_CODIGO: p.areaCodigo,
        AREA_NOMBRE: ev.AREA_NOMBRE,
        ESTUDIANTE_ID: p.estudianteId,
        ESTUDIANTE_NOMBRE: nombreCompleto,
        CANTIDAD_PREGUNTAS: respuestas.length,
        CONTEO_MARCADAS: marcadas,
        CONTEO_BLANCO: blanco,
        RESPUESTAS_CADENA: respuestas.map(function (v, idx) { return (idx + 1) + ':' + v; }).join('|'),
        RESPUESTAS_JSON: JSON.stringify(respuestas),
        SESION_ID: ses.SESION_ID,
        ESTACION: p.estacion || 'PC-DEMO',
        FECHA_HORA_SERVIDOR: ts,
        INTEGRIDAD_SHA256: integridad,BLOQUE_ID:bloque.bloqueId,BLOQUE_VERSION:bloque.version,BLOQUE_REVISION:bloque.revision,BLOQUE_CONFIG_JSON:JSON.stringify(bloque),
        ESTADO_REGISTRO: 'REGISTRADO'
      });
      auditarDemo(db, {
        tipo: 'EXAMEN_REGISTRADO', sesionId: ses.SESION_ID, estacion: p.estacion,
        evaluacionId: p.evaluacionId, estudianteId: p.estudianteId, solicitudId: p.solicitudId,
        resultado: 'OK', codigo: 'ALMACENADO', detalle: regId
      });
      guardarBaseDemo(db);

      return {
        ok: true,
        idempotentReplay: false,
        codigo: 'ALMACENADO',
        registroId: regId,bloqueId:bloque.bloqueId,bloqueVersion:bloque.version,bloqueRevision:bloque.revision,
        solicitudId: p.solicitudId,
        evaluacionId: p.evaluacionId,
        estudianteId: p.estudianteId,
        fechaHoraServidor: ts,
        cantidadPreguntas: respuestas.length,
        conteoMarcadas: marcadas,
        conteoBlanco: blanco
      };
    }
  };

  function crearRunnerDemo(onSuccess, onFailure) {
    var obj = {
      withSuccessHandler: function (fn) { return crearRunnerDemo(fn, onFailure); },
      withFailureHandler: function (fn) { return crearRunnerDemo(onSuccess, fn); }
    };
    Object.keys(apiDemo).forEach(function (nombre) {
      obj[nombre] = function (payload) {
        setTimeout(function () {
          try {
            var res = apiDemo[nombre](payload || {});
            if (typeof onSuccess === 'function') onSuccess(res);
          } catch (err) {
            if (typeof onFailure === 'function') onFailure(err);
          }
        }, 35);
      };
    });
    return obj;
  }

  /* Asegurar inicialización de base sintética */
  leerBaseDemo();

  global.__ECRE_DEMO_TOKEN_ACTIVO__ = DEMO_SESION_TOKEN;
  global.__ECRE_DEMO_CONTROL__ = {
    leerBase: leerBaseDemo,
    reiniciarBase: function () {
      var limpio = crearEstadoInicialDemo();
      prepararBloquesDemo(limpio,cfgMapa(limpio).ANIO_LECTIVO);
      guardarBaseDemo(limpio);
      try { localStorage.removeItem(DEMO_FAULT_KEY); } catch (_) {}
      return limpio;
    },
    fijarFalloSimulado: function (modo) {
      try {
        if (!modo) localStorage.removeItem(DEMO_FAULT_KEY);
        else localStorage.setItem(DEMO_FAULT_KEY, modo);
      } catch (_) {}
    },
    obtenerFalloSimulado: function () {
      try { return localStorage.getItem(DEMO_FAULT_KEY) || ''; } catch (_) { return ''; }
    },
    tokenDemo: DEMO_SESION_TOKEN,
    claveAdminDemo: DEMO_ADMIN_CLAVE
  };

  global.google = {
    script: {
      run: crearRunnerDemo(null, null)
    }
  };
})(window);
