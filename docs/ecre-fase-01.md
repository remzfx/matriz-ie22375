# Especificación Técnica y Auditoría — Proyecto ECRE 1.0 (Fase Inicial)

## 1. Resumen Arquitectónico

El módulo **ECRE (Evaluación Censal Regional de Estudiantes)** se implementa como un subsistema completamente aislado dentro del directorio `ecre/`, siguiendo el patrón institucional ya validado en **Elecciones Escolares** (Web App de Google Apps Script independiente con enrutamiento explícito por parámetro `vista`) y las convenciones de identidad estable de estudiantes de `student-identity.js` (`ESTUDIANTE_ID` opaco separado del orden visual de lista, sin depender del nombre como clave primaria y sin exponer DNI).

### Principios aplicados

1. **Aislamiento total respecto de producción:** Ningún archivo de `Notas 2.0`, `AIP`, `Votación Escolar`, `admin.html`, `students.js` ni `apps-script/` institucional fue modificado.
2. **Separación de privilegios en servidor (`Codigo.gs`):**
   - Vista por defecto (`doGet` sin parámetros o `?vista=digitacion`): entrega exclusivamente `Digitacion.html`. No incluye funciones administrativas, claves de respuestas, puntajes ni acceso al padrón global.
   - Vista administrativa (`?vista=menu`): entrega `Menu.html`, cuyas operaciones (`ecreObtenerEstadoMenu`, `ecreInicializarBase`, `ecreGuardarConfiguracionAnio`, `ecreCrearSesionDigitacion`, `ecreCerrarSesionDigitacion`) exigen en servidor un `adminToken` firmado con secreto en `ScriptProperties` o sesión Google autorizada en `ECRE_ADMIN_EMAILS`.
   - Protección frente a escalamiento en Web Apps `USER_DEPLOYING`: la configuración inicial de propietario exige coincidencia estricta `Session.getActiveUser().getEmail() === Session.getEffectiveUser().getEmail()` (vacío en invocaciones anónimas `google.script.run`) y rechaza sobrescritura si `ECRE_ADMIN_CLAVE_HASH` ya existe.
3. **Sesiones temporales acotadas (`SESIONES`):**
   - El docente PIP genera desde el Menú Principal un token temporal con expiración (`EXPIRA_EN`) y alcance restringido por año, etapa, nivel, grado, sección y evaluaciones.
   - En Google Sheets solo se persiste `TOKEN_HASH` (`SHA-256`), nunca el token en texto plano.
   - `ecreListarEstudiantesDigitacion` filtra en servidor únicamente los estudiantes activos del aula `(nivel, grado, sección)` autorizada y devuelve `{ estudianteId, apellidos, nombres, nombreCompleto, orden }`, omitiendo `CODIGO_ESTUDIANTE`, retirados y cualquier otro campo.

---

## 2. Integridad, Concurrencia e Idempotencia en Recepción (`RESPUESTAS`)

Cada envío pasa por `ecreGuardarRespuestasDigitacion`:

1. **Validación previa y dentro de `LockService.getScriptLock()` (`tryLock(15000)`):**
   - Verifica estructura del payload, ausencia total de preguntas pendientes (`null` / `''`), vigencia y alcance de la sesión abierta, estado `HABILITADA` de la evaluación, coincidencia exacta con `CANTIDAD_PREGUNTAS`, validez de cada alternativa respecto de `ALTERNATIVAS` configuradas (o `'BLANCO'` explícito si `PERMITE_BLANCO !== 'NO'`) y pertenencia activa del estudiante al aula.
2. **Conservación íntegra sin transformación:**
   - Se almacenan las alternativas originales tanto en `RESPUESTAS_JSON` (`["A","C","BLANCO",...]`) como en `RESPUESTAS_CADENA` (`1:A|2:C|3:BLANCO|...`), junto con la marca temporal del servidor (`FECHA_HORA_SERVIDOR`) y `INTEGRIDAD_SHA256`.
