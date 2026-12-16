const { test, afterEach, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const qa = createRequire(join(process.env.SPRINT4_INTEGRACION_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { createEnvironmentInjector, runInInjectionContext } = qa('@angular/core');
const { HttpClient, HttpErrorResponse } = qa('@angular/common/http');
const { ActivatedRoute, Router } = qa('@angular/router');
const { FormBuilder } = qa('@angular/forms');
const { of, throwError, Subject } = qa('rxjs');
const load = p => qa('./compiled/app/' + p + '.js');
const auth = { currentUser: { getIdToken: async () => 'token-controlado' } };
const Module = require('node:module');
const original = Module._load;
let CostosMantenimientoService, CostosMantenimientoComponent, BandejaAlertasComponent, AlertasInternasService, AuthService;
let ReportarComponent, IncidenciasService, CategoriaIncidenciaService;
try {
  Module._load = function (name, ...args) { return name === './firebase.config' ? { auth } : original.call(this, name, ...args); };
  ({ CostosMantenimientoService } = load('core/services/costos-mantenimiento.service'));
  ({ CostosMantenimientoComponent } = load('features/administrador/mantenimiento/costos/costos-mantenimiento.component'));
  ({ BandejaAlertasComponent } = load('features/alertas-internas/bandeja-alertas.component'));
  ({ AlertasInternasService } = load('core/services/alertas-internas.service'));
  ({ AuthService } = load('core/services/auth.service'));
  ({ ReportarComponent } = load('features/incidencias/reportar/reportar.component'));
  ({ IncidenciasService } = load('core/services/incidencias.service'));
  ({ CategoriaIncidenciaService } = load('core/services/categoria-incidencia.service'));
} finally { Module._load = original; }
const { rangoCostos, fechaHoyCostosLima, fechaCivilCosto, costoConfirmado } = load('shared/costos/periodos-costos');
const { API_BASE_URL } = load('core/config/api.config');
const disposables = [];
let storage;
beforeEach(() => {
  storage = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v),
  } });
});
afterEach(() => { for (const d of disposables.splice(0)) d(); delete globalThis.localStorage; });
const diferido = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const esperar = () => new Promise(setImmediate);
const periodo = { desde: '2026-12-01', hasta: '2026-12-31' };
const activo = { id: 1, nombre: 'Ascensor', codigo: 'ACT-1', ubicacion: 'Torre 1' };
const tarea = { id: 1, activo: { id: 1 }, titulo: 'Revisión', estado: { codigo: 'EJECUTADA' }, fechaFin: '2026-12-13T09:00:00' };
const intervencion = (cambios = {}) => ({ id: 11, tareaPreventiva: { id: 1 }, accionesRealizadas: 'Inspección',
  ejecutadoEn: '2026-12-13T09:00:00', creadoEn: '2026-12-13T09:00:00', costo: 12.34, ...cambios });
function servicio(opciones = {}) {
  const datos = { activo: [activo], 'tarea-preventiva': [tarea], 'intervencion-preventiva': [intervencion()], incidencia: [], ...opciones.datos };
  const llamadas = [];
  const http = { get: (url, opcionesHttp) => { llamadas.push([url, opcionesHttp]); return opciones.get?.(url) ?? of(datos[url.split('/').at(-1)]); } };
  const injector = createEnvironmentInjector([{ provide: HttpClient, useValue: http }]);
  disposables.push(() => injector.destroy());
  return { s: runInInjectionContext(injector, () => new CostosMantenimientoService()), llamadas };
}
const resumen = (rango = periodo, cambios = {}) => ({ activoId: 1, nombre: 'Ascensor', totalCosto: 12.34, cantidadSinCosto: 0,
  cantidadConCosto: 1, cantidadIntervenciones: 1, porcentajeParticipacion: 100, intervenciones: [], ...cambios });
