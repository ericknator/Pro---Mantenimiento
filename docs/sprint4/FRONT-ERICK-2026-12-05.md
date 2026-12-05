# Sprint 4: implementación frontend de Erick

Fecha de trabajo: 5 de diciembre de 2026. Base consultada: `main`, commit `d69944182a2292a6d7cd0eec2b9cc78f48cc78af`, que integra el dashboard de Hans mediante PR #64. Responsable de las seis subtareas en Jira: Jesús Erick Loayza Echegaray.

## Estado y alcance

| Jira | Implementación propuesta en este PR | Integración que falta |
| --- | --- | --- |
| PMS-307 / HU-MAN-08 | Refuerzo de filtros y consultas dentro del dashboard real de PMS-306: limpieza al editar, validación del periodo devuelto, descarte de respuestas anteriores, errores de detalle diferenciados de resultados vacíos. | Publicación del endpoint de indicadores y ejecución integrada con datos reales, permisos y QA PMS-308. |
| PMS-312 / HU-MAN-07 | Componente de selección del periodo de costos, carga, error, ausencia de datos e información incompleta; solo presenta el total entregado por el adaptador del servicio. | Incorporación en PMS-311 y conexión con la API de costos; comprobar el DTO del servidor y la conciliación real de importes. |
| PMS-322 / HU-ACC-01 | Factoría de FormGroup, validador, normalización civil, resumen de errores y preparación del contrato POST de visitas. Documento obligatorio por defecto conforme al servicio publicado. | Incorporación en el formulario PMS-321 y validación integrada con el servicio publicado por el equipo. |
| PMS-327 / HU-ACC-02 | Mensajes de vigencia y rechazo de autorización para la solicitud de QR. Carga, error y estados desconocidos no habilitan la solicitud. | Incorporación en PMS-326 y adaptación de la respuesta real de vigencia, emisión y revocación. |
| PMS-332 / HU-ACC-03 | Resultado permitido/rechazado y evento de solicitud de registro de ingreso únicamente con permiso explícito y visita válida. | Incorporación en PMS-331 y conexión con validación/registro de decisión en backend. |
| PMS-338 / HU-ACC-04 | Presentación del evento persistido: sin ingreso, en edificio, completado o inconsistente. Conserva marcas y vínculo a la misma visita. | Incorporación en PMS-337 y comprobación de persistencia de ingreso/salida y permisos. |

Erick confirmó durante esta sesión que el equipo todavía no tiene publicadas las pantallas base de costos y visitas. Los componentes de esas cinco subtareas se preparan para integrarse con el trabajo correspondiente; no se añaden rutas de demostración ni se sustituyen las pantallas que desarrollará Hans. El código no crea endpoints, tokens ni registros de visitas. Estas implementaciones no acreditan la aceptación de las historias ni su cierre global.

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

Usar `crearFormularioAutorizacion()` de `shared/visitas/validacion-autorizacion.ts` en PMS-321; importar ReactiveFormsModule y `ErroresAutorizacionComponent` en su pantalla. La factoría incluye nombre, documento, observación, unidad, tipo de visita y fechas de vigencia.

```html
<app-errores-autorizacion [formulario]="formulario" [enviado]="intentoGuardar" />
```

Antes de enviar, marcar los controles como visitados y ejecutar `prepararSolicitudAutorizacion(formulario.getRawValue())`; si devuelve `null`, no emitir la solicitud. Los nombres se recortan y las fechas se normalizan a `YYYY-MM-DDTHH:mm:ss`, conservando la hora civil. Esta función prepara exclusivamente los campos del contrato `POST /api/visita`: `nombreVisitante`, `documentoVisitante`, `observacion`, `unidad: { id }`, `tipoVisita: { id }`, `vigenteDesde` y `vigenteHasta`. No envía identificador, usuario autorizante, estado, código ni token; el servidor asigna esos datos.

