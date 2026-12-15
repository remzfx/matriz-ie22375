'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const source=require('node:fs').readFileSync(require.resolve('../secundaria.html'),'utf8').replace(/\r\n/g,'\n');
const historical=require('./secundaria-iv-boundary.cjs');

test('SIAGIE IV: solo las diez líneas aprobadas reconstruyen el archivo anterior',()=>{
  const baseline=execFileSync('git',['show','75b5dd86945b6edd3690b1050b02fb1a19fa7ea6:secundaria.html'],{encoding:'utf8',maxBuffer:4000000}).replace(/\r\n/g,'\n');
  assert.equal(historical(source),baseline);
  const start=source.indexOf('            // Excepción temporal SIAGIE');
  const end=source.indexOf('            return totalEstudiantesDesdeBD',start);
  const block=source.slice(start,end);
  assert.equal(block.split('\n').length-1,10);
  for(const altered of [' '+source,source+' ',source.replace("'1A': 30","'1A': 31"),
    source.replace(block,block+block),baseline+block,source.replace('return totalEstudiantesDesdeBD','return 0 + totalEstudiantesDesdeBD')]){
    assert.notEqual(altered,source);
    assert.equal(historical(altered),altered);
    assert.notEqual(historical(altered),baseline);
  }
});

test('SIAGIE IV: nueve aulas, límite de año en Lima y retorno al padrón',()=>{
  const code=['normalizarSeccionBD','totalEstudiantesDesdeBD','getTotalEstudiantes'].map(name=>
    source.match(new RegExp('function '+name+'\\([\\s\\S]*?\\n        }'))[0]).join('\n');
  const groups=[['1°','A',30],['1°','B',28],['2°','A',30],['2°','B',28],['3°','A',30],['3°','B',26],['4°','A',27],['4°','B',26],['5°','ÚNICA',29]];
  for(const [date,active] of [['2025-12-31T23:00Z',false],['2026-12-15T12:00Z',true],['2027-01-01T04:59Z',true],['2027-01-01T05:00Z',false]]){
    for(const role of ['admin','docente']){
      const ctx={__IE_SES:{role},Date:class extends Date{constructor(){super(date);}}};
      vm.runInNewContext(code,ctx);
      for(const n of [0,9,33])for(const bimestre of ['III','IV','I','II','IV']){
        let sum=0;
        for(const [grado,seccion,count] of groups){
          ctx.estado={grado,seccion,bimestre};
          ctx.baseOficialEstudiantes=Array(n).fill({grado:parseInt(grado),seccion});
          const actual=ctx.getTotalEstudiantes();
          assert.equal(actual,active && bimestre==='IV'?count:n);
          sum+=actual;
        }
        assert.equal(sum,active && bimestre==='IV'?254:9*n);
      }
    }
  }
});
