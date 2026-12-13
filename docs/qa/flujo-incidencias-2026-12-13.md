# Preparación del recorrido de incidencias — 13/12/2026

Este documento prepara una prueba y una demostración en vivo. Los pasos de producción de la tabla **no se han ejecutado como parte de esta revisión**; sus resultados deben completarse con la evidencia del equipo. No constituye un acta de Sprint Review ni aceptación del MVP.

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

Para la Sprint Review, la guía oficial exige demostración en vivo; este recorrido sirve para preparar el entorno y la narrativa. El diseño visual, el guion y las capturas de prueba no sustituyen la ejecución real.

## Registro para Anexo A

Herramienta: ChatGPT/Codex. Fase: revisión e integración del Sprint 4. Actividad: lectura de rutas y contratos, identificación y corrección de la validación de texto, tres pruebas nuevas y preparación de este recorrido. Artefactos: `ReportarComponent`, ejecutor y pruebas de integración, este documento. Validación realizada: reproducción controlada del fallo, 24 pruebas aprobadas y compilación de producción. Ejecución del ciclo completo por el equipo: pendiente de registrar. No se generaron resultados de producción, ceremonias ni feedback ficticios.
