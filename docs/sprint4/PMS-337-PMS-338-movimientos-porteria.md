# PMS-337 / PMS-338 — Ingreso, salida y estado del evento

Fecha de verificación técnica: 11/12/2026, America/Lima.

## Actualización posterior — 14/12/2026

Erick aportó capturas de producción del 11/12 para **visita 7 / evento 1**: ingreso `22:11:16`, salida `22:13:00`, conservación del evento y del ingreso, estado Completado y retiro de la lista de ingresos activos. También se observó rechazo de la visita ya finalizada y, para visita 8, salida deshabilitada sin ingreso. Se conservan las marcas tal como se mostraron, sin atribuirles una conversión de zona no verificada.

La evidencia se registró en [PMS-338](https://gean-team-isil.atlassian.net/browse/PMS-338), comentario **10320**, y [PMS-339](https://gean-team-isil.atlassian.net/browse/PMS-339), comentario **10362**. PMS-338 está **Listo** y PMS-339 pasó a **Listo** el 14/12. El recorrido funcional ya validado no vuelve a quedar pendiente por conservar la nota técnica original.

El comentario 10362 mantiene un rechazo horario observado en visita 8, vigente según el periodo Lima de la captura. No se encontró un comentario nuevo que documente su corrección; el cambio de estado de QA no prueba ese ajuste. Las capturas de botones deshabilitados tampoco se presentan como pruebas de POST directos que omitan el frontend.

Los apartados siguientes describen el contrato y la validación técnica del cambio original. No se ejecutaron nuevas pruebas ni se modificaron backend o BD durante esta actualización.

## Alcance y trazabilidad

La pantalla existente `/seguridad/visitas` incorpora las acciones de ingreso y salida y el componente `EstadoEventoVisitaComponent`. Corresponde al flujo de HU-ACC-04 (PMS-32): registrar ambas marcas en el mismo evento y evitar una salida sin ingreso previo. La comprobación del permiso pertenece a HU-ACC-03; validar una autorización sigue siendo una operación distinta de registrar el ingreso.

Este cambio implementa en el frontend la integración necesaria para PMS-337 y PMS-338. No modifica backend, SQL, configuración del servidor, dependencias ni responsables del tablero. La prueba funcional en producción y la QA de PMS-339 deben registrarse con su evidencia real antes del cierre correspondiente.

## Contrato consultado en el repositorio

Base configurada por el frontend: `API_BASE_URL`. Las peticiones adjuntan el token Firebase del usuario autenticado; el servicio frontend exige el rol `seguridad`.

| Operación | Endpoint | Respuesta utilizada |
| --- | --- | --- |
| Registrar ingreso | `POST /visita/{id}/registrar-ingreso` | Visita con el mismo ID y estado `INGRESADA` |
| Registrar salida | `POST /visita/{id}/registrar-salida` | Visita con el mismo ID y estado `FINALIZADA` |
| Consultar movimientos | `GET /acceso-visita/custom` | Lista de eventos persistidos; se selecciona el evento de la visita |
| Confirmar salida | `GET /acceso-visita/{eventoId}` | Mismo evento, misma visita y misma marca de ingreso; salida presente |

Los POST envían únicamente `{ "observacion": "..." }`, opcional para el usuario y limitada a 300 caracteres. No se escriben eventos mediante el CRUD genérico de `/acceso-visita`.

La visita devuelta por el POST no contiene las marcas del evento. Por eso el frontend realiza una lectura posterior: un estado `INGRESADA` o `FINALIZADA` por sí solo no produce el mensaje de movimiento confirmado. Los identificadores y las fechas visibles proceden del evento recuperado; no se generan horas del cliente ni se usa `actualizadoEn` como marca de ingreso o salida.

Referencias revisadas: `VisitaRestController`, `VisitaServiceImpl`, `VisitaRepository`, `AccesoVisitaRestController`, `AccesoVisitaServiceImpl`, `AccesoVisitaRepository` y `AccesoVisitaEntity` del backend incluido en la base del cambio. La consulta de esperadas del día filtra visitas `PREAUTORIZADA`; no sirve como lista de personas que ya ingresaron.

## Comportamiento implementado

- El ingreso exige permiso explícito vigente de la misma visita y una consulta confirmada sin ingreso previo.
- La salida exige un evento activo recuperado; no exige que siga vigente el periodo de autorización del ingreso.
- La sección **Visitas en el edificio** obtiene ingresos sin salida, incluidos los de días anteriores. Permite recuperar el movimiento después de recargar la aplicación.
- **Ver ingreso/salida** consulta el evento sin registrar una decisión de acceso ni ejecutar un POST de movimiento.
- Durante una escritura se bloquean cambios de visitante y doble envío. El permiso previo se consume y las listas anteriores se invalidan.
- Tras confirmar el evento se actualizan ambas listas y se conserva el movimiento seleccionado.
- Una respuesta incierta no se reintenta automáticamente. Se solicita actualizar el movimiento antes de volver a operar, para recuperar lo que realmente quedó guardado.
- Los fallos de consulta, los eventos duplicados, las fechas inválidas y los eventos de otra visita se muestran como información no verificada, no como ausencia de ingreso.

## Verificación ejecutada

Pruebas locales con respuestas HTTP y datos controlados. No equivalen a una prueba de persistencia real en producción.

| Comando desde la raíz, salvo compilación | Resultado observado |
| --- | --- |
| `node scripts/sprint4-test/run-porteria.cjs` | 38 pruebas aprobadas; incluye 20 nuevas de movimientos y conserva las 18 de validación |
| `node scripts/sprint4-test/run.cjs` | 59 pruebas aprobadas |
| `node scripts/sprint4-test/run-alertas.cjs` | 20 pruebas aprobadas |
| Desde `frontend`: `node node_modules/@angular/cli/bin/ng.js build --configuration production` | Compilación aprobada, total inicial 440.87 kB |
| `git diff --check` | Sin errores de espacios en el diff revisado |

Total: **117 pruebas automatizadas aprobadas**. Los ejecutores compilan con plantillas Angular estrictas. La compilación de producción mantiene advertencias ya existentes de `TodasComponent`, presupuestos SCSS de incidencias/alertas y dependencia CommonJS `qrcode`; no se ampliaron presupuestos ni se ocultaron advertencias.

Los casos nuevos comprueban endpoints y Bearer; ausencia frente a error; ingreso con permiso de la misma visita; salida de ingreso activo aunque la autorización haya vencido; marcas e ID del mismo evento; observación; doble clic; respuesta de otro evento; lectura posterior vacía; escritura incierta y recuperación; descarte de respuestas tardías y conservación de la selección al refrescar listas.

## Recorrido previsto en el corte técnico original

1. Iniciar sesión con portería en el entorno desplegado y seleccionar una visita de prueba vigente. Antes del ingreso, usar **Ver ingreso/salida**: debe indicar que no hay ingreso y mantener la salida deshabilitada, sin enviar un POST de salida.
2. Validar la autorización y comprobar el permiso. Pulsar **Registrar ingreso** una sola vez. Conservar la respuesta HTTP del POST y la lectura posterior del evento: ID del evento, ID de visita y `fechaIngreso`, con `fechaSalida: null`.
3. Verificar que la visita pase a **Visitas en el edificio** y que **Actualizar movimiento** recupere el mismo ingreso.
4. Pulsar **Registrar salida**. Conservar el POST y `GET /acceso-visita/{eventoId}`: debe ser el mismo ID, conservar la misma `fechaIngreso` y añadir `fechaSalida` igual o posterior al ingreso. La vista debe indicar **Completado** y retirar la visita de los ingresos activos.
5. Actualizar el movimiento todavía seleccionado y comprobar que conserva ambas marcas. Registrar en PMS-339 las comprobaciones adicionales de permisos, persistencia y casos de inconsistencia que se ejecuten realmente.

La implementación original no atribuía estos pasos a una ejecución real. La actualización del 14/12 al inicio del documento incorpora la evidencia aportada posteriormente por Erick. Las evidencias previas de autorización permitida y código inválido corresponden a PMS-332, no al registro de movimientos.

## Límites de la integración

El contrato disponible ofrece una lista completa de movimientos sin filtro por visita ni paginación; se filtra en el frontend. Si el volumen requiere una consulta específica o paginación, corresponde ampliar el contrato del backend en otra intervención. La autorización del servidor, la hora del servidor y la serialización de entidades deben comprobarse contra el despliegue real; el control de rol del frontend no constituye prueba de autorización del backend.

## Registro para Anexo A — asistencia de IA

Herramienta: ChatGPT/Codex. Fase: desarrollo e integración del Sprint 4. Actividad: revisión de contratos existentes; implementación del servicio y pantalla de movimientos; adaptación del evento; pruebas controladas y guía de validación. Artefactos: archivos frontend de PMS-337/PMS-338, `scripts/sprint4-test/porteria.test.cjs` y este registro. Validación ejecutada: 117 pruebas y compilación de producción descritas arriba. Revisión y demostración del equipo sobre datos reales: por registrar mediante el recorrido anterior. No se generaron ceremonias Scrum, entrevistas, métricas operativas ni resultados de producción ficticios.
