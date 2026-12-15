# Avisos de atención y solución para administración

Implementación frontend: 14/12/2026, America/Lima. Base: `3cd6142`.

## Solicitud y señal de negocio

Erick pidió que el administrador pudiera enterarse de la recepción e inicio de trabajo de mantenimiento sin entrar a Incidencias asignadas. Se utiliza la señal persistida existente: `IncidenciaServiceImpl.aceptar` valida que el actor sea responsable y que la incidencia esté ASIGNADA, registra la aceptación y cambia el estado a EN_ATENCION. El segundo aviso utiliza SOLUCIONADA.

El aviso expresa el estado confirmado por la consulta. No registra una lectura de pantalla ni afirma que abrir un detalle equivalga a aceptar. No genera una marca de inicio, un evento de auditoría ni una hora de aceptación desde el navegador. El nombre mostrado es el responsable actual recibido; no se inventa un responsable cuando falta.

## Funcionamiento

El componente se integra en la raíz de la aplicación con carga diferida para la cuenta administrativa. Se mantiene al navegar entre las pantallas de ese usuario, incluido Mi perfil, y se destruye al perder el rol. No se modifica el dashboard general ni el popup de alertas coordinados con Hans.

- La primera respuesta válida establece la referencia y no reproduce estados históricos.
- Mientras la pestaña esté visible, consulta **GET `/incidencia`** cada **20 segundos**, con Bearer Firebase. En segundo plano pausa las consultas nuevas; al volver consulta de inmediato.
- Detecta entradas a EN_ATENCION y SOLUCIONADA desde el estado anterior observado. También puede detectar una incidencia que apareció en ese estado entre consultas o un responsable distinto en ese estado. No necesita observar todos los pasos intermedios.
- El mismo estado y responsable no generan avisos repetidos por cada consulta o por cambiar `actualizadoEn`. Un nuevo ciclo de atención después de reapertura/asignación puede volver a avisar.
- El administrador puede cerrar un aviso o todos. La referencia observada se conserva durante la sesión del componente, por lo que consultar nuevamente el mismo estado no los repone.
- Una solución reemplaza al aviso de atención de esa incidencia; si el estado cambia a otro, el aviso que dejó de ser vigente se retira. Se muestra el responsable actualizado.
- Se presentan hasta tres tarjetas y una opción para desplegar el resto. No hay fondo modal ni cierre por temporizador que impida leer el aviso. Se incluye anuncio accesible y adaptación móvil.
- No hay consultas simultáneas. Un GET sin respuesta termina a los 15 segundos. Los errores no se convierten en una lista vacía ni eliminan la referencia anterior; se informa que los avisos conservan el último estado consultado y se permite reintentar.
- Cambiar de administrador, cerrar sesión o abandonar el componente cancela el sondeo y descarta respuestas pendientes para la sesión anterior.

La detección depende de la siguiente consulta y de la red; no es una notificación push instantánea. No opera con la aplicación cerrada ni crea una bandeja persistida de notificaciones leídas. Recargar toma una nueva referencia sin reproducir cambios anteriores. Si el estado pasa por atención y solución entre dos consultas, se informa el estado que realmente se recuperó; no se reconstruyen eventos intermedios no observados.

## Abrir el detalle

**Ver incidencia** consulta primero **GET `/incidencia/{id}`**. Valida el mismo identificador y una fecha de reporte válida antes de mapear el detalle. Después actualiza ese registro en la caché administrativa y navega al detalle existente.

Esto evita mostrar el estado anterior de una lista ya cargada y permite actualizar el detalle incluso si el administrador ya estaba en la misma ruta. No borra otras incidencias de la caché. Si la consulta falla, mantiene el aviso y muestra el error; no anuncia que se abrió un detalle no recuperado. Se evita el doble envío y se descarta la respuesta si cambió la sesión.

La lectura adicional no modifica clasificación, asignación, aceptación o solución. No hay nuevos endpoints ni escrituras para los avisos. El backend y la BD no se modifican, ni se sustituyen sus controles de autorización por los del frontend.

## Verificación técnica

| Comprobación | Resultado |
| --- | --- |
| `node scripts/sprint4-test/run-avisos.cjs` | 22 pruebas controladas aprobadas |
| Plantilla raíz y componente | Compilación Angular estricta dentro del ejecutor |
| Desde frontend: `node node_modules/@angular/cli/bin/ng.js build --configuration production` | Aprobada; entrada inicial 451.84 kB, dentro del presupuesto de 500 kB |
| `git diff --check` | Sin errores |

Las pruebas verifican referencia inicial silenciosa, avisos únicos, reapertura, altas entre consultas, ausencia temporal, datos mal formados, Bearer y rol, timeout, periodicidad y visibilidad con reloj controlado, cierre de avisos, sustitución de estado y responsable, concurrencia, destrucción, cambio de perfil, pérdida de rol, recuperación después de error, más de tres avisos, datos reactivos de la cuenta, navegación y caché del detalle, fallo al abrirlo y validación de su identidad/fecha.

La compilación conserva advertencias anteriores de `TodasComponent`, presupuestos SCSS y CommonJS `qrcode`. No se aumentaron presupuestos ni se cambiaron dependencias. Estas pruebas no equivalen a una aceptación autenticada de producción ni a una comprobación visual con el equipo.

## Comprobación breve del equipo

1. Mantener abierta una cuenta administrativa en una ventana normal, con la versión actualizada. Usar mantenimiento en incógnito, otro navegador o equipo para que el cambio de cuenta no cierre la sesión administrativa.
2. Elegir una incidencia ASIGNADA a ese técnico. Con el administrador abierto antes de la aceptación, pulsar **Aceptar** desde mantenimiento y volver al administrador. En la siguiente consulta debe aparecer **Atención iniciada**, con el mismo código y responsable.
3. Dejar pasar otra consulta sin cambiar el caso: no debe aparecer otro aviso. Cerrar la tarjeta y verificar que no se repita por el mismo estado.
4. Con mantenimiento, completar la atención mediante el flujo existente. El administrador debe recibir **Solución registrada**; no se debe afirmar que el caso está Cerrado antes de que el residente confirme.
5. Pulsar **Ver incidencia** y comprobar que el detalle muestre el estado recuperado. También probar estando ya en el detalle de esa incidencia. Registrar fecha, cuentas/roles, ID, estado y resultado reales.

Esta comprobación se limita al comportamiento nuevo. No solicita repetir la validación completa de incidencias, visitas o QR ya realizada. Los resultados del equipo se incorporarán solo cuando se compartan; esta documentación no afirma haber ejecutado ese recorrido en producción.

## Registro para Anexo A

Herramienta: ChatGPT/Codex. Fase: desarrollo e integración frontend del Sprint 4. Actividad: revisión de la aceptación existente, avisos globales administrativos con sondeo y control de sesión, lectura actualizada del detalle, pruebas controladas y documentación. Artefactos: componente de avisos, seguimiento de estados, servicio frontend de consulta, lectura del detalle administrativo, integración en AppComponent, ejecutor y pruebas. Validación técnica: 22 pruebas y compilación descritas arriba. Validación visual/funcional del equipo: por registrar. No se generaron datos operativos, eventos Scrum, resultados de producción ni tareas cerradas ficticias.
