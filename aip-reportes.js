'use strict';
const AipReportes=(()=>{
 const tipos=['Plan de atención mensual','Plan de atención anual','Informe estadístico','Informe de actividades del PIP'];
 const campos=['DRE','UGEL','Institución','Localidad','Director','Profesor de Innovación Pedagógica','Lugar y fecha','Número de informe','Destinatario','Cargo del destinatario','Remitente','Asunto','Referencia','Lema','Denominación oficial del año','Encabezado','Pie de página'];
 const partes=['I. Antecedentes','II. Objetivos','III. Actividades desarrolladas','IV. Atención pedagógica','V. Acompañamiento docente y trabajo colegiado','VI. Integración de las TIC','VII. Soporte técnico y mantenimiento','VIII. Resultados e indicadores','IX. Logros','X. Dificultades','XI. Conclusiones','XII. Recomendaciones','XIII. Anexos'];
 const labels={pri:'Primaria',sec:'Secundaria',grupo:'Atención pedagógica',colegiado:'Colegiado AIP',soporte:'Soporte técnico',man:'Mantenimiento'};
 const legend=[['c-aip','Atención pedagógica'],['c-col','Colegiado'],['c-sop','Soporte'],['c-man','Mantenimiento'],['c-rec','Recreo'],['c-fer','Feriado'],['c-ges','Gestión'],['c-vac','Vacaciones'],['c-gray','Inactiva'],['','Vacío']];
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const panel=()=>document.getElementById('pane-reportes');
 const field=id=>panel().querySelector('#rep-'+id);
 const key='ie22375_aip_presentacion_v1';
 const options=list=>list.map((x,i)=>'<option value="'+i+'">'+esc(x)+'</option>').join('');
 let savedLogo='';
 async function logoData(){
  const file=field('logo').files[0];if(!file)return savedLogo;
  if(!['image/png','image/jpeg'].includes(file.type)||file.size>1024*1024)throw Error('Usa una insignia PNG o JPEG de hasta 1 MiB.');
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('No se pudo leer la insignia.'));reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);});
 }
 function init(){
  if(field('tipo'))return;
  let pref={};try{pref=JSON.parse(localStorage.getItem(key))||{};}catch{}
  panel().innerHTML='<h2>Reportes AIP</h2><form><div class="colegiado-fields"><label>Documento<select id="rep-tipo">'+options(tipos)+'</select></label><label>Año escolar<input id="rep-year" type="number" min="2000" max="9999" required></label><label>Meses (ej. 3,5-7)<input id="rep-months" type="text" required></label><button type="button" class="btn btn-ghost" id="rep-anual">Todo el año escolar</button><label>Nivel<select id="rep-level"><option value="ambos">Ambos niveles</option><option value="pri">Primaria</option><option value="sec">Secundaria</option></select></label><label>Papel para calendario<select id="rep-paper"><option>A4</option><option>A3</option></select></label></div><details><summary>Configuración institucional</summary><div class="colegiado-fields">'+campos.map((k,i)=>'<label>'+k+'<input type="text" maxlength="250" id="rep-f'+i+'"></label>').join('')+'<label>Insignia (PNG o JPEG)<input id="rep-logo" type="file" accept="image/png,image/jpeg"></label></div><button type="button" class="btn btn-ghost" id="rep-save">Guardar preferencias en este equipo</button></details><details id="rep-editor"><summary>Editar informe de actividades</summary><p>Registre la ejecución declarada, actividades no realizadas y pendientes de verificación con su sustento.</p>'+partes.map((k,i)=>'<div><label><input id="rep-inc'+i+'" type="checkbox" checked> '+k+'</label><textarea maxlength="12000" id="rep-text'+i+'" aria-label="'+k+'"></textarea></div>').join('')+'<label>Sección adicional (opcional)<input id="rep-extra-title" type="text" maxlength="160"></label><textarea id="rep-extra" aria-label="Texto adicional" maxlength="12000"></textarea></details><button class="btn bg-emerald-700 text-white">Vista previa</button><p role="status" id="rep-status"></p></form>';
  savedLogo=/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(pref.logo||'')?pref.logo:'';
  campos.forEach((k,i)=>field('f'+i).value=pref[k]||(i===2?'Institución Educativa N.° 22375 — Santa Rosa de Los Molinos':''));
  field('year').value=mesActual().slice(0,4);field('months').value=Number(mesActual().slice(5));
  field('anual').onclick=()=>field('months').value='3-12';
  field('tipo').onchange=()=>field('editor').hidden=field('tipo').value!=='3';field('tipo').onchange();
  field('save').onclick=async()=>{try{const logo=await logoData();localStorage.setItem(key,JSON.stringify({...Object.fromEntries(campos.map((k,i)=>[k,field('f'+i).value])),logo}));savedLogo=logo;field('status').textContent='Preferencias guardadas.';}catch{field('status').textContent='No se pudieron guardar las preferencias.';}};
  panel().querySelector('form').onsubmit=e=>{e.preventDefault();preview();};
 }
 function months(){
  const values=new Set();
  for(const part of field('months').value.split(',')){
   const m=/^\s*(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s*$/.exec(part);
   if(!m||+m[1]<1||+(m[2]||m[1])>12||+(m[2]||m[1])<+m[1])throw Error('Indica meses válidos entre 1 y 12.');
   for(let i=+m[1];i<=+(m[2]||m[1]);i++)values.add(i);
  }
  if(!/^[2-9]\d{3}$/.test(field('year').value))throw Error('Revisa el año.');
  if(field('tipo').value==='0'&&values.size!==1)throw Error('Selecciona un solo mes para el plan mensual.');
  return [...values].sort((a,b)=>a-b).map(n=>field('year').value+'-'+String(n).padStart(2,'0'));
 }
 const table=(headers,rows)=>'<table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 function chart(title,rows,unit='h'){
  const max=Math.max(1,...rows.map(r=>r[1]));
  return '<h3>'+esc(title)+'</h3><table><thead><tr><th>Categoría</th><th>'+esc(unit)+'</th><th>Distribución</th></tr></thead><tbody>'+rows.map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+esc(v)+'</td><td><span class="bar" style="width:'+100*v/max+'%"></span></td></tr>').join('')+'</tbody></table>';
 }
 function calendars(m,levels,a3){
  const boxes={},dest={getElementById:id=>boxes[id]??={}};render(m,dest);
  return '<div class="month-block">'+levels.map(n=>{
   const template=document.createElement('template');template.innerHTML=boxes[n==='pri'?'boxPri':'boxSec'].innerHTML;
   const rows=[...template.content.querySelectorAll('tr')].map(r=>[...r.cells]);
   // Split wide months on A4; keep continuous full-month grid on A3 so both levels fit on one sheet when legible.
   const width=a3?Math.max(1,rows[0].length-2):Math.ceil((rows[0].length-2)/2);
   let out='';for(let start=2;start<rows[0].length;start+=width){
    out+='<h3>'+labels[n]+' · '+esc(m)+'</h3><table class="calendar">'+rows.map((row,i)=>(i===0?'<thead>':i===1?'<tbody>':'')+'<tr>'+[...row.slice(0,2),...row.slice(start,start+width)].map(c=>{
     const tag=i?'td':'th',cls=legend.find(([k])=>k&&c.classList.contains(k))?.[0]||'';
     return '<'+tag+' class="'+cls+'">'+esc((c.querySelectorAll('br').forEach(br=>br.replaceWith(' ')),c.textContent.trim())|| (cls==='c-gray'?'Inactiva':''))+'</'+tag+'>';
    }).join('')+'</tr>'+(i===0?'</thead>':'')).join('')+'</tbody></table>';
   }return '<section class="sheet">'+out+'<p class="legend">'+legend.map(([k,v])=>'<span class="'+k+'">'+v+'</span>').join(' · ')+'</p></section>';
  }).join('')+'</div>';
 }
 function documentBody(type,ms,levels){
  const f=i=>esc(field('f'+i).value),names=docentesAip(),year=ms[0].slice(0,4),days=ms.flatMap(diasMes),a3=type<2&&field('paper').value==='A3';
  let body='<header><p>'+[f(15),f(0)||'DIRECCIÓN REGIONAL DE EDUCACIÓN',f(1)||'UNIDAD DE GESTIÓN EDUCATIVA LOCAL',f(2),f(13),f(14)].filter(Boolean).join('<br>')+'</p><h1>'+esc(type===0?'Plan de atención del Aula de Innovación Pedagógica':tipos[type])+'</h1><p>'+ms.join(' · ')+' | '+levels.map(n=>labels[n]).join(' y ')+'</p></header>';
  const counts=ms.flatMap(m=>levels.map(n=>({m,n,...registrosCalendarioAip(diasMes(m),n,{},names).conteo})));
  const sum=k=>counts.reduce((a,r)=>a+r[k],0),keys=['grupo','colegiado','soporte','man'];
  if(type===3){body+='<h2>INFORME N.° '+(f(7)?f(7)+'-':'')+year+'</h2>'+table(['Campo','Detalle'],[8,9,10,11,12,6].map(i=>[campos[i],field('f'+i).value]));}
  function indicators(){
   let html=table(['Mes','Nivel',...keys.map(k=>labels[k])],counts.map(r=>[r.m,labels[r.n],...keys.map(k=>r[k])]).concat([['Total','',...keys.map(sum)]]));
   const denom=sum('grupo')+sum('soporte')+sum('man');
   html+='<p>Aprovechamiento programado = atención / (atención + soporte + mantenimiento), en horas pedagógicas: '+(denom?(100*sum('grupo')/denom).toFixed(2)+' %':'sin horas')+'.</p>';
   if(type<2)return html;
   html+=chart('Atención programada por mes',ms.map(m=>[m,counts.filter(r=>r.m===m).reduce((a,r)=>a+r.grupo,0)]))+chart('Horas por actividad',keys.map(k=>[labels[k],sum(k)]));
   if(levels.includes('pri'))html+=chart('Primaria · horas por grado',[...registrosCalendarioAip(days,'pri',{},names).grados].sort().map(([g,map])=>[g+'°',[...map.values()].reduce((a,b)=>a+b,0)]));
   if(levels.includes('sec')){
    const catalog=inventarioAip(names),annual=historialAip(year,names),history=annual.filter(r=>ms.includes(r.date.slice(0,7))),opportunities=oportunidadesAip(days,names,true).opportunities;
    const stats=IEAipEstadisticas.report({catalog:[...catalog.values()],history,opportunities,from:ms[0],to:ms.at(-1),consecutive:horasConsecutivasSec});
    const combo=stats.measures[3];html+='<h2>Secundaria</h2>'+table(['Universo','Institucional','Compatible','Con atención programada','Cobertura institucional','Cobertura compatible'],stats.measures.map((v,i)=>[['Docentes','Cursos','Secciones','Combinaciones'][i],v.total,v.compatible,v.attended,v.total?Math.round(v.attended*100/v.total)+' %':'—',v.compatible?Math.round(v.compatibleAttended*100/v.compatible)+' %':'—']));
    stats.tables.forEach((rows,i)=>html+=chart(['Horas por docente','Horas por curso','Horas por sección'][i],rows.map(r=>[i===0?r.row.doc:i===1&&typeof etiquetaCursoAip==='function'?etiquetaCursoAip(r.id):r.id,r.hours])));
    html+=chart('Cobertura institucional',[['Con atención',combo.attended],['Pendientes',combo.pending]],'combinaciones')+chart('Compatibilidad',[['Compatibles',combo.compatible],['Sin oportunidad',combo.total-combo.compatible]],'combinaciones');

    const state=IEAipDistribucion.rounds(universoRondasAip(year,catalog).target,IEAipDistribucion.completeBlocks(annual,horasConsecutivasSec),cierresRondasAip(year));
    html+=chart('Evolución de cobertura acreditada',ms.map(m=>[m,new Set([...state.credits.values()].filter(c=>IEAipDistribucion.month(c.row)<=m).map(c=>IEAipDistribucion.key(c.row))).size]),'combinaciones');
    html+=table(['Rondas completas','Rondas parciales','Recuperaciones'],[[
     state.completed.filter(r=>ms.includes(r.close.date.slice(0,7))).length,state.partial.filter(r=>ms.includes(IEAipDistribucion.month(r.close))).length,[...state.credits.values()].filter(c=>c.recovered&&ms.includes(c.row.date.slice(0,7))).length]]);
   }return html;
  }
  if(type===3){partes.forEach((k,i)=>{if(field('inc'+i).checked)body+='<h2>'+k+'</h2><p>'+esc(field('text'+i).value)+'</p>'+(i===7?indicators():'');});if(field('extra-title').value.trim())body+='<h2>'+esc(field('extra-title').value)+'</h2><p>'+esc(field('extra').value)+'</p>';}
  else {if(type===1)body+='<p class="cover-end">'+([f(5)&&'Responsable PIP: '+f(5),f(4)&&'Dirección: '+f(4)].filter(Boolean).join(' · ')||'Aula de Innovación Pedagógica')+'</p><h2>Resumen de programación</h2>';if(type!==0)body+=indicators();if(type<2)body+=ms.map(m=>calendars(m,levels,a3)).join('');}
  return body+'<footer><p>'+[f(3),f(6)].filter(Boolean).join(' · ')+'</p><p class="firma">____________________　　　　____________________<br>Firma del PIP　　　　　　　 V.° B.° de Dirección<br>'+f(5)+'　　　　　　　 '+f(4)+'</p><p>'+f(16)+'</p></footer>';
 }
 async function preview(){
  let w;try{
   const ms=months(),type=+field('tipo').value,levels=field('level').value==='ambos'?['pri','sec']:[field('level').value],a3=type<2&&field('paper').value==='A3';
   const body=documentBody(type,ms,levels);w=window.open('','_blank');if(!w)throw Error('Permite abrir la vista previa en una nueva pestaña.');
   const paper=type<2?field('paper').value+' landscape':'A4 portrait';
   const colors=legend.filter(([k])=>k).map(([k])=>{const rule=[...document.querySelector('style').sheet.cssRules].find(r=>r.selectorText==='.'+k);return '.'+k+'{background:'+rule.style.backgroundColor+'}';}).join('');
   w.document.write('<!doctype html><html lang="es"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>'+tipos[type]+'</title><style>@page{size:'+paper+';margin:'+(type<2?'8mm':'9mm')+';@bottom-right{content:counter(page)}}*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}body{font:11pt Arial;color:#172d38;margin:0 auto;max-width:'+(a3?'404mm':'280mm')+';padding:4mm}h1{font-size:17pt;margin:2mm 0}h2{font-size:14pt}h3{font-size:10.5pt;margin:1mm 0 .5mm}header{border-bottom:2px solid #286458;margin-bottom:2mm}header p{margin:1mm 0}p{white-space:pre-line}h2,h3{break-after:avoid}table{border-collapse:collapse;width:100%;margin:1.5mm 0 3mm}td,th{border:1px solid #9aabb0;padding:1mm;overflow-wrap:break-word}th{background:#e8eff1}tr,.firma,.sheet{break-inside:avoid}.calendar{table-layout:fixed;font-size:8.5pt;line-height:1.15;margin:.5mm 0 1.5mm}.calendar th:first-child{width:6mm}.calendar th:nth-child(2){width:'+(a3?'20mm':'21mm')+'}.calendar td,.calendar th{padding:.45mm .6mm;overflow-wrap:anywhere}.legend{margin:1mm 0;font-size:9pt}.cover-end{break-after:page}.calendar thead{display:table-header-group}.bar{display:block;background:#307867;height:2mm}.month-block+.month-block'+(a3?'':',.sheet+.sheet')+'{break-before:page}nav{padding:12px;background:#edf3f1}button{padding:8px;margin:4px}footer{margin-top:1.5mm;font-size:10pt;break-inside:avoid}footer p{margin:0}footer p:empty{display:none}'+colors+'@media print{nav{display:none}body{padding:0;max-width:none}}</style><nav><button id="print">Imprimir / Guardar como PDF</button>'+(type>=2?'<button id="word">Descargar Word</button>':'')+'<button id="back">Regresar a la configuración</button><p>Para PDF elige Guardar como PDF en el navegador. Activa gráficos de fondo y selecciona impresión a color.</p></nav><main>'+body+'</main></html>');w.document.close();
   const logo=await logoData();if(logo){const img=w.document.createElement('img');img.src=logo;img.alt='Insignia institucional';img.style.height='16mm';w.document.querySelector('header').prepend(img);await img.decode();}
   w.document.getElementById('print').onclick=()=>w.print();w.document.getElementById('back').onclick=()=>w.close();
   if(type>=2)w.document.getElementById('word').onclick=()=>descargarDocx(w.document.querySelector('main'),tipos[type]);
  }catch(e){w?.close();field('status').textContent=e.message;}
 }
 return {init,mensual(m){init();field('tipo').value='0';field('tipo').onchange();field('year').value=m.slice(0,4);field('months').value=+m.slice(5);preview();}};
})();

