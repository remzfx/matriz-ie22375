'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.ECRE_PLAYWRIGHT || 'playwright');
const { crearVistaPrevia, CLAVE_DEMO } = require('../demo/serve-motor.cjs');

(async () => {
  const { servidor, ctx } = crearVistaPrevia();
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + servidor.address().port;
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge' });
    const ancho = Number(process.argv[2] || 390);
    const contexto = await browser.newContext({ viewport: { width: ancho, height: 900 } });
    await contexto.addInitScript(() => {
      Object.defineProperty(navigator,'clipboard',{value:{writeText: async texto => { window.enlaceCopiado = texto; }}});
    });
    const page = await contexto.newPage();
    const capturas = process.env.ECRE_CAPTURAS;
    if (capturas) await fs.mkdir(capturas,{recursive:true});
    const problemas = [];
    page.on('pageerror', err => problemas.push(err.message));
    await contexto.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(origin + '/Menu.html');
    await page.fill('#inputClaveAdmin', CLAVE_DEMO);
    await page.click('#btnIngresarAdmin');
    await page.click('#btnMostrarConfig');
    await page.click('#motorConsultar');
    await page.waitForSelector('#motorEditor:not(.hidden)');
    const id = 'EV-2026-ENT-S2-COM';
    await page.selectOption('#motorExistente', id);
    const escritura = page.locator('#motorBloques > fieldset').nth(1);
    await escritura.getByLabel('Preguntas', {exact: true}).fill('15');
    await escritura.getByLabel('Alternativas separadas por comas').fill('S,N');
    await escritura.getByRole('button', { name: 'Subir bloque' }).click();
    await page.fill('#motorMotivo', 'Validación ficticia del editor');
    await page.click('#motorVista');
    await page.waitForFunction(() => document.querySelector('#motorVistaContenido legend')?.textContent.includes('15 preguntas'));
    assert.equal(await page.locator('#motorVistaContenido fieldset > p').count(), 15);
    await page.locator('#motorVistaContenido select').selectOption('LEC');
    assert.equal(await page.locator('#motorVistaContenido fieldset > p').count(), 18);
    await page.click('#motorGuardar');
    await page.waitForFunction(() => document.querySelector('#motorEstado').textContent.includes('Versión 1 guardada'));
    await page.reload();
    await page.click('#btnMostrarConfig');
    await page.click('#motorConsultar');
    await page.waitForSelector('#motorEditor:not(.hidden)');
    await page.selectOption('#motorExistente', id);
    assert.equal(await page.locator('#motorBloques > fieldset').first().getByLabel('Preguntas', {exact: true}).inputValue(), '15');

    const [archivo] = await Promise.all([page.waitForEvent('download'), page.click('#motorExportar')]);
    const json = JSON.parse(await fs.readFile(await archivo.path(), 'utf8'));
    assert.equal(json.instrumento.bloques[0].preguntas, 15);
    assert.equal(json.instrumento.bloques[0].alternativas.join(','), 'S,N');
    json.instrumento.anio = '2032';
    const hoja = ctx.libro.getSheetByName('EVALUACIONES');
    const antes = hoja.getLastRow();
    const importar = async datos => {
      await page.locator('#motorArchivo').setInputFiles({ name: 'instrumento.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(datos)) });
      await page.click('#motorImportar');
    };
    await importar({...json,formatoVersion:999});
    await page.waitForFunction(() => document.querySelector('#motorEstado').textContent.includes('incompatible'));
    await importar(json);
    await page.waitForFunction(() => document.querySelector('#motorEstado').textContent.includes('Respaldo validado'));
    assert.equal(hoja.getLastRow(), antes);
    await page.fill('#motorMotivo', 'Copia de respaldo ficticio a otro año');
    await page.click('#motorGuardar');
    await page.waitForFunction(() => document.querySelector('#motorEstado').textContent.includes('Versión 1 guardada'));
    assert.equal(hoja.getLastRow(), antes+1);

    await page.fill('#motorCodigoArea', 'ARTE');
    await page.fill('#motorNombreArea', 'Arte y Cultura');
    await page.check('#motorAreaSecundaria');
    await page.fill('#motorMotivoArea', 'Área ficticia de prueba');
    await page.click('#motorGuardarArea');
    await page.waitForFunction(() => document.querySelector('#motorEstado').textContent === 'Área guardada.');
    assert.equal(await page.inputValue('#motorAreaExistente'), 'ARTE');
    await page.uncheck('#motorAreaActiva');
    await page.fill('#motorMotivoArea','Deshabilitación ficticia');
    await page.click('#motorGuardarArea');
    await page.waitForFunction(() => document.querySelector('#motorAreaExistente option:checked')?.textContent.includes('deshabilitada'));

    await page.locator('.btn-etapa-sesion[data-etapa="ENTRADA"]').click();
    await page.selectOption('#sesNivel', 'SECUNDARIA');
    await page.selectOption('#sesArea','COM');
    await page.selectOption('#sesBloque','ESC');
    assert.equal(await page.locator('#btnCrearSesion').isDisabled(),true);
    await page.locator('#sesGrados [data-grupo="SECUNDARIA|2"]').click();
    const grupos = await page.locator('#sesSecciones [data-grupo]').evaluateAll(botones=>botones.map(b=>b.dataset.grupo));
    assert.deepEqual(grupos,['SECUNDARIA|2|A','SECUNDARIA|2|B','SECUNDARIA|2|ÚNICA']);
    await page.locator('#sesSecciones [data-grupo="SECUNDARIA|2|A"]').click();
    await page.selectOption('#sesVigencia','personalizada');
    await page.fill('#sesDuracion','90');
    assert.match(await page.locator('#sesResumen').textContent(), /Secundaria 2.° A · 90 minutos/);
    await page.click('#btnCrearSesion');
    const destino = page.locator('#linkAbrirConToken');
    await destino.waitFor();
    const urlEntrada = new URL(await destino.getAttribute('href'), origin).href;
    await page.click('#btnCopiarToken');
    const enlace = await page.evaluate(()=>window.enlaceCopiado);
    assert.equal(enlace,urlEntrada);
    const tokenEntrada = new URLSearchParams(new URL(enlace).hash.slice(1)).get('sesion');
    const idEntrada = ctx.motor.validarSesionDigitacion({sesionToken:tokenEntrada}).sesion.sesionId;
    const filaEntrada = page.locator('#tablaSesionesBody tr').filter({hasText:idEntrada});
    assert.match(await filaEntrada.textContent(), /\d{2}\/\d{2}\/\d{4} — .*([ap]\. m\.)/);
    assert.equal(await page.locator('#metricJorENTRADA').textContent(),'2');
    if (capturas) await page.locator('#panelJornadas').screenshot({path:path.join(capturas,'jornada-'+ancho+'.png')});
    if (capturas && ancho===1366) {
      await page.locator('#cajaNuevoToken').screenshot({path:path.join(capturas,'enlace-autorizado.png')});
      await page.locator('.stage-card[data-etapa="ENTRADA"]').screenshot({path:path.join(capturas,'tarjeta-entrada.png')});
    }
    async function abrirDesdeMenu(etapa) {
      const [pestana] = await Promise.all([
        contexto.waitForEvent('page'),
        page.locator('.btn-abrir-digitacion[data-etapa="' + etapa + '"]').click()
      ]);
      await pestana.waitForLoadState('domcontentloaded');
      return pestana;
    }
    const sinCodigo = await abrirDesdeMenu('SALIDA');
    assert.equal(new URLSearchParams(new URL(sinCodigo.url()).hash.slice(1)).has('sesion'), false);
    await sinCodigo.getByText('Validar sesión para SALIDA', {exact:true}).waitFor();
    await sinCodigo.close();

    await page.selectOption('#sesEtapa','SALIDA');
    await page.click('#sesTodosGrados');
    assert.deepEqual(await page.locator('#sesGrados [aria-pressed="true"]').evaluateAll(b=>b.map(x=>x.dataset.grupo)),
      ['SECUNDARIA|1','SECUNDARIA|2','SECUNDARIA|3','SECUNDARIA|4','SECUNDARIA|5']);
    await page.click('#sesTodasSecciones');
    assert.deepEqual(await page.locator('#sesSecciones [aria-pressed="true"]').evaluateAll(b=>b.map(x=>x.dataset.grupo)),
      [1,2,3,4,5].flatMap(g=>['A','B','ÚNICA'].map(s=>'SECUNDARIA|'+g+'|'+s)));
    async function entrar(pestana, estacion='PC-40') {
      await pestana.locator('#vistaIngresoSesion:not(.hidden)').waitFor();
      assert.equal(await pestana.locator('#vistaFormulario').isVisible(),false);
      await pestana.selectOption('#inputEstacionInicial',estacion);
      await pestana.click('#btnValidarSesion');
      await pestana.waitForSelector('#vistaFormulario:not(.hidden)');
    }
    for (const etapa of ['SALIDA','PROCESO','ENTRADA']) {
      await page.selectOption('#sesEtapa',etapa);
      await page.selectOption('#sesArea','COM');
      await page.selectOption('#sesBloque','LEC');
      await page.selectOption('#sesVigencia','240');
      await page.click('#sesTodosGrados');
      await page.click('#sesTodasSecciones');
      const anterior=await destino.getAttribute('href');
      await page.click('#btnCrearSesion');
      await page.waitForFunction(url=>document.querySelector('#linkAbrirConToken').getAttribute('href')!==url,anterior);
      const pestana=await abrirDesdeMenu(etapa);
      await entrar(pestana);
      assert.match(await pestana.locator('#contextoJornada').textContent(),new RegExp(etapa));
      assert.equal(await pestana.locator('#selEtapa').isVisible(),false);
      assert.equal(await pestana.locator('#selArea').isVisible(),false);
      assert.equal(await pestana.locator('#selBloque').isVisible(),false);
      assert.match(await pestana.locator('#contextoEstacion').textContent(),/PC-40/);
      await pestana.close();
    }

    await page.goto(urlEntrada);
    await entrar(page);
    assert.match(await page.locator('#contextoInstrumento').textContent(), /Escritura · 15 preguntas/);
    assert.equal(await page.locator('.opt-letter[data-valor="S"]').count(),15);
    assert.equal(await page.locator('.opt-letter[data-valor="S"]').first().isDisabled(),true);
    await page.locator('.opt-letter[data-valor="S"]').first().dispatchEvent('click');
    await page.keyboard.press('s');
    assert.equal(await page.locator('#pillMarcadas').textContent(),'Alternativas: 0');
    await page.selectOption('#selEstudiante',{index:1});
    await page.locator('.opt-letter[data-valor="S"]').first().click();
    const admin = await contexto.newPage();
    await admin.goto(origin+'/Menu.html');
    await admin.fill('#inputClaveAdmin',CLAVE_DEMO);
    await admin.click('#btnIngresarAdmin');
    const filaCierre = admin.locator('#tablaSesionesBody tr').filter({hasText:idEntrada});
    await filaCierre.getByRole('button',{name:'Cerrar digitación'}).click();
    await filaCierre.waitFor({state:'detached'});
    await admin.close();
    await page.bringToFront();
    for (const boton of await page.locator('.opt-letter[data-valor="S"]').all()) await boton.click();
    await page.click('#btnRevisarEnviar');
    await page.click('#btnConfirmarGuardar');
    await page.waitForFunction(()=>document.querySelector('#zonaMensajes').textContent.includes('cerrada'));
    assert.equal(await page.locator('#zonaExito').isVisible(),false);
    assert.match(await page.locator('#pillPendientes').textContent(),/0 pendientes/);
    assert.equal(await page.locator('#barraRecuperacionRed').isVisible(),false);
    const borrador = await page.evaluate(() => Object.keys(sessionStorage).find(k=>k.startsWith('ecre_digitacion_borrador_temp_v1:')));
    assert.ok(borrador);
    const { actualizadoMs: marcaAnterior, ...antesDeCambiar } = await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),borrador);
    const {adminToken} = ctx.motor.autenticarAdmin({clave:CLAVE_DEMO});
    const otra = ctx.motor.crearSesionDigitacion({adminToken,anioLectivo:'2026',gradosPermitidos:'*',seccionesPermitidas:'*'});
    await page.goto(origin+'/Digitacion.html#sesion='+encodeURIComponent(otra.sesionToken));
    await page.waitForSelector('#vistaFormulario:not(.hidden)');
    const { actualizadoMs: marcaFinal, ...despuesDeCambiar } = await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),borrador);
    assert.ok(marcaFinal >= marcaAnterior);
    assert.deepEqual(despuesDeCambiar, antesDeCambiar);
    assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(),1);
    const leerMotor=payload=>ctx.motor.motorEvaluaciones({adminToken,...payload});
    const longitudes=[7,15,18,20,21,24,30,40];
    for (const preguntas of longitudes) {
      const i=leerMotor({accion:'leer'}).instrumentos.find(ev=>ev.id==='EV-2026-SAL-S2-COM');
      const instrumento=JSON.parse(JSON.stringify(i));
      instrumento.bloques.find(b=>b.id==='ESC').preguntas=preguntas;
      const editar=leerMotor({accion:'editar',id:i.id,revision:i.revision,instrumento,motivo:'Preguntas ficticias'});
      assert.equal(editar.ok,true,JSON.stringify(editar));
      const j=ctx.motor.crearSesionDigitacion({adminToken,anioLectivo:'2026',etapasPermitidas:'SALIDA',
        nivelesPermitidos:'SECUNDARIA',areaCodigo:'COM',bloqueId:'ESC',grupos:['SECUNDARIA|2|A']});
      assert.equal(j.ok,true,JSON.stringify(j));
      const destino=origin+'/Digitacion.html?caso='+preguntas+'#sesion='+j.sesionToken+'&etapa=SALIDA&estacion=1';
      await page.goto(destino);
      await entrar(page);
      assert.match(await page.locator('#contextoInstrumento').textContent(),new RegExp(preguntas+' preguntas'));
      assert.equal(await page.locator('#contenedorPreguntas [data-pregunta]').count(),preguntas);
      if (preguntas!==40) continue;
      assert.equal(await page.locator('#selGrado').isVisible(),false);
      assert.equal(await page.locator('#selSeccion').isVisible(),false);
      assert.deepEqual(await page.locator('#inputEstacionInicial option:not([value=""])').evaluateAll(ops=>ops.map(x=>x.value)),
        Array.from({length:40},(_,n)=>'PC-'+String(n+1).padStart(2,'0')));
      assert.equal(await page.locator('#barraRecuperacionRed').isVisible(),false);
      if (capturas) await page.screenshot({path:path.join(capturas,'estudiante-'+ancho+'.png')});

      await page.waitForFunction(()=>document.querySelectorAll('#selEstudiante option:not([value=""])').length===4);
      const estudiantes=await page.locator('#selEstudiante option:not([value=""])').evaluateAll(ops=>ops.map(x=>x.value));
      assert.equal(estudiantes.length,4);
      let solicitudes=0;
      page.on('request', req=>{if (new URL(req.url()).pathname==='/rpc') solicitudes++;});
      for (const [n,id] of estudiantes.entries()) {
        await page.selectOption('#selEstudiante',id);
        const antes=solicitudes;
        await page.locator('.opt-letter[data-valor="A"]').first().click();
        for (let pregunta=1;pregunta<40;pregunta++) await page.keyboard.press('a');
        assert.equal(solicitudes,antes);
        if (!n) {
          await page.click('#btnCambiarSesion');
          assert.equal(await page.locator('#vistaFormulario').isVisible(),true);
        }
        await page.click('#btnRevisarEnviar');
        await page.click('#btnConfirmarGuardar');
        await page.waitForFunction(total=>document.querySelectorAll('#historialLista li').length===total,n+1);
        assert.equal(await page.locator('#selEstudiante option[value="'+id+'"]').isDisabled(),true);
        assert.equal(await page.inputValue('#selEstudiante'),'');
      }
      assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(),5);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
      if (capturas) await page.locator('.historial-estacion').screenshot({path:path.join(capturas,'historial-cuatro-'+ancho+'.png')});
      const texto=await page.locator('#historialLista').textContent();
      assert.match(texto,/2\.° A · Escritura/);
      const crudo=await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('ecre_historial_estacion_v1:')).map(k=>sessionStorage.getItem(k)).join(''));
      assert.doesNotMatch(crudo,/respuestas|sesionToken|CODIGO_ESTUDIANTE|DNI/i);
      await page.reload();
      await page.waitForFunction(()=>document.querySelectorAll('#historialLista li').length===4);
      assert.equal(await page.locator('#historialLista').textContent(),texto);
      const aislada=await contexto.newPage();
      await aislada.goto(destino);
      await entrar(aislada,'PC-39');
      assert.equal(await aislada.locator('#historialLista li').count(),0);
      await aislada.close();
      await page.click('#btnCambiarSesion');
      await page.locator('#vistaIngresoSesion:not(.hidden)').waitFor();
      assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).some(k=>k.startsWith('ecre_historial_estacion_v1:'))),false);
    }
    assert.deepEqual(problemas, []);
    console.log('Edge '+ancho+' px: editor, jornadas, 8 longitudes, cierre, borrador e historial de 4 recibos con recarga y aislamiento.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => servidor.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
