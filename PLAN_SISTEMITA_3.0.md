# PLAN_SISTEMITA_3.0.md — Arquitectura Limpia para la I.E. N.° 22375 “Santa Rosa”

> **Propósito:** Especificación técnica y hoja de ruta para construir **Sistemita 3.0** en un repositorio limpio desde cero para el siguiente periodo/año escolar, mientras **Sistemita 2.0** queda congelado y estable en producción.
> **Principio rector:** Conservar el 100 % de las reglas de negocio institucionales ya validadas en campo (~245 KB de lógica pura) y eliminar el 100 % de los monolitos HTML duplicados, las capas heredadas puenteadas (`savereg` / A1 / B1) y los snapshots `git show` de CI.

---

## 1. Stack y principios arquitectónicos de Sistemita 3.0

* **Frontend:** HTML5 semántico (cascarones de `< 200` líneas por módulo) + **ES Modules nativos (`type="module"`) sin bundler** (despliegue directo en GitHub Pages) + CSS compartido / Tailwind.
* **Backend:** Google Apps Script con **Google Sheets API v4 (`Sheets.Spreadsheets.Values.batchGet` / `batchUpdate`)** habilitada por defecto.
* **Almacenamiento y caché:** Google Sheets particionado por bimestre y entidad + `CacheService` (índices y lecturas frecuentes) + `PropertiesService` (secretos y credenciales administrativas) + `localStorage`/`sessionStorage` con aislamiento estricto por cuenta (`user`) y estrategia **render local inmediato + refresco asíncrono en segundo plano**.
* **Pruebas y CI:** `node --test` con **pruebas unitarias y de contrato sobre comportamiento**, prohibiendo comparaciones textuales contra `git show <commit_antiguo>`.
* **Reglas institucionales innegociables (heredadas de `AGENTS.md`):**
  1. **Admin es la única fuente de verdad:** docentes, relación exacta `área -> aula(s)` en Secundaria y Primaria, estado de bimestres (`abierto` / `cerrado` / `bloqueado`) y padrón oficial (`EstudiantesBase`).
  2. **Cantidad de estudiantes:** siempre calculada desde el padrón oficial del bimestre; nunca editable manualmente.
  3. **Categorías CNEB:** `C` (Inicio, exige conclusión descriptiva), `B` (Proceso), `A` (Logrado, clave interna `previsto` compatible donde aplique), `AD` (Destacado), preservando `origen: 'letra' | 'numero'` y la prioridad de nota directa en **Promedios** sobre el cálculo de **Calificar**.
  4. **Móvil primero:** controles táctiles `>= 44 px`, barras desplazables horizontalmente sin cabeceras sticky que tapen la tabla de trabajo y puente `HtmlService` activo para Safari/iPhone.

---

## 2. Esqueleto modular del nuevo repositorio (`sistemita-3`)

