# Sprint 4: implementación frontend de Erick

Fecha de trabajo: 5 de diciembre de 2026. Base consultada: `main`, commit `d69944182a2292a6d7cd0eec2b9cc78f48cc78af`, que integra el dashboard de Hans mediante PR #64. Responsable de las seis subtareas en Jira: Jesús Erick Loayza Echegaray.

## Estado y alcance

| Jira | Implementación propuesta en este PR | Integración que falta |
| --- | --- | --- |
| PMS-307 / HU-MAN-08 | Filtros integrados y validados en la web pública con dos periodos, coincidencia API/interfaz y restricción del calendario. Subtarea Listo. | La validación integral de la historia mantiene su seguimiento separado en PMS-308. |
| PMS-312 / HU-MAN-07 | Componente de selección del periodo de costos, carga, error, ausencia de datos e información incompleta; solo presenta el total entregado por el adaptador del servicio. | Incorporación en PMS-311 y conexión con la API de costos; comprobar el DTO del servidor y la conciliación real de importes. |
| PMS-322 / HU-ACC-01 | Validadores y solicitud incorporados al formulario PMS-321. DNI de exactamente 8 dígitos, como texto para conservar ceros iniciales, según la indicación de Erick del 07/12. | Completar la prueba de registro válido y recuperación del registro; verificar el nuevo campo de DNI en vivo. |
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

El formulario PMS-321 publicado en los PR #66/#67 utiliza `crearFormularioAutorizacion(true)`, `erroresAutorizacion` y `prepararSolicitudAutorizacion` de `shared/visitas/validacion-autorizacion.ts`. Incluye nombre, DNI, observación, unidad, tipo de visita y fechas de vigencia. `ErroresAutorizacionComponent` sigue disponible como resumen reutilizable; la pantalla actual presenta los errores por campo.

```html
<app-errores-autorizacion [formulario]="formulario" [enviado]="intentoGuardar" />
```

Antes de enviar, marcar los controles como visitados y ejecutar `prepararSolicitudAutorizacion(formulario.getRawValue())`; si devuelve `null`, no emitir la solicitud. Los nombres se recortan y las fechas se normalizan a `YYYY-MM-DDTHH:mm:ss`, conservando la hora civil. Esta función prepara exclusivamente los campos del contrato `POST /api/visita`: `nombreVisitante`, `documentoVisitante`, `observacion`, `unidad: { id }`, `tipoVisita: { id }`, `vigenteDesde` y `vigenteHasta`. No envía identificador, usuario autorizante, estado, código ni token; el servidor asigna esos datos.

La vigencia exige fin estrictamente posterior al inicio: es la regla real de `chk_visita_vigencia` del script SQL. El nombre y observación mantienen sus límites de 150 y 500 caracteres. El servicio publicado por Gean exige documento. El 07/12/2026 Erick indicó que este flujo debe registrar DNI de exactamente 8 dígitos, admitiendo ceros iniciales. El validador exige `[0-9]{8}` y el campo utiliza texto, teclado numérico, longitud máxima de 8 y filtrado de caracteres al escribir o pegar. El documento se envía como cadena, sin convertirlo a número. El almacenamiento del backend conserva su campo de texto de hasta 30 caracteres; esta actualización no modifica backend ni SQL. La opción explícita `false` de los ayudantes genéricos permite omitir el documento, pero si se informa debe tener el formato indicado; el adaptador de registro siempre lo exige.

El servidor obtiene el actor autenticado, verifica su relación activa con la unidad, el tipo activo y el rango, y asigna el estado PREAUTORIZADA. También publica `GET /api/visita/mis-visitas`. Erick compartió el 07/12 capturas de la pantalla pública con Residente Prueba: nombre/documento vacíos muestran errores; inicio 16:00 y fin 15:00 muestran Periodo inválido y botón deshabilitado. Aún falta comprobar el registro válido, su recuperación y el nuevo formato de DNI en vivo. Debe contrastarse la interpretación de la hora civil con backend.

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

