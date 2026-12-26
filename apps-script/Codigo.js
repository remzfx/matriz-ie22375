/**
 * Matriz IE 22375 — API Google Sheets
 * Guardado POR ÁREA (no pisa otras áreas) — v2
 *
 * 1) Pega este código completo en Apps Script
 * 2) Guardar
 * 3) Implementar → Gestionar implementaciones → Editar → Nueva versión → Implementar
 */

const HOJA_AREAS = 'EstadosAreas';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const TOKEN_SECRET_PROPERTY = 'IE22375_TOKEN_SECRET';
const ADMIN_PASS_PROPERTY = 'IE22375_ADMIN_PASS';
const AUXILIAR_PASS_PROPERTY = 'IE22375_AUXILIAR_PASS';
const PIP_PASS_PROPERTY = 'IE22375_PIP_PASS';
const DOCENTES_CACHE_KEY = 'IE22375_DOCENTE_ACCESOS_V1';
const DOCENTES_CACHE_TTL_SECONDS = 21600;
const ESTUDIANTES_CACHE_PREFIX = 'IE22375_ESTUDIANTES_V1_';
const ESTUDIANTES_CACHE_TTL_SECONDS = 21600;

function asegurarAsis_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('AsistenciaIngreso');
  if (!sh) {
    sh = ss.insertSheet('AsistenciaIngreso');
    sh.appendRow(['clave', 'fecha', 'nivel', 'grado', 'seccion', 'nombre', 'marca', 'hora', 'via', 'ts', 'motivo']);
    sh.getRange(1, 1, 1, 11).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < 11) {
    sh.getRange(1, 11).setValue('motivo').setFontWeight('bold');
  }
  return sh;
}

function asegurarWa_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('WhatsappGrupos');
  if (!sh) {
    sh = ss.insertSheet('WhatsappGrupos');
    sh.appendRow(['clave', 'ts', 'json']);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function valorAsistenciaIngreso_(valor, columna) {
  // Sheets devuelve Date en fechas/horas que el cliente envió como texto.
  // Normalizar antes de firmar Y de responder: las versiones deben sobrevivir a getValues().
  if ((columna === 1 || columna === 7) &&
      Object.prototype.toString.call(valor) === '[object Date]' &&
      Number.isFinite(valor.getTime())) {
    const zona = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
    return Utilities.formatDate(valor, zona, columna === 1 ? 'yyyy-MM-dd' : 'HH:mm');
  }
  return valor == null ? '' : String(valor);
}
function versionAsistenciaIngreso_(fila) {
  // Incluye contenido y revisión: también detecta cambios externos/legacy sin migrarlos.
  const valores = Array.from({length:12}, function(_, i) { return valorAsistenciaIngreso_(fila[i], i); });
  return 'asis1:' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(
    'asistencia-version:' + JSON.stringify(valores), secretoToken_(), Utilities.Charset.UTF_8)).replace(/=+$/, '');
}
function contenidoAsistenciaIngreso_(it) {
  return [String(it.marca || ''), String(it.hora || ''), String(it.via || ''), String(it.motivo || '')];
}
function guardarAsistenciaIngreso_(body, items) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    // Revalida revocación y alcance dentro del mismo lock que configuración y escritura.
    const sesion = sesionRutaEscritura_(body.token, ['admin','auxiliar']);
    if (!sesion || items.some(function(it) { return !autorizaNivelAuxiliar_(sesion,it.nivel); })) {
      return {ok:false,code:'SESSION',error:'Sesión inválida o revocada. Vuelve a iniciar sesión.'};
    }
    const configAsis=obtenerAsistenciaPeriodos_();
    if (!items.length || items.some(function(it){return !asistenciaAbierta_(configAsis,it.anio,it.bimestre);}))
      return {ok:false,code:'PERIOD_CLOSED',error:'Asistencia del bimestre cerrada, bloqueada o sin configurar. Solo lectura.'};
    // La nómina es la fotografía oficial del bimestre, no BASE_ACTUAL.
    const bimestre=items[0].bimestre,anio=items[0].anio;
    if (items.some(function(it){return it.bimestre!==bimestre || it.anio!==anio;}))
      return {ok:false,code:'INVALID_BATCH',error:'No se mezclan años ni bimestres en la misma subida.'};
    const padron=leerPadronEstudiantes_(hojaEstudiantes_(),bimestre);
    if (!padron) return {ok:false,code:'ROSTER_MISSING',error:'No existe un padrón confirmado para el bimestre seleccionado.'};
    const admitidos=new Set(padron.estudiantes.map(function(al){
      return [String(al.nivel),String(gradoEscritura_(al.grado)),seccionEscritura_(al.seccion),
        identidadParaAsistencia_(al),String(al.nombre)].join('||');
    }));
    if (items.some(function(it){
      return !admitidos.has([it.nivel,it.grado,seccionEscritura_(it.seccion),it.idEstudiante,it.nombre].join('||'));
    })) return {ok:false,code:'ROSTER_CONFLICT',error:'La nómina del bimestre cambió. Recarga el padrón antes de registrar asistencia.'};
    const vistos = Object.create(null);
    if (items.some(function(it) { if (vistos[it.clave]) return true; vistos[it.clave]=true; return false; })) {
      return {ok:false,code:'INVALID_BATCH',error:'El lote repite una clave; no se escribió ninguna marca.'};
    }
    const sh = asegurarAsis_(), last = sh.getLastRow(), mapa = Object.create(null), resultados = [];
    if (last >= 2) sh.getRange(2,1,last-1,12).getValues().forEach(function(row,i) {
      const clave = String(row[0]);
      mapa[clave] = mapa[clave] ? {duplicada:true} : {fila:i+2,row:row};
    });
    let guardados=0, repetidos=0, conflictos=0;
    items.forEach(function(it) {
      const actual=mapa[it.clave], row=actual && actual.row;
      const version=row ? versionAsistenciaIngreso_(row) : '';
      const rechazar=function(motivo) { conflictos++;resultados.push({clave:it.clave,estado:'conflicto',motivo:motivo,version:version}); };
      if (actual && actual.duplicada) { rechazar('DUPLICATE_KEY');return; }
      if (['P','F','T','J'].indexOf(it.marca) < 0) { rechazar('INVALID_MARK');return; }
      const contenido=contenidoAsistenciaIngreso_(it);
      if (row && JSON.stringify(contenido) === JSON.stringify([String(row[6]||''),String(row[7]||''),String(row[8]||''),String(row[10]||'')])) {
        repetidos++;resultados.push({clave:it.clave,estado:'repetida',version:version});return;
      }
      if ((row && it.versionBase !== version) || (!row && it.versionBase)) { rechazar('VERSION_CONFLICT');return; }
      const ausente=it.ts == null || it.ts === '', ts=ausente ? 0 : Number(it.ts), ahora=Date.now();
      const formato=typeof it.ts==='number' || (typeof it.ts==='string' && /^\d+$/.test(it.ts));
      if ((!ausente && (!formato || !Number.isSafeInteger(ts) || ts <= 0 || ts > ahora+300000)) || (row && ausente)) { rechazar('INVALID_TIMESTAMP');return; }
      const anterior=row && Number(row[9]);
      if (row && anterior > 0 && anterior <= ahora+300000 && ts <= anterior) { rechazar('CLOCK_OR_STALE');return; }
      // El reloj no da autoridad: se requiere CAS aun cuando el timestamp parezca más nuevo.
      const rev=row && Number(row[11]);
      const revision=(Number.isSafeInteger(rev) && rev >= 0 ? rev : 0)+1;
      const nueva=[it.clave,it.fecha,it.nivel,it.grado,it.seccion,it.nombre,contenido[0],contenido[1],contenido[2],ts,contenido[3],revision,it.anio,it.bimestre,it.idEstudiante];
      const fila=actual ? actual.fila : sh.getLastRow()+1;
      if (sh.getLastColumn() < 15) sh.getRange(1,12,1,4).setValues([['revisionServidor','anio','bimestre','idEstudiante']]);
      // Evita que Sheets convierta ISO y HH:mm en Date (y cambie la versión).
      // Solo se formatean las dos celdas del registro autorizado, nunca el historial.
      sh.getRange(fila,2).setNumberFormat('@');
      sh.getRange(fila,8).setNumberFormat('@');
      sh.getRange(fila,1,1,15).setValues([nueva]);
      mapa[it.clave]={fila:fila,row:nueva};guardados++;
      resultados.push({clave:it.clave,estado:'aceptada',version:versionAsistenciaIngreso_(nueva)});
    });
    SpreadsheetApp.flush();
    return {ok:conflictos===0,protocoloAsistencia:2,code:conflictos ? 'CONFLICT' : 'OK',guardados:guardados,repetidos:repetidos,conflictos:conflictos,resultados:resultados,
      error:conflictos ? 'Hay marcas en conflicto. Se conservaron las demás aceptadas; baja y revisa antes de resolver.' : ''};
  } finally { lock.releaseLock(); }
}
function asegurarDoc_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('DocentesAcceso');
  if (!sh) {
    sh = ss.insertSheet('DocentesAcceso');
    sh.appendRow(['clave', 'ts', 'json']);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function leerDocentesConfigCache_() {
  try {
    const raw = CacheService.getScriptCache().get(DOCENTES_CACHE_KEY);
    if (raw) {
      const config = JSON.parse(raw);
      if (config && Array.isArray(config.docentes) &&
          typeof config.ts === 'number' && isFinite(config.ts)) return config;
    }
  } catch (err) { /* Caché no disponible o inválida: consultar Sheets. */ }
  return null;
}

function obtenerDocentesConfig_() {
  let config = leerDocentesConfigCache_();
  if (config) return config;
  // Solo los misses comparten bloqueo con savedoc; los hits no se serializan.
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    config = leerDocentesConfigCache_();
    if (config) return config;
    config = leerDocentesConfigSheets_();
    try {
      CacheService.getScriptCache().put(
        DOCENTES_CACHE_KEY, JSON.stringify(config), DOCENTES_CACHE_TTL_SECONDS
      );
    } catch (err) { /* Si excede el límite de caché, Sheets sigue siendo la fuente. */ }
    return config;
  } finally {
    lock.releaseLock();
  }
}

function obtenerDocentesConfigLectura_() {
  // No publicar un miss: savedoc podría invalidar la caché durante esta lectura.
  return leerDocentesConfigCache_() || leerDocentesConfigSheets_(true);
}

function leerDocentesConfigSheets_(soloLectura) {
  const sh = soloLectura ? SpreadsheetApp.getActiveSpreadsheet().getSheetByName('DocentesAcceso') : asegurarDoc_();
  if (!sh) return { docentes: [], ts: 0 };
  const last = sh.getLastRow();
  if (last < 2) return { docentes: [], ts: 0 };
  const data = sh.getRange(2, 1, last - 1, 3).getValues();
  let best = null;
  for (let i = 0; i < data.length; i++) {
    if (String(data[i][0]) !== 'DOCENTE_ACCESOS') continue;
    const ts = Number(data[i][1]) || 0;
    if (!best || ts >= best.ts) {
      let list = [];
      try {
        const raw = data[i][2];
        if (typeof raw === 'string' && raw) list = JSON.parse(raw);
        else if (Array.isArray(raw)) list = raw;
      } catch (err) { list = []; }
      best = { ts: ts, docentes: Array.isArray(list) ? list : [] };
    }
  }
  return best || { docentes: [], ts: 0 };
}

function normalizarUsuario_(value) {
  return String(value || '').trim().toLowerCase().replace(/^@+/, '');
}

function secretoToken_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty(TOKEN_SECRET_PROPERTY);
  if (!secret) {
    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      secret = props.getProperty(TOKEN_SECRET_PROPERTY);
      if (!secret) {
        secret = Utilities.getUuid() + Utilities.getUuid();
        props.setProperty(TOKEN_SECRET_PROPERTY, secret);
      }
    } finally {
      lock.releaseLock();
    }
  }
  return secret;
}

function base64UrlTexto_(value) {
  return Utilities.base64EncodeWebSafe(
    Utilities.newBlob(String(value)).getBytes()
  ).replace(/=+$/, '');
}

function firmarToken_(claims) {
  const payload = base64UrlTexto_(JSON.stringify(claims));
  const firma = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payload, secretoToken_(), Utilities.Charset.UTF_8)
  ).replace(/=+$/, '');
  return payload + '.' + firma;
}

function compararSeguro_(a, b) {
  const aa = String(a || '');
  const bb = String(b || '');
  let diff = aa.length ^ bb.length;
  const max = Math.max(aa.length, bb.length);
  for (let i = 0; i < max; i++) diff |= (aa.charCodeAt(i) || 0) ^ (bb.charCodeAt(i) || 0);
  return diff === 0;
}

function validarToken_(token, role, docentesConfig) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const firma = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[0], secretoToken_(), Utilities.Charset.UTF_8)
  ).replace(/=+$/, '');
  if (!compararSeguro_(firma, parts[1])) return null;
  let claims = null;
  try {
    claims = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  } catch (err) { return null; }
  if (!claims || Number(claims.exp) <= Date.now()) return null;
  if (role && String(claims.role) !== String(role)) return null;
  if (claims.role === 'docente' && docentesConfig !== false) {
    const config = docentesConfig || obtenerDocentesConfig_();
    if (Number(claims.permisosVersion) !== Number(config.ts)) return null;
  }
  if (claims.role === 'auxiliar') {
    const config = obtenerAuxiliaresConfig_();
    const auxiliar = config.auxiliares.find(function(a) { return a.user === normalizarUsuario_(claims.user); });
    if (!auxiliar || auxiliar.activo !== true || !nivelesAuxiliar_(auxiliar.niveles).length || Number(claims.permisosVersion) !== config.ts) return null;
    claims.niveles = nivelesAuxiliar_(auxiliar.niveles);
  }
  if (claims.role === 'director') {
    const config = obtenerDirectoresConfig_();
    const director = config.directores.find(function(d) { return d.user === normalizarUsuario_(claims.user); });
    if (!director || director.activo !== true || Number(claims.permisosVersion) !== config.ts) return null;
  }
  return claims;
}

function obtenerAuxiliaresConfig_() {
  const sh = asegurarConfig_(), last = sh.getLastRow();
  let best = {auxiliares:[], ts:0};
  if (last < 2) return best;
  sh.getRange(2,1,last-1,3).getValues().forEach(function(row) {
    if (String(row[0]) !== 'AUXILIAR_ACCESOS' || Number(row[1]) < best.ts) return;
    try { const list = JSON.parse(row[2]); if (Array.isArray(list)) best = {auxiliares:list,ts:Number(row[1]) || 0}; } catch(e) {}
  });
  return best;
}
function nivelesAuxiliar_(niveles) {
  return ['primaria','secundaria'].filter(function(n) { return Array.isArray(niveles) && niveles.indexOf(n) >= 0; });
}
function autorizaNivelAuxiliar_(sesion, nivel) {
  return ['primaria','secundaria'].indexOf(nivel) >= 0 && !!sesion &&
    (sesion.role === 'admin' || (sesion.role === 'auxiliar' && nivelesAuxiliar_(sesion.niveles).indexOf(nivel) >= 0));
}
function hashAuxiliarPass_(user, pass) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(
    'auxiliar-password:' + normalizarUsuario_(user) + ':' + pass, secretoToken_(), Utilities.Charset.UTF_8)).replace(/=+$/, '');
}
function respuestaAuxiliares_(config) {
  return {ok:true,version:config.ts,auxiliares:config.auxiliares.map(function(a) {
    return {user:a.user,nombre:a.nombre,niveles:nivelesAuxiliar_(a.niveles),activo:a.activo === true};
  }),legacyPendiente:config.ts === 0 && !!PropertiesService.getScriptProperties().getProperty(AUXILIAR_PASS_PROPERTY)};
}
function guardarAuxiliar_(body) {
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    const config = obtenerAuxiliaresConfig_();
    if (Number(body.version) !== config.ts) return {ok:false,code:'CONFLICT',error:'La configuración cambió. Vuelve a cargar auxiliares.'};
    const input = body.auxiliar || {}, user = normalizarUsuario_(input.user);
    if (!/^[a-z0-9._@-]{1,80}$/.test(user) || ['admin','pip'].indexOf(user) >= 0) return {ok:false,error:'Usuario inválido.'};
    const prev = config.auxiliares.find(function(a) { return a.user === user; });
    const list = config.auxiliares.filter(function(a) { return a.user !== user; });
    if (!body.eliminar) {
      const niveles = nivelesAuxiliar_(input.niveles), nombre = String(input.nombre || '').trim();
      if (!nombre || nombre.length > 120 || !Array.isArray(input.niveles) || input.niveles.some(function(n) { return ['primaria','secundaria'].indexOf(n) < 0; }) || (input.activo === true && !niveles.length))
        return {ok:false,error:'Indica nombre y al menos un nivel para un auxiliar activo.'};
      let passHash = prev && prev.passHash;
      const pass = String(input.password || '').trim();
      if (pass) passHash = hashAuxiliarPass_(user,pass);
      else if (!prev && input.usarClaveAnterior === true && user === 'auxiliar') {
        const anterior = PropertiesService.getScriptProperties().getProperty(AUXILIAR_PASS_PROPERTY);
        if (anterior) passHash = hashAuxiliarPass_(user,anterior);
      }
      if (!passHash) return {ok:false,error:'Indica una contraseña o autoriza migrar la cuenta auxiliar antigua.'};
      list.push({user:user,nombre:nombre,niveles:niveles,activo:input.activo === true,passHash:passHash});
    } else if (!prev) return {ok:false,error:'Auxiliar inexistente.'};
    const ts = Math.max(Date.now(),config.ts + 1), sh = asegurarConfig_();
    sh.appendRow(['AUXILIAR_ACCESOS',ts,JSON.stringify(list)]);
    return respuestaAuxiliares_({ts:ts,auxiliares:list});
  } finally { lock.releaseLock(); }
}
function obtenerDirectoresConfig_() {
  const sh = asegurarConfig_(), last = sh.getLastRow();
  let best = {directores:[], ts:0};
  if (last < 2) return best;
  sh.getRange(2,1,last-1,3).getValues().forEach(function(row) {
    if (String(row[0]) !== 'DIRECTOR_ACCESOS' || Number(row[1]) < best.ts) return;
    try { const list = JSON.parse(row[2]); if (Array.isArray(list)) best = {directores:list,ts:Number(row[1]) || 0}; } catch(e) {}
  });
  return best;
}
function hashDirectorPass_(user, pass) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(
    'director-password:' + normalizarUsuario_(user) + ':' + pass, secretoToken_(), Utilities.Charset.UTF_8)).replace(/=+$/, '');
}
function respuestaDirectores_(config) {
  return {ok:true,version:config.ts,directores:config.directores.map(function(d) {
    return {user:d.user,nombre:d.nombre,activo:d.activo === true};
  })};
}
function guardarDirector_(body) {
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    const config = obtenerDirectoresConfig_();
    if (Number(body.version) !== config.ts) return {ok:false,code:'CONFLICT',error:'La configuración cambió. Vuelve a cargar Dirección.'};
    const input = body.director || {}, user = normalizarUsuario_(input.user);
    if (!/^[a-z0-9._@-]{1,80}$/.test(user) || ['admin','pip'].indexOf(user) >= 0) return {ok:false,error:'Usuario inválido.'};
    const prev = config.directores.find(function(d) { return d.user === user; });
    const list = config.directores.filter(function(d) { return d.user !== user; });
    if (!body.eliminar) {
      const nombre = String(input.nombre || '').trim();
      if (!nombre || nombre.length > 120) return {ok:false,error:'Indica el nombre completo del director.'};
      let passHash = prev && prev.passHash;
      const pass = String(input.password || '').trim();
      if (pass) passHash = hashDirectorPass_(user,pass);
      if (!passHash) return {ok:false,error:'Indica una contraseña para la cuenta de Dirección.'};
      list.push({user:user,nombre:nombre,activo:input.activo === true,passHash:passHash});
    } else if (!prev) return {ok:false,error:'Cuenta de Dirección inexistente.'};
    const ts = Math.max(Date.now(),config.ts + 1), sh = asegurarConfig_();
    sh.appendRow(['DIRECTOR_ACCESOS',ts,JSON.stringify(list)]);
    return respuestaDirectores_({ts:ts,directores:list});
  } finally { lock.releaseLock(); }
}