```text
sistemita-3/
├── index.html                        # Login unificado y lanzador de módulos (<150 líneas)
├── admin.html                        # Panel Admin: Docentes, Padrón SIAGIE, Bimestres, Horarios (<220 líneas)
├── registro.html                     # Registro Auxiliar: Calificar, Promedios, Asistencia, Resumen (<220 líneas)
├── matriz.html                       # Matriz Consolidada ÚNICA parametrizada (Primaria + Secundaria)
├── transversales.html                # Consolidación de Tutor de Competencias Transversales
├── auxiliar.html                     # Asistencia de ingreso por lector QR y reportes WhatsApp
├── photochecks.html                  # Generación e impresión de fotochecks QR por padrón bimestral
├── aula_innovacion.html              # Programación mensual/anual y estadísticas UGEL del AIP
├── sw.js                             # Service Worker network-first con precarga estática versionada
├── manifest.json                     # Metadatos PWA e íconos institucionales
├── CNAME                             # Dominio institucional
│
├── styles/
│   ├── layout-shells.css             # Contenedores responsivos (auth, ops, work, wide)
│   ├── components.css                # Botones >=44px, chips, tablas académicas, toasts
│   └── print.css                     # Reglas A4 vertical/horizontal y reserva de firmas (40 mm)
│
├── src/
│   ├── core/                         # Infraestructura transversal (sin duplicar en cada HTML)
│   │   ├── api-client.js             # Cliente único POST text/plain + reintentos + manejo de errores
│   │   ├── session.js                # Lectura/validación única de sesión, token y expiración (reemplaza 5 ses())
│   │   ├── permissions.js            # Motor único área -> aula(s), grados Primaria y estados de bimestre
│   │   ├── login-bridge.js           # [TRASPLANTE] Puente HtmlService para Safari/iOS ITP
│   │   ├── students.js               # [TRASPLANTE] Cliente protegido y caché de padrón por sesión/bimestre
│   │   ├── student-identity.js       # [TRASPLANTE] Normalización de identidad estudiantil
│   │   └── academic-identity.js      # [TRASPLANTE] Resolución canónica id:<SIAGIE> y alias
│   │
│   ├── domain/                       # Reglas pedagógicas CNEB puras (100% testeables en Node sin DOM)
│   │   ├── registro-academic-model.js # [TRASPLANTE] Catálogo oficial de áreas/competencias y validación
│   │   ├── registro-evaluation.js    # [TRASPLANTE] Escala 0-20 <-> C/B/A/AD y promedios
│   │   ├── registro-grading.js       # [TRASPLANTE] Precedencia nota directa vs calculada
│   │   └── conclusion-suggestions.js # [TRASPLANTE] Sugerencias pedagógicas de conclusiones descriptivas
│   │
│   ├── registro/                     # Controladores UI y sincronización del Registro Auxiliar
│   │   ├── registro-notas2.js        # [TRASPLANTE] Estado CAS independiente por panel
│   │   ├── registro-notas2-prefetch.js # [TRASPLANTE] Precarga progresiva de áreas del docente
│   │   ├── registro-transversales.js # [TRASPLANTE] Panel de aporte transversal del docente de área
│   │   ├── panel-calificar.js        # Sesiones, capacidades, grilla de evidencias y modo letra/0-20
│   │   ├── panel-promedios.js        # Notas finales, carga masiva, conclusiones e histórico I-III
│   │   ├── panel-asistencia.js       # Fechas de sesión y marcas P/T/F/J por aula/área
│   │   ├── panel-resumen-print.js    # Resumen referencial y los 4 formatos oficiales de impresión A4
│   │   └── app-registro.js           # Orquestador de contexto, selectores y barra de estado
│   │
│   ├── matriz/                       # Motor único para Primaria y Secundaria
│   │   ├── matriz-config.js          # Parámetros declarativos por nivel (primaria vs secundaria)
│   │   ├── matrix-teachers.js        # [TRASPLANTE] Docente responsable desde Admin
│   │   ├── matrix-registry-import.js # [TRASPLANTE] Importación exacta desde Registro por sección
│   │   ├── matriz-charts.js          # Gráficos Chart.js, modo exposición y consolidado de grado
│   │   ├── matriz-comparativo.js     # Comparativo A vs B y resumen multisección Admin
│   │   └── app-matriz.js             # Controlador principal de matriz.html
│   │
│   ├── transversales/
│   │   └── transversales-client.js   # [TRASPLANTE] Vista Tutor: consolidación, justificación y cierre
│   │
│   ├── auxiliar/
│   │   ├── auxiliar-permissions.js   # [TRASPLANTE] Permisos por nivel del auxiliar
│   │   ├── auxiliar-admin.js         # [TRASPLANTE] ABM de cuentas de auxiliar en Admin
│   │   ├── horario-ingreso.js        # Reglas únicas de horario regular/extras y cálculo P/T
│   │   └── app-auxiliar.js           # Escáner QR, lista local-first, cierre diario y WhatsApp
│   │
│   ├── aip/
│   │   ├── aip-colegiado.js          # [TRASPLANTE] Reglas de trabajo colegiado
│   │   ├── aip-distribucion.js       # [TRASPLANTE] Motor de rondas y distribución equitativa anual
│   │   ├── aip-estadisticas.js       # [TRASPLANTE] Métricas mensuales y reportes UGEL
│   │   ├── aip-paquete.js            # [TRASPLANTE] Codificación/importación de horarios ASC/paquetes
│   │   └── app-aip.js                # Controlador UI de aula_innovacion.html
│   │
│   └── admin/
│       ├── students-migration.js     # [TRASPLANTE] Importador y validador de nóminas SIAGIE CSV/Excel
│       └── app-admin.js              # Gestión de docentes, bimestres, padrón, horarios y respaldos
│
├── vendor/
│   ├── qrcodejs.min.js               # [TRASPLANTE] Librería QR local sin dependencia CDN
│   └── qrcodejs-LICENSE.txt          # [TRASPLANTE] Licencia MIT
│
├── apps-script/                      # Proyecto clasp limpio (sin savereg legado ni particionadores de 49k)
│   ├── appsscript.json               # Manifiesto con servicio avanzado Google Sheets API v4 habilitado
│   ├── Router.gs                     # Único punto de entrada doGet / doPost y despacho por acción
│   ├── Auth.gs                       # HMAC-SHA256, PropertiesService, login y HtmlService bridge
│   ├── Permisos.gs                   # Validación central área->aula, rol y estado de bimestre
│   ├── Padron.gs                     # Lectura/escritura CAS de Estudiantes_Base y Docentes_Acceso
│   ├── SheetsRepo.gs                 # Abstracción Sheets v4 (batchGet/batchUpdate) + índice en CacheService
│   ├── RegistroService.gs            # Guardado granular por panel y bimestre (sin celdas >2 KB)
│   ├── MatrizService.gs              # Lectura/escritura de Matriz Consolidada por área/aula
│   ├── TransversalesService.gs       # Aportes por área y consolidado oficial del Tutor
│   ├── AsistenciaService.gs          # Asistencia QR compactada por aula-día y cierre bimestral
│   ├── AipService.gs                 # Sincronización de planificación AIP
│   └── AcademicIdentity.gs           # [TRASPLANTE] Espejo backend de academic-identity.js
│
└── tests/                            # Pruebas rápidas de comportamiento (0 snapshots git show)
    ├── domain/
    ├── permissions/
    ├── registro-cas/
    ├── matriz-unificada/
    └── backend-contracts/
```

