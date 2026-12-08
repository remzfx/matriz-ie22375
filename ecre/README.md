# ECRE 1.0 — Fase Inicial · I.E. N.° 22375 “Santa Rosa”

Módulo institucional independiente para la **Evaluación Censal Regional de Estudiantes (ECRE)**, diseñado para la digitación simultánea y por lote en el Aula de Innovación Pedagógica (AIP) sin acoplarse ni modificar el backend académico en producción (`Notas 2.0`, `AIP`, `Votación Escolar` ni `EstudiantesBase`).

---

## Alcance oficial de concurrencia

| Perfil | Estaciones simultáneas |
| :--- | ---: |
| Carga baja | 15 |
| Carga habitual | 35 |
| Carga máxima | 40 |

La validación oficial simula los tres perfiles, con instrumentos heredados y versionados. Comprueba confirmación de cada envío, recuperación ante desconexión o pérdida del recibo y rechazo de duplicados. La medición de capacidad real de Google Apps Script queda para la validación operativa.

Las pruebas de 50 y 70 estaciones se conservan como antecedentes técnicos. Para reproducir esos escenarios opcionales, ejecute `ECRE_ESTRES_HISTORICO=1 node --test --test-name-pattern="Antecedente técnico" tests/ecre-fase-01.test.cjs`. En PowerShell, defina primero `$env:ECRE_ESTRES_HISTORICO = '1'` y luego ejecute el comando de Node.

## 1. Estructura de archivos del módulo

```text
ecre/
├── README.md                     # Guía de arquitectura, esquema e instalación paso a paso
├── index.html                    # Portal local de demostración con visor de hojas sintéticas
├── apps-script/                  # Proyecto independiente Google Apps Script (listo para copiar o clasp)
│   ├── appsscript.json           # Manifiesto V8 (America/Lima, permisos mínimos)
│   ├── Codigo.gs                 # Backend completo: esquema idempotente, sesiones, LockService y validación
│   ├── Menu.html                 # Interfaz administrativa separada (Menú Principal ECRE)
│   └── Digitacion.html           # Interfaz independiente de digitación rápida (teclado y mouse)
└── demo/
    └── ecre-demo-bridge.js       # Adaptador sintético local (?demo=1), desactivado en dominios Google
```

---

## 2. Esquema inicial de Google Sheets (`ECRE_IE22375`)

La función `ecreInicializarBase` crea y verifica de manera **idempotente** las siguientes 7 hojas sin borrar filas existentes ni duplicar encabezados:

