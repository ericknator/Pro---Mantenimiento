# PMS-317: consulta integrada del historial de alertas

Fecha: 16/12/2026, America/Lima. Base revisada: `68a9addd8f01f9682ef47cc5956705b3ee277d9c`.

## Comportamiento implementado

La bandeja compartida de portería y administración consulta `GET /alerta-interna/{id}/historial` al abrir una alerta. El ID procede de la selección; `4` es únicamente el ejemplo del contrato. El servicio utiliza la URL base configurada del proyecto y el token Firebase de la sesión.

El historial presenta los registros devueltos por el servidor en orden cronológico: emisión, transiciones y actuaciones sin transición cuando existan y contengan descripción. Se muestran el responsable, la fecha civil y la observación de cada registro. La emisión del backend tiene `estadoAnterior: null` y destino `EMITIDA`: se reconoce como origen de la alerta, sin inventar un estado anterior. Un origen ausente o nulo con otro destino sigue siendo un error de contrato.

La visualización usa una línea de tiempo compacta con botón de actualización, foco de teclado y mensajes diferenciados para carga, error y lista vacía confirmada. Las observaciones se interpolan como texto. La asociación con la alerta, los identificadores únicos, la identidad del actor y las marcas temporales se verifican antes de presentar resultados.

Al confirmar recepción, iniciar atención o cerrar la alerta, una respuesta satisfactoria del servicio solicita una nueva lectura del historial. También se refresca al actualizar la bandeja con la misma alerta abierta. Las respuestas antiguas no reemplazan el historial de otra selección; una actualización de estado tardía tampoco vuelve a abrir la alerta anterior. El administrador conserva los controles de consulta; los controles de recepción y atención siguen reservados a portería.

## Contrato contrastado en el repositorio

- `AlertaInternaRestController`: GET `/{id}/historial`, respuesta lista de `ActuacionAlertaInternaEntity`.
- `AlertaInternaServiceImpl.obtenerHistorial`: valida acceso mediante `findById` y recupera actuaciones por alerta, ordenadas cronológicamente.
- Entidad: `id`, `alerta`, `actor`, `estadoAnterior` nullable, `estadoNuevo`, `observacion` y `creadoEn`.
- La emisión persiste el origen nulo. Recepción y actualizaciones de estado registran sus respectivas transiciones.

Esta revisión del código confirma el contrato publicado en el repositorio; no sustituye una comprobación autenticada del despliegue o de sus permisos efectivos.

## Verificación reproducible

| Ejecutor | Resultado del 16/12 |
| --- | --- |
| `node scripts/sprint4-test/run-alertas.cjs` | 23 pruebas aprobadas |
| `node scripts/sprint4-test/run-integracion.cjs` | 28 pruebas aprobadas |
| `SPRINT4_DOM_MODULE=/tmp/pms-historial-dom/node_modules/happy-dom node scripts/sprint4-test/run-avisos.cjs` | 37 pruebas de avisos y 8 de DOM/Angular aprobadas |
| `npm run build` en `frontend` | Compilación de producción aprobada; carga inicial 458.70 kB |

La primera compilación completa detectó una instalación local incompleta de `qrcode`. Se restauraron las dependencias declaradas mediante `npm ci --ignore-scripts --no-audit --no-fund`, sin editar manifiestos ni lockfile, y se repitieron los tres ejecutores y la compilación con resultado satisfactorio. El build conserva las advertencias previas de TodasComponent, presupuestos SCSS y formato CommonJS de qrcode; no se modificaron presupuestos para ocultarlas.

Los ejecutores compilan las plantillas/componentes reales con comprobaciones estrictas. Las pruebas cubren el GET dinámico con Bearer, errores HTTP, emisión con origen nulo, secuencia de estados, orden temporal, actualización tras recepción desde el botón, consulta administrativa, observaciones como texto, respuestas atrasadas y conservación del bloqueo del registro independiente.

El entorno DOM usa `happy-dom@20.8.3` instalado en `/tmp`, fuera del proyecto. Las pruebas utilizan HTTP y datos controlados: no son evidencia de aceptación en producción ni de persistencia directa en la base de datos.

## Alcance restante de la integración de acciones

El GET habilita la **consulta**. El controlador revisado no expone una operación para registrar una acción independiente sin cambiar el estado. `actualizarEstado` avanza de RECIBIDA a EN_ATENCION o de EN_ATENCION a ATENDIDA; no reemplaza ese registro independiente. El formulario conserva su aviso y guardado deshabilitado hasta disponer de ese contrato.

Para cerrar la integración completa se requiere comprobar el registro de una acción con descripción, su recuperación tras recarga y los permisos/rechazos por API. La QA integral se sigue en PMS-318. Esta entrega no cambia estados de Jira ni reabre la aceptación documental de PMS-319.

## Trazabilidad y uso de IA

HU-ALT-06/PMS-28 → PMS-317 (conexión frontend) → servicio de alertas, adaptador y componente de historial → pruebas anteriores. PMS-318 conserva la validación integral. La preparación original queda en `PMS-317-historial-actuaciones.md`, identificada con su fecha.

Anexo A: ChatGPT/Codex, Sprint 4, revisión del contrato del repositorio, implementación asistida de la consulta, adaptación del origen nulo, pruebas frontend y documentación. Las validaciones ejecutadas son las indicadas arriba; la revisión y demostración autenticada del equipo no se dan por realizadas en este registro. No se modifican backend, base de datos, dependencias declaradas ni configuración de producción.

## Registro independiente de acciones

El formulario de Portería usa `POST /alerta-interna/{id}/acciones` con `tipo`, `descripcion` y `fechaAccion` como fecha y hora de Lima. El servidor toma el responsable de la sesión, exige descripción y devuelve el ID de la actuación con HTTP 201. Solo Portería puede registrar una acción mientras la alerta está en atención.

Se reutiliza `actuacion_alerta_interna`. El registro conserva el mismo estado de origen y destino y guarda el tipo junto a la descripción en la observación. La alerta mantiene su estado. El guardado y las transiciones usan un bloqueo de la misma alerta para comprobar el estado vigente dentro de la transacción. La pantalla vuelve a consultar el historial y verifica que incluya el ID confirmado.

La compilación de producción y 106 pruebas automatizadas pasaron. Las pruebas de HTTP y Angular usan datos controlados y comprueban el rechazo de una descripción vacía, los permisos, el rechazo de alertas atendidas y la recuperación de la misma actuación. El caso con una sesión de Portería y la base de producción corresponde a la validación de PMS-318.

Anexo A. ChatGPT/Codex asistió con la integración, la redacción y las comprobaciones automatizadas. Las pruebas controladas no equivalen a una aceptación del equipo en producción.
