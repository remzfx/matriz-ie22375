'use strict';
// Run with a local Playwright installation. Every request is intercepted.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.AIP_PLAYWRIGHT||'playwright');
async function run(){
 const browser=await chromium.launch({...(process.env.AIP_BROWSER_PATH?{executablePath:process.env.AIP_BROWSER_PATH}:{channel:'msedge'})});
 const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
 try{
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block'});
 const requests=[];
 await ctx.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='cdn.tailwindcss.com')return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(process.env.IE_AIP_TAILWIND,'utf8')});
  const file=u.pathname.slice(1)||'aula_innovacion.html';
  if(u.hostname!=='aip.invalid'||!['aula_innovacion.html','layout-shells.css','aip-colegiado.js','aip-distribucion.js','aip-paquete.js','aip-estadisticas.js','aip-reportes.js'].includes(file)){requests.push(file);return route.abort();}
  return route.fulfill({path:path.resolve(file),contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript'});
 });
 const p=await ctx.newPage();p.on('pageerror',e=>console.error(e));
 await p.goto('https://aip.invalid/');
 await p.evaluate(()=>{
  plan={};feriados={};programacionesColegiado=[];colegiado={pri:{},sec:{}};horarioDoc={};plantilla={pri:{},sec:{}};
  for(const n of ['pri','sec'])for(const h of [1,2,3,4])plantilla[n][h]=[0,1,2,3,4];
  const doc='Profesora de demostración con apellido compuesto',dato={doc,docenteId:'demo',area:'Matemática'};
  horarioDoc={0:{1:{'1A':dato},2:{'1A':dato}}};
  for(const m of ['03','04']){const fecha=ymd(diasMes('2026-'+m).find(d=>d.getDay()===1));for(const h of [1,2]){
   setCelda(fecha,'sec',h,{tipo:'grupo',texto:'1A · Matemática · '+doc,seccion:'1A',...dato,manual:true});
   setCelda(fecha,'pri',h,{tipo:'grupo',texto:'3° A',manual:true});
  }setCelda(fecha,'sec',3,{tipo:'soporte',texto:'Soporte técnico',manual:true});}
  document.getElementById('inpMes').value='2026-03';render();showAipTab('reportes');
 });
 const snapshot=()=>p.evaluate(()=>JSON.stringify([plan,plantilla,horarioDoc,feriados,colegiado,mesActual()]));
 const before=await snapshot();
 await p.screenshot({path:path.join(out,'reportes.png')});await p.locator('summary').filter({hasText:'Configuración institucional'}).click();await p.locator('#rep-f2').fill('Institución Educativa de Demostración');await p.locator('#rep-f5').fill('PIP de demostración');
 await p.locator('#rep-logo').setInputFiles({name:'demo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAALElEQVR4nGNUifBnoAZgooopDKMGEQNGA5swGA0jwmA0jAiD0TAiDAZfGAEAFvkA+59AXqYAAAAASUVORK5CYII=','base64')});
 await p.screenshot({path:path.join(out,'configuracion.png')});await p.setViewportSize({width:390,height:844});
 assert.ok(await p.evaluate(()=>document.querySelector('#pane-reportes').getBoundingClientRect().right<=391));
 await p.screenshot({path:path.join(out,'movil.png')});await p.setViewportSize({width:1366,height:900});
 for(const [name,type,paper] of [['mensual-A4',0,'A4'],['mensual-A3',0,'A3'],['anual',1,'A4'],['estadistico',2,'A4'],['actividades',3,'A4']]){
  await p.selectOption('#rep-tipo',String(type));await p.fill('#rep-months',type?'4,3':'3');await p.selectOption('#rep-paper',paper);
  if(type===3)await p.locator('#rep-text2').evaluate(e=>e.value='Programación de demostración. Ejecución pendiente de verificación.');
  const popup=ctx.waitForEvent('page',{timeout:8000});await p.locator('#pane-reportes form').evaluate(f=>f.requestSubmit());
  const w=await popup.catch(async e=>{throw Error(await p.textContent('#rep-status')||e.message);});await w.waitForSelector('main');
  assert.match(await w.textContent('main'),/Institución Educativa de Demostración/);
  if(type<2)assert.match(await w.textContent('main'),/Profesora de demostración/);
  if(type>=2){const download=w.waitForEvent('download');await w.click('#word');await (await download).saveAs(path.join(out,name+'.docx'));}
  if(name==='mensual-A4')await w.screenshot({path:path.join(out,'vista-previa.png')});
  await w.pdf({path:path.join(out,name+'.pdf'),preferCSSPageSize:true,printBackground:true});await w.close();
 }
 assert.equal(await snapshot(),before);assert.deepEqual(requests,[]);console.log('5 documentos verificados; exportaciones locales y calendario intacto.');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