---

## 3. Inventario exacto de trasplante (~245 KB reutilizados desde Sistemita 2.0)

### 3.1 Archivos que se copian íntegros (sin reescribir su lógica interna)

| Archivo origen en Sistemita 2.0 | Destino en Sistemita 3.0 | Tamaño | Función validada que conserva |
| :--- | :--- | :---: | :--- |
| `student-identity.js` | `src/core/student-identity.js` | 3.5 KB | Normalización de nombres, tildes y cruce seguro de identidad |
| `academic-identity.js` | `src/core/academic-identity.js` + `apps-script/AcademicIdentity.gs` | 6.0 KB | Claves canónicas `id:<SIAGIE>`, proyección de alias y detección de conflictos |
| `students.js` | `src/core/students.js` | 15.0 KB | Carga protegida del padrón bimestral en sesión y puente `students-v1` |
| `login-bridge.js` | `src/core/login-bridge.js` | 4.7 KB | Canal `postMessage` con `nonce` hacia `HtmlService` (Safari/iPhone) |
| `registro-academic-model.js` | `src/domain/registro-academic-model.js` | 8.8 KB | Catálogo oficial CNEB Primaria/Secundaria y validación de payloads |
| `registro-evaluation.js` | `src/domain/registro-evaluation.js` | 2.7 KB | Conversión `0–20` ↔ `C/B/A/AD`, `promedioNums` y competencias transversales |
| `registro-grading.js` | `src/domain/registro-grading.js` | 2.5 KB | Precedencia de nota directa en Promedios sobre cálculo de Calificar |
| `conclusion-suggestions.js` | `src/domain/conclusion-suggestions.js` | 5.2 KB | Sugerencias pedagógicas editables para conclusiones descriptivas |
| `registro-notas2.js` | `src/registro/registro-notas2.js` | 11.3 KB | Máquina de estados CAS independiente por panel (`calificar`/`promedios`/`asistencia`) |
| `registro-notas2-prefetch.js` | `src/registro/registro-notas2-prefetch.js` | 10.7 KB | Cola de precarga en segundo plano para cambio instantáneo de área |
| `registro-transversales.js` | `src/registro/registro-transversales.js` | 21.6 KB | Captura y envío CAS de aportes transversales desde el Registro docente |
| `transversales-client.js` | `src/transversales/transversales-client.js` | 27.4 KB | Mesa de consolidación del Tutor, sugerencia modal y bloqueo de pendientes |
| `matrix-teachers.js` | `src/matriz/matrix-teachers.js` | 4.0 KB | Resolución oficial del docente responsable según asignaciones de Admin |
| `matrix-registry-import.js` | `src/matriz/matrix-registry-import.js` | 11.3 KB | Cálculo de conteos `C/B/A/AD` desde Registro sin mezclar secciones A y B |
| `auxiliar-permissions.js` | `src/auxiliar/auxiliar-permissions.js` | 1.3 KB | Restricción de vistas y escrituras según niveles autorizados al auxiliar |
| `auxiliar-admin.js` | `src/auxiliar/auxiliar-admin.js` | 4.3 KB | Panel administrativo de cuentas y contraseñas hash de auxiliares |
| `students-migration.js` | `src/admin/students-migration.js` | 14.6 KB | Lectura y saneamiento de nóminas oficiales SIAGIE (traslados, grados, secciones) |
| `aip-colegiado.js` | `src/aip/aip-colegiado.js` | 4.7 KB | Validación y reserva horaria de trabajo colegiado |
| `aip-distribucion.js` | `src/aip/aip-distribucion.js` | 30.0 KB | Algoritmo equitativo de rondas adaptativas y bloques consecutivos AIP |
| `aip-estadisticas.js` | `src/aip/aip-estadisticas.js` | 5.6 KB | Tablas de cobertura docente/sección y detección de excesos mensuales |
| `aip-paquete.js` | `src/aip/aip-paquete.js` | 2.6 KB | Empaquetado e importación de horarios base del AIP |
| `layout-shells.css` | `styles/layout-shells.css` | 0.6 KB | Contenedores fluidos de pantalla aislados de `@media print` |
| `vendor/qrcodejs.min.js` (+ licencia) | `vendor/qrcodejs.min.js` | 20.6 KB | Renderizado local de códigos QR para fotochecks |
| **Subtotal archivos directos** | **24 archivos** | **~219 KB** | *(Se envuelven o exportan en `window.*` / ESM sin alterar sus algoritmos)* |

