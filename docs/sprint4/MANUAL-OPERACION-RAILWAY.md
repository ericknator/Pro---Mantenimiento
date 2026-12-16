# Operación y transferencia del entorno desplegado

Corte: 15/12/2026, America/Lima. Referencia de código: `ae9b01bfea44540831bbc7a3b953dfc58419630f`. Este manual documenta el entorno y los procedimientos de operación; distingue las comprobaciones ejecutadas de las medidas que el operador debe aplicar y registrar.

## Servicios y arquitectura

| Componente | Acceso o función |
| --- | --- |
| Frontend Angular | https://adorable-eagerness-production-ce0a27b3.up.railway.app |
| API Spring Boot | https://pro-mantenimiento-production.up.railway.app/promantenimiento/api |
| Repositorio | https://github.com/ericknator/Pro---Mantenimiento |
| Gestión | https://gean-team-isil.atlassian.net |
| Autenticación | Firebase Authentication; el token identifica al usuario frente al backend |
| Persistencia | MySQL según configuración del backend; datos de conexión reservados |

```mermaid
flowchart TB
  U["Usuarios por rol"] --> F["Angular en Railway"]
  F --> A["API en Railway"]
  F --> I["Firebase Authentication"]
  A --> I
  A --> D["MySQL"]
```

La protección combina autenticación Firebase, filtros Spring Security y comprobaciones de rol/propiedad en servicios. Las rutas Angular orientan la interfaz, pero no sustituyen la autorización del backend.

## Requisitos y configuración

El repositorio exige Node.js `>=24.12.0`, JDK 25, Maven Wrapper y una BD MySQL con el esquema de la versión elegida. Los manifiestos declaran Angular 19 y Spring Boot 4.1.1. En una máquina nueva, comprobar compatibilidad de Node con el Angular CLI utilizado antes de instalar.

| Variable del backend | Uso |
| --- | --- |
| `PORT` | Puerto del proceso; por defecto local 8086 |
| `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | Conexión a la BD del entorno |
| `JPA_DDL_AUTO` | Modo de esquema; mantener `none` para la operación existente |
| `FIREBASE_PROJECT_ID` | Proyecto de autenticación correspondiente |
| `FIREBASE_CREDENTIALS_BASE64` o `FIREBASE_CREDENTIALS_PATH` | Cuenta de servicio privada del backend |
| `APP_UPLOAD_DIR` | Directorio de adjuntos |

Los valores privados se suministran mediante la configuración autorizada del entorno y no se incorporan al manual, Git ni capturas públicas. `FIREBASE_AUTH_EMULATOR_HOST` se utiliza únicamente en un entorno de pruebas preparado para emuladores.

En Angular, `environment.ts` contiene la URL pública de producción. La configuración de desarrollo sustituye ese archivo por `environment.development.ts`, que apunta a `http://localhost:8086/promantenimiento/api`. El contexto correcto es `/promantenimiento`; algunos listados antiguos contienen `promantenimineto`, que no corresponde a la ruta publicada. Usar el puerto configurado en cada entorno y no asumir que los ejemplos históricos con 8085 son el valor actual del repositorio.

## Arranque reproducible con configuración autorizada

Desde un clon de la versión elegida y con la BD/configuración suministradas por su operador:

```bash
cd frontend
npm ci
npm start
```

En otra terminal, desde la raíz del clon:

```bash
cd backend/ProMantenimiento
./mvnw spring-boot:run
```

Para preparar los artefactos:

```bash
cd frontend
npm ci
npm run build
```

```bash
cd backend/ProMantenimiento
./mvnw package -DskipTests
```

El segundo comando construye el paquete y **omite pruebas**: no acredita que estas hayan pasado. Para ejecutar la verificación Java usar `./mvnw test` con un entorno de prueba autorizado. Los nombres concretos de los artefactos se comprueban en `frontend/dist/pro-mantenimiento/` y `backend/ProMantenimiento/target/`.

Railway debe servir la salida estática de Angular con fallback de rutas SPA y ejecutar el JAR con el puerto asignado. Los comandos de inicio configurados en el panel no se han exportado en esta revisión; deben conservarse con la configuración privada de operación. El estado exitoso de los despliegues se verifica independientemente en GitHub/Railway.

## Base y adjuntos

El script general `02_ProMantenimiento_BD_V4_CORREGIDA_RELACIONES.sql` contiene `DROP DATABASE`. Se reserva para una instalación desechable y no se ejecuta sobre la BD operativa. La migración incremental PMS-272 tampoco sustituye el inventario de cambios posteriores. La BD nueva comunicada por el equipo requiere conservar su esquema efectivo y la correspondencia con la versión del backend.

