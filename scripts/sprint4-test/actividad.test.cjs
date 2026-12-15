const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const qa = createRequire(join(process.env.SPRINT4_PANTALLAS_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { createEnvironmentInjector, runInInjectionContext, signal } = qa('@angular/core');
const { HttpClient, HttpErrorResponse } = qa('@angular/common/http');
const { ActivatedRoute } = qa('@angular/router');
const { of, throwError } = qa('rxjs');
const load = p => qa('./compiled/app/' + p + '.js');
const Module = require('node:module'), original = Module._load;
const firebase = { currentUser: { getIdToken: async () => 'token-controlado' } };
let AuthService, ActividadMantenimientoService, ActividadMantenimientoComponent, MantenimientoComponent;
try {
  Module._load = function (name, ...args) { return name === './firebase.config' ? { auth: firebase } : original.call(this, name, ...args); };
  ({ AuthService } = load('core/services/auth.service'));
  ({ ActividadMantenimientoService } = load('core/services/actividad-mantenimiento.service'));
  ({ ActividadMantenimientoComponent } = load('features/mantenimiento/actividad/actividad-mantenimiento.component'));
  ({ MantenimientoComponent } = load('features/mantenimiento/mantenimiento.component'));
} finally { Module._load = original; }
const { correctivos, historialMantenimiento, filtrarActividad } = load('shared/mantenimiento/actividad-mantenimiento');
const { API_BASE_URL } = load('core/config/api.config');
const disposables = [];
afterEach(() => disposables.splice(0).forEach(fn => fn()));
const perfil = (rol = 'mantenimiento', id = '4') => ({ id, rol, nombre: 'Ana Pérez', correo: 'ana@example.test', unidad: '' });
const incidencia = (id = 1, cambios = {}) => ({ id, codigo: 'INC-1', descripcion: 'Revisión de la bomba', ubicacion: 'Área común',
  activo: { id: 2, nombre: 'Bomba' }, responsableActual: { id: 4, nombres: 'Ana', apellidos: 'Pérez' },
  estado: { codigo: 'ASIGNADA', nombre: 'Asignada' }, fechaReporte: '2026-11-01T09:00:00', fechaSolucion: null, ...cambios });
const tarea = (id = 10, cambios = {}) => ({ id, titulo: 'Inspección', responsable: { id: 4 },
  activo: { nombre: 'Bomba', ubicacion: 'Sótano' }, estado: { codigo: 'EJECUTADA' }, fechaFin: '2026-12-14T10:00:00', ...cambios });
const intervencion = (id = 7, cambios = {}) => ({ id, tareaPreventiva: { id: 10 }, ejecutorUsuario: { id: 8, nombres: 'Luis', apellidos: 'Ruiz' },
  ejecutadoEn: '2026-12-14T10:00:00', accionesRealizadas: 'Revisó válvulas', ...cambios });
const solucionada = (id = 1, cambios = {}) => incidencia(id, { estado: { codigo: 'SOLUCIONADA', nombre: 'Solucionada' }, fechaSolucion: '2026-12-15T10:00:00', ...cambios });
const resultado = (datos = [incidencia()]) => ({ registros: correctivos(datos, 'mantenimiento', '4'), avisos: [] });
const diferido = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
function servicio(rol = 'mantenimiento', opciones = {}) {
  const llamadas = [];
  const datos = { 'incidencia/asignadas': [incidencia()], incidencia: [incidencia()], 'tarea-preventiva': [tarea()], 'intervencion-preventiva': [intervencion()], ...opciones.datos };
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: signal(perfil(rol)) } },
    { provide: HttpClient, useValue: { get: (url, opts) => { const recurso = url.slice(API_BASE_URL.length + 1); llamadas.push({ recurso, opts }); return opciones.get?.(recurso) ?? of(datos[recurso]); } } }]);
  disposables.push(() => injector.destroy());
  return { s: runInInjectionContext(injector, () => new ActividadMantenimientoService()), llamadas };
}
function pantalla(consultar = async () => resultado(), rol = 'mantenimiento', vista = 'correctivos') {
  const sesion = signal(perfil(rol));
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: sesion } },
    { provide: ActividadMantenimientoService, useValue: { consultar } }, { provide: ActivatedRoute, useValue: { snapshot: { data: { vista } } } }]);
  const c = runInInjectionContext(injector, () => new ActividadMantenimientoComponent());
  disposables.push(() => { c.ngOnDestroy(); injector.destroy(); });
  return { c, sesion };
}