### 3.2 Bloques selectos que se extraen limpios de `apps-script/Codigo.js` (~26 KB)
1. **Autenticación HMAC y puente (`Auth.gs`, ~10 KB):** `firmarToken_`, `validarToken_`, `compararSeguro_`, `hashAuxiliarPass_`, `responderLogin_`, `loginBridgeVista_`, `loginBridgeFrame_`.
2. **Autorización académica (`Permisos.gs`, ~7 KB):** `contextoEscritura_`, `autorizarEscritura_`, `puedeLeerContexto_`, `asignacionesPrimaria_`, `tutorAulas_`, `bimestreAbierto_`.
3. **Padrón y configuración cacheada (`Padron.gs`, ~9 KB):** `obtenerDocentesConfig_` (`CacheService` 6 h), `obtenerPeriodosConfig_`, `leerPadronEstudiantes_`, `estudiantesRuta_`.

> **Qué NO se trasplanta:** `savereg` legado, `archivarHistorialAcademico_`, `_ieTransversalParte`, `primaria.html`/`secundaria.html` inline (594 KB), `aula_innovacion.js` huérfano, `registro-reconcile.js` A1/B1 y los 59 archivos `*-boundary.cjs` / `*-snapshot.cjs`.

---

## 4. Unificación de Primaria y Secundaria en una sola Matriz (`matriz.html`)

En *Sistemita 2.0*, `primaria.html` (286 KB) y `secundaria.html` (308 KB) duplican el 90 % del código. En *Sistemita 3.0* existirá **un único módulo `matriz.html`** (`matriz.html?nivel=primaria` o `matriz.html?nivel=secundaria`, manteniendo páginas puente de 10 líneas en `primaria.html` y `secundaria.html` si se desea conservar enlaces antiguos).

### 4.1 Tabla de parametrización declarativa (`src/matriz/matriz-config.js`)

