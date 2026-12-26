// Regressions for the approved production diagnosis; synthetic data only.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const studentsFixture=new Function('require','__dirname',read('tests/backend-students.test.cjs').split('\ntest(')[0]+'\nreturn studentsFixture;')(require,__dirname);
function extract(name){
  const src=read('auxiliar.html'),start=src.search(new RegExp('(?:async )?function '+name+'\\('));
  return src.slice(start,src.indexOf('\n}',start)+2);
}
function fixture(nivel){
  const server=studentsFixture(),rows=server.tables.get('ConfigSistema').rows;
  server.c.bimestreAbierto_=()=>true;
  const roster=server.post({action:'seedstudentsroster',token:server.admin,version:server.init.version,bimestre:'III'});
  assert.equal(roster.ok,true,'Synthetic III roster must be confirmed before auxiliary loading');
  rows.splice(rows.findIndex(r=>r[0]==='AUXILIAR_ACCESOS'),1);
  let version=0;
  const configure=()=>{
    const r=server.post({action:'saveauxiliar',token:server.admin,version,auxiliar:{user:'diagnostic-aux',nombre:'Synthetic Auxiliary',password:'synthetic-pass',niveles:[nivel],activo:true}});
    assert.equal(r.ok,true);version=r.version;
  };
  configure();
  const local=new Map(),localStorage={getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)};
  const stored=new Map(),storage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
  const elements=new Map(),el=id=>{
    if(!elements.has(id))elements.set(id,{value:id==='inpTipo'?'auxiliar':id==='inpDocUser'?'diagnostic-aux':id==='inpPass'?'synthetic-pass':id==='selNivel'?'primaria':'',checked:false,textContent:id==='studentsStatus'?'Cargando estudiantes…':'',innerHTML:'',classList:{add(){},remove(){},toggle(){}}});
    return elements.get(id);
  };
  const calls=[],context=vm.createContext({window:{},document:{getElementById:el},sessionStorage:storage,localStorage,atob,Date,URL,URLSearchParams,AbortController,performance,setTimeout,clearTimeout,console:{info(){}},
    fetch:async(url,options)=>{
      const body=JSON.parse(options.body);calls.push({url,body});
      const data=server.post(body);return {ok:true,status:200,text:async()=>JSON.stringify(data),json:async()=>data};
    }});
  const run=src=>new vm.Script(src).runInContext(context);
  run([...read('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1]);context.mostrarHub=()=>{};
  run(read('students.js'));context.IEStudents=context.window.IEStudents;
  run(read('auxiliar-permissions.js'));context.IEAuxPermissions=context.window.IEAuxPermissions;
  run("let BD=null,cargandoEstudiantesAux=false;const auxiliarInicio=performance.now(),WA_KEY='ie22375_wa_grupos_v1';function toast(){};function onNivel(){};function bimestreAsistencia(){return 'III'};function mostrarEstadoAsistencia(){};async function verificarCierreAsistencia(){return true}");
  for(const name of ['hoyISO','medirAuxiliar','loadGruposWa','enviarGruposHoy','actualizarGradosGrupos','fijarNiveles','pintarBaseAuxiliar','retirarSesionAuxiliar','ensureBD'])run(extract(name));
  return {server,configure,context,run,el,stored,local,calls};
}

for(const nivel of ['primaria','secundaria'])test('Fresh '+nivel+' auxiliary login flows through index and loadstudents with the exact signed scope',async()=>{
  const s=fixture(nivel);await s.context.intentarLogin();
  const session=s.context.getSession();assert.ok(session,s.el('loginErr').textContent);assert.deepEqual(Array.from(session.niveles),[nivel]);
  await s.context.ensureBD();const base=s.run('BD');
  assert.ok(base[nivel].estudiantes.length>0);assert.equal(base[nivel==='primaria'?'secundaria':'primaria'].estudiantes.length,0);
  assert.equal(s.el('selNivel').value,nivel);
  const readCall=s.calls.find(c=>c.body.action==='loadstudents');assert.equal(readCall.body.token,session.token);
});

test('Revocation rejects students, removes cached authorization and displays a persistent session error',async()=>{
  const s=fixture('secundaria');await s.context.intentarLogin();await s.context.ensureBD();
  const token=s.context.getSession().token;s.configure();
  assert.equal(await s.context.ensureBD(),false);
  assert.equal(s.server.c.validarToken_(token),null);assert.equal(s.context.IEStudents.peek(),null);
  assert.match(s.el('studentsStatus').textContent,/sesión/i);assert.doesNotMatch(s.el('studentsStatus').textContent,/cargando/i);
  assert.equal(s.context.getSession(),null);
  assert.deepEqual(Array.from(s.context.IEAuxPermissions.niveles()),[]);
  assert.equal(s.el('studentsRelogin').hidden,false);
});

test('Successful auxiliary student loading finishes with a count and no retry',async()=>{
  const s=fixture('secundaria');await s.context.intentarLogin();await s.context.ensureBD();
  assert.ok(s.run('BD.secundaria.estudiantes.length')>0);
  assert.match(s.el('studentsStatus').textContent,/estudiantes vigentes/);
  assert.equal(s.el('studentsRetry').hidden,true);
});

for(const failure of ['pending WhatsApp','failed schedule'])test('Students render independently of '+failure,async()=>{
  const s=fixture('secundaria');await s.context.intentarLogin();
  s.context.ensureHorario=failure==='failed schedule'?async()=>{throw Error('synthetic schedule failure')}:async()=>{};
  s.context.bajarGruposWa=failure==='pending WhatsApp'?()=>new Promise(()=>{}):async()=>{};
  let painted=0;s.context.onNivel=()=>{painted++;};s.context.esEnvioMasivo=()=>false;
  s.context.loadBD=()=>s.context.IEStudents.empty();s.context.fijarNiveles=x=>x;s.context.hoyISO=()=> '2026-10-07';
  const html=read('auxiliar.html');
  // Start at the bootstrap preceding pintarYa, not configurar calls inside the loader.
  const bootstrap=html.lastIndexOf('IEAuxPermissions.configurar();',html.indexOf('(function pintarYa()'));
  s.run(html.slice(bootstrap,html.indexOf('</script>',bootstrap)));
  for(let i=0;i<40;i++)await Promise.resolve();
  assert.ok(painted>=2);assert.ok(s.run('BD.secundaria.estudiantes.length')>0);
  assert.match(s.el('studentsStatus').textContent,/estudiantes vigentes/);
});

test('An HTTP 404 is a transport failure before login JSON parsing, not a denied account response',async()=>{
  const s=fixture('primaria');let parsed=false;
  s.context.fetch=async()=>({ok:false,status:404,text:async()=>{parsed=true;return '{"ok":false}';}});
  await assert.rejects(s.context.loginBackendUnaVez('auxiliar','diagnostic-aux','synthetic-pass'),e=>e.code==='HTTP'&&e.status===404);
  assert.equal(parsed,false);
  s.context.fetch=async()=>({ok:true,status:200,text:async()=>JSON.stringify({ok:false,error:'Usuario o contraseña incorrectos.'})});
  assert.equal((await s.context.loginBackendUnaVez('auxiliar','diagnostic-aux','wrong')).ok,false);
});

test('Every academic production Web App endpoint uses the verified deployment ID',()=>{
  const anexo3PriUrl='https://script.google.com/macros/s/AKfycbw1rfNewM3ROPxAFM7afjZmTpSuS7jQjgS9bekjFoBg3MUwfnywYp58UmlIinKlMnYAXw/exec';
  const anexo3SecUrl='https://script.google.com/macros/s/AKfycbxwgkcky8dTGfUa4JDurtE6PB4RUFvI_P-nEz-E244uYB65nP869i4twtXol4DiChbUng/exec';
  const anexo3PriLine=`const ANEXO3_PRIMARIA_URL = '${anexo3PriUrl}';\n`;
  const anexo3SecLine=`const ANEXO3_SECUNDARIA_URL = '${anexo3SecUrl}';\n`;
  const urls=[];
  for(const file of fs.readdirSync(path.join(__dirname,'..')).filter(f=>/\.(?:html|js)$/.test(f))){
    // The independently tested electoral app and Anexo 3 Primaria/Secundaria modules are external links, not the academic API.
    // Only their exact reviewed declarations are excluded; unexpected URLs still fail this guard.
    let source=read(file);
    if(file==='admin.html')source=require('./admin-elections-boundary.cjs')(source.replace(/\r\n/g,'\n'));
    if(file==='index.html'){
      const normalized=source.replace(/\r\n/g,'\n');
      assert.doesNotMatch(normalized,/\bANEXO3_APP_URL\b/);
      assert.equal((normalized.match(/const ANEXO3_PRIMARIA_URL\s*=/g)||[]).length,1);
      assert.equal((normalized.match(/const ANEXO3_SECUNDARIA_URL\s*=/g)||[]).length,1);
      assert.ok(normalized.includes(anexo3PriLine));
      assert.ok(normalized.includes(anexo3SecLine));
      source=normalized.replace(anexo3PriLine,'').replace(anexo3SecLine,'');
    }
    urls.push(...Array.from(source.matchAll(/https:\/\/script\.google\.com\/macros\/s\/[^\s"'<>]+/g),m=>m[0]));
  }
  assert.equal(urls.length,10);
  assert.deepEqual([...new Set(urls)],['https://script.google.com/macros/s/AKfycbxI0pfjZfeecboqvwx4YOjcvyGTGVa1smmyyE9kNQCmNgNL3tDXwFlPUL0i1DJ2DwBNIg/exec']);
});

test('Hub exposes independent Primaria and Secundaria Anexo 3 external links by level in a new tab',()=>{
  const anexo3PriUrl='https://script.google.com/macros/s/AKfycbw1rfNewM3ROPxAFM7afjZmTpSuS7jQjgS9bekjFoBg3MUwfnywYp58UmlIinKlMnYAXw/exec';
  const anexo3SecUrl='https://script.google.com/macros/s/AKfycbxwgkcky8dTGfUa4JDurtE6PB4RUFvI_P-nEz-E244uYB65nP869i4twtXol4DiChbUng/exec';
  const teacherNote='Usa tu correo institucional para registrar calificaciones AD/A/B/C y observaciones';
  const els={};
  const el=id=>(els[id] ||= {value:'',readOnly:false,textContent:'',innerHTML:'',classList:{add(){},remove(){}}});
  let sessionRaw=null;
  const ctx=vm.createContext({
    document:{getElementById:el,readyState:'complete',addEventListener(){}},
    sessionStorage:{getItem:k=>k==='ie22375_session_v1'?sessionRaw:null,setItem(){},removeItem(){}},
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    fetch:()=>Promise.resolve({text:()=>Promise.resolve('')}),
    AbortController:class{abort(){}},setTimeout:()=>1,clearTimeout(){},performance:{now:()=>0},atob
  });
  new vm.Script([...read('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1]).runInContext(ctx);

  const adminMods=Array.from(ctx.modsDe({role:'admin',user:'admin'}));
  assert.equal(adminMods.includes('anexo3_pri'),true);
  assert.equal(adminMods.includes('anexo3_sec'),true);

  const priMods=Array.from(ctx.modsDe({role:'docente',nivel:'primaria'}));
  assert.equal(priMods.includes('anexo3_pri'),true);
  assert.equal(priMods.includes('anexo3_sec'),false);

  const secMods=Array.from(ctx.modsDe({role:'docente',nivel:'secundaria'}));
  assert.equal(secMods.includes('anexo3_pri'),false);
  assert.equal(secMods.includes('anexo3_sec'),true);

  for(const denied of [{role:'auxiliar',user:'auxiliar'},{role:'auxiliar',user:'aux-pri',nivel:'primaria',niveles:['primaria']},{role:'pip',user:'pip'},{role:'docente'}]){
    const mods=Array.from(ctx.modsDe(denied));
    assert.equal(mods.includes('anexo3_pri'),false);
    assert.equal(mods.includes('anexo3_sec'),false);
    assert.equal(mods.includes('anexo3_aux_sec'),false);
  }

  // Secundaria Auxiliar gets the 3rd direct card (anexo3_aux_sec) alongside 'auxiliar' and 'wa_grupos', without teacher/admin cards
  for(const auxSecVariant of [
    {role:'auxiliar',user:'aux-sec',nivel:'secundaria',niveles:['secundaria']},
    {role:'auxiliar',user:'aux-sec',nivel:'SECUNDARIA'},
    {role:'auxiliar',user:'aux-both',nivel:'multiple',niveles:['primaria','secundaria']}
  ]){
    const mods=Array.from(ctx.modsDe(auxSecVariant));
    assert.deepEqual(mods,['auxiliar','wa_grupos','anexo3_aux_sec']);
  }

  // Real Secundaria session variations: uppercase, spaces, array niveles, tutorAulas, A/B classrooms, or wrong default 'primaria' with Secundaria classrooms
  for(const secVariant of [
    {role:'docente',nivel:'SECUNDARIA'},
    {role:'docente',nivel:'  Secundaria \n'},
    {role:'docente',nivel:null,niveles:['SECUNDARIA']},
    {role:'docente',nivel:'',mods:['registro','matriz_sec']},
    {role:'docente',nivel:'primaria',grados:null,areas:['Matemática'],aulas:['1|A','1|B'],asignaciones:{'Matemática':['1|A','1|B']}},
    {role:'docente',nivel:'primaria',grados:[],areas:['Inglés'],aulas:['5|ÚNICA'],tutorAulas:['5|ÚNICA']}
  ]){
    const mods=Array.from(ctx.modsDe(secVariant));
    assert.equal(mods.includes('anexo3_sec'),true,JSON.stringify(secVariant));
    assert.equal(mods.includes('anexo3_pri'),false,JSON.stringify(secVariant));
  }

  // Dual-level teacher session (niveles: ['primaria', 'secundaria']) sees both cards
  const dualMods=Array.from(ctx.modsDe({role:'docente',niveles:['primaria','secundaria'],grados:[1],aulas:['1|ÚNICA','2|A']}));
  assert.equal(dualMods.includes('anexo3_pri'),true);
  assert.equal(dualMods.includes('anexo3_sec'),true);

  // End-to-end check using real Codigo.js login payload for a Secundaria DNI/account
  const s=fixture('secundaria');
  const docRows=s.server.tables.get('DocentesAcceso').rows;
  const docList=JSON.parse(docRows[1][2]);
  const secDoc=docList.find(d=>d.user==='test-secondary');
  secDoc.user='40506070';
  secDoc.pass='synthetic-dni-pass';
  docRows[1][2]=JSON.stringify(docList);
  s.server.cacheEntries.clear();
  const realLogin=s.server.post({action:'login',tipo:'docente',usuario:'40506070',password:'synthetic-dni-pass'});
  assert.equal(realLogin.ok,true);
  sessionRaw=JSON.stringify({
    user:realLogin.user,label:realLogin.label,nivel:realLogin.nivel,role:realLogin.role,
    niveles:realLogin.niveles||null,grados:realLogin.grados||null,areas:realLogin.areas||null,
    aulas:realLogin.aulas||null,asignaciones:realLogin.asignaciones||null,tutorAulas:realLogin.tutorAulas||[],
    aportesTransversales:realLogin.aportesTransversales||{},mods:realLogin.mods||[],
    token:realLogin.token,tokenExp:realLogin.tokenExp,permisosVersion:realLogin.permisosVersion,ts:Date.now()
  });
  ctx.mostrarHub();
  assert.ok(el('modulos').innerHTML.includes(`<a class="mod-card" href="${anexo3SecUrl}" target="_blank" rel="noopener noreferrer">`));
  assert.ok(el('modulos').innerHTML.includes('Ficha de Trayectoria — Secundaria (Anexo N.° 3)'));
  assert.equal(el('modulos').innerHTML.includes(anexo3PriUrl),false);
  assert.equal(el('modulos').innerHTML.includes('Ficha de Trayectoria — Primaria (Anexo N.° 3)'),false);

  // Primaria teacher sees only Primaria Anexo 3 card
  sessionRaw=JSON.stringify({user:'synthetic-pri',label:'Synthetic Primaria',role:'docente',nivel:'primaria',token:'synthetic-token',tokenExp:Date.now()+60000,ts:Date.now()});
  ctx.mostrarHub();
  assert.ok(el('modulos').innerHTML.includes(`<a class="mod-card" href="${anexo3PriUrl}" target="_blank" rel="noopener noreferrer">`));
  assert.ok(el('modulos').innerHTML.includes('Ficha de Trayectoria — Primaria (Anexo N.° 3)'));
  assert.equal(el('modulos').innerHTML.includes(anexo3SecUrl),false);
  assert.equal(el('modulos').innerHTML.includes('Ficha de Trayectoria — Secundaria (Anexo N.° 3)'),false);
  assert.equal((el('modulos').innerHTML.match(new RegExp(teacherNote.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))||[]).length,1);
  assert.doesNotMatch(el('modulos').innerHTML,/<iframe/i);
  assert.equal(el('modulos').innerHTML.includes('synthetic-token'),false);

  // Secundaria teacher sees only Secundaria Anexo 3 card
  sessionRaw=JSON.stringify({user:'synthetic-sec',label:'Synthetic Secundaria',role:'docente',nivel:'secundaria',token:'synthetic-token',tokenExp:Date.now()+60000,ts:Date.now()});
  ctx.mostrarHub();
  assert.ok(el('modulos').innerHTML.includes(`<a class="mod-card" href="${anexo3SecUrl}" target="_blank" rel="noopener noreferrer">`));
  assert.ok(el('modulos').innerHTML.includes('Ficha de Trayectoria — Secundaria (Anexo N.° 3)'));
  assert.equal(el('modulos').innerHTML.includes(anexo3PriUrl),false);
  assert.equal(el('modulos').innerHTML.includes('Ficha de Trayectoria — Primaria (Anexo N.° 3)'),false);
  assert.equal((el('modulos').innerHTML.match(new RegExp(teacherNote.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))||[]).length,1);
  assert.doesNotMatch(el('modulos').innerHTML,/<iframe/i);
  assert.equal(el('modulos').innerHTML.includes('synthetic-token'),false);

  // End-to-end check using real Codigo.js login payload for a Secundaria Auxiliar account
  const realAuxSecLogin=s.server.post({action:'login',tipo:'auxiliar',usuario:'diagnostic-aux',password:'synthetic-pass'});
  assert.equal(realAuxSecLogin.ok,true);
  sessionRaw=JSON.stringify({
    user:realAuxSecLogin.user,label:realAuxSecLogin.label,nivel:realAuxSecLogin.nivel,role:realAuxSecLogin.role,
    niveles:realAuxSecLogin.niveles||null,mods:realAuxSecLogin.mods||[],
    token:realAuxSecLogin.token,tokenExp:realAuxSecLogin.tokenExp,permisosVersion:realAuxSecLogin.permisosVersion,ts:Date.now()
  });
  ctx.mostrarHub();
  const auxSecCards=el('modulos').innerHTML.match(/<a class="mod-card"[\s\S]*?<\/a>/g)||[];
  assert.equal(auxSecCards.length,3);
  assert.ok(auxSecCards[0].includes('Asistencia de ingreso'));
  assert.ok(auxSecCards[1].includes('Envío masivo'));
  assert.ok(auxSecCards[2].includes(`href="${anexo3SecUrl}" target="_blank" rel="noopener noreferrer"`));
  assert.ok(auxSecCards[2].includes('>ANEXO N.° 3<'));
  assert.ok(auxSecCards[2].includes('>Ficha de Trayectoria (Secundaria)<'));
  assert.ok(auxSecCards[2].includes('>Secciones V (Asistencia) y VI (Nota de conducta 0–20)<'));
  assert.equal(el('modulos').innerHTML.includes(anexo3PriUrl),false);
  assert.doesNotMatch(el('modulos').innerHTML,/<iframe/i);
  assert.equal(el('modulos').innerHTML.includes(realAuxSecLogin.token),false);

  // Primaria Auxiliar keeps only the 2 original cards ("Asistencia de ingreso" and "Envío masivo")
  const sPriAux=fixture('primaria');
  const realAuxPriLogin=sPriAux.server.post({action:'login',tipo:'auxiliar',usuario:'diagnostic-aux',password:'synthetic-pass'});
  assert.equal(realAuxPriLogin.ok,true);
  sessionRaw=JSON.stringify({
    user:realAuxPriLogin.user,label:realAuxPriLogin.label,nivel:realAuxPriLogin.nivel,role:realAuxPriLogin.role,
    niveles:realAuxPriLogin.niveles||null,mods:realAuxPriLogin.mods||[],
    token:realAuxPriLogin.token,tokenExp:realAuxPriLogin.tokenExp,permisosVersion:realAuxPriLogin.permisosVersion,ts:Date.now()
  });
  ctx.mostrarHub();
  const auxPriCards=el('modulos').innerHTML.match(/<a class="mod-card"[\s\S]*?<\/a>/g)||[];
  assert.equal(auxPriCards.length,2);
  assert.equal(el('modulos').innerHTML.includes(anexo3SecUrl),false);
  assert.equal(el('modulos').innerHTML.includes(anexo3PriUrl),false);

  // Administrator sees both Primaria and Secundaria Anexo 3 cards, each with the teacher note
  sessionRaw=JSON.stringify({user:'admin',label:'Admin',role:'admin',token:'synthetic-token',tokenExp:Date.now()+60000,ts:Date.now()});
  ctx.mostrarHub();
  assert.ok(el('modulos').innerHTML.includes(`<a class="mod-card" href="${anexo3PriUrl}" target="_blank" rel="noopener noreferrer">`));
  assert.ok(el('modulos').innerHTML.includes(`<a class="mod-card" href="${anexo3SecUrl}" target="_blank" rel="noopener noreferrer">`));
  assert.ok(el('modulos').innerHTML.includes('Ficha de Trayectoria — Primaria (Anexo N.° 3)'));
  assert.ok(el('modulos').innerHTML.includes('Ficha de Trayectoria — Secundaria (Anexo N.° 3)'));
  assert.equal((el('modulos').innerHTML.match(new RegExp(teacherNote.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))||[]).length,2);
  assert.doesNotMatch(el('modulos').innerHTML,/<iframe/i);
  assert.equal(el('modulos').innerHTML.includes('synthetic-token'),false);
});

test('Director account managed from Admin → Director (ConfigSistema hashed) logs into exclusive Anexo 3 panel, supports user/name/password rotation with token revocation and denies academic endpoints',async()=>{
  const indexHtml=read('index.html');
  const adminHtml=read('admin.html');
  assert.match(indexHtml,/<option value="director">Director<\/option>/);
  assert.match(indexHtml,/Panel de Dirección — Fichas del Estudiante \(Anexo N° 3\)/);
  assert.match(indexHtml,/>Cerrar sesión<\/button>/);
  assert.match(indexHtml,/>[\s]*Ficha del Estudiante — Primaria[\s]*<\/button>/);
  assert.match(indexHtml,/>[\s]*Ficha del Estudiante — Secundaria[\s]*<\/button>/);
  const viewDirBlock=indexHtml.slice(indexHtml.indexOf('<div id="viewDirector"'),indexHtml.indexOf('<script>',indexHtml.indexOf('<div id="viewDirector"')));
  assert.doesNotMatch(viewDirBlock,/registro\.html|admin\.html|auxiliar\.html|primaria\.html|secundaria\.html|aula_innovacion\.html|photochecks\.html/i);
  assert.match(indexHtml,/<iframe id="iframeDirectorAnexo3"[^>]*class="[^"]*border-0[^"]*"[^>]*style="height:82vh"[^>]*loading="lazy"/);
  assert.match(indexHtml,/const URL_PRIMARIA\s*=\s*ANEXO3_PRIMARIA_URL;/);
  assert.match(indexHtml,/const URL_SECUNDARIA\s*=\s*ANEXO3_SECUNDARIA_URL;/);
  assert.match(adminHtml,/id="tab-director"/);
  assert.match(adminHtml,/<script src="director-admin\.js"><\/script>/);

  const s=fixture('primaria');

  // Non-admin cannot load or save Director accounts
  assert.equal(s.server.post({action:'loaddirector',token:s.server.primary}).ok,false);
  assert.equal(s.server.post({action:'savedirector',token:s.server.primary,version:0,director:{user:'dir1',nombre:'Dir 1',password:'pass1',activo:true}}).ok,false);

  // Admin creates initial Director account in ConfigSistema (hashed, never plain password)
  const initialLoad=s.server.post({action:'loaddirector',token:s.server.admin});
  assert.equal(initialLoad.ok,true);
  assert.deepEqual(Array.from(initialLoad.directores),[]);

  const created=s.server.post({action:'savedirector',token:s.server.admin,version:initialLoad.version,director:{user:'dir.santarosa',nombre:'Mag. Director Actual',password:'synthetic-dir-pass-1',activo:true}});
  assert.equal(created.ok,true);
  assert.equal(created.directores.length,1);
  assert.equal(created.directores[0].user,'dir.santarosa');
  assert.equal(created.directores[0].nombre,'Mag. Director Actual');
  assert.doesNotMatch(JSON.stringify(created),/synthetic-dir-pass-1|passHash|password/);
  const storedConfig=s.server.c.obtenerDirectoresConfig_();
  assert.equal(storedConfig.directores.length,1);
  assert.ok(storedConfig.directores[0].passHash);
  assert.equal(storedConfig.directores[0].password,undefined);

  // Reserved users 'admin' and 'pip' rejected; CAS conflict rejected
  assert.equal(s.server.post({action:'savedirector',token:s.server.admin,version:created.version,director:{user:'admin',nombre:'Invalid',password:'synthetic',activo:true}}).ok,false);
  assert.equal(s.server.post({action:'savedirector',token:s.server.admin,version:0,director:{user:'dir.santarosa',nombre:'Stale',password:'synthetic',activo:true}}).ok,false);

  // Invalid password rejected
  assert.equal(s.server.post({action:'login',tipo:'director',usuario:'dir.santarosa',password:'wrong-pass'}).ok,false);

  const els={};
  const makeEl=id=>{
    if(!els[id]){
      const classes=new Set(['viewHub','viewDirector','loginErr','avisoDirectorPlaceholder'].includes(id)?['hidden']:[]);
      const attrs=new Map();
      els[id]={
        value:id==='inpTipo'?'director':id==='inpDocUser'?'dir.santarosa':id==='inpPass'?'synthetic-dir-pass-1':'',
        readOnly:false,checked:false,textContent:'',innerHTML:'',className:'',
        classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),toggle:(c,force)=>force===undefined?(classes.has(c)?classes.delete(c):classes.add(c)):(force?classes.add(c):classes.delete(c)),contains:c=>classes.has(c)},
        setAttribute:(k,v)=>attrs.set(k,String(v)),getAttribute:k=>attrs.has(k)?attrs.get(k):null,removeAttribute:k=>attrs.delete(k)
      };
    }
    return els[id];
  };
  const stored=new Map(),local=new Map();
  const ctx=vm.createContext({
    window:{location:{href:''}},document:{getElementById:makeEl,readyState:'complete',addEventListener(){}},
    sessionStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
    localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
    fetch:async(url,options)=>{const data=s.server.post(JSON.parse(options.body));return {ok:true,status:200,text:async()=>JSON.stringify(data),json:async()=>data};},
    AbortController:class{abort(){}},setTimeout:()=>1,clearTimeout(){},performance:{now:()=>0},console:{info(){}},atob
  });
  new vm.Script([...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1]).runInContext(ctx);

  // User input stays editable for custom Director usernames/DNIs
  ctx.onTipoChange();
  assert.equal(makeEl('inpDocUser').readOnly,false);
  assert.equal(makeEl('inpDocUser').value,'dir.santarosa');

  await ctx.intentarLogin();
  const ses=ctx.getSession();
  assert.ok(ses);
  assert.equal(ses.role,'director');
  assert.equal(ses.user,'dir.santarosa');
  assert.equal(ses.label,'Mag. Director Actual');
  assert.equal(makeEl('lblNombreDirector').textContent,'Mag. Director Actual');
  assert.equal(Array.from(ctx.modsDe(ses)).length,0);
  assert.ok(s.server.c.validarToken_(ses.token,'director'));

  // Director view visible; Login and Hub views hidden
  assert.equal(makeEl('viewDirector').classList.contains('hidden'),false);
  assert.equal(makeEl('viewLogin').classList.contains('hidden'),true);
  assert.equal(makeEl('viewHub').classList.contains('hidden'),true);

  // Primaria loaded initially and switches cleanly to Secundaria
  const priSrc=makeEl('iframeDirectorAnexo3').getAttribute('src');
  assert.match(priSrc,/^https:\/\/script\.google\.com\/macros\/s\//);
  ctx.cambiarModuloDirector('secundaria');
  const secSrc=makeEl('iframeDirectorAnexo3').getAttribute('src');
  assert.notEqual(secSrc,priSrc);
  assert.match(secSrc,/^https:\/\/script\.google\.com\/macros\/s\//);

  // Director token has zero privileges on protected academic/student/admin endpoints
  assert.equal(s.server.post({action:'loadstudents',token:ses.token}).ok,false);
  assert.equal(s.server.post({action:'loadnotas2',token:ses.token,nivel:'primaria',bimestre:'I',grado:1,seccion:'Única',area:'Comunicación'}).ok,false);
  assert.equal(s.server.post({action:'loaddirector',token:ses.token}).ok,false);

  // Admin edits Director name/password via director-admin.js: keeps hash when password empty, rotates hash and revokes previous token when changed
  const dirEls=new Map(),dirEl=id=>{if(!dirEls.has(id))dirEls.set(id,{value:'',checked:id==='dirActivo',readOnly:false,disabled:false,textContent:'',innerHTML:''});return dirEls.get(id);};
  const dirCtx=vm.createContext({
    document:{getElementById:dirEl},confirm:()=>true,CLOUD_API_URL:'synthetic',tokenSesionAdmin:()=>s.server.admin,
    IEStudents:{fetchJSON:async(u,o)=>s.server.post(JSON.parse(o.body))}
  });
  new vm.Script(read('director-admin.js')).runInContext(dirCtx);
  await dirCtx.cargarDirectores();
  assert.match(dirEl('dirLista').innerHTML,/Mag\. Director Actual/);

  // Edit existing director keeping password blank -> preserves previous password, updates name, revokes old token
  dirCtx.editarDirector(encodeURIComponent('dir.santarosa'));
  assert.equal(dirEl('dirUser').readOnly,true);
  dirEl('dirNombre').value='Mag. Nuevo Director 2027';
  dirEl('dirPassword').value='';
  await dirCtx.guardarDirectorAdmin();
  assert.equal(s.server.c.validarToken_(ses.token,'director'),null);
  const reloginSamePass=s.server.post({action:'login',tipo:'director',usuario:'dir.santarosa',password:'synthetic-dir-pass-1'});
  assert.equal(reloginSamePass.ok,true);
  assert.equal(reloginSamePass.label,'Mag. Nuevo Director 2027');

  // Rotate password -> old password fails, new password succeeds
  dirCtx.editarDirector(encodeURIComponent('dir.santarosa'));
  dirEl('dirPassword').value='synthetic-dir-pass-2';
  await dirCtx.guardarDirectorAdmin();
  assert.equal(s.server.post({action:'login',tipo:'director',usuario:'dir.santarosa',password:'synthetic-dir-pass-1'}).ok,false);
  assert.equal(s.server.post({action:'login',tipo:'director',usuario:'dir.santarosa',password:'synthetic-dir-pass-2'}).ok,true);

  // Logout hides Director panel, clears iframe src and returns to Login
  ctx.cerrarSesion();
  assert.equal(ctx.getSession(),null);
  assert.equal(makeEl('viewDirector').classList.contains('hidden'),true);
  assert.equal(makeEl('viewHub').classList.contains('hidden'),true);
  assert.equal(makeEl('viewLogin').classList.contains('hidden'),false);
  assert.equal(makeEl('iframeDirectorAnexo3').getAttribute('src'),null);
});

test('Explicit auxiliary revocation preserves pending attendance and removes both session copies',async()=>{
  const s=fixture('primaria');await s.context.intentarLogin();await s.context.ensureBD();
  s.local.set('ie22375_session_v1',s.stored.get('ie22375_session_v1'));
  const attendance=JSON.stringify({synthetic:{marca:'P',ts:42}});
  s.local.set('ie22375_asistencia_colegio_v1',attendance);s.configure();
  assert.equal(await s.context.ensureBD(),false);
  assert.equal(s.local.get('ie22375_asistencia_colegio_v1'),attendance);
  assert.equal(s.local.has('ie22375_session_v1'),false);assert.equal(s.stored.has('ie22375_session_v1'),false);
  assert.equal(s.el('studentsRetry').hidden,true);assert.equal(s.el('studentsRelogin').hidden,false);
});

for(const status of [404,500,503])test('HTTP '+status+' loading failure shows retry and never revokes a valid auxiliary session',async()=>{
  const s=fixture('primaria');await s.context.intentarLogin();const token=s.context.getSession().token;
  s.context.setTimeout=(fn,ms)=>{if(ms===1200)queueMicrotask(fn);return 0;};s.context.clearTimeout=()=>{};
  s.context.fetch=async()=>({ok:false,status});
  assert.equal(await s.context.ensureBD(),false);
  assert.equal(s.context.getSession().token,token);assert.equal(s.el('studentsRetry').hidden,false);
  assert.equal(s.el('studentsRelogin').hidden,true);assert.doesNotMatch(s.el('studentsStatus').textContent,/cargando/i);
});

test('Network failure can recover with the retry button without reloading or losing the session',async()=>{
  const s=fixture('secundaria');await s.context.intentarLogin();const network=s.context.fetch;
  s.context.setTimeout=(fn,ms)=>{if(ms===1200)queueMicrotask(fn);return 0;};s.context.clearTimeout=()=>{};
  s.context.fetch=async()=>{throw Error('synthetic network down');};
  assert.equal(await s.context.ensureBD(),false);assert.match(s.el('studentsStatus').textContent,/conectar|red|padrón|servidor/i);
  assert.equal(s.el('studentsRetry').hidden,false);assert.ok(s.context.getSession());
  s.context.fetch=network;await s.context.ensureBD();
  assert.match(s.el('studentsStatus').textContent,/estudiantes vigentes/);assert.equal(s.el('studentsRetry').hidden,true);
});

test('A late rejection for an old token cannot remove a newer login',async()=>{
  const s=fixture('primaria');await s.context.intentarLogin();const old=s.context.getSession().token;
  s.configure();await s.context.intentarLogin();const current=s.context.getSession().token;
  assert.notEqual(old,current);assert.equal(s.context.retirarSesionAuxiliar(old),false);
  assert.equal(s.context.getSession().token,current);
});

test('HTTP login diagnostics contain only status, origin, MIME and redirect metadata, never the temporary URL',async()=>{
  const s=fixture('primaria');
  s.context.fetch=async()=>({ok:false,status:404,url:'https://script.googleusercontent.com/macros/echo?user_content_key=synthetic-sensitive',redirected:true,headers:new Headers({'Content-Type':'text/html;charset=utf-8'})});
  let failure;try{await s.context.loginBackendUnaVez('auxiliar','diagnostic-aux','synthetic-pass');}catch(e){failure=e;}
  s.context.registrarFalloLogin(failure);
  const raw=s.stored.get('ie22375_login_error_v1'),data=JSON.parse(raw);
  assert.equal(data.status,404);assert.equal(data.origin,'https://script.googleusercontent.com');
  assert.equal(data.contentType,'text/html');assert.equal(data.redirected,true);
  assert.doesNotMatch(raw,/user_content_key|synthetic-sensitive|synthetic-pass|diagnostic-aux|token/);
});

test('Secondary schedule and WhatsApp reads have bounded deadlines without gating students',async()=>{
  const s=fixture('primaria');await s.context.intentarLogin();
  s.run("let HORARIO_CFG={},HORARIO_KEY='synthetic-horario',horarioVerificado=false,horarioPendiente=null,waPendiente=null,waToken='',waActualizado=0;function horarioDefecto(){return {defaults:{}}};function tokenSesionAuxiliar(){return IEStudents.validToken();}");
  for(const name of ['ensureHorario','cargarHorarioAuxiliar','bajarGruposWa','cargarGruposWaAuxiliar'])s.run(extract(name));
  const reads=[];s.context.IEStudents.fetchJSON=async(url,options,timeout)=>{reads.push({url,options,timeout});throw Error('synthetic timeout');};
  await s.context.ensureHorario();await s.context.bajarGruposWa();
  assert.equal(reads.length,2);assert.ok(reads.every(r=>r.timeout===8000));assert.ok(s.context.getSession());
  assert.equal(s.run('horarioVerificado'),false);
});

test('Automatic absences require a verified schedule while manual attendance stays available',async()=>{
  const s=fixture('primaria');await s.context.intentarLogin();
  s.run('let horarioVerificado=false;function ventanasDe(){return [{hasta:"08:00"}]};function hmAMin(){return 480};function minutosAhora(){return 600}');
  s.run(extract('jornadaCerrada'));assert.equal(s.context.jornadaCerrada({nivel:'primaria'}),false);
  s.run('horarioVerificado=true');assert.equal(s.context.jornadaCerrada({nivel:'primaria'}),true);
});

test('Admin still loads students without changing its session or complete school scope',async()=>{
  const s=fixture('primaria');
  s.context.fetch=async(url,options)=>({ok:true,json:async()=>s.server.post(JSON.parse(options.body))});
  const profile={user:'admin',role:'admin',token:s.server.admin,tokenExp:Date.now()+60000,ts:Date.now()};
  s.stored.set('ie22375_session_v1',JSON.stringify(profile));
  await s.context.ensureBD();
  assert.ok(s.run('BD.primaria.estudiantes.length')>0);assert.ok(s.run('BD.secundaria.estudiantes.length')>0);
  assert.equal(s.context.getSession().token,profile.token);assert.equal(s.el('studentsRelogin').hidden,true);
});
