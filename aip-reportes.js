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
 const monthName=new Intl.DateTimeFormat('es-PE',{month:'long',timeZone:'UTC'});
 const monthLabel=m=>monthName.format(new Date(m+'-01T00:00:00Z')).toLocaleUpperCase('es-PE')+' '+m.slice(0,4);
 function periodLabel(ms){
  const consecutive=ms.every((m,i)=>!i||Number(m.slice(5))===Number(ms[i-1].slice(5))+1);
  return (ms.length>1&&consecutive?[ms[0],ms.at(-1)].map(monthLabel).join(' A '):ms.map(monthLabel).join(' · '));
 }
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
 const table=(headers,rows,cls='')=>'<table'+(cls?' class="'+cls+'"':'')+'><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 function chart(title,rows,unit='h'){
  const max=Math.max(1,...rows.map(r=>r[1]));
  return '<h3>'+esc(title)+'</h3><table><thead><tr><th>Categoría</th><th>'+esc(unit)+'</th><th>Distribución</th></tr></thead><tbody>'+rows.map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+esc(v)+'</td><td><span class="bar" style="width:'+100*v/max+'%"></span></td></tr>').join('')+'</tbody></table>';
 }
 function calendars(m,levels,a3,institution,annual){
  const boxes={},dest={getElementById:id=>boxes[id]??={}};render(m,dest);
  return '<div class="month-block">'+(annual&&a3?'<p class="month-masthead">'+institution+'<br><strong>'+monthLabel(m)+'</strong></p>':'')+levels.map(n=>{
   const template=document.createElement('template');template.innerHTML=boxes[n==='pri'?'boxPri':'boxSec'].innerHTML;
   const rows=[...template.content.querySelectorAll('tr')].map(r=>[...r.cells]);
   // Split wide months on A4; keep continuous full-month grid on A3 so both levels fit on one sheet when legible.
   const width=a3?Math.max(1,rows[0].length-2):Math.ceil((rows[0].length-2)/2);
   let out='';for(let start=2;start<rows[0].length;start+=width){
    const heading=institution+' · '+labels[n]+' · '+monthLabel(m);
    const columns=2+rows[0].slice(start,start+width).length;
    out+='<table class="calendar"><colgroup><col class="slot-number"><col class="slot-time"><col span="'+(columns-2)+'"></colgroup>'+rows.map((row,i)=>(i===0?'<thead><tr class="calendar-context"><th colspan="'+columns+'">'+heading+'</th></tr>':i===1?'<tbody>':'')+'<tr>'+[...row.slice(0,2),...row.slice(start,start+width)].map(c=>{
     const tag=i?'td':'th',cls=legend.find(([k])=>k&&c.classList.contains(k))?.[0]||'';
     c.querySelectorAll('br').forEach(br=>br.replaceWith(' '));
     return '<'+tag+' class="'+cls+'">'+esc(c.textContent.trim())+'</'+tag+'>';
    }).join('')+'</tr>'+(i===0?'</thead>':'')).join('')+'</tbody></table>';
   }return '<section class="sheet">'+out+'<p class="legend">'+legend.map(([k,v])=>'<span class="'+k+'">'+v+'</span>').join(' · ')+' · —: disponibilidad sin atención asignada</p></section>';
  }).join('')+'</div>';
 }
 function documentBody(type,ms,levels){
  const f=i=>esc(field('f'+i).value),names=docentesAip(),year=ms[0].slice(0,4),days=ms.flatMap(diasMes),a3=type<2&&field('paper').value==='A3';
  const institution=f(2)||'Aula de Innovación Pedagógica',period=periodLabel(ms),education=levels.map(n=>labels[n]).join(' y ');
  let body='<header><div class="report-brand"><p>'+[f(15),f(0)||'DIRECCIÓN REGIONAL DE EDUCACIÓN',f(1)||'UNIDAD DE GESTIÓN EDUCATIVA LOCAL',institution,f(13),f(14)].filter(Boolean).join('<br>')+'</p></div><h1>'+esc(type===0?'Plan de atención del Aula de Innovación Pedagógica':tipos[type])+'</h1><p class="report-period">'+period+'</p><p class="report-level">'+education+'</p></header>';
  const counts=ms.flatMap(m=>levels.map(n=>({m,n,...registrosCalendarioAip(diasMes(m),n,{},names).conteo})));
  const sum=k=>counts.reduce((a,r)=>a+r[k],0),keys=['grupo','colegiado','soporte','man'];
  if(type===3){body+='<h2>INFORME N.° '+(f(7)?f(7)+'-':'')+year+'</h2>'+table(['Campo','Detalle'],[8,9,10,11,12,6].map(i=>[campos[i],field('f'+i).value]));}
  function indicators(){
   let html=table(['Mes','Nivel',...keys.map(k=>labels[k])],counts.map(r=>[r.m,labels[r.n],...keys.map(k=>r[k])]).concat([['Total','',...keys.map(sum)]]),type===1?'annual-summary':'');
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
   html+=chart('Cobertura acreditada acumulada hasta fin de mes',ms.map(m=>[m,new Set([...state.credits.values()].filter(c=>IEAipDistribucion.month(c.row)<=m).map(c=>IEAipDistribucion.key(c.row))).size]),'combinaciones');
    html+=table(['Rondas completas','Rondas parciales','Recuperaciones'],[[
     state.completed.filter(r=>ms.includes(r.close.date.slice(0,7))).length,state.partial.filter(r=>ms.includes(IEAipDistribucion.month(r.close))).length,[...state.credits.values()].filter(c=>c.recovered&&ms.includes(c.row.date.slice(0,7))).length]]);
   }return html;
  }
  if(type===3){partes.forEach((k,i)=>{if(field('inc'+i).checked)body+='<h2>'+k+'</h2>'+(field('text'+i).value.trim()?'<p>'+esc(field('text'+i).value)+'</p>':'')+(i===7?indicators():'');});if(field('extra-title').value.trim())body+='<h2>'+esc(field('extra-title').value)+'</h2><p>'+esc(field('extra').value)+'</p>';}
  else {if(type===1)body+='<p>'+([f(5)&&'Responsable PIP: '+f(5),f(4)&&'Dirección: '+f(4)].filter(Boolean).join(' · ')||'Aula de Innovación Pedagógica')+'</p><h2>Resumen de programación</h2>';if(type!==0)body+=indicators();if(type<2)body+=ms.map(m=>calendars(m,levels,a3,institution,type===1)).join('');}
  const closing=(type===3?'La ejecución efectiva requiere sustento documental. ':'')+
   'Programación del periodo: '+sum('grupo')+' h de atención pedagógica y '+sum('colegiado')+' h de colegiado.';
  const signature=(role,name)=>'<div class="signature"><span class="signature-line"></span><p>'+role+'</p>'+(name?'<p>'+name+'</p>':'')+'</div>';
  return body+'<footer class="report-close"><p class="close-context">'+closing+'</p><p>'+[f(3),f(6)].filter(Boolean).join(' · ')+'</p><div class="signatures">'+signature('Firma del PIP',f(5))+signature('V.° B.° de Dirección',f(4))+'</div><p>'+f(16)+'</p></footer>';
 }
 function printStyle(type,paper,a3,colors,institution){
  const pageHeader='"'+institution.replace(/["\\<>\r\n]/g,c=>'\\'+c.codePointAt(0).toString(16)+' ')+'"';
  return `@page{size:${paper};margin:${type<2?'8mm':'10mm'};@bottom-right{content:counter(page);font:9pt Arial}
  ${type>=2?'@top-center{content:'+pageHeader+';font:8pt Arial;color:#172d38;overflow-wrap:anywhere}':''}}
  @page :first{@top-center{content:none}}
  *{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  body{font:11pt Arial;color:#172d38;margin:0 auto;max-width:${a3?'404mm':'280mm'};padding:4mm}
  header{border-bottom:2px solid #286458;margin:0 0 2mm;padding-bottom:1.5mm;text-align:center;break-inside:avoid;break-after:avoid}
  .report-brand{display:grid;grid-template-columns:minmax(0,20mm) minmax(0,1fr) minmax(0,20mm);align-items:center;gap:2mm}
  .report-brand p{grid-column:2;grid-row:1;font-size:10pt;line-height:1.18}
  .report-brand img{grid-column:1;grid-row:1;max-width:20mm;width:auto;height:auto;max-height:17mm;justify-self:center}
  h1{font-size:19pt;margin:1.6mm 0 1mm;line-height:1.16}h2{font-size:13pt;margin:2.5mm 0 1mm}h3{font-size:10.5pt;margin:2mm 0 0.7mm}
  p{white-space:pre-line;overflow-wrap:anywhere;margin:1mm 0 1.6mm;orphans:2;widows:2}
  header p{margin:0.65mm 0}.report-period,.report-level{font-size:10pt}.report-period{font-weight:bold}
  h2,h3{break-after:avoid}table{border-collapse:collapse;width:100%;margin:1mm 0 2.5mm}
  td,th{border:1px solid #9aabb0;padding:0.85mm;overflow-wrap:break-word}th{background:#e8eff1}
  .annual-summary td,.annual-summary th{padding-top:.5mm;padding-bottom:.5mm}
  .report-statistics table{margin:.8mm 0 1.45mm}.report-statistics td,.report-statistics th{padding-top:.62mm;padding-bottom:.62mm}
  .statistical-close{break-inside:avoid}
  thead{display:table-header-group}tr,.sheet,.month-block,.report-close{break-inside:avoid}
  .calendar{table-layout:fixed;font-size:8.5pt;line-height:1.13;margin:1mm 0}
  .calendar .slot-number{width:6mm}.calendar .slot-time{width:${a3?'20mm':'21mm'}}
  .calendar td,.calendar th{padding:.42mm .5mm;overflow-wrap:anywhere;text-align:center;vertical-align:middle}
  .calendar .calendar-context th{text-align:left;padding:.65mm 1mm}
  .legend{margin:.8mm 0 1.4mm;font-size:9pt}
  .month-masthead{font-size:10pt;margin:0 0 2mm;text-align:center;break-after:avoid}
  .month-block.is-dense,.month-block.is-dense .sheet{break-inside:auto}
  .month-block.is-dense .sheet+.sheet{break-before:page}
  .bar{display:block;background:#307867;height:2mm}
  ${type===1?'.month-block{break-before:page}':''}${a3?'':'.sheet+.sheet{break-before:page}'}
  .report-close{margin-top:2mm;font-size:10pt}.report-close p{margin:0 0 .8mm}.report-close p:empty{display:none}
  .close-context{font-weight:bold}
  .signatures{display:flex;justify-content:space-around;gap:8mm;margin:0 0 1mm}
  .signature{width:36%;max-width:65mm;text-align:center;overflow-wrap:anywhere}
  .signature-line{display:block;height:15mm;border-bottom:1px solid currentColor;margin:0 0 1mm}
  nav{padding:12px;background:#edf3f1}button{padding:8px;margin:4px}
  ${colors}
  @media print{nav{display:none}body{padding:0;max-width:none}}
  @media screen and (max-width:600px){.month-block{overflow-x:auto}.calendar{min-width:650px}.report-brand{grid-template-columns:14mm minmax(0,1fr) 14mm}.report-brand img{max-width:14mm}}
  `;
 }
 function allowDenseA3Months(report){
  const doc=report.ownerDocument,probe=doc.createElement('div');
  probe.style.cssText='position:absolute;visibility:hidden;inset:0 auto auto -10000px;width:404mm';
  doc.body.append(probe);
  const pxPerMm=probe.getBoundingClientRect().width/404;
  try{
   for(const month of report.querySelectorAll('.month-block')){
    probe.replaceChildren(month.cloneNode(true));
    // A3 landscape, less the print margins. Leave room for rounding in print.
    if(probe.firstElementChild.getBoundingClientRect().height>280*pxPerMm)month.classList.add('is-dense');
   }
  }finally{probe.remove();}
 }
 async function preview(){
  let w;try{
   const ms=months(),type=+field('tipo').value,levels=field('level').value==='ambos'?['pri','sec']:[field('level').value],a3=type<2&&field('paper').value==='A3';
   const body=documentBody(type,ms,levels);w=window.open('','_blank');if(!w)throw Error('Permite abrir la vista previa en una nueva pestaña.');
   const paper=type<2?field('paper').value+' landscape':'A4 portrait';
   const rules=[...document.querySelectorAll('style')].flatMap(style=>[...style.sheet?.cssRules||[]]);
   const colors=legend.filter(([k])=>k).map(([k])=>{
    const color=rules.find(r=>r.selectorText==='.'+k)?.style.backgroundColor;
    if(!color)throw Error('Falta el color del calendario para '+k+'.');
    return '.'+k+'{background:'+color+'}';
   }).join('');
   const institution=field('f2').value.trim()||'Aula de Innovación Pedagógica';
   w.document.write('<!doctype html><html lang="es"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>'+tipos[type]+'</title><style>'+printStyle(type,paper,a3,colors,institution)+'</style><nav><button id="print">Imprimir / Guardar como PDF</button>'+(type>=2?'<button id="word">Descargar Word</button>':'')+'<button id="back">Regresar a la configuración</button><p>Para PDF elige Guardar como PDF en el navegador. Activa gráficos de fondo y selecciona impresión a color.</p></nav><main'+(type===2?' class="report-statistics"':'')+'>'+body+'</main></html>');w.document.close();
   const report=w.document.querySelector('main');report.dataset.institution=institution;
   if(type===2){
    const footer=report.lastElementChild,table=footer.previousElementSibling;
    if(table?.tagName==='TABLE'){
     const close=w.document.createElement('div');close.className='statistical-close';
     table.before(close);close.append(table,footer);
    }
   }
   const logo=await logoData();if(logo){const img=w.document.createElement('img');img.src=logo;img.alt='Insignia institucional';w.document.querySelector('.report-brand').prepend(img);await img.decode();}
   if(a3)allowDenseA3Months(report);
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
 function paragraph(text,{style='Normal',bold=false,keep=false}={}){
  return '<w:p><w:pPr><w:pStyle w:val="'+style+'"/>'+(keep?'<w:keepNext/>':'')+
   '</w:pPr><w:r>'+(bold?'<w:rPr><w:b/></w:rPr>':'')+String(text).split('\n').map(t=>'<w:t xml:space="preserve">'+xml(t)+'</w:t>').join('<w:br/>')+'</w:r></w:p>';
 }
 const centeredCell=(text,style='Centered')=>paragraph(text,{style});
 const cleanTable=(widths,cells)=>'<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+
  widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>'+
  cells.map((c,i)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[i]+'" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'+c+'</w:tc>').join('')+'</w:tr></w:tbl>';
 const logo=main.querySelector('header img');
 function convert(el){
  if(el.tagName==='IMG'){const h0=576000,w0=Math.round(h0*(el.naturalWidth||1)/(el.naturalHeight||1)),cx=Math.min(4500000,w0),cy=w0>cx?Math.round(h0*cx/w0):h0;return '<w:p><w:r><w:drawing><wp:inline><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="1" name="Insignia"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="Insignia"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';}
  if(el.tagName==='TABLE')return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+['top','bottom','left','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="A8B4B9"/>').join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+Array.from(el.rows[0].cells,()=>'<w:gridCol/>').join('')+'</w:tblGrid>'+Array.from(el.rows,(r,i)=>{
   const header=Array.from(r.cells).every(c=>c.tagName==='TH'),keep=header||el.parentElement?.classList.contains('statistical-close')||
    (el.rows.length<=5&&i<el.rows.length-1)||i===el.rows.length-2;
   return '<w:tr><w:trPr><w:cantSplit/>'+(header?'<w:tblHeader/>':'')+'</w:trPr>'+Array.from(r.cells,c=>{
    const bar=c.querySelector('.bar');
    return '<w:tc>'+paragraph(bar?'▰'.repeat(Math.round(parseFloat(bar.style.width)/10)):c.innerText,
     {style:'TableText',bold:header,keep})+'</w:tc>';
   }).join('')+'</w:tr>';
  }).join('')+'</w:tbl>';
  if(el.classList?.contains('report-brand'))return cleanTable([1350,6850,1350],[
   logo?convert(logo):paragraph(''),centeredCell(el.querySelector('p').innerText),paragraph('')
  ]);
  if(el.classList?.contains('signatures'))return cleanTable([4820,4820],Array.from(el.children,sign=>
   centeredCell('____________________________','SignatureLine')+
   Array.from(sign.querySelectorAll('p'),p=>centeredCell(p.innerText)).join('')));
  if(['MAIN','HEADER','SECTION','FOOTER'].includes(el.tagName)||el.classList?.contains('statistical-close'))return Array.from(el.children,convert).join('');
  if(el.tagName==='P'&&!el.innerText.trim())return '';
  const style={H1:'Title',H2:'Heading1',H3:'Heading2'}[el.tagName]||
   (el.parentElement?.tagName==='HEADER'?'Centered':el.classList?.contains('close-context')?'Closing':'Normal');
  return paragraph(el.innerText,{style,keep:el.parentElement?.tagName==='HEADER'||el.parentElement?.tagName==='FOOTER'&&el.nextElementSibling?.tagName==='DIV'});
 }
 const wns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',orel='http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
 const style=(id,name,size,ppr='',rpr='')=>'<w:style w:type="paragraph" w:styleId="'+id+'"><w:name w:val="'+name+'"/>'+
  (id==='Normal'?'':'<w:basedOn w:val="Normal"/>')+'<w:pPr>'+ppr+'</w:pPr><w:rPr><w:sz w:val="'+size+'"/>'+rpr+'</w:rPr></w:style>';
 const keepHeading='<w:keepNext/><w:keepLines/><w:spacing w:before="95" w:after="32"/>';
 const center='<w:jc w:val="center"/>';
 const styles=decl+'<w:styles xmlns:w="'+wns+'">'+
  style('Normal','Normal',22,'<w:widowControl/><w:spacing w:after="65" w:line="255" w:lineRule="auto"/>','<w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>')+
  style('Title','Title',36,keepHeading+center,'<w:b/>')+
  style('Heading1','heading 1',26,keepHeading+'<w:outlineLvl w:val="0"/>','<w:b/>')+
  style('Heading2','heading 2',22,keepHeading+'<w:outlineLvl w:val="1"/>','<w:b/>')+
  style('Centered','Membrete',21,'<w:keepLines/><w:spacing w:after="30"/>'+center)+
  style('TableText','Tabla',20,'<w:keepLines/><w:spacing w:before="16" w:after="16" w:line="235" w:lineRule="auto"/>')+
  style('Closing','Cierre',20,'<w:keepNext/><w:keepLines/>','<w:b/>')+
  style('SignatureLine','Línea para firma',20,'<w:keepNext/><w:keepLines/><w:spacing w:before="650" w:after="25"/>'+center)+
  '</w:styles>';
 const institution=main.dataset?.institution;
 const files={'[Content_Types].xml':decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'+(institution?'<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>':'')+'</Types>',
 '_rels/.rels':decl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':decl+'<w:document xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w="'+wns+'"><w:body>'+convert(main)+'<w:sectPr>'+
  (institution?'<w:headerReference w:type="default" r:id="rId4"/><w:footerReference w:type="first" r:id="rId3"/>':'')+
  '<w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="420" w:footer="540"/>'+
  (institution?'<w:titlePg/>':'')+'</w:sectPr></w:body></w:document>',
 'word/styles.xml':styles,
 'word/footer1.xml':decl+'<w:ftr xmlns:w="'+wns+'"><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:fldSimple w:instr=" PAGE "/></w:p></w:ftr>'};
 let rels='<Relationship Id="rId2" Type="'+orel+'styles" Target="styles.xml"/><Relationship Id="rId3" Type="'+orel+'footer" Target="footer1.xml"/>';
 if(institution){
  rels+='<Relationship Id="rId4" Type="'+orel+'header" Target="header1.xml"/>';
  files['word/header1.xml']=decl+'<w:hdr xmlns:w="'+wns+'"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>'+xml(institution)+'</w:t></w:r></w:p></w:hdr>';
 }
 if(logo){
  const ext=logo.src.startsWith('data:image/png;')?'png':'jpeg';
  files['[Content_Types].xml']=files['[Content_Types].xml'].replace('</Types>','<Default Extension="'+ext+'" ContentType="image/'+ext+'"/></Types>');
  rels+='<Relationship Id="rId1" Type="'+orel+'image" Target="media/logo.'+ext+'"/>';
  files['word/media/logo.'+ext]=Uint8Array.from(atob(logo.src.split(',')[1]),c=>c.charCodeAt(0));
 }
 files['word/_rels/document.xml.rels']=decl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels+'</Relationships>';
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