| Dimensión | `nivel = "primaria"` | `nivel = "secundaria"` | Cómo lo resuelve el motor único `app-matriz.js` |
| :--- | :--- | :--- | :--- |
| **Grados** | `1°` a `6°` (`PRIMERO`..`SEXTO`) | `1°` a `5°` (`PRIMERO`..`QUINTO`) | Renderiza chips de grado desde `CONFIG[nivel].grados` filtrados por `permissions.gradosVisibles(sesion)`. |
| **Secciones por grado** | Dinámicas desde `Estudiantes_Base` (ej. `ÚNICA` o `A`/`B` si un grado se desdobla) | Dinámicas desde `Estudiantes_Base` (ej. `1°–4°: A, B`; `5°: ÚNICA`) | **Cero secciones hardcodeadas:** si el grado activo tiene 1 sección, fija `ÚNICA` y oculta el selector; si tiene `>= 2`, muestra los botones de sección. |
| **Áreas y competencias** | Catálogo CNEB Primaria (`registro-academic-model.js`) | Catálogo CNEB Secundaria (`registro-academic-model.js`) | Lee un único catálogo compartido entre Registro Auxiliar y Matriz (imposible que un nombre de competencia difiera entre módulos). |
| **Filtro docente `área -> aula`** | `asignaciones[area]` (o todas las áreas de sus `grados` si es docente de aula general) | Estricto `asignaciones[area].includes("grado|seccion")` | Usa el mismo helper `permissions.areasDeAula(sesion, nivel, grado, seccion)` en Matriz, Registro y Comparativo. |
| **Comparativo y Resumen de Grado** | Se habilita automáticamente si un grado tiene `>= 2` secciones | Habilitado para Admin/Director o docente con `>= 2` secciones en la misma área y grado | Un solo componente `matriz-comparativo.js` + `matriz-charts.js` gobernado por `seccionesComparables.length >= 2`. |
| **Tema visual** | Paleta institucional cálida/esmeralda Primaria | Paleta institucional índigo/azul Secundaria | Variables CSS en `<body data-nivel="primaria|secundaria">` (`--accent`, `--accent-soft`). |

---

## 5. Rediseño de Google Sheets y Apps Script (Adiós al límite de 49,000 caracteres y al candado global)

### 5.1 Causa raíz en Sistemita 2.0
1. **Techo de 50,000 caracteres:** `RegistroNotas` guardaba todas las sesiones, evidencias, promedios, conclusiones descriptivas de hasta 2,000 caracteres, asistencia e historial de un curso entero dentro de **una sola celda JSON**.
2. **Cuello de botella global:** `LockService.getScriptLock()` bloqueaba todo el script durante lecturas completas `getDataRange().getValues()` e incluso durante respaldos `DriveApp.createFile()`, poniendo en fila a docentes de aulas que no tenían ninguna relación entre sí.

### 5.2 Nuevo esquema tabular particionado por Bimestre (`B1`, `B2`, `B3`, `B4`)

Ninguna celda vuelve a superar **~1.5 – 2.5 KB** (20 a 30 veces por debajo del límite físico de Google Sheets):

