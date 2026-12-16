# PMS-314 — Consulta de costos por activo y reglas de cálculo

Documentación funcional del alcance integrado al 15/12/2026. HU-MAN-07 / PMS-21. Fuentes: código de consulta, integración de PR #76 y registro QA [PMS-313](https://gean-team-isil.atlassian.net/browse/PMS-313). La consulta y el borrador local tienen alcances distintos, que se describen a continuación.

## Necesidad y criterios de aceptación

El administrador consulta el gasto registrado para identificar activos que requieren atención. CA-01 exige total y detalle de costos autorizados dentro del periodo seleccionado; CA-02 exige informar ausencia o información incompleta sin producir valores ficticios.

## Acceso y recorrido

1. Iniciar sesión como administrador y abrir **Mantenimiento → Costos**, ruta `/administrador/mantenimiento/costos`.
2. Elegir últimos tres meses, seis meses, año o periodo personalizado. Los presets comienzan el primer día del mes inicial y terminan hoy según America/Lima. Un periodo personalizado de un solo día es válido; se incluyen ambos extremos.
3. Aplicar el periodo. El listado relaciona el activo con sus intervenciones y costos disponibles. Abrir el detalle con `/administrador/mantenimiento/costos/{id}`.
4. Revisar cantidad de intervenciones, cantidad con/sin costo y detalle por intervención. Contrastar los importes con sus registros de origen antes de utilizarlos para una decisión.
5. Si se edita un periodo o se cambia de activo, el resultado anterior se retira hasta confirmar una consulta válida. Una fecha imposible, vacía o invertida impide la consulta. Los fallos permiten reintentar.

## Fuentes y asociación

La vista consulta con Bearer las listas `GET /activo`, `/tarea-preventiva`, `/intervencion-preventiva` e `/incidencia`. Las cuatro deben responder correctamente, con identificadores válidos y sin duplicados. Un fallo parcial no se convierte en una confirmación de que no existen datos.

Los preventivos se relacionan con el activo de su tarea y utilizan la fecha efectiva de intervención. Las incidencias se relacionan con su activo y, para costos ejecutados, utilizan la solución; una incidencia aún abierta no se presenta como una intervención concluida. No se sustituye una fecha ausente por hoy ni se fusionan registros distintos porque coincidan descripción y día. El responsable y las fechas recibidos no se reemplazan con los de un borrador.

## Cálculo y presentación

Para las intervenciones del activo incluidas en el periodo, el subtotal disponible se calcula como:

`subtotal = suma(redondear(costo confirmado × 100)) / 100`

La suma se realiza en céntimos y se comprueba el rango numérico. Solo se admiten importes no negativos, finitos y con hasta dos decimales. Un cero recibido es un costo registrado; un valor ausente es información incompleta.

| Datos recibidos | Presentación esperada |
| --- | --- |
| Todas las intervenciones tienen costo confirmado | Total acumulado y detalle de los registros del periodo |
| Alguna intervención no tiene costo | Información incompleta; se conservan importes individuales disponibles, sin afirmar un total completo o una participación definitiva |
| Activo sin costos registrados en el periodo | Mensaje de ausencia de costos; no se inventan importes ni estimaciones |
| Consulta fallida o registros inválidos | Error y reintento; no se presenta como periodo vacío confirmado |

El ranking y la participación dependen de que la información esté completa. La ausencia de costos de un activo no constituye prueba de que no haya requerido mantenimiento.

## Borradores y límite de persistencia

**Preparar borrador de costo** conserva información únicamente en el navegador, mediante `localStorage`. La ventana lo advierte; el borrador no modifica el total del servidor ni constituye un costo autorizado compartido con otro equipo. Si el almacenamiento local falla, se informa el error.

La consulta actual deriva resúmenes en el frontend a partir de los registros recibidos. PMS-278/279/280 continúan Por hacer en el corte de Jira consultado. El contrato de intervenciones preventivas incluye costo; no se atribuye un registro persistente de costos correctivos a una operación que todavía no lo publica. Esta documentación no da por finalizada esa implementación.

## Casos de QA registrados

El registro de PMS-313 consigna cumplimiento de CA-01 y CA-02 **en la consulta**, manteniendo la tarea En curso por el alcance pendiente del backend:

| Caso documentado por QA | Resultado consignado |
| --- | --- |
| Dos intervenciones: S/ 350.00 y otra sin costo | Información incompleta, 1 de 2 con costo y fila SIN COSTO |
| Periodo 01/11–30/11 con una intervención con costo | S/ 350.00 y detalle MNT-0001 |
| Otro activo sin costos | Mensaje de ausencia sin completar importes ficticios |
| Fecha final anterior a inicial | Rechazo del periodo |
| Preparar borrador | Advertencia de almacenamiento solo en navegador, sin cambiar total |

Son resultados **reportados en Jira con capturas adjuntas**, no pruebas nuevas ejecutadas por esta revisión documental ni una verificación directa de la BD. Los ejemplos no deben reutilizarse como datos actuales del piloto después de cambiar de BD o periodo.

## Trazabilidad y mantenimiento del documento

- Implementación: `CostosMantenimientoService`, `CostosMantenimientoComponent`, `shared/costos/periodos-costos.ts` y `shared/filtro-periodo/periodo-consulta.ts`.
- Integración: [PR #76](https://github.com/ericknator/Pro---Mantenimiento/pull/76), PMS-311/312 y documento de integración del 13/12.
- QA: PMS-313. Al publicar persistencia de costos, actualizar fuentes, reglas y casos de recarga/consulta desde otro equipo antes de describir el borrador como registro definitivo.
- Anexo A: asistencia ChatGPT/Codex en redacción y contraste de código, CA y registro QA. Validación documental: correspondencia con la implementación y con los límites declarados en PMS-313. No se ejecutaron escrituras operativas ni se generaron resultados nuevos de QA.