test('Correctivos limita al responsable actual; administración incluye también incidencias sin asignar', () => {
  const datos = [incidencia(), incidencia(2, { responsableActual: { id: 5 } }), incidencia(3, { responsableActual: null })];
  assert.deepEqual(correctivos(datos, 'mantenimiento', '4').map(r => r.referenciaId), [1]);
  assert.equal(correctivos(datos, 'administrador', '1').length, 3);
  assert.throws(() => correctivos(datos, 'residente', '4'));
});
test('El historial no convierte tareas ejecutadas sin intervención en eventos inventados', () => {
  const r = historialMantenimiento([tarea()], [], [], 'mantenimiento', '4');
  assert.deepEqual(r.registros, []); assert.equal(r.avisos.length, 1);
  const real = historialMantenimiento([tarea()], [intervencion()], [], 'mantenimiento', '4');
  assert.equal(real.registros.length, 1); assert.equal(real.registros[0].responsable, 'Luis Ruiz');
  assert.equal(real.registros[0].referenciaId, 10);
});
test('El historial conserva dos intervenciones distintas de la misma tarea sin atribuirlas al responsable actual', () => {
  const r = historialMantenimiento([tarea(), tarea(11, { responsable: { id: 5 } })],
    [intervencion(), intervencion(8), intervencion(9, { tareaPreventiva: 11 })], [], 'mantenimiento', '4');
  assert.equal(r.registros.length, 2); assert.ok(r.registros.every(i => i.responsable === 'Luis Ruiz'));
  assert.equal(new Set(r.registros.map(i => i.id)).size, 2);
});
test('Solo correctivos solucionados o cerrados entran al historial y usan fechaSolucion, nunca fechaReporte o actualizadoEn', () => {
  const datos = [solucionada(), solucionada(2, { estado: { codigo: 'CERRADA', nombre: 'Cerrada' } }),
    solucionada(3, { estado: { codigo: 'REABIERTA', nombre: 'Reabierta' } }), incidencia(4)];
  const r = historialMantenimiento([], [], datos, 'mantenimiento', '4');
  assert.equal(r.registros.length, 2); assert.ok(r.registros.every(i => i.fecha === '2026-12-15' && i.etiquetaFecha === 'Fecha de solución'));
  const sinFecha = historialMantenimiento([], [], [solucionada(5, { fechaSolucion: null, actualizadoEn: '2026-12-15T11:00:00' })], 'mantenimiento', '4');
  assert.equal(sinFecha.registros[0].fecha, null);
});
test('Una fecha inválida no sustituye la fecha real de ejecución ni se reemplaza por hoy', () => {
  const r = historialMantenimiento([tarea()], [intervencion(7, { ejecutadoEn: '2026-02-30' }), intervencion(8, { ejecutadoEn: [2026, 12, 14, 23, 59] })], [], 'mantenimiento', '4');
  assert.equal(r.registros[0].fecha, '2026-12-14'); assert.equal(r.registros[1].fecha, null);
});
test('Una intervención sin tarea disponible se informa sin inventar una asociación', () => {
  const r = historialMantenimiento([], [intervencion()], [], 'administrador', '1');
  assert.deepEqual(r.registros, []); assert.equal(r.avisos.length, 1);
});
test('Listas mal formadas, duplicadas o estados desconocidos no producen resultados vacíos confirmados', () => {
  for (const datos of [null, {}, [incidencia(), incidencia()], [incidencia(0)], [incidencia(1, { estado: { codigo: 'OTRO' } })]]) {
    assert.throws(() => correctivos(datos, 'administrador', '1'));
  }
  for (const datos of [null, [intervencion(), intervencion()]]) {
    assert.throws(() => historialMantenimiento([tarea()], datos, [], 'mantenimiento', '4'));
  }
});
test('Búsqueda sin tildes y filtros combinados conservan el conjunto original', () => {
  const r = [...correctivos([incidencia()], 'mantenimiento', '4'), ...historialMantenimiento([tarea()], [intervencion()], [], 'mantenimiento', '4').registros];
  assert.equal(filtrarActividad(r, 'area', 'ASIGNADA', 'CORRECTIVO').length, 1);
  assert.equal(filtrarActividad(r, 'valvulas', 'TODOS', 'PREVENTIVO').length, 1);
  assert.equal(filtrarActividad(r, 'inexistente').length, 0); assert.equal(r.length, 2);
});
test('El técnico consulta exclusivamente el endpoint existente de incidencias asignadas con Bearer', async () => {
  const { s, llamadas } = servicio(); await s.consultar('correctivos');
  assert.deepEqual(llamadas.map(l => l.recurso), ['incidencia/asignadas']);
  assert.equal(llamadas[0].opts.headers.get('Authorization'), 'Bearer token-controlado');
});
test('Administración usa la consulta general de incidencias, no la operación restringida a técnicos', async () => {
  const { s, llamadas } = servicio('administrador'); await s.consultar('correctivos');
  assert.deepEqual(llamadas.map(l => l.recurso), ['incidencia']);
});
test('El historial exige las tres fuentes y no confunde el fallo de una con ausencia de atenciones', async () => {
  const bien = servicio(); await bien.s.consultar('historial'); assert.equal(bien.llamadas.length, 3);
  for (const recurso of ['tarea-preventiva', 'intervencion-preventiva', 'incidencia/asignadas']) {
    const { s } = servicio('mantenimiento', { get: r => r === recurso ? throwError(() => new HttpErrorResponse({ status: 500 })) : undefined });
    await assert.rejects(s.consultar('historial'));
  }
});
test('Un rol no autorizado no dispara GET ni operaciones de escritura', async () => {
  const { s, llamadas } = servicio('seguridad'); await assert.rejects(s.consultar('historial')); assert.equal(llamadas.length, 0);
});
test('Una actualización fallida retira los datos anteriores y permite recuperar la pantalla al reintentar', async () => {
  let falla = false;
  const { c } = pantalla(async () => { if (falla) throw new HttpErrorResponse({ status: 403 }); return resultado(); });
  await c.actualizar(); assert.equal(c.registros().length, 1);
  falla = true; await c.actualizar(); assert.equal(c.registros().length, 0); assert.ok(c.error().includes('sesión'));
  falla = false; await c.actualizar(); assert.equal(c.error(), ''); assert.equal(c.registros().length, 1);
});
test('Respuestas atrasadas, destrucción y cambio de sesión no reponen datos de otra consulta', async () => {
  const a = diferido(), b = diferido(); let n = 0; const { c } = pantalla(() => ++n === 1 ? a.promise : b.promise);
  const primera = c.actualizar(), segunda = c.actualizar(); b.resolve(resultado([incidencia(2)])); await segunda;
  a.resolve(resultado()); await primera; assert.equal(c.registros()[0].referenciaId, 2);
  const d = diferido(), p = pantalla(() => d.promise); const pendiente = p.c.actualizar(); p.c.ngOnDestroy(); d.resolve(resultado()); await pendiente; assert.deepEqual(p.c.registros(), []);
  const e = diferido(), otra = pantalla(() => e.promise); const carga = otra.c.actualizar(); otra.sesion.set(perfil('mantenimiento', '5')); e.resolve(resultado()); await carga; assert.deepEqual(otra.c.registros(), []); assert.ok(otra.c.error());
});
test('Vacío real y filtros sin coincidencias son distinguibles; limpiar restaura los registros sin repetir GET', async () => {
  let llamadas = 0; const { c } = pantalla(async () => { llamadas++; return resultado(); });
  await c.actualizar(); c.busqueda.set('inexistente'); assert.equal(c.visibles().length, 0); assert.equal(c.registros().length, 1);
  c.limpiar(); assert.equal(c.visibles().length, 1); assert.equal(llamadas, 1);
  const vacia = pantalla(async () => ({ registros: [], avisos: [] })).c;
  await vacia.actualizar(); assert.equal(vacia.registros().length, 0); assert.equal(vacia.error(), '');
});
test('Los enlaces abren el detalle existente según actor y origen', () => {
  const tecnico = pantalla().c, admin = pantalla(undefined, 'administrador', 'historial').c;
  const inc = resultado().registros[0], prev = historialMantenimiento([tarea()], [intervencion()], [], 'mantenimiento', '4').registros[0];
  assert.equal(tecnico.rutaDetalle(inc), '/incidencias/detalle/1');
  assert.equal(admin.rutaDetalle(inc), '/administrador/incidencias/detalle/1');
  assert.equal(admin.rutaDetalle(prev), '/mantenimiento/tarea/10'); assert.equal(admin.vista, 'historial');
});
test('El menú no ofrece acciones técnicas sin acceso y mantiene las opciones del personal autorizado', () => {
  const sesion = signal(perfil('residente'));
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: sesion } }]);
  disposables.push(() => injector.destroy());
  const c = runInInjectionContext(injector, () => new MantenimientoComponent());
  assert.equal(c.acciones().length, 0); sesion.set(perfil('mantenimiento'));
  assert.ok(c.acciones().some(i => i.route === '/mantenimiento/correctivos'));
  assert.ok(c.acciones().some(i => i.route === '/mantenimiento/historial'));
});
