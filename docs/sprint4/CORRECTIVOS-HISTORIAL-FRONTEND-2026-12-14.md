# Correctivos e historial de mantenimiento

Implementación frontend: 14/12/2026, America/Lima. Ampliación del trabajo de Mi perfil y Calendario en el mismo PR #79, con un nuevo commit sobre `99022ab`.

## Alcance autorizado y contratos revisados

Erick pidió completar dos espacios adicionales desde el frontend, conservando backend y BD. Se implementaron Correctivos e Historial de mantenimiento sobre los GET ya presentes. El nuevo dashboard general y popup de Hans no se modifican. No se crean eventos, estados ni datos de aceptación para completar visualmente estas pantallas.

Se revisaron `IncidenciaServiceImpl.findIncidenciasAsignadas`, `IncidenciaRepository.findByResponsableActualId`, las entidades de tarea e intervención y los contratos utilizados por el frontend. La consulta de incidencias asignadas filtra por responsable actual y no excluye estados cerrados en la consulta revisada. El endpoint está disponible para mantenimiento/seguridad, pero estas nuevas pantallas técnicas se limitan a mantenimiento y administración.

| Vista | Actor | Ruta |
| --- | --- | --- |
| Correctivos | Mantenimiento | `/mantenimiento/correctivos` |
| Correctivos | Administración | `/administrador/mantenimiento/correctivo` |
| Historial de atenciones | Mantenimiento; consulta administrativa permitida | `/mantenimiento/historial` |

El historial de activos administrativo existente, `/administrador/mantenimiento/historial`, conserva su componente y funcionamiento. No se sustituye por esta vista personal de atenciones.

## Correctivos

La pantalla organiza las incidencias existentes para revisar su atención; no crea una nueva entidad ni un proceso adicional de mantenimiento correctivo. Un técnico consulta **GET `/incidencia/asignadas`** y solo presenta registros cuyo responsable actual coincide con su perfil. Administración consulta **GET `/incidencia`**, porque el endpoint de asignadas revisado no admite al administrador.

Incluye búsqueda por código, descripción, activo, ubicación o responsable, filtro por el estado recibido y navegación al detalle existente según rol. La fecha mostrada es `fechaReporte`; una fecha ausente no se completa con hoy. Los formularios y cambios de estado continúan en los detalles ya implementados, con sus reglas existentes.

## Historial

La consulta exige respuestas válidas de **GET `/tarea-preventiva`**, **GET `/intervencion-preventiva`** y la consulta de incidencias correspondiente al rol. Todos los GET llevan Bearer Firebase. Si falla una fuente, se muestra error de consulta; no se confirma un historial vacío ni completo a partir de las otras fuentes.

- **Preventivos:** se muestran intervenciones realmente recuperadas y relacionadas con una tarea disponible. Para mantenimiento, la tarea debe estar asignada actualmente a ese perfil. Se conservan el ejecutor de la intervención y `ejecutadoEn`; no se atribuye el trabajo al responsable actual por defecto. Dos intervenciones distintas de la misma tarea permanecen como registros separados.
- **Correctivos:** se incluyen incidencias actualmente SOLUCIONADA o CERRADA y se muestra su `fechaSolucion`, identificada como fecha de solución. La fecha del reporte, el cierre o `actualizadoEn` no se emplean como sustitutos de esa marca. Un caso reabierto no se presenta como atención finalizada solo por conservar una fecha de solución anterior.
- Una tarea EJECUTADA sin intervención recuperable genera un aviso, no una intervención ficticia. Una intervención cuya tarea no esté disponible también se informa sin inventar una relación. Las marcas ausentes o inválidas se muestran como no disponibles y se ordenan al final.

La vista ofrece búsqueda y selección de preventivo/correctivo. No reconstruye toda la auditoría del sistema. En el perfil técnico, su alcance depende de las asignaciones actuales: si una tarea se reasigna, esta consulta no garantiza recuperar todo el historial personal anterior del ejecutor. Una auditoría histórica independiente de asignaciones requeriría un contrato específico.

