'use strict';
// Run locally: node scripts/aip-comparar-recreo.cjs <private-package.json>
// Requires Playwright (or IE_PLAYWRIGHT_MODULE). No reports are written to disk.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const base='66020ebb06166c6ae605b26f73c98fbf8b61b0c9',root=path.resolve(__dirname,'..');
async function run(){
 const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 const {chromium}=require(process.env.IE_PLAYWRIGHT_MODULE||'playwright');
 const browser=await chromium.launch({channel:process.platform==='win32'?'msedge':undefined,headless:process.argv.includes('--check')});
 try{
 const results=[];
 for(const old of [true,false]){
  const context=await browser.newContext({serviceWorkers:'block'});
  const origin='https://comparador.invalid',page=await context.newPage();
  await context.route('**/*',route=>{
   const u=new URL(route.request().url()),file=u.pathname==='/'?'aula_innovacion.html':u.pathname.slice(1);
   if(u.hostname==='cdn.tailwindcss.com')return route.fulfill({body:"document.head.insertAdjacentHTML('beforeend','<style>.hidden{display:none!important}</style>')"});
   if(u.origin!==origin||!['aula_innovacion.html','layout-shells.css','aip-colegiado.js','aip-distribucion.js','aip-estadisticas.js','aip-paquete.js'].includes(file))return route.abort();
   const body=old?execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,file),'utf8');
   return route.fulfill({body,contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'});
  });
  page.on('dialog',d=>d.dismiss());
  await page.goto(origin);
  const result=await page.evaluate(async input=>{
   const pkg=await IEAipPaquete.decode(input.payload||input);
   if(!pkg.horarioDoc||!pkg.plantilla)throw Error('Se requiere el paquete con horario docente y plantilla');
   aplicarPaqueteAip(pkg);
   const months=Array.from({length:10},(_,i)=>'2026-'+String(i+3).padStart(2,'0'));
   const names=docentesAip(),catalog=inventarioAip(names),data=oportunidadesAip(months.flatMap(diasMes),names,true);
   const motor=IEAipDistribucion,possible=new Set(data.opportunities.map(motor.key));
   const begin=performance.now();
   if(!generarPeriodoAip(months,true,['sec']))throw Error('No se pudo generar el calendario');
   const ms=Math.round(performance.now()-begin),history=historialAip('2026',names),blocks=motor.completeBlocks(history,horasConsecutivasSec);
   const attended=new Set(blocks.map(motor.key)),report=ultimoInformeAip[0],state=report.estado;
   const idLabel=id=>{const r=catalog.get(id);return [r.doc,r.area,r.seccion].join(' · ');};
   const count=k=>Object.fromEntries([...new Set([...catalog.values()].map(r=>r[k]))].sort().map(v=>[v,history.filter(r=>r[k]===v).length]));
   return {universo:catalog.size,compatibles:possible.size,atendidas:attended.size,horas:history.length,
    junioDiciembre:history.filter(r=>r.date>='2026-06').length,cruzanRecreo:blocks.filter(r=>r.h1===+horario.sec.recreoDespues).length,
    completas:state.completed.length,parciales:state.partial.length,recuperaciones:[...state.credits.values()].filter(c=>c.recovered).length,
    soporte:report.extras.soporte,mantenimiento:report.extras.mantenimiento,ms,
    aprovechamiento:100*history.length/(history.length+report.extras.soporte+report.extras.mantenimiento||1),
    sinOportunidad:catalog.size-possible.size,
    maxMensualSeccion:Math.max(0,...months.flatMap(m=>Object.values(history.filter(r=>r.date.startsWith(m)).reduce((tot,r)=>{tot[r.section]=(tot[r.section]||0)+1;return tot;},{})))),
    excesosMensuales:IEAipEstadisticas.monthlyExcesses(history).length,
    meses:Object.fromEntries(months.map(m=>[m,history.filter(r=>r.date.startsWith(m)).length])),
    docente:count('teacher'),curso:count('course'),seccion:count('section'),posibles:[...possible].map(idLabel),atendidasLista:[...attended].map(idLabel),
    pendientes:[...catalog.keys()].filter(id=>!possible.has(id)).map(id=>[idLabel(id),[...(data.diagnostico.get(id)||[])]]),
    calendario:blocks.map(r=>[r.date,r.h1,r.h2,idLabel(motor.key(r))])};
  },input);
  results.push(result);
  await page.evaluate(label=>document.title=label,old?'Calendario PR #133':'Calendario PR #134');
 }
 const [previous,current]=results,newly=current.posibles.filter(id=>!previous.posibles.includes(id));
 const summary=await browser.newPage();
 await summary.setContent('<meta charset="utf-8"><title>Comparación local AIP</title><h1>Comparación privada de Secundaria</h1><main></main>');
 await summary.evaluate(data=>{for(const [title,obj] of Object.entries(data)){const d=document.createElement('details'),s=document.createElement('summary'),p=document.createElement('pre');s.textContent=title;p.textContent=JSON.stringify(obj,null,2);d.append(s,p);document.querySelector('main').append(d);}}, {'Nuevas oportunidades':newly,'Nuevas combinaciones atendidas':newly.filter(id=>current.atendidasLista.includes(id)),'PR #133':previous,'PR #134':current});
 if(!process.argv.includes('--check'))await new Promise(resolve=>browser.once('disconnected',resolve));
 }finally{await browser.close();}
}
run().catch(()=>{console.error('No se completó la comparación. Verifique archivo, formato de paquete y navegador local.');process.exitCode=1;});
