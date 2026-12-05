'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.ECRE_PLAYWRIGHT||'playwright');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  const page=await browser.newPage();
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   assert.equal(url.origin,'http://127.0.0.1:8136');
   const file=url.pathname.slice(1);
   if(!['ecre/apps-script/Digitacion.html','ecre/demo/ecre-demo-bridge.js'].includes(file))return route.fulfill({status:404});
   let body=fs.readFileSync(path.resolve(file),'utf8');
   if(file.endsWith('.js'))body=body
    .replace('obj[nombre] = function (payload) {','obj[nombre] = function (payload) { window.calls.push(nombre);')
    .replace('var res = apiDemo[nombre](payload || {});',`var res=apiDemo[nombre](payload||{});
    if(nombre==='ecreGuardarRespuestasDigitacion' && res.ok)throw Error('Confirmación perdida simulada');`);
   return route.fulfill({body,contentType:file.endsWith('.js')?'application/javascript':'text/html'});
  });
  await page.addInitScript(()=>{window.calls=[];});
  await page.goto('http://127.0.0.1:8136/ecre/apps-script/Digitacion.html?demo=1');
  await page.click('#btnUsarSesionDemo');await page.click('#btnValidarSesion');
  await page.waitForFunction(()=>document.querySelector('#selEstudiante').options.length>1);
  await page.selectOption('#selNivel','SECUNDARIA');
  await page.selectOption('#selArea','DPCC');
  await page.waitForFunction(()=>document.querySelector('#selBloque').value==='GENERAL' &&
   document.querySelector('#resumenEvaluacionActiva').textContent.includes('General · 30 preguntas'));
  assert.equal(await page.locator('#selBloque').isVisible(),false);
  await page.selectOption('#selEtapa','SALIDA');
  await page.selectOption('#selNivel','SECUNDARIA');
  await page.selectOption('#selArea','COM');
  await page.waitForFunction(()=>document.querySelector('#selBloque').value==='LEC' && document.querySelector('#selEstudiante').options.length>1);
  assert.equal(await page.locator('#selBloque').isVisible(),true);
  assert.deepEqual(await page.locator('#selBloque option').allTextContents(),['Lectura · 18 preguntas','Escritura · 7 preguntas']);
  await page.selectOption('#selEstudiante',{index:1});
  const before=await page.evaluate(()=>calls.slice());
  for(const btn of await page.locator('.opt-letter[data-valor="A"]').all())await btn.click();
  assert.deepEqual(await page.evaluate(()=>calls),before);
  await page.selectOption('#selBloque','ESC');await page.click('#btnCancelarCambio');
  assert.equal(await page.inputValue('#selBloque'),'LEC');
  await page.reload();await page.waitForFunction(()=>document.querySelector('#pillPendientes').textContent.includes('0 pendientes'));
  await page.click('#btnRevisarEnviar');await page.locator('#btnConfirmarGuardar').evaluate(b=>{b.click();b.click();});
  await page.waitForSelector('#zonaExito:not(.hidden)');
  const result=await page.evaluate(()=>({count:__ECRE_DEMO_CONTROL__.leerBase().RESPUESTAS.length,calls:window.calls}));
  assert.equal(result.count,1);
  assert.equal(result.calls.filter(n=>n==='ecreGuardarRespuestasDigitacion').length,1);
  assert.equal(result.calls.filter(n=>n==='ecreVerificarSolicitudDigitacion').length,1);
  const alumno=await page.evaluate(()=>__ECRE_DEMO_CONTROL__.leerBase().RESPUESTAS[0].ESTUDIANTE_ID);
  await page.selectOption('#selBloque','ESC');await page.selectOption('#selEstudiante',alumno);
  const opciones=page.locator('.opt-letter[data-valor="S"]');assert.equal(await opciones.count(),7);
  for(const btn of await opciones.all()) await btn.click();
  await page.reload();await page.waitForFunction(()=>document.querySelector('#selBloque').value==='ESC' && document.querySelector('#pillPendientes').textContent.includes('0 pendientes'));
  await page.click('#btnRevisarEnviar');await page.click('#btnConfirmarGuardar');await page.waitForSelector('#zonaExito:not(.hidden)');
  assert.equal(await page.inputValue('#selBloque'),'ESC');
  assert.deepEqual(await page.evaluate(()=>__ECRE_DEMO_CONTROL__.leerBase().RESPUESTAS.map(r=>[r.BLOQUE_ID,r.CANTIDAD_PREGUNTAS])),[['LEC',18],['ESC',7]]);
  console.log('Edge: Lectura y Escritura recuperados tras recarga; dos bloques del mismo estudiante y una fila por bloque.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