| Pestaña en Google Sheets | Clave primaria (`col A`) | Columnas de la fila | Tamaño máx. por celda JSON/texto |
| :--- | :--- | :--- | :---: |
| `Config_Sistema` | `parametro` | `parametro \| valorJSON \| version \| updatedAt \| updatedBy` (bimestres, horarios, política) | `< 1 KB` |
| `Docentes_Acceso` | `user` | `user \| passHash \| nombre \| nivel \| activo \| asignacionesJSON \| tutorAulasJSON \| updatedAt` | `< 1.5 KB` |
| `Estudiantes_Base` | `idSiagie` | `idSiagie \| dni \| apellidosNombres \| nivel \| grado \| seccion \| orden \| estadoB1 \| estadoB2 \| estadoB3 \| estadoB4 \| updatedAt` | Texto plano (`< 120 chars`) |
| `Reg_Sesiones_B1..B4` | `contextoKey` (`nivel\|\|bim\|\|grado\|\|sec\|\|area`) | `contextoKey \| docenteUser \| versionCalificar \| updatedAt \| sesionesMetaJSON \| capsSelJSON \| calificarEstadoJSON` *(solo metadatos de sesiones, sin notas)* | `< 2.5 KB` |
| `Reg_Evidencias_B1..B4` | `contextoKey\|\|sesionId` | `filaKey \| contextoKey \| sesionId \| versionCalificar \| updatedAt \| notasMapaJSON` *(`{"idSiagie": {"v":16,"o":"numero"}}` para ~30 alumnos)* | **`~0.9 KB`** |
| `Reg_Promedios_B1..B4` | `contextoKey\|\|compIdx` | `filaKey \| contextoKey \| compIdx \| trabajada \| versionPromedios \| updatedAt \| finalesMapaJSON` *(`{"idSiagie": {"n":"A","v":15,"o":"letra"}}`)* | **`~0.9 KB`** |
| `Reg_Conclusiones_B1..B4` | `contextoKey\|\|compIdx\|\|idSiagie` | `filaKey \| contextoKey \| compIdx \| idSiagie \| nivelLogro \| conclusionTexto \| updatedAt` *(1 celda de texto plano por conclusión descriptiva)* | **`<= 2.0 KB`** (texto legible en Sheets) |
| `Reg_Asistencia_B1..B4` | `contextoKey\|\|fechaISO` | `filaKey \| contextoKey \| fechaISO \| estadoFecha \| versionAsis \| updatedAt \| marcasMapaJSON` *(`{"idSiagie":"P"}`)* | **`~0.6 KB`** |
| `Trans_Aportes_B1..B4` | `aulaKey\|\|area` | `filaKey \| aulaKey \| area \| docenteUser \| version \| updatedAt \| aportesMapaJSON` | `~1.8 KB` |
| `Trans_Final_B1..B4` | `aulaKey\|\|idSiagie` | `filaKey \| aulaKey \| idSiagie \| tutorUser \| version \| versionAportes \| estado \| ticJSON \| gestionaJSON` | `~1.2 KB` |
| `Matriz_Resumen_B1..B4` | `contextoKey` | `contextoKey \| nivel \| grado \| seccion \| area \| docente \| totalPadron \| version \| updatedAt \| conteosCompJSON` | `~0.8 KB` |
| `Asis_Ingreso_B1..B4` | `fechaISO\|\|nivel\|\|grado\|\|seccion` | `aulaDiaKey \| fechaISO \| nivel \| grado \| seccion \| version \| updatedAt \| marcasHoraMapaJSON` *(1 fila por aula-día en vez de 35 filas individuales)* | `~1.8 KB` (reduce 94 % de filas/año) |

### 5.3 Estrategia de concurrencia sin candado global bloqueante (`SheetsRepo.gs`)

1. **Lectura multirrango en 1 sola llamada (`Sheets.Spreadsheets.Values.batchGet`):**
   Al abrir un bimestre `B`, el backend consulta únicamente las pestañas `*_B{n}` en una sola petición `batchGet` (< 300 ms) y nunca barre los otros tres bimestres.
2. **Índice `filaKey -> rowNumber` en `CacheService`:**
   `SheetsRepo.gs` mantiene en `CacheService` (TTL 6 h) el mapa de números de fila de la pestaña activa. Actualizar una sesión o promedio existente escribe directo en `'Reg_Promedios_B1!A' + row + ':G' + row` mediante `Sheets.Spreadsheets.Values.batchUpdate` sin escanear toda la hoja.
3. **Eliminación del cuello de botella de `LockService.getScriptLock()`:**
   * **Validación, autenticación HMAC y lectura de padrón:** ocurren **100 % fuera de cualquier lock**.
   * **Lease granular por contexto (`CacheService`):** antes de escribir en `2°A Matemática`, el backend verifica un candado lógico `CTX_LOCK::secundaria||I||2||A||Matemática` + versión CAS (`versionPanel`). Así, el docente de `2°A Matemática` y la docente de `5°Única CyT` actualizan sus rangos disjuntos en paralelo sin esperarse mutuamente.
   * **Micro-lock físico (`LockService.getDocumentLock()`, `< 80 ms`) exclusivo para `INSERT` de filas nuevas:** solo se adquiere en el instante exacto de reservar índices de filas nuevas al final de una hoja para recalcular `lastRow` sin colisión, liberándolo de inmediato.
   * **Cero operaciones `DriveApp` dentro de transacciones de guardado:** los respaldos JSON completos pasan a un trigger nocturno automático (`timeBased` a las 02:00 a. m.) o exportación explícita desde Admin.