// Minimal, uncompressed Open Packaging Convention archive for editable Word content.
function descargarDocx(main,title){
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const xml=t=>String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const paragraph=(text,bold=false)=>'<w:p><w:r>'+(bold?'<w:rPr><w:b/></w:rPr>':'')+String(text).split('\n').map(t=>'<w:t xml:space="preserve">'+xml(t)+'</w:t>').join('<w:br/>')+'</w:r></w:p>';
 const logo=main.querySelector('header img');
 function convert(el){
  if(el.tagName==='IMG'){const h0=576000,w0=Math.round(h0*(el.naturalWidth||1)/(el.naturalHeight||1)),cx=Math.min(4500000,w0),cy=w0>cx?Math.round(h0*cx/w0):h0;return '<w:p><w:r><w:drawing><wp:inline><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="1" name="Insignia"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="Insignia"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';}
  if(el.tagName==='TABLE')return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+['top','bottom','left','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="A8B4B9"/>').join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+Array.from(el.rows[0].cells,()=>'<w:gridCol/>').join('')+'</w:tblGrid>'+Array.from(el.rows,r=>'<w:tr>'+Array.from(r.cells,c=>'<w:tc>'+paragraph(c.querySelector('.bar')?'▰'.repeat(Math.round(parseFloat(c.querySelector('.bar').style.width)/10)):c.innerText,c.tagName==='TH')+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
  if(['MAIN','HEADER','SECTION','FOOTER'].includes(el.tagName))return Array.from(el.children,convert).join('');
  if(el.tagName==='P'&&!el.innerText.trim()&&el.parentElement?.tagName!=='MAIN')return '';
  return paragraph(el.innerText,/^H[1-3]$/.test(el.tagName));
 }
 const files={'[Content_Types].xml':decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':decl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':decl+'<w:document xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+convert(main)+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>'};
 if(logo){
  const ext=logo.src.startsWith('data:image/png;')?'png':'jpeg';
  files['[Content_Types].xml']=files['[Content_Types].xml'].replace('</Types>','<Default Extension="'+ext+'" ContentType="image/'+ext+'"/></Types>');
  files['word/_rels/document.xml.rels']=decl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.'+ext+'"/></Relationships>';
  files['word/media/logo.'+ext]=Uint8Array.from(atob(logo.src.split(',')[1]),c=>c.charCodeAt(0));
 }
 const local=[],directory=[],encoder=new TextEncoder();let offset=0;
 function header(size,fields){const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);for(const [pos,val,width] of fields)view[width===2?'setUint16':'setUint32'](pos,val,true);return bytes;}
 for(const [name,content] of Object.entries(files)){
  const n=encoder.encode(name),data=typeof content==='string'?encoder.encode(content):content;let crc=-1;
  for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}crc^=-1;
  local.push(header(30,[[0,0x04034b50],[4,20,2],[14,crc],[18,data.length],[22,data.length],[26,n.length,2]]),n,data);
  directory.push(header(46,[[0,0x02014b50],[4,20,2],[6,20,2],[16,crc],[20,data.length],[24,data.length],[28,n.length,2],[42,offset]]),n);offset+=30+n.length+data.length;
 }
 const end=header(22,[[0,0x06054b50],[8,Object.keys(files).length,2],[10,Object.keys(files).length,2],[12,directory.reduce((a,b)=>a+b.length,0)],[16,offset]]);
 const url=URL.createObjectURL(new Blob([...local,...directory,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
 const link=main.ownerDocument.createElement('a');link.href=url;link.download=title+'.docx';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