| Hoja | Propósito | Encabezados exactos (Fila 1 congelada) |
| :--- | :--- | :--- |
| `CONFIGURACION` | Parámetros generales, año académico configurable, etapas, estructura de niveles/aulas y áreas | `CLAVE`, `VALOR`, `TIPO`, `DESCRIPCION`, `ACTUALIZADO_EN`, `ACTUALIZADO_POR` |
| `PADRON` | Padrón operativo ECRE sin exposición de DNI ni carga masiva al navegador | `ESTUDIANTE_ID`, `CODIGO_ESTUDIANTE`, `APELLIDOS`, `NOMBRES`, `NIVEL`, `GRADO`, `SECCION`, `ORDEN`, `ESTADO`, `ANIO_LECTIVO`, `ACTUALIZADO_EN` |
| `EVALUACIONES` | Evaluaciones configurables por año, etapa, nivel, grado, secciones, área, N.° de preguntas y alternativas | `EVALUACION_ID`, `ANIO_LECTIVO`, `ETAPA`, `NIVEL`, `GRADO`, `SECCIONES_HABILITADAS`, `AREA_CODIGO`, `AREA_NOMBRE`, `CANTIDAD_PREGUNTAS`, `ALTERNATIVAS`, `PERMITE_BLANCO`, `ESTADO`, `DESCRIPCION`, `ACTUALIZADO_EN` |
| `BLOQUES` | Configuración independiente del instrumento | `BLOQUE_ID`, `EVALUACION_ID`, `CODIGO_BLOQUE`, `NOMBRE_BLOQUE`, `ORDEN`, `CANTIDAD_PREGUNTAS`, `ALTERNATIVAS`, `PERMITE_BLANCO`, `OBLIGATORIO`, `ESTADO`, `VERSION`, `ACTUALIZADO_EN` |
| `RESPUESTAS` | Alternativas originales sin transformar, huella SHA-256 e idempotencia por solicitud | `REGISTRO_ID`, `SOLICITUD_ID`, `EVALUACION_ID`, `ANIO_LECTIVO`, `ETAPA`, `NIVEL`, `GRADO`, `SECCION`, `AREA_CODIGO`, `AREA_NOMBRE`, `ESTUDIANTE_ID`, `ESTUDIANTE_NOMBRE`, `CANTIDAD_PREGUNTAS`, `CONTEO_MARCADAS`, `CONTEO_BLANCO`, `RESPUESTAS_CADENA`, `RESPUESTAS_JSON`, `SESION_ID`, `ESTACION`, `FECHA_HORA_SERVIDOR`, `INTEGRIDAD_SHA256`, `ESTADO_REGISTRO`, `BLOQUE_ID`, `BLOQUE_VERSION`, `BLOQUE_CONFIG_JSON` |
| `SESIONES` | Autorizaciones temporales para el AIP (almacena únicamente `TOKEN_HASH` SHA-256) | `SESION_ID`, `TOKEN_HASH`, `CODIGO_PREFIJO`, `ANIO_LECTIVO`, `ETAPAS_PERMITIDAS`, `NIVELES_PERMITIDOS`, `GRADOS_PERMITIDOS`, `SECCIONES_PERMITIDAS`, `EVALUACIONES_PERMITIDAS`, `DESCRIPCION_AULA`, `ESTADO`, `CREADA_EN`, `EXPIRA_EN`, `CREADA_POR`, `CERRADA_EN` |
| `AUDITORIA` | Bitácora inmutable de eventos administrativos, envíos, reintentos y rechazos | `EVENTO_ID`, `FECHA_HORA_SERVIDOR`, `TIPO_EVENTO`, `ACTOR_TIPO`, `SESION_ID`, `ESTACION`, `EVALUACION_ID`, `ESTUDIANTE_ID`, `SOLICITUD_ID`, `RESULTADO`, `CODIGO`, `DETALLE` |

---

## 3. Instrucciones de instalación posterior (Google Sheets + Apps Script privado)

> **Importante:** Durante esta Fase Inicial no se ha creado ningún recurso en la nube institucional ni se almacenan IDs privados o credenciales en GitHub. Cuando se apruebe su puesta en marcha:

1. **Crear el libro privado en Google Drive:**
   - Cree una nueva Hoja de cálculo de Google denominada `ECRE_IE22375` con acceso restringido únicamente a la cuenta institucional administradora.
   - Copie el `Spreadsheet ID` de la barra de direcciones (o abra **Extensiones → Apps Script** directamente desde `ECRE_IE22375`).

2. **Cargar los archivos del proyecto Apps Script:**
   - En el editor de Google Apps Script:
     - Reemplace el contenido de `Código.gs` con `ecre/apps-script/Codigo.gs` (`Ctrl+A` → pegar → guardar).
     - Cree un archivo HTML llamado exactamente `Menu` (`Menu.html`) y pegue el contenido de `ecre/apps-script/Menu.html`.
     - Cree un archivo HTML llamado exactamente `Digitacion` (`Digitacion.html`) y pegue el contenido de `ecre/apps-script/Digitacion.html`.
     - En **Configuración del proyecto (⚙️)** marque *«Mostrar el archivo de manifiesto "appsscript.json" en el editor»* y copie `ecre/apps-script/appsscript.json`.

3. **Configurar credenciales administrativas privadas (fuera de GitHub):**
   - Opción recomendada desde el editor de Apps Script (una sola vez por el propietario):
     Cree temporalmente una función auxiliar en el editor o ejecute desde consola del propietario `motorEcre_().configurarClaveInicialPropietario('SU_CLAVE_SEGURA_AQUI', 'OPCIONAL_SPREADSHEET_ID')`, o bien defina en **Configuración del proyecto → Propiedades del script**:
     - `ECRE_SPREADSHEET_ID`: ID del libro `ECRE_IE22375` (opcional si el script está vinculado al libro).
     - `ECRE_ADMIN_EMAILS`: correo Google del administrador propietario.
   - Esto inicializa automáticamente las 7 hojas sin borrar datos previos.