Resultado actualizado del 07/12/2026: compilación Angular con strictTemplates y TypeScript estricto satisfactoria; **30 pruebas aprobadas**, cero fallos. Se ejercitan el dashboard de indicadores, el controlador de costos, el FormGroup, los componentes de estado y el componente real de autorización con sus servicios sustituidos por dobles controlados. La ejecución inicial del PR #63 tenía 25 pruebas y el ajuste de contrato del PR #65 llegó a 27; este cambio incorpora tres casos del formato de DNI y su envío desde la pantalla.

| Subtarea | Pruebas | Escenarios principales |
| --- | ---: | --- |
| PMS-307 | 9 | Presets, límites de fecha, rango inválido, consultas atrasadas, edición/destrucción, errores parciales y HTTP, respuesta de otro periodo, reintento y ceros reales de la respuesta. |
| PMS-312 | 5 | Activo/periodo, ausencia/incompletitud/error, validación del detalle, cambio de activo, rango inválido sin petición. |
| PMS-322 | 9 | DNI de 8 dígitos con cero inicial; filtrado del campo; bloqueo del servicio con formato inválido; vigencia, longitudes, FormGroup y formato de solicitud. |
| PMS-327 | 2 | Estados no vigentes/desconocidos y resultados anteriores durante carga/error. |
| PMS-332 | 2 | Permiso explícito, bloqueo de reenvío y denegación ante resultados no autorizados o ambiguos. |
| PMS-338 | 3 | Secuencia del mismo evento, marcas inconsistentes y presentación de hora civil/carga/error. |

En la ejecución inicial del 05/12 se comprobó también la compilación optimizada del frontend completo. El primer `npm run build` no pudo descargar Google Fonts por la restricción de red del entorno. Se repitió con la descarga e incrustación de fuentes desactivadas temporalmente; scripts y estilos conservaron optimización. Esta compilación terminó satisfactoriamente y se restauró `angular.json`; esa excepción local no se publica en el PR. Se conservaron las advertencias existentes en TodasComponent y los presupuestos de estilos de alertas/detalle de incidencias. El ajuste de DNI del 07/12 se verificó con la compilación estricta del ejecutor, que ahora incluye la pantalla real de autorización y su plantilla.

Entorno de comprobación: Node.js 26.14.0, Angular 19.2.25 y dependencias locales del proyecto. Las pruebas usan fixtures; no generan datos en Railway ni representan aceptación del piloto. No se ejecutó un navegador autenticado ni se verificó el resultado visual integrado de las pantallas pendientes. No se ejecutaron pruebas Java porque este cambio no modifica backend, Java 25 ni la base de datos.

## Cierre y asistencia de IA

El PR #63 fue fusionado mediante `79f817c`. PMS-307 se validó posteriormente en la web pública con dos periodos y la restricción del calendario, y pasó a Listo. Las otras cinco subtareas conservan estado En curso. PMS-322 ya está incorporada a la pantalla de Hans y este cambio ajusta allí el DNI; queda comprobar el registro válido y el formato nuevo en vivo. Las demás subtareas conservan sus dependencias de integración o corrección y aceptación. No se crean nuevas rutas ni se sustituye el formulario de PMS-321.

Registro para el Anexo A: ChatGPT/Codex, Sprint 4, revisión del código integrado y del contrato de visitas de Gean, desarrollo asistido de PMS-307/312/322/327/332/338 y ajuste del DNI solicitado por Erick, pruebas y guía. Validación ejecutada por el asistente: compilación estricta y 30 pruebas; compilación optimizada inicial con la excepción local de fuentes descrita. Erick ejecutó la validación pública de los filtros de PMS-307 y las comprobaciones de obligatorios/rango de visitas, compartiendo capturas. Revisión y comprensión del ajuste de DNI por el equipo y validación final de ese cambio y del registro de visitas: pendientes. Este cambio solo modifica frontend, pruebas frontend y esta guía; no modifica backend ni SQL.

Fuentes: guía ISIL 2026-2 y rúbrica del Entregable 5; instrucciones maestras; CA oficiales de PMS-21/22/29/30/31/32; PR #64 y su nota de integración; esquema SQL y entidades de visita/acceso existentes. No se crean actas, métricas de Scrum, aceptación ni actividades retrospectivas ficticias.

