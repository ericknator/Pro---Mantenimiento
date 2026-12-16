# PMS-319 — Procedimiento y contrato de acciones de alertas

Estado documentado al 15/12/2026, base `ae9b01b`. Esta versión prepara la documentación de HU-ALT-06; el procedimiento integral de registro no está terminado mientras el formulario no pueda guardar y recuperar una acción independiente.

## Lo que existe

Portería/Seguridad abre su bandeja `/seguridad/alertas`, selecciona una alerta y puede confirmar recepción o avanzar su atención mediante los controles del flujo existente. En una alerta En atención existe **Registrar acción realizada**, que abre tipo, descripción y fecha/hora. La pantalla informa que el guardado independiente todavía no está disponible; no anuncia una acción persistida ni añade registros locales al historial.

Administración dispone de `/administrador/alertas/internas` para consulta. No presenta controles de recepción o atención, coherentemente con los permisos del backend.

## Contrato publicado

| Operación | Método y ruta bajo `/promantenimiento/api` | Alcance |
| --- | --- | --- |
| Bandeja | GET `/alerta-interna/bandeja` | Consulta autorizada para administración/portería |
| Detalle | GET `/alerta-interna/{id}` | Aplica permiso sobre la alerta y devuelve su última observación disponible |
| Recepción | PATCH `/alerta-interna/{id}/confirmar-recepcion` | Registra recepción por portería y la transición |
| Atención | PATCH `/alerta-interna/{id}/actualizar-estado` con `observacion` | Avanza RECIBIDA → EN_ATENCION o EN_ATENCION → ATENDIDA y registra actuación de ese cambio |
| Historial, añadido en `ae9b01b` | GET `/alerta-interna/{id}/historial` | Lista actuaciones después de autorizar la consulta de la alerta |

El historial contiene identidad de actuación, alerta, actor, estados, observación y fecha del servidor. La emisión añade una actuación con **estado anterior nulo**; la recepción añade su transición y los cambios de estado conservan las suyas. Al conectar el adaptador frontend se debe admitir ese origen nulo sin convertir la emisión en una acción independiente con descripción. No se debe inventar un estado anterior, un actor o una hora para completar la fila.

## Condiciones para completar el procedimiento

1. Confirmar/publicar la operación que registra una acción sin avanzar el estado y su respuesta persistida. El PATCH de actualizar estado no se reutiliza para simularla.
2. Validar descripción no vacía también en el servidor, además de permisos, alerta y fecha. La operación actual de cambio de estado admite observación ausente y, por ello, no acredita el CA-02 del registro independiente.
3. Conectar el formulario y el GET de historial, contemplando emisiones y transiciones además de acciones. Después de guardar, consultar y recuperar el mismo ID, alerta, actor y fecha recibidos.
4. Recargar o abrir desde otra sesión autorizada para verificar persistencia. Probar rechazo de descripción vacía/espacios y de un actor sin permisos, conservando los resultados concretos.
5. Actualizar PMS-317/318 y este procedimiento con las rutas, payloads y resultados reales antes de cerrar HU-ALT-06 o afirmar que la acción quedó registrada.

Esta documentación no crea registros ni resultados de QA. Sigue el alcance de [PMS-28](https://gean-team-isil.atlassian.net/browse/PMS-28), el controlador/servicio de alertas y el componente de historial preparado. PMS-319 debe continuar en curso mientras se integra el procedimiento efectivo.

Anexo A: ChatGPT/Codex contrastó la nueva consulta de historial, sus entidades, el formulario y los CA. No se modificó el backend ni se ejecutaron registros de producción para este documento.
