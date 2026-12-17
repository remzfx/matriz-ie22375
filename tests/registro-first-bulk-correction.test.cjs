const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n'),src=read('registro.html'),{extract}=require('./registro-visual-demo.cjs'),clone=x=>JSON.parse(JSON.stringify(x));
const ui=new Function('require','__dirname',read('tests/registro-reversible-selection.test.cjs').split('\nfor(const level')[0]+'\nreturn ui;')(require,__dirname);
function setup(level='secundaria',mode='letra'){
 const f=ui(level,mode),c=f.c;let token='fictitious-account-A',messages=[],answer=true;c.getLoginSession=()=>({token,user:'fictitious'});c.confirm=m=>{messages.push(m);return answer;};
 for(const n of ['primeraCorreccionMasiva','calificarAreaMasiva','quitarAreaMasiva','confirmarEdicionNumerica','seleccionarFinalReversible'])vm.runInContext(extract(src,n),c);
 return {...f,messages,answer:x=>answer=x,token:x=>token=x,bulk:L=>c.calificarAreaMasiva(L),choose:(L,cp=f.cp,id=f.id)=>c.seleccionarFinalReversible(cp,id,L)};
}
for(const level of ['primaria','secundaria']){
 test(level+' manual changes retain warning and cancel preserves all data',()=>{const f=setup(level);f.c.store.finales[f.keys.direct]={nota20:15,nivel:'A',origen:'letra',ts:1};const before=clone(f.c.store);f.answer(false);assert.equal(f.choose('AD'),false);assert.equal(f.messages.length,1);assert.deepEqual(clone(f.c.store),before);f.answer(true);assert.equal(f.choose('AD'),true);assert.equal(f.messages.length,2);assert.equal(f.posts(),0);});
 test(level+' confirmed bulk grants one independent replacement per changed student and competence',()=>{const f=setup(level);f.c.store.finales={};assert.equal(f.bulk('A'),true);assert.equal(f.messages.length,1);assert.equal(f.choose('AD'),true);assert.equal(f.messages.length,1);assert.equal(f.choose('B'),true);assert.equal(f.messages.length,2);const other=f.c.studentKey(f.alumnos[1]);assert.equal(f.choose('AD',f.cp,other),true);assert.equal(f.messages.length,2);assert.equal(f.choose('C',f.comps[1]),true);assert.equal(f.messages.length,2);assert.equal(f.posts(),0);});
 test(level+' same-grade removal always prompts, cancel keeps opportunity; bulk removal remains confirmed',()=>{const f=setup(level);f.c.store.finales={};f.bulk('A');f.answer(false);const before=clone(f.c.store);assert.equal(f.choose('A'),false);assert.deepEqual(clone(f.c.store),before);assert.equal(f.messages.length,2);f.answer(true);f.choose('AD');assert.equal(f.messages.length,2);f.answer(false);assert.equal(f.c.quitarAreaMasiva(),false);assert.equal(f.messages.length,3);f.answer(true);f.c.quitarAreaMasiva();assert.equal(f.messages.length,4);assert.equal(f.c.store.finales[f.keys.direct].borrado,true);f.choose('B');f.choose('AD');assert.equal(f.messages.length,5);assert.equal(f.posts(),0);});
 test(level+' confirmed matching bulk renews the opportunity; cancelled bulk grants nothing',()=>{const f=setup(level);f.c.store.finales={};f.c.aplicarFinalManual(f.cp,f.id,'A');f.bulk('A');f.choose('AD');assert.equal(f.messages.length,1);f.answer(false);f.bulk('B');f.answer(true);f.choose('C');assert.equal(f.messages.length,3);f.bulk('A');f.choose('AD');assert.equal(f.messages.length,4);f.choose('B');assert.equal(f.messages.length,5);});
 test(level+' numeric direct correction is free once; evidence and deletion retain warning',()=>{const f=setup(level,'num');f.c.store.finales={};f.bulk('A');f.input.value='18';f.events.number();assert.equal(f.messages.length,1);assert.equal(f.c.store.finales[f.keys.direct].nota20,18);f.input.value='12';f.events.number();assert.equal(f.messages.length,2);f.input.value='';f.answer(false);f.events.number();assert.equal(f.messages.length,3);assert.equal(f.c.store.finales[f.keys.direct].nota20,12);f.answer(true);f.calInput.value='19';f.events.calNumber();assert.equal(f.messages.length,4);assert.equal(f.posts(),0);});
}
test('Save does not refresh spent opportunities; reload or replacement loses provenance and never recreates it',()=>{const f=setup();f.c.store.finales={};f.bulk('A');f.c.saveStore();f.choose('AD');assert.equal(f.messages.length,1);f.c.saveStore();f.choose('B');assert.equal(f.messages.length,2);f.bulk('A');f.c.store=clone(f.c.store);f.choose('AD');assert.equal(f.messages.length,4);f.bulk('A');delete f.c.primeraCorreccionMasiva.memoria;f.choose('AD');assert.equal(f.messages.length,6);});
test('Account, context, student, competence and tampered/in-place records cannot borrow an opportunity',()=>{const f=setup();f.c.store.finales={};f.bulk('A');f.token('other-account');f.choose('AD');assert.equal(f.messages.length,2);f.token('fictitious-account-A');f.choose('B');assert.equal(f.messages.length,3);f.bulk('A');const scope=f.c.cloudClaveReg;f.c.cloudClaveReg=()=> 'secundaria||IV||3||B||Otra área';assert.equal(f.c.primeraCorreccionMasiva(f.cp,f.id),false);f.c.cloudClaveReg=scope;f.choose('AD');assert.equal(f.messages.length,5);f.bulk('A');f.c.store.finales[f.keys.direct].ts++;f.choose('AD');assert.equal(f.messages.length,7);assert.equal(f.choose('C','Unauthorized',f.id),false);assert.equal(f.choose('C',f.cp,'id:unknown'),false);});
test('Closed/inactive scopes and absent session cannot acquire or use an exception',()=>{for(const flag of ['registroSoloLectura','bimCerradoDocente']){const f=setup();const before=clone(f.c.store);f.c[flag]=()=>true;assert.equal(f.bulk('A'),false);assert.equal(f.choose('AD'),false);assert.deepEqual(clone(f.c.store),before);assert.equal(f.messages.length,0);}const f=setup();f.c.store.finales={};f.c.getLoginSession=()=>null;f.bulk('A');f.choose('AD');assert.equal(f.messages.length,2);});
test('Entire source outside warning/bulk/render hooks and isolated helper is unchanged from merged PR88',()=>{const expected=require('node:child_process').execFileSync('git',['show','ab40925e4687e90ad99c63a1285b732d492dca97:registro.html'],{encoding:'utf8',maxBuffer:4000000}).replace(/\r\n/g,'\n');assert.equal(require('./registro-bulk-correction-snapshot.cjs')(src),expected);});

