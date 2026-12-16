# Pro-Mantenimiento

**Plataforma web para la gestión de incidencias, mantenimiento y alertas internas en condominios**

**Proyecto Tecnológico · ISIL · 2026-II**
**Caso piloto:** Condominio Nuevo Alcázar — Rímac, Lima, Perú.

> **Estado al 15/12/2026:** Sprint 4, con frontend y API desplegados en Railway. Los resultados funcionales disponibles y los límites de aceptación se relacionan en la documentación de cierre; la integración no equivale a aceptación global del MVP.

**Aplicación:** https://adorable-eagerness-production-ce0a27b3.up.railway.app
**API:** https://pro-mantenimiento-production.up.railway.app/promantenimiento/api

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

Las versiones de Angular, Java y Spring Boot corresponden a los manifiestos del repositorio. El backend usa 8086 como puerto local por defecto y `/promantenimiento` como contexto; Railway suministra su puerto mediante `PORT`.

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
| Residente | Registrar alerta interna | **/modulo/alertas/generar** |
| Residente | Consultar sus alertas | **/modulo/mis-alertas** |
| Portería / seguridad | Consultar y gestionar bandeja | **/seguridad/alertas** |
| Administrador | Consultar alertas internas | **/administrador/alertas/internas** |

El historial del residente consulta las alertas asociadas a su cuenta autenticada. Se han realizado pruebas locales de lectura y restricciones de acceso para estos recorridos.

Están integrados el acuse de recepción, las transiciones de estado y el rediseño de la bandeja de portería y del seguimiento del residente. La campana de administración y portería consulta alertas activas y avisa de pendientes de recepción; cerrar el popup no confirma recepción. El commit `ae9b01b` publica GET de historial. El registro independiente de acciones y su integración/QA siguen pendientes; consultar historial o cambiar de estado no los sustituye.

### Gestión de residentes

La ruta **/administrador/residentes** permite registrar propietarios e inquilinos y asociarlos a una unidad. La API está restringida al rol administrador. El Avance 04 aprobado conserva la confirmación del PO sobre ingreso y reporte con una cuenta nueva; las verificaciones posteriores deben citar su versión y evidencia específicas.

### Historial de activos

El historial utiliza relaciones explícitas y distingue errores de consulta de resultados vacíos. Administración puede guardar, cambiar o retirar el activo relacionado desde el detalle de la incidencia, con auditoría. La relación es opcional: una incidencia general puede permanecer sin activo. La validación en una copia de MySQL y sus límites se registran en `docs/PMS-272-vinculo-incidencia-activo.md`; el cierre de HU-MAN-06 se comprueba contra la DoD acordada.

Integración y límites de las pruebas: `docs/revisiones/INTEGRACION-EQUIPO-2026-11-24.md`.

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

La estructura representa los directorios existentes en el repositorio. **docs/** se conserva como espacio de documentación; no se atribuyen contenidos aún no publicados.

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

## 10. Estado y alcance de las evidencias

**Estado documentado: Sprint 4, entorno externo disponible.** Las URLs se verificaron con HTTP de solo lectura; los estados Railway están asociados a commits. QA de indicadores y visitas tiene resultados consignados en Jira. Costos distingue la consulta validada de la persistencia adicional pendiente; acciones de alertas conserva su integración pendiente. No se presenta una aceptación global sin sus resultados y participantes.

Documentación para el cierre y la transferencia:

- [Índice y criterios de cierre](docs/sprint4/CIERRE-DOCUMENTAL-SP4.md).
- [Manual de operación de Railway, configuración y recuperación](docs/sprint4/MANUAL-OPERACION-RAILWAY.md).
- [Matriz de aceptación, CA, fuentes y resultados](docs/sprint4/MATRIZ-ACEPTACION-SP4.md).
- [Procedimiento de consulta de costos](docs/sprint4/PMS-314-CONSULTA-COSTOS.md).
- [Coordinaciones y métricas del corte](docs/sprint4/CONSOLIDACION-SCRUM-SP4.md).
- [Guion de los dos videos del Entregable 5](docs/sprint4/GUION-VIDEOS-ENTREGABLE5.md).
- [Contenidos para integrar al informe final](docs/sprint4/COMPLEMENTO-INFORME-ENTREGABLE5.md).

La guía específica del Entregable 5 establece dos videos independientes: pitch de hasta 30 segundos y storytelling/demostración del MVP desplegado de hasta 15 minutos, con todos los integrantes ejecutando acciones. La preparación del guion no acredita grabación, ensayo medido o Review realizada.

## 11. Contexto académico

Proyecto desarrollado para el curso **Proyecto Tecnológico de ISIL**, con el **Condominio Nuevo Alcázar** (Rímac, Lima) como caso piloto.

La documentación académica, el backlog, las revisiones de Sprint y las evidencias de pruebas complementan el software, pero no sustituyen una demostración funcional del producto.

---

**Pro-Mantenimiento · Proyecto Tecnológico ISIL · 2026-II**
