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
  // Reverse only the exact teacher refresh block, then verify the PR 137 digest.
  if(createHash('sha256').update(text).digest('hex')==='2145685727c8b07a7f9c3c349eb1722225203949a21ca726ed9d9d0744d28414'){
    text=text.replace("        async function cargarDocentesOficialesMatriz() {\n            const carga = cargarDocentesOficialesMatriz;\n            if (carga.pendiente) return carga.pendiente;\n            window.clearTimeout(carga.timer);\n            try {\n                carga.pendiente = IEMatrixTeachers.load(CLOUD_API_URL);\n                await carga.pendiente;\n                carga.timer = window.setTimeout(() => {\n                    if (!document.hidden && IEStudents.validToken()) cargarDocentesOficialesMatriz();\n                }, 10 * 60 * 1000);\n            } catch(e) {\n                mostrarToast(IEStudents.validToken() ? 'No se pudo verificar el docente. Vuelva a la pestaña para reintentar.' : 'Sesión vencida. Vuelva a ingresar.', 'error');\n            } finally { carga.pendiente = null; }\n            if (estado.areaActual) renderizarAreaHeader();\n        }\n\n        function renovarDocenteSiFalta() {\n            if (!document.hidden && typeof IEMatrixTeachers !== 'undefined' && IEStudents.validToken() && !IEMatrixTeachers.peek() && !cargarDocentesOficialesMatriz.pendiente) cargarDocentesOficialesMatriz();\n        }\n        document.addEventListener('visibilitychange', renovarDocenteSiFalta);\n        window.addEventListener('online', renovarDocenteSiFalta);\n\n",()=>"        async function cargarDocentesOficialesMatriz() {\n            try { await IEMatrixTeachers.load(CLOUD_API_URL); }\n            catch(e) { mostrarToast('No se pudo actualizar el docente oficial desde Admin.', 'error'); }\n            if (estado.areaActual) renderizarAreaHeader();\n        }\n\n");
  }
  if(createHash('sha256').update(text).digest('hex')!==approved)return source;
  return text.replace(addition,'');
};
