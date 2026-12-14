# PMS-312 / PMS-317 — Integración de las actualizaciones del frontend

Revisión y verificación técnica: 13/12/2026, America/Lima.

## Actualización posterior — 14/12/2026

El texto técnico de abajo conserva su corte original, previo al registro de aceptación. Después, Erick compartió capturas de producción del 13/12: cuatro consultas HTTP 200, detalle del activo de prueba sin datos, preset de seis meses y periodo de un solo día `13/12/2026–13/12/2026`. La evidencia y su alcance se registraron en el comentario **10316** de [PMS-312](https://gean-team-isil.atlassian.net/browse/PMS-312), que pasó a **Listo**. Ese recorrido ya está validado y no se solicita repetirlo por esta actualización.

El cierre corresponde a periodo y ausencia de datos del frontend; no acredita persistencia completa de costos ni endpoints dedicados. QA [PMS-313](https://gean-team-isil.atlassian.net/browse/PMS-313) y [PMS-318](https://gean-team-isil.atlassian.net/browse/PMS-318) figuran **En curso** al 14/12; **PMS-317 permanece En curso** por el contrato de registro/consulta.

La guía específica recibida para Entregable 5 actualiza la exposición a dos videos asíncronos. La referencia a la página 10 de la guía general en la revisión original no describe el formato final vigente. No se ejecutaron pruebas nuevas ni se cambió el software en esta actualización documental.

## Base revisada

Se actualizó la copia de trabajo mediante `git pull --no-rebase origin main`, desde `0eb4d3a` hasta `12dfe3a`. La actualización incorpora el formulario de acciones de PMS-316 (PR #74) y la vista de costos de PMS-311 (PR #75). El diff entre esas versiones no contiene cambios del backend.

Se contrastaron la guía oficial ISIL (rúbrica del Sprint 4, página 10), las instrucciones maestras, los contratos presentes en el código y los comentarios de integración de PMS-311 y PMS-316. El objetivo de esta intervención es integrar controles sobre las pantallas existentes y distinguir lo consultado al servidor de lo que todavía no se guarda en él.

## PMS-312: periodo y ausencia de datos

Se conserva el diseño de PMS-311 y se conecta la validación de periodos utilizada por el frontend:

- Fechas civiles inclusivas y calendario de Lima. Los presets comprenden el mes actual y los dos/cinco meses anteriores, desde su primer día hasta hoy; el preset anual comienza el 1 de enero.
- Un día es un periodo válido. Fechas vacías, imposibles o invertidas impiden la consulta.
- Editar fechas, seleccionar otro activo o cambiar periodo retira el resultado previo. Las respuestas atrasadas y las posteriores a destruir la pantalla se descartan.
- Las cuatro fuentes deben responder listas válidas: `GET /activo`, `/tarea-preventiva`, `/intervencion-preventiva` y `/incidencia`, autenticadas con Bearer. Un fallo parcial, una respuesta mal formada o datos duplicados producen un error, no una lista vacía confirmada.
- Los preventivos usan su ejecución y los correctivos su fecha de solución. Una incidencia todavía abierta no se cuenta como intervención ejecutada. No se reemplaza una fecha ausente por hoy ni se fusionan dos intervenciones distintas porque tengan el mismo texto y día.
- Un costo ausente es distinto de cero recibido del servidor. Se rechazan importes inválidos y la suma por activo se realiza en céntimos.
- Cuando existen intervenciones sin costo no se presenta un total acumulado completo ni una participación o mayor gasto confirmados. El detalle conserva los costos individuales disponibles.

La consulta actual deriva los resúmenes en el frontend a partir de los registros recibidos. **No se afirma que estén publicados los endpoints dedicados de PMS-279/280 ni que el servidor calcule estos totales.** `IntervencionPreventivaEntity` contiene `costo`; el contrato de incidencia revisado no contiene un costo persistente. Esa diferencia debe resolverse en la integración de costos correctivos.

Los importes que PMS-311 conservaba en `localStorage` quedan identificados como **borradores de este navegador**: no sustituyen costo, fecha o responsable recibidos del servidor ni completan un total. El modal detecta un fallo al guardarlos. Un fallo de este borrador tampoco se propaga como si hubiera fallado el registro principal de la intervención ya enviado al servidor. El registro compartido de costos requiere completar su contrato del backend.

## PMS-317: historial y registro de acciones

El formulario de PMS-316 queda acompañado por `HistorialActuacionesComponent`, conservando el adaptador ya preparado en PR #71. Se retira la línea de tiempo que asignaba IDs y responsables locales y reconstruía transiciones con `actualizadoEn`.

En el contrato revisado existen la bandeja, el detalle y el cambio de estado de una alerta, pero no se encontró una operación publicada para registrar una acción independiente ni obtener su lista de actuaciones. El cambio de estado devuelve una alerta y modifica su flujo; no se utiliza como sustituto del registro de una acción.

Por tanto, el formulario informa que el registro todavía no está habilitado y no anuncia un guardado persistente. El historial informa su indisponibilidad cuando no tiene configurada una consulta. No se crean actuaciones, marcas temporales o responsables ficticios, ni se consultan URLs supuestas. El resumen muestra el residente recibido en la alerta o informa que no se dispone del emisor.

Para terminar PMS-317 se necesita el contrato publicado de registro y consulta. Después se conectará la consulta al componente y se verificará que una acción registrada se recupere con el mismo ID, alerta, actor y fecha, incluso después de recargar. **PMS-317 permanece En curso.**

## Verificación ejecutada

| Ejecutor | Resultado observado |
| --- | --- |
| `node scripts/sprint4-test/run-integracion.cjs` | 21 pruebas nuevas aprobadas |
| `node scripts/sprint4-test/run.cjs` | 59 pruebas aprobadas |
| `node scripts/sprint4-test/run-alertas.cjs` | 20 pruebas aprobadas |
| `node scripts/sprint4-test/run-porteria.cjs` | 38 pruebas aprobadas |
| Desde `frontend`: `node node_modules/@angular/cli/bin/ng.js build --configuration production` | Compilación de producción aprobada |

Total: **138 pruebas automatizadas aprobadas**, con servicios y datos controlados y compilación de plantillas estricta. No constituyen aceptación en producción ni una comprobación directa de la BD. La compilación mantiene advertencias de `TodasComponent`, presupuestos SCSS de costos/alertas/incidencias y CommonJS `qrcode`; no se alteraron los presupuestos ni la configuración de producción.

## Recorrido previsto en el corte técnico original

Con una sesión de administrador, abrir `/administrador/mantenimiento/costos`, entrar al detalle de un activo y aplicar un periodo de un solo día. Comprobar el mensaje para datos ausentes o incompletos según la respuesta real. Editar las fechas para verificar que se retire el resultado anterior; aplicar un rango invertido y confirmar el mensaje de validación. Si falla una consulta, verificar el estado de error y el reintento. Comparar cualquier costo mostrado con las intervenciones recibidas; comprobar que un borrador no modifica el total.

En ese corte técnico, PMS-312 seguía En curso hasta registrar la evidencia de aceptación. La actualización del 14/12 al inicio de este documento recoge su validación posterior y estado Listo. PMS-317 requiere además el contrato descrito y su QA en PMS-318. No se cambian responsables ni se cierra trabajo de otros integrantes.

La validación horaria de visitas continúa pendiente: la revisión del código de esta base conserva `LocalDateTime.now()` sin zona explícita. Un ajuste de configuración en Railway puede existir fuera del repositorio y debe comprobarse con una visita nueva, vigente según Lima. Las pruebas anteriores de PMS-339 no se convierten en aprobadas por estas actualizaciones de frontend.

## Registro para Anexo A

Herramienta: ChatGPT/Codex. Fase: integración y pruebas del Sprint 4. Actividad: revisión de PR #74/#75 y contratos; controles de periodo y datos incompletos; separación de borradores y registros del servidor; incorporación del componente de historial; pruebas automatizadas y documentación. Artefactos: archivos frontend modificados, `periodos-costos.ts`, ejecutor `run-integracion.cjs`, sus 21 pruebas y este registro. Validación realizada: 138 pruebas controladas y compilación de producción; aceptación integrada por el equipo pendiente según el recorrido anterior. No se generaron ceremonias, feedback, registros operativos ni resultados de producción ficticios.
