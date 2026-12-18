'use strict';
// Exact full-screen read-overlay deltas (PR118) for historical comparisons only. Runtime tests use raw sources.
const assert=require('node:assert/strict'),edits={
 // Exact Primary transversal catalog and authorization changes for historical snapshots.

  "apps-script/Codigo.js": [
    [
      "    ['Personal Social','Comunicación','Arte y Cultura','Matemática','Ciencia y Tecnología','Educación Religiosa'].forEach(function(area) {\n",
      "    ['Personal Social','Comunicación','Arte y Cultura','Matemática','Ciencia y Tecnología','Educación Religiosa','Competencias Transversales'].forEach(function(area) {\n"
    ],
    [
      "  if(nivel==='secundaria'&&area==='Competencias Transversales')continue;\n",
      "  if(area==='Competencias Transversales')continue;\n"
    ],
    [
      "      ],\n      \"Competencias Transversales\": [\n        \"Se desenvuelven en entornos virtuales generados por las TIC\",\n        \"Gestiona su aprendizaje de manera autónoma\"\n",
      ""
    ]
  ],
  "registro-academic-model.js": [
    [
      "      ],\n      \"Competencias Transversales\": [\n        \"Se desenvuelven en entornos virtuales generados por las TIC\",\n        \"Gestiona su aprendizaje de manera autónoma\"\n",
      ""
    ]
  ],
  "registro-notas2-prefetch.js": [
    [
      "    if(area==='Competencias Transversales'&&(profile.nivel!=='primaria'||!explicit))continue;\n",
      "    if(area==='Competencias Transversales')continue;\n"
    ]
  ]
,
 "registro-notas2-ui.js": [
  // Exact entry prefetch and inline feedback deltas for historical comparisons.
  [" // La primera lectura visible y la primera reserva pueden viajar juntas.\n // El permiso de arranque solo dura la llamada síncrona a start, nunca habilita edición.\n let openingQueue=false,loadedOwner='';\n function startEntryQueue(c,key){\n  if(!prefetch||key!==binding()||loadedOwner===prefetchOwner()||!contextAuthorization(c)||\n     !root.IEAcademicResetClient?.readOnly||readonly()||tutor()||missingRoster(c)||\n     document.visibilityState==='hidden'||save.pending||download.pending||uploadAttendance.pending)return;\n  const sameRoom=x=>x.grado===c.grado&&x.seccion===c.seccion;\n  const list=candidates().filter(x=>x.bim===c.bim&&contextAuthorization(x));\n  if(!list.length)return;\n  list.sort((a,b)=>Number(sameRoom(b))-Number(sameRoom(a)));\n  openingQueue=true;\n  try{prefetch.resume();prefetch.start(c,list);}finally{openingQueue=false;}\n }\n function startPrefetch(){", " function startPrefetch(){"],
  ["canRun:()=>openingQueue||backgroundEligible(),", "canRun:backgroundEligible,"],
  ["  const response=requestFor(c,session,body,options);\n  if(body.action==='loadnotas2'&&clients.get(key)?.status().panels.calificar.version==null){\n   try{startEntryQueue(c,key);}catch(_){/* Una precarga opcional no debe interrumpir la lectura principal. */}\n  }\n  return response;", "  return requestFor(c,session,body,options);"],
  ["  loadedOwner=prefetchOwner();\n  prefetch.resume();const list=candidates();", "  prefetch.resume();const list=candidates();"],
  ["  // La espera sigue bloqueando la edición de la tabla pendiente, no la navegación.\n  const inlineGrades=loadedOwner!==''&&loadedOwner===prefetchOwner()&&!roster&&!download.pending&&\n    !uploadAttendance.pending&&pane!=='asistencia'&&authorized()&&!readonly();\n  const operation=access||load?(pane==='asistencia'?", "  const operation=access||load?(pane==='asistencia'?"],
  ["fullscreen=!!pending&&!backgroundRoster&&!inlineGrades&&!!operation", "fullscreen=!!pending&&!backgroundRoster&&!!operation"],

  // Manual Promedios restore only.
  [" async function download(){const client=get(),pane=currentPanel();if(pane==='resumen'||!client||download.pending)return false;download.pending=true;prefetch?.hold('recovery');try{if(canEdit())collect();\n  const memoria=pane==='promedios'&&typeof primeraCorreccionMasiva==='function'&&primeraCorreccionMasiva.memoria;\n  const ses=memoria&&getLoginSession();\n  const restauradas=ses?.token&&memoria.scope===JSON.stringify([ses.token,ses.user||'',cloudClaveReg()])?memoria.celdas:null;\n  const ok=await client.load({manual:true,panel:pane});if(ok){restauradas?.clear();render();toast('Se restauró la última versión confirmada.');}return ok;}finally{download.pending=false;prefetch?.release('recovery');if(prefetch&&backgroundEligible())startPrefetch();}}"," async function download(){const client=get(),pane=currentPanel();if(pane==='resumen'||!client||download.pending)return false;download.pending=true;prefetch?.hold('recovery');try{if(canEdit())collect();const ok=await client.load({manual:true,panel:pane});if(ok){render();toast('Se restauró la última versión confirmada.');}return ok;}finally{download.pending=false;prefetch?.release('recovery');if(prefetch&&backgroundEligible())startPrefetch();}}"],
  [
   "/* Mandatory-read overlay: same visual language as the save dialog, independent state, presentation only. */\n(function(root){\n 'use strict';\n let box,title,info,key='';\n function mount(){\n  if(box||typeof document.createElement!=='function'||!document.head||!document.body)return;\n  const style=document.createElement('style');style.textContent='#academicLoadOverlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:#0f172a70}#academicLoadOverlay[hidden]{display:none}#academicLoadOverlay [data-load-card]{box-sizing:border-box;width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;border:1px solid #e2e8f0;border-radius:20px;padding:28px 24px;background:#fff;color:#0f172a;text-align:center;box-shadow:0 18px 60px #0f172a26}#academicLoadOverlay [data-load-icon]{display:block;box-sizing:border-box;width:44px;height:44px;margin:0 auto 18px;border:4px solid #dbeafe;border-top-color:#0284c7;border-radius:50%;animation:academicSaveSpin 1s linear infinite}#academicLoadOverlay h2{font-size:18px;line-height:1.5;font-weight:700;margin:0;overflow-wrap:anywhere}#academicLoadOverlay p{font-size:14px;line-height:1.5;color:#475569;margin:12px 0 0}@keyframes academicSaveSpin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){#academicLoadOverlay [data-load-icon]{animation-duration:2.5s}}@media print{#academicLoadOverlay{display:none!important}}';document.head.appendChild(style);\n  const node=document.createElement('div');node.id='academicLoadOverlay';node.hidden=true;node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');\n  const card=document.createElement('div');card.dataset.loadCard='';const icon=document.createElement('span');icon.dataset.loadIcon='';icon.setAttribute('aria-hidden','true');\n  title=document.createElement('h2');title.id='academicLoadMessage';info=document.createElement('p');info.id='academicLoadDetail';\n  card.append(icon,title,info);node.appendChild(card);document.body.appendChild(node);box=node;\n }\n function show(message,detail){\n  try{mount();}catch(_){return false;}if(!box)return false;const next=message+'\\n'+detail;\n  if(key!==next){title.textContent=message;info.textContent=detail;key=next;}box.hidden=false;box.setAttribute('aria-busy','true');return true;\n }\n function hide(){if(box&&!box.hidden){box.hidden=true;box.setAttribute('aria-busy','false');}key='';}\n root.IEAcademicLoadFeedback={show,hide,available:()=>{try{mount();}catch(_){}return !!box;},visible:()=>!!box&&!box.hidden};\n})(window);\n/* Integración Notas 2.0",
   "/* Integración Notas 2.0"
  ],
  [
   "  const operation=access||load?(pane==='asistencia'?'asistencia':'calificaciones'):roster?'padron':null,fullscreen=!!pending&&!backgroundRoster&&!!operation&&!!root.IEAcademicLoadFeedback?.available?.();\n  return {state:sinPadron?'SIN_PADRON':null,pending:!!pending,blocking:!!pending&&!backgroundRoster,backgroundRoster,detail,missing,pane,error,operation,fullscreen,context:aula+' · Bimestre '+c.bim};",
   "  return {state:sinPadron?'SIN_PADRON':null,pending:!!pending,blocking:!!pending&&!backgroundRoster,backgroundRoster,detail,missing,pane,error};"
  ],
  [
   "   if(grid){draw(grid,active&&!state.fullscreen?state.detail:'',active&&state.blocking&&!state.fullscreen);",
   "   if(grid){draw(grid,active?state.detail:'',active&&state.blocking);"
  ],
  [
   "notice.hidden=!active||!state.blocking||state.fullscreen||(state.missing&&!!grid);",
   "notice.hidden=!active||!state.blocking||(state.missing&&!!grid);"
  ],
  [
   "  if(state.fullscreen)root.IEAcademicLoadFeedback.show(({padron:'Cargando padrón...',calificaciones:'Cargando calificaciones...',asistencia:'Cargando asistencia...'})[state.operation],state.context);else root.IEAcademicLoadFeedback?.hide();\n",
   ""
  ]
 ],
 "registro.html": [
  // PR141/143: strict print-only deltas before comparing historical snapshots.
  ["  /* Registro: paginación e insignia */\n  /* Las cajas de margen vacías sustituyen las marcas automáticas de Chromium. */\n  @page {\n    @top-left { content:\" \"; }\n    @bottom-left { content:\" \"; }\n  }\n  @media print {\n    /* min-h-screen puede prolongar el cuerpo en una página de orientación predeterminada. */\n    body { min-height:0!important; background:white; }\n    #printArea .print-hdr {\n      display:grid; grid-template-columns:22mm minmax(0,1fr) 22mm; align-items:center;\n      gap:0 4mm; text-align:center; break-inside:avoid; break-after:avoid;\n    }\n    #printArea .print-hdr img {\n      grid-column:1; grid-row:1 / 3; width:22mm; height:auto; print-color-adjust:exact; -webkit-print-color-adjust:exact;\n    }\n    #printArea .print-hdr h1 { grid-column:2; align-self:end; }\n    #printArea .print-hdr h2 { grid-column:2; align-self:start; }\n    #printArea .bimestral-report .print-hdr { margin-bottom:3mm; padding-bottom:2mm; }\n    #printArea .bimestral-report .print-hdr h1 { margin-bottom:1mm; }\n    #printArea .bimestral-meta { gap:1mm 4mm; padding:2mm; margin-bottom:3mm; }\n    #printArea .summary-stats { margin:3mm 0; padding:2mm; }\n    #printArea .summary-stats > table th, #printArea .summary-stats > table td { padding:1mm; }\n    #printArea .summary-counts { margin-bottom:2mm; }\n    #printArea .calificar-print .legend { margin:2mm 0; }\n    #printArea .calificar-print .legend p { margin:0.5mm 0; }\n    #printArea .legend p:last-child, #printArea .competence-stats tr:last-child { break-after:avoid; }\n    /* Resumen: columna informativa, también identificable en escala de grises. */\n    #printArea .bimestral-table th.referencial,\n    #printArea .bimestral-table td[data-referencial] {\n      border-left:1.5pt solid #55768b; background:#eff6fb!important;\n      print-color-adjust:exact; -webkit-print-color-adjust:exact;\n    }\n    #printArea .bimestral-table th.referencial { background:#cce3f2!important; color:#163d58!important; }\n    #printArea td[data-referencial=\"C\"] { color:#ba202b; }\n    #printArea td[data-referencial=\"B\"] { color:#ad4b00; }\n    #printArea td[data-referencial=\"A\"] { color:#137240; }\n    #printArea td[data-referencial=\"AD\"] { color:#154eb5; }\n    #printArea .summary-stats { break-after:avoid; }\n    #printArea .cierre-firmas { break-inside:avoid; }\n    #printArea .promedios-print table td.celda-firmas {\n      padding:0; border:0; background:white; white-space:normal;\n    }\n    #printArea .bimestral-signatures, #printArea .print-sign {\n      margin-top:0; align-items:start; break-inside:avoid; break-before:avoid;\n    }\n    #printArea .bimestral-signature, #printArea .print-sign div { margin-top:40mm; }\n    #printArea .bimestral-signature { padding-top:1.5mm; }\n  }\n", ""],
  ["async function imprimirRegistroListo(){\n const area=document.getElementById('printArea');\n const informe=area.firstElementChild;\n try {\n   const cabeceras=Array.from(informe.querySelectorAll('.print-hdr'));\n   if(!cabeceras.length)throw Error('Falta el encabezado');\n   await Promise.all(cabeceras.map(async cabecera=>{\n     const insignia=new Image();\n     insignia.alt='Insignia institucional';\n     insignia.src='icon-192.png';\n     cabecera.prepend(insignia);\n     await insignia.decode();\n     if(!insignia.complete||!insignia.naturalWidth)throw Error('Insignia incompleta');\n   }));\n } catch {\n   if(area.firstElementChild===informe)alert('No se pudo cargar la insignia institucional. Vuelve a intentar la impresión.');\n   return;\n }\n // Un segundo informe puede haber sustituido al primero durante la carga.\n if(area.firstElementChild!==informe)return;\n agruparFirmasImpresion(informe);\n window.print();\n}\n\nfunction agruparFirmasImpresion(informe){\n // Solo se reorganiza la copia imprimible. Se conservan el orden y los textos.\n const pie=informe.querySelector('footer');\n const previo=pie?.previousElementSibling;\n if(!previo)return;\n if(previo.matches('.competence-stats, p')){\n   const grupo=document.createElement('div');\n   grupo.className='cierre-firmas';\n   previo.before(grupo);\n   grupo.append(previo,pie);\n }else if(previo.matches('.legend')){\n   const ultima=previo.lastElementChild;\n   if(ultima){\n     const grupo=document.createElement('div');\n     grupo.className='cierre-firmas';\n     previo.after(grupo);\n     grupo.append(ultima,pie);\n   }\n }else if(previo.matches('.print-conclusions, .bimestral-table')){\n   // En Promedios sin estadísticas, mantener una fila de datos junto a las firmas.\n   const tabla=previo.matches('table')?previo:previo.querySelector('table');\n   const fila=tabla?.tBodies[0]?.lastElementChild;\n   if(!fila)return;\n   const cierre=tabla.createTBody();\n   cierre.className='cierre-firmas';\n   cierre.append(fila);\n   const celda=cierre.insertRow().insertCell();\n   celda.className='celda-firmas';\n   celda.colSpan=fila.cells.length;\n   celda.append(pie);\n }\n}\n", ""],
  [" document.getElementById('printArea').innerHTML=html;\n return imprimirRegistroListo();", " document.getElementById('printArea').innerHTML=html;\n window.print();"],
  [" document.getElementById('printArea').innerHTML=html;return imprimirRegistroListo();", " document.getElementById('printArea').innerHTML=html;window.print();"],
  [" const pa=document.getElementById('printArea');pa.innerHTML=html;\n return imprimirRegistroListo();", " const pa=document.getElementById('printArea');pa.innerHTML=html;\n window.print();"],
  // Only the exact Resumen print column addition.
  [" html+='<table class=\"bimestral-table\"><colgroup><col class=\"bimestral-number-column\"><col class=\"bimestral-name-column\">'+comps.map(()=>'<col>').join('')+(esPromedios?'':'<col>')+'</colgroup><thead><tr><th class=\"bimestral-number\">N.º</th><th class=\"bimestral-name\">Estudiante</th>'+comps.map(cp=>'<th>'+escapeRegistro(cp)+'</th>').join('')+(esPromedios?'':'<th class=\"referencial\">Promedio referencial</th>')+'</tr></thead><tbody>';\n alumnos.forEach((al,i)=>{const id=studentKey(al);html+='<tr><td class=\"bimestral-number\">'+(i+1)+'</td><td class=\"bimestral-name\">'+escapeRegistro(al.nombre)+'</td>'+comps.map(cp=>'<td class=\"bimestral-grade\">'+(competenciaTrabajada(cp)?'<span class=\"bimestral-result\">'+escapeRegistro(notaCompAlumno(cp,id).letra||'—')+'</span>':'<small>No trabajada este bimestre</small>')+'</td>').join('');\n   if(!esPromedios){\n     const r=promReferencialAlumno(id);\n     html+='<td class=\"bimestral-grade\" data-referencial=\"'+escapeRegistro(r.letra||'')+'\"><span class=\"bimestral-result\">'+(modoCalif==='num'&&r.exacto&&r.prom!==''?r.prom+' → ':'')+(r.letra||'—')+'</span></td>';\n   }\n   html+='</tr>';\n });\n"," html+='<table class=\"bimestral-table\"><colgroup><col class=\"bimestral-number-column\"><col class=\"bimestral-name-column\">'+comps.map(()=>'<col>').join('')+'</colgroup><thead><tr><th class=\"bimestral-number\">N.º</th><th class=\"bimestral-name\">Estudiante</th>'+comps.map(cp=>'<th>'+escapeRegistro(cp)+'</th>').join('')+'</tr></thead><tbody>';\n alumnos.forEach((al,i)=>{const id=studentKey(al);html+='<tr><td class=\"bimestral-number\">'+(i+1)+'</td><td class=\"bimestral-name\">'+escapeRegistro(al.nombre)+'</td>'+comps.map(cp=>'<td class=\"bimestral-grade\">'+(competenciaTrabajada(cp)?'<span class=\"bimestral-result\">'+escapeRegistro(notaCompAlumno(cp,id).letra||'—')+'</span>':'<small>No trabajada este bimestre</small>')+'</td>').join('')+'</tr>';});\n"],
  [
   "pintarCargaRegistro(document.getElementById(id)||box,state?.fullscreen?'':state?.detail||'Recuperando información del servidor',!!state?.blocking&&!state?.fullscreen);",
   "pintarCargaRegistro(document.getElementById(id)||box,state?.detail||'Recuperando información del servidor',!!state?.blocking);"
  ]
 ]
};
// Only these exact two functions may be projected back to the pre-fix snapshots.
function beforeBulkCorrection(source){
 const hashes={
  primeraCorreccionMasiva:'43837abc52e8d6f2547f7d0ab8d622d629e6768ae4eed777a8599cb7020bb140',
  calificarAreaMasiva:'23057b3258d88f0746279e5d047e7bc6151a4a2d9f97b346cbd8b65f71c11ead'
 };
 const fn=(s,name)=>{const a=s.indexOf('function '+name+'(');return a<0?'':s.slice(a,s.indexOf('\n}',a)+2);};
 for(const [name,hash] of Object.entries(hashes)){
  const current=fn(source,name);
  if(require('node:crypto').createHash('sha256').update(current).digest('hex')!==hash)continue;
  if(!beforeBulkCorrection.base)beforeBulkCorrection.base=require('node:child_process').execFileSync('git',['show','5d71442df50aa7d8e19b7ff094913849530f6a23:registro.html'],{encoding:'utf8',maxBuffer:4000000}).replace(/\r\n/g,'\n');
  source=source.replace(current,()=>fn(beforeBulkCorrection.base,name));
 }
 return source;
}
module.exports=(file,source)=>{
 if(file==='registro.html')source=beforeBulkCorrection(source.replace(/\r\n/g,'\n'));
 let s=require('./registro-access-renewal-boundary.cjs')(file,require('./promedios-comparativo-align-boundary.cjs')(file,source.replace(/\r\n/g,'\n')));for(const [current,previous]of edits[file]||[])if(s.includes(current)){assert.equal(s.split(current).length,2,'Unique read overlay delta');s=s.replace(current,previous);}return s;};
module.exports.edits=edits;
