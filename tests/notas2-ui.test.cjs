// Adapter integration, entirely in memory: no browser profile, network or real storage.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),core=require('../registro-notas2.js');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(missing,prepare){
 const context={nivel:'secundaria',bim:'III',grado:1,seccion:'A',area:'Matemática'},key=Object.values(context).join('||'),prefix=key+'||';
 const data=Object.fromEntries(Object.values(core.fields).flat().map(f=>[f,f==='sessions'?[]:{}]));
 const remote=copy(data),versions={calificar:0,promedios:0,asistencia:0},at={calificar:null,promedios:null,asistencia:null},messages=[],requests=[],diskWrites=[];let disk=JSON.stringify({grades:{'historical-original':{nivel:'A'}},asistencia:{preserved:{marca:'T',ts:1}}}),pane='promedios',editable=true,transDirty=true;
 const elements={registroSaveState:{textContent:''}},g={CLOUD_API_URL:'https://synthetic.invalid/exec',sesionActiva:null,notas:{},capsElegidas:[],console,setTimeout:()=>1,clearTimeout(){},AbortController,Date,Map,JSON,document:{getElementById:id=>id==='panelCalificar'||id==='panelAsistencia'?{classList:{contains:()=>id===(pane==='calificar'?'panelCalificar':pane==='asistencia'?'panelAsistencia':'none')}}:elements[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}},navigator:{onLine:true},window:null,IERegistroNotas2:core,registroDependenciaFallida(){throw Error('Unexpected missing module');},cloudClaveReg:()=>key,getLoginSession:()=>({token:'synthetic',role:'docente',nombre:'FICTICIO'}),IEStudents:{validToken:()=> 'synthetic'},padronBimestre:'III',tokenPadron:'synthetic',areaActual:'Matemática',areas:()=>['Matemática'],registroLocal:{matches:()=>true,read:()=>disk,write:s=>{diskWrites.push(s);disk=s;}},ctxBase:()=>context,esVistaAdmin:()=>false,bimestreHabilitado:()=>true,registroConsultaHistorica:()=>false,registroHistoricoProyectando:false,prefijoReg:()=>prefix,sliceRegistroArea:()=>copy(data),store:data,mergeRegistroPayload:p=>Object.assign(data,p),toast:m=>messages.push(m),recolectarPantalla(){},saveCapsElegidas(){},loadCapsElegidas(){},sincronizarPeriodosNube:async()=>true,renderSesiones(){},renderStudents(){},renderFinales(){},sincronizarEdicionRegistro(){},guardarAsistencia(){},IERegistroGrading:{sessionsFor:()=>[],sessionsOn:()=>[]},confirm:()=>true,IERegistroConnection:{create:o=>{g.verify=o.verify;return {canEdit:()=>editable,check:async()=>!!(await o.verify({valid:()=>true,review:false})).ok,invalidate(){}}}},IERegistroTransversales:{current:()=>({dirty:transDirty}),capture(){},save:async()=>false}};
 g.window=g;if(missing){delete g[missing];g.registroDependenciaFallida=()=>g.missingFailed=true;}g.fetch=async(url,opts)=>{const b=JSON.parse(opts.body);requests.push(b);if(b.action==='academicstate')return {ok:true,text:async()=>JSON.stringify({ok:true,academicReset:1,epoch:null,phase:'idle'})};if(b.action==='savenotas2'){Object.assign(remote,copy(b.payload));versions[b.panel]++;at[b.panel]=1000;}return {ok:true,text:async()=>JSON.stringify({ok:true,notas2:1,key,exists:true,legacy:false,readonly:false,versions,at,payload:remote,...(b.panel?{panel:b.panel}:{})})};};
 prepare?.(g);vm.createContext(g);vm.runInContext(fs.readFileSync('registro-notas2-ui.js','utf8'),g);const api=g.IERegistroNotas2UI;
 return {g,api,data,remote,key,prefix,requests,messages,elements,diskWrites,disk:()=>JSON.parse(disk),pause:()=>editable=false,pane:v=>pane=v};
}
test('Notas2 adapter keeps failed transversal contribution pending after explicit academic confirmation',async()=>{const f=fixture();await f.api.current().load();f.data.finales[f.prefix+'Comp||id:synthetic']={nivel:'A',nota20:15,origen:'letra'};assert.equal(await f.api.save(),false);assert.equal(f.api.current().pending('promedios'),false);assert.equal(f.g.IERegistroTransversales.current().dirty,true);assert.match(f.elements.registroSaveState.textContent,/Aportes transversales pendientes/);assert.match(f.messages.at(-1),/Aportes transversales pendientes/);assert.equal(f.requests.filter(x=>x.action==='savenotas2').length,1);assert.equal(f.diskWrites.length,0);});
test('Notas2 adapter preserves original academic storage while persisting attendance only',()=>{const f=fixture(),original=f.disk();f.data.grades['new-academic-grade']={nivel:'C'};f.data.finales['new-direct']={nivel:'B'};f.data.asistencia={preserved:{marca:'T',ts:1},synthetic:{marca:'P',ts:2}};f.api.persist();assert.deepEqual(f.disk().grades,original.grades);assert.equal(f.disk().finales,undefined);assert.equal(f.disk().asistencia.synthetic.marca,'P');f.api.persist();assert.equal(f.diskWrites.length,1);});
test('Notas2 adapter rejects Save on connection pause without persisting or posting',async()=>{const f=fixture();await f.api.current().load();f.data.finales[f.prefix+'Comp||id:synthetic']={nivel:'A',nota20:15};f.pause();assert.equal(await f.api.save(),false);assert.equal(f.api.current().pending('promedios'),true);assert.equal(f.requests.filter(x=>x.action==='savenotas2').length,0);assert.equal(f.diskWrites.length,0);});

