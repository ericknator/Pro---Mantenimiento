# Matriz de aceptación y resultados del Sprint 4

Corte documental: 15/12/2026. Referencias: HU y QA consultadas en Jira, informe aprobado del Avance 04, capturas compartidas por el Product Owner y notas de implementación del repositorio. Esta consolidación no declara una sesión nueva de aceptación del piloto ni convierte una prueba controlada en una comprobación de producción.

## Criterios y evidencia disponible

| Historia | CA-01 | CA-02 | Resultado y fuente |
| --- | --- | --- | --- |
| HU-MAN-08 / PMS-22 | Conteos de pendientes y vencidas consistentes con los registros del periodo | Recalcular métricas al cambiar periodo | QA [PMS-308](https://gean-team-isil.atlassian.net/browse/PMS-308), Listo: registra CA-01/02 conformes; presets, rango personalizado, periodo vacío y rango inválido. Observación menor sobre etiqueta de periodo inválido. |
| HU-MAN-07 / PMS-21 | Total y detalle por intervención de costos autorizados dentro del periodo | Informar ausencia/incompletitud sin valores ficticios | QA [PMS-313](https://gean-team-isil.atlassian.net/browse/PMS-313), En curso: CA-01/02 conformes **en consulta**. Registra S/ 350.00 disponible, otro registro sin costo, ausencia de costos y borrador local. Persistencia adicional de costos sigue fuera del alcance probado. |
| HU-ALT-06 / PMS-28 | Asociar acción realizada y fecha al historial de la alerta | Rechazar descripción vacía | [PMS-318](https://gean-team-isil.atlassian.net/browse/PMS-318), En curso, sin resultado integral consignado. El formulario mantiene guardado deshabilitado. `ae9b01b` incorpora GET de historial; no publica un registro independiente de acción. |
| HU-ACC-01 / PMS-29 | Crear autorización con datos mínimos y vigencia definida | Rechazar fin anterior a inicio | QA [PMS-323](https://gean-team-isil.atlassian.net/browse/PMS-323), Listo: VIS-07E52955, periodo 10/12 08:28–18:00; bloqueo UI y rechazo por API para periodo invertido. |
| HU-ACC-02 / PMS-30 | Generar token de acceso limitado para autorización vigente | Impedir generación válida sobre autorización vencida | QA [PMS-328](https://gean-team-isil.atlassian.net/browse/PMS-328), Listo: QR, copiar/compartir/descargar y rechazo UI/API del caso vencido. El token de ejemplo es de prueba histórica, no un acceso que deba seguir vigente. |
| HU-ACC-03 / PMS-31 | Mostrar permitido y registrar decisión al validar autorización vigente | Rechazar QR expirado o revocado sin habilitar ingreso | QA [PMS-333](https://gean-team-isil.atlassian.net/browse/PMS-333), Listo: permitido, expirado y cancelado/revocado. La descripción QA consigna registro en `decision_acceso`; esta revisión no consultó directamente esa tabla. |
| HU-ACC-04 / PMS-32 | Asociar ingreso y salida al mismo evento | Rechazar salida sin ingreso previo | QA [PMS-339](https://gean-team-isil.atlassian.net/browse/PMS-339), Listo: evento 1 del 14/12, ingreso 14:12:03 y salida 14:12:16; registra bloqueo UI y rechazo por API sin ingreso. Observación menor de concordancia en el mensaje de salida. |

Las descripciones QA y sus capturas adjuntas identifican los escenarios. No se reproducen enlaces temporales de imágenes como si fueran evidencias públicas permanentes. El acceso se realiza desde cada issue del proyecto.

## Procedimiento de reproducción por rol

Usar cuentas de prueba autorizadas, datos representativos y periodos vigentes según Lima. No reutilizar un QR vencido como prueba positiva. Abrir residente y portería en perfiles/navegadores separados para que el cambio de cuenta Firebase no reemplace la sesión de la otra ventana.

1. **Administrador:** abrir Indicadores, comparar conteos con registros y aplicar otro periodo; probar un rango inválido. En Costos abrir un activo con datos completos y otro con ausencia o incompletitud, conforme al [procedimiento](PMS-314-CONSULTA-COSTOS.md).
2. **Residente:** registrar autorización con datos mínimos, probar periodo invertido y luego generar QR para una autorización actualmente vigente. Verificar código y fechas recibidas.
3. **Portería:** validar ese identificador, contrastar decisión de negocio y registrar ingreso/salida en el mismo evento. Probar rechazo de un identificador inválido y prevención de salida sin ingreso; las pruebas directas de API requieren registrar su respuesta específica.
4. **Alertas internas:** emitir desde residente y consultar recepción/atención por portería; administración consulta. Abrir o cerrar el popup no confirma recepción. Este recorrido no se utiliza como sustituto del registro independiente de una acción de HU-ALT-06.
5. **Acciones de alertas:** ejecutar CA-01/02 cuando se conecte el contrato completo. Comprobar ID, alerta, actor, fecha y recuperación después de recargar; no presentar una transición de estado como una acción independiente.

Para cada ejecución nueva, conservar fecha/hora Lima, entorno, versión desplegada, rol/participante autorizado, ID del registro, entrada, resultado esperado/observado y evidencia. No publicar contraseñas ni tokens. Un registro histórico válido se conserva con su versión; un cambio posterior de código requiere decidir el retest aplicable, no cambiarle retroactivamente el SHA a esa prueba.

## Relación con objetivos del informe

| Objetivo aprobado | Evidencia disponible y alcance |
| --- | --- |
| OE1: levantamiento y trazabilidad | Avance 04, tablas 5, 12 y 74 y anexos de elicitación; se conserva su procedencia histórica. |
| OE2: ciclo de incidencias | Avance 04, C.12/E.9/E.10: ciclo INC-2026-0015 hasta Cerrada y confirmaciones del PO. No se exige repetirlo para justificar un popup. |
| OE3: activos/preventivos | Historial y vínculo ya documentados; QA de indicadores y registros preventivos del producto. El denominador de activos del piloto debe definirse antes de declarar cobertura porcentual. |
| OE4: trazabilidad mínima | Identificadores, estados, actores y marcas en casos documentados. No se extrapola un caso a todas las incidencias de la BD. |
| OE5: cumplimiento preventivo | Indicador definido como tareas a tiempo / tareas programadas × 100. No hay medición consolidada del piloto en este corte para atribuir una mejora operativa. |

La reducción de tiempos, ahorro monetario y porcentajes de beneficio continúan como resultados esperados hasta contar con mediciones y denominadores verificables. El número de tests automatizados no mide el beneficio económico del condominio.

## Calidad técnica complementaria

El PR #83 documenta 37 pruebas controladas de avisos, 6 de DOM/Angular y 24 de integración, todas aprobadas, además del build de producción. Los PR #79–82 y sus documentos conservan las pruebas de las pantallas y del seguimiento técnico. No se suman suites históricas superpuestas para presentar un total nuevo ni se afirma haber probado el backend nuevo con esos tests anteriores.

## Estado de la aceptación global

En la cohorte de siete HU hay cinco QA en Listo y dos en curso. Las siete historias padre siguen En curso en el corte consultado; esa diferencia se conserva para su conciliación, no se corrige marcándolas terminadas sin revisión. La documentación puede consolidar los resultados parciales, pero PMS-301 necesita la aceptación global con sus participantes, versión, alcance y tratamiento de brechas antes del cierre definitivo.

Anexo A: consolidación asistida por ChatGPT/Codex, con contraste de CA, descripciones QA e informe aprobado. No se ejecutaron nuevos casos autenticados ni se inventaron resultados, mediciones o validaciones de participantes.
