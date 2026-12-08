'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { crearEntornoAppsScriptSintetico, sembrarBaseFicticiaCompleta } = require('./ecre-fixture.cjs');

const CLAVE_DEMO = 'DEMO-ECRE-22375';
const paginas = {
  '/': 'Menu.html',
  '/Menu.html': 'Menu.html',
  '/Digitacion.html': 'Digitacion.html'
};
const operaciones = {
  ecreAutenticarAdmin: 'autenticarAdmin',
  ecreObtenerEstadoMenu: 'obtenerEstadoMenu',
  ecreSincronizarMenu: 'obtenerEstadoMenu',
  ecreInicializarBase: 'inicializarBase',
  ecrePrepararBloquesIniciales: 'prepararBloquesIniciales',
  ecreMotorEvaluaciones: 'motorEvaluaciones',
  ecreGuardarConfiguracionAnio: 'guardarConfiguracionAnio',
  ecreCrearSesionDigitacion: 'crearSesionDigitacion',
  ecreCerrarSesionDigitacion: 'cerrarSesionDigitacion',
  ecreConciliarEnvio: 'conciliarEnvio',
  ecreValidarSesionDigitacion: 'validarSesionDigitacion',
  ecreListarEstudiantesDigitacion: 'listarEstudiantesDigitacion',
  ecreVerificarSolicitudDigitacion: 'verificarSolicitudDigitacion',
  ecreGuardarRespuestasDigitacion: 'guardarRespuestasDigitacion'
};

function conectarDemo() {
  window.google = { script: { run: {
    withSuccessHandler(ok) {
      return { withFailureHandler(fail) {
        return new Proxy({}, { get(_, metodo) {
          return async (payload) => {
            try {
              const res = await fetch('/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ metodo, payload }) });
              if (!res.ok) throw new Error('Servicio local no disponible.');
              ok(await res.json());
            } catch (err) { fail(err); }
          };
        } });
      } };
    }
  } } };
}

function ampliarMuestra(ctx, adminToken, anio) {
  const config = ctx.motor.motorEvaluaciones({ adminToken, accion: 'leer' });
  if (!config.ok) throw new Error('No se pudo leer la configuración ficticia.');
  const padron = ctx.libro.getSheetByName('PADRON');
  const evaluaciones = ctx.libro.getSheetByName('EVALUACIONES');
  const existentes = new Map(evaluaciones._matriz.slice(1).map((fila, i) => [
    [fila[1], fila[2], fila[3], fila[4], fila[6]].join('|'), i + 2
  ]));
  const etapas = config.etapas.filter(e => e.activa !== false);
  for (const [nivel, estructura] of Object.entries(config.niveles)) {
    const areas = config.areas.filter(a => a.activo !== false && a.niveles.includes(nivel));
    for (const { grado, secciones } of estructura.grados) {
      for (const seccion of secciones) {
        const filas = padron._matriz.slice(1).filter(f =>
          f[9] === anio && f[4] === nivel && f[5] === String(grado) && f[6] === seccion);
        const activos = filas.filter(f => f[8] === 'ACTIVO' || f[8] === 'MATRICULADO').length;
        const ultimoOrden = Math.max(0, ...filas.map(f => Number(f[7]) || 0));
        const cantidad = nivel==='SECUNDARIA' && String(grado)==='2' && seccion==='A' ? 4 : 3;
        for (let n = 1; n <= cantidad - activos; n++) {
          const id = ['DEMO', nivel, grado, seccion, n].join('-');
          padron.appendRow(['EST-' + id, 'COD-' + id, 'FICTICIO ' + seccion, 'Estudiante ' + (ultimoOrden + n),
            nivel, String(grado), seccion, ultimoOrden + n, 'ACTIVO', anio, '']);
        }
      }
      for (const etapa of etapas) {
        for (const area of areas) {
          const clave = [anio, etapa.codigo, nivel, grado, area.codigo].join('|');
          const fila = existentes.get(clave);
          if (fila) {
            evaluaciones.getRange(fila, 6).setValue(secciones.join(','));
            evaluaciones.getRange(fila, 12).setValue('HABILITADA');
          } else {
            const id = ['EV', anio, etapa.codigo.slice(0, 3), nivel[0] + grado, area.codigo].join('-');
            const preguntas = config.plantillas[area.codigo]?.[0]?.[2] || 10;
            evaluaciones.appendRow([id, anio, etapa.codigo, nivel, String(grado), secciones.join(','),
              area.codigo, area.nombre, preguntas, config.alternativasDefecto.join(','), 'SI', 'HABILITADA', 'Muestra ficticia', '']);
          }
        }
      }
    }
  }
  const preparado = ctx.motor.prepararBloquesIniciales({ adminToken, anioLectivo: anio });
  if (!preparado.ok) throw new Error('No se pudieron preparar los instrumentos ficticios.');
}

function crearVistaPrevia() {
  const ctx = crearEntornoAppsScriptSintetico({ ahoraInicialMs: Date.now() });
  const { adminToken } = sembrarBaseFicticiaCompleta(ctx, CLAVE_DEMO);
  ctx.motor.guardarConfiguracionAnio({ adminToken, anioLectivo: '2026' });
  ampliarMuestra(ctx, adminToken, '2026');
  const bridge = "<script>(" + conectarDemo.toString() + ")();</script>";
  const servidor = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
    const url = new URL(req.url, 'http://127.0.0.1');
    const ruta = url.pathname;
    if (req.method === 'GET' && Object.hasOwn(paginas, ruta)) {
      const html = fs.readFileSync(path.join(__dirname, '../apps-script', url.searchParams.get('vista') === 'digitacion' ? 'Digitacion.html' : paginas[ruta]), 'utf8')
        .replace('<body>', '<body>' + bridge + '<p style="text-align:center;color:#854d0e;font-weight:bold">Vista previa local · datos ficticios · clave administrativa DEMO-ECRE-22375</p>');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      return;
    }
    const origen = 'http://127.0.0.1:' + servidor.address().port;
    if (ruta !== '/rpc' || req.method !== 'POST' || req.headers.origin !== origen || req.headers['content-type'] !== 'application/json') {
      res.writeHead(404).end();
      return;
    }
    try {
      let cuerpo = '';
      for await (const parte of req) {
        cuerpo += parte;
        if (cuerpo.length > 100000) { res.writeHead(413).end(); return; }
      }
      const { metodo, payload } = JSON.parse(cuerpo);
      if (!Object.hasOwn(operaciones, metodo)) { res.writeHead(404).end(); return; }
      const salida = ctx.motor[operaciones[metodo]](payload, metodo==='ecreCrearSesionDigitacion');
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(salida));
    } catch {
      res.writeHead(400).end();
    }
  });
  return { servidor, ctx };
}

if (require.main === module) {
  const puerto = Number(process.argv[2] || 8136);
  const { servidor } = crearVistaPrevia();
  servidor.listen(puerto, '127.0.0.1', () => console.log('Vista previa ECRE: http://127.0.0.1:' + servidor.address().port + '/Menu.html'));
}

module.exports = { crearVistaPrevia, CLAVE_DEMO };
