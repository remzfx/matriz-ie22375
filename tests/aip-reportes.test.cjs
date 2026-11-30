'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('aip-reportes.js','utf8');
function fixture(){
 const fields={year:'2026',months:'5,3-4,3',tipo:'1',f2:'<img src=x>',f5:'PIP de prueba'};
 const context=vm.createContext({document:{getElementById:()=>({querySelector:id=>({value:fields[id.slice(5)]||'',checked:false})})},docentesAip:()=>new Map(),diasMes:m=>[m],registrosCalendarioAip:()=>({conteo:{grupo:2,soporte:1,man:1,colegiado:2},grados:new Map()})});
 // Exercise the report implementation without exporting internal helpers in production.
 const api=vm.runInContext(source.replace('return {init,mensual','return {months,documentBody,init,mensual')+';AipReportes',context);return {fields,api};
}
test('Selección anual ordenada y sin meses duplicados; el plan mensual exige un mes',()=>{
 const {fields,api}=fixture();assert.deepEqual(Array.from(api.months()),['2026-03','2026-04','2026-05']);
 for(const value of ['0','13','4-2','3,']){fields.months=value;assert.throws(()=>api.months());}
 fields.months='3-12';assert.equal(api.months().length,10);fields.tipo='0';assert.throws(()=>api.months());
});
test('El informe usa el conteo completo del calendario incluyendo soporte y mantenimiento preexistentes',()=>{
 const {api}=fixture(),text=api.documentBody(2,['2026-03'],['pri']);assert.match(text,/50.00 %/);
 assert.match(text,/&lt;img src=x&gt;/);assert.doesNotMatch(text,/<img src=x>|Rondas completas/);
});