function pantalla(opciones = {}) {
  const llamadas = []; const rutas = new Subject();
  const s = { calcularRango: tipo => rangoCostos(tipo, undefined, new Date('2026-12-13T15:00:00Z')),
    cargarDatosBase: async forzar => { llamadas.push(forzar); }, obtenerRankingPorPeriodo: rango => [resumen(rango)], ...opciones };
  const injector = createEnvironmentInjector([{ provide: CostosMantenimientoService, useValue: s },
    { provide: ActivatedRoute, useValue: { paramMap: rutas } }, { provide: Router, useValue: { navigate: async () => true } }]);
  const c = runInInjectionContext(injector, () => new CostosMantenimientoComponent());
  disposables.push(() => { c.ngOnDestroy(); injector.destroy(); });
  return { c, llamadas, rutas };
}

test('PMS-312: presets usan calendario de Lima y cruzan año sin desbordar fin de mes', () => {
  const instante = new Date('2027-01-01T02:00:00Z');
  assert.equal(fechaHoyCostosLima(instante), '2026-12-31');
  assert.deepEqual(rangoCostos('3m', undefined, instante), { desde: '2026-10-01', hasta: '2026-12-31' });
  assert.deepEqual(rangoCostos('6m', undefined, instante), { desde: '2026-07-01', hasta: '2026-12-31' });
  assert.deepEqual(rangoCostos('anio', undefined, instante), { desde: '2026-01-01', hasta: '2026-12-31' });
});
test('PMS-312: admite un día y rechaza fechas imposibles, vacías o invertidas', () => {
  assert.deepEqual(rangoCostos('personalizado', { desde: '2028-02-29', hasta: '2028-02-29' }), { desde: '2028-02-29', hasta: '2028-02-29' });
  for (const r of [{ desde: '', hasta: '' }, { desde: '2026-02-29', hasta: '2026-03-01' }, { desde: '2026-12-31', hasta: '2026-12-01' }]) {
    assert.throws(() => rangoCostos('personalizado', r));
  }
});
test('PMS-312: fechas Jackson conservan el día civil y datos ausentes no se reemplazan por hoy', () => {
  for (const valor of ['2026-12-13', '2026-12-13T23:59:59.123456789', [2026, 12, 13, 23, 59, 59, 1]]) assert.equal(fechaCivilCosto(valor), '2026-12-13');
  for (const valor of [null, 'incorrecta', '2026-02-30', '2026-12-13T24:00:00', '2026-12-13T20:00:00Z', [2026, 12, 13, 5, 4, 3, -1]]) assert.throws(() => fechaCivilCosto(valor));
});
test('PMS-312: distingue cero confirmado de costo ausente y rechaza importes inválidos', () => {
  assert.equal(costoConfirmado(0), 0); assert.equal(costoConfirmado(null), null); assert.equal(costoConfirmado('12.30'), 12.3);
  for (const valor of [-1, Infinity, NaN, '', '12.345', '1e2', {}, true]) assert.throws(() => costoConfirmado(valor));
});
test('PMS-312: consulta las cuatro fuentes con Bearer antes de declarar datos disponibles', async () => {
  const { s, llamadas } = servicio(); assert.throws(() => s.obtenerRankingPorPeriodo(periodo));
  await s.cargarDatosBase(); assert.equal(llamadas.length, 4);
  for (const [url, opts] of llamadas) { assert.ok(url.startsWith(API_BASE_URL + '/')); assert.equal(opts.headers.get('Authorization'), 'Bearer token-controlado'); }
  assert.equal(s.obtenerDetalleActivo(1, periodo).totalCosto, 12.34);
});
test('PMS-312: una sola fuente fallida no se convierte en ausencia de costos', async () => {
  for (const recurso of ['activo', 'tarea-preventiva', 'intervencion-preventiva', 'incidencia']) {
    const { s } = servicio({ get: url => url.endsWith('/' + recurso) ? throwError(() => new HttpErrorResponse({ status: 500 })) : undefined });
    await assert.rejects(s.cargarDatosBase()); assert.throws(() => s.obtenerRankingPorPeriodo(periodo));
  }
});
test('PMS-312: una lista vacía es válida, una respuesta mal formada o duplicada es un error', async () => {
  const vacio = servicio({ datos: { activo: [], 'tarea-preventiva': [], 'intervencion-preventiva': [] } });
  await vacio.s.cargarDatosBase(); assert.deepEqual(vacio.s.obtenerRankingPorPeriodo(periodo), []);
  for (const datos of [null, {}, [activo, activo], [{ id: 0 }]]) await assert.rejects(servicio({ datos: { activo: datos } }).s.cargarDatosBase());
});
test('PMS-312: una actualización fallida retira la caché anterior', async () => {
  let falla = false;
  const { s } = servicio({ get: url => falla && url.endsWith('/incidencia') ? throwError(() => new HttpErrorResponse({ status: 403 })) : undefined });
  await s.cargarDatosBase(); falla = true; await assert.rejects(s.cargarDatosBase(true));
  assert.throws(() => s.obtenerRankingPorPeriodo(periodo));
});
test('PMS-312: filtra ambos extremos inclusivos y conserva intervenciones distintas del mismo día', async () => {
  const { s } = servicio({ datos: { 'intervencion-preventiva': [intervencion({ ejecutadoEn: '2026-12-01T00:00:00' }),
    intervencion({ id: 12, ejecutadoEn: '2026-12-31T23:59:59' }), intervencion({ id: 13, ejecutadoEn: '2026-12-31T23:59:59' }),
    intervencion({ id: 14, ejecutadoEn: '2027-01-01T00:00:00' })] } });
  await s.cargarDatosBase(); const det = s.obtenerDetalleActivo(1, periodo);
  assert.equal(det.cantidadIntervenciones, 3); assert.equal(det.totalCosto, 37.02);
});
test('PMS-312: datos sin fecha, costo inválido o activo desconocido no producen resultados vacíos', async () => {
  for (const registro of [intervencion({ ejecutadoEn: 'fecha inválida' }), intervencion({ ejecutadoEn: null }), intervencion({ costo: -2 }), intervencion({ tareaPreventiva: { id: 99 } })]) {
    const { s } = servicio({ datos: { 'intervencion-preventiva': [registro] } }); await s.cargarDatosBase();
    assert.throws(() => s.obtenerRankingPorPeriodo(periodo));
  }
});
test('PMS-312: correctivos usan fecha de solución y una incidencia abierta no cuenta como intervención', async () => {
  const { s } = servicio({ datos: { incidencia: [
    { id: 21, activo: { id: 1 }, fechaReporte: '2026-11-01T10:00:00', fechaSolucion: '2026-12-13T10:00:00' },
    { id: 22, activo: { id: 1 }, fechaReporte: '2026-12-13T10:00:00', fechaSolucion: null },
  ] } });
  await s.cargarDatosBase(); const det = s.obtenerDetalleActivo(1, periodo);
  assert.equal(det.cantidadIntervenciones, 2); assert.equal(det.cantidadSinCosto, 1);
  assert.equal(det.intervenciones.find(i => i.origen === 'CORRECTIVO').fecha, '2026-12-13');
});
test('PMS-312: un borrador nunca cambia fecha, responsable ni total confirmado del servidor', async () => {
  const { s } = servicio(); await s.cargarDatosBase();
  s.registrarCostoIntervencion({ clave: 'PREV-11', monto: 999, fechaGasto: '2026-11-01', responsable: 'Borrador local' });
  const det = s.obtenerDetalleActivo(1, periodo); assert.equal(det.totalCosto, 12.34);
  assert.equal(det.intervenciones[0].fecha, '2026-12-13'); assert.equal(det.intervenciones[0].registradoLocal, true);
  assert.notEqual(det.intervenciones[0].responsable, 'Borrador local');
});
test('PMS-312: un borrador sobre costo ausente no completa artificialmente la información', async () => {
  const { s } = servicio({ datos: { 'intervencion-preventiva': [intervencion({ costo: null })] } });
  await s.cargarDatosBase(); s.registrarCostoIntervencion({ clave: 'PREV-11', monto: 99, fechaGasto: '2026-12-13', responsable: 'Portería' });
  const det = s.obtenerDetalleActivo(1, periodo); assert.equal(det.cantidadConCosto, 0); assert.equal(det.cantidadSinCosto, 1);
});
test('PMS-312: un fallo de borrador se detecta y no propaga fallo al registro de una intervención', () => {
  const { s } = servicio(); localStorage.setItem = () => { throw new Error('Cuota agotada'); };
  assert.throws(() => s.registrarCostoIntervencion({ clave: 'PREV-11', monto: 9, fechaGasto: '2026-12-13', responsable: 'Usuario' }));
  assert.equal(s.guardarCostoPorOrigen('PREVENTIVO', 11, 9, '2026-12-13T10:00:00'), false);
});
test('PMS-312: editar fechas retira resultados y rangos inválidos no recargan fuentes', async () => {
  const { c, llamadas } = pantalla(); await c.cargarDatos(); assert.equal(c.ranking().length, 1);
  c.seleccionarPeriodo('personalizado'); c.actualizarCampoPersonalizado('desde', '2026-02-30');
  assert.deepEqual(c.ranking(), []); assert.equal(c.periodoEditado(), true); const cantidad = llamadas.length;
  c.aplicarRangoPersonalizado(); await esperar(); assert.ok(c.errorRango()); assert.equal(llamadas.length, cantidad);
});
test('PMS-312: aplicar un solo día entrega exactamente ese periodo al servicio', async () => {
  const rangos = []; const { c } = pantalla({ obtenerRankingPorPeriodo: r => { rangos.push(r); return []; } });
  c.seleccionarPeriodo('personalizado'); c.actualizarCampoPersonalizado('desde', '2026-12-13');
  c.actualizarCampoPersonalizado('hasta', '2026-12-13'); c.aplicarRangoPersonalizado(); await esperar();
  assert.deepEqual(rangos, [{ desde: '2026-12-13', hasta: '2026-12-13' }]); assert.equal(c.periodoEditado(), false);
});
test('PMS-312: cambiar periodo o destruir descarta una consulta atrasada', async () => {
  for (const cancelar of [c => c.actualizarCampoPersonalizado('desde', '2026-01-01'), c => c.ngOnDestroy()]) {
    const pendiente = diferido(); const { c } = pantalla({ cargarDatosBase: () => pendiente.promise });
    const carga = c.cargarDatos(); cancelar(c); pendiente.resolve(); await carga; assert.deepEqual(c.ranking(), []);
  }
});
test('PMS-312: navega entre activos y rechaza un ID inválido sin consultar', async () => {
  const { c, llamadas, rutas } = pantalla(); c.ngOnInit();
  rutas.next({ get: () => 'abc' }); await esperar(); assert.ok(c.error()); assert.equal(llamadas.length, 0);
  rutas.next({ get: () => '1' }); await esperar(); assert.equal(c.activoDetalle().activoId, 1);
  c.ngOnDestroy(); rutas.next({ get: () => '2' }); assert.equal(c.activoId(), 1);
});
test('PMS-312: información incompleta no habilita un mayor gasto confirmado', async () => {
  const { c } = pantalla({ obtenerRankingPorPeriodo: r => [resumen(r, { cantidadSinCosto: 1 })] });
  await c.cargarDatos(); assert.equal(c.informacionIncompleta(), true); assert.equal(c.mayorGasto(), null);
});
test('PMS-312: errores de carga eliminan el resultado anterior y permiten reintentar', async () => {
  let falla = false; const { c } = pantalla({ cargarDatosBase: async () => { if (falla) throw new Error('Consulta incompleta'); } });
  await c.cargarDatos(); falla = true; await c.cargarDatos(true); assert.deepEqual(c.ranking(), []); assert.ok(c.error());
  falla = false; await c.cargarDatos(true); assert.equal(c.ranking().length, 1);
});
const { AvisosAlertasInternasUiService } = load('core/services/avisos-alertas-internas-ui.service');
const { PanelAvisosService } = load('core/services/panel-avisos.service');
test('PMS-317: no anuncia persistencia ni crea una actuación mientras falta el contrato de registro', () => {
  let peticiones = 0;
  const injector = createEnvironmentInjector([PanelAvisosService, AvisosAlertasInternasUiService,
    { provide: AlertasInternasService, useValue: { actualizarEstado: () => { peticiones++; } } },
    { provide: AuthService, useValue: { usuario: () => ({ nombre: 'Usuario controlado' }) } },
    { provide: ActivatedRoute, useValue: {} }, { provide: Router, useValue: {} },
  ]);
  disposables.push(() => injector.destroy());
  const c = runInInjectionContext(injector, () => new BandejaAlertasComponent());
  c.alertaSeleccionada.set({ id: 7, estado: { codigo: 'EN_ATENCION' } });
  c.descripcionAccion.set('Se realizó inspección'); c.fechaHoraAccion.set('2026-12-13T10:00');
  assert.equal(c.registroAccionesDisponible, false); c.guardarAccion();
  assert.equal(c.bannerAccionExito(), null); assert.equal(c.consultaHistorial, null); assert.ok(c.errorAccion()); assert.equal(peticiones, 0);
});

