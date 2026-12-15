# Mi perfil y calendario de mantenimiento

Fecha de implementación: 14/12/2026, America/Lima. Base de integración: `9b795c4`.

## Alcance

Erick autorizó completar espacios vacíos desde el frontend, sin modificar backend ni BD, a partir de la coordinación del equipo. Se eligieron dos pantallas que pueden mostrar información disponible. El nuevo dashboard general y su popup permanecen coordinados con Hans.

Esta implementación no agrega endpoints, tablas, usuarios, permisos del servidor ni datos operativos ficticios. No asigna nuevas HU ni cierra tareas de Jira. El PR de documentación del estado del Sprint 4 se conserva separado de esta funcionalidad.

## Mi perfil

Ruta autenticada: `/modulo/mi-perfil`. Se retira su entrada del generador de pantallas pendientes para evitar dos definiciones de la misma ruta.

La pantalla utiliza `AuthService.usuario`, obtenido por la autenticación y consulta de perfil existentes. Muestra nombre, correo y rol de la cuenta actual; para un residente, muestra la unidad solo si está disponible. El contrato de sesión actual no siempre proporciona esa unidad: una cadena vacía se presenta como información no disponible, no como una unidad supuesta ni como falta de asociación en BD.

El acceso al trabajo relacionado cambia según rol: mis incidencias, gestión de usuarios, tareas preventivas o control de visitas. No hay formulario de edición, cambio de contraseña ni guardado local que simule actualizar la cuenta.

## Calendario de mantenimiento preventivo

Rutas:

| Actor | Ruta | Información mostrada |
| --- | --- | --- |
| Mantenimiento | `/mantenimiento/calendario` | Tareas cuyo responsable coincide con el perfil autenticado |
| Administración | `/administrador/mantenimiento/calendario` | Tareas devueltas por la consulta existente, incluidas las no asignadas |

El servicio frontend consulta únicamente **GET `/tarea-preventiva`**, con Bearer Firebase. No realiza escrituras. La ruta técnica exige rol mantenimiento o administrador; la ruta administrativa hereda los guardas del área de administración. Estos filtros del frontend no sustituyen la autorización del backend ni se presentan como una nueva prueba de permisos del servidor.

La cuadrícula mensual comienza en lunes y permite cambiar de mes, volver a hoy, filtrar por estado y seleccionar un día. El día inicial usa America/Lima. Las fechas programadas sin zona mantienen su día civil; se aceptan las formas Jackson ya soportadas por el proyecto. Una fecha ausente o inválida se cuenta como no ubicable y no se reemplaza por hoy. El calendario no recalcula ni cambia estados de vencimiento.

Al seleccionar una tarea se abre su detalle ya implementado, `/mantenimiento/tarea/{id}`. Administración conserva la consulta; las acciones sobre la tarea continúan sujetas a las reglas existentes del detalle y del servidor.

Se distinguen carga, error y respuesta vacía. Un fallo de actualización retira los resultados previos; una lista mal formada o duplicada produce error. Se descartan respuestas anteriores a la última consulta y las recibidas después de abandonar la pantalla o cambiar de perfil. Un mes inválido no deja el control visual en desacuerdo con el mes mostrado. La presentación se adapta a escritorio y móvil, con botones nativos, etiquetas y selección accesible.

## Verificación técnica

| Comprobación | Resultado |
| --- | --- |
| `node scripts/sprint4-test/run-pantallas.cjs` | 13 pruebas controladas; compila las plantillas con comprobación estricta |
| Desde frontend: `node node_modules/@angular/cli/bin/ng.js build --configuration production` | Compilación aprobada |
| `git diff --check` | Sin errores |

Las pruebas cubren cuadrícula y año bisiesto, cambio de año y día Lima, asignación por técnico frente a consulta administrativa, fechas civiles/Jackson e inválidas, respuestas duplicadas o mal formadas, endpoint y Bearer, rol sin acceso, error HTTP, actualización fallida y reintento, respuestas atrasadas, destrucción de pantalla, cambio de sesión, filtros y navegación al detalle y perfil reactivo.

La compilación conserva las advertencias anteriores de `TodasComponent`, presupuestos SCSS y dependencia CommonJS `qrcode`. Se restauró en el entorno local la dependencia QR ya declarada para poder compilar; no se cambiaron manifiestos, versiones ni presupuestos.

Estas pruebas usan datos y servicios controlados. No acreditan una nueva validación autenticada de producción ni una revisión visual en un dispositivo del usuario.

## Recorrido de aceptación para la versión integrada

1. Con una sesión válida, abrir Mi perfil y comparar nombre, correo y rol con la cuenta. Comprobar que no se ofrezca un guardado inexistente.
2. Con mantenimiento, abrir Calendario desde su módulo. Seleccionar un mes con tareas de ese técnico, filtrar por estado y abrir un detalle. No deben mostrarse asignaciones de otro técnico.
3. Con administración, abrir Calendario desde Mantenimiento. Comparar las fechas y cantidades con las tareas disponibles, incluidas las no asignadas. Abrir el detalle en modo permitido por las reglas existentes.
4. Seleccionar un día sin tareas y comprobar el mensaje. Si existen tareas sin fecha válida, debe aparecer el aviso; no agregarlas mediante cambios manuales a la BD solo para esta prueba.
5. Revisar legibilidad y navegación en escritorio/móvil y el estado de error/reintento con la herramienta de pruebas del equipo cuando corresponda.

La aceptación del equipo se registrará con su fecha y evidencia después de integrar. No se solicita repetir el ciclo completo de incidencias, visitas o QR ya validado.

## Registro para Anexo A

Herramienta: ChatGPT/Codex. Fase: desarrollo frontend del Sprint 4. Actividad: revisión de pantallas pendientes, lectura de la coordinación compartida por Erick, implementación de perfil de consulta y calendario sobre contratos existentes, pruebas y documentación. Artefactos: componentes, servicio frontend, helper de calendario, rutas y ejecutor de pruebas de este cambio. Validación técnica: pruebas controladas, plantillas estrictas y compilación de producción descritas arriba. Validación visual/integrada por el equipo: por registrar. No se generaron reuniones, asignaciones de backlog, datos de producción ni resultados de aceptación ficticios.