function responderLogin_(body) {
  const tipo = String(body.tipo || '').toLowerCase();
  const usuario = normalizarUsuario_(body.usuario);
  const pass = String(body.password == null ? '' : body.password).trim();
  if (!pass || (['docente', 'admin', 'auxiliar', 'pip', 'director'].indexOf(tipo) < 0)) {
    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }

  // Admin y PIP no dependen de configuraciones de cuentas; Director y Auxiliar usan su configuración privada.
  // Evitar Sheets/CacheService en logins de Admin/PIP reduce la latencia del inicio.
  let config = null;
  let perfil = null;
  if (tipo === 'admin') {
    const adminPass = PropertiesService.getScriptProperties().getProperty(ADMIN_PASS_PROPERTY);
    if (usuario === 'admin' && adminPass && compararSeguro_(pass, adminPass)) {
      perfil = {
        user: 'admin', label: 'Administrador', role: 'admin', nivel: 'admin', grados: null,
        areas: null, aulas: null, asignaciones: null,
        mods: ['admin_bd', 'registro', 'auxiliar', 'wa_grupos', 'matriz_pri', 'matriz_sec', 'aip']
      };
    }
  } else if (tipo === 'director') {
    config = obtenerDirectoresConfig_();
    const director = config.directores.find(function(d) { return d.user === usuario && d.activo === true; });
    if (director && compararSeguro_(hashDirectorPass_(usuario,pass),director.passHash)) {
      perfil = {
        user: director.user, label: director.nombre, role: 'director', nivel: 'colegio', grados: null,
        areas: null, aulas: null, asignaciones: null, mods: ['panel_director']
      };
    }
  } else if (tipo === 'auxiliar') {
    config = obtenerAuxiliaresConfig_();
    const auxiliar = config.auxiliares.find(function(a) { return a.user === usuario && a.activo === true; });
    if (auxiliar && nivelesAuxiliar_(auxiliar.niveles).length && compararSeguro_(hashAuxiliarPass_(usuario,pass),auxiliar.passHash)) {
      const niveles = nivelesAuxiliar_(auxiliar.niveles);
      perfil = {user:auxiliar.user,label:auxiliar.nombre,role:'auxiliar',niveles:niveles,
        nivel:niveles.length === 1 ? niveles[0] : 'multiple',mods:['auxiliar','wa_grupos']};
    }
  } else if (tipo === 'pip') {
    const password = PropertiesService.getScriptProperties().getProperty(PIP_PASS_PROPERTY);
    if (usuario === 'pip' && password && compararSeguro_(pass,password))
      perfil = {user:'pip',label:'Innovación',role:'pip',nivel:'colegio',grados:null,areas:null,aulas:null,asignaciones:null,mods:['aip']};
  } else {
    // Solo el login docente necesita cargar la configuración de accesos.
    config = obtenerDocentesConfig_();
    const docente = config.docentes.find(function (item) {
      return normalizarUsuario_(item.user) === usuario &&
        compararSeguro_(String(item.pass == null ? '' : item.pass).trim(), pass);
    });
    if (docente) {
      const nivel = String(docente.nivel || '').toLowerCase();
      const primaria = nivel === 'primaria' ? asignacionesPrimaria_(docente) : null;
      const aulasPrimaria = primaria ? [...new Set(Object.keys(primaria).reduce(function(out, area) { return out.concat(primaria[area]); }, []))] : [];
      perfil = {
        user: docente.user,
        label: docente.nombre || docente.user,
        role: 'docente',
        nivel: nivel,
        grados: nivel === 'primaria' ? [...new Set(aulasPrimaria.map(function(a) { return gradoEscritura_(a.split('|')[0]); }))] : null,
        areas: nivel === 'primaria' ? Object.keys(primaria) : (docente.areas || []),
        aulas: nivel === 'primaria' ? aulasPrimaria : (docente.aulas || []),
        asignaciones: nivel === 'primaria' ? primaria : (docente.asignaciones || null),
        tutorAulas: nivel === 'secundaria' ? tutorAulas_(docente) : [],
        aportesTransversales: aportesTransversales_(docente),
        mods: nivel === 'primaria' ? ['registro', 'matriz_pri'] : ['registro', 'matriz_sec']
      };
    }
  }
  if (!perfil) return { ok: false, error: 'Usuario o contraseña incorrectos.' };

  const now = Date.now();
  const exp = now + TOKEN_TTL_MS;
  const token = firmarToken_({
    user: perfil.user,
    role: perfil.role,
    nivel: perfil.nivel,
    niveles: perfil.niveles || null,
    permisosVersion: config ? config.ts : 0,
    iat: now,
    exp: exp
  });
  perfil.ok = true;
  perfil.token = token;
  perfil.tokenExp = exp;
  perfil.permisosVersion = config ? config.ts : 0;
  return perfil;
}

// Única función pública RPC del bridge: conserva íntegra la autenticación existente.
function loginBridgeAutenticar(body) {
  return responderLogin_(body || {});
}

// RPC de solo lectura; ignora cualquier acción suministrada por el cliente.
function studentsBridgeCargar(body) {
  body = body || {};
  return estudiantesRuta_({action:'loadstudents',token:body.token,bimestre:body.bimestre || ''});
}

function transversalesBridgeEjecutar(body) { return body?.action==='academicstate'?academicResetRead_(body):transversalesRuta_(body || {}); }
function loginBridgeVista_(p) {
  const origins = ['https://matriz.biblioteca360.com','https://biblioteca360.com','https://www.biblioteca360.com','https://remzfx.github.io'];
  if (origins.indexOf(p.parentOrigin) < 0 || !/^[a-f0-9]{32}$/.test(String(p.nonce || ''))) return responder_({ok:false,error:'Bridge inválido.'});
  const config = JSON.stringify({origin:p.parentOrigin,nonce:p.nonce,mode:p.bridge === 'students-v1' ? 'students' : p.bridge === 'transversales-v1' ? 'transversales' : 'login'});
  return HtmlService.createHtmlOutput('<!doctype html><html><head><meta charset="utf-8"></head><body><script>(' +
    loginBridgeFrame_.toString() + ')(' + config + ');</script></body></html>')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL).setTitle('Acceso IE22375');
}

function loginBridgeFrame_(config) {
  const channel = 'IE22375_LOGIN_BRIDGE_V1';
  let parent = null, lastId = 0, busy = false;
  function ancestor(source) {
    try {
      let node = window;
      for (let i=0; i<5 && node.parent !== node; i++) { node=node.parent; if (node === source) return true; }
    } catch(e) {}
    return false;
  }
  function reply(type, id, result) {
    if (parent) parent.postMessage({channel:channel,type:type,nonce:config.nonce,id:id,result:result},config.origin);
  }
  window.addEventListener('message',function(event) {
    const data = event.data;
    if (event.origin !== config.origin || !ancestor(event.source) || !data || data.channel !== channel || data.nonce !== config.nonce) return;
    if (parent && event.source !== parent) return;
    if (data.type === 'init' && !parent) { parent=event.source;reply('ack');return; }
    const students = config.mode === 'students';
    const transversal = config.mode === 'transversales';
    if (!parent || data.type !== (transversal ? 'transversales' : students ? 'students' : 'login') || (!students && !transversal && busy) || !Number.isSafeInteger(data.id) || data.id <= lastId) return;
    const body = data.body;
    if (!body || (transversal ? typeof body.token !== 'string' || typeof body.action !== 'string' : students ? typeof body.token !== 'string' || typeof body.bimestre !== 'string' : typeof body.tipo !== 'string' || typeof body.usuario !== 'string' || typeof body.password !== 'string')) return;
    lastId=data.id;busy=true;
    const id=data.id;
    try {
      const runner = google.script.run.withSuccessHandler(function(result) { busy=false;reply('result',id,result); })
        .withFailureHandler(function() { busy=false;reply('error',id); });
      if (transversal) runner.transversalesBridgeEjecutar(body);
      else if (students) runner.studentsBridgeCargar({token:body.token,bimestre:body.bimestre});
      else runner.loginBridgeAutenticar({tipo:body.tipo,usuario:body.usuario,password:body.password});
    } catch(e) { busy=false;reply('error',id); }
  });
  // HtmlService añade un sandbox interior. Solo el ancestro del origen permitido recibe READY.
  let target=window;
  for (let i=0; i<5 && target.parent !== target; i++) {
    target=target.parent;
    target.postMessage({channel:channel,type:'ready',nonce:config.nonce},config.origin);
  }
}

function gradoEscritura_(value) {
  const raw = String(value == null ? '' : value).trim().toUpperCase();
  const nombres = ['PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO', 'SEXTO'];
  const ordinal = nombres.indexOf(raw);
  if (ordinal >= 0) return ordinal + 1;
  return /^[1-6]°?$/.test(raw) ? Number(raw.replace('°', '')) : 0;
}

function seccionEscritura_(value) {
  const raw = String(value == null ? '' : value).trim().toUpperCase();
  if (raw === 'UNICA' || raw === 'ÚNICA') return 'ÚNICA';
  return /^[A-Z]$/.test(raw) ? raw : '';
}

function contextoEscritura_(body, registro) {
  const nivel = String(body.nivel || '').trim().toLowerCase();
  const bimestre = String(body.bimestre || '').trim().toUpperCase();
  const numero = gradoEscritura_(body.grado);
  const seccion = seccionEscritura_(body.seccion || (nivel === 'primaria' ? 'UNICA' : ''));
  const area = typeof body.area === 'string' ? body.area.trim() : '';
  if ((nivel !== 'primaria' && nivel !== 'secundaria') ||
      !/^(I|II|III|IV)$/.test(bimestre) || !numero ||
      (nivel === 'secundaria' && numero > 5) || !seccion ||
      !area || /[|\u0000-\u001f]/.test(area)) return null;
  // Conservar los formatos que generan Registro y las matrices actuales.
  const nombres = ['PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO', 'SEXTO'];
  return {
    nivel: nivel, bimestre: bimestre, numero: numero, area: area,
    grado: registro ? String(numero) : (nivel === 'primaria' ? nombres[numero - 1] : numero + '°'),
    seccion: seccion === 'ÚNICA' ? (registro ? 'Única' : (nivel === 'primaria' ? 'UNICA' : 'ÚNICA')) : seccion
  };
}

function aulaEscritura_(value, ctx) {
  const parts = String(value || '').split('|');
  return parts.length === 2 && gradoEscritura_(parts[0]) === ctx.numero &&
    seccionEscritura_(parts[1]) === seccionEscritura_(ctx.seccion);
}

function asignacionesPrimaria_(docente) {
  const out = {}, mapa = docente.asignaciones;
  if (mapa != null && (typeof mapa !== 'object' || Array.isArray(mapa))) return out;
  const grados = Array.isArray(docente.grados) ? docente.grados.map(gradoEscritura_).filter(function(g) { return g >= 1 && g <= 6; }) : [];
  if (mapa && Object.keys(mapa).length) {
    Object.keys(mapa).forEach(function(area) {
      if (!Array.isArray(mapa[area])) return;
      const aulas = mapa[area].filter(function(aula) {
        const parts = String(aula).split('|');
        return parts.length === 2 && grados.indexOf(gradoEscritura_(parts[0])) >= 0 && seccionEscritura_(parts[1]) === 'ÚNICA';
      }).map(function(aula) { return gradoEscritura_(String(aula).split('|')[0]) + '|ÚNICA'; });
      if (aulas.length) out[area] = [...new Set(aulas)];
    });
  } else {
    // Compatibilidad: Admin antiguo guardaba también {}. Nunca concede EF implícita.
    ['Personal Social','Comunicación','Arte y Cultura','Matemática','Ciencia y Tecnología','Educación Religiosa'].forEach(function(area) {
      if (grados.length) out[area] = grados.map(function(g) { return g + '|ÚNICA'; });
    });
  }
  return out;
}

function autorizarEscritura_(body, ctx) {
  const sesion = validarToken_(body.token);
  if (!sesion) return null;
  if (sesion.role === 'admin') {
    return { role: 'admin', user: sesion.user, docente: String(body.docente || '') };
  }
  if (sesion.role !== 'docente') return null;
  if (ctx.nivel === 'secundaria' && ctx.area === 'Competencias Transversales') return null;
  const config = obtenerDocentesConfig_();
  if (Number(sesion.permisosVersion) !== Number(config.ts)) return null;
  const usuario = normalizarUsuario_(sesion.user);
  const docente = config.docentes.find(function (item) {
    return usuario && normalizarUsuario_(item.user) === usuario;
  });
  if (!docente || String(docente.nivel || '').toLowerCase() !== ctx.nivel) return null;
  let permitido = false;
  if (ctx.nivel === 'primaria') {
    const aulas = asignacionesPrimaria_(docente)[ctx.area];
    permitido = Array.isArray(aulas) && aulas.some(function(aula) { return aulaEscritura_(aula, ctx); });
  } else {
    const mapa = docente.asignaciones;
    if (mapa != null && (typeof mapa !== 'object' || Array.isArray(mapa))) return null;
    if (mapa && typeof mapa === 'object' && !Array.isArray(mapa) && Object.keys(mapa).length) {
      const aulas = Object.prototype.hasOwnProperty.call(mapa, ctx.area) ? mapa[ctx.area] : null;
      permitido = Array.isArray(aulas) && aulas.some(function (aula) { return aulaEscritura_(aula, ctx); });
    } else if (Array.isArray(docente.areas) && Array.isArray(docente.aulas)) {
      // Formato anterior: áreas y aulas explícitas. Vacíos no conceden permisos.
      permitido = docente.areas.indexOf(ctx.area) >= 0 &&
        docente.aulas.some(function (aula) { return aulaEscritura_(aula, ctx); });
    }
  }
  return permitido ? { role: 'docente', user: docente.user, docente: docente.nombre || docente.user } : null;
}

function sesionRutaEscritura_(token, roles) {
  const sesion = validarToken_(token);
  return sesion && roles.indexOf(sesion.role) >= 0 ? sesion : null;
}

function identidadParaAsistencia_(al) {
  const id=String(al.idSiagie || '').trim(),codigo=String(al.codigoEstudiante || '').trim();
  return id ? 'siagie:' + id : codigo ? 'codigo:' + codigo : 'nombre:' + String(al.nombre || '').trim().toUpperCase();
}
function itemAsistenciaAutorizado_(item) {
  // La estructura se valida aquí; el permiso por nivel se valida antes de escribir el lote.
  const nivel = String(item.nivel || '').trim().toLowerCase();
  const grado = gradoEscritura_(item.grado);
  const seccion = seccionEscritura_(item.seccion);
  const fecha = typeof item.fecha === 'string' ? item.fecha.trim() : '';
  const nombre = typeof item.nombre === 'string' ? item.nombre.trim() : '';
  const anio=Number(item.anio),bimestre=String(item.bimestre || '').trim().toUpperCase();
  const idEstudiante=String(item.idEstudiante || '').trim();
  if (!Number.isInteger(anio) || anio < 2020 || anio > 2100 ||
    !/^(I|II|III|IV)$/.test(bimestre) || String(anio) !== fecha.slice(0,4) ||
    !idEstudiante || idEstudiante.length > 250 || /[|\u0000-\u001f]/.test(idEstudiante)) return null;
  if ((nivel !== 'primaria' && nivel !== 'secundaria') || !grado ||
      (nivel === 'secundaria' && grado > 5) || !seccion ||
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !nombre ||
      /[|\u0000-\u001f]/.test(nombre)) return null;
  return Object.assign({}, item, {
    fecha: fecha, nivel: nivel, grado: String(grado),
    seccion: seccion === 'ÚNICA' ? 'Única' : seccion, nombre: nombre,
    anio:anio,bimestre:bimestre,idEstudiante:idEstudiante,
    clave: [anio,bimestre,fecha,nivel,grado,seccion === 'ÚNICA' ? 'Única' : seccion,idEstudiante].join('||')
  });
}

function asegurarConfig_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('ConfigSistema');
  if (!sh) {
    sh = ss.insertSheet('ConfigSistema');
    sh.appendRow(['clave', 'ts', 'json']);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function obtenerPeriodosConfig_(soloLectura) {
  const sh = soloLectura ? SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ConfigSistema') : asegurarConfig_();
  if (!sh) return null;
  const last = sh.getLastRow();
  if (last < 2) return null;
  const data = sh.getRange(2, 1, last - 1, 3).getValues();
  let best = null;
  for (let i = 0; i < data.length; i++) {
    if (String(data[i][0]) !== 'PERIODOS') continue;
    const ts = Number(data[i][1]) || 0;
    if (!best || ts >= best.ts) {
      let periodos = null;
      try {
        const raw = data[i][2];
        if (typeof raw === 'string' && raw) periodos = JSON.parse(raw);
        else if (raw && typeof raw === 'object') periodos = raw;
      } catch (err) { periodos = null; }
      best = { ts: ts, periodos: periodos };
    }
  }
  return best ? best.periodos : null;
}

function bimestreAbierto_(bimestre) {
  const per = obtenerPeriodosConfig_();
  if (!per || !per.bimestres) return false;
  return String(per.bimestres[String(bimestre)] || 'bloqueado').toLowerCase() === 'abierto';
}


// Cierre de asistencia independiente de los periodos de calificaciones.
function obtenerAsistenciaPeriodos_() {
  const academico = obtenerPeriodosConfig_();
  const anioDefecto = Number(academico && academico.anio) || new Date().getFullYear();
  const bloqueados = {I:'bloqueado',II:'bloqueado',III:'bloqueado',IV:'bloqueado'};
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ConfigSistema');
  if (!sh || sh.getLastRow() < 2) return {anio:anioDefecto,bimestres:bloqueados,ts:0,configurada:false};
  const rows = sh.getRange(2,1,sh.getLastRow()-1,3).getValues();
  let best = null;
  rows.forEach(function(row) {
    if (String(row[0]) !== 'ASISTENCIA_PERIODOS') return;
    const ts = Number(row[1]);
    try {
      const cfg = JSON.parse(String(row[2] || ''));
      if (!Number.isSafeInteger(ts) || !cfg || !cfg.bimestres) return;
      if (!best || ts > best.ts) best={anio:Number(cfg.anio),bimestres:cfg.bimestres,ts:ts,configurada:true};
    } catch (err) {}
  });
  return best || {anio:anioDefecto,bimestres:bloqueados,ts:0,configurada:false};
}
function asistenciaAbierta_(cfg, anio, bimestre) {
  return !!cfg && cfg.configurada && Number(cfg.anio) === Number(anio) &&
    /^(I|II|III|IV)$/.test(String(bimestre)) &&
    String(cfg.bimestres[bimestre] || 'bloqueado') === 'abierto';
}
// Conteos oficiales de solo lectura: un estudiante del PADRON_bimestre se cuenta una sola vez
// por fecha. Las ausencias sin marca se indican como «sin registrar», nunca como F.
function estadisticasAsistenciaIngreso_(p, sesion) {
  const nivel=String(p.nivel || '').trim().toLowerCase();
  const anio=Number(p.anio),bimestre=String(p.bimestre || '').toUpperCase();
  const fecha=String(p.fecha || ''),mes=String(p.mes || '');
  const calendario=mes ? mes : fecha.slice(0,7);
  if (!['primaria','secundaria'].includes(nivel) || !autorizaNivelAuxiliar_(sesion,nivel))
    return {ok:false,code:'SCOPE',error:'Nivel no autorizado para estadísticas.'};
  if (!Number.isInteger(anio) || anio<2020 || anio>2100 ||
      !/^(I|II|III|IV)$/.test(bimestre) ||
      !/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(calendario) ||
      Number(calendario.slice(0,4))!==anio ||
      (!!fecha===!!mes) ||
      (fecha && !/^(20\d{2}|2100)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(fecha)))
    return {ok:false,code:'INVALID_PERIOD',error:'Indica año, bimestre, nivel y una fecha o mes válido.'};
  if (fecha) {
    const d=new Date(fecha+'T00:00:00Z');
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==fecha)
      return {ok:false,code:'INVALID_PERIOD',error:'Fecha inválida.'};
  }
  const padron=leerPadronEstudiantes_(hojaEstudiantes_(),bimestre);
  if (!padron) return {ok:false,code:'ROSTER_MISSING',error:'Falta el padrón oficial confirmado del bimestre.'};
  const autorizados=new Set();
  padron.estudiantes.forEach(function(al) {
    if (String(al.nivel).toLowerCase()!==nivel) return;
    autorizados.add([nivel,String(gradoEscritura_(al.grado)),
      seccionEscritura_(al.seccion),identidadParaAsistencia_(al)].join('||'));
  });
  const total=autorizados.size,dias=new Map(),diasMes=mes ? new Date(anio,Number(calendario.slice(5,7)),0).getDate() : 0;
  function dia(iso) {
    if (!dias.has(iso)) dias.set(iso,{fecha:iso,P:0,F:0,T:0,J:0,sinMarca:total,
      registrados:0,duplicados:0,totalEstudiantes:total});
    return dias.get(iso);
  }
  if (fecha) dia(fecha);
  const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('AsistenciaIngreso');
  if (sh && sh.getLastRow()>1) {
    const filas=sh.getRange(2,1,sh.getLastRow()-1,15).getValues(),marcas=new Map();
    filas.forEach(function(row) {
      if (Number(row[12])!==anio || String(row[13])!==bimestre ||
          String(row[2]).toLowerCase()!==nivel) return;
      const iso=valorAsistenciaIngreso_(row[1],1);
      if (iso.slice(0,7)!==calendario || (fecha && iso!==fecha) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
      const estudiante=[nivel,String(gradoEscritura_(row[3])),seccionEscritura_(row[4]),String(row[14])].join('||');
      if (!autorizados.has(estudiante)) return;
      const marca=String(row[6]).toUpperCase();
      if (!['P','F','T','J'].includes(marca)) return;
      const key=iso+'||'+estudiante;
      if (marcas.has(key)) {
        // Ante duplicados físicos, no inventar una preferencia: mantener el conteo
        // sin incrementar y comunicar la anomalía para su revisión.
        marcas.get(key).duplicado=true;
      } else marcas.set(key,{fecha:iso,marca:marca,duplicado:false});
    });
    marcas.forEach(function(reg) {
      const d=dia(reg.fecha);
      if (reg.duplicado) {d.duplicados++;return;}
      d[reg.marca]++;d.registrados++;
    });
  }
  // La vista mensual solo muestra los días con alguna marca o anomalía en el archivo;
  // el resto del mes no se presenta engañosamente como días de ausencias.
  const resultado=Array.from(dias.values()).sort(function(a,b){return a.fecha.localeCompare(b.fecha);});
  resultado.forEach(function(d){d.sinMarca=Math.max(0,total-d.registrados);});
  return {ok:true,protocoloAsistencia:2,origen:'nube',anio:anio,bimestre:bimestre,nivel:nivel,
    fecha:fecha,mes:mes,totalEstudiantes:total,dias:resultado,diasDelMes:diasMes,
    advertencia:'Datos confirmados en la nube; sin marca no equivale a falta.'};
}

function guardarAsistenciaPeriodos_(body) {
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    if (!validarToken_(body.token,'admin')) return {ok:false,code:'SESSION',error:'Solo Administración puede cambiar el cierre de asistencia.'};
    const actual=obtenerAsistenciaPeriodos_(),cfg=body.periodos||{};
    const anio=Number(cfg.anio),estados=['abierto','cerrado','bloqueado'];
    if (!Number.isInteger(anio) || anio<2020 || anio>2100 || !cfg.bimestres ||
      ['I','II','III','IV'].some(function(b){return estados.indexOf(cfg.bimestres[b])<0;}))
      return {ok:false,code:'INVALID_PERIOD',error:'Año y estados de asistencia inválidos.'};
    if (Number(body.version) !== actual.ts)
      return {ok:false,code:'CONFLICT',error:'La configuración de asistencia cambió. Actualiza antes de guardar.',periodos:actual};
    // Un cierre no borra datos ni afecta al cierre de calificaciones.
    const ts=Math.max(Date.now(),actual.ts+1);
    const guardado={anio:anio,bimestres:{I:cfg.bimestres.I,II:cfg.bimestres.II,III:cfg.bimestres.III,IV:cfg.bimestres.IV}};
    asegurarConfig_().appendRow(['ASISTENCIA_PERIODOS',ts,JSON.stringify(guardado)]);
    SpreadsheetApp.flush();
    return {ok:true,periodos:Object.assign({},guardado,{ts:ts,configurada:true})};
  } finally {lock.releaseLock();}
}

