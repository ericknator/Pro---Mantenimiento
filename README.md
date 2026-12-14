# Pro-Mantenimiento

**Plataforma web para la gestión de incidencias, mantenimiento y alertas internas en condominios**

**Proyecto Tecnológico · ISIL · 2026-II**  
**Caso piloto:** Condominio Nuevo Alcázar — Rímac, Lima, Perú.

> **Estado al 14/12/2026:** Sprint 4, integración y preparación de la entrega del MVP. Hay un entorno público desplegado y validaciones funcionales registradas. El cierre de cada historia y la aceptación final se contrastan con sus criterios y evidencias en Jira.

---

## 1. Descripción

**Pro-Mantenimiento** es una solución web académica orientada a centralizar el registro y seguimiento de incidencias, las actividades de mantenimiento y la comunicación de alertas internas en condominios residenciales.

El sistema combina una interfaz web, servicios REST, autenticación de usuarios y persistencia de información. Su desarrollo sigue un proceso incremental organizado en Sprints, con trazabilidad del trabajo mediante Jira y GitHub.

## 2. Problema y objetivo

El proyecto aborda las limitaciones de gestionar incidencias y mantenimientos mediante canales dispersos, como comunicaciones de mensajería, registros físicos y hojas de cálculo. Esta dispersión dificulta consolidar el historial y seguir el estado de cada solicitud.

**Objetivo:** desarrollar una plataforma web que facilite el registro, la consulta, la asignación y el seguimiento de incidencias y actividades de mantenimiento en el caso piloto del Condominio Nuevo Alcázar.

## 3. Tecnologías

| Capa | Tecnología |
| --- | --- |
| Frontend | Angular 19, TypeScript, HTML y SCSS |
| Backend | Java 25 y Spring Boot 4.1.1 |
| Servicios | API REST |
| Persistencia | MySQL y Spring Data JPA |
| Autenticación | Firebase Authentication |
| Seguridad | Spring Security y validaciones por rol |
| Construcción | Angular CLI y Maven Wrapper |
| Gestión | Jira |
| Versionamiento | Git y GitHub |

Las versiones de Angular, Java y Spring Boot corresponden a los manifiestos del repositorio consultados en noviembre de 2026.

## 4. Arquitectura general

~~~text
Usuarios (residente, seguridad, mantenimiento, administrador)
                            |
                            v
                  Frontend Angular
                            |
                     Peticiones REST
                            |
                            v
                   Backend Spring Boot
                      /           \
                     v             v
                   MySQL      Firebase Auth
~~~

El frontend presenta los flujos según el rol; el backend expone los endpoints de negocio y aplica controles de acceso para las operaciones protegidas. MySQL almacena datos del sistema y Firebase Authentication participa en la autenticación de los usuarios.

## 5. Módulos y avances

### Gestión de incidencias

El repositorio contiene pantallas y servicios para registrar incidencias, visualizar listados y detalles, y consultar su seguimiento. Los criterios de aceptación y el alcance concluido se controlan en Jira por historia de usuario.

### Mantenimiento

Incluye componentes vinculados con la programación de mantenimientos, registro de activos y consulta de tareas asignadas. Cada funcionalidad requiere su propia validación contra los criterios de aceptación antes de considerarse finalizada.

### Alertas internas

En la rama principal se encuentran integradas estas rutas:

| Rol | Acción | Ruta |
| --- | --- | --- |
| Residente | Registrar alerta interna | **/modulo/alertas** |
| Residente | Consultar sus alertas | **/modulo/mis-alertas** |
| Portería / seguridad | Consultar bandeja | **/seguridad/alertas** |

El historial del residente consulta las alertas asociadas a su cuenta autenticada. Se han realizado pruebas locales de lectura y restricciones de acceso para estos recorridos.

Están integrados el acuse de recepción, las transiciones de estado y el rediseño de la bandeja de portería y del seguimiento del residente. Queda pendiente validar el recorrido completo en el entorno que se demostrará; la integración del código no acredita por sí sola la aceptación de las historias.

### Gestión de residentes

La ruta **/administrador/residentes** permite registrar propietarios e inquilinos y asociarlos a una unidad. La API está restringida al rol administrador. El alta y el recorrido de una cuenta nueva cuentan con validación previa del Product Owner, recogida en el Avance 04. La verificación técnica y sus límites se conservan en [PMS-276](docs/qa/PMS-276-validacion-2026-11-24.md); no se atribuye una nueva ejecución a esta actualización documental.

### Historial de activos

El historial utiliza relaciones explícitas y distingue errores de consulta de resultados vacíos. Administración puede guardar, cambiar o retirar el activo relacionado desde el detalle de la incidencia, con auditoría. La relación es opcional: una incidencia general puede permanecer sin activo. La validación en una copia de MySQL y sus límites se registran en `docs/PMS-272-vinculo-incidencia-activo.md`; el cierre de HU-MAN-06 se comprueba contra la DoD acordada.

