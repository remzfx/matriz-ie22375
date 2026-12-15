'use strict';
const {createHash}=require('node:crypto');

// PR 137, e66a16a. Only the reviewed file can receive this historical adjustment.
const approved='367ac93a2157f4cd0908e19a41c2ead0e07e63ec5a181c2ae3d77385eed25003';
const addition=String.raw`            // Excepción temporal SIAGIE para el cierre del IV bimestre 2026.
            if (estado.bimestre === 'IV' && new Date().toLocaleDateString('es-PE', {year: 'numeric', timeZone: 'America/Lima'}) === '2026') {
                const totales = {
                    '1A': 30, '1B': 28, '2A': 30, '2B': 28,
                    '3A': 30, '3B': 26, '4A': 27, '4B': 26, '5ÚNICA': 29
                };
                const grado = String(estado.grado).replace(/°$/, '');
                const aula = grado + normalizarSeccionBD(estado.seccion);
                if (Object.prototype.hasOwnProperty.call(totales, aula)) return totales[aula];
            }
`;

module.exports=function historicalSecondary(source){
  let text=source.replace(/\r\n/g,'\n');
  // Only the exact post-renewal file can map to the pinned PR 138 baseline.
  if(createHash('sha256').update(text).digest('hex')==='d27ef4a0c3fd160632941b6fc98e891eef9c830f73087acdf7a7d7455e2d1433'){
    for(const [next,previous] of [
      ["        let baseOficialEstudiantes = [];\n        async function cargarDocentesOficialesMatriz() {\n            const carga = cargarDocentesOficialesMatriz;\n            if (carga.pendiente) return carga.pendiente;\n            window.clearTimeout(carga.timer);\n            try {\n                carga.pendiente = IEMatrixTeachers.load(CLOUD_API_URL);\n                await carga.pendiente;\n                carga.timer = window.setTimeout(() => {\n                    if (!document.hidden && IEStudents.validToken()) cargarDocentesOficialesMatriz();\n                }, 10 * 60 * 1000);\n            } catch(e) {\n                mostrarToast(IEStudents.validToken() ? 'No se pudo verificar el docente. Reintente con Subir Nube.' : 'Sesión vencida. Vuelva a ingresar.', 'error');\n            } finally { carga.pendiente = null; }\n            if (estado.areaActual) renderizarAreaHeader();\n        }\n\n        function renovarDocenteSiFalta() {\n            if (!document.hidden && typeof IEMatrixTeachers !== 'undefined' && IEStudents.validToken() && !IEMatrixTeachers.peek() && !cargarDocentesOficialesMatriz.pendiente) cargarDocentesOficialesMatriz();\n        }\n        document.addEventListener('visibilitychange', renovarDocenteSiFalta);\n        window.addEventListener('online', renovarDocenteSiFalta);\n\n        function estadoEstudiantes(mensaje) {\n            const el = document.getElementById('studentsStatus');\n","        let baseOficialEstudiantes = [];\n        async function cargarDocentesOficialesMatriz() {\n            try { await IEMatrixTeachers.load(CLOUD_API_URL); }\n            catch(e) { mostrarToast('No se pudo actualizar el docente oficial desde Admin.', 'error'); }\n            if (estado.areaActual) renderizarAreaHeader();\n        }\n\n        function estadoEstudiantes(mensaje) {\n            const el = document.getElementById('studentsStatus');\n"],
      ["\n        async function subirNube() {\n            if (subirNube.enCurso || impedirEdicionPeriodo()) return;\n            subirNube.enCurso = true;\n            try {\n                const area = estado.areaActual;\n","\n        async function subirNube() {\n            if (impedirEdicionPeriodo()) return;\n            try {\n                const area = estado.areaActual;\n"],
      ["                    return;\n                }\n                const token = IEStudents.validToken(), contexto = cloudClave(area);\n                if (!IEMatrixTeachers.peek()) {\n                    try { await (cargarDocentesOficialesMatriz.pendiente || cargarDocentesOficialesMatriz()); }\n                    catch(e) { return; } // La renovación ya informa el error.\n                    if (!IEMatrixTeachers.peek() || contexto !== cloudClave(estado.areaActual) || impedirEdicionPeriodo()) return;\n                }\n                if (!token || token !== IEStudents.validToken() || token !== window.__IE_SES?.token) return;\n                if (!aulaPermitidaSesionSec(estado.grado, estado.seccion) || !areaVisibleSesion(area)) return;\n                // Datos solo de ESTA área en el bimestre/grado/sección actual\n                const ctxKey = `${estado.bimestre}|${estado.grado}|${estado.seccion || 'UNICA'}`;\n","                    return;\n                }\n                // Datos solo de ESTA área en el bimestre/grado/sección actual\n                const ctxKey = `${estado.bimestre}|${estado.grado}|${estado.seccion || 'UNICA'}`;\n"],
      ["                console.error(err);\n                mostrarToast('Error al subir: ' + (err.message || err), 'error');\n            } finally { subirNube.enCurso = false; }\n        }\n\n","                console.error(err);\n                mostrarToast('Error al subir: ' + (err.message || err), 'error');\n            }\n        }\n\n"]
    ])text=text.replace(next,()=>previous);
  }
  if(createHash('sha256').update(text).digest('hex')!==approved)return source;
  return text.replace(addition,'');
};