4. **Implementar como Aplicación Web independiente:**
   - Haga clic en **Implementar → Nueva implementación → Aplicación web**.
   - **Ejecutar como:** *Yo (propietario del proyecto)*.
   - **Quién tiene acceso:** *Cualquier usuario* (para que las 15 PC del AIP no requieran cuentas Google individuales; el acceso real queda gobernado en el servidor por los códigos temporales de la hoja `SESIONES`).
   - Rutas disponibles:
     - `https://script.google.com/macros/s/<ID>/exec` → **Formulario de Digitación** (vista por defecto para AIP).
     - `https://script.google.com/macros/s/<ID>/exec?vista=menu` → **Menú Principal ECRE** (protegido por autenticación administrativa en servidor).

---

## 4. Ejecución del entorno local de demostración (datos ficticios)

Sirva el repositorio con cualquier servidor estático local y abra `/ecre/index.html`:

- **Clave administrativa sintética (Menú Principal Demo):** `DEMO-ECRE-22375`
- **Código de sesión temporal sintética (Digitación Demo):** `ECRE-DEMO01-AIP15`

---

## 5. Alcance pendiente para entregas posteriores

- Transformador oficial para formatos Excel DRE / UGEL.
- Carga de claves de respuestas y calificación automática.
- Estadísticas por niveles de logro, comparativos Entrada-Proceso-Salida y reportes institucionales.
- Integración controlada con el padrón institucional y el panel administrativo general.

### Instrumentos con bloques

La inicialización administrativa agrega la hoja BLOQUES y las columnas de versión que falten al final de las hojas existentes. Las filas históricas conservan sus valores, sus SHA y su posición. Antes de habilitar digitación, verificar los encabezados de RESPUESTAS en el orden documentado. Una evaluación sin filas de configuración usa el bloque virtual GENERAL y las reglas del instrumento anterior. Las filas antiguas sin identificador corresponden exclusivamente a General.

Configurar una fila por bloque y evaluación, con identificador estable, nombre, orden, cantidad de preguntas (1 a 200), alternativas separadas por comas, PERMITE_BLANCO y OBLIGATORIO (SI/NO), ESTADO (HABILITADO o CERRADO) y VERSION. Al rectificar el instrumento, incrementar la versión. Un bloque cerrado conserva sus registros. Cada envío guarda una copia de la configuración y su revisión; la versión no abre una segunda oportunidad de envío para el mismo bloque y estudiante.

En el menú administrativo, aplique el año y pulse **Preparar bloques iniciales** después de configurar EVALUACIONES. La operación solo agrega filas al año activo en evaluaciones de las áreas indicadas que carecen tanto de bloques como de respuestas. Se puede repetir al incorporar nuevas evaluaciones. Las alternativas iniciales se heredan de la evaluación o de la configuración general.

| Área | Bloques iniciales |
| --- | --- |
| Comunicación | Lectura (18), Escritura (7) |
| Matemática | Cuadernillo 1 (21), Cuadernillo 2 (21) |
| DPCC, Ciencias Sociales, Inglés y Ciencia y Tecnología | General (30 por área) |

Use un EVALUACION_ID distinto por instrumento de año, etapa, nivel, grado y área. Para editar, cierre las sesiones de digitación correspondientes y ajuste las filas de BLOQUES por EVALUACION_ID. Use ORDEN para reordenar y CERRADO para deshabilitar. Conserve los identificadores de bloques que ya tienen respuestas. Para un instrumento antiguo con respuestas sin configuración de bloque, cree una evaluación distinta si necesita cambiar su estructura. Las respuestas multibloque guardadas conservan la configuración de su revisión y su recibo puede verificarse con la solicitud original y una sesión autorizada.

Digitación elige automáticamente el único bloque habilitado y muestra el selector cuando hay varios. La demostración usa las mismas cantidades iniciales con datos ficticios y permite probar alternativas distintas por bloque.


### Motor de evaluaciones administrativo

**Configuración → Motor de evaluaciones → Consultar configuraciones** abre el editor. Inicialice / verifique las siete hojas antes de usar el motor en una instalación anterior. Se agregan `INSTRUMENTO_JSON` y `REEMPLAZA_ID` a EVALUACIONES, `INSTRUMENTOS_AUTORIZADOS` a SESIONES y `PLANTILLAS_INSTRUMENTOS` a CONFIGURACION. Las respuestas conservan sus 25 columnas.