Los adjuntos también requieren respaldo. El operador debe comprobar si `APP_UPLOAD_DIR` se ubica en un volumen persistente; esa configuración no queda acreditada por el repositorio ni por un despliegue exitoso. No tratar el sistema de archivos efímero del contenedor como una garantía de conservación.

## Respaldo y recuperación

Procedimiento documentado para el operador; **no se ejecutó un respaldo ni una restauración de producción durante esta revisión**:

1. Identificar BD, versión del código, esquema, directorio de adjuntos y responsable autorizado. Registrar fecha, alcance y ubicación privada del respaldo. Asegurar un periodo consistente para datos y archivos; las escrituras de adjuntos y los cambios DDL requieren coordinación.
2. Crear un respaldo lógico MySQL con cliente compatible: `mysqldump --single-transaction --routines --triggers --events`, usando un archivo de opciones privado o una conexión autorizada. Los privilegios necesarios se comprueban con el administrador; no poner contraseñas en la línea de comandos.
3. Copiar los adjuntos persistentes y conservar la configuración necesaria para recrear el entorno mediante su gestor de secretos. No incluir claves o tokens en el paquete público del curso.
4. Comprimir, comprobar integridad y calcular SHA-256. Guardar fuera del servicio que se está respaldando, con acceso limitado. La integridad del archivo no prueba que sea restaurable.
5. Ensayar la recuperación en una BD y volumen **aislados**, nunca sobrescribiendo el entorno operativo para realizar la prueba. Importar el respaldo, restaurar los archivos y apuntar una instancia de prueba a esa copia.
6. Comparar tablas/conteos y referencias de adjuntos; probar inicio de sesión autorizado, una consulta por rol y los registros seleccionados como muestra. Registrar resultado, duración medida, versión y diferencias.
7. Autorizar la recuperación operativa solo después de comprobar la copia y planificar el cambio. Mantener la versión previa y sus respaldos para reversión.

Como propuesta de continuidad para el piloto: respaldo antes de cambios de esquema/despliegues relevantes y una frecuencia periódica acordada por el equipo. Frecuencia definitiva, retención, responsables, RPO y RTO deben ratificarse; no se presentan como políticas ya implementadas. El respaldo local documentado en PMS-272 corresponde al 24/11 y no se acredita como respaldo actual de la nueva BD de Railway.

## Publicación, revisión y reversión

1. Identificar el commit integrado mediante PR y merge, con las revisiones correspondientes. Preservar el historial; `git pull --no-rebase origin main` mantiene el método acordado.
2. Revisar resultado de compilaciones/pruebas aplicables y el estado de ambos servicios de Railway para ese commit.
3. Abrir la URL externa desde una sesión actualizada. Comprobar autenticación, API, CORS y los flujos afectados con las cuentas de prueba del rol. Registrar qué se verificó realmente.
4. Si hay una falla, conservar error, hora Lima, URL, rol y request ID cuando exista. No publicar el Bearer ni datos de conexión. Diferenciar respuesta HTTP procesada de permiso de negocio: en visitas un 200 puede contener un rechazo de acceso.
5. Revertir el cambio de código mediante un commit de reversión o el mecanismo de redeploy de una versión conocida. Revisar compatibilidad del esquema antes de volver a un backend anterior; un redeploy no restaura datos ni adjuntos.

El seguimiento ordinario revisa disponibilidad de la web, despliegues fallidos, errores de la API, conexión con MySQL, espacio/volumen y autenticación. No se afirma que exista una plataforma de monitoreo o alertas de infraestructura configurada. La capacitación por rol puede apoyarse en los procedimientos de la matriz de aceptación.

## Evidencia del corte

- GitHub reporta éxito de los dos servicios Railway para `ae9b01b` y para el merge `a59d47b` del PR #83.
- Verificación HTTP de solo lectura del 15/12: frontend **200**; `GET /api/perfil` sin credencial **401**; preflight `OPTIONS /api/visita/mis-visitas` **200**, con el origen del frontend y cabecera `authorization` aceptados.
- Estas comprobaciones no sustituyen una sesión autenticada, una auditoría de seguridad, una prueba de recuperación ni una aceptación completa del MVP. Las pruebas funcionales por rol disponibles se relacionan en [la matriz](MATRIZ-ACEPTACION-SP4.md).
- El código CORS actual admite patrones de origen amplios. Su configuración debe revisarse con el operador antes de extender el uso del piloto; la autorización por token/rol sigue siendo necesaria.

Registro Anexo A: ChatGPT/Codex, revisión del código/configuración pública, consolidación de procedimientos y verificación HTTP de solo lectura. No se modificó configuración, backend ni BD, ni se ejecutó restauración o capacitación real.
