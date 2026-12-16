# Avisos de alertas internas para portería y administración

Solicitud de Erick del 15/12/2026: mostrar también a portería los avisos de alertas internas reportadas por residentes. Base revisada: `049976d`.

## Contrato y comportamiento

Se utiliza únicamente **GET `/alerta-interna/bandeja`**, con Bearer Firebase. El controlador y `AlertaInternaServiceImpl.findAllBandeja` ya admiten ADMINISTRADOR y PORTERIA_SEGURIDAD. Los códigos comprobados son EMITIDA, RECIBIDA, EN_ATENCION y ATENDIDA. No se agregan endpoints ni cambios de backend o BD.

- La campana de la cabecera abre el panel para los roles frontend administrador y seguridad. Residente y mantenimiento conservan su acceso anterior y no ejecutan este sondeo.
- El monitor se carga de forma diferida desde la raíz y permanece al navegar. Consulta cada 20 segundos con la pestaña visible; pausa consultas nuevas al ocultarse y consulta al volver. El GET tiene timeout de 15 segundos y no se solapa con otro sondeo.
- Una alerta EMITIDA aún no observada abre el aviso. Esto incluye alertas pendientes de recepción en el primer ingreso. Cerrar el panel no modifica la alerta ni vuelve a abrirla cada 20 segundos por el mismo ID; sigue disponible desde la campana.
- El panel muestra los estados activos EMITIDA, RECIBIDA y EN_ATENCION; retira ATENDIDA en la siguiente consulta válida. El contador de la campana representa alertas activas, no lecturas o acuses. Se informa cuántas siguen sin recepción.
- Se muestran tipo, ubicación, descripción e identidad del residente solo cuando están disponibles. La identificación es el ID real de la alerta, sin códigos o fechas inventados. Hasta tres tarjetas con expansión del resto; la descripción larga se recorta visualmente y puede consultarse en la bandeja.
- Un payload inválido/duplicado o fallo de consulta se muestra como error, sin fingir una lista vacía. Un fallo posterior conserva la última consulta con advertencia.
- Cambio de cuenta/rol o salida destruye el monitor, limpia los datos y descarta respuestas tardías. El token obtenido durante una sesión anterior no se usa para iniciar el GET tras un cambio de perfil.
- Un coordinador mantiene un solo panel abierto. Una alerta interna pendiente puede desplazar el panel técnico; un aviso técnico automático no tapa un panel de alertas abierto. La elección manual desde la cabecera permite cambiar de panel.

No opera con la aplicación cerrada, no crea notificaciones push del sistema ni una bandeja persistida de lecturas. El intervalo y la red determinan el tiempo de aparición. Si una alerta ya fue recibida antes de la primera consulta, se presenta como activa con su estado actual, sin reconstruir una emisión no observada. Recargar reinicia la observación local y vuelve a avisar de las EMITIDAS todavía pendientes.

## Abrir la alerta y permisos

**Ver alerta** navega con el ID a `/seguridad/alertas?id=…` para portería y `/administrador/alertas/internas?id=…` para administración. La segunda ruta reutiliza la bandeja existente en modo de consulta y se incluye en el módulo de alertas del administrador. Este rol no presenta controles de recepción, atención o registro de acción; el backend conserva sus validaciones.

La apertura solicita una nueva lectura de la bandeja, incluso si ya estaba abierta en el mismo ID. Si hay una consulta en curso, se conserva una reconsulta pendiente. Al cambiar de ID se retira el detalle anterior para evitar mostrar otra alerta como la solicitada; los fallos de actualización también se muestran en el detalle. Las suscripciones se eliminan al destruir la pantalla. Los textos fijos de residente y departamento del aviso de recepción se sustituyen por el ID real; el receptor utiliza la identidad recibida o informa que es personal autorizado.

Abrir o cerrar el popup no confirma recepción, no cambia de estado y no registra actuaciones. Las acciones existentes de portería continúan en su bandeja. El registro independiente de acciones/historial de PMS-317 sigue esperando su contrato; este cambio no lo declara terminado.

## Comprobaciones técnicas

| Comprobación | Resultado |
| --- | --- |
| `node scripts/sprint4-test/run-avisos.cjs` | 37 pruebas controladas aprobadas |
| Mismo ejecutor con `SPRINT4_DOM_MODULE=/tmp/pms-avisos-dom/node_modules/happy-dom` | 6 pruebas DOM/Angular aprobadas |
| `node scripts/sprint4-test/run-integracion.cjs` | 24 pruebas controladas aprobadas |
| Build de producción Angular | Aprobado, 458.70 kB iniciales dentro del presupuesto de 500 kB |
| `git diff --check` | Sin errores |

Se comprueban pendientes del primer ingreso, supresión de duplicados, cambios de estado, GET y Bearer por rol, timeout, cambio de sesión durante el token, sondeo/visibilidad, concurrencia, respuestas tardías, recuperación tras error, prioridad entre paneles, navegación por rol y reconsulta de la bandeja. Las pruebas DOM accionan la campana de portería, comprueban contenido escapado, ciclo de vida desde AppComponent y lectura administrativa sin botones de gestión. La comprobación de reconsulta en curso retira el detalle del ID anterior y verifica limpieza de suscripciones y ausencia de escritura administrativa.

Son pruebas con servicios/datos controlados; no equivalen a una sesión autenticada de producción ni a una comprobación directa de la BD. La compilación conserva las advertencias anteriores de TodasComponent, presupuestos SCSS y qrcode CommonJS. No se modifican dependencias ni presupuestos de la aplicación. Para las pruebas DOM se instala `happy-dom@20.8.3` fuera del proyecto, como se documentó en el ejecutor de avisos.

## Comprobación breve del equipo por registrar

1. Recargar el frontend y entrar como Portería / Seguridad. Una alerta que la API devuelva EMITIDA debe abrir el panel; también se puede abrir desde la campana.
2. Mantener esa sesión abierta y emitir una alerta desde un residente en otro navegador/incógnito. Volver a portería y comprobar tipo, ubicación e ID de la alerta recuperada. Cerrar el panel no debe marcarla recibida ni repetir el aviso en cada consulta.
3. Pulsar Ver alerta y comprobar el mismo ID en la bandeja. Confirmar recepción mediante el botón de portería; en la siguiente consulta el panel debe reflejar RECIBIDA. Al atenderla, debe retirarla de activas.
4. En administración, verificar consulta de esa alerta y ausencia de controles de gestión. Abrir seguimiento técnico y alertas alternadamente para comprobar que no se superpongan. Registrar resultados y capturas reales.

## Registro para Anexo A

ChatGPT/Codex, desarrollo e integración frontend de Sprint 4: revisión del contrato existente, avisos globales por rol, coordinación de paneles, navegación y actualización de bandeja, pruebas controladas y documentación. Validación técnica: las comprobaciones anteriores. Aceptación funcional/visual autenticada del equipo: por registrar. No se generan eventos de negocio, ceremonias Scrum ni resultados de aceptación ficticios.