test('Merely checking an allowed numeric replacement does not consume it; rejected/unchanged bulk never grants it',()=>{const f=setup('secundaria','num');f.c.store.finales={};f.bulk('A');const before=JSON.stringify(f.c.store),prev=f.c.store.finales[f.keys.direct];assert.equal(f.c.confirmarEdicionNumerica(f.input,f.cp,f.id,prev,18),true);assert.equal(JSON.stringify(f.c.store),before);assert.equal(f.c.primeraCorreccionMasiva(f.cp,f.id),true);f.input.value='18';f.events.number();assert.equal(f.messages.length,1);assert.equal(f.c.primeraCorreccionMasiva(f.cp,f.id),false);});

function realPersistence(f){
 const c=f.c,memory=new Map(),session=c.getLoginSession;c.getLoginSession=()=>({...session(),role:'docente'});
 c.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
 vm.runInContext(require('./registro-inline-modules.cjs').read('registro-local-store.js'),c);
 vm.runInContext('const registroLocal=IERegistroLocalStore.create(localStorage,getLoginSession);const NOTAS_KEY=registroLocal.key;',c);
 for(const n of ['loadStore','saveStore'])vm.runInContext(extract(src,n),c);
 c.store.finales={};c.saveStore();return f;
}
for(const level of ['primaria','secundaria'])test(level+' actual save/load/render JSON cycle keeps 30-student opportunities independent through two bulks',()=>{
 const f=realPersistence(setup(level));f.c.estudiantes=()=>f.alumnos.slice(0,30);f.bulk('A');const first=f.c.store.finales[f.keys.direct];f.c.renderFinales();assert.notEqual(f.c.store.finales[f.keys.direct],first);assert.equal(f.c.primeraCorreccionMasiva(f.cp,f.id),true);
 f.choose('AD');f.choose('B',f.cp,f.c.studentKey(f.alumnos[1]));f.choose('B',f.comps[1]);assert.equal(f.messages.length,1);f.choose('B');assert.equal(f.messages.length,2);
 f.bulk('C');f.choose('AD');f.choose('A',f.cp,f.c.studentKey(f.alumnos[1]));f.choose('AD',f.comps[1]);assert.equal(f.messages.length,3);f.choose('B');assert.equal(f.messages.length,4);assert.equal(f.posts(),0);
});
test('Verified render rejects changed storage records and never revives a spent opportunity restored from disk',()=>{
 const f=realPersistence(setup());f.bulk('A');const original=clone(f.c.store);const changed=clone(original);changed.finales[f.keys.direct]={nota20:12,nivel:'B',origen:'letra',ts:999};f.c.diskForTest=JSON.stringify(changed);vm.runInContext('registroLocal.write(diskForTest)',f.c);f.c.renderFinales();f.choose('AD');assert.equal(f.messages.length,2);
 f.bulk('A');const prior=clone(f.c.store);f.choose('AD');assert.equal(f.messages.length,3);f.c.diskForTest=JSON.stringify(prior);vm.runInContext('registroLocal.write(diskForTest)',f.c);f.c.renderFinales();f.choose('B');assert.equal(f.messages.length,4);
});
test('Session change across load and unknown object reconstruction cannot be rebound by render',()=>{
 const f=realPersistence(setup());f.bulk('A');const load=f.c.loadStore;f.c.loadStore=()=>{load();f.token('changed-during-load');};f.c.renderFinales();f.choose('AD');assert.equal(f.messages.length,2);f.c.loadStore=load;f.bulk('A');f.c.store=clone(f.c.store);f.c.renderFinales();f.choose('AD');assert.equal(f.messages.length,4);
});
for(const level of ['primaria','secundaria'])for(const mode of ['letra','num']){
 test(level+' '+mode+' N2 reconstruction and matching bulk renew each opportunity exactly once',()=>{
  const f=setup(level,mode),c=f.c;
  c.store.finales={};c.registroHistoricoProyectando=false;c.IERegistroNotas2UI={worked:()=>true,current:()=>({status:()=>({panels:{promedios:{version:1}}})})};
  const apply=read('registro-notas2-ui.js').split(' function apply(p){')[1].split('\n }')[0];
  const rebuild=vm.runInContext('(function(p,copy,model,prefijoReg){'+apply+'\n})',c);
  const paint=()=>{rebuild({finales:clone(c.store.finales)},clone,{fields:{asistencia:[]}},()=>c.cloudClaveReg());c.renderFinales();};
  const change=(letter,n)=>{if(mode==='letra')f.choose(letter);else{f.input.value=String(n);f.events.number();}};
  f.bulk('A');paint();change('AD',19);assert.equal(f.messages.length,1);
  paint();change('A',14);assert.equal(f.messages.length,2);
  const exact=clone(c.store.finales[f.keys.direct]);
  f.bulk('A');paint();assert.deepEqual(clone(c.store.finales[f.keys.direct]),exact);
  change('B',12);assert.equal(f.messages.length,3);
  paint();change('C',9);assert.equal(f.messages.length,4);
  f.choose('B',f.comps[1]);f.choose('B',f.cp,c.studentKey(f.alumnos[1]));
  assert.equal(f.messages.length,4);assert.equal(f.posts(),0);
 });
}
test('N2 same-map reconstruction cannot revive spent corrections or cross context/account',()=>{
 const f=setup(),c=f.c;c.store.finales={};f.bulk('A');
 c.IERegistroNotas2UI={worked:()=>true,current:()=>({status:()=>({panels:{promedios:{version:1}}})})};
 c.registroHistoricoProyectando=false;
 f.bulk('A');const prior=clone(c.store.finales[f.keys.direct]);
 f.choose('B');c.store.finales[f.keys.direct]=prior;c.renderFinales();
 assert.equal(c.primeraCorreccionMasiva(f.cp,f.id),false);
 for(const change of [()=>f.token('different'),()=>{c.cloudClaveReg=()=> 'other-context';}]){
  f.bulk('A');assert.equal(c.primeraCorreccionMasiva(f.cp,f.id),true);
  c.store.finales[f.keys.direct]=clone(c.store.finales[f.keys.direct]);change();
  assert.equal(c.primeraCorreccionMasiva(f.cp,f.id),false);
 }
});
test('Historical projection rejects edits inside either approved bulk function',()=>{
 const project=require('./registro-load-overlay-boundary.cjs'),expected=project('registro.html',src);
 for(const marker of ['o.mapa===store.finales','if(aplicarFinalManual(cp,id,val,true))']){
  assert.ok(src.includes(marker));assert.notEqual(project('registro.html',src.replace(marker,marker+'/*mutation*/')),expected);
 }
});
for(const level of ['primaria','secundaria'])test(level+' manual Bajar Nube invalidates only restored Promedios opportunities on success',async()=>{
 const f=setup(level),c=f.c;
 c.registroHistoricoProyectando=false;
 c.IERegistroNotas2UI={worked:()=>true,current:()=>({status:()=>({panels:{promedios:{version:1}}})})};
 c.store.finales={};f.bulk('A');f.bulk('A');
 let pane='promedios',result=false;
 const original=clone(c.store.finales);
 const client={load:async options=>{
  assert.equal(options.manual,true);assert.equal(options.panel,pane);
  if(result==='failure')throw Error('offline');
  if(result===true&&pane==='promedios')Object.assign(c.store.finales,clone(original));
  return result;
 }};
 Object.assign(c,{get:()=>client,currentPanel:()=>pane,canEdit:()=>false,prefetch:null,render:c.renderFinales});
 vm.runInContext(read('registro-notas2-ui.js').match(/^ async function download\(\)[\s\S]*?(?=\n function |\n async function )/m)[0],c);
 const free=()=>c.primeraCorreccionMasiva(f.cp,f.id);
 assert.equal(await c.download(),false);assert.equal(free(),true);
 result='failure';await assert.rejects(c.download(),/offline/);assert.equal(free(),true);
 result=true;pane='calificar';await c.download();assert.equal(free(),true);
 pane='promedios';const key=c.cloudClaveReg;
 c.cloudClaveReg=()=> 'another-area';c.render=()=>{};await c.download();
 c.cloudClaveReg=key;c.render=c.renderFinales;assert.equal(free(),true);
 await c.download();assert.equal(free(),false);
 assert.deepEqual(clone(c.store.finales),original);
 f.answer(false);f.choose('AD');assert.equal(f.messages.length,3);
 assert.deepEqual(clone(c.store.finales),original);assert.equal(f.posts(),0);
});
