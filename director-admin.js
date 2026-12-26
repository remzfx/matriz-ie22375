/* Administración privada de Dirección: nunca se reciben ni se almacenan contraseñas en las listas. */
let directoresAdmin=[],versionDirectores=0,directoresOcupado=false;
function estadoDirectores(m){document.getElementById('dirEstado').textContent=m;}
function aplicarDirectores(data){
  directoresAdmin=data.directores||[];versionDirectores=data.version||0;
  renderDirectores();
}
async function solicitudDirectores(action,extra){
  const data=await IEStudents.fetchJSON(CLOUD_API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({},extra,{action,token:tokenSesionAdmin()})),cache:'no-store'});
  if(!data.ok)throw new Error(data.error||'No se pudo sincronizar cuentas de Dirección.');
  return data;
}
async function cargarDirectores(){
  if(directoresOcupado)return false;directoresOcupado=true;
  estadoDirectores('Cargando configuración privada de Dirección…');
  try{aplicarDirectores(await solicitudDirectores('loaddirector'));estadoDirectores('Configuración de Dirección verificada con el servidor.');}
  catch(e){estadoDirectores(e.message);return false;}
  finally{directoresOcupado=false;}
}
function limpiarDirector(){
  ['dirNombre','dirUser','dirPassword'].forEach(id=>{document.getElementById(id).value='';});
  document.getElementById('dirUser').readOnly=false;
  document.getElementById('dirActivo').checked=true;
}
async function guardarDirectorAdmin(){
  if(directoresOcupado)return false;
  const director={nombre:document.getElementById('dirNombre').value.trim(),user:document.getElementById('dirUser').value.trim(),password:document.getElementById('dirPassword').value,
    activo:document.getElementById('dirActivo').checked};
  if(!director.nombre||!director.user){estadoDirectores('Indica el nombre completo y el usuario de Dirección.');return false;}
  directoresOcupado=true;document.getElementById('dirGuardar').disabled=true;
  try{aplicarDirectores(await solicitudDirectores('savedirector',{director,version:versionDirectores}));limpiarDirector();estadoDirectores('Guardado en servidor. Las sesiones anteriores de Dirección quedan revocadas.');}
  catch(e){estadoDirectores(e.message);return false;}
  finally{directoresOcupado=false;document.getElementById('dirGuardar').disabled=false;}
}
function editarDirector(user){
  const d=directoresAdmin.find(x=>x.user===decodeURIComponent(user));if(!d)return;
  limpiarDirector();document.getElementById('dirUser').value=d.user;document.getElementById('dirUser').readOnly=true;
  document.getElementById('dirNombre').value=d.nombre;document.getElementById('dirActivo').checked=d.activo;
}
async function eliminarDirector(user){
  if(directoresOcupado||!confirm('¿Eliminar esta cuenta de Dirección y revocar sus sesiones anteriores?'))return false;
  directoresOcupado=true;
  try{aplicarDirectores(await solicitudDirectores('savedirector',{director:{user:decodeURIComponent(user)},eliminar:true,version:versionDirectores}));limpiarDirector();estadoDirectores('Cuenta de Dirección eliminada en el servidor.');}
  catch(e){estadoDirectores(e.message);return false;}
  finally{directoresOcupado=false;}
}
function textoDirector(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderDirectores(){
  document.getElementById('dirLista').innerHTML=directoresAdmin.map(d=>'<div class="card p-3"><b>'+textoDirector(d.nombre)+'</b> · '+textoDirector(d.user)+' · '+(d.activo?'Activo':'Inactivo')+
    ' <button class="btn" onclick="editarDirector(\''+encodeURIComponent(d.user)+'\')">Editar</button> <button class="btn" onclick="eliminarDirector(\''+encodeURIComponent(d.user)+'\')">Eliminar</button></div>').join('')||'<p>No hay cuentas de Dirección configuradas todavía.</p>';
}
