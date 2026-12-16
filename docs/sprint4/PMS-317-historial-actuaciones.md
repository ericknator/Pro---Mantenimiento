# PMS-317: preparación del historial de actuaciones

> Registro histórico del 09/12. La conexión real del GET y el tratamiento de la emisión con origen nulo se incorporan el 16/12: [integración del historial](PMS-317-CONSULTA-HISTORIAL-2026-12-16.md). Las dependencias descritas abajo corresponden al corte original.

Fecha de trabajo: 09/12/2026. Base revisada: `eba315a8028520d0e0e958cb8ab307250e58787a`.

## Alcance implementado

Se prepara `HistorialActuacionesComponent` y su adaptador para conectar el formulario de PMS-316 con el historial confirmado por el servidor. Es trabajo frontend propio de PMS-317; no reemplaza el formulario de Hans ni publica una ruta alternativa.

El modelo usa el subconjunto real de `ActuacionAlertaInternaEntity`: `id`, `alerta.id`, `actor.id`, nombres/apellidos del actor cuando existen, `estadoAnterior`, `estadoNuevo`, `observacion` y `creadoEn`. No utiliza `AlertaInternaEntity.actualizadoEn` como fecha de todas las actuaciones ni coloca nombres predeterminados de residentes o porteros.

`adaptarHistorialActuaciones` exige una lista para la alerta seleccionada. Rechaza identificadores inválidos/duplicados, referencias a otra alerta, responsables o estados ausentes, transiciones incoherentes y marcas imposibles. Conserva observaciones y responsables del registro; si solo existe identidad numérica presenta ese identificador, sin inventar un nombre. Ordena cronológicamente por la marca civil (incluidas fracciones), con ID como desempate, sin alterar los objetos recibidos.

Las fechas Jackson se admiten como texto civil o arreglo numérico y se presentan sin convertirlas a UTC. No se deduce la zona del servidor. Una actuación con el mismo estado anterior/nuevo requiere descripción no vacía; un cambio de estado histórico sin observación conserva esa ausencia y no se presenta como una acción independiente completada.

## Conexión pendiente

La pantalla padre debe importar el componente y suministrar una función estable que **solo consulte** el historial autorizado de la alerta:

```html
<app-historial-actuaciones
  [alertaId]="alertaSeleccionadaId"
  [cargar]="consultaHistorialConfirmada" />
```

Los nombres del ejemplo representan propiedades de la pantalla padre; no se afirma que ya existan en PMS-316. No hay URL inventada ni solicitud HTTP nueva en este cambio.

Después de un registro aprobado por el servicio, el padre puede llamar a `actualizarTrasRegistro(respuestaPersistida)`. Esa respuesta debe identificar la actuación y su alerta. El componente consulta nuevamente y exige recuperar ese mismo ID antes de mostrarlo: no añade optimistamente una acción a partir del texto del formulario ni crea marcas con la hora del navegador. Si el registro no aparece, informa que todavía no pudo comprobarlo. Al cambiar de alerta, reintentar o destruir la pantalla se descartan respuestas anteriores.

Solo una lista vacía confirmada se muestra como ausencia de actuaciones. Un fallo o una respuesta incompleta son errores y retiran los datos anteriores; el mensaje técnico del servidor no se expone al usuario.

## Dependencias observadas en main

- PMS-316 está En curso en Jira. La bandeja publicada contiene recepción y cambios de estado; todavía no incorpora el formulario independiente de acciones.
- `PATCH /api/alerta-interna/{id}/actualizar-estado` registra una transición y devuelve `AlertaInternaEntity`. Esa respuesta no identifica una nueva `ActuacionAlertaInternaEntity` para la confirmación anterior.
- El repositorio de actuaciones consultado expone la última observación; no se encontró un endpoint para recuperar la lista de actuaciones de una alerta ni registrar una acción independiente sin transición. El `AccionAlertaEntity` encontrado está vacío.
- Gean tiene PMS-284/285/286 en Listo en Jira. La revisión distingue ese estado registrado de la integración verificable: falta acordar/publicar la operación de consulta y el contrato de registro de la actuación para cerrar este flujo.

Estas dependencias no impiden preparar el componente y sus pruebas, pero impiden declarar PMS-317 terminada. Esta preparación puede incorporarse a main sin dar por terminado el flujo: no añade rutas ni conecta todavía el componente a las pantallas públicas. No se modificó backend, base de datos, configuración de producción, rutas ni dependencias.

## Verificación ejecutada

```bash
node scripts/sprint4-test/run-alertas.cjs
```

Resultado del 09/12: **20 pruebas aprobadas, cero fallos**, precedidas por compilación Angular con plantillas y TypeScript estrictos del componente real. Este ejecutor independiente no requiere qrcode ni depende del PR #70.

Se comprobaron asociación con la alerta, identidad del responsable, orden y marcas civiles, ausencia/incompletitud/error, distinción entre actuación y transición, descripción obligatoria para la primera, recuperación del registro confirmado, falta de ese registro, respuestas atrasadas, cambio de alerta, destrucción y recuperación en una instancia nueva mediante una consulta controlada.

Las pruebas utilizan fixtures y promesas controladas. No realizan registros en Railway ni prueban un endpoint Java o una recarga autenticada real. La recuperación en otra instancia es una prueba de comportamiento frontend, no evidencia de persistencia en la base de datos.

Entorno: Node.js 24.22.3 del runtime disponible y dependencias Angular locales. El Node del sistema no inicia por una biblioteca simdjson ausente; se utilizó el runtime existente sin modificar el sistema. No se ejecutó una compilación de producción completa ni aceptación en navegador en este cambio. Las 59 pruebas de los componentes anteriores y adaptadores de portería corresponden a otro ejecutor/PR; no se presentan como parte de estas 20.

## Cierre e IA

PMS-317 se mantiene En curso hasta incorporar el componente en PMS-316, conectar las operaciones reales y comprobar el registro y recuperación tras recarga, con permisos y rechazo de descripción vacía también por API. La QA integral corresponde a PMS-318.

Registro para Anexo A: ChatGPT/Codex, Sprint 4, revisión de la tarea y contratos existentes, preparación asistida del componente/adaptador, documentación y 20 pruebas frontend con compilación estricta. Comprensión y revisión del equipo y prueba integrada en vivo: pendientes. No se crearon actas, métricas Scrum ni resultados de aceptación.

Fuentes: guía ISIL 2026-2 y rúbrica del Entregable 5, instrucciones maestras, HU-ALT-06/PMS-28 y PMS-315/316/317/318, entidades y controlador de alertas del commit base.
