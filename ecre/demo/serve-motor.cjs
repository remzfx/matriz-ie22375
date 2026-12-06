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

function crearVistaPrevia() {
  const ctx = crearEntornoAppsScriptSintetico({ ahoraInicialMs: Date.now() });
  const { adminToken } = sembrarBaseFicticiaCompleta(ctx, CLAVE_DEMO);
  ctx.motor.guardarConfiguracionAnio({ adminToken, anioLectivo: '2026' });
  const hoja = ctx.libro.getSheetByName('EVALUACIONES');
  const proceso = hoja._matriz.findIndex(fila => fila[0] === 'EV-2026-PRO-S2-MAT');
  hoja.getRange(proceso + 1, 12).setValue('HABILITADA');
  hoja.appendRow(['EV-2026-SAL-S2-COM','2026','SALIDA','SECUNDARIA','2','A,B','COM','Comunicación',
    18,'A,B,C,D','SI','HABILITADA','Muestra ficticia de Salida','']);
  ctx.motor.prepararBloquesIniciales({ adminToken, anioLectivo: '2026' });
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
      const salida = ctx.motor[operaciones[metodo]](payload);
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
