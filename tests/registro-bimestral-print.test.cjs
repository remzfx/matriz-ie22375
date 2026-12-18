const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{report,build}=require('./registro-bimestral-print-fixture.cjs');
const src=fs.readFileSync(path.join(__dirname,'..','registro.html'),'utf8').replace(/\r\n/g,'\n'),cases=[['secundaria','Educación para el Trabajo (EPT)',1],['secundaria','Arte y Cultura',2],['secundaria','Comunicación',3],['secundaria','Matemática',4],['primaria','Arte y Cultura',2],['primaria','Comunicación',3],['primaria','Matemática',4],['primaria','Personal Social',5]];
for(const [level,area,n]of cases)for(const count of [30,40])for(const mode of ['letra','num'])test(level+' '+n+' competencies '+count+' students '+mode+': isolated institutional bimestral report',()=>{
 const f=report({level,area,count,mode}),h=f.html;assert.equal(f.comps.length,n);assert.equal(f.prints,1);assert.equal(f.after,f.before);assert.equal(f.calls.length,0);const numbers=[...h.matchAll(/<td class="bimestral-number">(\d+)<\/td>/g)].map(m=>Number(m[1]));assert.deepEqual(numbers,Array.from({length:count},(_,i)=>i+1));assert.equal((h.match(/<td class="bimestral-grade">/g)||[]).length,count*n);assert.equal((h.match(/data-referencial=/g)||[]).length,count);for(const al of f.alumnos.slice(0,count))assert.ok(h.includes(al.nombre));for(const cp of f.comps)assert.ok(h.includes(f.c.escapeRegistro(cp)));assert.doesNotMatch(h,/STALE_EVIDENCE_MARKER|print-tbl|print-break|<th>PROM<|<th>NL<|summary-reference|<input|<textarea/);assert.equal((h.match(/<table/g)||[]).length,3);assert.ok(h.indexOf('Estadísticas por competencia')>h.indexOf('</tbody></table>'));for(const label of ['N.º','REGISTRO AUXILIAR BIMESTRAL','Área:','Grado:','Sección:','Bimestre:','Año:','Docente:','Fecha:','Sin nota','Conclusiones pendientes','Avance'])assert.ok(h.includes(label));assert.match(h,/2027/);assert.match(h,/DOCENTE FICTICIO DE PRUEBA/);const stat=f.c.datosEstadisticasCompetencias(f.comps,f.c.estudiantes())[0];assert.equal(stat.matriculados,count);assert.equal(stat.evaluados,count-1);assert.equal(stat.pendientes,1);assert.equal(stat.conclusionesPendientes,1);assert.ok(h.includes(stat.evaluados+'/'+count+' · '+stat.avance.toFixed(1)+' %'));
});
test('Main Print/PDF delegates to active tab while Resumen and detailed evidence remain explicit',()=>{assert.match(src,/onclick="imprimirPestanaActiva\(\)">🖨 Imprimir \/ PDF/);assert.match(src,/onclick="imprimirResumen\(\)">Imprimir Resumen \/ PDF/);assert.doesNotMatch(src,/>Imprimir detalle de evidencias<\/button>/);assert.match(src,/Imprimir general · Calificar/);});

test('Report CSS uses A4 landscape with 10mm margins, centered/middle grades, complete names and repeatable unsplit rows',()=>{
 assert.match(src,/@page registro-resumen \{size:A4 landscape;margin:10mm;/);assert.match(src,/#printArea:has\(> \.bimestral-report\) \{page:registro-resumen;padding:0!important;/);assert.match(src,/#printArea \.bimestral-table \{width:100%;border-collapse:collapse;table-layout:fixed;/);assert.match(src,/\.bimestral-name \{text-align:left;white-space:normal;overflow-wrap:anywhere;/);assert.match(src,/\.bimestral-grade \{text-align:center;vertical-align:middle;/);assert.match(src,/\.bimestral-table thead \{display:table-header-group;/);assert.match(src,/\.bimestral-table tr,#printArea \.competence-stats tr \{break-inside:avoid;page-break-inside:avoid;/);assert.match(src,/\.bimestral-report \.stats-scroll \{overflow:visible;max-height:none;/);
});
test('Missing configured year is reported honestly rather than silently hardcoding 2026; metadata is escaped',()=>{
 const f=report({year:null});assert.match(f.html,/Año:<\/b> No configurado/);f.c.loadPeriodosAdmin=()=>({anio:2028});f.el('inpDocente').value='DOCENTE FICTICIO <texto> & "comillas"';f.c.imprimirResumen();assert.match(f.el('printArea').innerHTML,/2028/);assert.match(f.el('printArea').innerHTML,/&lt;texto&gt; &amp;/);assert.doesNotMatch(f.el('printArea').innerHTML,/<texto>/);
});
test('Live Server fixture is self-contained, synthetic and network-disabled, with actual report and print styles',()=>{
 const h=build({level:'primaria',area:'Personal Social',count:40});assert.match(h,/connect-src 'none'/);assert.match(h,/id="fixturePrint"/);assert.match(h,/window.print\(\)/);assert.match(h,/bimestral-report/);assert.match(h,/@page registro-resumen/);assert.doesNotMatch(h,/script.google|fetch\(/);
});
for(const level of ['primaria','secundaria'])for(const mode of ['letra','num'])test(level+' '+mode+' reference column matches every Resumen row, only in Resumen',()=>{
 const f=report({level,mode,area:level==='primaria'?'Personal Social':'Matemática'}),c=f.c;
 for(const cp of f.comps)c.store.finales[c.finalKey(cp,c.studentKey(f.alumnos[0]))]={nota20:15,nivel:'A',origen:'numero',ts:1};
 const before=JSON.stringify(c.store);
 c.renderAvance();c.imprimirResumen();
 const screen=Array.from(f.el('avanceBox').innerHTML.matchAll(/<td class="summary-reference">([^<]*)<\/td>/g),m=>m[1]);
 const printed=f.el('printArea').innerHTML.split('</table>')[0];
 assert.match(printed,/<th class="referencial">Promedio referencial<\/th><\/tr><\/thead>/);
 assert.equal(screen.length,f.count);assert.equal(screen[0],mode==='num'?'15 → A':'A');
 assert.deepEqual(Array.from(printed.matchAll(/<span class="bimestral-result">([^<]*)<\/span><\/td><\/tr>/g),m=>m[1]),screen);
 const levels=Array.from(printed.matchAll(/<td class="bimestral-grade" data-referencial="([^"]*)">/g),m=>m[1]);
 assert.deepEqual(levels,screen.map(v=>v==='—'?'':v.split(' → ').pop()));
 c.imprimirResumen({promedios:true});assert.doesNotMatch(f.el('printArea').innerHTML.split('</table>')[0],/Promedio referencial|data-referencial/);
 assert.equal(JSON.stringify(c.store),before);
});
