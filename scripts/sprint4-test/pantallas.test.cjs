const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const qa = createRequire(join(process.env.SPRINT4_PANTALLAS_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { createEnvironmentInjector, runInInjectionContext, signal } = qa('@angular/core');
const { HttpClient, HttpErrorResponse } = qa('@angular/common/http');
const { of, throwError } = qa('rxjs');
const load = p => qa('./compiled/app/' + p + '.js');
const Module = require('node:module');
const original = Module._load;
const firebase = { currentUser: { getIdToken: async () => 'token-controlado' } };
let AuthService, CalendarioMantenimientoService, CalendarioMantenimientoComponent, MiPerfilComponent;
try {
  Module._load = function (name, ...args) { return name === './firebase.config' ? { auth: firebase } : original.call(this, name, ...args); };
  ({ AuthService } = load('core/services/auth.service'));
  ({ CalendarioMantenimientoService } = load('core/services/calendario-mantenimiento.service'));
  ({ CalendarioMantenimientoComponent } = load('features/mantenimiento/calendario/calendario-mantenimiento.component'));
  ({ MiPerfilComponent } = load('features/perfil/mi-perfil.component'));
} finally { Module._load = original; }
const { diasCalendario, moverMes, hoyCalendario, tareasCalendario } = load('shared/mantenimiento/calendario');
const { API_BASE_URL } = load('core/config/api.config');
const cerrar = [];
afterEach(() => cerrar.splice(0).forEach(fn => fn()));
const usuario = (rol = 'mantenimiento', id = '4') => ({ id, rol, nombre: 'Ana Pérez', correo: 'ana@example.test', unidad: '' });
const tarea = (id, fecha, responsable = 4, cambios = {}) => ({ id, titulo: 'Revisión', programadaPara: fecha,
  responsable: responsable == null ? null : { id: responsable, nombres: 'Ana', apellidos: 'Pérez' },
  activo: { nombre: 'Bomba' }, estado: { codigo: 'PROGRAMADA', nombre: 'Programada' }, ...cambios });
const entrada = (id = 1, fecha = '2026-12-14', cambios = {}) => ({ id, fecha, titulo: 'Revisión', estado: 'Programada', estadoCodigo: 'PROGRAMADA', activo: 'Bomba', responsable: 'Ana Pérez', ...cambios });
const diferido = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
function pantalla(consultar = async () => [], perfil = usuario()) {
  const sesion = signal(perfil);
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: sesion } },
    { provide: CalendarioMantenimientoService, useValue: { consultar } }]);
  const c = runInInjectionContext(injector, () => new CalendarioMantenimientoComponent());
  cerrar.push(() => { c.ngOnDestroy(); injector.destroy(); });
  return { c, sesion };
}