La vigencia exige fin estrictamente posterior al inicio: es la regla real de `chk_visita_vigencia` del script SQL. Los límites de 150/30/500 caracteres se toman del modelo vigente. El servicio publicado por Gean en `88b82f5` exige documento, por lo que el validador y el FormGroup ahora lo requieren por defecto. La opción explícita `false` permanece disponible en los ayudantes genéricos, pero `prepararSolicitudAutorizacion` exige siempre el documento para esta API. No se impone un formato de DNI porque también puede corresponder otro documento.

El código del servidor en `88b82f5` obtiene el actor autenticado, verifica su relación activa con la unidad, el tipo activo y el rango, y asigna el estado PREAUTORIZADA. También publica `GET /api/visita/mis-visitas`. Esta revisión de código y los despliegues exitosos de Railway no equivalen a ejecutar el flujo autenticado: falta incorporar PMS-321 y comprobar creación, recuperación, permisos y límites temporales. Debe acordarse la interpretación de la hora civil con backend.

### PMS-327: estado de la autorización para QR

Importar `EstadoQrVisitaComponent` y enlazar `estado`, `cargando` y `error` a la consulta del servidor. El modelo visual reconoce VIGENTE, PROGRAMADA, VENCIDA, REVOCADA, CANCELADA, USADA e INVALIDA. Un estado desconocido queda SIN_VERIFICAR.

```html
<app-estado-qr-visita [estado]="estadoConfirmado" [cargando]="consultandoVigencia" [error]="falloVigencia" />
```

Estos códigos visuales requieren un adaptador al contrato final del servicio. En particular, PREAUTORIZADA del catálogo SQL no prueba vigencia temporal y no se transforma automáticamente en VIGENTE. La regla de uso único o validez limitada permanece pendiente de ratificación del equipo; este componente no la decide ni genera QR. Una petición de generación siempre debe volver a validarse en backend.

### PMS-332: resultado de validación en portería

`ResultadoAccesoComponent` recibe `resultado`, `cargando`, `error` y `registrando`; emite `registrarIngreso` con el ID de visita. El modelo `ResultadoAccesoVista` es de presentación y se adapta al servicio real de PMS-331. Solo habilita la acción con `permitido === true`, motivo VIGENTE e ID positivo. Expirado, revocado, utilizado, inválido, resultado ambiguo, error o carga no permiten emitirla.

```html
<app-resultado-acceso [resultado]="decisionConfirmada" [cargando]="consultando"
  [error]="falloConsulta" [registrando]="registrandoIngreso"
  (registrarIngreso)="solicitarRegistroAlServidor($event)" />
```

Al consultar otro código, el padre debe establecer primero `cargando = true`, limpiar el resultado anterior y controlar respuestas atrasadas. El servidor debe volver a verificar vigencia y permiso al registrar el ingreso. El componente no registra decisiones ni accesos por sí mismo; tampoco autoriza una visita basándose en el reloj del navegador.

### PMS-338: estado del evento de visita

`EstadoEventoVisitaComponent` utiliza un subconjunto del modelo persistido AccesoVisitaEntity: `id`, `visita.id`, `fechaIngreso` y `fechaSalida`. Su padre adapta el formato de fechas a cadenas civiles; no reemplazar una marca ausente por la hora actual.

```html
<app-estado-evento-visita [evento]="eventoConfirmado" [cargando]="consultandoEvento" [error]="falloEvento" />
```

Sin evento muestra ausencia de ingreso. Con ingreso y sin salida muestra En el edificio. Con ambas marcas válidas muestra Completado en el mismo evento. Un identificador inválido, salida sin ingreso, fecha imposible o salida anterior al ingreso muestra inconsistencia. La igualdad de ambas marcas se permite, conforme a `chk_acceso_fechas`. No se exponen acciones que creen una salida incompleta.

## Pruebas y compilación realizadas

```bash
node scripts/sprint4-test/run.cjs
```