1. Cree o seleccione un área, defina los niveles habilitados e indique el motivo para guardar. Los cambios de código reservan el código anterior como alias histórico.
2. Seleccione el instrumento o cree uno nuevo. Puede cargar la plantilla del área y editar o reordenar sus bloques. Puede guardar una configuración de bloques como plantilla editable del área.
3. Revise la vista previa y guarde con un motivo. **Copiar a otro contexto** prepara un instrumento independiente para otro grado, etapa o año.
4. **Exportar JSON** genera un respaldo del instrumento seleccionado, sin padrón, respuestas, sesiones ni credenciales. **Validar y previsualizar JSON** prepara un borrador y permite elegir un destino. Guardar importa como instrumento nuevo y rechaza contextos ya ocupados. El área y la estructura de destino deben existir.

Las evaluaciones gestionadas guardan su configuración en la misma fila de EVALUACIONES. Así la publicación y, cuando corresponde, la referencia a la versión que se reemplaza ocurren en una única operación de hoja. BLOQUES sigue siendo la fuente de las evaluaciones heredadas. Las operaciones administrativas y las escrituras de respuestas comparten el bloqueo de Apps Script. La revisión comparada al guardar evita que dos editores se sobrescriban.

Si existen respuestas, el editor exige **Crear nueva versión**. La versión anterior y sus respuestas permanecen en sus filas originales. La nueva versión tiene otro EVALUACION_ID y registra fecha, autor y motivo. Al generar una sesión se fijan las revisiones de los instrumentos que puede usar. Emita una sesión nueva después de editar o publicar una versión. Un borrador se conserva por sesión y se compara con el identificador y la revisión del bloque antes de aplicarlo. Los recibos históricos se verifican con la solicitud original, la configuración registrada y la sesión correspondiente.

**Demostración local completa:** desde la raíz, ejecute `node ecre/demo/serve-motor.cjs 8136` y abra `http://127.0.0.1:8136/Menu.html`. Use `DEMO-ECRE-22375` como clave ficticia. Esta demostración ejecuta el backend del repositorio con hojas en memoria y conserva cambios entre recargas mientras siga activo el proceso. Reiniciar el proceso repone las muestras ficticias. El demo estático anterior sigue disponible para la digitación.

En la demostración, los accesos **Ir a digitación** abren la etapa elegida. Para revisar las tres etapas con el mismo código, genere una sesión para **Todas las etapas habilitadas**. Hay evaluaciones ficticias para Entrada, Proceso y Salida. Seleccione un estudiante antes de marcar por teclado o mouse. Los borradores se conservan por sesión y etapa.

### Jornadas de digitación

Desde Entrada, Proceso o Salida, pulse **Iniciar digitación**. Seleccione el nivel y los grados. Entre los grados elegidos, marque solo las secciones que participarán o use **Todas las secciones**. Revise el resumen y pulse **Iniciar jornada**. Las opciones de vigencia son 1, 2, 3 y 4 horas o una duración personalizada de 10 a 720 minutos. Las horas de vencimiento del menú se muestran en America/Lima.

La jornada autoriza únicamente grupos con estudiantes activos y al menos un instrumento habilitado en la etapa seleccionada. El servidor calcula de nuevo esas combinaciones antes de almacenar la jornada y fija el alcance exacto por evaluación. Los grados y secciones solo son válidos juntos cuando existe esa combinación. El contador de bloques recibidos representa envíos individuales y no exámenes completos.

**Copiar enlace autorizado** copia la URL completa para distribuirla solo a las estaciones autorizadas. El código temporal también permite la entrada manual. Los enlaces de la demostración con 127.0.0.1 sirven en la misma computadora. **Cerrar digitación** revoca la autorización sin borrar respuestas ya recibidas ni el borrador del navegador. El Motor de evaluaciones y las operaciones de hojas se encuentran en **Configuración administrativa**.

La demostración local completa genera tres estudiantes ficticios activos por grupo de la estructura configurada. Incluye Primaria de 1.º a 6.º y Secundaria de 1.º a 5.º, con todas las áreas que corresponden a cada nivel y las plantillas de bloques para Entrada, Proceso y Salida.