3. **Distinción entre reintento seguro y registro duplicado:**
   - **Reintento idempotente (`SOLICITUD_ID` idéntico + misma huella `INTEGRIDAD_SHA256`):** devuelve confirmación del registro original (`idempotentReplay: true`) sin insertar una segunda fila, registrando `REINTENTO_IDEMPOTENTE` en `AUDITORIA`.
   - **Conflicto de solicitud (`SOLICITUD_ID` reutilizado con carga distinta):** rechaza con `SOLICITUD_CONFLICTO`.
   - **Duplicado académico (`EVALUACION_ID + ESTUDIANTE_ID` ya existente con otra `SOLICITUD_ID`):** rechaza con `REGISTRO_DUPLICADO` sin sobrescribir el examen previo, registrando `DUPLICADO_RECHAZADO` en `AUDITORIA`.
4. **Confirmación de escritura efectiva:**
   - Tras `appendRow` + `SpreadsheetApp.flush()`, el servidor releé la fila escrita y comprueba `REGISTRO_ID` e `INTEGRIDAD_SHA256` antes de responder `ok: true`. Si falla la escritura o la verificación, responde `ok: false` y el cliente conserva intactos el estudiante y las respuestas en pantalla.

---

## 3. Riesgos Residuales y Limitaciones Conocidas

1. **Concurrencia real en Google Apps Script vs pruebas simuladas:**
   - Las pruebas automatizadas en `tests/ecre-fase-01.test.cjs` validan el protocolo lógico de bloqueo, contención `SERVIDOR_OCUPADO`, reintentos con `solicitudId` estable y rechazo de carreras duplicadas sobre un doble sintético en memoria.
   - Alcance oficial ECRE 1.0 en el AIP: carga baja de **15**, habitual de **35** y máxima de **40 estaciones simultáneas**. La validación automatizada cubre los tres perfiles. Los escenarios de 50 y 70 son antecedentes técnicos opcionales.
   - Las pruebas usan Google Sheets simulado. Las cuotas, los tiempos de bloqueo y la capacidad real de Google Apps Script se comprobarán durante la validación operativa.
2. **Límite de rendimiento por lectura tabular en hojas muy grandes:**
   - Para el volumen censal de una institución educativa (cientos a pocos miles de registros anuales por libro), la lectura estructurada dentro de `LockService` es rápida y mantenible; si en años futuros se acumularan decenas de miles de filas en una sola pestaña, convendrá archivar libros por año lectivo o indexar en caché de propiedades/hoja resumen.
3. **Módulos fuera del alcance de la Fase Inicial:**
   - Calificación con claves, estadísticas, comparativos Entrada-Proceso-Salida, transformador DRE/UGEL e integración automática con `EstudiantesBase` permanecen explícitamente marcados como **Pendientes** en el Menú Principal, sin simular resultados.


## Jornadas con un instrumento y conciliación

El PIP selecciona año, etapa, nivel, área, bloque y grupos. El resumen muestra el número de preguntas por grado. Cada nueva jornada Web autoriza un único bloque y conserva la revisión correspondiente al instrumento de cada grupo. El formulario muestra ese contexto y la estación como información fija. Las jornadas anteriores conservan su autorización original hasta que cierren o venzan.

El historial de la estación muestra únicamente bloques confirmados por el servidor en el grupo activo. En la misma pestaña se conserva al recargar y se retira al cambiar de acceso o al detectar el cierre o vencimiento. Una pestaña sin comunicación con el servidor detecta un cierre administrativo cuando vuelve a interactuar con él. La comprobación de cierre no requiere consultas por alternativa marcada.

Si se perdió la respuesta de un envío y la jornada terminó, el digitador comunica al PIP solo el identificador de jornada y la referencia del envío. «Conciliar un envío de una jornada cerrada o vencida» verifica el recibo ya almacenado bajo el mismo bloqueo utilizado por el guardado. El PIP puede distinguir un recibo confirmado, una referencia sin registro y un resultado que requiere revisión. La consulta no reabre la jornada ni vuelve a enviar la prueba. Si falta el registro, el PIP coordina una nueva autorización y utiliza la prueba original. La referencia permanece hasta siete días en la pestaña y no contiene nombres ni respuestas. El borrador conserva el vencimiento temporal existente.
