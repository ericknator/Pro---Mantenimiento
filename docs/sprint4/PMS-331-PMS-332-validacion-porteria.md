# PMS-331 / PMS-332 — Consulta y validación en portería

Fecha de implementación y comprobaciones: 11/12/2026, America/Lima.
Base revisada: `cbd7220452fa5e059772dabdb54802387d1f4f32`.

## Alcance implementado

Erick solicitó avanzar con el frontend necesario para desbloquear la integración de PMS-332. Se incorpora la pantalla de PMS-331 y se reutiliza `ResultadoAccesoComponent` y su adaptador. No se atribuye este desarrollo a Hans ni se presupone un acuerdo de reasignación del equipo; la asignación de PMS-331 en Jira no se cambia con este código.

- Ruta `/seguridad/visitas`, restringida en el frontend al rol `seguridad` (perfil `PORTERIA_SEGURIDAD`).
- Acceso desde Visitas en el menú y en la cuadrícula de inicio de ese rol. Mis visitas del residente conserva su ruta.
- Lista de visitas esperadas, con carga, error, reintento manual y ausencia de registros diferenciados.
- Validación por código, contenido de QR leído con un lector externo o DNI de ocho dígitos como texto, incluidos ceros iniciales.
- Si un DNI corresponde a varias visitas, se puede seleccionar una autorización de la lista y validar su ID.
- Presentación del permiso o rechazo y del motivo devuelto por el servidor. La lista y los estados locales no conceden permiso.
- Retirada del resultado al editar, volver a consultar, recargar la lista, destruir la pantalla o salir de la vigencia confirmada.
- Bloqueo de envíos simultáneos. El POST de validación no se reintenta automáticamente porque registra una decisión en el backend.

El contrato actual consulta **un identificador por petición**. No se presenta como comprobación simultánea de código y DNI. Esta entrega permite pegar el contenido del QR; no incorpora lectura con cámara.

## Contrato utilizado

| Acción | Método y ruta relativa a la API | Petición |
|---|---|---|
| Consultar visitas esperadas | `GET /visita/esperadas-hoy` | Bearer del usuario autenticado |
| Validar autorización | `POST /visita/validar-acceso` | `{ "tipoIdentificador": "CODIGO", "identificador": "VIS-AB12-CD34" }` |

Tipos publicados utilizados: `CODIGO`, `QR`, `DNI`, `VISITA_ID`. No se utilizan las rutas antiguas `/visita/validar` ni respuestas simuladas como alternativa a un fallo.

El adaptador exige `autorizado` booleano, resultado `PERMITIDO`/`RECHAZADO` coherente, mensaje e ID y fechas válidos para un permiso. En consultas por DNI o ID también comprueba la correspondencia de la respuesta permitida. Los errores HTTP, respuestas incompletas y respuestas atrasadas no habilitan el acceso.

`VisitaServiceImpl.validarAcceso` guarda `DecisionAccesoEntity` y devuelve el resultado; **validar no registra la entrada**. En esta pantalla el componente de resultados oculta el botón de ingreso hasta que PMS-337 conecte esa acción. No se ejecutan `registrar-ingreso` ni `registrar-salida` en esta entrega.

## Comprobaciones ejecutadas

| Comando desde la raíz del repositorio | Resultado |
|---|---|
| `node scripts/sprint4-test/run-porteria.cjs` | 18 pruebas nuevas aprobadas y compilación estricta de la pantalla y sus plantillas |
| `node scripts/sprint4-test/run.cjs` | 59 pruebas anteriores aprobadas y compilación estricta |
| `node scripts/sprint4-test/run-alertas.cjs` | 20 pruebas anteriores aprobadas y compilación estricta |
| `cd frontend` y `npm run build -- --configuration production` | Bundle de producción generado correctamente |

Total: 97 pruebas automatizadas aprobadas. Los tests nuevos sustituyen sesión y transporte HTTP por respuestas controladas; no crean decisiones en producción. La suite anterior de QR utiliza un renderizador controlado y no acredita lectura real de una imagen QR.

La compilación usa las dependencias declaradas, incluido `qrcode` y sus tipos. Conserva advertencias preexistentes de estilos, imports de TodasComponent y CommonJS de qrcode; no se cambian presupuestos ni configuración para omitirlas.

## Validación en vivo aún no ejecutada

Para PMS-333 / HU-ACC-03, ejecutar en el entorno desplegado:

1. Iniciar sesión como portería/seguridad y abrir Visitas → Control de visitas.
2. Confirmar que la lista se recupera; un error debe mostrarse como error y una lista vacía como ausencia de registros.
3. Usar el código de una autorización vigente: debe verse el permiso y el motivo que devuelve el servidor. Revisar la decisión persistida con el responsable del backend.
4. Repetir con código inválido, vencido y cancelado/revocado: debe verse rechazo sin habilitar ingreso.
5. Consultar un DNI con cero inicial y un DNI con varias visitas; seleccionar una autorización cuando corresponda.
6. Cambiar el identificador o dejar vencer el periodo; el permiso anterior debe retirarse.
7. Comprobar sesión vencida, rol ajeno y fallo de servicio. El guard y el control del servicio frontend no sustituyen la autorización que debe aplicar el backend.

No se declaran PMS-331, PMS-332, PMS-333 ni la historia completa como aceptadas a partir de los tests controlados. Falta la ejecución en vivo, verificar la tabla `decision_acceso` del esquema conectado y los permisos efectivos de las rutas backend. La mención del equipo a una nueva BD no constituye una verificación del esquema desplegado por parte de este trabajo.

## Trazabilidad y uso de IA

HU-ACC-03-CA-01: consulta y resultado de permiso respaldados por respuesta de `validar-acceso`; la persistencia de la decisión requiere evidencia del entorno. HU-ACC-03-CA-02: rechazo del servidor conservado y sin acción de ingreso. PMS-337/PMS-338 mantienen el registro y visualización del evento como alcance separado.

Registro para Anexo A: ChatGPT/Codex, fase de desarrollo e integración frontend; componentes `ValidarVisitaComponent`, `VisitasPorteriaService`, navegación, adaptadores y pruebas de PMS-331/PMS-332. Validación realizada: revisión del contrato Java y de la HU en Jira, 97 pruebas automatizadas y compilación de producción. La comprobación manual del equipo en producción continúa pendiente; no se inventan ceremonias, usuarios, resultados ni aceptación.

Backend, SQL, configuración de despliegue y dependencias declaradas permanecen sin modificaciones en esta entrega.