function asegurarAip_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('AipPlan');
  if (!sh) {
    sh = ss.insertSheet('AipPlan');
    sh.appendRow(['clave', 'ts', 'json']);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function asegurarReg_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('RegistroNotas');
  if (!sh) {
    sh = ss.insertSheet('RegistroNotas');
    sh.appendRow(['clave', 'nivel', 'bimestre', 'grado', 'seccion', 'area', 'docente', 'ts', 'json']);
    sh.getRange(1, 1, 1, 9).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function asegurarTpl_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('SiagiePlantillas');
  if (!sh) {
    sh = ss.insertSheet('SiagiePlantillas');
    sh.appendRow(['clave', 'nivel', 'bimestre', 'grado', 'seccion', 'filename', 'fileId', 'ts']);
    sh.getRange(1, 1, 1, 8).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function carpetaTpl_() {
  const name = 'IE22375_SIAGIE_TPL';
  const it = DriveApp.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(name);
}
function claveTpl_(nivel, bim, grado, seccion) {
  return [String(nivel||'').toLowerCase(), String(bim||''), String(grado||''), String(seccion||'')].join('||');
}
function asegurarHoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(HOJA_AREAS);
  if (!sh) {
    sh = ss.insertSheet(HOJA_AREAS);
    sh.appendRow([
      'clave', 'nivel', 'bimestre', 'grado', 'seccion', 'area',
      'docente', 'totalEstudiantes', 'actualizado', 'json'
    ]);
    sh.getRange(1, 1, 1, 10).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function responder_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sesionLectura_(token, roles) {
  // La validación y la búsqueda del perfil comparten una sola lectura cacheada
  // de DOCENTE_ACCESOS durante esta solicitud.
  const sesion = validarToken_(token, null, false);
  if (!sesion || roles.indexOf(sesion.role) < 0) return null;
  if (sesion.role !== 'docente') return { sesion: sesion };
  const config = obtenerDocentesConfigLectura_();
  if (Number(sesion.permisosVersion) !== Number(config.ts)) return null;
  const user = normalizarUsuario_(sesion.user);
  const docente = config.docentes.find(function (item) {
    return user && normalizarUsuario_(item.user) === user;
  });
  if (!docente) return null;
  const mapa = docente.asignaciones;
  if (mapa != null && (typeof mapa !== 'object' || Array.isArray(mapa))) return null;
  return { sesion: sesion, docente: docente };
}

function puedeLeerContexto_(acceso, ctx) {
  if (acceso.sesion.role === 'admin') return true;
  const docente = acceso.docente;
  if (!docente || String(docente.nivel || '').toLowerCase() !== ctx.nivel ||
      !ctx.numero || !seccionEscritura_(ctx.seccion)) return false;
  if (ctx.nivel === 'primaria') {
    const aulas = asignacionesPrimaria_(docente)[ctx.area];
    return Array.isArray(aulas) && aulas.some(function(aula) { return aulaEscritura_(aula, ctx); });
  }
  if (ctx.nivel !== 'secundaria' || ctx.numero > 5) return false;
  const mapa = docente.asignaciones;
  if (mapa && Object.keys(mapa).length) {
    const aulas = Object.prototype.hasOwnProperty.call(mapa, ctx.area) ? mapa[ctx.area] : null;
    return Array.isArray(aulas) && aulas.some(function (aula) { return aulaEscritura_(aula, ctx); });
  }
  return Array.isArray(docente.areas) && docente.areas.indexOf(ctx.area) >= 0 &&
    Array.isArray(docente.aulas) && docente.aulas.some(function (aula) { return aulaEscritura_(aula, ctx); });
}

function docentesMatrizRuta_(body) {
  const acceso = sesionLectura_(body.token, ['admin', 'docente']);
  if (!acceso) return {ok: false, code: 'SESSION', error: 'Sesión inválida o sin autorización.'};
  const lista = acceso.docente ? [acceso.docente] : obtenerDocentesConfigLectura_().docentes;
  return {ok: true, docentes: lista.map(function(doc) {
    // Lista explícita de campos: nunca propagar pass, usuario u otras credenciales.
    const out = {nombre: String(doc.nombre || ''), nivel: String(doc.nivel || '').toLowerCase(),
      grados: Array.isArray(doc.grados) ? doc.grados.map(gradoEscritura_) : []};
    if (out.nivel === 'primaria') {
      out.asignaciones = asignacionesPrimaria_(doc);
    } else if (doc.asignaciones != null) {
      out.asignaciones = {};
      if (typeof doc.asignaciones === 'object' && !Array.isArray(doc.asignaciones)) {
        Object.keys(doc.asignaciones).forEach(function(area) {
          out.asignaciones[area] = Array.isArray(doc.asignaciones[area]) ? doc.asignaciones[area].map(String) : [];
        });
      }
    } else {
      out.areas = Array.isArray(doc.areas) ? doc.areas.map(String) : [];
      out.aulas = Array.isArray(doc.aulas) ? doc.aulas.map(String) : [];
    }
    return out;
  })};
}

function contextoFilaLectura_(row) {
  return {
    nivel: String(row[1] || '').toLowerCase(), bimestre: String(row[2] || ''),
    numero: gradoEscritura_(row[3]), seccion: String(row[4] || ''), area: String(row[5] || '')
  };
}

function coincideConsultaLectura_(p, ctx) {
  return (!p.nivel || String(p.nivel).toLowerCase() === ctx.nivel) &&
    (!(p.bimestre || p.bim) || String(p.bimestre || p.bim) === ctx.bimestre) &&
    (!p.grado || gradoEscritura_(p.grado) === ctx.numero) &&
    (!p.seccion || seccionEscritura_(p.seccion) === seccionEscritura_(ctx.seccion)) &&
    (!p.area || String(p.area) === ctx.area);
}

function puedeLeerAula_(acceso, ctx) {
  if (acceso.sesion.role === 'admin') return true;
  const docente = acceso.docente;
  const mapa = ctx.nivel === 'primaria' ? asignacionesPrimaria_(docente) : docente.asignaciones;
  const areas = mapa && Object.keys(mapa).length ? Object.keys(mapa) : (docente.areas || []);
  return Array.isArray(areas) && areas.some(function (area) {
    return puedeLeerContexto_(acceso, Object.assign({}, ctx, { area: area }));
  });
}

function payloadRegistroLectura_(payload, acceso, ctx) {
  if (acceso.sesion.role === 'admin') return payload;
  payload = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  // Los mapas internos también pueden contener datos de otros contextos (capsSel es global en el cliente).
  function mismoContexto(nivel, bim, grado, seccion, area) {
    return String(nivel).toLowerCase() === ctx.nivel && String(bim) === ctx.bimestre &&
      gradoEscritura_(grado) === ctx.numero && seccionEscritura_(seccion) === seccionEscritura_(ctx.seccion) &&
      (area == null || String(area) === ctx.area);
  }
  function mapaContexto(mapa, conArea, soloAula) {
    const out = {};
    if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return out;
    Object.keys(mapa).forEach(function (key) {
      const parts = key.split('||');
      if ((soloAula ? parts.length === 4 : parts.length > (conArea ? 5 : 4)) && mismoContexto(parts[0], parts[1], parts[2], parts[3], conArea ? parts[4] : null)) out[key] = mapa[key];
    });
    return out;
  }
  return {
    ts: payload.ts,
    sessions: Array.isArray(payload.sessions) ? payload.sessions.filter(function (s) {
      return s && mismoContexto(s.nivel, s.bim, s.grado, s.seccion, s.area);
    }) : [],
    grades: mapaContexto(payload.grades, true), finales: mapaContexto(payload.finales, true),
    ...(payload.calificarEstado ? {calificarEstado: mapaContexto(payload.calificarEstado, true)} : {}),
    concComp: mapaContexto(payload.concComp, true), competenciasEstado: mapaContexto(payload.competenciasEstado, true), modeloAcademico: payload.modeloAcademico,
    concArea: mapaContexto(payload.concArea, true), asistencia: mapaContexto(payload.asistencia, false),
    asisFechas: mapaContexto(payload.asisFechas, false, true), asisFechasEstado: mapaContexto(payload.asisFechasEstado, false),
    capsSel: mapaContexto(payload.capsSel, true), meta: payload.meta&&Object.prototype.hasOwnProperty.call(payload.meta,'academicHistory')?Object.assign({},payload.meta,{academicHistory:[]}):payload.meta||{}
  };
}


// Base privada: versiones inmutables y punteros ACTUAL/OFICIAL en el mismo Spreadsheet.
// El respaldo oficial apunta a la primera importación explícita de Admin, nunca al navegador.
function hojaEstudiantes_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('EstudiantesBase');
  if (!sh) {
    sh = ss.insertSheet('EstudiantesBase');
    sh.appendRow(['clave', 'version', 'json']);
    sh.getRange(1, 1, 1, 3).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function leerFilasEstudiantes_(sh) {
  const last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, 3).getValues();
}

function leerVersionEstudiantes_(sh, clave, filas) {
  // Las versiones/punteros se agregan, nunca se modifican: el número de filas
  // evita reutilizar un índice anterior incluso ante escrituras externas.
  const last = sh.getLastRow();
  const indexKey = ESTUDIANTES_CACHE_PREFIX + 'INDEX_' + clave + '_' + last;
  let rows = filas;
  let pointer = null;
  try { pointer = JSON.parse(CacheService.getScriptCache().get(indexKey) || 'null'); } catch (err) {}
  if (!Array.isArray(pointer)) pointer = null;
  if (!pointer) {
    rows = rows || leerFilasEstudiantes_(sh);
    rows.forEach(function(row) {
      if (String(row[0]) === String(clave)) pointer = row; // Legacy pointers remain readable.
      if (row[0] === 'ESTUDIANTES_COMMIT') {
        try {
          const m = JSON.parse(row[2]);
          if (!row[1] || m.schema !== 1 || !/^PADRON_(I|II|III|IV)$/.test(m.padron.clave) ||
              !m.base.version || !m.padron.version || m.base.version === m.padron.version ||
              !Number.isInteger(m.base.partes) || m.base.partes < 1 || !Number.isInteger(m.padron.partes) || m.padron.partes < 1) return;
          const chosen = clave === 'BASE_ACTUAL' ? m.base : clave === m.padron.clave ? m.padron : null;
          if (chosen) pointer = [clave, chosen.version, JSON.stringify({partes: chosen.partes, operacionConfirmada:String(row[1])})];
        } catch(err) { /* An incomplete/malformed commit is not confirmation. */ }
      }
    });
    if (pointer) cachePunteroEstudiantes_(sh, pointer, last);
    else {
      // Ausencia cacheada solo para esta instantánea; seed/import cambia last.
      try { CacheService.getScriptCache().put(indexKey, '[]', ESTUDIANTES_CACHE_TTL_SECONDS); } catch (err) {}
    }
  }
  if (!pointer || !pointer.length) return null;
  const version = String(pointer[1]);
  const operacionConfirmada = JSON.parse(pointer[2]).operacionConfirmada || '';
  // La versión forma parte de la clave: un puntero nuevo jamás puede resolver
  // a los datos reconstruidos de una versión anterior.
  const cacheKey = ESTUDIANTES_CACHE_PREFIX + 'CHUNKS_' + version;
  try {
    const cache = CacheService.getScriptCache();
    const meta = JSON.parse(cache.get(cacheKey) || 'null');
    if (meta && meta.version === version && Number.isInteger(meta.chunks) && meta.chunks > 0) {
      let rawCache = '';
      for (let i = 0; i < meta.chunks; i++) {
        const part = cache.get(cacheKey + '_' + i);
        if (part == null) throw new Error('Caché parcial.');
        rawCache += part;
      }
      const estudiantes = JSON.parse(rawCache);
      if (Array.isArray(estudiantes)) return {version: version, partes: meta.partes, estudiantes: estudiantes, operacionConfirmada:operacionConfirmada};
    }
  } catch (err) { /* Reconstruir desde Sheets si la caché no está disponible. */ }
  rows = rows || leerFilasEstudiantes_(sh);
  const manifest = JSON.parse(pointer[2]);
  if (!Number.isInteger(manifest.partes) || manifest.partes < 1) throw new Error('Base privada incompleta.');
  const chunks = {};
  rows.forEach(function(row) { if (String(row[1]) === version) chunks[row[0]] = row[2]; });
  let raw = '';
  for (let i = 0; i < manifest.partes; i++) {
    const chunk = chunks['DATOS_' + version + '_' + i];
    if (typeof chunk !== 'string') throw new Error('Base privada incompleta.');
    raw += chunk;
  }
  const estudiantes = JSON.parse(raw);
  if (!Array.isArray(estudiantes)) throw new Error('Base privada inválida.');
  const result = {version: version, partes: manifest.partes, estudiantes: estudiantes, operacionConfirmada:operacionConfirmada};
  try {
    const cache = CacheService.getScriptCache();
    // 20 000 unidades UTF-16 ocupan como máximo 80 KB UTF-8 (<100 KB/entrada).
    let count = 0;
    for (let i = 0; i < raw.length; i += 20000) cache.put(cacheKey + '_' + count++, raw.slice(i, i + 20000), ESTUDIANTES_CACHE_TTL_SECONDS);
    cache.put(cacheKey, JSON.stringify({version: version, partes: manifest.partes, chunks: count}), ESTUDIANTES_CACHE_TTL_SECONDS);
  } catch (err) { /* Evicción, límite total o fallo: reconstruir desde Sheets. */ }
  return result;
}

function cachePunteroEstudiantes_(sh, pointer, last) {
  try {
    CacheService.getScriptCache().put(ESTUDIANTES_CACHE_PREFIX + 'INDEX_' + pointer[0] + '_' + (last == null ? sh.getLastRow() : last), JSON.stringify(pointer), ESTUDIANTES_CACHE_TTL_SECONDS);
  } catch (err) { /* Sin índice disponible se consulta Sheets. */ }
}

function leerBaseEstudiantes_(sh, oficial, filas) {
  return leerVersionEstudiantes_(sh, oficial ? 'BASE_OFICIAL' : 'BASE_ACTUAL', filas);
}

function normalizarBimestrePadron_(value) {
  const bim = String(value || '').trim().toUpperCase();
  return /^(I|II|III|IV)$/.test(bim) ? bim : '';
}

function leerPadronEstudiantes_(sh, bimestre, filas) {
  const bim = normalizarBimestrePadron_(bimestre);
  return bim ? leerVersionEstudiantes_(sh, 'PADRON_' + bim, filas) : null;
}

function escribirVersionEstudiantes_(sh, estudiantes, claves) {
  const version = Utilities.getUuid();
  const raw = JSON.stringify(estudiantes);
  let partes = 0;
  for (let i = 0; i < raw.length; i += 30000) {
    sh.appendRow(['DATOS_' + version + '_' + partes++, version, raw.slice(i, i + 30000)]);
  }
  publicarVersionEstudiantes_(sh, {version: version, partes: partes}, claves);
  return {version: version, partes: partes, estudiantes: estudiantes};
}

function publicarVersionEstudiantes_(sh, base, claves) {
  const version = base.version, manifest = JSON.stringify({partes: base.partes});
  (claves || []).forEach(function(clave) {
    sh.appendRow([clave, version, manifest]);
  });
  SpreadsheetApp.flush();
  (claves || []).forEach(function(clave) { cachePunteroEstudiantes_(sh, [clave, version, manifest]); });
}

// Only the selected open academic roster is filtered; the private base remains complete.
function padronMatriculaVigente_(estudiantes) {
  const otros = Object.create(null);
  estudiantes.forEach(function(al) {
    const estado = String(al.estadoMatricula || '').trim().toUpperCase();
    if (estado !== 'DEFINITIVA' && estado !== 'TRASLADADO') otros[estado || 'SIN ESTADO'] = (otros[estado || 'SIN ESTADO'] || 0) + 1;
  });
  if (Object.keys(otros).length) throw new Error('Revisa los estados de matrícula antes de actualizar el padrón: ' + Object.keys(otros).map(function(k) { return k + ': ' + otros[k]; }).join(' · ') + '. No se realizó la actualización.');
  return estudiantes.filter(function(al) { return String(al.estadoMatricula).trim().toUpperCase() === 'DEFINITIVA'; });
}

// The single complete marker is the publication point; no individual pair pointer is written.
function confirmarParejaEstudiantes_(sh, base, padron, bim) {
  const operacion = Utilities.getUuid();
  const manifest = {schema:1,base:{version:base.version,partes:base.partes},padron:{clave:'PADRON_'+bim,version:padron.version,partes:padron.partes}};
  sh.appendRow(['ESTUDIANTES_COMMIT', operacion, JSON.stringify(manifest)]);
  SpreadsheetApp.flush();
  base.operacionConfirmada=operacion;padron.operacionConfirmada=operacion;
  return operacion;
}

function normalizarBaseEstudiantes_(body) {
  const db = body.base;
  if (!db || !db.primaria || !db.secundaria ||
      !Array.isArray(db.primaria.estudiantes) || !Array.isArray(db.secundaria.estudiantes)) {
    throw new Error('Importa una base con listas de Primaria y Secundaria.');
  }
  const out = [];
  ['primaria', 'secundaria'].forEach(function(nivel) {
    db[nivel].estudiantes.forEach(function(item) {
      if (!item || typeof item !== 'object') throw new Error('Alumno inválido.');
      const grado = gradoEscritura_(item.grado);
      const sec = seccionEscritura_(item.seccion);
      const nombre = String(item.nombre || '').trim();
      const orden = Number(item.orden) || 0;
      const idSiagie = String(item.idSiagie == null ? '' : item.idSiagie).trim();
      const codigoEstudiante = String(item.codigoEstudiante == null ? '' : item.codigoEstudiante).trim();
      const estadoMatricula = String(item.estadoMatricula == null ? '' : item.estadoMatricula).trim().toUpperCase();
      if (!grado || grado > (nivel === 'primaria' ? 6 : 5) || !sec || !nombre ||
          nombre.length > 250 || !Number.isInteger(orden) || orden < 0 ||
          idSiagie.length > 60 || codigoEstudiante.length > 60 || estadoMatricula.length > 40) throw new Error('Alumno inválido.');
      const limpio = {nivel: nivel, grado: grado, seccion: sec === 'ÚNICA' ? 'Única' : sec, orden: orden, nombre: nombre};
      if (idSiagie) limpio.idSiagie = idSiagie;
      if (codigoEstudiante) limpio.codigoEstudiante = codigoEstudiante;
      if (estadoMatricula) limpio.estadoMatricula = estadoMatricula;
      out.push(limpio);
    });
  });
  return out;
}

function respuestaEstudiantes_(base, acceso, meta) {
  const list = base ? base.estudiantes : [];
  const estudiantes = list.filter(function(al) {
    if (acceso.nivelFiltro && al.nivel !== acceso.nivelFiltro) return false;
    if (acceso.sesion.role === 'admin') return true;
    if (acceso.sesion.role === 'auxiliar') return autorizaNivelAuxiliar_(acceso.sesion,al.nivel);
    return puedeLeerAula_(acceso, {nivel: al.nivel, numero: gradoEscritura_(al.grado), seccion: al.seccion});
  }).map(function(al) {
    const out = {nivel: al.nivel, grado: al.grado, seccion: al.seccion, orden: al.orden, nombre: al.nombre};
    if (al.idSiagie) out.idSiagie = String(al.idSiagie);
    if (al.codigoEstudiante) out.codigoEstudiante = String(al.codigoEstudiante);
    if (al.estadoMatricula) out.estadoMatricula = String(al.estadoMatricula);
    return out;
  });
  meta = meta || {};
  return {
    ok: true, estudiantes: estudiantes, version: base ? base.version : '', inicializada: !!base,
    operacionConfirmada: base ? base.operacionConfirmada || '' : '',
    bimestre: meta.bimestre || '',
    padronInicializado: Object.prototype.hasOwnProperty.call(meta, 'padronInicializado') ? !!meta.padronInicializado : !!base,
    fuentePadron: meta.fuentePadron || ''
  };
}

function normalizarNombreIdentidad_(value) {
  return String(value || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
}

function enriquecerListaIdentidades_(estudiantes, body) {
  const nivel = String(body.nivel || '').toLowerCase();
  const grado = gradoEscritura_(body.grado);
  const seccion = seccionEscritura_(body.seccion);
  const identidades = Array.isArray(body.identidades) ? body.identidades : [];
  if ((nivel !== 'primaria' && nivel !== 'secundaria') || !grado || !seccion || !identidades.length || identidades.length > 100) {
    throw new Error('Identidades SIAGIE inválidas.');
  }
  const contexto = al => al.nivel === nivel && gradoEscritura_(al.grado) === grado && seccionEscritura_(al.seccion) === seccion;
  const inputs = identidades.map(function(it) {
    const hit = {nombre:normalizarNombreIdentidad_(it && it.nombre),idSiagie:String(it && it.idSiagie || '').trim(),codigoEstudiante:String(it && it.codigoEstudiante || '').trim()};
    if ((!hit.idSiagie && !hit.codigoEstudiante) || hit.idSiagie.length>60 || hit.codigoEstudiante.length>60) throw new Error('Identidades SIAGIE inválidas.');
    return hit;
  });
  const ids = new Set(), codes = new Set(), names = new Set();
  inputs.forEach(function(it) {
    if ((it.idSiagie && ids.has(it.idSiagie)) || (it.codigoEstudiante && codes.has(it.codigoEstudiante)) || (it.nombre && names.has(it.nombre))) throw new Error('Identidades duplicadas o ambiguas. Revisa la matriz SIAGIE.');
    if(it.idSiagie) ids.add(it.idSiagie); if(it.codigoEstudiante) codes.add(it.codigoEstudiante); if(it.nombre) names.add(it.nombre);
  });
  const cambios = new Map();
  inputs.forEach(function(hit) {
    let candidatos = estudiantes.filter(al => contexto(al) && ((hit.idSiagie && al.idSiagie === hit.idSiagie) || (hit.codigoEstudiante && al.codigoEstudiante === hit.codigoEstudiante)));
    if(!candidatos.length && hit.nombre) candidatos = estudiantes.filter(al => contexto(al) && normalizarNombreIdentidad_(al.nombre) === hit.nombre);
    if(candidatos.length>1) throw new Error('Homónimos o identidades ambiguas. Revisa la matriz SIAGIE.');
    if(!candidatos.length) return;
    const al=candidatos[0];
    if(cambios.has(al) || (al.idSiagie && hit.idSiagie && al.idSiagie!==hit.idSiagie) || (al.codigoEstudiante && hit.codigoEstudiante && al.codigoEstudiante!==hit.codigoEstudiante) ||
       estudiantes.some(other => other!==al && ((hit.idSiagie && other.idSiagie===hit.idSiagie) || (hit.codigoEstudiante && other.codigoEstudiante===hit.codigoEstudiante)))) throw new Error('Identidad en conflicto o duplicada. Revisa la matriz SIAGIE.');
    cambios.set(al,hit);
  });
  let enriquecidos = 0;
  const out = estudiantes.map(function(al) {
    const hit=cambios.get(al);if(!hit)return al;
    const nuevo=Object.assign({},al);
    if(hit.idSiagie)nuevo.idSiagie=hit.idSiagie;
    if(hit.codigoEstudiante)nuevo.codigoEstudiante=hit.codigoEstudiante;
    if(nuevo.idSiagie!==al.idSiagie || nuevo.codigoEstudiante!==al.codigoEstudiante)enriquecidos++;
    return nuevo;
  });
  return {estudiantes: out, enriquecidos: enriquecidos};
}

function estudiantesRuta_(body) {
  const inicio = Date.now();
  const action = String(body.action).toLowerCase();
  const lectura = action === 'loadstudents';
  const acceso = sesionLectura_(body.token, lectura ? ['admin', 'auxiliar', 'docente'] : ['admin']);
  const authMs = Date.now() - inicio;
  if (!acceso) return {ok: false, code: 'SESSION', error: 'Sesión inválida o sin autorización para estudiantes.'};
  if (lectura && acceso.sesion.role !== 'docente') {
    if (body.nivel && (['primaria','secundaria'].indexOf(body.nivel) < 0 || !autorizaNivelAuxiliar_(acceso.sesion,body.nivel))) return {ok:false,error:'Nivel no autorizado.'};
    acceso.nivelFiltro = body.nivel || '';
  }
  // loadstudents es estrictamente de lectura y no espera el lock global.
  if (lectura) {
    const shLectura = hojaEstudiantes_();
    const bimLectura = normalizarBimestrePadron_(body.bimestre);
    const padronLectura = bimLectura ? leerPadronEstudiantes_(shLectura, bimLectura) : null;
    const baseLectura = padronLectura || leerBaseEstudiantes_(shLectura, false);
    const respuesta = respuestaEstudiantes_(baseLectura, acceso, bimLectura ? {
      bimestre: bimLectura, padronInicializado: !!padronLectura,
      fuentePadron: padronLectura ? 'bimestre' : 'actual'
    } : {padronInicializado: true, fuentePadron: 'actual'});
    // Diagnóstico agregado, sin identidades, credenciales ni tokens.
    const totalMs = Date.now() - inicio;
    respuesta.timing = {authMs: authMs, studentsMs: totalMs - authMs, totalMs: totalMs};
    return respuesta;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const sh = hojaEstudiantes_();
    const actual = leerBaseEstudiantes_(sh, false);

    if (String(body.version == null ? '' : body.version) !== (actual ? actual.version : '')) {
      return {ok: false, code: 'CONFLICT', error: 'La base cambió en otro dispositivo. Recarga antes de guardar.'};
    }

    if (action === 'enrichstudents') {
      if (!actual) throw new Error('Primero importa e inicializa la base oficial privada.');
      const bim = normalizarBimestrePadron_(body.bimestre);
      if (!bim) throw new Error('Selecciona un bimestre válido.');
      const padron = leerPadronEstudiantes_(sh, bim);
      if (padron && !bimestreAbierto_(bim)) return {ok:false,code:'PERIOD_CLOSED',error:'El padrón del bimestre '+bim+' está cerrado/bloqueado. No se asociaron identidades en base ni padrón.'};
      // Validate both lists before any write, including ambiguous names and ID conflicts.
      const cur = enriquecerListaIdentidades_(actual.estudiantes, body);
      const enrPadron = padron ? enriquecerListaIdentidades_(padron.estudiantes, body) : null;
      const padronCount = enrPadron ? enrPadron.enriquecidos : 0;
      let nuevaActual=actual,nuevoPadron=padron;
      try {
        if(padron && (cur.enriquecidos || padronCount)) {
          nuevaActual=escribirVersionEstudiantes_(sh,cur.estudiantes,[]);
          nuevoPadron=escribirVersionEstudiantes_(sh,enrPadron.estudiantes,[]);
          confirmarParejaEstudiantes_(sh,nuevaActual,nuevoPadron,bim);
        } else if(cur.enriquecidos) nuevaActual=escribirVersionEstudiantes_(sh,cur.estudiantes,['BASE_ACTUAL']);
      } catch(err) { return {ok:false,code:'SYNC_UNCONFIRMED',error:'Asociación no confirmada. Consulta base y padrón en servidor antes de volver a operar.'}; }
      const resp = respuestaEstudiantes_(nuevaActual, acceso, {fuentePadron:'actual'});
      if(nuevoPadron)resp.padron=respuestaEstudiantes_(nuevoPadron,acceso,{bimestre:bim,padronInicializado:true,fuentePadron:'bimestre'});
      resp.enriquecidosBase = cur.enriquecidos;
      resp.enriquecidosPadron = padronCount;
      return resp;
    }

    if (action === 'seedstudentsroster') {
      if (!actual) throw new Error('Primero importa e inicializa la base oficial privada.');
      const bim = normalizarBimestrePadron_(body.bimestre);
      if (!bim) throw new Error('Selecciona un bimestre válido.');
      const existente = leerPadronEstudiantes_(sh, bim);
      if (existente) return respuestaEstudiantes_(existente, acceso, {
        bimestre: bim, padronInicializado: true, fuentePadron: 'bimestre'
      });
      if (!bimestreAbierto_(bim)) return {ok: false, code: 'PERIOD_CLOSED', error: 'El bimestre ' + bim + ' no está abierto. Su padrón no se modificará.'};
      const nuevoPadron = escribirVersionEstudiantes_(sh, padronMatriculaVigente_(actual.estudiantes), ['PADRON_' + bim]);
      return respuestaEstudiantes_(nuevoPadron, acceso, {
        bimestre: bim, padronInicializado: true, fuentePadron: 'bimestre'
      });
    }

    if (action === 'syncstudents') {
      if (!actual) throw new Error('Primero importa e inicializa la base oficial privada.');
      const bim = normalizarBimestrePadron_(body.bimestre);
      if (!bim) throw new Error('Selecciona un bimestre válido.');
      if (!bimestreAbierto_(bim)) {
        return {ok: false, code: 'PERIOD_CLOSED', error: 'El bimestre ' + bim + ' no está abierto. Su padrón no se modificará.'};
      }
      const estudiantes = normalizarBaseEstudiantes_(body);
      if (!estudiantes.length) throw new Error('La actualización SIAGIE no puede dejar la base vacía.');
      const vigentes = padronMatriculaVigente_(estudiantes);
      // Prepare both immutable data versions before publishing either pointer.
      try {
        const nueva = escribirVersionEstudiantes_(sh, estudiantes, []);
        const padron = escribirVersionEstudiantes_(sh, vigentes, []);
        confirmarParejaEstudiantes_(sh, nueva, padron, bim);
        const respuesta = respuestaEstudiantes_(nueva, acceso, {fuentePadron: 'actual'});
        respuesta.padron = respuestaEstudiantes_(padron, acceso, {bimestre: bim, padronInicializado: true, fuentePadron: 'bimestre'});
        return respuesta;
      } catch(err) { return {ok:false, code:'SYNC_UNCONFIRMED', error:'No se confirmó la actualización SIAGIE. Consulta la base y el padrón en servidor antes de volver a operar; la confirmación pudo persistir aunque se interrumpiera la respuesta.'}; }
    }

    if (action === 'restorestudents') {
      const respaldo = leerBaseEstudiantes_(sh, true);
      if (!respaldo) throw new Error('Todavía no existe un respaldo oficial privado.');
      body.base = {
        primaria: {estudiantes: respaldo.estudiantes.filter(function(a) { return a.nivel === 'primaria'; })},
        secundaria: {estudiantes: respaldo.estudiantes.filter(function(a) { return a.nivel === 'secundaria'; })}
      };
    } else if (action === 'initstudents') {
      if (actual || leerBaseEstudiantes_(sh, true)) throw new Error('La base oficial ya está inicializada.');
    } else if (!actual) {
      throw new Error('Primero importa e inicializa la base oficial privada.');
    }

    const estudiantes = normalizarBaseEstudiantes_(body);
    if (action === 'initstudents' && !estudiantes.length) throw new Error('La base oficial inicial no puede estar vacía.');
    const claves = action === 'initstudents' ? ['BASE_OFICIAL', 'BASE_ACTUAL'] : ['BASE_ACTUAL'];
    const nueva = escribirVersionEstudiantes_(sh, estudiantes, claves);
    return respuestaEstudiantes_(nueva, acceso, {padronInicializado: true, fuentePadron: 'actual'});
  } finally { lock.releaseLock(); }
}

function tutorAulas_(doc) {
  if (String(doc.nivel).toLowerCase() !== 'secundaria' || doc.activo === false || !Array.isArray(doc.tutorAulas)) return [];
  return [...new Set(doc.tutorAulas.map(function(a) {
    const p=String(a).split('|'), g=gradoEscritura_(p[0]), s=seccionEscritura_(p[1]);
    return p.length===2 && g>=1 && g<=5 && s ? g+'|'+s : '';
  }).filter(Boolean))];
}
// Asignación transversal independiente de tutoría y del año; siempre acotada al permiso académico.
function aportesTransversales_(doc) {
  const out={},map=doc&&doc.aportesTransversales;
  if(!doc||doc.activo===false||doc.nivel!=='secundaria'||!map||typeof map!=='object'||Array.isArray(map))return out;
  Object.keys(map).forEach(area=>{
    if(!Object.prototype.hasOwnProperty.call(registroAcademico_().catalog.secundaria,area)||!Array.isArray(map[area]))return;
    const aulas=[...new Set(map[area].map(a=>{const p=String(a).split('|');return p.length===2?gradoEscritura_(p[0])+'|'+seccionEscritura_(p[1]):'';}))].filter(a=>{
      const p=a.split('|'),ctx={nivel:'secundaria',numero:Number(p[0]),grado:Number(p[0]),seccion:p[1],area};
      return ctx.numero>=1&&ctx.numero<=5&&ctx.seccion&&puedeLeerContexto_({sesion:{role:'docente'},docente:doc},ctx);
    });
    if(aulas.length)out[area]=aulas;
  });return out;
}
function aporteTransversalAsignado_(doc,ctx) { return (aportesTransversales_(doc)[ctx.area]||[]).includes(gradoEscritura_(ctx.grado||ctx.numero)+'|'+seccionEscritura_(ctx.seccion)); }
function validarAsignacionesTransversales_(list) {
  return list.every(doc=>{
    const raw=doc.aportesTransversales;if(raw===undefined)return true;
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
    const valid=aportesTransversales_(Object.assign({},doc,{activo:true}));
    return Object.keys(raw).every(area=>Array.isArray(raw[area])&&raw[area].every(a=>(valid[area]||[]).includes(String(a))));
  });
}
function validarTutores_(list) {
  const duenos={};
  for (const doc of list) for (const aula of tutorAulas_(doc)) {
    if (duenos[aula]) return false;
    duenos[aula]=true;
  }
  return true;
}
// Envío oficial integral: el padrón privado, nunca el listado del cliente, decide a quién evaluar.
function validarRegistroIntegral_(payload, ctx, identidad) {
  const c={nivel:ctx.nivel,bim:ctx.bimestre,grado:ctx.grado,seccion:ctx.seccion,area:ctx.area};
  const model=registroAcademico_(), comps=(model.catalog[c.nivel]||{})[c.area]||[];
  if(!comps.length)throw Error('Área académica no reconocida para el envío integral.');
  const sh=hojaEstudiantes_(),padron=leerPadronEstudiantes_(sh,c.bim),base=padron||leerBaseEstudiantes_(sh,false);
  if(identidad)identidad.roster=padron;
  if(!base)throw Error('Padrón privado no inicializado. No se puede verificar el envío integral.');
  const alumnos=base.estudiantes.filter(a=>a.nivel===c.nivel&&gradoEscritura_(a.grado)===gradoEscritura_(c.grado)&&seccionEscritura_(a.seccion)===seccionEscritura_(c.seccion));
  if(!alumnos.length)throw Error('El padrón no contiene estudiantes para este contexto.');
  if(new Set(alumnos.map(transversalIdentidad_)).size!==alumnos.length)throw Error('Identidad ambigua en el padrón.');
  const aliases=payload.meta&&payload.meta.studentAliases||{},ev=registroEvaluacion_();
  function leer(map,prefix,al) {
    const ids=[transversalIdentidad_(al)];
    if(al.codigoEstudiante)ids.push('cod:'+encodeURIComponent(String(al.codigoEstudiante).trim()));
    const norm=n=>normalizarNombreIdentidad_(String(n||'').replace(/,/g,' '));
    ids.push('nom:'+encodeURIComponent(norm(al.nombre)));
    const nombres=new Set([norm(al.nombre)]);
    ids.forEach(id=>(Array.isArray(aliases[id])?aliases[id]:[]).forEach(n=>nombres.add(norm(n))));
    const otroDueno=Object.entries(aliases).some(([id,lista])=>/^(id:|cod:)/.test(id)&&!ids.includes(id)&&Array.isArray(lista)&&lista.some(n=>nombres.has(norm(n))));
    const nombreSeguro=!otroDueno&&alumnos.filter(a=>nombres.has(norm(a.nombre))).length===1;
    map=map||{};
    for(const id of [...new Set(ids)]) {
      if(!nombreSeguro&&id.startsWith('nom:'))continue;
      if(Object.prototype.hasOwnProperty.call(map,prefix+id)){const v=map[prefix+id];return v&&!v.borrado?v:null;}
    }
    if(!nombreSeguro)return null;
    const keys=Object.keys(map).filter(k=>k.startsWith(prefix)&&!/^(id:|cod:|nom:)/.test(k.slice(prefix.length))&&nombres.has(norm(k.slice(prefix.length))));
    const v=keys.length===1?map[keys[0]]:null;return v&&!v.borrado?v:null;
  }
  function numero(v) {
    if(!v)return null;
    if(v.nota20!==''&&v.nota20!=null){const n=Number(v.nota20);if(!Number.isFinite(n)||n<0||n>20)throw Error('Nota académica inválida.');return n;}
    const n=ev.letterToNum(v.nivel);if(n==='')throw Error('Resultado académico inválido.');return n;
  }
  for(const comp of comps)if(model.worked(payload,c,comp))for(const al of alumnos) {
    const prefix=model.prefix(c)+comp+'||',directo=leer(payload.finales,prefix,al);
    let letra='';
    if(directo&&(directo.nivel||directo.nota20!==''&&directo.nota20!=null)){const n=numero(directo);letra=directo.nivel||ev.numToLetter(n);if(!['AD','A','B','C'].includes(letra))throw Error('Resultado académico inválido.');}
    else {
      const nums=[];
      for(const s of payload.sessions||[])if(s.nivel===c.nivel&&s.bim===c.bim&&String(s.grado)===String(c.grado)&&s.seccion===c.seccion&&s.area===c.area&&s.comp===comp){
        const v=leer(payload.grades,prefix+s.capacidad+'||'+s.fecha+'||',al);if(v&&(v.nivel||v.nota20!==''&&v.nota20!=null))nums.push(numero(v));
      }
      const promedio=ev.promedioNums(nums);if(promedio!==null)letra=ev.numToLetter(promedio);
    }
    if(!letra)throw Error('Envío integral incompleto: falta resultado por competencia trabajada.');
    const conclusion=leer(payload.concComp,prefix,al);
    if(model.requiresConclusion(c.nivel,letra)&&!(conclusion&&typeof conclusion.texto==='string'&&conclusion.texto.trim()))throw Error('Envío integral incompleto: la competencia requiere su conclusión específica (Primaria B/C; Secundaria C).');
  }
}
function registroEvaluacion_() {
  function numToLetter(n) { n=Number(n);if(isNaN(n)||n<0||n>20)return '';return n>=18?'AD':n>=14?'A':n>=11?'B':'C'; }
  function letterToNum(L) { return ({AD:19,A:15,B:12,C:8})[L] ?? ''; }
  function promedioNums(arr) { const v=arr.filter(x=>x!==''&&x!=null&&!isNaN(Number(x))).map(Number);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null; }
  function valor(raw) {
    if(!raw||!['letra','num'].includes(raw.modo))return null;
    if(raw.modo==='letra')return ['AD','A','B','C'].includes(raw.valor)?{modo:'letra',valor:raw.valor,nivel:raw.valor}:null;
    if(raw.valor===''||raw.valor==null||(typeof raw.valor!=='number'&&typeof raw.valor!=='string'))return null;
    const entrada=Number(raw.valor);if(!Number.isFinite(entrada)||entrada<0||entrada>20)return null;
    const n=Math.round(entrada);return {modo:'num',valor:n,nota20:n,nivel:numToLetter(n)};
  }
  const COMP={tic:'Se desenvuelve en los entornos virtuales generados por las TIC',autonomia:'Gestiona su aprendizaje de manera autónoma'};
  const CAPS={tic:['Personaliza entornos virtuales','Gestiona información del entorno virtual','Interactúa en entornos virtuales','Crea objetos virtuales en diversos formatos'],autonomia:['Define metas de aprendizaje','Organiza acciones estratégicas para alcanzar sus metas de aprendizaje','Monitorea y ajusta su desempeño durante el proceso de aprendizaje']};
  function sessionKey(s) { return JSON.stringify([s.fecha,s.comp,s.capacidad]); }
  function resultados(evidencia,ids) {
    const valores={},estadisticas={};
    ids.forEach(id=>{valores[id]={};estadisticas[id]={};Object.keys(COMP).forEach(comp=>{
      const nums=[],caps=new Set();let evidencias=0;
      (evidencia.sessions||[]).filter(s=>s.comp===comp).forEach(s=>{
        const g=((evidencia.grades||{})[sessionKey(s)]||{})[id];if(!g)return;
        const n=g.nota20!=null&&g.nota20!==''?Number(g.nota20):letterToNum(g.nivel);
        if(n!==''&&Number.isFinite(n)){nums.push(n);caps.add(s.capacidad);evidencias++;}
      });
      const promedio=promedioNums(nums);
      if(promedio!=null)valores[id][comp]={modo:'num',valor:promedio,nota20:promedio,nivel:numToLetter(promedio)};
      estadisticas[id][comp]={evidencias,capacidades:[...caps],totalCapacidades:CAPS[comp].length};
    });});
    return {valores,estadisticas};
  }
  return {numToLetter,letterToNum,promedioNums,valor,COMP,CAPS,sessionKey,resultados};
}
function transversalValor_(raw) { return registroEvaluacion_().valor(raw); }
function transversalEvidencia_(raw,ctx,acceso,ids,ts,previo) {
  const core=registroEvaluacion_(),academic=registroAcademico_(),obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(!obj(raw)||raw.schema!==1||!Array.isArray(raw.sessions)||!obj(raw.grades))throw new Error('Guarda sesiones y capacidades, no una valoración directa.');
  const sessions=[],grades={},seen=new Set(),anteriores=previo&&previo.evidencia;
  raw.sessions.forEach(s=>{
    if(!obj(s)||!Object.prototype.hasOwnProperty.call(core.CAPS,s.comp)||!core.CAPS[s.comp].includes(s.capacidad))throw new Error('Competencia o capacidad no autorizada.');
    const fecha=String(s.fecha||''),p=fecha.split('-').map(Number),dias=[31,p[0]%4===0&&(p[0]%100!==0||p[0]%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
    if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||p[0]<1||p[1]<1||p[1]>12||p[2]<1||p[2]>dias[p[1]-1])throw new Error('Fecha de sesión inválida.');
    const id=core.sessionKey(s);if(seen.has(id))throw new Error('La capacidad ya está en esa sesión/fecha.');seen.add(id);
    const old=anteriores&&(anteriores.sessions||[]).find(x=>core.sessionKey(x)===id);
    const unidad=academic.unit(s.unidad,ctx.bimestre);
    sessions.push({...((unidad===null)?{}:{unidad}),id,fecha,comp:s.comp,capacidad:s.capacidad,nivel:'secundaria',bimestre:ctx.bimestre,grado:ctx.numero,seccion:ctx.seccion,area:ctx.area,user:normalizarUsuario_(acceso.sesion.user),docente:old?old.docente:(acceso.docente.nombre||acceso.sesion.user),ts:old?old.ts:ts});
  });
  Object.keys(raw.grades).forEach(key=>{
    if(!seen.has(key)||!obj(raw.grades[key]))throw new Error('Calificación sin sesión/capacidad válida.');grades[key]={};
    Object.keys(raw.grades[key]).forEach(id=>{
      if(!ids.has(id))throw new Error('Estudiante ajeno al padrón del aula.');const v=core.valor(raw.grades[key][id]);if(!v)throw new Error('Calificación inválida.');
      const old=anteriores&&((anteriores.grades||{})[key]||{})[id];grades[key][id]=Object.assign({},v,{ts:old&&old.modo===v.modo&&old.valor===v.valor?old.ts:ts});
    });
  });
  const directos={},input=raw.directos===undefined?(anteriores&&anteriores.directos||{}):raw.directos;
  if(!obj(input))throw new Error('Valoraciones directas inválidas.');
  Object.keys(input).forEach(id=>{
    if(!ids.has(id)||!obj(input[id]))throw new Error('Estudiante o valoración directa no autorizados.');
    directos[id]={};Object.keys(input[id]).forEach(comp=>{
      if(!Object.prototype.hasOwnProperty.call(core.COMP,comp))throw new Error('Competencia directa no autorizada.');
      const v=core.valor(input[id][comp]);if(!v)throw new Error('Valoración directa inválida.');directos[id][comp]=v;
    });
  });
  const conclusiones={},textos=raw.conclusiones===undefined?(anteriores&&anteriores.conclusiones||{}):raw.conclusiones;
  if(!obj(textos))throw new Error('Conclusiones descriptivas inválidas.');
  Object.keys(textos).forEach(id=>{
    if(!ids.has(id)||!obj(textos[id]))throw new Error('Estudiante o conclusión no autorizados.');
    Object.keys(textos[id]).forEach(comp=>{
      if(!Object.prototype.hasOwnProperty.call(core.COMP,comp)||typeof textos[id][comp]!=='string')throw new Error('Competencia o texto de conclusión inválidos.');
      const texto=textos[id][comp].replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
      if(texto.length>2000)throw new Error('Conclusión descriptiva demasiado extensa.');
      if(texto){conclusiones[id]=conclusiones[id]||{};conclusiones[id][comp]=texto;}
    });
  });
  const evidencia={schema:1,sessions,grades,directos,conclusiones};evidencia.finales=core.resultados(evidencia,[...ids]).valores;return evidencia;
}
function transversalIdentidad_(al) {
  return String(al.idSiagie||'').trim() ? 'id:'+encodeURIComponent(String(al.idSiagie).trim()) : String(al.codigoEstudiante||'').trim() ? 'cod:'+encodeURIComponent(String(al.codigoEstudiante).trim()) : 'nom:'+encodeURIComponent(normalizarNombreIdentidad_(String(al.nombre||'').replace(/,/g,' ')));
}
function transversalFilas_(nombre) {
  const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if(!sh||sh.getLastRow()<2)return [];
  const col=nombre==='TransversalesAportes'?8:6,rows=sh.getRange(2,1,sh.getLastRow()-1,col+1).getValues(),parts=new Map();
  rows.forEach(row=>{const raw=JSON.parse(row[col]);if(raw._ieTransversalParte===1)parts.set(String(row[0]),raw.data);});
  return rows.filter(row=>JSON.parse(row[col])._ieTransversalParte!==1).map(row=>{
    const raw=JSON.parse(row[col]);if(raw._ieTransversalBloque!==1)return row;
    const joined=[];for(let i=0;i<raw.partes;i++){const key=String(row[0])+'||@parte||'+row[col-1]+'||'+i;if(!parts.has(key))throw new Error('Bloque transversal incompleto. No se puede confirmar ni exportar.');joined.push(parts.get(key));}
    const out=row.slice();out[col]=joined.join('');return out;
  });
}
function transversalAppend_(nombre,row) {
  const ss=SpreadsheetApp.getActiveSpreadsheet();let sh=ss.getSheetByName(nombre);
  if(!sh){sh=ss.insertSheet(nombre);sh.appendRow(nombre==='TransversalesAportes'?['clave','bimestre','grado','seccion','areaOrigen','docente','user','ts','json']:['clave','bimestre','grado','seccion','versionAportes','ts','json']);}
  const col=nombre==='TransversalesAportes'?8:6,raw=String(row[col]);
  if(raw.length<=45000){sh.appendRow(row);return;}
  const n=Math.ceil(raw.length/7000);
  for(let i=0;i<n;i++){const part=row.slice();part[0]=String(row[0])+'||@parte||'+row[col-1]+'||'+i;part[col]=JSON.stringify({_ieTransversalParte:1,data:raw.slice(i*7000,(i+1)*7000)});sh.appendRow(part);}
  // Las partes deben estar visibles antes del marcador final; los fragmentos sin marcador nunca son una versión.
  SpreadsheetApp.flush();const commit=row.slice();commit[col]=JSON.stringify({_ieTransversalBloque:1,partes:n});sh.appendRow(commit);
}
function transversalContexto_(body) {
  const g=gradoEscritura_(body.grado), s=seccionEscritura_(body.seccion), b=String(body.bimestre||'');
  return g>=1 && g<=5 && s && ['I','II','III','IV'].includes(b) && (!body.nivel || body.nivel==='secundaria') ? {nivel:'secundaria',numero:g,grado:g,seccion:s,bimestre:b,area:String(body.area||'')} : null;
}
function transversalTutor_(acceso,ctx) { return acceso.docente && tutorAulas_(acceso.docente).includes(ctx.numero+'|'+ctx.seccion); }
function transversalAcad_(acceso,ctx) { return acceso.sesion.role==='docente' && aporteTransversalAsignado_(acceso.docente,ctx) && puedeLeerContexto_(acceso,ctx); }
function transversalDatos_(ctx,config) {
  const sh=hojaEstudiantes_(), padron=leerPadronEstudiantes_(sh,ctx.bimestre)||leerBaseEstudiantes_(sh,false);
  if (!padron) throw new Error('Base privada no inicializada.');
  const estudiantes=padron.estudiantes.filter(a=>a.nivel==='secundaria' && gradoEscritura_(a.grado)===ctx.numero && seccionEscritura_(a.seccion)===ctx.seccion).map(a=>{
    const out={id:transversalIdentidad_(a),nombre:a.nombre,orden:a.orden};if(a.idSiagie)out.idSiagie=a.idSiagie;if(a.codigoEstudiante)out.codigoEstudiante=a.codigoEstudiante;return out;
  });
  if (new Set(estudiantes.map(a=>a.id)).size!==estudiantes.length) throw new Error('Identidad ambigua: revise el padrón antes de evaluar.');
  const clave=['secundaria',ctx.bimestre,ctx.numero,ctx.seccion].join('||'), actuales={}, areas=new Set(),asignaciones=[],tutores=[],responsables={};
  const aula=ctx.numero+'|'+ctx.seccion;
  config.docentes.forEach(doc=>{
    if (doc.nivel!=='secundaria') return;
    if(tutorAulas_(doc).includes(aula))tutores.push(normalizarUsuario_(doc.user));
    const mapa=aportesTransversales_(doc), lista=Object.keys(mapa);
    lista.filter(a=>a!=='Competencias Transversales').forEach(area=>{
      if(aporteTransversalAsignado_(doc,Object.assign({},ctx,{area}))){areas.add(area);responsables[area]=responsables[area]||[];responsables[area].push({user:normalizarUsuario_(doc.user),nombre:doc.nombre||doc.user});asignaciones.push(JSON.stringify([area,normalizarUsuario_(doc.user),aula]));}
    });
  });
  // Solo relaciones académicas de esta aula: el orden, nombres y contraseñas no son versiones académicas.
  const configAula=JSON.stringify([clave,[...new Set(asignaciones)].sort(),[...new Set(tutores)].sort()]);
  const fingerprint=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,configAula,Utilities.Charset.UTF_8)).replace(/=+$/,'');
  let version=0;
  transversalFilas_('TransversalesAportes').forEach(row=>{
    if (String(row[1])!==ctx.bimestre || gradoEscritura_(row[2])!==ctx.numero || seccionEscritura_(row[3])!==ctx.seccion) return;
    const ts=Number(row[7])||0;
    if (!actuales[row[0]] || ts>actuales[row[0]].ts){const payload=JSON.parse(row[8]);actuales[row[0]]={area:String(row[4]),docente:String(row[5]),user:String(row[6]),ts,version:ts,evidencia:payload.schema===1?payload:null,legacyValores:payload.schema===1?null:payload,valores:{}};}
  });
  const aportes=Object.values(actuales).filter(a=>{
    const doc=config.docentes.find(d=>normalizarUsuario_(d.user)===normalizarUsuario_(a.user));
    return doc && aporteTransversalAsignado_(doc,Object.assign({},ctx,{area:a.area}));
  });
  aportes.forEach(a=>{version=Math.max(version,a.ts);});
  // Identidad vigente por ID/código; nombres solo sin homónimos. No reescribir filas originales.
  const alias={};estudiantes.forEach(al=>{
    const keys=[al.id];if(al.codigoEstudiante)keys.push('cod:'+encodeURIComponent(String(al.codigoEstudiante).trim()));
    if(estudiantes.filter(x=>transversalIdentidad_({nombre:x.nombre})===transversalIdentidad_({nombre:al.nombre})).length===1)keys.push(transversalIdentidad_({nombre:al.nombre}));alias[al.id]=keys;
  });
  aportes.forEach(a=>{
    if(!a.evidencia)return;const grades={};
    Object.keys(a.evidencia.grades||{}).forEach(key=>{grades[key]={};estudiantes.forEach(al=>{const source=a.evidencia.grades[key],id=alias[al.id].find(k=>Object.prototype.hasOwnProperty.call(source,k));if(id)grades[key][al.id]=source[id];});});
    a.evidencia.grades=grades;const result=registroEvaluacion_().resultados(a.evidencia,estudiantes.map(a=>a.id));
    const directos={};estudiantes.forEach(al=>{const source=a.evidencia.directos||{},id=alias[al.id].find(k=>Object.prototype.hasOwnProperty.call(source,k));if(id)directos[al.id]=source[id];});
    const conclusiones={};estudiantes.forEach(al=>{const source=a.evidencia.conclusiones||{},id=alias[al.id].find(k=>Object.prototype.hasOwnProperty.call(source,k));if(id)conclusiones[al.id]=source[id];});
    a.evidencia.conclusiones=conclusiones;a.evidencia.directos=directos;a.calculados=result.valores;a.origenes={};a.valores=JSON.parse(JSON.stringify(result.valores));
    estudiantes.forEach(al=>{a.origenes[al.id]={};['tic','autonomia'].forEach(comp=>{
      const directo=registroEvaluacion_().valor((directos[al.id]||{})[comp]);
      if(directo)a.valores[al.id][comp]=directo;
      if(a.valores[al.id][comp])a.origenes[al.id][comp]=directo?'directo':'evidencias';
    });});
    a.estadisticas=result.estadisticas;a.evidencia.finales=result.valores;
  });
  let consolidado={version:0,finales:{},revisado:null};
  transversalFilas_('TransversalesConsolidado').forEach(row=>{if(String(row[0])===clave && Number(row[5])>consolidado.version){const raw=JSON.parse(row[6]);consolidado={version:Number(row[5]),finales:raw.schema===3&&raw.flujo==='tutor'?raw.finales:{},revisado:null,historico:raw.schema===3?undefined:raw};}});
  let procesado=null;transversalFilas_('TransversalesProcesado').forEach(row=>{if(String(row[0])===clave&&(!procesado||Number(row[5])>procesado.version))procesado=Object.assign({},JSON.parse(row[6]),{version:Number(row[5])});});
  const politica=Object.assign({},politicaTransversal_(),{aportesObligatorios:areas.size>0});
  return {clave,estudiantes,areas:[...areas].sort(),responsables,tutores:config.docentes.filter(d=>tutores.includes(normalizarUsuario_(d.user))).map(d=>({user:normalizarUsuario_(d.user),nombre:d.nombre||d.user})),aportes,consolidado,procesado,politica,versionTs:version,versionAportes:'evidencias-tutor-v3:'+fingerprint+':'+version+':'+padron.version+':'+politica.anio};
}
function transversalResumen_(datos,id,comp) {
  const porArea={},pendientes=[];datos.aportes.forEach(a=>{const v=(a.valores[id]||{})[comp];if(v&&v.nivel==='C'&&!(((a.evidencia||{}).conclusiones||{})[id]||{})[comp]){pendientes.push(a.area);return;}if(v && (!porArea[a.area]||a.ts>porArea[a.area].ts))porArea[a.area]={area:a.area,docente:a.docente,ts:a.ts,valor:v,origen:(a.origenes&&a.origenes[id]||{})[comp]||'evidencias',conclusion:v.nivel==='C'?((a.evidencia&&a.evidencia.conclusiones||{})[id]||{})[comp]||'':''};});
  const aportes=Object.values(porArea),conteo={AD:0,A:0,B:0,C:0};aportes.forEach(a=>conteo[a.valor.nivel]++);
  const max=Math.max(...Object.values(conteo)), ganadores=Object.keys(conteo).filter(k=>conteo[k]===max), sugerencia=max && ganadores.length===1?ganadores[0]:null;
  const orden=['C','B','A','AD'],indices=aportes.map(a=>orden.indexOf(a.valor.nivel)), faltan=datos.areas.filter(a=>!porArea[a]);
  const empate=max>0 && ganadores.length>1, dispersion=indices.length>1 && Math.max(...indices)-Math.min(...indices)>=2;
  const sinDocente=datos.areas.filter(a=>!(datos.responsables[a]||[]).length),sinAporte=faltan.filter(a=>!sinDocente.includes(a)&&!pendientes.includes(a));
  return {aportes,pendientes,conteo,recibidos:aportes.length,sugerencia,empate,dispersion,faltan,sinDocente,sinAporte,alerta:empate||dispersion||sinDocente.length>0||(datos.politica.aportesObligatorios&&(sinAporte.length>0||pendientes.length>0))};
}
function transversalConclusionPendiente_(final) { return !!(final && final.nivel==='C' && !String(final.conclusion||'').trim()); }
function transversalAportesPendientes_(datos) {
  const pendientes=[];
  datos.estudiantes.forEach(al=>['tic','autonomia'].forEach(comp=>{
    const resumen=transversalResumen_(datos,al.id,comp);
    datos.areas.forEach(area=>{
      const responsables=datos.responsables[area]||[];
      if(!responsables.length&&resumen.sinDocente.includes(area))pendientes.push({id:al.id,nombre:al.nombre,comp,area,motivo:'Sin docente responsable'});
      responsables.forEach(doc=>{
        const aporte=datos.aportes.find(a=>a.area===area&&normalizarUsuario_(a.user)===normalizarUsuario_(doc.user));
        const valor=aporte&&((aporte.valores[al.id]||{})[comp]);
        const conclusion=aporte&&(((aporte.evidencia||{}).conclusiones||{})[al.id]||{})[comp];
        if(!valor||valor.nivel==='C'&&!String(conclusion||'').trim())pendientes.push({id:al.id,nombre:al.nombre,comp,area,user:doc.user,docente:doc.nombre,motivo:valor?'Aporte C pendiente de conclusión':'Sin aporte'});
      });
    });
  }));
  return pendientes;
}
// Política institucional: ConfigSistema/PERIODOS.anio, nunca la fecha del navegador.
function politicaTransversal_() {
  const per=obtenerPeriodosConfig_()||{},anio=per.anio==null?2026:Number(per.anio);
  if(!Number.isInteger(anio)||anio<2026||anio>2100)throw Error('Año lectivo institucional inválido.');
  return {anio,porAsignacion:true};
}
function validarTransversalesObligatorias_(ctx,permiso) {
  const config=obtenerDocentesConfigLectura_(),doc=config.docentes.find(d=>normalizarUsuario_(d.user)===normalizarUsuario_(permiso.user));
  if(!aporteTransversalAsignado_(doc,ctx))return;
  const datos=transversalDatos_(Object.assign({},ctx,{numero:gradoEscritura_(ctx.grado)}),config);
  const propio=datos.aportes.find(a=>a.area===ctx.area&&normalizarUsuario_(a.user)===normalizarUsuario_(permiso.sesion?permiso.sesion.user:permiso.user));
  if(!propio)throw Error('La asignación requiere aportes transversales completos antes del envío académico.');
  datos.estudiantes.forEach(al=>['tic','autonomia'].forEach(comp=>{const v=(propio.valores[al.id]||{})[comp];if(!v||v.nivel==='C'&&!(((propio.evidencia||{}).conclusiones||{})[al.id]||{})[comp])throw Error('Aporte transversal obligatorio incompleto.');}));
}
function transversalProcesadoVigente_(datos) {
  const p=datos.procesado;
  return !!(p&&p.schema===3&&p.flujo==='tutor'&&p.versionAportes===datos.versionAportes&&p.version===datos.consolidado.version&&datos.tutores.length===1&&p.tutorUser===datos.tutores[0].user);
}
function transversalVista_(datos,acceso,ctx,exportacion=false) {
  const admin=acceso.sesion.role==='admin',coord=admin||transversalTutor_(acceso,ctx),resultados={},vigente=transversalProcesadoVigente_(datos);
  if(coord)datos.estudiantes.forEach(al=>{resultados[al.id]={};['tic','autonomia'].forEach(comp=>{
    const final=((exportacion?(vigente?datos.procesado.finales:{}):datos.consolidado.finales)[al.id]||{})[comp]||null;
    const resumen=exportacion?undefined:transversalResumen_(datos,al.id,comp);
    resultados[al.id][comp]={resumen,final,listo:vigente,estado:transversalConclusionPendiente_(final)?'Conclusión descriptiva final obligatoria para nivel C':vigente?'Consolidadas por Tutor · Listas para registro oficial':datos.procesado?'Hay nuevos cambios · requiere revisión/reenvío por Tutor':'Pendiente de envío oficial por Tutor'};
  });});
  return {ok:true,soportaDirectos:true,soportaConclusiones:true,flujoTutor:true,politica:datos.politica,estudiantes:datos.estudiantes,areas:datos.areas,responsables:coord&&!exportacion?datos.responsables:undefined,tutores:coord?datos.tutores:undefined,revisado:coord?datos.consolidado.revisado:undefined,procesado:coord?datos.procesado:undefined,historico:coord&&!exportacion?datos.consolidado.historico:undefined,exportable:vigente,versionProcesado:datos.procesado?datos.procesado.version:0,versionAportes:datos.versionAportes,version:datos.consolidado.version,
    aportes:exportacion?[]:coord?datos.aportes:datos.aportes.filter(a=>normalizarUsuario_(a.user)===normalizarUsuario_(acceso.sesion.user)&&a.area===ctx.area),resultados,
    aportesPendientes:coord&&!exportacion?transversalAportesPendientes_(datos):undefined,
    puedeFinal:!admin&&transversalTutor_(acceso,ctx)&&datos.tutores.length===1,puedeProcesar:!admin&&transversalTutor_(acceso,ctx)&&datos.tutores.length===1,puedeRevisar:false,puedeTutor:!admin&&transversalTutor_(acceso,ctx),puedeAip:false,abierto:bimestreAbierto_(ctx.bimestre)};
}
function transversalesRuta_(body) {
  const action=String(body.action||'').toLowerCase(),actions=['loadtransversales','loadtransversalesaulas','savetransversalaporte','savetransversalfinal','revisartransversal','procesartransversales','confirmtransversaltutor','confirmtransversalaip','loadtransversalexport'];
  if(!actions.includes(action))return {ok:false,code:'METHOD',error:'Acción transversal no válida.'};
  const escritura=!action.startsWith('load'),lock=escritura?LockService.getScriptLock():null;
  if(lock)lock.waitLock(5000);
  try {
    if(escritura){const resetStopped=academicResetGuard_(body);if(resetStopped)return resetStopped;}
    const acceso=sesionLectura_(body.token,['admin','docente']);
    if(!acceso||(acceso.docente&&acceso.docente.nivel!=='secundaria'))return {ok:false,code:'SESSION',error:'Sesión inválida o sin autorización transversal.'};
    const admin=acceso.sesion.role==='admin',config=obtenerDocentesConfigLectura_();
    if(action.startsWith('confirm')||action==='revisartransversal')return {ok:false,code:'DENIED',error:'Las confirmaciones históricas no emiten el registro oficial del Tutor.'};
    if(action==='loadtransversalesaulas') {
      if(!admin&&!tutorAulas_(acceso.docente).length)return {ok:false,code:'DENIED',error:'Solo Admin o Tutor de aula pueden consultar la consolidación.'};
      const base=leerBaseEstudiantes_(hojaEstudiantes_(),false),aulas=new Set();
      if(base)base.estudiantes.filter(a=>a.nivel==='secundaria').forEach(a=>{const ctx={numero:gradoEscritura_(a.grado),seccion:seccionEscritura_(a.seccion)};if(admin||transversalTutor_(acceso,ctx))aulas.add(ctx.numero+'|'+ctx.seccion);});
      return {ok:true,aulas:[...aulas].sort(),periodos:obtenerPeriodosConfig_(),politica:politicaTransversal_(),puedeTutor:false,puedeAip:false};
    }
    const ctx=transversalContexto_(body);if(!ctx)return {ok:false,code:'CONTEXT',error:'Aula o bimestre inválido.'};
    const coord=admin||transversalTutor_(acceso,ctx),acad=transversalAcad_(acceso,ctx);
    if((action==='loadtransversales'&&!coord&&!acad)||(action==='loadtransversalexport'&&!admin)||(action==='savetransversalaporte'&&!acad)||(escritura&&action!=='savetransversalaporte'&&(admin||!transversalTutor_(acceso,ctx))))return {ok:false,code:'DENIED',error:'Acción no autorizada para esta aula y área.'};
    if(escritura&&!bimestreAbierto_(ctx.bimestre))return {ok:false,code:'PERIOD',error:'Bimestre cerrado o bloqueado: solo lectura.'};
    const datos=transversalDatos_(ctx,config),ids=new Set(datos.estudiantes.map(a=>a.id));
    if(escritura&&action!=='savetransversalaporte'&&(datos.tutores.length!==1||datos.tutores[0].user!==normalizarUsuario_(acceso.sesion.user)))return {ok:false,code:'DENIED',error:'Tutoría activa inconsistente.'};
    if(action==='savetransversalaporte') {
      const key=datos.clave+'||'+ctx.area+'||'+normalizarUsuario_(acceso.sesion.user),previo=datos.aportes.find(a=>a.area===ctx.area&&normalizarUsuario_(a.user)===normalizarUsuario_(acceso.sesion.user));
      if(Number(body.version)!==Number(previo?previo.version:0))return {ok:false,code:'CONFLICT',error:'El aporte cambió en otro dispositivo. Recarga.'};
      const ts=Math.max(Date.now(),datos.versionTs+1),evidencia=transversalEvidencia_(body.evidencia,ctx,acceso,ids,ts,previo);
      if(body.envioIntegral===true)ids.forEach(id=>Object.keys(registroEvaluacion_().COMP).forEach(comp=>{
        const v=(evidencia.directos[id]||{})[comp]||(evidencia.finales[id]||{})[comp];
        if(!v)throw Error('Falta resultado en el aporte transversal asignado.');
        if(v.nivel==='C'&&!((evidencia.conclusiones[id]||{})[comp]||'').trim())throw Error('Falta conclusión descriptiva en el aporte transversal C. El aporte queda pendiente.');
      }));
      transversalAppend_('TransversalesAportes',[key,ctx.bimestre,ctx.numero,ctx.seccion,ctx.area,acceso.docente.nombre||acceso.sesion.user,normalizarUsuario_(acceso.sesion.user),ts,JSON.stringify(evidencia)]);
    }else if(escritura){
      if(Number(body.version)!==datos.consolidado.version||body.versionAportes!==datos.versionAportes)return {ok:false,code:'CONFLICT',error:'La decisión o los aportes cambiaron. Recarga antes de guardar, revisar o procesar.'};
      const finales=JSON.parse(JSON.stringify(datos.consolidado.finales)),ts=Math.max(Date.now(),datos.consolidado.version+1),audit={tutorUser:normalizarUsuario_(acceso.sesion.user),role:'docente',aula:ctx.numero+'|'+ctx.seccion,bimestre:ctx.bimestre,ts,versionAportes:datos.versionAportes};
      if(action==='savetransversalfinal') {
        if(!body.finales||typeof body.finales!=='object'||Array.isArray(body.finales))throw Error('Decisiones inválidas.');
        let cambio=false;
        Object.keys(body.finales).forEach(id=>{if(!ids.has(id))throw Error('Estudiante ajeno al padrón.');finales[id]=finales[id]||{};
          Object.keys(body.finales[id]).forEach(comp=>{
            if(!['tic','autonomia'].includes(comp))throw Error('Competencia inválida.');
            const raw=body.finales[id][comp],v=transversalValor_(raw),r=transversalResumen_(datos,id,comp),justificacion=String(raw.justificacion||'').trim(),conclusion=String(raw.conclusion||'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
            if(!v)throw Error('La calificación final es inválida.');
            if((r.empate||r.dispersion||!r.sugerencia||v.nivel!==r.sugerencia)&&justificacion.length<5)throw Error('Se requiere una justificación breve para esta decisión.');
            if(justificacion.length>2000||conclusion.length>2000)throw Error('Texto demasiado extenso.');
            const old=finales[id][comp];
            if(!old||old.modo!==v.modo||old.valor!==v.valor||old.justificacion!==justificacion||String(old.conclusion||'')!==conclusion||old.versionAportes!==datos.versionAportes){finales[id][comp]=Object.assign({},v,audit,{user:acceso.sesion.user,justificacion,conclusion,sugerencia:r.sugerencia,conteo:r.conteo,versionAportes:datos.versionAportes,competencia:comp,tutorUser:normalizarUsuario_(acceso.sesion.user)});cambio=true;}
          });
        });
        if(!cambio)return transversalVista_(datos,acceso,ctx);
      }else{
        if(datos.tutores.length!==1)throw Error('Sin Tutor asignado o configuración de tutoría inconsistente.');
        if(action==='procesartransversales'){
          if(!ids.size)throw Error('El padrón del aula está vacío.');
          const pendientes=transversalAportesPendientes_(datos);
          if(pendientes.length){const p=pendientes[0];throw Error('No se puede enviar al registro oficial: faltan aportes transversales obligatorios ('+pendientes.length+'). '+p.nombre+' · '+p.comp+' · '+p.area+(p.docente?' · '+p.docente:'')+' · '+p.motivo+'.');}
          ids.forEach(id=>['tic','autonomia'].forEach(comp=>{const f=(finales[id]||{})[comp];if(!f||!transversalValor_(f))throw Error('Todos los estudiantes requieren finales TIC y Gestiona.');if(f.versionAportes!==datos.versionAportes||f.tutorUser!==normalizarUsuario_(acceso.sesion.user))throw Error('Decisión obsoleta: revise con los aportes actuales y el Tutor vigente.');if(transversalConclusionPendiente_(f))throw Error('Conclusión descriptiva final obligatoria para nivel C.');}));
          const aprobados=Object.fromEntries([...ids].map(id=>[id,finales[id]]));
          const snapshot={schema:3,flujo:'tutor',aula:{nivel:'secundaria',grado:ctx.numero,seccion:ctx.seccion},bimestre:ctx.bimestre,anio:datos.politica.anio,finales:aprobados,versionAportes:datos.versionAportes,tutorUser:normalizarUsuario_(acceso.sesion.user),ts,version:ts};
          transversalAppend_('TransversalesProcesado',[datos.clave,ctx.bimestre,ctx.numero,ctx.seccion,datos.versionAportes,ts,JSON.stringify(snapshot)]);
        }
      }
      transversalAppend_('TransversalesConsolidado',[datos.clave,ctx.bimestre,ctx.numero,ctx.seccion,datos.versionAportes,ts,JSON.stringify({schema:3,flujo:'tutor',finales})]);
    }
    return transversalVista_(escritura?transversalDatos_(ctx,config):datos,acceso,ctx,action==='loadtransversalexport');
  }catch(e){return {ok:false,code:'VALIDATION',error:e.message||'No se pudo completar la operación transversal.'};}
  finally{if(lock){try{SpreadsheetApp.flush();}finally{lock.releaseLock();}}}
}

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.bridge === 'login-v1' || p.bridge === 'students-v1' || p.bridge === 'transversales-v1') return loginBridgeVista_(p);
    const action = String(p.action || '').toLowerCase();
    const nivel = String(p.nivel || '').toLowerCase();
    if (action === 'loadstudents') return responder_({ok:false,code:'METHOD_NOT_ALLOWED',error:'La lectura de estudiantes requiere POST con token en el cuerpo.'});
    const rolesLectura = {
      loadreg: ['admin', 'docente'], loadnivel: ['admin', 'docente'], load: ['admin', 'docente'],
      loadtpl: ['admin'], loadtplstatus: ['admin', 'docente'],
      loadasis: ['admin', 'auxiliar'], loadasisstats: ['admin', 'auxiliar'], loadasisperiodos: ['admin', 'auxiliar'], asisprotocol: ['admin', 'auxiliar'], loadaip: ['admin', 'pip'],
      loadwa: ['admin', 'auxiliar'], classroom: ['admin']
    };
    const roles = Object.prototype.hasOwnProperty.call(rolesLectura, action) ? rolesLectura[action] : null;
    const acceso = roles ? sesionLectura_(p.token, roles) : null;
    if (roles && !acceso) {
      return responder_({ ok: false, code: action === 'asisprotocol' ? 'SESSION' : undefined, error: 'Sesión inválida o sin autorización para esta lectura.' });
    }

    if (action === 'ping') {
      return responder_({ ok: true, msg: 'API Matriz IE 22375 — áreas + asistencia + registro + docentes' });
    }

    // Verificación de compatibilidad autenticada y sin lectura de AsistenciaIngreso.
    if (action === 'asisprotocol') return responder_({ok:true,protocoloAsistencia:2});
    if (action === 'loadasisperiodos') return responder_({ok:true,periodos:obtenerAsistenciaPeriodos_()});
    if (action === 'loadasisstats') return responder_(estadisticasAsistenciaIngreso_(p,acceso.sesion));

    if ((action === 'loadasis' || action === 'loadwa') && p.nivel && !autorizaNivelAuxiliar_(acceso.sesion,String(p.nivel))) return responder_({ok:false,error:'Nivel no autorizado.'});

    if (action === 'loadasis') {
      const fecha = String(p.fecha || '');
      const anio=p.anio==null?'':String(p.anio),bimestre=String(p.bimestre || '').toUpperCase();
      // Archivo previo al protocolo v2: no se asigna un bimestre que no fue registrado.
      const historicoAnterior=String(p.historico || '')==='1';
      if (historicoAnterior && (anio || bimestre || !fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !['primaria','secundaria'].includes(nivel)))
        return responder_({ok:false,code:'INVALID_PERIOD',error:'La consulta del archivo anterior requiere fecha y nivel, sin bimestre.'});
      if ((anio || bimestre) && (!/^(20\d{2}|2100)$/.test(anio) || !/^(I|II|III|IV)$/.test(bimestre)))
        return responder_({ok:false,code:'INVALID_PERIOD',error:'Indica año y bimestre para consultar asistencia.'});
      const sh = asegurarAsis_();
      const last = sh.getLastRow();
      const items = [];
      if (last >= 2) {
        const data = sh.getRange(2, 1, last - 1, 15).getValues();
        for (let i = 0; i < data.length; i++) {
          // Sheets puede devolver Date para filas históricas; comparar en la zona horaria del archivo.
          if (fecha && valorAsistenciaIngreso_(data[i][1], 1) !== fecha) continue;
          if (anio && (String(data[i][12]) !== anio || String(data[i][13]) !== bimestre)) continue;
          if (historicoAnterior && (String(data[i][12] || '') || String(data[i][13] || ''))) continue;
          const nivelItem = String(data[i][2]).toLowerCase();
          if (!autorizaNivelAuxiliar_(acceso.sesion,nivelItem) || (p.nivel && p.nivel !== nivelItem)) continue;
          items.push({
            clave: data[i][0],
            fecha: valorAsistenciaIngreso_(data[i][1], 1),
            nivel: data[i][2],
            grado: data[i][3],
            seccion: data[i][4],
            nombre: data[i][5],
            marca: data[i][6],
            hora: valorAsistenciaIngreso_(data[i][7], 7),
            via: data[i][8],
            ts: data[i][9],
            motivo: data[i][10],
            anio: data[i][12] || '',bimestre: data[i][13] || '',idEstudiante: data[i][14] || '',
            version: versionAsistenciaIngreso_(data[i])
          });
        }
      }
      return responder_({ ok: true, protocoloAsistencia: 2, fecha: fecha, anio:anio,bimestre:bimestre,historicoAnterior:historicoAnterior,items: items, total: items.length });
    }

    if (action === 'loadreg') {
      const sh = asegurarReg_();
      const last = sh.getLastRow();
      const items = [];
      if (last >= 2) {
        const data = sh.getRange(2, 1, last - 1, 9).getValues();
        for (let i = 0; i < data.length; i++) {
          const rowNivel = String(data[i][1] || '').toLowerCase();
          if (nivel && rowNivel !== nivel) continue;
          const ctx = contextoFilaLectura_(data[i]);
          if (!puedeLeerContexto_(acceso, ctx) || !coincideConsultaLectura_(p, ctx)) continue;
          let payload = {};
          try {
            const raw = data[i][8];
            if (typeof raw === 'string' && raw.trim()) payload = JSON.parse(raw);
            else if (raw && typeof raw === 'object') payload = raw;
            else throw Error('Registro sin JSON válido.');
          } catch (err) { return responder_({ok:false,code:'READ_CORRUPT',error:'Registro académico ilegible. No se reemplazaron datos; solicita revisión.'}); }
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return responder_({ok:false,code:'READ_CORRUPT',error:'Formato académico inválido. No se reemplazaron datos; solicita revisión.'});
          items.push({
            clave: data[i][0],
            nivel: data[i][1],
            bimestre: data[i][2],
            grado: data[i][3],
            seccion: data[i][4],
            area: data[i][5],
            docente: data[i][6],
            ts: data[i][7],
            payload: payloadRegistroLectura_(payload, acceso, ctx)
          });
        }
      }
      return responder_({ ok: true, soportaModeloAcademico:true, identidadAcademica:1, nivel: nivel, items: items, total: items.length });
    }

    if (action === 'loadaip') {
      const sh = asegurarAip_();
      const last = sh.getLastRow();
      if (last < 2) return responder_({ ok: true, payload: null, ts: 0 });
      const data = sh.getRange(2, 1, last, 3).getValues();
      let best = null;
      for (let i = 0; i < data.length; i++) {
        if (String(data[i][0]) !== 'AIP_PLAN') continue;
        const ts = Number(data[i][1]) || 0;
        if (!best || ts >= best.ts) {
          let payload = null;
          try {
            const raw = data[i][2];
            if (typeof raw === 'string' && raw) payload = JSON.parse(raw);
            else if (raw && typeof raw === 'object') payload = raw;
          } catch (err) { payload = null; }
          best = { ts: ts, payload: payload };
        }
      }
      return responder_({ ok: true, payload: best ? best.payload : null, ts: best ? best.ts : 0 });
    }

    if (action === 'loadtpl' || action === 'loadtplstatus') {
      const bim = String(p.bimestre || p.bim || '');
      const grado = String(p.grado || '');
      const seccion = String(p.seccion || '');
      const sh = asegurarTpl_();
      const last = sh.getLastRow();
      const items = [];
      if (last >= 2) {
        const data = sh.getRange(2, 1, last, 8).getValues();
        for (let i = 0; i < data.length; i++) {
          const rowNivel = String(data[i][1] || '').toLowerCase();
          if (nivel && rowNivel !== nivel) continue;
          if (bim && String(data[i][2]) !== bim) continue;
          if (grado && String(data[i][3]) !== String(grado)) continue;
          if (seccion && String(data[i][4]) !== String(seccion)) continue;
          const ctx = contextoFilaLectura_(data[i]);
          if (!puedeLeerAula_(acceso, ctx)) continue;
          items.push({
            clave: data[i][0],
            nivel: data[i][1],
            bimestre: data[i][2],
            grado: data[i][3],
            seccion: data[i][4],
            filename: data[i][5],
            fileId: acceso.sesion.role === 'admin' ? data[i][6] : '',
            ts: data[i][7]
          });
        }
      }
      if (action === 'loadtplstatus') {
        return responder_({ ok: true, items: items, total: items.length });
      }
      if (!items.length) return responder_({ ok: true, found: false, items: [] });
      const it = items[0];
      let b64 = '';
      try {
        if (it.fileId) b64 = Utilities.base64Encode(DriveApp.getFileById(String(it.fileId)).getBlob().getBytes());
      } catch (err) {
        return responder_({ ok: false, error: 'No se pudo leer el Excel en Drive' });
      }
      return responder_({ ok: true, found: true, filename: it.filename, b64: b64, ts: it.ts });
    }

    if (action === 'loadwa') {
      const sh = asegurarWa_();
      const last = sh.getLastRow();
      if (last < 2) return responder_({ ok: true, grupos: [], ts: 0 });
      const data = sh.getRange(2, 1, last, 3).getValues();
      let best = null;
      for (let i = 0; i < data.length; i++) {
        if (String(data[i][0]) !== 'WA_GRUPOS') continue;
        const ts = Number(data[i][1]) || 0;
        if (!best || ts >= best.ts) {
          let grupos = [];
          try {
            const raw = data[i][2];
            if (typeof raw === 'string' && raw) grupos = JSON.parse(raw);
            else if (Array.isArray(raw)) grupos = raw;
          } catch (err) { grupos = []; }
          best = { ts: ts, grupos: grupos };
        }
      }
      return responder_({ ok: true, grupos: (best && Array.isArray(best.grupos) ? best.grupos : []).filter(function(g) { return acceso.sesion.role === 'admin' && !p.nivel || g && autorizaNivelAuxiliar_(acceso.sesion,g.nivel) && (!p.nivel || g.nivel === p.nivel); }), ts: best ? best.ts : 0 });
    }

    if (action === 'loadperiodos') {
      const sh = asegurarConfig_();
      const last = sh.getLastRow();
      if (last < 2) return responder_({ ok: true, periodos: null, ts: 0 });
      const data = sh.getRange(2, 1, last - 1, 3).getValues();
      let best = null;
      for (let i = 0; i < data.length; i++) {
        if (String(data[i][0]) !== 'PERIODOS') continue;
        const ts = Number(data[i][1]) || 0;
        if (!best || ts >= best.ts) {
          let periodos = null;
          try {
            const raw = data[i][2];
            if (typeof raw === 'string' && raw) periodos = JSON.parse(raw);
            else if (raw && typeof raw === 'object') periodos = raw;
          } catch (err) { periodos = null; }
          best = { ts: ts, periodos: periodos };
        }
      }
      return responder_({ ok: true, periodos: best ? best.periodos : null, ts: best ? best.ts : 0 });
    }

    if (action === 'loaddoc') {
      return responder_({ ok: false, error: 'loaddoc requiere POST y sesión administrativa.' });
    }

    if (action === 'loadnivel' || action === 'load') {
      if (nivel !== 'primaria' && nivel !== 'secundaria') {
        return responder_({ ok: false, error: 'nivel inválido' });
      }
      const sh = asegurarHoja_();
      const last = sh.getLastRow();
      if (last < 2) {
        return responder_({ ok: true, nivel: nivel, items: [], total: 0 });
      }
      const data = sh.getRange(2, 1, last, 10).getValues();
      const items = [];
      for (let i = 0; i < data.length; i++) {
        const rowNivel = String(data[i][1] || '').toLowerCase();
        if (rowNivel !== nivel) continue;
        const ctx = contextoFilaLectura_(data[i]);
        if (!puedeLeerContexto_(acceso, ctx) || !coincideConsultaLectura_(p, ctx)) continue;
        let competencias = {};
        try {
          const raw = data[i][9];
          if (typeof raw === 'string' && raw) {
            competencias = JSON.parse(raw);
          } else if (raw && typeof raw === 'object') {
            competencias = raw;
          }
        } catch (err) {
          competencias = {};
        }
        items.push({
          clave: data[i][0],
          nivel: data[i][1],
          bimestre: data[i][2],
          grado: data[i][3],
          seccion: data[i][4],
          area: data[i][5],
          docente: data[i][6],
          totalEstudiantes: data[i][7],
          actualizado: data[i][8],
          competencias: competencias
        });
      }
      return responder_({ ok: true, nivel: nivel, items: items, total: items.length });
    }

    if (action === 'classroom') {
      const data = listarClassroom_();
      const cb = String(p.callback || '');
      if (cb && /^[A-Za-z0-9_]+$/.test(cb)) {
        return ContentService
          .createTextOutput(cb + '(' + JSON.stringify(data) + ')')
          .setMimeType(ContentService.MimeType.JAVASCRIPT);
      }
      return responder_(data);
    }

    return responder_({ ok: false, error: 'Acción no válida' });
  } catch (err) {
    return responder_({ ok: false, error: String(err) });
  }
}

// Private append-only history. Called only inside the authorized savereg CAS lock.
function hashHistorialAcademico_(raw) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,raw,Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
}
function referenciaHistorialAcademico_(history) {
  if(!Array.isArray(history))throw Error('Historial académico inválido; antecedentes conservados.');
  const refs=history.filter(x=>x&&x.academicArchive===1);
  if(!refs.length)return null;
  const r=refs[0];
  if(refs.length!==1||r!==history[0]||!Number.isSafeInteger(r.row)||r.row<2||!Number.isSafeInteger(r.parts)||r.parts<1||r.parts>64||!Number.isSafeInteger(r.version)||r.version<0||!/^[a-f0-9]{64}$/.test(r.id)||!/^[a-f0-9]{64}$/.test(r.sha256))throw Error('Referencia histórica inválida; no se reemplazó el registro.');
  return r;
}
function leerBloqueHistorialAcademico_(clave,ref,sh) {
  referenciaHistorialAcademico_([ref]);
  if(!sh||ref.row+ref.parts-1>sh.getLastRow())throw Error('Falta un bloque histórico. Conserve el borrador y solicite revisión.');
  const rows=sh.getRange(ref.row,1,ref.parts,7).getValues();
  if(rows.some((r,i)=>r[0]!==ref.id||r[1]!==clave||Number(r[2])!==ref.version||Number(r[3])!==i||Number(r[4])!==ref.parts||r[5]!==ref.sha256||(typeof r[6]!=='string'||!r[6].startsWith('j:'))))throw Error('Bloque histórico incompleto o de otro contexto.');
  const raw=rows.map(r=>r[6].slice(2)).join('');
  if(hashHistorialAcademico_(raw)!==ref.sha256||hashHistorialAcademico_(JSON.stringify([clave,ref.version,raw]))!==ref.id)throw Error('No se verificó la integridad del historial.');
  const history=JSON.parse(raw),previous=referenciaHistorialAcademico_(history);
  if(previous&&(previous.row>=ref.row||previous.version>ref.version))throw Error('Cadena histórica inválida.');
  return history;
}
// Read-only maintenance helper; not exposed by GET/POST. Never creates a sheet or restores notes.
function leerHistorialAcademico_(clave,history) {
  const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('RegistroHistorialAcademico'),segments=[],seen=new Set();
  let current=history;
  for(;;){const ref=referenciaHistorialAcademico_(current);if(!ref){segments.push(current);break;}if(seen.has(ref.id))throw Error('Ciclo en el historial.');seen.add(ref.id);segments.push(current.slice(1));current=leerBloqueHistorialAcademico_(clave,ref,sh);}
  return JSON.parse(JSON.stringify(segments.reverse().flat()));
}
function archivarHistorialAcademico_(payload,clave,version) {
  const history=payload.meta.academicHistory,previous=referenciaHistorialAcademico_(history),raw=JSON.stringify(history);
  if(JSON.stringify({...payload,meta:{...payload.meta,academicHistory:[]}}).length>49000)throw Error('Las notas actuales superan el límite seguro de la celda. Conserve el borrador; no borre antecedentes.');
  const ss=SpreadsheetApp.getActiveSpreadsheet(),name='RegistroHistorialAcademico';let sh=previous?ss.getSheetByName(name):null;
  if(previous){if(previous.version>version)throw Error('La referencia histórica adelantó la versión activa.');leerBloqueHistorialAcademico_(clave,previous,sh);}
  if(!history.some(x=>!x||x.academicArchive!==1)||(raw.length<=8000&&JSON.stringify(payload).length<=47000))return;
  const sha256=hashHistorialAcademico_(raw),id=hashHistorialAcademico_(JSON.stringify([clave,version,raw])),chunks=[];
  for(let start=0;start<raw.length;){let end=Math.min(start+29990,raw.length);if(end<raw.length&&/[\uD800-\uDBFF]/.test(raw[end-1]))end--;chunks.push(raw.slice(start,end));start=end;}
  const parts=chunks.length;
  if(parts>64)throw Error('Bloque histórico demasiado grande; solicite revisión sin borrar datos.');
  const ref={academicArchive:1,id,row:10000000,parts,sha256,version};
  // Preflight before creating/appending any archive rows. The maximum row number reserves space.
  payload.meta.academicHistory=[ref];
  if(JSON.stringify(payload).length>49000)throw Error('Las notas actuales superan el límite seguro de la celda. Conserve el borrador; no borre antecedentes.');
  const headers=['id','clave','version','parte','total','sha256','json'];if(!sh)sh=ss.getSheetByName(name);
  if(!sh){sh=ss.insertSheet(name);sh.appendRow(headers);}
  if(JSON.stringify(sh.getRange(1,1,1,7).getValues()[0])!==JSON.stringify(headers))throw Error('La hoja de historial tiene un formato distinto. No se sobrescribió.');
  // Reuse a fully verified block after a lost response. Incomplete/orphan blocks remain untouched.
  const last=sh.getLastRow(),matches=last>1?sh.getRange(2,1,last-1,1).createTextFinder(id).matchEntireCell(true).matchCase(true).findAll():[];
  for(const match of matches){const candidate={...ref,row:match.getRow()};try{if(JSON.stringify(leerBloqueHistorialAcademico_(clave,candidate,sh))===raw){payload.meta.academicHistory=[candidate];return;}}catch(_) {}}
  ref.row=last+1;const rows=chunks.map((chunk,i)=>[id,clave,version,i,parts,sha256,'j:'+chunk]);
  const required=ref.row+parts-1,max=sh.getMaxRows();if(required>max)sh.insertRowsAfter(max,required-max);
  sh.getRange(ref.row,1,parts,7).setValues(rows);SpreadsheetApp.flush();
  leerBloqueHistorialAcademico_(clave,ref,sh); // No active pointer until the entire archive is durable and verified.
}

// Academic reset fence: read directly, never from a potentially stale cache.
function academicResetRead_(body){
 const access=sesionLectura_(body.token,['admin','docente']);if(!access)return {ok:false,code:'SESSION',error:'Sesión inválida.'};
 const state=academicResetState_(),out={ok:true,academicReset:1,...state};
 if(body.contextAuthorization===1&&access.sesion.role==='docente'&&(!state.epoch||state.phase==='complete'))out.contextAuthorization=academicContextAuthorization_(access,state);
 return out;
}
// Optional, read-only lease. Does not replace authorization on any read/save endpoint.
function academicContextAuthorization_(access,state){
 const doc=access.docente,session=access.sesion,nivel=String(doc.nivel||'').toLowerCase(),catalog=registroAcademico_().catalog[nivel]||{},periods=obtenerPeriodosConfig_(true)?.bimestres||{};
 const mapping=nivel==='primaria'?asignacionesPrimaria_(doc):doc.asignaciones,explicit=mapping&&Object.keys(mapping).length,contexts=new Set();
 for(const area of Object.keys(catalog)){
  if(nivel==='secundaria'&&area==='Competencias Transversales')continue;
  const aulas=explicit?mapping[area]:Array.isArray(doc.areas)&&doc.areas.includes(area)?doc.aulas:[];
  for(const aula of Array.isArray(aulas)?aulas:[]){
   const parts=String(aula).split('|');if(parts.length!==2)continue;
   const numero=gradoEscritura_(parts[0]),seccion=seccionEscritura_(parts[1]),ctx={nivel,numero,grado:String(numero),seccion,area};
   if(!puedeLeerContexto_(access,ctx))continue;
   for(const bim of ['I','II','III','IV'])if(periods[bim]==='abierto')contexts.add([nivel,bim,numero,seccion,area].join('||'));
   if(contexts.size>4096)return null;
  }
 }
 const issuedAt=Date.now();return {schema:1,user:normalizarUsuario_(session.user),role:session.role,nivel,permisosVersion:Number(session.permisosVersion),issuedAt,expiresAt:Math.min(issuedAt+150000,Number(session.exp)),epoch:state.epoch,contexts:[...contexts].sort()};
}
function academicResetState_(){
 const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('AcademicResetControl');if(!sh)return {epoch:null,phase:null};
 const row=sh.getRange(2,1,1,4).getValues()[0];
 if(row[0]!==1||!/^[a-f0-9]{32}$/.test(row[1])||!['blocked','complete'].includes(row[3]))throw Error('Control académico inválido. Escritura pausada.');
 return {epoch:row[1],phase:row[3]};
}
function academicResetGuard_(body){
 // The attendance panel cannot carry grades and keeps its original CAS version.
 if(String(body.action).toLowerCase()==='savenotas2'&&body.panel==='asistencia')return null;
 const s=academicResetState_();if(!s.epoch)return null;
 const legacy=String(body.action).toLowerCase()==='savereg';
 return s.phase!=='complete'||legacy||body.academicEpoch!==s.epoch?{ok:false,code:'ACADEMIC_RESET',error:'Se reinició el registro académico. Vuelve a abrir el módulo; no se subieron datos anteriores.'}:null;
}
function doPost(e) {
  let academicMatrixLock;
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return responder_({ ok: false, error: 'Sin datos' });
    }
    const body = JSON.parse(e.postData.contents);
    const action = String(body.action || 'saveArea').toLowerCase();
    if(action==='academicstate'){
      return responder_(academicResetRead_(body));
    }
    if (['loadnotas2','savenotas2'].includes(action)) return responder_(notas2Ruta_(body));
    if (['loadtransversales','loadtransversalesaulas','savetransversalaporte','savetransversalfinal','confirmtransversaltutor','confirmtransversalaip','revisartransversal','procesartransversales','loadtransversalexport'].includes(action)) return responder_(transversalesRuta_(body));

    if (['loadreg', 'loadnivel', 'load', 'loadasis', 'loadasisstats', 'loadasisperiodos', 'asisprotocol', 'loadaip', 'loadtpl', 'loadtplstatus', 'loadwa', 'loadperiodos', 'classroom', 'ping'].indexOf(action) >= 0) {
      return doGet({ parameter: body });
    }

    if (['loadstudents', 'savestudents', 'initstudents', 'restorestudents', 'seedstudentsroster', 'syncstudents', 'enrichstudents'].indexOf(action) >= 0) {
      return responder_(estudiantesRuta_(body));
    }

    if (action === 'login') return responder_(responderLogin_(body));

    if (action === 'loadmatrixteachers') return responder_(docentesMatrizRuta_(body));

    if (action === 'loaddoc') {
      const sesion = validarToken_(body.token, 'admin');
      if (!sesion) return responder_({ ok: false, error: 'Sesión administrativa inválida o vencida.' });
      const config = obtenerDocentesConfig_();
      return responder_({ ok: true, docentes: config.docentes, ts: config.ts, total: config.docentes.length });
    }

    if (action === 'loadauxiliares' || action === 'saveauxiliar') {
      if (!validarToken_(body.token,'admin')) return responder_({ok:false,error:'Sesión administrativa inválida.'});
      return responder_(action === 'loadauxiliares' ? respuestaAuxiliares_(obtenerAuxiliaresConfig_()) : guardarAuxiliar_(body));
    }

    if (action === 'loaddirector' || action === 'savedirector') {
      if (!validarToken_(body.token,'admin')) return responder_({ok:false,error:'Sesión administrativa inválida.'});
      return responder_(action === 'loaddirector' ? respuestaDirectores_(obtenerDirectoresConfig_()) : guardarDirector_(body));
    }

    if (action === 'saveasisperiodos') return responder_(guardarAsistenciaPeriodos_(body));

    if (action === 'saveasis') {
      const sesion = sesionRutaEscritura_(body.token, ['admin', 'auxiliar']);
      if (!sesion) {
        return responder_({ ok: false, code:'SESSION', error: 'Sesión inválida o sin autorización para asistencia de ingreso.' });
      }
      const originales = Array.isArray(body.items) ? body.items : [body];
      const items = originales.map(function (item) {
        return item && typeof item === 'object' ? itemAsistenciaAutorizado_(item) : null;
      });
      if ((body.nivel && !autorizaNivelAuxiliar_(sesion,body.nivel)) || items.some(function (item) { return !item || !autorizaNivelAuxiliar_(sesion,item.nivel); })) {
        return responder_({ ok: false, error: 'Contexto de asistencia inválido o nivel no autorizado; no se guardó ningún item.' });
      }
      return responder_(guardarAsistenciaIngreso_(body, items));
    }

    if (action === 'savereg') {
      const ctx = contextoEscritura_(body, true);
      if (!ctx) return responder_({ ok: false, error: 'Contexto de escritura inválido.' });
      const permiso = autorizarEscritura_(body, ctx);
      if (!permiso) return responder_({ ok: false, error: 'Sesión inválida o sin autorización para este registro.' });
      const nivelR = ctx.nivel;
      const bimestre = ctx.bimestre;
      const grado = ctx.grado;
      const seccion = ctx.seccion;
      const area = ctx.area;
      if (!bimestreAbierto_(bimestre)) {
        return responder_({
          ok: false,
          readonly: true,
          error: 'Bimestre ' + bimestre + ' cerrado o bloqueado por Administración. Solo lectura.'
        });
      }
      const lock=LockService.getScriptLock();lock.waitLock(30000);
      try {
        const resetStopped=academicResetGuard_(body);if(resetStopped)return responder_(resetStopped);
        const clave=[nivelR,bimestre,grado,seccion,area].join('||'),sh=asegurarReg_();
        let fila=-1;const last=sh.getLastRow();
        if(last>=2){const claves=sh.getRange(2,1,last-1,1).getValues();for(let i=0;i<claves.length;i++)if(String(claves[i][0])===clave){fila=i+2;break;}}
        const previous=fila<0?[0,'{}']:sh.getRange(fila,8,1,2).getValues()[0];
        const prevVersion=Number(previous[0])||0;
        let prev={};if(fila>=0){try{prev=JSON.parse(String(previous[1]||'{}'));}catch(e){return responder_({ok:false,code:'CONFLICT',error:'Registro previo ilegible. Revise antes de guardar.'});}}
        if(prev.meta&&prev.meta.notas2)return responder_({ok:false,code:'NOTAS2_REQUIRED',error:'Este registro requiere Notas 2.0; no se modificó.'});
        const nuevo=body.modeloAcademico===1||prev.modeloAcademico===1||['concComp','competenciasEstado'].some(field=>Object.keys((body.payload||{})[field]||{}).length>0);
        if(nuevo&&(body.modeloAcademico!==1||body.version==null||Number(body.version)!==prevVersion))return responder_({ok:false,code:'CONFLICT',error:'El registro cambió. Baje y revise antes de guardar.',version:prevVersion});
        const payload=Object.assign({},body.payload||{});
        for(const field of ['concComp','competenciasEstado'])if(payload[field]===undefined&&prev[field]!==undefined)payload[field]=prev[field];
        const identidad={};
        try{registroAcademico_().validate(payload,{nivel:nivelR,bim:bimestre,grado:grado,seccion:seccion,area:area});if(body.modeloAcademico===1&&body.envioIntegral===true)validarRegistroIntegral_(body.identidadAcademica===1?Object.assign({},payload,{meta:Object.assign({},payload.meta||{},{studentAliases:{}})}):payload,ctx,identidad);if(ctx.nivel==='secundaria'&&permiso.role==='docente')validarTransversalesObligatorias_(ctx,permiso);}catch(e){return responder_({ok:false,error:e.message});}
        if(permiso.role==='docente'){const meta=payload.meta&&typeof payload.meta==='object'&&!Array.isArray(payload.meta)?payload.meta:{};payload.meta=Object.assign({},meta,{docente:permiso.docente});}
        if(nuevo)payload.modeloAcademico=1;
        if(prev.meta&&prev.meta.academicHistory&&body.identidadAcademica!==1)return responder_({ok:false,code:'IDENTITY_CLIENT',error:'Actualice el Registro antes de subir. Historial conservado.'});
        if(body.identidadAcademica!==1&&payload.meta&&Object.prototype.hasOwnProperty.call(payload.meta,'academicHistory')){payload.meta=Object.assign({},payload.meta);delete payload.meta.academicHistory;}
        if(body.identidadAcademica===1){
          if(body.modeloAcademico!==1||body.version==null||Number(body.version)!==prevVersion)return responder_({ok:false,code:'CONFLICT',error:'La identidad académica requiere versión CAS confirmada.'});
          try{
            const c={nivel:nivelR,bim:bimestre,grado:grado,seccion:seccion,area:area},roster=Object.prototype.hasOwnProperty.call(identidad,'roster')?identidad.roster:leerPadronEstudiantes_(hojaEstudiantes_(),bimestre);
            if(!roster)throw Error('Se requiere el padrón autorizado del bimestre para confirmar identidades.');
            const identity=academicIdentityFactory(),result=identity.project(payload,roster.estudiantes,c,(registroAcademico_().catalog[nivelR]||{})[area]||[]);
            if(result.conflicts.length)throw Error('Notas históricas ambiguas: requieren revisión explícita.');
            if(['grades','finales','concComp','competenciasEstado','sessions','capsSel'].some(f=>!identity.equal(result.payload[f]||{},payload[f]||{})))throw Error('La identidad enviada no coincide con el padrón autorizado.');
            payload.meta=Object.assign({},payload.meta||{});delete payload.meta.academicHistory;
            const history=prev.meta&&prev.meta.academicHistory||[];
            if(!Array.isArray(history))throw Error('Historial de identidad inválido. No se reemplazó el registro.');
            payload.meta.academicHistory=JSON.parse(JSON.stringify(history));
            if(fila>=0&&registroAcademico_().canonical(payload)!==registroAcademico_().canonical(prev)){
              const originals={},added={};
              for(const f of ['grades','finales','concComp','competenciasEstado','capsSel']){
                originals[f]=Object.fromEntries(Object.entries(prev[f]||{}).filter(([k,v])=>!identity.equal(v,(payload[f]||{})[k])));
                added[f]=Object.keys(payload[f]||{}).filter(k=>!Object.prototype.hasOwnProperty.call(prev[f]||{},k));
              }
              const sessions=identity.equal(prev.sessions||[],payload.sessions||[])?null:JSON.parse(JSON.stringify(prev.sessions||[]));
              if(sessions||Object.values(originals).some(m=>Object.keys(m).length)||Object.values(added).some(a=>a.length))payload.meta.academicHistory.push({version:prevVersion,originals:originals,added:added,sessions:sessions});
            }
          }catch(e){return responder_({ok:false,code:'IDENTITY_REVIEW',error:e.message});}
        }

        if(nuevo&&fila>=0&&registroAcademico_().canonical(payload)===registroAcademico_().canonical(prev))return responder_({ok:true,clave:clave,fila:fila,version:prevVersion,unchanged:true,...(body.identidadAcademica===1?{identityHistory:permiso.role==='admin'?(prev.meta&&prev.meta.academicHistory||[]):[]}: {})});
        try{if(body.identidadAcademica===1)archivarHistorialAcademico_(payload,clave,prevVersion);}catch(e){return responder_({ok:false,code:'HISTORY_ARCHIVE',error:e.message});}
        if(JSON.stringify(payload).length>49000)return responder_({ok:false,error:'El registro supera el límite seguro de la celda. El borrador y sus antecedentes se conservan.'});
        if(fila<0)fila=last+1;
        const version=nuevo?Math.max(Date.now(),prevVersion+1):(body.ts||Date.now());
        sh.getRange(fila,1,1,9).setValues([[clave,nivelR,bimestre,grado,seccion,area,permiso.docente,version,JSON.stringify(payload)]]);
        return responder_({ok:true,clave:clave,fila:fila,version:version,msg:'Registro guardado',...(body.identidadAcademica===1?{identityHistory:permiso.role==='admin'?payload.meta.academicHistory:[]}: {})});
      }finally{lock.releaseLock();}
    }

    if (action === 'saveaip') {
      if (!sesionRutaEscritura_(body.token, ["admin","pip"])) {
        return responder_({ ok: false, error: 'Sesión inválida o sin autorización para esta operación.' });
      }
      const payload = body.payload || body.plan || {};
      const sh = asegurarAip_();
      const last = sh.getLastRow();
      let fila = -1;
      if (last >= 2) {
        const claves = sh.getRange(2, 1, last, 1).getValues();
        for (let i = 0; i < claves.length; i++) {
          if (String(claves[i][0]) === 'AIP_PLAN') { fila = i + 2; break; }
        }
      }
      if (fila < 0) fila = sh.getLastRow() + 1;
      const ts = body.ts || Date.now();
      sh.getRange(fila, 1).setValue('AIP_PLAN');
      sh.getRange(fila, 2).setValue(ts);
      sh.getRange(fila, 3).setValue(JSON.stringify(payload));
      return responder_({ ok: true, ts: ts, msg: 'Plan AIP guardado' });
    }

    if (action === 'savetpl') {
      if (!sesionRutaEscritura_(body.token, ["admin"])) {
        return responder_({ ok: false, error: 'Sesión inválida o sin autorización para esta operación.' });
      }
      const nivelT = String(body.nivel || '').toLowerCase();
      const bimestre = String(body.bimestre || '');
      const grado = String(body.grado || '');
      const seccion = String(body.seccion || '');
      const filename = String(body.filename || 'RegNotas.xlsx');
      const b64 = String(body.b64 || '');
      if (!nivelT || !bimestre || !grado || !b64) {
        return responder_({ ok: false, error: 'Faltan nivel, bimestre, grado o archivo' });
      }
      const clave = claveTpl_(nivelT, bimestre, grado, seccion);
      const bytes = Utilities.base64Decode(b64);
      const blob = Utilities.newBlob(bytes, MimeType.MICROSOFT_EXCEL, filename);
      const folder = carpetaTpl_();
      const file = folder.createFile(blob);
      const sh = asegurarTpl_();
      const last = sh.getLastRow();
      let fila = -1;
      if (last >= 2) {
        const claves = sh.getRange(2, 1, last, 1).getValues();
        for (let i = 0; i < claves.length; i++) {
          if (String(claves[i][0]) === clave) { fila = i + 2; break; }
        }
      }
      if (fila < 0) fila = sh.getLastRow() + 1;
      else {
        const oldId = String(sh.getRange(fila, 7).getValue() || '');
        if (oldId) { try { DriveApp.getFileById(oldId).setTrashed(true); } catch (err2) {} }
      }
      const ts = body.ts || Date.now();
      sh.getRange(fila, 1).setValue(clave);
      sh.getRange(fila, 2).setValue(nivelT);
      sh.getRange(fila, 3).setValue(bimestre);
      sh.getRange(fila, 4).setValue(grado);
      sh.getRange(fila, 5).setValue(seccion);
      sh.getRange(fila, 6).setValue(filename);
      sh.getRange(fila, 7).setValue(file.getId());
      sh.getRange(fila, 8).setValue(ts);
      return responder_({ ok: true, clave: clave, filename: filename, msg: 'Plantilla SIAGIE habilitada' });
    }

    if (action === 'savewa') {
      if (!sesionRutaEscritura_(body.token, ["admin"])) {
        return responder_({ ok: false, error: 'Sesión inválida o sin autorización para esta operación.' });
      }
      const list = Array.isArray(body.grupos) ? body.grupos : [];
      const sh = asegurarWa_();
      const last = sh.getLastRow();
      let fila = -1;
      if (last >= 2) {
        const claves = sh.getRange(2, 1, last, 1).getValues();
        for (let i = 0; i < claves.length; i++) {
          if (String(claves[i][0]) === 'WA_GRUPOS') { fila = i + 2; break; }
        }
      }
      if (fila < 0) fila = sh.getLastRow() + 1;
      const ts = body.ts || Date.now();
      sh.getRange(fila, 1).setValue('WA_GRUPOS');
      sh.getRange(fila, 2).setValue(ts);
      sh.getRange(fila, 3).setValue(JSON.stringify(list));
      return responder_({ ok: true, total: list.length, ts: ts, msg: 'Grupos WhatsApp guardados' });
    }

    if (action === 'saveperiodos') {
      if (!validarToken_(body.token, 'admin')) return responder_({ ok: false, error: 'Sesión administrativa inválida o vencida.' });
      const periodos = body.periodos || {};
      const sh = asegurarConfig_();
      const last = sh.getLastRow();
      let fila = -1;
      if (last >= 2) {
        const claves = sh.getRange(2, 1, last - 1, 1).getValues();
        for (let i = 0; i < claves.length; i++) {
          if (String(claves[i][0]) === 'PERIODOS') { fila = i + 2; break; }
        }
      }
      if (fila < 0) fila = sh.getLastRow() + 1;
      const ts = body.ts || Date.now();
      sh.getRange(fila, 1).setValue('PERIODOS');
      sh.getRange(fila, 2).setValue(ts);
      sh.getRange(fila, 3).setValue(JSON.stringify(periodos));
      return responder_({ ok: true, periodos: periodos, ts: ts, msg: 'Periodos guardados' });
    }

    if (action === 'savedoc') {
      if (!validarToken_(body.token, 'admin')) return responder_({ ok: false, error: 'Sesión administrativa inválida o vencida.' });
      const lock = LockService.getScriptLock();
      lock.waitLock(5000);
      try {
        // Invalidar antes de escribir; si falla, no guardar con una caché obsoleta.
        CacheService.getScriptCache().remove(DOCENTES_CACHE_KEY);
        const list = Array.isArray(body.docentes) ? body.docentes : [];
        if(!validarAsignacionesTransversales_(list))return responder_({ok:false,error:'Aporte transversal fuera de la asignación académica real.'});
        if (!validarTutores_(list)) return responder_({ok:false,error:'Solo puede existir un tutor activo por aula.'});
        const sh = asegurarDoc_();
        const last = sh.getLastRow();
        let fila = -1;
        if (last >= 2) {
          const claves = sh.getRange(2, 1, last, 1).getValues();
          for (let i = 0; i < claves.length; i++) {
            if (String(claves[i][0]) === 'DOCENTE_ACCESOS') { fila = i + 2; break; }
          }
        }
        if (fila < 0) fila = sh.getLastRow() + 1;
        const ts = Math.max(Number(body.ts)||Date.now(),Number(obtenerDocentesConfigLectura_().ts||0)+1);
        sh.getRange(fila, 1).setValue('DOCENTE_ACCESOS');
        sh.getRange(fila, 2).setValue(ts);
        sh.getRange(fila, 3).setValue(JSON.stringify(list));
        return responder_({ ok: true, total: list.length, ts: ts, msg: 'Docentes guardados' });
      } finally {
        // Confirmar también escrituras parciales antes de permitir otra lectura.
        try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
      }
    }

    if (action !== 'savearea') {
      return responder_({ ok: false, error: 'Acción no válida' });
    }

    const ctx = contextoEscritura_(body, false);
    if (!ctx) return responder_({ ok: false, error: 'Contexto de escritura inválido.' });
    const permiso = autorizarEscritura_(body, ctx);
    if (!permiso) return responder_({ ok: false, error: 'Sesión inválida o sin autorización para esta área.' });
    const nivel = ctx.nivel;
    const bimestre = ctx.bimestre;
    const grado = ctx.grado;
    const seccion = ctx.seccion;
    const area = ctx.area;
    const docente = permiso.docente;
    const totalEstudiantes = body.totalEstudiantes || '';
    const competencias = body.competencias || {};
    {const lock=LockService.getScriptLock();lock.waitLock(30000);academicMatrixLock=lock;const stopped=academicResetGuard_(body);if(stopped)return responder_(stopped);}

    if (!bimestreAbierto_(bimestre)) {
      return responder_({
        ok: false,
        readonly: true,
        error: 'Bimestre ' + bimestre + ' cerrado o bloqueado por Administración. Solo lectura.'
      });
    }

    const clave = [nivel, bimestre, grado, seccion, area].join('|');
    const sh = asegurarHoja_();
    const ahora = new Date();
    const json = JSON.stringify(competencias);

    const last = sh.getLastRow();
    let fila = -1;
    if (last >= 2) {
      const claves = sh.getRange(2, 1, last, 1).getValues();
      for (let i = 0; i < claves.length; i++) {
        if (String(claves[i][0]) === clave) {
          fila = i + 2;
          break;
        }
      }
    }

    if (fila < 0) {
      fila = sh.getLastRow() + 1;
    }

    // Celda por celda: evita el error de dimensiones de setValues
    sh.getRange(fila, 1).setValue(clave);
    sh.getRange(fila, 2).setValue(nivel);
    sh.getRange(fila, 3).setValue(bimestre);
    sh.getRange(fila, 4).setValue(grado);
    sh.getRange(fila, 5).setValue(seccion);
    sh.getRange(fila, 6).setValue(area);
    sh.getRange(fila, 7).setValue(docente);
    sh.getRange(fila, 8).setValue(totalEstudiantes);
    sh.getRange(fila, 9).setValue(ahora);
    sh.getRange(fila, 10).setValue(json);

    return responder_({
      ok: true,
      clave: clave,
      area: area,
      fila: fila,
      actualizado: ahora,
      msg: 'Área guardada (otras áreas intactas)'
    });
  } catch (err) {
    return responder_({ ok: false, error: String(err) });
  }
  finally {if(academicMatrixLock)academicMatrixLock.releaseLock();}
}

