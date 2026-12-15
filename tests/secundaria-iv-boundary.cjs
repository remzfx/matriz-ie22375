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
  const text=source.replace(/\r\n/g,'\n');
  if(createHash('sha256').update(text).digest('hex')!==approved)return source;
  return text.replace(addition,'');
};
