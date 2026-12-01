'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),zlib=require('node:zlib');
const source=fs.readFileSync('aip-reportes.js','utf8');
const html=fs.readFileSync('aula_innovacion.html','utf8');
const IEAipColegiado=require('../aip-colegiado.js');
const IEAipDistribucion=require('../aip-distribucion.js');
const IEAipEstadisticas=require('../aip-estadisticas.js');

function fixture(){
 const fields={year:'2026',months:'5,3-4,3',tipo:'1',paper:'A4',f2:'<img src=x>',f5:'PIP de prueba'};
 const context=vm.createContext({
  document:{getElementById:()=>({querySelector:id=>({value:fields[id.slice(5)]||'',checked:id==='#rep-inc2'||id==='#rep-inc7'})})},
  docentesAip:()=>new Map(),diasMes:m=>[m],
  registrosCalendarioAip:()=>({conteo:{grupo:2,soporte:1,man:1,colegiado:2},grados:new Map([['5',new Map([['2026-03',2]])],['3',new Map([['2026-03',2]])]])})
 });
 // Exercise the report implementation without exporting internal helpers in production.
 const api=vm.runInContext(source.replace('return {init,mensual','return {months,documentBody,init,mensual')+';AipReportes',context);
 return {fields,api,context};
}

test('Selección anual ordenada y sin meses duplicados; el plan mensual exige un mes',()=>{
 const {fields,api}=fixture();assert.deepEqual(Array.from(api.months()),['2026-03','2026-04','2026-05']);
 for(const value of ['0','13','4-2','3,']){fields.months=value;assert.throws(()=>api.months());}
 fields.months='3-12';assert.equal(api.months().length,10);fields.tipo='0';assert.throws(()=>api.months());
});

test('El informe usa el conteo completo del calendario incluyendo soporte y mantenimiento preexistentes, excluye colegiado del denominador y ordena grados',()=>{
 const {fields,api}=fixture(),text=api.documentBody(2,['2026-03'],['pri']);
 assert.match(text,/50\.00 %/);
 assert.match(text,/&lt;img src=x&gt;/);assert.doesNotMatch(text,/<img src=x>|Rondas completas/);
 assert.ok(text.indexOf('<td>3°</td>')<text.indexOf('<td>5°</td>'));
 fields.text2='Ejecución declarada únicamente en lo verificado.';
 const act=api.documentBody(3,['2026-03'],['pri']);
 assert.match(act,/Ejecución declarada únicamente en lo verificado\./);
 assert.doesNotMatch(act,/100 % de cumplimiento|ejecutado al 100/i);
 assert.match(act,/<p class="report-period">MARZO 2026<\/p>/);
 assert.match(act,/<footer class="report-close"><p class="close-context">[^<]*Programación del periodo: 2 h de atención pedagógica y 2 h de colegiado/);
 assert.match(act,/<div class="signatures">.*Firma del PIP.*V\.° B\.° de Dirección/);
});