---

## 6. Plan de construcción en 4 Fases cortas (100 % con Antigravity)

### Fase 1 — Cimientos, Autenticación, Admin y Backend Sheets v4 (Semana 1)
* **Objetivo:** Repositorio `sistemita-3` operativo con login real, sesiones firmadas, gestión de docentes/bimestres y padrón `Estudiantes_Base` sobre el nuevo `SheetsRepo.gs`.
* **Entregables:**
  1. Estructura base (`styles/`, `src/core/`, `apps-script/{Router,Auth,Permisos,Padron,SheetsRepo}.gs`, `.github/workflows/ci.yml`).
  2. Trasplante de `login-bridge.js`, `students.js`, `student-identity.js`, `academic-identity.js` y `students-migration.js`.
  3. `index.html` y `admin.html` modulares (con contraseñas en hash, relación `área -> aula(s)` y control de bimestres).
  4. Suite `tests/permissions/` y `tests/backend-contracts/` probando autenticación, expiración, revocación y reglas de bimestre.

### Fase 2 — Registro Auxiliar Modular y Guardado Granular por Panel (Semana 2)
* **Objetivo:** `registro.html` limpio (< 220 líneas) con experiencia local-first instantánea y guardado tabular sin techo de 49,000 caracteres.
* **Entregables:**
  1. Trasplante de `registro-academic-model.js`, `registro-evaluation.js`, `registro-grading.js`, `conclusion-suggestions.js`, `registro-notas2.js` y `registro-notas2-prefetch.js`.
  2. Controladores `panel-calificar.js`, `panel-promedios.js`, `panel-asistencia.js` y `panel-resumen-print.js` (conservando los 4 reportes A4 con escudo y espacio de firmas de 40 mm).
  3. `RegistroService.gs` escribiendo en `Reg_Sesiones_B*`, `Reg_Evidencias_B*`, `Reg_Promedios_B*`, `Reg_Conclusiones_B*` y `Reg_Asistencia_B*` con control CAS por panel.
  4. Pruebas automatizadas de concurrencia multi-PC, modo Letras vs `0–20` y conclusiones obligatorias en `C`.

### Fase 3 — Matriz Consolidada Única (Primaria + Secundaria) y Transversales (Semana 3)
* **Objetivo:** Eliminar los ~600 KB duplicados de matrices y activar el flujo completo de Competencias Transversales.
* **Entregables:**
  1. `matriz.html` única parametrizada por `matriz-config.js`, trasplantando `matrix-teachers.js` y `matrix-registry-import.js`.
  2. Modo Exposición, Comparativo entre secciones (`A vs B`), Consolidado de Grado Admin e impresión limpia.
  3. `transversales.html` + trasplante de `registro-transversales.js` y `transversales-client.js` conectados a `Trans_Aportes_B*` y `Trans_Final_B*` (`TransversalesService.gs`).

### Fase 4 — Auxiliar QR, Fotochecks, AIP, PWA Offline y Apertura Anual (Semana 4)
* **Objetivo:** Completar módulos operativos, modo offline seguro y herramienta de transición de año escolar.
* **Entregables:**
  1. `auxiliar.html` + `AsistenciaService.gs` usando el nuevo modelo compacto por `aula-día` (`Asis_Ingreso_B*`), lector QR compatible con iPhone y reportes WhatsApp; más `photochecks.html` con `vendor/qrcodejs.min.js`.
  2. `aula_innovacion.html` modularizado trasplantando intactos `aip-colegiado.js`, `aip-distribucion.js`, `aip-estadisticas.js` y `aip-paquete.js`.
  3. `sw.js` network-first validado contra corrupción HTML/JS y script administrativo **Apertura de Año Escolar** (migra de un clic `Docentes_Acceso` y `Estudiantes_Base` desde el libro 2026 al nuevo libro limpio 2027 sin arrastrar celdas históricas).