## Acceso y comportamiento

Se retiran las rutas correspondientes de los generadores de pantallas pendientes y se conservan guardas por rol. El menú técnico muestra sus cuatro opciones reales para mantenimiento/administración. Residentes y seguridad reciben un acceso al seguimiento de incidencias de su cuenta, en lugar de accesos técnicos que les serían rechazados. No se cambian roles ni permisos del servidor.

Se separan carga, error, vacío real y filtros sin coincidencias. Un refresco fallido retira los resultados anteriores y permite reintentar. Las respuestas antiguas, recibidas después de abandonar la pantalla o para otro perfil no reponen registros. Los datos mal formados, IDs duplicados o estados de incidencia no verificables producen error; no se convierten en ausencia de datos.

Las vistas de consulta no hacen POST, PUT, PATCH ni DELETE. Los controles del frontend complementan la navegación y no acreditan por sí mismos autorización o aislamiento de datos en el servidor.

## Verificación ejecutada

| Comprobación | Resultado |
| --- | --- |
| `node scripts/sprint4-test/run-pantallas.cjs` | 30 pruebas controladas aprobadas: 13 de perfil/calendario y 17 nuevas de actividad |
| Plantillas de las pantallas y del menú | Compilación Angular estricta aprobada dentro del ejecutor |
| Desde frontend: `node node_modules/@angular/cli/bin/ng.js build --configuration production` | Aprobada; conserva las advertencias anteriores de plantillas, SCSS y `qrcode` |
| `git diff --check` | Sin errores |

Las pruebas nuevas cubren asignación y roles, procedencia real de las intervenciones, dos intervenciones de una tarea, ejecutor distinto del responsable, fechas de solución frente a otras marcas, caso reabierto, fechas inválidas/Jackson, relaciones ausentes, respuestas incompletas o duplicadas, búsqueda y filtros, endpoint/Bearer, fallo de cualquiera de las tres fuentes, reintento, respuestas atrasadas, destrucción, cambio de sesión, navegación a detalles y accesos del menú.

Se verificaron código y respuestas controladas. No se ejecutó una nueva sesión autenticada de producción ni se registró una aceptación visual del equipo. La compilación no sustituye esa comprobación.

## Recorrido breve para validar la versión integrada

1. Con mantenimiento, abrir Mantenimientos → Correctivos. Comparar los registros con Incidencias asignadas y comprobar búsqueda, estado y detalle del mismo ID.
2. Abrir Historial y comparar una intervención disponible con el detalle de su tarea: acciones, ejecutor y fecha. Comparar un correctivo solucionado/cerrado con la incidencia y su fecha de solución.
3. Cambiar tipo y búsqueda; un filtro sin resultados debe permitir volver a la lista sin nuevas escrituras.
4. Con administración, comprobar Correctivos y su enlace al detalle administrativo. Con residente/seguridad, comprobar que el módulo no ofrezca acciones técnicas sin acceso.
5. Revisar escritorio y móvil. Registrar fecha, cuenta/rol, versión y resultados reales. Si no existen intervenciones disponibles, conservar ese resultado sin crear registros manuales en BD para llenar la pantalla.

No hace falta repetir los circuitos completos de incidencias, visitas o QR ya validados. Esta aceptación se limita a las nuevas vistas y sus enlaces.

## Registro para Anexo A

Herramienta: ChatGPT/Codex. Fase: desarrollo frontend del Sprint 4. Actividad: lectura de contratos existentes, implementación de Correctivos e Historial con filtros, relaciones y marcas persistidas, ajuste de navegación, pruebas y documentación. Artefactos: componente compartido de actividad, servicio frontend, helper, rutas, menú técnico, nuevas pruebas y este registro. Validación técnica: 30 pruebas controladas y compilación de producción. Validación visual/integrada: por registrar con evidencia del equipo. No se modificaron backend, BD, dependencias, dashboard ni estados de Jira.