test('Estadísticas AIP y Reportes AIP coinciden con cantidades distintas de docentes (2), cursos (3), secciones (4) y combinaciones (5)',()=>{
 const inline=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const tables=[],store={};
 const makeEl=(hidden=false)=>new Proxy({value:'',style:{},options:[],children:[],hidden},{
  get(t,p){
   if(p in t)return t[p];
   if(p==='elements')return (t.elements??=new Proxy({},{get:(e,k)=>(e[k]??=makeEl())}));
   if(p==='classList')return {toggle(){},remove(){},add(){},contains:c=>c==='hidden'&&!!t.hidden};
   if(p==='querySelectorAll')return ()=>[];
   if(p==='querySelector')return id=>t.fields?.[id.slice(5)]??{value:'',checked:false};
   return ()=>{};
  },
  set(t,p,v){t[p]=v;return true;}
 });
 const els={'pane-estadisticas':makeEl(true)};
 const ctx=vm.createContext({
  Math,Date,Set,Map,Object,Array,String,Number,JSON,RegExp,Error,Promise,structuredClone,parseInt,isNaN,
  Option:function(text,value){return {text,value};},
  localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}},
  sessionStorage:{getItem:()=>null},
  document:{getElementById:id=>(els[id]??=makeEl()),querySelectorAll:()=>[],createElement:()=>makeEl()},
  crypto:{randomUUID:()=>'id-1'},
  IEAipColegiado,IEAipDistribucion,IEAipEstadisticas,IEAipPaquete:{encode:async x=>x,decode:async x=>x}
 });
 ctx.window=ctx;ctx.globalThis=ctx;
 els.filtrosAip=makeEl();els.filtrosAip.elements.nivel.value='ambos';els.filtrosAip.elements.periodo.value='anio';
 vm.runInContext(inline,ctx);
 // Configure 2 teachers, 3 courses (MAT, COM, CYT), 4 sections (1A, 1B, 2A, 2B), 5 combinations.
 ctx.aplicarPaqueteAip({
  plan:{
   '2026-03-02':{sec:{
    1:{tipo:'grupo',seccion:'1A',doc:'Docente Uno',docenteId:'d1',area:'MAT',texto:'1A MAT',manual:true},
    2:{tipo:'grupo',seccion:'1A',doc:'Docente Uno',docenteId:'d1',area:'MAT',texto:'1A MAT',manual:true},
    3:{tipo:'soporte',texto:'Soporte previo',manual:true}
   }},
   '2026-03-09':{sec:{1:{tipo:'man',texto:'Mantenimiento previo',manual:true}}}
  },
  feriados:{},colegiado:{pri:{},sec:{}},programacionesColegiado:[],
  plantilla:{pri:{},sec:{1:[0],2:[0],3:[0],4:[0]}},
  horarioDoc:{0:{
   1:{'1A':{doc:'Docente Uno',docenteId:'d1',area:'MAT'},'1B':{doc:'Docente Uno',docenteId:'d1',area:'COM'},'2A':{doc:'Docente Dos',docenteId:'d2',area:'CYT'}},
   2:{'1A':{doc:'Docente Uno',docenteId:'d1',area:'MAT'},'1B':{doc:'Docente Uno',docenteId:'d1',area:'COM'},'2A':{doc:'Docente Dos',docenteId:'d2',area:'CYT'}},
   3:{'2B':{doc:'Docente Dos',docenteId:'d2',area:'MAT'},'1A':{doc:'Docente Dos',docenteId:'d2',area:'CYT'}}
  }}
 });
 ctx.tablaEstadisticasAip=(title,columns,rows)=>{tables.push({title,columns,rows});return makeEl();};
 const f=els.filtrosAip.elements;
 f.anio.value='2026';f.periodo.value='mes';f.desde.value='3';f.hasta.value='3';f.nivel.value='sec';f.orden.value='nombre';
 els['pane-estadisticas'].hidden=false;
 ctx.renderEstadisticasAip();
 const screenCov=tables.find(t=>t.title==='Cobertura de Secundaria');
 assert.ok(screenCov);
 assert.deepEqual(screenCov.rows.map(r=>[r[0],r[1],r[2],r[5]]),[
  ['Docentes',2,1,2],
  ['Cursos',3,1,3],
  ['Secciones',4,1,3],
  ['Combinaciones',5,1,3]
 ]);
 els['pane-reportes']=makeEl();
 els['pane-reportes'].fields={year:{value:'2026'},months:{value:'3'},tipo:{value:'2'},paper:{value:'A4'}};
 const api=vm.runInContext(source.replace('return {init,mensual','return {documentBody,init,mensual')+';AipReportes',ctx);
 const reportHtml=api.documentBody(2,['2026-03'],['sec']);
 for(const [label,total,comp,att] of [['Docentes',2,2,1],['Cursos',3,3,1],['Secciones',4,3,1],['Combinaciones',5,3,1]]){
  assert.match(reportHtml,new RegExp('<tr><td>'+label+'</td><td>'+total+'</td><td>'+comp+'</td><td>'+att+'</td>'));
 }
 // 2 attention hours / (2 attention + 1 support + 1 maintenance) = 50.00 %
 assert.match(reportHtml,/50\.00 %/);
});