Resultado actualizado del 05/12/2026 tras contrastar el contrato de visitas de `88b82f5`: compilación Angular con strictTemplates y TypeScript estricto satisfactoria; **27 pruebas aprobadas**, cero fallos. Se ejercitan el componente real de indicadores con su servicio sustituido por un doble controlado, el controlador de costos, el FormGroup y los componentes de estado. La ejecución inicial del PR #63 tenía 25 pruebas; esta actualización incorpora dos casos del formato de solicitud y refuerza la obligatoriedad del documento.

| Subtarea | Pruebas | Escenarios principales |
| --- | ---: | --- |
| PMS-307 | 9 | Presets, límites de fecha, rango inválido, consultas atrasadas, edición/destrucción, errores parciales y HTTP, respuesta de otro periodo, reintento y ceros reales de la respuesta. |
| PMS-312 | 5 | Activo/periodo, ausencia/incompletitud/error, validación del detalle, cambio de activo, rango inválido sin petición. |
| PMS-322 | 6 | Documento obligatorio por defecto, vigencia, longitudes, bloqueo del FormGroup y formato de solicitud sin campos asignados por el servidor. |
| PMS-327 | 2 | Estados no vigentes/desconocidos y resultados anteriores durante carga/error. |
| PMS-332 | 2 | Permiso explícito, bloqueo de reenvío y denegación ante resultados no autorizados o ambiguos. |
| PMS-338 | 3 | Secuencia del mismo evento, marcas inconsistentes y presentación de hora civil/carga/error. |

Se ejecutó también la compilación optimizada del frontend completo. El primer `npm run build` no pudo descargar Google Fonts por la restricción de red del entorno. Se repitió con la descarga e incrustación de fuentes desactivadas temporalmente; scripts y estilos conservaron optimización. Esta compilación terminó satisfactoriamente y se restauró `angular.json`; esa excepción local no se publica en el PR. Se conservaron las advertencias existentes en TodasComponent y los presupuestos de estilos de alertas/detalle de incidencias.

Entorno de comprobación: Node.js 26.14.0, Angular 19.2.25 y dependencias locales del proyecto. Las pruebas usan fixtures; no generan datos en Railway ni representan aceptación del piloto. No se ejecutó un navegador autenticado ni se verificó el resultado visual integrado de las pantallas pendientes. No se ejecutaron pruebas Java porque este cambio no modifica backend, Java 25 ni la base de datos.

## Cierre y asistencia de IA

El PR #63 fue fusionado mediante `79f817c`. PMS-307 se validó posteriormente en la web pública con dos periodos y la restricción del calendario, y pasó a Listo. Las otras cinco subtareas conservan estado En curso: sus componentes están integrados en el repositorio y aún requieren conexión a sus pantallas y validación real. La actualización del contrato de visitas en este cambio no crea rutas ni sustituye el formulario PMS-321.

Registro para el Anexo A: ChatGPT/Codex, Sprint 4, revisión del código integrado de PMS-306 y del contrato de visitas publicado por Gean, desarrollo asistido de PMS-307/312/322/327/332/338, pruebas y guía de integración. Validación ejecutada por el asistente: compilación estricta y 27 pruebas; compilación optimizada inicial con la excepción local de fuentes descrita. Erick ejecutó la validación pública de los filtros de PMS-307 y compartió las capturas revisadas. Revisión y comprensión del ajuste de visitas por el equipo, incorporación del formulario y validación final de ese flujo: pendientes. Este cambio solo modifica frontend, pruebas frontend y esta guía; no modifica backend ni SQL.

Fuentes: guía ISIL 2026-2 y rúbrica del Entregable 5; instrucciones maestras; CA oficiales de PMS-21/22/29/30/31/32; PR #64 y su nota de integración; esquema SQL y entidades de visita/acceso existentes. No se crean actas, métricas de Scrum, aceptación ni actividades retrospectivas ficticias.
