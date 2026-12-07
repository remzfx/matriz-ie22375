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
    await page.selectOption('#sesEtapa', '*');
    await page.selectOption('#sesNivel','*');
    await page.selectOption('#sesVigencia','240');
    await page.click('#sesTodosGrados');
    await page.click('#sesTodasSecciones');
    await page.click('#btnCrearSesion');
    await page.waitForFunction(url => document.querySelector('#linkAbrirConToken').href !== url, urlEntrada);
    for (const etapa of ['ENTRADA','PROCESO','SALIDA']) {
      const pestana = await abrirDesdeMenu(etapa);
      await pestana.waitForSelector('#vistaFormulario:not(.hidden)');
      assert.equal(await pestana.inputValue('#selEtapa'), etapa);
      await pestana.close();
    }

    await page.goto(urlEntrada);
    await page.waitForSelector('#vistaFormulario:not(.hidden)');
    await page.selectOption('#selArea', 'COM');
    await page.waitForFunction(() => document.querySelector('#resumenEvaluacionActiva').textContent.includes('Escritura · 15 preguntas'));
    assert.equal(await page.locator('.opt-letter[data-valor="S"]').count(), 15);
    assert.equal(await page.locator('.opt-letter[data-valor="S"]').first().isDisabled(), true);
    await page.locator('.opt-letter[data-valor="S"]').first().dispatchEvent('click');
    await page.keyboard.press('s');
    assert.equal(await page.locator('#pillMarcadas').textContent(), 'Alternativas: 0');
    await page.selectOption('#selBloque', 'LEC');
    await page.waitForFunction(() => document.querySelector('#resumenEvaluacionActiva').textContent.includes('Lectura · 18 preguntas'));
    await page.selectOption('#selEstudiante',{index:1});
    await page.locator('.opt-letter[data-valor="A"]').first().click();
    const admin = await contexto.newPage();
    await admin.goto(origin+'/Menu.html');
    await admin.fill('#inputClaveAdmin',CLAVE_DEMO);
    await admin.click('#btnIngresarAdmin');
    const filaCierre = admin.locator('#tablaSesionesBody tr').filter({hasText:idEntrada});
    await filaCierre.getByRole('button',{name:'Cerrar digitación'}).click();
    await filaCierre.waitFor({state:'detached'});
    await admin.close();
    await page.bringToFront();
    for (const boton of await page.locator('.opt-letter[data-valor="A"]').all()) await boton.click();
    await page.click('#btnRevisarEnviar');
    await page.click('#btnConfirmarGuardar');
    await page.waitForFunction(()=>document.querySelector('#zonaMensajes').textContent.includes('cerrada'));
    assert.equal(await page.locator('#zonaExito').isVisible(),false);
    assert.match(await page.locator('#pillPendientes').textContent(),/0 pendientes/);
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
    assert.deepEqual(problemas, []);
    console.log('Edge '+ancho+' px: editor, áreas, jornadas, alcance, enlace, cierre y conservación del borrador.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => servidor.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