test('La cuadrícula comienza en lunes y admite febrero bisiesto sin perder días', () => {
  const febrero = diasCalendario('2028-02');
  assert.equal(febrero.length, 42);
  assert.equal(febrero[0], null);
  assert.equal(febrero[1], '2028-02-01');
  assert.equal(febrero.filter(Boolean).length, 29);
  assert.equal(diasCalendario('2027-02').filter(Boolean).length, 28);
  assert.deepEqual(diasCalendario('2026-13'), []);
});
test('El mes cruza de año y hoy conserva Lima cuando UTC ya es el día siguiente', () => {
  assert.equal(moverMes('2026-12', 1), '2027-01');
  assert.equal(moverMes('2027-01', -1), '2026-12');
  assert.equal(moverMes('9999-12', 1), '9999-12');
  assert.equal(hoyCalendario(new Date('2027-01-01T02:00:00Z')), '2026-12-31');
});
test('Mantenimiento solo obtiene sus tareas; administración conserva las otras y las no asignadas', () => {
  const datos = [tarea(1, '2026-12-14T10:00:00'), tarea(2, '2026-12-14', 8), tarea(3, '2026-12-15', null)];
  assert.deepEqual(tareasCalendario(datos, 'mantenimiento', '4').map(t => t.id), [1]);
  assert.equal(tareasCalendario(datos, 'administrador', '1').length, 3);
  assert.throws(() => tareasCalendario(datos, 'residente', '4'));
});
test('Las fechas civiles y Jackson no cambian de día; una fecha inválida se conserva sin ubicarla', () => {
  const datos = [tarea(1, '2026-12-14T23:59:59.123456789'), tarea(2, [2026, 12, 14, 23, 59]), tarea(3, null), tarea(4, '2026-02-30')];
  const lista = tareasCalendario(datos, 'mantenimiento', '4');
  assert.equal(lista[0].fecha, '2026-12-14'); assert.equal(lista[1].fecha, '2026-12-14');
  assert.equal(lista[2].fecha, null); assert.equal(lista[3].fecha, null);
});
test('Una respuesta mal formada o duplicada no se trata como calendario vacío', () => {
  for (const datos of [null, {}, [tarea(1, null), tarea(1, null)], [{ id: -1 }]]) {
    assert.throws(() => tareasCalendario(datos, 'administrador', '1'));
  }
  assert.deepEqual(tareasCalendario([], 'mantenimiento', '4'), []);
});
test('La consulta usa el GET existente con Bearer y descarta tareas de otros técnicos', async () => {
  const llamadas = [];
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: signal(usuario()) } },
    { provide: HttpClient, useValue: { get: (url, opts) => { llamadas.push({ url, opts }); return of([tarea(1, '2026-12-14'), tarea(2, '2026-12-14', 5)]); } } }]);
  cerrar.push(() => injector.destroy());
  const s = runInInjectionContext(injector, () => new CalendarioMantenimientoService());
  assert.deepEqual((await s.consultar()).map(t => t.id), [1]);
  assert.equal(llamadas.length, 1); assert.equal(llamadas[0].url, API_BASE_URL + '/tarea-preventiva');
  assert.equal(llamadas[0].opts.headers.get('Authorization'), 'Bearer token-controlado');
});
test('Una sesión sin el rol requerido no hace ninguna consulta', async () => {
  let llamadas = 0;
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: signal(usuario('residente')) } },
    { provide: HttpClient, useValue: { get: () => { llamadas++; return of([]); } } }]);
  cerrar.push(() => injector.destroy());
  const s = runInInjectionContext(injector, () => new CalendarioMantenimientoService());
  await assert.rejects(s.consultar()); assert.equal(llamadas, 0);
});
test('Un rechazo HTTP se propaga como error y no como lista vacía', async () => {
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: signal(usuario()) } },
    { provide: HttpClient, useValue: { get: () => throwError(() => new HttpErrorResponse({ status: 403 })) } }]);
  cerrar.push(() => injector.destroy());
  const s = runInInjectionContext(injector, () => new CalendarioMantenimientoService());
  await assert.rejects(s.consultar(), e => e.status === 403);
});
test('Un refresco fallido retira el calendario anterior y permite reintentar', async () => {
  let falla = false;
  const { c } = pantalla(async () => { if (falla) throw new HttpErrorResponse({ status: 500 }); return [entrada()]; });
  await c.actualizar(); assert.equal(c.tareas().length, 1);
  falla = true; await c.actualizar(); assert.equal(c.tareas().length, 0); assert.ok(c.error());
  falla = false; await c.actualizar(); assert.equal(c.tareas().length, 1); assert.equal(c.error(), '');
});
test('Una consulta antigua no sustituye la más reciente ni repone datos tras abandonar la pantalla', async () => {
  const a = diferido(), b = diferido(); let n = 0;
  const { c } = pantalla(() => ++n === 1 ? a.promise : b.promise);
  const primera = c.actualizar(), segunda = c.actualizar();
  b.resolve([entrada(2)]); await segunda; a.resolve([entrada(1)]); await primera;
  assert.deepEqual(c.tareas().map(t => t.id), [2]);
  const d = diferido(), otra = pantalla(() => d.promise).c;
  const carga = otra.actualizar(); otra.ngOnDestroy(); d.resolve([entrada()]); await carga;
  assert.deepEqual(otra.tareas(), []);
});
test('Cambiar de sesión durante una consulta no muestra los datos recibidos para la anterior', async () => {
  const d = diferido(); const { c, sesion } = pantalla(() => d.promise);
  const carga = c.actualizar(); sesion.set(usuario('mantenimiento', '5'));
  d.resolve([entrada()]); await carga; assert.deepEqual(c.tareas(), []); assert.ok(c.error());
});
test('Filtros y cambio de mes conservan las fechas y el detalle de la tarea seleccionada', async () => {
  const { c } = pantalla(async () => [entrada(), entrada(2, '2026-12-15', { estadoCodigo: 'EJECUTADA' }), entrada(3, '2027-01-01')]);
  await c.actualizar(); c.cambiarMes('2026-12'); c.seleccionar('2026-12-14');
  assert.deepEqual(c.delDia().map(t => t.id), [1]); assert.equal(c.conteos().get('2026-12-15'), 1);
  c.estado.set('PROGRAMADA'); assert.equal(c.conteos().has('2026-12-15'), false);
  c.cambiarMes('2027-01'); assert.equal(c.dia(), '2027-01-01'); assert.deepEqual(c.delDia().map(t => t.id), [3]);
  c.cambiarMes('2027-13'); assert.equal(c.mes(), '2027-01');
  const entradaMes = { value: '' }; c.seleccionarMes({ target: entradaMes }); assert.equal(entradaMes.value, '2027-01');
  assert.equal(c.rutaTarea(3), '/mantenimiento/tarea/3');
});
test('Mi perfil responde al usuario de la sesión y no inventa una unidad ausente', () => {
  const sesion = signal(usuario('residente'));
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: sesion } }]);
  cerrar.push(() => injector.destroy());
  const c = runInInjectionContext(injector, () => new MiPerfilComponent());
  assert.equal(c.iniciales(), 'AP'); assert.equal(c.usuario().unidad, ''); assert.equal(c.nombreRol(), 'Residente');
  sesion.set(usuario('seguridad')); assert.equal(c.nombreRol(), 'Portería y seguridad'); assert.equal(c.acceso().ruta, '/seguridad/visitas');
  sesion.set(null); assert.equal(c.acceso(), null); assert.equal(c.iniciales(), '?');
});
