'use strict';
// Run with a local Playwright installation. Every request is intercepted.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.AIP_PLAYWRIGHT||process.env.IE_PLAYWRIGHT_MODULE||'playwright');

function pdfPageCount(buffer){
 const matches=[...buffer.toString('latin1').matchAll(/\/Type\s*\/Pages\b[\s\S]{0,200}?\/Count\s+(\d+)/g)];
 assert.ok(matches.length>0,'PDF sin diccionario /Pages');
 return Math.max(...matches.map(m=>Number(m[1])));
}
function pdfPageText(file){
 const script="import sys,json; from pypdf import PdfReader; print(json.dumps([p.extract_text() for p in PdfReader(sys.argv[1]).pages]))";
 return JSON.parse(execFileSync(process.env.AIP_PDF_PYTHON||'python',['-c',script,file],{encoding:'utf8'}));
}
function tallLogo(){
 const block=(name,data)=>{
  const bytes=Buffer.concat([Buffer.from(name),data]),prefix=Buffer.alloc(4),crc=Buffer.alloc(4);
  prefix.writeUInt32BE(data.length);crc.writeUInt32BE(zlib.crc32(bytes)>>>0);
  return Buffer.concat([prefix,bytes,crc]);
 };
 const meta=Buffer.alloc(13);meta.writeUInt32BE(14,0);meta.writeUInt32BE(64,4);meta[8]=8;meta[9]=2;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),block('IHDR',meta),
  block('IDAT',zlib.deflateSync(Buffer.alloc((1+14*3)*64))),block('IEND',Buffer.alloc(0))]);
}

function verifyDocx(buffer){
 let pos=0;const files=new Map();
 while(buffer.readUInt32LE(pos)===0x04034b50){
  const crc=buffer.readUInt32LE(pos+14),csize=buffer.readUInt32LE(pos+18),usize=buffer.readUInt32LE(pos+22),nlen=buffer.readUInt16LE(pos+26);
  const name=buffer.subarray(pos+30,pos+30+nlen).toString('utf8');
  const data=buffer.subarray(pos+30+nlen,pos+30+nlen+csize);
  assert.equal(csize,usize);assert.equal(crc,zlib.crc32(data)>>>0);
  files.set(name,data);pos+=30+nlen+csize;
 }
 assert.equal(buffer.readUInt32LE(buffer.length-22),0x06054b50);
 const doc=files.get('word/document.xml')?.toString('utf8')||'';
 assert.match(doc,/r:embed="rId1"/);assert.ok(files.get('word/media/logo.png')?.length>60);
 assert.match(doc,/<w:cantSplit\/><w:tblHeader\/>/);
 assert.match(doc,/Rondas completas[\s\S]*?>0<\/w:t>/);
 assert.match(files.get('word/footer1.xml').toString(),/w:instr=" PAGE "/);
}