for(const missing of ['IERegistroNotas2','IERegistroConnection'])test('Notas2 missing '+missing+' fails closed without touching storage or transport',()=>{const f=fixture(missing);assert.equal(f.api,undefined);assert.equal(f.g.missingFailed,true);assert.equal(f.requests.length,0);assert.equal(f.diskWrites.length,0);assert.equal(f.disk().grades['historical-original'].nivel,'A');});

for(const nivel of ['primaria','secundaria'])for(const failed of [false,true])
test(nivel+': single entry dialog covers the queue, including partial failure='+failed,async()=>{
 const queue=require('../registro-notas2-prefetch.js');
 const seccion=nivel==='primaria'?'ÚNICA':'A',ctx={nivel,bim:'III',grado:1,seccion,area:'Matemática'};
 const profile={role:'docente',token:'synthetic',user:'demo',permisosVersion:1,nivel,grados:[1],asignaciones:{}};
 const areas=['Matemática','Comunicación','Educación Religiosa'];
 for(const area of areas)profile.asignaciones[area]=['1|'+seccion];
 let tick,visible=false,opens=0,detail='';
 const reads=[],pending=new Map(),authKeys=areas.map(area=>queue.key({...ctx,area}));
 let hooks,state='checking';
 const f=fixture(null,g=>{
  Object.assign(g,{ctxBase:()=>({...ctx}),cloudClaveReg:()=>queue.key(ctx),prefijoReg:()=>queue.key(ctx)+'||',
   getLoginSession:()=>profile,areas:()=>areas,padronVerificadoServidor:true,
   bdEstudiantes:{padronInicializado:true,version:'roster', [nivel]:{estudiantes:[{nivel,grado:1,seccion}]}},
   loadPeriodosAdmin:()=>({bimestres:{III:'abierto'}}),IERegistroNotas2Prefetch:{...queue,create:o=>queue.create({...o,gap:0})},
   setTimeout:(fn,ms)=>{if(ms===350)tick=fn;return 1;},
   IERegistroAcademico:vm.runInNewContext(fs.readFileSync('registro-academic-model.js','utf8')+'\nregistroAcademico_()'),
   IEAcademicIdentity:require('../academic-identity.js'),IERegistroConnection:{create:o=>{
    hooks=o;return {canEdit:()=>state==='connected',snapshot:()=>({state}),select(){state='checking';}};
   }}});
  const transport=async(_,options)=>{
   const body=JSON.parse(options.body);
   if(body.action==='academicstate')return {ok:true,text:async()=>JSON.stringify({ok:true,academicReset:1,epoch:null,contextAuthorization:{
    schema:1,role:'docente',user:'demo',nivel,permisosVersion:1,epoch:null,issuedAt:10,expiresAt:150010,contexts:authKeys}})};
   assert.equal(body.action,'loadnotas2');reads.push(body.area);
   const key=queue.key({...ctx,area:body.area});
   await new Promise(resolve=>pending.set(body.area,resolve));
   if(failed&&body.area===areas[2]&&reads.length===3)throw Error('Synthetic interruption');
   return {ok:true,text:async()=>JSON.stringify({ok:true,notas2:1,key,exists:true,legacy:false,readonly:false,
    versions:{calificar:1,promedios:1,asistencia:0},at:{calificar:10,promedios:10,asistencia:null},payload:g.store})};
  };
  g.fetch=transport;g.IEAcademicResetClient={epoch:()=>null,readOnly:transport};
 });
 const {api,g}=f,flush=()=>new Promise(r=>setImmediate(r));
 f.elements.viewApp={inert:false};
 g.IEAcademicLoadFeedback={available:()=>true,show(_,info){if(!visible)opens++;visible=true;detail=info;},hide(){visible=false;}};
 const enter=async()=>{const result=await hooks.verify({valid:()=>true});assert.equal(result.ok,true);state='connected';hooks.changed({state});};
 const select=area=>{ctx.area=g.areaActual=area;api.refresh();return enter();};
 const first=enter();await flush();
 assert.equal(api.readStatus().fullscreen,true);
 assert.deepEqual(reads,areas.slice(0,2));
 pending.get('Matemática')();await first;
 assert.equal(visible,true);assert.equal(f.elements.viewApp.inert,true);
 assert.match(detail,/1 de 3/);
 pending.get('Comunicación')();await flush();
 for(let i=0;i<15&&!pending.has(areas[2]);i++)await new Promise(r=>setTimeout(r,5));
 assert.ok(pending.has(areas[2]));
 tick();assert.match(detail,/2 de 3/);
 assert.equal(visible,true);
 pending.get(areas[2])();await flush();tick();
 assert.equal(visible,false);assert.equal(f.elements.viewApp.inert,false);
 assert.equal(api.prefetchStatus().reservations,failed?1:2);
 await select('Comunicación');
 assert.equal(api.prefetchStatus().cacheHits,1);
 assert.equal(api.canEdit(),true);
 const last=select(areas[2]);await flush();
 if(failed){
  assert.equal(api.readStatus().fullscreen,false);
  assert.equal(api.readStatus().blocking,true);
  assert.equal(api.canEdit(),false);
  pending.get(areas[2])();
 }
 await last;
 assert.equal(opens,1);assert.equal(visible,false);assert.equal(api.canEdit(),true);
 assert.deepEqual(reads,failed?[...areas,areas[2]]:areas);
 assert.deepEqual(f.diskWrites,[]);
});
