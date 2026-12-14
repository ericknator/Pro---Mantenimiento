# Preparación del recorrido de incidencias — 13/12/2026

Este documento prepara una prueba y una demostración en vivo. Los pasos de producción de la tabla **no se han ejecutado como parte de esta revisión**; sus resultados deben completarse con la evidencia del equipo. No constituye un acta de Sprint Review ni aceptación del MVP.

## Aclaración posterior — 14/12/2026

Erick confirmó que el ciclo completo de incidencias ya había sido validado por el equipo. El informe Avance 04 conserva el caso **INC-2026-0015 hasta Cerrada**. La nota del 13/12 describe la revisión y las pruebas específicas de PR #77; no anula la validación anterior ni requiere repetir el ciclo completo para cerrar ese cambio.

La nueva guía específica de Entregable 5 pide dos videos independientes: pitch de máximo 30 segundos y storytelling/demostración del producto desplegado de máximo 15 minutos, con participación operativa de todos. Grabar ese recorrido corresponde a preparar la entrega audiovisual; no equivale a declarar pendiente la validación funcional ya realizada. No se necesita crear otra cuenta residente si ya existen cuentas de demostración válidas.

No se ejecutaron nuevas pruebas en esta actualización documental. Los resultados de 24 pruebas y compilación de abajo conservan su fecha y alcance originales.

## Revisión realizada

Base: `5b70f0c`. Se comprobaron las rutas Angular, los servicios de incidencias, `IncidenciaRestController`, las transiciones de `IncidenciaServiceImpl` y la documentación previa de PMS-276. La copia estaba actualizada con main y no había PR abierto del nuevo dashboard al consultar GitHub.

El dashboard y el popup permanecen coordinados con Hans, sobre el diseño de Diego. Esta intervención se limita al formulario de reporte y a preparar el recorrido de incidencias. No modifica backend, BD, roles, contraseñas ni el dashboard.

## Corrección aplicada al reporte

El formulario comprobaba `required` y longitud sobre el texto original y lo recortaba después. Una descripción de diez espacios podía pasar y enviarse vacía, o una ubicación formada solo por espacios podía llegar al servicio.

Ahora `ReportarComponent.enviar()` recorta ubicación y descripción antes de aplicar las validaciones existentes. Los valores inválidos quedan señalados en el formulario y no se invoca la creación. Los válidos se envían recortados. Un fallo conserva el texto validado y los archivos para corregir o reintentar.

Verificación ejecutada con datos y servicios controlados:

- Antes de corregir, las pruebas nuevas reprodujeron el envío indebido de texto vacío y la conservación de texto sin normalizar tras un fallo.
- Después de corregir: `node scripts/sprint4-test/run-integracion.cjs`, **24 pruebas aprobadas** (21 anteriores y 3 nuevas de reporte).
- Desde `frontend`: `node node_modules/@angular/cli/bin/ng.js build --configuration production`, **aprobado**. Se mantienen las advertencias conocidas de plantillas, presupuestos SCSS y `qrcode`; no se cambiaron presupuestos ni dependencias.

Estos resultados verifican el frontend con respuestas controladas, incluida una respuesta de error simulada. No prueban el recorrido completo contra producción.

## Preparación antes de ejecutar

Disponer de sesiones de administrador, residente y personal de mantenimiento. La cuenta residente debe tener unidad asociada; el responsable asignado debe estar activo. Si se decide demostrar el alta de un residente nuevo, realizarla desde `/administrador/residentes` y utilizar esa misma cuenta en el reporte y la confirmación final. No alternar propietarios de la incidencia durante la prueba.

Datos **propuestos para la prueba**, no un incidente real: ubicación «Zona común — prueba de demostración»; descripción «Prueba de demostración: se observa una fuga de agua en el lavadero del área común». Elegir una categoría real del catálogo y una evidencia de prueba cuando corresponda. Registrar el ID y código que devuelva el servidor; no asignarlos previamente.

## Recorrido previsto y evidencia que se necesita

| Paso | Rol y ruta | Acción | Resultado esperado por comprobar |
| --- | --- | --- | --- |
| 1 | Residente · `/incidencias/reportar` | Registrar categoría, ubicación y descripción; adjuntar evidencia de prueba si corresponde | Se crea una incidencia identificada y se recupera en Mis incidencias como Reportada |
| 2 | Administrador · `/administrador/incidencias/pendientes` y detalle | Seleccionar la misma incidencia y guardar categoría, prioridad y responsable | El servidor devuelve la misma incidencia en estado ASIGNADA, con el responsable elegido |
| 3 | Mantenimiento · `/incidencias/asignadas` y detalle | Aceptar la incidencia asignada | El mismo ID pasa a EN_ATENCION |
| 4 | Mantenimiento · detalle de la incidencia | Completar las acciones realizadas, diagnóstico y evidencias que correspondan; finalizar atención | El mismo ID se recupera como SOLUCIONADA y conserva los datos de solución disponibles |
| 5 | Residente que reportó · `/incidencias/mis-incidencias` y detalle | Revisar la solución y confirmarla | El mismo ID pasa a CERRADA y conserva su identificación al volver a consultar |

El controlador actual publica creación, clasificación, aceptación, finalización y confirmación: `POST /api/incidencia`, `PUT /api/incidencia/{id}/clasificacion`, `PATCH /api/incidencia/{id}/aceptar`, `PATCH /api/incidencia/{id}/finalizar-atencion` y `PATCH /api/incidencia/{id}/confirmar-solucion`. La creación/finalización admiten sus contratos multipart según la operación. Utilizar el frontend y los catálogos existentes; no completar referencias con IDs supuestos.

Por paso conservar: rol utilizado, ID/código, estado observado, respuesta de la operación y consulta posterior. Un HTTP exitoso por sí solo no acredita el estado final. Si un paso falla, registrar el mensaje y estado real antes de continuar; no adelantar el flujo manualmente en la BD.

La reapertura es una alternativa del residente cuando el caso está **SOLUCIONADA**, antes de confirmarlo. El servicio revisado no admite reabrir una incidencia ya CERRADA. Si se ensaya esa rama, hacerlo como recorrido alternativo identificado, sin presentarlo como continuación posterior al cierre.

Para el Entregable 5 rige la nueva guía específica de exposición asíncrona. Este recorrido sirve para preparar la grabación sobre el MVP desplegado. La edición audiovisual está permitida; el guion y los recursos visuales no sustituyen el funcionamiento efectivo del producto.

## Registro para Anexo A

Herramienta: ChatGPT/Codex. Fase: revisión e integración del Sprint 4. Actividad: lectura de rutas y contratos, identificación y corrección de la validación de texto, tres pruebas nuevas y preparación de este recorrido. Artefactos: `ReportarComponent`, ejecutor y pruebas de integración, este documento. Validación realizada: reproducción controlada del fallo, 24 pruebas aprobadas y compilación de producción. La ejecución del ciclo completo no formó parte de esa intervención técnica; la aclaración del 14/12 conserva la validación previa del equipo. No se generaron resultados de producción, ceremonias ni feedback ficticios.

Actualización documental del 14/12/2026 asistida por ChatGPT/Codex: conciliación del README y tres notas técnicas con la evidencia posterior aportada por Erick, los estados consultados de Jira y la nueva guía del Entregable 5. Verificación: diff limitado a cuatro archivos Markdown, enlaces relativos existentes, tablas consistentes y `git diff --check` sin errores. No se ejecutaron nuevas pruebas de software ni se modificaron sus resultados.
