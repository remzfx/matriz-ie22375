'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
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
    const page = await browser.newPage({ viewport: { width: ancho, height: 900 } });
    const problemas = [];
    page.on('pageerror', err => problemas.push(err.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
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

    await page.selectOption('#sesEtapa', 'ENTRADA');
    await page.selectOption('#sesNivel', 'SECUNDARIA');
    await page.click('#btnCrearSesion');
    const destino = page.locator('#linkAbrirConToken');
    await destino.waitFor();
    await page.goto(new URL(await destino.getAttribute('href'), origin).href);
    await page.waitForSelector('#vistaFormulario:not(.hidden)');
    await page.selectOption('#selArea', 'COM');
    await page.waitForFunction(() => document.querySelector('#resumenEvaluacionActiva').textContent.includes('Escritura · 15 preguntas'));
    assert.equal(await page.locator('.opt-letter[data-valor="S"]').count(), 15);
    await page.selectOption('#selBloque', 'LEC');
    await page.waitForFunction(() => document.querySelector('#resumenEvaluacionActiva').textContent.includes('Lectura · 18 preguntas'));
    await page.selectOption('#selEstudiante',{index:1});
    await page.locator('.opt-letter[data-valor="A"]').first().click();
    const borrador = await page.evaluate(() => Object.keys(sessionStorage).find(k=>k.startsWith('ecre_digitacion_borrador_temp_v1:')));
    assert.ok(borrador);
    const antesDeCambiar = await page.evaluate(k=>sessionStorage.getItem(k),borrador);
    const {adminToken} = ctx.motor.autenticarAdmin({clave:CLAVE_DEMO});
    const otra = ctx.motor.crearSesionDigitacion({adminToken,anioLectivo:'2026'});
    await page.goto(origin+'/Digitacion.html#sesion='+encodeURIComponent(otra.sesionToken));
    await page.waitForSelector('#vistaFormulario:not(.hidden)');
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),borrador),antesDeCambiar);
    assert.equal(ctx.libro.getSheetByName('RESPUESTAS').getLastRow(),1);
    assert.deepEqual(problemas, []);
    console.log('Edge '+ancho+' px: editor, vista previa, persistencia, JSON, áreas, digitación y borradores aislados por sesión.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => servidor.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