async function run(){
 const browser=await chromium.launch({...(process.env.AIP_BROWSER_PATH?{executablePath:process.env.AIP_BROWSER_PATH}:{channel:'msedge'})});
 const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
 try{
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block'});
 const requests=[],errors=[];
 await ctx.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='cdn.tailwindcss.com')return route.fulfill({contentType:'text/javascript',body:process.env.IE_AIP_TAILWIND?fs.readFileSync(process.env.IE_AIP_TAILWIND,'utf8'):"document.head.insertAdjacentHTML('beforeend','<style>.hidden{display:none!important}</style>')"});
  const file=u.pathname.slice(1)||'aula_innovacion.html';
  if(u.hostname!=='aip.invalid'||!['aula_innovacion.html','layout-shells.css','aip-colegiado.js','aip-distribucion.js','aip-paquete.js','aip-estadisticas.js','aip-reportes.js'].includes(file)){requests.push(file);return route.abort();}
  return route.fulfill({path:path.resolve(file),contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript'});
 });
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto('https://aip.invalid/');
 await p.evaluate(()=>{
  plan={};feriados={};programacionesColegiado=[];colegiado={pri:{},sec:{}};horarioDoc={};plantilla={pri:{},sec:{}};
  for(const n of ['pri','sec'])for(const h of [1,2,3,4])plantilla[n][h]=[0,1,2,3,4];
  const doc1='Profesora de demostración con apellido compuesto',doc2='Profesor de ciencias aplicadas';
  // 2 teachers, 3 courses (MAT, COM, CYT), 4 sections (1A, 1B, 2A, 2B), 5 combinations.
  horarioDoc={0:{
   1:{'1A':{doc:doc1,docenteId:'d1',area:'Matemática'},'1B':{doc:doc1,docenteId:'d1',area:'Comunicación'},'2A':{doc:doc2,docenteId:'d2',area:'Ciencia y Tecnología'}},
   2:{'1A':{doc:doc1,docenteId:'d1',area:'Matemática'},'1B':{doc:doc1,docenteId:'d1',area:'Comunicación'},'2A':{doc:doc2,docenteId:'d2',area:'Ciencia y Tecnología'}},
   3:{'2B':{doc:doc2,docenteId:'d2',area:'Matemática'},'1A':{doc:doc2,docenteId:'d2',area:'Ciencia y Tecnología'}}
  }};
  for(const m of ['03','04']){const fecha=ymd(diasMes('2026-'+m).find(d=>d.getDay()===1));for(const h of [1,2]){
   setCelda(fecha,'sec',h,{tipo:'grupo',texto:'1A · Matemática · '+doc1,seccion:'1A',doc:doc1,docenteId:'d1',area:'Matemática',manual:true});
   setCelda(fecha,'pri',h,{tipo:'grupo',texto:'3° A',manual:true});
  }setCelda(fecha,'sec',3,{tipo:'soporte',texto:'Soporte técnico',manual:true});}
  guardar(true,false);
  document.getElementById('inpMes').value='2026-03';render();
 });
 const snapshot=()=>p.evaluate(()=>JSON.stringify([plan,plantilla,horarioDoc,feriados,colegiado,programacionesColegiado,exclusionesRondasAip,mesActual(),localStorage.getItem(KEY),localStorage.getItem(CFG_KEY)]));
 const before=await snapshot();

 // Verify Estadísticas AIP screen matches distinct teacher/course/section/combination counts.
 await p.evaluate(()=>showAipTab('estadisticas'));
 await p.locator('#filtrosAip select[name=nivel]').selectOption('sec');
 const screenRows=await p.locator('[aria-label="Cobertura de Secundaria"] tbody tr').evaluateAll(trs=>trs.map(tr=>[tr.cells[0].innerText,Number(tr.cells[1].innerText)]));
 assert.deepEqual(screenRows,[['Docentes',2],['Cursos',3],['Secciones',4],['Combinaciones',5]]);

 await p.evaluate(()=>showAipTab('reportes'));
 await p.screenshot({path:path.join(out,'reportes.png')});
 await p.locator('summary').filter({hasText:'Configuración institucional'}).click();
 await p.locator('#rep-f2').fill('Institución Educativa de Demostración');
 await p.locator('#rep-f5').fill('PIP de demostración');
 await p.locator('#rep-logo').setInputFiles({name:'demo.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAALElEQVR4nGNUifBnoAZgooopDKMGEQNGA5swGA0jwmA0jAiD0TAiDAZfGAEAFvkA+59AXqYAAAAASUVORK5CYII=','base64')});
 await p.click('#rep-save');
 await p.waitForFunction(()=>document.querySelector('#rep-status')?.textContent==='Preferencias guardadas.');
 await p.screenshot({path:path.join(out,'configuracion.png')});

 // Simulated persistence reload check without mutating institutional data.
 await p.reload();
 await p.evaluate(()=>{document.getElementById('inpMes').value='2026-03';render();showAipTab('reportes');});
 assert.equal(await p.inputValue('#rep-f2'),'Institución Educativa de Demostración');
 assert.equal(await p.inputValue('#rep-f5'),'PIP de demostración');
 await p.locator('summary').filter({hasText:'Configuración institucional'}).click();

 await p.setViewportSize({width:390,height:844});
 const mobileFit=await p.evaluate(()=>{
  const controls=[...document.querySelectorAll('#pane-reportes input:not([type=checkbox]),#pane-reportes select,#pane-reportes button')].filter(e=>e.offsetParent!==null);
  return {
   docWidth:document.documentElement.scrollWidth,
   allInside:controls.every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=390.5;}),
   touchButtons:[...document.querySelectorAll('#pane-reportes button')].filter(e=>e.offsetParent!==null).every(e=>e.getBoundingClientRect().height>=43.5)
  };
 });
 assert.ok(mobileFit.docWidth<=390&&mobileFit.allInside&&mobileFit.touchButtons,JSON.stringify(mobileFit));
 await p.screenshot({path:path.join(out,'movil.png')});
 await p.setViewportSize({width:1366,height:900});

 const expectedPages={'mensual-A4':2,'mensual-A3':1,'anual':5,'anual-A3':3,'estadistico':2,'actividades':3};
 for(const [name,type,paper] of [['mensual-A4',0,'A4'],['mensual-A3',0,'A3'],['anual',1,'A4'],['anual-A3',1,'A3'],['anual-A3-denso',1,'A3'],['estadistico',2,'A4'],['actividades',3,'A4'],['actividades-largas',3,'A4']]){
  await p.selectOption('#rep-tipo',String(type));await p.fill('#rep-months',type?'4,3':'3');await p.selectOption('#rep-paper',paper);
  if(name==='anual-A3-denso')await p.evaluate(()=>{
   window.planBeforeDense=plan;plan=structuredClone(plan);
   for(const level of ['pri','sec'])for(const hour of horasPed(level))
    setCelda('2026-03-02',level,hour,{tipo:'grupo',manual:true,texto:'3° A · Profesora de demostración con apellido compuesto. '.repeat(3)});
   document.getElementById('rep-months').value='3';
  });
  if(type===3)await p.locator('#rep-text2').evaluate(e=>e.value='Programación de demostración. Ejecución pendiente de verificación.');
  if(name==='actividades-largas'){
   await p.fill('#rep-f0','Dirección Regional de Educación con una denominación institucional extensa de demostración');
   await p.fill('#rep-f8','Dirección de demostración');
   await p.locator('#rep-logo').setInputFiles({name:'vertical.png',mimeType:'image/png',buffer:tallLogo()});
   await p.locator('#rep-text12').evaluate(e=>e.value=Array.from({length:64},(_,i)=>
    'Registro de demostración '+(i+1)+'. Anexo de programación que requiere verificación y puede ocupar más de una página.').join('\n')+'\nFIN DEL ANEXO DE PRUEBA');
  }
  const popup=ctx.waitForEvent('page',{timeout:8000});await p.locator('#pane-reportes form').evaluate(f=>f.requestSubmit());
  const previewError=async e=>{throw Error(await p.textContent('#rep-status')||e.message);};
  const w=await popup.catch(previewError);await w.waitForSelector('main').catch(previewError);
  assert.match(await w.textContent('main'),/Institución Educativa de Demostración/);
  assert.equal(await w.locator('header img').count(),1);
  if(name==='actividades-largas')assert.equal(await w.locator('header img').evaluate(img=>img.naturalHeight/img.naturalWidth),64/14);
  if(type<2)assert.match(await w.textContent('main'),/Profesora de demostración con apellido compuesto/);
  if(type>=2){
   const repRows=await w.locator('h2:has-text("Secundaria") + table tbody tr').evaluateAll(trs=>trs.map(tr=>[tr.cells[0].innerText,Number(tr.cells[1].innerText)]));
   assert.deepEqual(repRows,screenRows);
   const download=w.waitForEvent('download');await w.click('#word');
   const docxPath=path.join(out,name+'.docx');
   await (await download).saveAs(docxPath);
   verifyDocx(fs.readFileSync(docxPath));
  }
  if(name==='mensual-A4')await w.screenshot({path:path.join(out,'vista-previa.png')});
  if(name==='mensual-A3')await w.screenshot({path:path.join(out,'vista-previa-A3.png')});
  const pdfPath=path.join(out,name+'.pdf');
  await w.pdf({path:pdfPath,preferCSSPageSize:true,printBackground:true});
  const pages=pdfPageText(pdfPath);
  assert.equal(pages.length,pdfPageCount(fs.readFileSync(pdfPath)));
  if(name in expectedPages)assert.equal(pages.length,expectedPages[name],'Paginación inesperada en '+name);
  assert.equal(pages.filter(s=>/Firma del PIP/.test(s)).length,1);
  assert.match(pages.at(-1),/Programación del periodo/);
  assert.match(pages.at(-1),/Firma del PIP/);
  if(name==='mensual-A3')assert.match(pages[0],/Primaria[\s\S]*Secundaria/);
  if(name==='anual-A3')for(const [i,month] of ['MARZO','ABRIL'].entries()){
   assert.match(pages[i+1],new RegExp('Primaria[\\s\\S]*'+month+' 2026[\\s\\S]*Secundaria[\\s\\S]*'+month+' 2026'));
  }
  if(name==='anual-A3-denso'){
   assert.ok(pages.length>2,'Un mes denso debe paginar sin reducir el texto');
   assert.ok(pages.slice(1).every(s=>/Institución Educativa de Demostración[\s\S]*(Primaria|Secundaria)[\s\S]*MARZO 2026/.test(s)));
   assert.match(pages.join('\n'),/apellido\s+compuesto/);
   await p.evaluate(()=>{plan=window.planBeforeDense;delete window.planBeforeDense;});
  }
  if(name==='actividades-largas'){
   assert.ok(pages.length>expectedPages.actividades);
   assert.ok(pages.some(s=>/FIN DEL ANEXO DE PRUEBA/.test(s)));
  }
  await w.close();
 }
 assert.equal(await snapshot(),before);assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
 console.log('8 escenarios verificados en escritorio y móvil: contenido por página, firmas, A3 mensual/anual y denso, DOCX y plan intacto.');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
