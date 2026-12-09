# Sprint 4: implementación frontend de Erick

Fecha de trabajo: 5 de diciembre de 2026. Base consultada: `main`, commit `d69944182a2292a6d7cd0eec2b9cc78f48cc78af`, que integra el dashboard de Hans mediante PR #64. Responsable de las seis subtareas en Jira: Jesús Erick Loayza Echegaray.

Actualización del 07/12/2026: revisión de la base `95d111c`, posterior al formulario y QR de Hans (#66/#67) y al ajuste del DNI (#68). Esta actualización incorpora los mensajes y controles de PMS-327 en las pantallas reales de QR y Mis visitas. Backend y SQL permanecen sin modificaciones.

## Estado y alcance

| Jira | Implementación y estado | Seguimiento |
| --- | --- | --- |
| PMS-307 / HU-MAN-08 | Filtros integrados y validados en la web pública con dos periodos, coincidencia API/interfaz y restricción del calendario. Subtarea Listo. | La validación integral de la historia mantiene su seguimiento separado en PMS-308. |
| PMS-312 / HU-MAN-07 | Componente de selección del periodo de costos, carga, error, ausencia de datos e información incompleta; solo presenta el total entregado por el adaptador del servicio. | Incorporación en PMS-311 y conexión con la API de costos; comprobar el DTO del servidor y la conciliación real de importes. |
| PMS-322 / HU-ACC-01 | Formulario y DNI validados en la web pública: obligatorios, rango inválido, registro y recuperación de VIS-BC7EAEEC. Subtarea Listo. | QA integral de la historia en PMS-323. |
| PMS-327 / HU-ACC-02 | Componente de mensajes incorporado al QR; estados desconocidos sin verificar, motivos de revocación/cancelación, reloj reactivo y bloqueo al vencer, cargar o fallar. | Comprobar los cambios en vivo y resolver con el equipo la respuesta HTTP 500 del generador. En curso; QA PMS-328. |
| PMS-332 / HU-ACC-03 | Resultado permitido/rechazado y evento de solicitud de registro de ingreso únicamente con permiso explícito y visita válida. | Incorporación en PMS-331 y conexión con validación/registro de decisión en backend. |
| PMS-338 / HU-ACC-04 | Presentación del evento persistido: sin ingreso, en edificio, completado o inconsistente. Conserva marcas y vínculo a la misma visita. | Incorporación en PMS-337 y comprobación de persistencia de ingreso/salida y permisos. |

La preparación inicial se hizo antes de que el equipo publicara las pantallas base. Al 07/12 están publicadas autorización, Mis visitas y QR; siguen pendientes las pantallas de costos y portería necesarias para PMS-312/332/338. No se añaden rutas de demostración ni se sustituyen los diseños de Hans. Este ajuste frontend no crea endpoints, tokens ni registros de visitas y no acredita por sí solo la aceptación global de las historias.

El dashboard de indicadores sigue en `/administrador/mantenimiento/indicadores`. Se conserva la interfaz y los presets de Hans: los de tres/seis meses abarcan meses calendario hasta el último día del mes actual; el del año llega hasta hoy, con fecha base de Lima. La conciliación de esa regla y los conteos con backend se conserva como comprobación de integración.

## Cómo incorporar los componentes

### PMS-312: periodo y ausencia de costos

Importar `ConsultaCostosPeriodoComponent` desde `shared/costos/consulta-costos-periodo.component`. Sus entradas son `activoId` y `cargar`; la segunda es una función estable que invoca el servicio autenticado del módulo. Su evento `resultado` entrega la respuesta validada o `null` para limpiar el detalle anterior.

```html
<app-consulta-costos-periodo
  [activoId]="activoSeleccionadoId"
  [cargar]="consultarCostosDelServicio"
  (resultado)="actualizarDetalle($event)" />
```

`CostosPeriodoVista` es un modelo de presentación propuesto, no un DTO que ya publique backend. El adaptador debe entregar:

- `activoId`, `fechaInicio` y `fechaFin` de la respuesta confirmada para esa consulta.
- `intervenciones` con ID positivo y único, fecha civil del registro y `costoRegistrado` derivado de la presencia real del costo. Un costo registrado de cero cuenta como presente; no usar `Boolean(costo)`.
- `totalAcumulado` como cadena decimal no negativa y `moneda` explícita del servicio, sin suponer PEN ni calcular valores en el cliente. Si la respuesta usa otro tipo numérico o formato, acordar la adaptación con backend.

Sin intervenciones se muestra ausencia de datos, sin total. Si alguna no tiene costo, se informa que la información está incompleta y el total se limpia también en el resultado emitido. Un fallo de consulta mantiene el estado de error. No completar fechas o totales de una respuesta incompleta con la selección del formulario: esos campos deben permitir verificar lo que devolvió el servicio.

Al cambiar el activo, el componente invalida la consulta anterior. El padre debe conservar estable la referencia de `cargar` para evitar invalidaciones en cada detección de cambios.

### PMS-322: autorización de visitas

El formulario PMS-321 publicado en los PR #66/#67 utiliza `crearFormularioAutorizacion(true)`, `erroresAutorizacion` y `prepararSolicitudAutorizacion` de `shared/visitas/validacion-autorizacion.ts`. Incluye nombre, DNI, observación, unidad, tipo de visita y fechas de vigencia. `ErroresAutorizacionComponent` sigue disponible como resumen reutilizable; la pantalla actual presenta los errores por campo.

```html
<app-errores-autorizacion [formulario]="formulario" [enviado]="intentoGuardar" />
```

Antes de enviar, marcar los controles como visitados y ejecutar `prepararSolicitudAutorizacion(formulario.getRawValue())`; si devuelve `null`, no emitir la solicitud. Los nombres se recortan y las fechas se normalizan a `YYYY-MM-DDTHH:mm:ss`, conservando la hora civil. Esta función prepara exclusivamente los campos del contrato `POST /api/visita`: `nombreVisitante`, `documentoVisitante`, `observacion`, `unidad: { id }`, `tipoVisita: { id }`, `vigenteDesde` y `vigenteHasta`. No envía identificador, usuario autorizante, estado, código ni token; el servidor asigna esos datos.

La vigencia exige fin estrictamente posterior al inicio: es la regla real de `chk_visita_vigencia` del script SQL. El nombre y observación mantienen sus límites de 150 y 500 caracteres. El servicio publicado por Gean exige documento. El 07/12/2026 Erick indicó que este flujo debe registrar DNI de exactamente 8 dígitos, admitiendo ceros iniciales. El validador exige `[0-9]{8}` y el campo utiliza texto, teclado numérico, longitud máxima de 8 y filtrado de caracteres al escribir o pegar. El documento se envía como cadena, sin convertirlo a número. El almacenamiento del backend conserva su campo de texto de hasta 30 caracteres; esta actualización no modifica backend ni SQL. La opción explícita `false` de los ayudantes genéricos permite omitir el documento, pero si se informa debe tener el formato indicado; el adaptador de registro siempre lo exige.

El servidor obtiene el actor autenticado, verifica su relación activa con la unidad, el tipo activo y el rango, y asigna el estado PREAUTORIZADA. También publica `GET /api/visita/mis-visitas`. Erick compartió el 07/12 las capturas y respuesta de la prueba pública con Residente Prueba: mensajes ante obligatorios vacíos; inicio 16:00/fin 15:00 rechazado; registro de VIS-BC7EAEEC conservando el DNI con cero inicial y recuperación de la misma autorización en Mis visitas mediante HTTP 200. PMS-322 pasó a Listo con esta evidencia; la validación integral de permisos y de la historia mantiene su seguimiento en PMS-323.

### PMS-327: estado de la autorización para QR

`CodigoAccesoVisitaComponent` ahora importa `EstadoQrVisitaComponent` para los mensajes de acceso no habilitado. `VisitasService.clasificarEstado` conserva los motivos REVOCADA/CANCELADA/USADA/INVALIDA y usa SIN_VERIFICAR para estados desconocidos, datos ausentes o periodos inválidos. PREAUTORIZADA se combina con un rango válido, inicio inclusivo y fin exclusivo; no habilita por sí sola un QR.

```html
<app-estado-qr-visita [estado]="estadoConfirmado" [cargando]="consultandoVigencia" [error]="falloVigencia" />
```

El reloj de Lima se actualiza cada segundo en QR y Mis visitas y se libera al salir. Copiar, compartir y descargar vuelven a comprobar la fecha al pulsar, por si el navegador demoró el temporizador. Al vencer se oculta el QR; carga, error y generación retiran el resultado anterior. Las respuestas de consulta, emisión, representación de imagen y portapapeles se descartan si pertenecen a una visita anterior o a una pantalla destruida.

La pantalla solo solicita generación con una visita clasificada vigente. Para los demás estados ofrece actualizar la autorización mediante lectura, sin emitir un POST. La emisión real siempre depende de la validación del servidor. Un HTTP 500 presenta un mensaje de fallo sin atribuirlo a vencimiento ni mostrar el código anterior. Se retiró la afirmación de uso único: la pantalla describe la validez temporal; el consumo de accesos se comprobará en el flujo de portería.

Evidencia pública del 07/12: Erick abrió VIS-BC7EAEEC programada (16:50–17:00), vio NO DISPONIBLE y el detalle respondió 200. Después del PR #69 confirmó las transiciones automáticas PROGRAMADA → VIGENTE → VENCIDA sin recargar, y compartió las capturas. PMS-327 pasó a Listo por el alcance de mensajes frontend; no se emitió un QR en esa visita. Mis visitas mostró tres vencidas, con filtros Todas/Vencidas consistentes y Vigentes sin registros.

La emisión real permanece pendiente: las peticiones públicas de las visitas 1 y 3 devolvieron 500 el 07/12. Tras el commit backend `eba315a`, la prueba del 09/12 con visita ID 4 devolvió 400 mientras la interfaz mostraba VIGENTE (13:17–13:30). El cuerpo público no incluía el motivo de dominio. Gean revisa el rechazo; no se declara corregido por cambiar el código HTTP. La zona del servidor sigue por confirmar: un timestamp con Z, por sí solo, no demuestra un desfase.

### PMS-332: resultado de validación en portería

`ResultadoAccesoComponent` recibe `resultado`, `cargando`, `error` y `registrando`; emite `registrarIngreso` con el ID de visita. El modelo `ResultadoAccesoVista` es de presentación y se adapta al servicio real de PMS-331. Solo habilita la acción con `permitido === true`, motivo VIGENTE e ID positivo. Expirado, revocado, utilizado, inválido, resultado ambiguo, error o carga no permiten emitirla.

```html
<app-resultado-acceso [resultado]="decisionConfirmada" [cargando]="consultando"
  [error]="falloConsulta" [registrando]="registrandoIngreso"
  (registrarIngreso)="solicitarRegistroAlServidor($event)" />
```

Al consultar otro código, el padre debe establecer primero `cargando = true`, limpiar el resultado anterior y controlar respuestas atrasadas. El servidor debe volver a verificar vigencia y permiso al registrar el ingreso. El componente no registra decisiones ni accesos por sí mismo; tampoco autoriza una visita basándose en el reloj del navegador.

Preparación del 09/12 contra el contrato de Gean `eba315a`: `adaptarResultadoAcceso` en `shared/visitas/adaptadores-porteria.ts` recibe la respuesta de `POST /api/visita/validar-acceso`. Exige `autorizado` booleano, `resultado` coherente (PERMITIDO/RECHAZADO) y `mensaje` no vacío. Un permiso requiere además ID positivo y vigencia válida. Conserva el mensaje para mostrarlo por interpolación Angular; no deduce un permiso a partir del texto. Un rechazo sin visita conserva el motivo y no habilita acciones. Una respuesta incoherente lanza un error: el padre debe limpiar el resultado y activar su estado de error.

La API acepta `{ identificador, tipoIdentificador }`, con tipo QR, CODIGO, DNI o VISITA_ID. Esta validación persiste una decisión; no ejecutarla por cada pulsación, recarga automática o reintento implícito. El ingreso requiere una confirmación separada y `POST /api/visita/{id}/registrar-ingreso`. Estos adaptadores no llaman endpoints ni realizan escrituras. La pantalla PMS-331 aún no los consume; no se declara integrada ni validada en vivo. La restricción de rol y la disponibilidad de la tabla `decision_acceso` requieren confirmación del equipo backend.

### PMS-338: estado del evento de visita

`EstadoEventoVisitaComponent` utiliza un subconjunto del modelo persistido AccesoVisitaEntity: `id`, `visita.id`, `fechaIngreso` y `fechaSalida`. Su padre adapta el formato de fechas a cadenas civiles; no reemplazar una marca ausente por la hora actual.

```html
<app-estado-evento-visita [evento]="eventoConfirmado" [cargando]="consultandoEvento" [error]="falloEvento" />
```

Sin evento muestra ausencia de ingreso. Con ingreso y sin salida muestra En el edificio. Con ambas marcas válidas muestra Completado en el mismo evento. Un identificador inválido, salida sin ingreso, fecha imposible o salida anterior al ingreso muestra inconsistencia. La igualdad de ambas marcas se permite, conforme a `chk_acceso_fechas`. No se exponen acciones que creen una salida incompleta.

Preparación del 09/12: `adaptarEventoVisita(respuesta, visitaIdEsperada)` exige el evento AccesoVisitaEntity persistido, con ID propio y referencia a la visita consultada. Acepta LocalDateTime civil como texto (incluidas fracciones) o arreglo numérico, mantiene la hora sin conversión UTC y compara la secuencia antes de reducir la precisión visual a segundos. Rechaza visita ajena, fechas imposibles, salida anterior y respuesta incompleta. No transforma un fallo o un objeto vacío en “sin ingreso”.

Los endpoints nuevos de ingreso y salida devuelven VisitaEntity; esa respuesta no contiene el evento requerido por este componente. El padre debe recuperar el AccesoVisitaEntity confirmado mediante el servicio de acceso y pasar sus marcas. `actualizadoEn` y el reloj del navegador no sustituyen fechas de ingreso/salida. La pantalla PMS-337 aún no está publicada y esta adaptación no crea una alternativa ni realiza registros en Railway.

## Pruebas y compilación realizadas

```bash
node scripts/sprint4-test/run.cjs
```

Resultado actualizado del 09/12/2026: **59 pruebas aprobadas**, cero fallos. El ejecutor incluye compilación Angular con strictTemplates y TypeScript estricto de las pantallas reales de autorización, QR y Mis visitas y de los adaptadores nuevos. Se conservan las 47 pruebas del 07/12 y se añaden 12 contra el contrato publicado de validación y eventos. Son pruebas frontend con respuestas controladas; no ejecutan el servicio Java ni confirman su funcionamiento en producción.

En esta ejecución no se pudo descargar qrcode por la restricción DNS del entorno. Se utilizó la opción explícita `SPRINT4_QA_QR_STUB=1 node scripts/sprint4-test/run.cjs`: genera una declaración temporal de la API consumida y usa un renderizador controlado en las pruebas. Esta modalidad comprueba plantillas, estados y concurrencia; no prueba la imagen real ni reemplaza la compilación de producción con las dependencias instaladas. No modifica node_modules, package.json ni el bundle de la aplicación. Con las dependencias completas puede ejecutarse el comando normal; las pruebas de comportamiento mantienen la representación de imágenes controlada.

| Subtarea | Pruebas | Escenarios principales |
| --- | ---: | --- |
| PMS-307 | 9 | Presets, límites de fecha, rango inválido, consultas atrasadas, edición/destrucción, errores parciales y HTTP, respuesta de otro periodo, reintento y ceros reales de la respuesta. |
| PMS-312 | 5 | Activo/periodo, ausencia/incompletitud/error, validación del detalle, cambio de activo, rango inválido sin petición. |
| PMS-322 | 9 | DNI de 8 dígitos con cero inicial; filtrado del campo; bloqueo del servicio con formato inválido; vigencia, longitudes, FormGroup y formato de solicitud. |
| PMS-327 | 19 | Motivos diferenciados, fechas y límites, rechazo de estados no vigentes, emisión confirmada por un doble de servicio, error 500, respuestas e imágenes atrasadas, vencimiento, destrucción, generación automática, contadores, doble envío y portapapeles. |
| PMS-332 | 8 | Permiso explícito, adaptación PERMITIDO/RECHAZADO, mensaje del servidor, rechazo sin visita, respuesta incompleta/incoherente, vigencia, bloqueo de reenvío y carga/error. |
| PMS-338 | 9 | Mismo evento de ingreso/salida, visita ajena, marcas incompletas/imposibles/invertidas, fracciones, arreglos Jackson y presentación de hora civil/carga/error. |

En la ejecución inicial del 05/12 se comprobó también la compilación optimizada del frontend completo. El primer `npm run build` no pudo descargar Google Fonts por la restricción de red del entorno. Se repitió con la descarga e incrustación de fuentes desactivadas temporalmente; scripts y estilos conservaron optimización. Esta compilación terminó satisfactoriamente y se restauró `angular.json`; esa excepción local no se publica en el PR. Se conservaron las advertencias existentes en TodasComponent y los presupuestos de estilos de alertas/detalle de incidencias. El ajuste de DNI del 07/12 se verificó con la compilación estricta del ejecutor, que ahora incluye la pantalla real de autorización y su plantilla.

Entorno inicial: Node.js 26.14.0, Angular 19.2.25 y dependencias locales del proyecto. La ejecución del 09/12 utilizó Node.js 24.22.3 del runtime disponible: el Node del sistema no pudo iniciar por una biblioteca simdjson ausente. No se alteró el sistema para ejecutar las pruebas. Se mantuvo la opción explícita de QR controlado descrita anteriormente. Las pruebas usan fixtures; no generan datos en Railway ni representan aceptación del piloto. No se ejecutó un navegador autenticado por el asistente ni se verificó el resultado visual integrado de las pantallas pendientes. No se ejecutaron pruebas Java porque este cambio no modifica backend, Java 25 ni la base de datos.

## Cierre y asistencia de IA

El PR #63 fue fusionado mediante `79f817c`. PMS-307, PMS-322 y PMS-327 pasaron a Listo después de las comprobaciones públicas de sus alcances frontend ejecutadas por Erick y documentadas en Jira. PMS-312/332/338 conservan estado En curso. La emisión real del QR continúa pendiente del servicio. Los adaptadores del 09/12 adelantan trabajo de PMS-332/338, pero no completan su integración con pantallas. No se crean nuevas rutas ni se sustituye el formulario de PMS-321.

La revisión completa de asignaciones del 09/12 identificó además PMS-317 (acciones e historial de alertas), que no formaba parte del conjunto original de seis componentes. Está Por hacer. En el main revisado, la bandeja usa cambios de estado y un historial derivado de fechas de la alerta; no se encontró un endpoint independiente de registro/consulta de actuaciones. No se presenta esa secuencia como un historial de acciones ya integrado. Costos sigue dependiendo de PMS-311 y PMS-278/279/280; portería requiere las pantallas PMS-331/337.

Registro para el Anexo A: ChatGPT/Codex, Sprint 4, revisión de código y contratos de visitas, desarrollo asistido de componentes, ajustes de DNI y mensajes/vigencia de QR y adaptadores de portería, pruebas y guía. Validación actual del asistente: 59 pruebas y compilación estricta con la declaración/renderizador QR de prueba descritos; compilación optimizada inicial con la excepción local de fuentes documentada. Erick ejecutó las comprobaciones públicas de PMS-307/322/327 y las pruebas de rechazo 500/400 de emisión, compartiendo capturas y respuestas. Revisión y comprensión de los nuevos adaptadores por el equipo y aceptación integrada en vivo: pendientes. Este cambio solo modifica frontend, pruebas frontend y esta guía; no modifica backend ni SQL.

Fuentes: guía ISIL 2026-2 y rúbrica del Entregable 5; instrucciones maestras; CA oficiales de PMS-21/22/29/30/31/32; PR #64 y su nota de integración; esquema SQL y entidades de visita/acceso existentes. No se crean actas, métricas de Scrum, aceptación ni actividades retrospectivas ficticias.

