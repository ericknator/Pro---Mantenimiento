# Contenidos para integrar al informe del Entregable 5

Documento de trabajo del 15/12/2026. Base académica conservada: **NRC 3709 AV4-Grupo-09.pdf**, 186 páginas, Avance 04/Sprint 3, corte 26/11/2026. Los apartados siguientes deben integrarse en una copia del informe, armonizarse con los capítulos previos y revisar sus referencias/índices. Este complemento no sustituye el informe completo ni acredita que el archivo final ya haya sido normalizado y revisado por el equipo.

## Resumen Ejecutivo — propuesta para la versión final

Pro-Mantenimiento se desarrolló para el caso piloto del Condominio Nuevo Alcázar, en el Rímac, con el propósito de organizar el registro, la atención y el seguimiento de incidencias y actividades de mantenimiento. El levantamiento documentado identificó dificultades para conservar información y seguir responsabilidades mediante canales dispersos.

La solución utiliza Angular, una API Java/Spring Boot, MySQL y Firebase Authentication. El equipo trabajó de forma incremental con Scrum, Jira y GitHub, vinculando historias, desarrollo y pruebas. El producto desplegado reúne el ciclo de incidencias, mantenimiento, alertas internas y autorizaciones de visitas, con interfaces diferenciadas por rol.

Los registros de QA disponibles sustentan indicadores por periodo y flujos de autorización, QR, validación e ingreso/salida de visitas. La consulta de costos identifica datos incompletos y distingue los borradores locales de los registros del servidor. Continúan por completar la integración del registro independiente de acciones de alertas y la aceptación global del alcance final.

Se recomienda conservar la trazabilidad entre requisitos y evidencias, publicar contratos de API junto con sus cambios, verificar las reglas temporales con datos vigentes y completar la transferencia operativa con respaldo y recuperación comprobados. Los beneficios de ahorro y reducción de tiempos permanecen como resultados esperados hasta contar con mediciones del piloto.

La síntesis debe actualizarse si cambia el alcance antes de entregar; mantener el máximo de 300 palabras y no sustituir «por completar» por «validado» sin evidencia.

## 3.4 Sprint 4 — Integración del MVP y funcionalidades complementarias

### 3.4.1 Sprint Planning

Jira registra el Sprint 4 como activo, iniciado el 28 de noviembre a las 22:42, hora de Lima, con fin planificado para el 17 de diciembre a las 23:30. Su objetivo combina integración, funcionalidades restantes, pruebas y preparación del MVP. Se identificaron siete historias funcionales: costos por activo, indicadores, acciones de alertas y cuatro flujos de visitas.

El Product Owner confirmó que las coordinaciones de Planning se realizaron por chat. La consolidación distingue esa confirmación de la fecha del evento, asistentes individualizados, capacidad y compromiso inicial, que deben respaldarse con el registro correspondiente. Los 30 SP citados en la preparación representan una estimación prevista, no una velocidad de cierre acreditada.

### 3.4.2 Daily Scrum y coordinación

El seguimiento se apoyó en el tablero, los cambios integrados y las coordinaciones compartidas en chat. Los intercambios disponibles permitieron tratar la generación de códigos, vigencia de autorizaciones, contratos pendientes e integración por roles. No se reconstruye una bitácora diaria con sesiones o asistentes que no estén individualizados en las fuentes. La [consolidación de coordinaciones](CONSOLIDACION-SCRUM-SP4.md) relaciona hechos verificables y datos que requieren su registro específico.

### 3.4.3 Desarrollo y seguimiento

El incremento incorporó la consulta por periodos y el tratamiento explícito de información incompleta en costos, las vistas de visitas y sus estados, y los ajustes de validación de acceso e ingreso/salida. La consulta separa los importes recibidos del servidor de los borradores del navegador. Las validaciones mantienen la identidad del evento y distinguen una respuesta HTTP procesada de una decisión de acceso permitida.

Como mejoras complementarias solicitadas por el PO se integraron perfil de consulta, calendario, correctivos, historial de mantenimiento y avisos globales. Los PR #79–83 conservan su alcance y pruebas. Los avisos técnicos informan estados de incidencias; los de alertas internas permiten a portería y administración consultar casos activos y abren el panel ante pendientes de recepción. Cerrar el panel no modifica datos de negocio.

El commit `ae9b01b` añadió la consulta de historial de alertas. Su publicación no completa por sí sola el registro independiente de acciones ni la integración/QA de PMS-317. El cumplimiento contra CA se conserva en la [matriz de aceptación](MATRIZ-ACEPTACION-SP4.md), distinguiendo consulta, implementación y aceptación.

### 3.4.4 Sprint Review y demostración

La guía específica del Entregable 5 establece una exposición asíncrona con dos videos: elevator pitch de hasta 30 segundos y storytelling/demostración del MVP desplegado de hasta 15 minutos. Todos los integrantes deben identificarse y ejecutar acciones relevantes. La edición audiovisual no puede reemplazar la operación real del producto.

El PO confirmó que falta grabar ambos videos. Existe un [guion de preparación](GUION-VIDEOS-ENTREGABLE5.md); reparto y tiempos son propuestas, no una medición ni una Review realizada. Los enlaces finales, la versión demostrada y el feedback se incorporarán cuando existan.

### 3.4.5 Sprint Retrospective

El PO confirmó que la retrospectiva se realizó por chat. La documentación conserva esa procedencia y requiere individualizar los acuerdos y compromisos reales. El análisis técnico sugiere mantener PR con merge, verificación por roles y distinción entre datos persistidos y borradores; mejorar la comunicación de contratos y el registro de evidencia temporal. Estas propuestas no se atribuyen como acuerdos ya aprobados por todos los integrantes.