test('Exportación DOCX genera paquete OPC válido con CRC-32 verificable, dimensiones proporcionales de insignia y tablas al 100 %',async()=>{
 let blobParts=null,downloadName='';
 const png48x24='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAYCAIAAACbeCIeAAAAH0lEQVR4nO3BMQEAAADCoPVPbQwfoAAAAAAAAAA4NRxAAAFs0+1AAAAAAElFTkSuQmCC';
 const ctx=vm.createContext({
  Uint8Array,DataView,TextEncoder,atob,setTimeout:()=>{},clearTimeout:()=>{},
  Blob:class{constructor(parts,opts){blobParts=parts;this.type=opts.type;}},
  URL:{createObjectURL:()=>'blob:test',revokeObjectURL:()=>{}}
 });
 vm.runInContext(source,ctx);
 const fakeMain={
  ownerDocument:{createElement:()=>({click(){downloadName=this.download;}})},
  querySelector:sel=>sel==='header img'?{tagName:'IMG',src:png48x24,naturalWidth:48,naturalHeight:24}:null,
  tagName:'MAIN',
  children:[
   {tagName:'HEADER',children:[
    {tagName:'IMG',src:png48x24,naturalWidth:48,naturalHeight:24},
    {tagName:'P',innerText:'DRE ICA\nUGEL ICA',parentElement:{tagName:'HEADER'}},
    {tagName:'H1',innerText:'Informe estadístico · N.° 01 — 2026'}
   ]},
   {tagName:'TABLE',rows:[
    {cells:[{tagName:'TH',innerText:'Categoría',querySelector:()=>null},{tagName:'TH',innerText:'Distribución',querySelector:()=>null}]},
    {cells:[{tagName:'TD',innerText:'Atención°',querySelector:()=>null},{tagName:'TD',innerText:'',querySelector:()=>({style:{width:'50%'}})}]}
   ]},
   {tagName:'FOOTER',children:[
    {tagName:'P',innerText:'',parentElement:{tagName:'FOOTER'}},
    {tagName:'P',innerText:'Firma del PIP　　V.° B.° de Dirección',parentElement:{tagName:'FOOTER'}}
   ]}
  ]
 };
 ctx.descargarDocx(fakeMain,'Informe estadístico');
 assert.equal(downloadName,'Informe estadístico.docx');
 const buf=Buffer.concat(blobParts.map(p=>Buffer.from(p.buffer?new Uint8Array(p.buffer,p.byteOffset,p.byteLength):p)));
 let pos=0;const entries=new Map();
 while(buf.readUInt32LE(pos)===0x04034b50){
  const crc=buf.readUInt32LE(pos+14),csize=buf.readUInt32LE(pos+18),usize=buf.readUInt32LE(pos+22),nlen=buf.readUInt16LE(pos+26);
  const name=buf.subarray(pos+30,pos+30+nlen).toString('utf8');
  const data=buf.subarray(pos+30+nlen,pos+30+nlen+csize);
  assert.equal(csize,usize);assert.equal(crc,zlib.crc32(data)>>>0,'CRC inválido en '+name);
  entries.set(name,data);pos+=30+nlen+csize;
 }
 assert.equal(buf.readUInt32LE(buf.length-22),0x06054b50);
 for(const req of ['[Content_Types].xml','_rels/.rels','word/document.xml','word/_rels/document.xml.rels','word/media/logo.png'])assert.ok(entries.has(req),req);
 const docXml=entries.get('word/document.xml').toString('utf8');
 assert.match(docXml,/cx="1152000" cy="576000"/);
 assert.match(docXml,/w:tblW w:w="5000" w:type="pct"/);
 assert.match(docXml,/Atención°/);
 assert.match(docXml,/▰{5}/);
 assert.match(docXml,/<w:trPr><w:cantSplit\/><w:tblHeader\/><\/w:trPr>/);
 assert.equal((docXml.match(/<w:cantSplit\/>/g)||[]).length,2);
 assert.match(docXml,/<w:keepNext\/>/);
 assert.match(entries.get('word/styles.xml').toString(),/w:styleId="Heading1".*?<w:keepNext\/><w:keepLines\/>/);
 assert.match(entries.get('word/footer1.xml').toString(),/w:instr=" PAGE "/);
});