function listarClassroom_() {
  try {
    var res = Classroom.Courses.list({ teacherId: 'me', courseStates: ['ACTIVE'], pageSize: 30 });
    var cursos = (res.courses || []).map(function (c) {
      return { id: c.id, name: c.name, section: c.section || '', room: c.room || '' };
    });
    return { ok: true, cursos: cursos, total: cursos.length };
  } catch (err) {
    return { ok: false, error: 'Classroom no está habilitado o esta cuenta no es docente. ' + err };
  }
}

/* Modelo académico compartido. concArea se conserva únicamente como historial. */
function registroAcademico_() {
  // El catálogo coincide con EST_PRIM/EST_SEC del Registro; no concede permisos.
  const catalog = {
    "primaria": {
      "Personal Social": [
        "Construye su Identidad",
        "Convive y participa democráticamente",
        "Construye interpretaciones históricas",
        "Gestiona responsablemente el espacio y el ambiente",
        "Gestiona responsablemente los recursos económicos"
      ],
      "Educación Física": [
        "Se desenvuelve de manera autónoma a través de su motricidad",
        "Asume una vida saludable",
        "Interactúa a través de sus habilidades sociomotrices"
      ],
      "Comunicación": [
        "Se comunica oralmente en su lengua materna",
        "Lee diversos tipos de textos escritos en su lengua materna",
        "Escribe diversos tipos de textos en su lengua materna"
      ],
      "Arte y Cultura": [
        "Aprecia de manera crítica manifestaciones artístico-culturales",
        "Crea proyectos artísticos desde los lenguajes artísticos"
      ],
      "Matemática": [
        "Resuelve problemas de cantidad",
        "Resuelve problemas de regularidad, equivalencia y cambio",
        "Resuelve problemas de forma, movimiento y localización",
        "Resuelve problemas de gestión de datos e incertidumbre"
      ],
      "Ciencia y Tecnología": [
        "Indaga mediante métodos científicos para construir sus conocimientos",
        "Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo",
        "Diseña y construye soluciones tecnológicas para resolver problemas de su entorno"
      ],
      "Educación Religiosa": [
        "Construye su identidad como persona humana, amada por Dios, digna, libre y trascendente, comprendiendo la doctrina de su propia religión, abierto al diálogo con las que le son cercanas",
        "Asume la experiencia el encuentro personal y comunitario con Dios en su proyecto de vida en coherencia con su creencia religiosa"
      ],
      "Competencias Transversales": [
        "Se desenvuelven en entornos virtuales generados por las TIC",
        "Gestiona su aprendizaje de manera autónoma"
      ]
    },
    "secundaria": {
      "Desarrollo Personal, Ciudadanía y Cívica": [
        "Construye su identidad",
        "Convive y participa democráticamente en la búsqueda del bien común"
      ],
      "Ciencias Sociales": [
        "Construye interpretaciones históricas",
        "Gestiona responsablemente el espacio y el ambiente",
        "Gestiona responsablemente los recursos económicos"
      ],
      "Educación para el Trabajo (EPT)": [
        "Gestiona proyectos de emprendimiento económico o social"
      ],
      "Educación Física": [
        "Se desenvuelve de manera autónoma a través de su motricidad",
        "Asume una vida saludable",
        "Interactúa a través de sus habilidades sociomotrices"
      ],
      "Comunicación": [
        "Se comunica oralmente en su lengua materna",
        "Lee diversos tipos de textos escritos en su lengua materna",
        "Escribe diversos tipos de textos en su lengua materna"
      ],
      "Arte y Cultura": [
        "Aprecia de manera crítica manifestaciones artístico-culturales",
        "Crea proyectos artísticos desde los lenguajes artísticos"
      ],
      "Inglés": [
        "Se comunica oralmente en inglés como lengua extranjera",
        "Lee diversos tipos de texto en inglés como lengua extranjera",
        "Escribe diversos tipos de textos en inglés como lengua extranjera"
      ],
      "Matemática": [
        "Resuelve problemas de cantidad",
        "Resuelve problemas de regularidad, equivalencia y cambio",
        "Resuelve problemas de forma, movimiento y localización",
        "Resuelve problemas de gestión de datos e incertidumbre"
      ],
      "Ciencia y Tecnología": [
        "Indaga mediante métodos científicos para construir sus conocimientos",
        "Explica el mundo físico basándose en conocimientos sobre los seres vivos, materia y energía, biodiversidad, Tierra y universo",
        "Diseña y construye soluciones tecnológicas para resolver problemas de su entorno"
      ],
      "Educación Religiosa": [
        "Construye su identidad como persona humana, amada por Dios, digna, libre y trascendente, comprendiendo la doctrina de su propia religión, abierto al diálogo con las que le son cercanas",
        "Asume la experiencia el encuentro personal y comunitario con Dios en su proyecto de vida en coherencia con su creencia religiosa"
      ]
    }
  };
  const prefix = c => [c.nivel,c.bim||c.bimestre,c.grado,c.seccion,c.area].join('||')+'||';
  const key = (c,comp,id) => prefix(c)+comp+(id===undefined?'':'||'+id);
  const worked = (p,c,comp) => !p.competenciasEstado || !p.competenciasEstado[key(c,comp)] || p.competenciasEstado[key(c,comp)].trabajada!==false;
  const conclusion = (p,c,comp,id) => {
    const r=(p.concComp||{})[key(c,comp,id)];
    return r&&!r.borrado?String(r.texto||'').trim():'';
  };
  function canonical(p) {
    function clean(x) {
      if(Array.isArray(x))return x.map(clean).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
      if(x&&typeof x==='object') {
        const out={};
        Object.keys(x).sort().filter(k=>!['ts','_ts','registroVersion','docente'].includes(k)).forEach(k=>out[k]=clean(x[k]));
        return out;
      }
      return x;
    }
    // Activada es el valor histórico implícito. Las marcas de tiempo no son contenido editable.
    const state={};
    Object.keys(p.competenciasEstado||{}).sort().forEach(k=>{
      if(p.competenciasEstado[k].trabajada===false)state[k]={trabajada:false};
    });
    const notes=map=>Object.fromEntries(Object.entries(map||{}).filter(([,v])=>!v.borrado).sort().map(([k,v])=>
      [k,v.origen==='letra'?{origen:'letra',nivel:v.nivel}:clean(v)]));
    const conc=Object.fromEntries(Object.entries(p.concComp||{}).filter(([,v])=>!v.borrado&&String(v.texto||'').trim()).sort().map(([k,v])=>[k,{texto:String(v.texto).trim()}]));
    return JSON.stringify(clean({sessions:[],concArea:{},asistencia:{},asisFechas:{},asisFechasEstado:{},capsSel:{},...p,
      modeloAcademico:undefined,ts:undefined,meta:{studentAliases:p.meta&&p.meta.studentAliases||{}},competenciasEstado:state,concComp:conc,grades:notes(p.grades),finales:notes(p.finales)}));
  }
  const unitsForBim = bim => ({I:[0,1,2],II:[3,4],III:[5,6],IV:[7,8]}[bim]||[]).slice();
  function unit(raw,bim) {
    if(raw==null||raw==='')return null;
    if(!['number','string'].includes(typeof raw)||!/^\d$/.test(String(raw))||!unitsForBim(bim).includes(Number(raw)))throw Error('Unidad incompatible con el bimestre.');
    return Number(raw);
  }
  const requiresConclusion = (nivel,letra) => letra==='C'||nivel==='primaria'&&letra==='B';
  function statistics(letras) {
    const niveles={AD:0,A:0,B:0,C:0};letras.forEach(l=>{if(Object.prototype.hasOwnProperty.call(niveles,l))niveles[l]++;});
    const evaluados=Object.values(niveles).reduce((a,b)=>a+b,0);
    return {matriculados:letras.length,evaluados,noEvaluados:letras.length-evaluados,aprobados:niveles.AD+niveles.A+niveles.B,desaprobados:niveles.C,niveles,porcentajes:Object.fromEntries(Object.entries(niveles).map(([l,n])=>[l,evaluados?n/evaluados*100:0]))};
  }
  function validate(p,c) {
    for(const sesion of p.sessions||[])if(sesion.unidad!=null&&sesion.unidad!=='')sesion.unidad=unit(sesion.unidad,c.bim||c.bimestre);
    const comps=(catalog[c.nivel]||{})[c.area]||[],pref=prefix(c);
    for(const field of ['competenciasEstado','concComp']) {
      const map=p[field]||{};
      if(typeof map!=='object'||Array.isArray(map))throw Error('Metadata académica inválida.');
      for(const [k,v] of Object.entries(map)) {
        const parts=k.slice(pref.length).split('||');
        if(!k.startsWith(pref)||!comps.includes(parts[0])||parts.length!==(field==='concComp'?2:1)||!v||typeof v!=='object'||Array.isArray(v)||parts.some(x=>!x))
          throw Error('Competencia o contexto académico no autorizado.');
        if(field==='competenciasEstado'&&typeof v.trabajada!=='boolean')throw Error('Estado de competencia inválido.');
        if(field==='concComp'&&(typeof v.texto!=='string'||v.texto.length>2000))throw Error('Conclusión académica inválida.');
        if(field==='concComp')v.texto=v.texto.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
      }
    }
    return p;
  }
  return {catalog,prefix,key,worked,conclusion,canonical,validate,unitsForBim,unit,requiresConclusion,statistics};
}