function reporte(opciones = {}) {
  const llamadas = [];
  const s = { cargando: () => false, error: () => null, propias: () => [], cargar: async () => {},
    crearConEvidencias: async (...args) => { llamadas.push(args); if (opciones.error) throw opciones.error; } };
  const injector = createEnvironmentInjector([
    { provide: FormBuilder, useValue: new FormBuilder() }, { provide: IncidenciasService, useValue: s },
    { provide: CategoriaIncidenciaService, useValue: { cargar: async () => {} } },
  ]);
  Object.defineProperty(globalThis, 'alert', { configurable: true, value: () => {} });
  disposables.push(() => { injector.destroy(); delete globalThis.alert; });
  const c = runInInjectionContext(injector, () => new ReportarComponent());
  return { c, llamadas };
}
test('Incidencias: texto vacío o menor de diez caracteres tras recortar no envía un reporte', async () => {
  for (const valores of [
    { ubicacion: 'Torre 1', descripcion: '          ' },
    { ubicacion: 'Torre 1', descripcion: '123456789      ' },
    { ubicacion: '   \t  ', descripcion: 'Fuga en tubería principal.' },
  ]) {
    const { c, llamadas } = reporte(); c.form.setValue({ categoria: '1', ...valores }); await c.enviar();
    assert.equal(llamadas.length, 0); assert.equal(c.form.invalid, true); assert.equal(c.enviando(), false);
  }
});
test('Incidencias: texto válido se envía recortado con las evidencias seleccionadas', async () => {
  const { c, llamadas } = reporte(); const archivo = { name: 'prueba.png', type: 'image/png', size: 10 };
  c.archivos.set([archivo]); c.form.setValue({ categoria: '1', ubicacion: '  Torre 1  ', descripcion: '  Fuga en tubería principal.  ' });
  await c.enviar(); assert.equal(llamadas.length, 1);
  assert.deepEqual(llamadas[0], [{ categoria: { id: 1 }, ubicacion: 'Torre 1', descripcion: 'Fuga en tubería principal.' }, [archivo]]);
  assert.deepEqual(c.archivos(), []);
});
test('Incidencias: un fallo conserva el texto validado y las evidencias para corregir o reintentar', async () => {
  const { c, llamadas } = reporte({ error: new HttpErrorResponse({ status: 500 }) });
  const archivo = { name: 'prueba.png' }; c.archivos.set([archivo]);
  c.form.setValue({ categoria: '1', ubicacion: '  Torre 1  ', descripcion: '  Fuga en tubería principal.  ' });
  await c.enviar(); assert.equal(llamadas.length, 1); assert.equal(c.form.controls.ubicacion.value, 'Torre 1');
  assert.equal(c.form.controls.descripcion.value, 'Fuga en tubería principal.');
  assert.deepEqual(c.archivos(), [archivo]); assert.ok(c.mensajeError()); assert.equal(c.enviando(), false);
});
