# Consolidación de coordinaciones y métricas — Sprint 4

Documento elaborado el 15/12/2026. No es un acta contemporánea de una reunión con fecha o asistentes reconstruidos. Fuentes: confirmación de Erick en esta conversación, Sprint 4 del tablero PMS y corte de tareas SP4 de Jira.

## Procedencia de las coordinaciones

Erick confirmó que el Planning y la retrospectiva del Sprint 4 se realizaron mediante chat. Se registra esa confirmación como testimonio del Product Owner. La conversación no individualiza fechas de las sesiones, participantes por intercambio, capacidad disponible ni acuerdos específicos de retrospectiva; esos datos no se completan mediante simulación.

El registro técnico permite asociar las coordinaciones con el trabajo real: integración de vistas de costos/acciones, pruebas de visitas, ajustes de vigencia, validación por roles y avisos administrativos/portería. Las decisiones documentadas en los PR son evidencia de implementación y revisión técnica, no una lista ficticia de Daily Scrum celebrados cada día.

## Sprint y alcance consultados

| Campo | Dato de Jira |
| --- | --- |
| Tablero | PMS board, ID 3 |
| Sprint | Sprint 4, ID 5, activo |
| Inicio registrado | 28/11/2026 22:42:54, America/Lima |
| Fin planificado | 17/12/2026 23:30, America/Lima |
| Objetivo registrado | MVP, integración y funcionalidades complementarias; integración, funcionalidades restantes, pruebas y MVP |
| Entregable | Informe completo con capítulos I–V, carátula, índice, resumen, referencias y anexos |

Estas fechas provienen de los metadatos del sprint. No se usan como fecha del Planning o de la retrospectiva. La descripción de exposición del sprint aún conserva el formato general anterior; para la entrega prevalece la guía específica con dos videos.

Las siete HU funcionales son PMS-21, 22, 28, 29, 30, 31 y 32: costos, indicadores, acciones de alertas y cuatro flujos de visitas. La tarea inicial PMS-299 presenta 30 SP como estimación prevista, pero el corte actual no contiene una línea base que pruebe su compromiso formal en Planning. No se atribuye esa cifra como velocidad obtenida o como horas ejecutadas.

## Seguimiento y métricas del corte

Se consultaron las tareas cuyo resumen contiene SP4: 63 registros, de los cuales uno es el contenedor PMS-277. Para describir la cohorte operativa se excluye ese contenedor y se conservan las 62 tareas restantes:

| Estado antes de esta actualización documental | Cantidad |
| --- | ---: |
| Listo | 47 |
| En curso | 4 |
| Por hacer | 11 |
| Total | 62 |

La proporción de tareas en Listo es 47/62 = 75.8 %. Es un **corte de estados de tareas**, no una velocidad en SP, aceptación del 75.8 % del MVP ni un burndown. Incluye tareas técnicas y documentales de tamaños diferentes. Los cambios de estado documentales posteriores deben reflejarse en un nuevo corte, sin reescribir este denominador histórico.

No se utiliza el 83 % global que devuelve el resumen del tablero como cumplimiento del Sprint 4: ese conjunto incorpora también historias y tareas históricas de otros incrementos. Tampoco se cuentan a la vez historias padre y subtareas como unidades equivalentes de avance.

En las siete subtareas frontend de Erick, seis figuran Listo y PMS-317 En curso. En QA, cinco de siete figuran Listo, mientras costos y acciones continúan en curso. La matriz de aceptación relaciona esos estados con los resultados disponibles. Las siete HU padre mantienen En curso; requieren conciliación con los CA y la DoD antes del cierre final.

## Impedimentos y tratamiento verificable

| Situación | Tratamiento documentado | Estado al corte |
| --- | --- | --- |
| Costos incompletos y borrador local | Vista distingue datos del servidor, ausencia de costos y borrador del navegador; QA PMS-313 delimita consulta validada | Persistencia adicional de costos pendiente según PMS-278/279/280 |
| Registro independiente de acciones | Formulario no anuncia un guardado sin contrato; adaptador de historial preparado | GET de historial publicado en `ae9b01b`; registro independiente e integración/QA pendientes |
| Avisos no visibles al entrar después de un cambio | PR #81 incorpora estado actual; PR #82 integra el acceso en la cabecera | Integrado y desplegado; mantener validación del equipo por escenario |
| Alertas internas necesarias también para portería | PR #83 conecta campana y sondeo por rol, sin acuse automático al cerrar | Integrado y desplegado |
| Videos finales | Guion ajustado a la guía específica | Erick confirmó que falta grabarlos |

## Retrospectiva y mejoras

La realización por chat está confirmada por el PO. Las siguientes conclusiones son un análisis de la experiencia verificable para preparar la consolidación; **no se presentan como acuerdos ya votados o asignados por el equipo**:

- Conservar PR con merge, evidencia por rol y separación entre datos persistidos y borradores.
- Mejorar la publicación conjunta de rutas, métodos, payloads, respuestas y ejemplos de error; la ausencia de contrato de acciones retrasó su integración.
- Coordinar pruebas con periodos suficientemente amplios y registrar hora Lima/UTC sin asumir la zona del servidor.
- Evitar índices desactualizados y cierres de tareas que no correspondan a la versión y evidencia citadas.
- Ratificar los responsables y plazos de los compromisos derivados de la retrospectiva, además de conservar el chat que los respalde.

## Condiciones de cierre documental

Para PMS-299 falta enlazar el chat o registro de Planning con fecha, participantes, capacidad y compromiso inicial. Para PMS-304 falta individualizar los acuerdos reales de retrospectiva y el respaldo de las métricas finales/burndown si se utiliza. Esta consolidación acredita trabajo documental realizado y la confirmación del PO; no sustituye esos detalles ni justifica cerrar el sprint activo automáticamente.

Anexo A: ChatGPT/Codex consolidó información de Jira, la confirmación del PO y los PR. Se verificaron cálculos de conteo; no se fabricaron ceremonias, nombres de asistentes, horas, estimaciones o mediciones retrospectivas.
