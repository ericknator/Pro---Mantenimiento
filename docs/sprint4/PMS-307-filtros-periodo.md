# PMS-307: filtros de periodo y actualización de indicadores

Revisión y desarrollo: 3 de diciembre de 2026. Responsable en Jira: Jesús Erick Loayza Echegaray. Historia: [PMS-22, HU-MAN-08](https://gean-team-isil.atlassian.net/browse/PMS-22). Subtarea: [PMS-307](https://gean-team-isil.atlassian.net/browse/PMS-307).

## Alcance implementado

Se prepara un componente Angular independiente para seleccionar fechas y solicitar la actualización de indicadores. El rango incluye los dos días seleccionados y se transmite como fechas civiles `YYYY-MM-DD`, sin conversión a UTC. El mes inicial se determina según America/Lima. Los campos son obligatorios; se rechazan fechas imposibles y un fin anterior al inicio; un periodo de un solo día es válido.

La clase `ConsultaPeriodo<T>` recibe una función de consulta del servicio del dashboard. Distingue la espera de respuesta, el resultado, un rango inválido y un fallo de consulta. Al cambiar de periodo elimina las cifras anteriores y descarta respuestas o errores atrasados. Una respuesta nula no se convierte en indicadores con valor cero; una respuesta válida que contenga ceros sí se conserva.

El componente no define una API nueva ni calcula pendientes o vencidas. Esa consulta y sus reglas corresponden a PMS-282/PMS-283. La incorporación visual al dashboard corresponde a PMS-306. En `main`, commit `2c50e3e2838532f288c496a0086fc80a3c52e2c8`, consultado el 03/12/2026, no se encontró todavía el dashboard específico ni un endpoint de indicadores. La implementación queda propuesta en una rama y PR de preparación para completar la integración cuando estén disponibles.

## Archivos

| Archivo | Responsabilidad |
| --- | --- |
| `frontend/src/app/shared/filtro-periodo/filtro-periodo.component.ts`, `.html`, `.scss` | Campos, validaciones y eventos accesibles del filtro. |
| `frontend/src/app/shared/filtro-periodo/periodo-consulta.ts` | Contrato de fechas civiles y validación de calendario. |
| `frontend/src/app/shared/filtro-periodo/consulta-periodo.ts` | Estado de consulta y descarte de resultados anteriores. |
| `scripts/pms307-test/run.cjs`, `periodo.test.cjs` | Compilación Angular estricta y comprobaciones automatizadas. |

## Incorporación al dashboard

1. Importar `FiltroPeriodoComponent` en el componente standalone del dashboard.
2. Crear una instancia local de `ConsultaPeriodo<RespuestaReal>` con una función que invoque el servicio autenticado de indicadores. `RespuestaReal` representa el contrato que se integre con PMS-282/PMS-283; no es un DTO ya existente.
3. Conectar `(consultar)` a `consulta.actualizar($event)` y `[cargando]` a `consulta.estado() === 'cargando'`.
4. Conectar `(periodoEditado)` a `consulta.invalidar()`. Mientras el rango editado no se aplique, ocultar los indicadores del periodo anterior.
5. Mostrar cifras únicamente cuando `consulta.estado() === 'listo'`; mostrar `consulta.error()` ante un error. El resultado vacío debe interpretarse conforme al contrato del servicio, sin sustituir errores por ceros.
6. Ejecutar `consulta.invalidar()` al destruir el dashboard. La clase descarta resultados anteriores, pero no cancela la petición HTTP; si el servicio usa observables, puede complementar esa gestión con cancelación de transporte.
7. Acordar con backend qué fecha del registro delimita el periodo, la zona horaria, el significado de pendiente/vencida y el tratamiento de límites inclusivos. Este filtro define la selección del usuario, no ratifica reglas de negocio ni modifica los CA oficiales.

El filtro no dispara una consulta inicial de forma implícita: el dashboard debe iniciar la carga del periodo que vaya a mostrar. Si ofrece fechas precargadas o una acción de restablecer, debe mantener coherentes la selección y el periodo de las cifras visibles.

## Verificación ejecutada

Comando desde la raíz del repositorio, después de instalar las dependencias de `frontend`:

```bash
node scripts/pms307-test/run.cjs
```

El 03/12/2026 se compiló el nuevo componente con `ngc`, `strictTemplates` y TypeScript estricto, utilizando las dependencias Angular 19 del proyecto y Node.js 26.13.1. Las trece pruebas automatizadas finalizaron satisfactoriamente:

| Caso | Resultado |
| --- | --- |
| Campos vacíos, fechas imposibles y rango invertido | Aprobado |
| Un solo día y años bisiestos | Aprobado |
| Cambio de mes entre UTC y Lima | Aprobado |
| Emisión del periodo exacto solo después de validarlo | Aprobado |
| Notificación de edición y prevención de doble envío | Aprobado |
| Rango inválido sin consulta ni cifras anteriores | Aprobado |
| Cambio de periodo con limpieza durante la carga | Aprobado |
| Respuesta antigua descartada | Aprobado |
| Error antiguo descartado | Aprobado |
| Fallo actual, reintento y ceros provenientes de una respuesta válida | Aprobado |
| Respuesta nula diferenciada de cero | Aprobado |
| Invalidación durante una consulta | Aprobado |
| Independencia frente a mutación del objeto del llamador | Aprobado |

El ejecutor compila solo estos archivos y su plantilla real en un directorio temporal. Las comprobaciones de comportamiento se ejecutan con Node, sin navegador, backend ni base de datos. Las respuestas controladas de las pruebas son fixtures: no representan métricas del condominio, pruebas de aceptación ni ejecución del MVP. No se afirma una compilación completa del frontend ni una revisión visual del dashboard integrado.

## Trazabilidad y cierre

| Requisito | Evidencia actual | Comprobación que falta |
| --- | --- | --- |
| CA-01: conteos consistentes con registros | Se prepara el rango a consultar; no se calculan conteos en este componente. | Contrastar indicadores integrados con registros persistidos y reglas ratificadas. |
| CA-02: cambiar periodo recalcula solo ese periodo | Pruebas de envío del rango y descarte de respuestas anteriores. | Ejecutar el dashboard con la API real y demostrar dos periodos con registros distintos. |
| DoD: integración, revisión, permisos, entorno y documentación | Código propuesto, documentación y comprobaciones aisladas. | Revisión del equipo, integración del dashboard/servicio, permisos y validación en el entorno acordado. |

Estado de PMS-307: **En curso**. Esta preparación permite avanzar el trabajo asignado; todavía no acredita cierre de la subtarea o de HU-MAN-08. La evidencia funcional integrada debe quedar vinculada a PMS-308, sin sustituir el QA de Rodrigo.

## Registro para Anexo A

| Herramienta | Fase y actividad | Artefactos | Validación ejecutada y pendiente |
| --- | --- | --- | --- |
| ChatGPT/Codex | Sprint 4: revisión de Jira, guía ISIL y feedback; desarrollo asistido del filtro de periodo. | Componente, control de consulta, pruebas y esta documentación. | Compilación Angular estricta y 13 pruebas automatizadas ejecutadas por el asistente; revisión, comprensión e integración funcional por el equipo aún por realizar. |

Fuentes de preparación: guía oficial ISIL 2026-2, estructura de Sprints y rúbrica del Entregable 5; instrucciones maestras del proyecto; Avance 04, versión consultada 10, matriz de feedback C1–C9; tickets PMS-22, PMS-282, PMS-283, PMS-306, PMS-307 y PMS-308. No se registran ceremonias, aceptación del usuario ni pruebas de producción que no hayan ocurrido.
