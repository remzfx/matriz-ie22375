# REGLAS_ANTIGRAVITY.md — I.E. N.° 22375 "Santa Rosa"

## REGLAS PERMANENTES DEL PROYECTO
1. NO re-auditar ni volver a validar módulos o flujos que ya estén marcados como "VALIDADO" en el registro de abajo, a menos que el usuario lo pida explícitamente o que un cambio actual los toque de forma directa.
2. Antes de editar, inspeccionar SOLO los archivos estrictamente necesarios para la tarea actual. No leer todo el repositorio completo en cada turno.
3. No modificar pruebas snapshot ni ejecutar suites de pruebas globales de módulos no relacionados con el cambio actual.
4. Al terminar una tarea que el usuario confirme como funcional, actualizar la sección "MÓDULOS VALIDADOS" de este archivo con la fecha y el resumen breve en una línea.

## MÓDULOS VALIDADOS (NO volver a revisar ni modificar)
- [VALIDADO] Primaria (Anexo N° 3): guardado, asistencia, firmas digitales PNG/JPG, vista oficial A4 PDF y carga de notas por competencias de 1° a 6° en NOTAS_ACTAS.
- [VALIDADO] Secundaria (Anexo N° 3): guardado, asistencia, conducta 0–20 (BANCO_CONDUCTA), firmas digitales PNG/JPG y vista oficial A4 PDF.
- [VALIDADO] Higiene de código / limpieza previa en rama main (PLAN_SISTEMITA_3.0.md).
- [VALIDADO] (2026-12-26) Rol Director y Panel exclusivo Anexo N° 3: gestión de cuentas con hash en Admin → Director (ConfigSistema), login aislado con revocación de sesión y tarjetas externas Primaria/Secundaria en pestaña nueva sin iframe.