### 3.4.6 Cierre del Sprint

En el corte anterior a la actualización documental se identificaron 62 tareas SP4, excluyendo el contenedor: 47 Listo, 4 En curso y 11 Por hacer. El 75.8 % de tareas Listo no constituye velocidad en SP ni aceptación de ese porcentaje del producto. Las siete HU padre permanecen En curso y requieren conciliación con sus CA/DoD. La cohorte QA contiene cinco tareas Listo y dos en curso.

El cierre final debe asociar el alcance aceptado, las brechas tratadas, los registros de gestión y los materiales de entrega con una versión concreta. Se conservan el historial y las validaciones previas del Avance 04, sin convertir el nuevo trabajo documental en ceremonias, resultados o mediciones retrospectivas.

## IV. Despliegue y Entrega del Producto

### 4.1 Entrega del proyecto

El código se mantiene en [GitHub](https://github.com/ericknator/Pro---Mantenimiento) con frontend, backend, recursos de BD y documentación. La aplicación y la API cuentan con URLs externas de Railway. El historial de PR permite identificar las versiones y separar cambios técnicos, pruebas y revisiones documentales. La entrega debe fijar el commit que corresponda a los videos y a la aceptación final.

### 4.2 Documentación técnica

El [manual de operación](MANUAL-OPERACION-RAILWAY.md) describe arquitectura, requisitos, configuración por entorno, arranque, publicación, reversión, controles y procedimientos de respaldo/recuperación. El puerto local por defecto del backend es 8086, el contexto `/promantenimiento` y la API pública utiliza HTTPS. Las credenciales permanecen fuera del informe.

La documentación de transferencia todavía debe incorporar o verificar el esquema efectivo de la nueva BD y su diccionario, la configuración privada entregada al operador y las condiciones de persistencia de adjuntos. Los scripts históricos no se presentan como un instalador completo del esquema actual. Los contratos funcionales se identifican desde los controladores y las vistas que los consumen, incluida la consulta de historial publicada el 15 de diciembre.

### 4.3 Pruebas de aceptación

La matriz relaciona los dos CA de cada historia con los registros QA y sus límites. Los resultados de indicadores y visitas están consignados en tareas Listo; costos mantiene validación parcial de la consulta y acciones espera su comprobación integral. Las compilaciones y pruebas controladas complementan esos registros, pero no sustituyen una aceptación autenticada con participantes y versión identificados.

Los objetivos y beneficios del Capítulo I conservan sus denominadores: no se atribuye una reducción de tiempos o ahorro monetario a partir de casos de prueba. La aceptación global y los resultados medidos del piloto se completarán con sus fuentes.

### 4.4 Plan de soporte y mantenimiento

La continuidad contempla conservación de versiones, revisión de despliegues, atención a errores y control de configuración, BD y archivos adjuntos. El manual establece un procedimiento de respaldo lógico y recuperación en copia aislada. La frecuencia, retención, responsables y objetivos de recuperación requieren acuerdo del equipo; no se afirma que exista una tarea automática o una restauración ensayada en producción.

La transferencia incluye capacitación por rol a partir de los procedimientos verificados. Su planificación no equivale a una sesión ya realizada. Antes de extender el uso fuera del piloto, revisar configuración de origen CORS, credenciales, volúmenes y recuperación.

## V. Recomendaciones derivadas de la ejecución

1. **Entregar contratos de API con el cambio integrado.** Publicar método, ruta, payload, respuesta y errores junto al código; la dependencia de registro de acciones mostró el costo de integrar una pantalla sin contrato completo.
2. **Mantener periodos y zonas horarias explícitos.** Probar con vigencias suficientemente amplias, conservar hora Lima y referencia UTC cuando corresponda y contrastar la comparación del servidor con el periodo almacenado.
3. **Separar borradores de datos persistidos.** Conservar la identificación de almacenamiento local y no sumar esos importes a costos del servidor; añadir pruebas de recuperación desde otra sesión cuando se complete la persistencia.
4. **Verificar los cambios por rol y por estado.** Mantener cuentas de prueba separadas y registrar IDs de incidencia, autorización, decisión y evento; un 200 de validación no demuestra por sí solo un permiso de ingreso.
5. **Cerrar las tareas con versiones y evidencias identificadas.** Enlazar PR, QA y documento; conservar las observaciones menores y el alcance de cada test sin transformar pruebas de interfaz en comprobaciones directas de BD.
6. **Transferir continuidad junto al despliegue.** Respaldar datos y adjuntos, ensayar recuperación en copia aislada y documentar configuración/volúmenes; la URL accesible no sustituye estas condiciones de operación.
7. **Reservar tiempo para la integración editorial y audiovisual.** Mantener una única voz técnica, actualizar índices y referencias y ensayar los dos videos con todos los actores operando el producto.

## Anexos y control de integración

Conservar íntegros los anexos A–E de la base aprobada cuando sigan siendo pertinentes. Añadir al Anexo A la asistencia de ChatGPT/Codex en esta consolidación, con contraste de guía específica, Jira, código y verificaciones HTTP de solo lectura. Incorporar las nuevas matrices y procedimientos mediante referencias desde el cuerpo; evitar pegar documentos completos duplicados si ya están explicados en su apartado.

Antes de emitir el informe final: revisar observaciones del docente en E.5/E.6 del Avance 04, resolver referencias cruzadas, actualizar índices/listas de tablas y figuras, normalizar APA 7 y revisar el documento integrado con el equipo. El estado de PMS-302 no debe pasar a Listo únicamente por disponer de este complemento.