Integración y límites de las pruebas: `docs/revisiones/INTEGRACION-EQUIPO-2026-11-24.md`.

### Visitas y portería

| Actor | Funcionalidad | Ruta |
| --- | --- | --- |
| Residente | Consultar y autorizar visitas | `/modulo/visitas`, `/modulo/visitas/autorizar` |
| Residente | Solicitar y visualizar el código QR | `/modulo/visitas/:id/qr` |
| Portería / seguridad | Validar acceso y registrar ingreso/salida | `/seguridad/visitas` |

Las capturas aportadas por Erick acreditan generación de QR, acceso permitido, rechazo de un código inválido y el ciclo de ingreso/salida de la visita 7 en el mismo evento. Validar acceso y registrar ingreso son operaciones distintas. [PMS-333](https://gean-team-isil.atlassian.net/browse/PMS-333) y [PMS-339](https://gean-team-isil.atlassian.net/browse/PMS-339) figuran Listo al 14/12/2026. El hallazgo de vigencia de la visita 8 conserva su seguimiento; el cambio de estado del QA no acredita por sí solo una corrección horaria.

Contratos, pruebas controladas y evidencia posterior: [validación de portería](docs/sprint4/PMS-331-PMS-332-validacion-porteria.md) y [movimientos](docs/sprint4/PMS-337-PMS-338-movimientos-porteria.md).

### Costos e historial de actuaciones

La selección de periodo y los estados sin datos de costos tienen validación aportada por Erick, registrada en [PMS-312](https://gean-team-isil.atlassian.net/browse/PMS-312). Los importes conservados solo en el navegador se identifican como borradores y no completan totales del servidor. El guardado y la consulta de actuaciones independientes de alertas requieren el contrato de integración de PMS-317; el formulario no anuncia persistencia cuando no está habilitado.

Alcance y verificaciones: [PMS-312 / PMS-317](docs/sprint4/PMS-312-PMS-317-integracion-2026-12-13.md).

### Roles contemplados

- Residente
- Portería y seguridad
- Personal de mantenimiento
- Administrador

El sistema diferencia rutas y operaciones de acuerdo con el rol. La autorización de endpoints protegidos debe verificarse también en el backend, no solo en la navegación Angular.

## 6. Estructura del repositorio

~~~text
Pro---Mantenimiento/
├── frontend/                  # Aplicación Angular
│   ├── src/
│   ├── package.json
│   └── angular.json
├── backend/
│   └── ProMantenimiento/      # Proyecto Java / Spring Boot
│       ├── src/
│       ├── pom.xml
│       └── mvnw
├── database/
│   ├── scripts/               # Scripts SQL
│   ├── consultas/             # Consultas de apoyo
│   └── docs/                  # Documentación de base de datos
├── docs/                      # Espacio para documentación complementaria
├── .gitignore
└── README.md
~~~

La estructura representa los directorios existentes en el repositorio. **docs/** contiene documentación de integración, QA y contratos, conservando las fechas y el alcance de las comprobaciones.

## 7. Requisitos para desarrollo local

- Node.js y npm compatibles con Angular 19.
- JDK **25**.
- MySQL.
- Git.
- Configuración local válida para Firebase Authentication y el backend.
- Acceso a las dependencias de Maven y npm.

**Seguridad:** no subir al repositorio contraseñas, archivos privados de credenciales, tokens, cadenas de conexión sensibles ni llaves de servicio. Configurar cada entorno mediante los mecanismos acordados por el equipo.

## 8. Ejecución local

### Frontend

Desde la raíz del repositorio:

~~~bash
cd frontend
npm ci
npm start
~~~

La aplicación Angular se sirve habitualmente en **http://localhost:4200**.

Para compilar:

~~~bash
cd frontend
npm run build
~~~

### Backend

En Linux, usando el Maven Wrapper incluido:

~~~bash
cd backend/ProMantenimiento
./mvnw spring-boot:run
~~~

Antes de iniciar, el backend requiere la configuración local de base de datos, autenticación y servicios correspondiente al entorno. **La base debe tener aplicada la migración `database/scripts/04_PMS272_relacion_incidencia_activo.sql` antes de arrancar este backend**, incluso para consultar incidencias. El frontend también necesita que la URL de su API apunte al backend disponible.

### Base de datos

Los scripts y recursos SQL están organizados en **database/scripts/**, **database/consultas/** y **database/docs/**. Para una base existente, aplicar la migración incremental PMS-272; no ejecutar de nuevo el script general `02_ProMantenimiento_BD_V4_CORREGIDA_RELACIONES.sql`, porque recrea la base.

Para la base principal local de Erick (`bdpromantenimiento20262`), detener las escrituras de la aplicación y ejecutar desde la raíz:

~~~bash
bash scripts/pms272-test/install-main-schema.sh
~~~

Este comando exige MySQL local y ese nombre de base. Lee las credenciales locales sin mostrarlas; guarda un respaldo comprimido con rutinas, triggers y eventos fuera del repositorio, comprueba su integridad y SHA-256, aplica la migración y compara las incidencias originales y los conteos. El respaldo se conserva en `${XDG_STATE_HOME:-$HOME/.local/state}/pro-mantenimiento/backups/`. La integridad del archivo no equivale a una restauración ensayada. Para otros entornos, preparar su respaldo y aplicar el SQL con el cliente correspondiente.

El 24/11/2026 Erick ejecutó el respaldo y la migración en la base principal local; se verificaron filas/columna/FK, arranque del backend y apertura de la aplicación con sus cuatro incidencias originales. El recorrido funcional ampliado se realizó en la copia QA. Detalle, checksum y límites de validación: `docs/PMS-272-vinculo-incidencia-activo.md`.

## 9. Trabajo ágil y trazabilidad

El proyecto se desarrolla mediante Sprints y se gestiona con:

- **Jira:** historias de usuario, tareas, responsables, estados, criterios de aceptación y seguimiento.
- **GitHub:** ramas de trabajo, commits, Pull Requests e integración de cambios.
- **Validación:** compilaciones, pruebas de comportamiento y evidencias verificables vinculadas a cada entregable.

Una funcionalidad se considera terminada solo al comprobar sus criterios de aceptación y la **Definition of Done** correspondiente. Las actividades Scrum y sus métricas deben reflejar hechos reales, no registros reconstruidos para aparentar ejecución.

## 10. Despliegue y alcance de las evidencias

- **Aplicación:** https://adorable-eagerness-production-ce0a27b3.up.railway.app
- **API base:** https://pro-mantenimiento-production.up.railway.app/promantenimiento/api
- **Versión consultada:** [`9b795c4`](https://github.com/ericknator/Pro---Mantenimiento/commit/9b795c4254512cf064a1a929102ec412411ff717), merge de PR #77, 13/12/2026.
- **Publicación:** los estados de Railway de frontend y backend para esa versión figuran `success`. El estado de despliegue no sustituye la aceptación funcional ni garantiza disponibilidad futura.

El ciclo de incidencias cuenta con validación previa del equipo: el informe del Avance 04 conserva el caso INC-2026-0015 hasta Cerrada. Se mantiene esa evidencia; el [recorrido técnico de incidencias](docs/qa/flujo-incidencias-2026-12-13.md) distingue la preparación y las pruebas específicas de PR #77 de la validación anterior.

Las evidencias de producción aportadas por el usuario, las pruebas automatizadas controladas y los estados de Jira se registran con su alcance. Para PR #76 se documentaron 138 pruebas controladas; para PR #77, 24 pruebas de integración y compilación de producción. Son cortes diferentes y no se suman como ejecuciones completas independientes.

**Pendientes al corte:** publicación del dashboard general y popup coordinados con Hans —distintos de los indicadores de mantenimiento ya integrados—; integración del registro/historial de actuaciones; conciliación del alcance y persistencia de costos; respaldo de la corrección horaria de visitas; consolidación de aceptación, documentación operativa y cierre del Sprint. Esta actualización no cierra tareas ni modifica resultados anteriores.

### Preparación del Entregable 5

La guía específica **2026-2 PTEC Guía de Proyecto - Entregable 5.pdf** establece exposición asíncrona mediante **dos videos independientes**: elevator pitch de máximo 30 segundos y storytelling/demostración del MVP desplegado de máximo 15 minutos. Todos los integrantes deben identificarse y ejecutar acciones relevantes como actores del producto. La edición audiovisual puede ayudar a comprender el recorrido, pero no sustituir funcionalidades ni ocultar limitaciones.

El informe final debe integrar la evolución del proyecto y su estado final, con pruebas de aceptación, soporte, recomendaciones, anexos y declaración de IA según la guía. Los guiones y los documentos de preparación no acreditan que los videos, la aceptación o las ceremonias ya se hayan realizado.

## 11. Contexto académico

Proyecto desarrollado para el curso **Proyecto Tecnológico de ISIL**, con el **Condominio Nuevo Alcázar** (Rímac, Lima) como caso piloto.

La documentación académica, el backlog, las revisiones de Sprint y las evidencias de pruebas complementan el software, pero no sustituyen una demostración funcional del producto.

---

**Pro-Mantenimiento · Proyecto Tecnológico ISIL · 2026-II**
