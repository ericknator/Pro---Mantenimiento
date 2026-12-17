const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const qa = createRequire(join(process.env.SPRINT4_AVISOS_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { createEnvironmentInjector, runInInjectionContext, signal } = qa('@angular/core');
const { DOCUMENT } = qa('@angular/common');
const { Router } = qa('@angular/router');
const { HttpClient, HttpErrorResponse } = qa('@angular/common/http');
const { of, throwError, Subject } = qa('rxjs');
const load = p => qa('./compiled/app/' + p + '.js');
const Module = require('node:module'), original = Module._load;
const firebase = { currentUser: { getIdToken: async () => 'token-controlado' } };
let AuthService, AvisosIncidenciasService, AvisosIncidenciasComponent, AppComponent, IncidenciasAdminService, AvisosAlertasInternasService;
try {
  Module._load = function (name, ...args) {
    if (name === './firebase.config') return { auth: firebase };
    const exports = original.call(this, name, ...args);
    return name === 'firebase/auth' ? { ...exports, getAuth: () => firebase } : exports;
  };
  ({ AuthService } = load('core/services/auth.service'));
  ({ AvisosIncidenciasService } = load('core/services/avisos-incidencias.service'));
  ({ AvisosAlertasInternasService } = load('core/services/avisos-alertas-internas.service'));
  ({ IncidenciasAdminService } = load('core/services/incidencias-admin.service'));
  ({ AvisosIncidenciasComponent } = load('shared/avisos-incidencias/avisos-incidencias.component'));
  ({ AppComponent } = load('app.component'));
} finally { Module._load = original; }
const { leerEstadosParaAvisos, SeguimientoAvisosIncidencias } = load('shared/incidencias/seguimiento-avisos');
const { API_BASE_URL } = load('core/config/api.config');
const { NAV_ITEMS, resolverNavegacionPorRol } = load('core/data/navigation.data');
const { PanelAvisosService } = load('core/services/panel-avisos.service');
const { SeguimientoIncidenciasUiService } = load('core/services/seguimiento-incidencias-ui.service');
const cerrar = [];
afterEach(() => { cerrar.splice(0).forEach(fn => fn()); firebase.currentUser = { getIdToken: async () => 'token-controlado' }; });
const perfil = (id = '1', rol = 'administrador') => ({ id, rol, nombre: 'Admin Prueba', correo: 'admin@example.test', unidad: '' });
const incidencia = (estado = 'ASIGNADA', id = 1, cambios = {}) => ({ id, codigo: `INC-${id}`, estado: { codigo: estado },
  responsableActual: { id: 4, nombres: 'Ana', apellidos: 'Pérez' }, ...cambios });

test('Portería oculta Finanzas y Mi edificio y conserva el resto de los accesos', () => {
  const modulos = ['comunicados', 'paquetes', 'reservas', 'emergencia'];
  const rutas = rol => resolverNavegacionPorRol(NAV_ITEMS, rol).map(item => item.route);
  assert.ok(!rutas('seguridad').includes('/modulo/finanzas'));
  assert.ok(!rutas('seguridad').includes('/modulo/mi-edificio'));
  for (const modulo of modulos) {
    assert.ok(rutas('seguridad').includes('/seguridad/' + modulo));
    assert.ok(rutas('residente').includes('/modulo/' + modulo));
  }
  assert.ok(rutas('residente').includes('/modulo/finanzas'));
  assert.ok(rutas('residente').includes('/modulo/mi-edificio'));
});

test('Portería entra a su bandeja de gestión y recupera la asignación que confirma el servidor', async () => {
  const enlaces = rol => resolverNavegacionPorRol(NAV_ITEMS, rol).find(i => i.label === 'Incidencias').route;
  assert.equal(enlaces('seguridad'), '/seguridad/incidencias');
  assert.equal(enlaces('residente'), '/incidencias');

  const llamadas = [];
  const http = {
    get: (url, opts) => { llamadas.push({ url, opts }); return of([incidencia('REPORTADA', 7)]); },
    put: (url, body, opts) => { llamadas.push({ url, body, opts }); return of(incidencia('ASIGNADA', 7)); },
  };
  const injector = createEnvironmentInjector([{ provide: HttpClient, useValue: http }]);
  cerrar.push(() => injector.destroy());
  const s = runInInjectionContext(injector, () => new IncidenciasAdminService());
  await s.cargar(true);
  assert.equal(s.incidencias()[0].estadoCodigo, 'REPORTADA');
  await s.clasificar('7', 1, 2, 4, true);
  assert.equal(s.incidencias()[0].estadoCodigo, 'ASIGNADA');
  assert.equal(llamadas[0].url, `${API_BASE_URL}/incidencia/gestion`);
  assert.equal(llamadas[1].url, `${API_BASE_URL}/incidencia/gestion/7/clasificacion`);
  assert.deepEqual(llamadas[1].body, { categoria: { id: 1 }, prioridad: { id: 2 }, responsableActual: { id: 4 } });
  assert.equal(llamadas[1].opts.headers.get('Authorization'), 'Bearer token-controlado');
  await s.cargar();
  assert.equal(llamadas[2].url, `${API_BASE_URL}/incidencia`);
});
const leer = datos => leerEstadosParaAvisos(datos);
const diferido = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const esperar = () => new Promise(setImmediate);
function servicio(rol = 'administrador', get = () => of([])) {
  const llamadas = [];
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: signal(perfil('1', rol)) } },
    { provide: HttpClient, useValue: { get: (url, opts) => { llamadas.push({ url, opts }); return get(); } } }]);
  cerrar.push(() => injector.destroy());
  return { s: runInInjectionContext(injector, () => new AvisosIncidenciasService()), llamadas };
}
function pantalla(consultar = async () => [], cuenta = perfil(), opciones = {}) {
  const usuario = signal(cuenta), listeners = new Set();
  const documento = { visibilityState: 'visible', addEventListener: (tipo, cb) => listeners.add(cb), removeEventListener: (tipo, cb) => listeners.delete(cb) };
  const navegaciones = [], cache = signal(opciones.cache ?? []);
  const consultarDetalle = opciones.detalle ?? (async id => ({ id, estadoCodigo: 'EN_ATENCION' }));
  const injector = createEnvironmentInjector([PanelAvisosService, SeguimientoIncidenciasUiService, { provide: AuthService, useValue: { usuario } },
    { provide: AvisosIncidenciasService, useValue: { consultar } }, { provide: DOCUMENT, useValue: documento },
    { provide: IncidenciasAdminService, useValue: { incidencias: cache, consultarDetalle } },
    { provide: Router, useValue: { navigate: async ruta => { navegaciones.push(ruta); return opciones.navegacion ?? true; } } }]);
  const c = runInInjectionContext(injector, () => new AvisosIncidenciasComponent());
  c.perfilId = cuenta?.id ?? '1';
  c.perfilRol = cuenta?.rol ?? 'administrador';
  cerrar.push(() => { c.ngOnDestroy(); injector.destroy(); });
  return { c, usuario, documento, listeners, cache, navegaciones };
}

test('La primera consulta toma referencia sin avisar atenciones o soluciones históricas', () => {
  const s = new SeguimientoAvisosIncidencias();
  assert.deepEqual(s.actualizar(leer([incidencia('EN_ATENCION'), incidencia('SOLUCIONADA', 2)])), []);
  assert.deepEqual(s.actualizar(leer([incidencia('EN_ATENCION'), incidencia('SOLUCIONADA', 2)])), []);
});
test('Entrar después de la solución permite consultar los estados existentes sin inventar un aviso nuevo', async () => {
  const { c } = pantalla(async () => leer([incidencia('SOLUCIONADA', 2), incidencia('EN_ATENCION', 3), incidencia('CERRADA', 4)]));
  await c.consultar();
  assert.equal(c.consultado(), true); assert.equal(c.panelAbierto(), false); assert.equal(c.estadosActuales().length, 2);
  assert.deepEqual(c.avisos(), []); assert.equal(c.anuncio(), '');
  c.alternarPanel(); await esperar();
  assert.equal(c.panelAbierto(), true); assert.equal(c.verEstados(), true);
  assert.deepEqual(c.visibles().map(d => d.estado), ['SOLUCIONADA', 'EN_ATENCION']);
  assert.ok(c.visibles().every(d => d.clave < 0));
  c.cerrarTodos(); assert.equal(c.panelAbierto(), false); assert.equal(c.estadosActuales().length, 2);
});
test('El resumen retira casos cerrados y conserva el último resultado si la consulta falla', async () => {
  let datos = [incidencia('EN_ATENCION')], falla = false;
  const { c } = pantalla(async () => { if (falla) throw new Error('sin conexión'); return leer(datos); });
  await c.consultar(); falla = true; await c.consultar();
  assert.ok(c.error()); assert.equal(c.estadosActuales().length, 1); assert.equal(c.panelAbierto(), true);
  falla = false; datos = [incidencia('CERRADA')]; await c.consultar();
  assert.equal(c.error(), ''); assert.deepEqual(c.estadosActuales(), []);
});
test('Un cambio nuevo abre el aviso automáticamente aunque el seguimiento estuviera cerrado', async () => {
  let datos = [incidencia()]; const { c } = pantalla(async () => leer(datos));
  await c.consultar(); c.alternarPanel(); await esperar(); c.cerrarTodos();
  datos = [incidencia('EN_ATENCION')]; await c.consultar();
  assert.equal(c.panelAbierto(), true); assert.equal(c.verEstados(), false); assert.equal(c.avisos().length, 1);
  c.cerrarTodos(); await c.consultar(); assert.equal(c.panelAbierto(), false);
});
test('Cambiar de cuenta limpia también el resumen de estados y las señales de consulta', async () => {
  const p = pantalla(async () => leer([incidencia('SOLUCIONADA')])); await p.c.consultar();
  assert.equal(p.c.estadosActuales().length, 1); p.usuario.set(null); await p.c.consultar();
  assert.deepEqual(p.c.estadosActuales(), []); assert.equal(p.c.consultado(), false); assert.equal(p.c.panelAbierto(), false);
});
test('ASIGNADA a EN_ATENCION avisa una sola vez y no depende de actualizadoEn', () => {
  const s = new SeguimientoAvisosIncidencias(); s.actualizar(leer([incidencia()]));
  assert.equal(s.actualizar(leer([incidencia('EN_ATENCION')])).length, 1);
  assert.equal(s.actualizar(leer([incidencia('EN_ATENCION', 1, { actualizadoEn: 'otra fecha' })])).length, 0);
  assert.equal(s.actualizar(leer([incidencia('SOLUCIONADA')])).length, 1);
  assert.equal(s.actualizar(leer([incidencia('SOLUCIONADA')])).length, 0);
});
test('Un nuevo ciclo de atención puede volver a avisar tras una reapertura o reasignación', () => {
  const s = new SeguimientoAvisosIncidencias(); s.actualizar(leer([incidencia()]));
  s.actualizar(leer([incidencia('EN_ATENCION')])); s.actualizar(leer([incidencia('SOLUCIONADA')]));
  s.actualizar(leer([incidencia('REABIERTA')])); s.actualizar(leer([incidencia('ASIGNADA')]));
  assert.equal(s.actualizar(leer([incidencia('EN_ATENCION')])).length, 1);
});
test('Una incidencia nueva entre consultas puede avisar; una ausencia temporal no repite un estado ya observado', () => {
  const s = new SeguimientoAvisosIncidencias(); s.actualizar([]);
  assert.equal(s.actualizar(leer([incidencia('SOLUCIONADA')])).length, 1);
  s.actualizar([]); assert.deepEqual(s.actualizar(leer([incidencia('SOLUCIONADA')])), []);
});
test('Datos inválidos o duplicados no se interpretan como ausencia de incidencias', () => {
  for (const datos of [null, {}, [incidencia(), incidencia()], [incidencia('OTRO')], [{ id: 0 }]]) assert.throws(() => leer(datos));
  const r = leer([incidencia('EN_ATENCION', 1, { responsableActual: null })])[0];
  assert.equal(r.responsableId, null); assert.equal(r.responsable, '');
});
test('El seguimiento consulta con Bearer la bandeja correspondiente a cada rol', async () => {
  for (const [rol, ruta] of [['administrador', '/incidencia'], ['seguridad', '/incidencia/gestion']]) {
    const { s, llamadas } = servicio(rol, () => of([incidencia()]));
    const [estado] = await s.consultar();
    assert.equal(estado.responsableId, 4);
    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0].url, API_BASE_URL + ruta);
    assert.equal(llamadas[0].opts.headers.get('Authorization'), 'Bearer token-controlado');
  }
});
test('Otras cuentas y la sesión sin Firebase no disparan peticiones', async () => {
  for (const rol of ['residente', 'mantenimiento']) {
    const { s, llamadas } = servicio(rol); await assert.rejects(s.consultar()); assert.equal(llamadas.length, 0);
  }
  firebase.currentUser = null; const { s, llamadas } = servicio(); await assert.rejects(s.consultar()); assert.equal(llamadas.length, 0);
});
test('Un GET que no responde termina a los 15 segundos y no bloquea el siguiente sondeo', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { s } = servicio('administrador', () => new Subject());
  const pendiente = assert.rejects(s.consultar(), e => e.name === 'TimeoutError');
  await esperar(); t.mock.timers.tick(15000); await pendiente;
});
test('El sondeo respeta 20 segundos y se pausa en segundo plano; volver a la pestaña consulta de inmediato', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let datos = [incidencia()], llamadas = 0;
  const p = pantalla(async () => { llamadas++; return leer(datos); }); p.c.ngOnChanges(); await esperar();
  assert.equal(llamadas, 1); assert.equal(p.c.avisos().length, 0);
  datos = [incidencia('EN_ATENCION')]; t.mock.timers.tick(20000); await esperar();
  assert.equal(llamadas, 2); assert.equal(p.c.avisos().length, 1);
  p.documento.visibilityState = 'hidden'; t.mock.timers.tick(60000); await esperar(); assert.equal(llamadas, 2);
  p.documento.visibilityState = 'visible'; for (const fn of p.listeners) fn(); await esperar(); assert.equal(llamadas, 3);
  p.c.ngOnDestroy(); t.mock.timers.tick(20000); await esperar(); assert.equal(llamadas, 3); assert.equal(p.listeners.size, 0);
});
test('Cerrar un aviso o todos no los vuelve a generar al consultar el mismo estado', async () => {
  let datos = [incidencia(), incidencia('ASIGNADA', 2)]; const { c } = pantalla(async () => leer(datos));
  await c.consultar(); datos = [incidencia('EN_ATENCION'), incidencia('SOLUCIONADA', 2)]; await c.consultar();
  assert.equal(c.avisos().length, 2); c.cerrar(c.avisos()[0].clave); await c.consultar(); assert.equal(c.avisos().length, 1);
  c.cerrarTodos(); await c.consultar(); assert.equal(c.avisos().length, 0);
});
test('La solución reemplaza al aviso de atención y el cierre retira el aviso que dejó de estar vigente', async () => {
  let estado = 'ASIGNADA'; const { c } = pantalla(async () => leer([incidencia(estado)]));
  await c.consultar(); estado = 'EN_ATENCION'; await c.consultar(); assert.equal(c.titulo(c.avisos()[0]), 'Atención iniciada');
  estado = 'SOLUCIONADA'; await c.consultar(); assert.equal(c.avisos().length, 1); assert.equal(c.titulo(c.avisos()[0]), 'Solución registrada');
  estado = 'CERRADA'; await c.consultar(); assert.equal(c.avisos().length, 0);
});
test('Un cambio de responsable no deja un aviso con el nombre del responsable anterior', async () => {
  let datos = [incidencia()]; const { c } = pantalla(async () => leer(datos)); await c.consultar();
  datos = [incidencia('EN_ATENCION')]; await c.consultar();
  datos = [incidencia('EN_ATENCION', 1, { responsableActual: { id: 5, nombres: 'Luis', apellidos: 'Ruiz' } })]; await c.consultar();
  assert.equal(c.avisos().length, 1); assert.equal(c.avisos()[0].responsable, 'Luis Ruiz');
});
test('No hay consultas superpuestas y una respuesta tras abandonar la pantalla no crea avisos', async () => {
  const d = diferido(); let llamadas = 0;
  const { c } = pantalla(() => { llamadas++; return d.promise; });
  const carga = c.consultar(); await c.consultar(); assert.equal(llamadas, 1);
  c.ngOnDestroy(); d.resolve(leer([incidencia('SOLUCIONADA')])); await carga; assert.deepEqual(c.avisos(), []);
});
test('Cambiar de administrador reinicia la referencia y descarta una respuesta del usuario anterior', async () => {
  const viejo = diferido(); let n = 0;
  const p = pantalla(() => ++n === 1 ? viejo.promise : Promise.resolve(leer([incidencia('EN_ATENCION')])));
  const pendiente = p.c.consultar(); p.usuario.set(perfil('2')); p.c.perfilId = '2'; p.c.ngOnChanges(); await esperar();
  viejo.resolve(leer([incidencia('SOLUCIONADA')])); await pendiente; assert.deepEqual(p.c.avisos(), []);
});
test('Cambiar a un rol sin permiso limpia los avisos y detiene el sondeo', async () => {
  let datos = [incidencia()], llamadas = 0;
  const p = pantalla(async () => { llamadas++; return leer(datos); }); await p.c.consultar();
  datos = [incidencia('EN_ATENCION')]; await p.c.consultar(); assert.equal(p.c.avisos().length, 1);
  p.usuario.set(perfil('1', 'residente')); await p.c.consultar(); assert.equal(llamadas, 2); assert.deepEqual(p.c.avisos(), []);
});
test('Un fallo conserva la referencia anterior y recuperar la consulta permite detectar el cambio', async () => {
  let datos = [incidencia()], falla = false;
  const { c } = pantalla(async () => { if (falla) throw new HttpErrorResponse({ status: 500 }); return leer(datos); });
  await c.consultar(); falla = true; await c.consultar(); assert.ok(c.error()); assert.equal(c.avisos().length, 0);
  falla = false; datos = [incidencia('SOLUCIONADA')]; await c.consultar(); assert.equal(c.error(), ''); assert.equal(c.avisos().length, 1);
});
test('Un conjunto grande conserva los avisos y permite desplegar más de tres sin descartar registros', async () => {
  let datos = Array.from({ length: 5 }, (_, i) => incidencia('ASIGNADA', i + 1));
  const { c } = pantalla(async () => leer(datos)); await c.consultar(); datos = datos.map(d => incidencia('EN_ATENCION', d.id)); await c.consultar();
  assert.equal(c.avisos().length, 5); assert.equal(c.visibles().length, 3); c.mostrarTodos.set(true); assert.equal(c.visibles().length, 5);
  assert.ok(c.anuncio().includes('Atención iniciada'));
});
test('La aplicación usa la cuenta reactiva para delimitar el seguimiento global', () => {
  const usuario = signal(perfil());
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario } }]); cerrar.push(() => injector.destroy());
  const app = runInInjectionContext(injector, () => new AppComponent()); assert.equal(app.usuario().rol, 'administrador');
  usuario.set(null); assert.equal(app.usuario(), null);
});

test('Ver incidencia recupera el detalle antes de navegar y actualiza la vista aunque la ruta ya esté abierta', async () => {
  let datos = [incidencia()];
  const p = pantalla(async () => leer(datos), perfil(), { cache: [{ id: '1', estadoCodigo: 'ASIGNADA' }, { id: '2', estadoCodigo: 'REPORTADA' }], navegacion: false });
  await p.c.consultar(); datos = [incidencia('EN_ATENCION')]; await p.c.consultar();
  await p.c.abrir(p.c.avisos()[0]);
  assert.equal(p.cache()[0].estadoCodigo, 'EN_ATENCION'); assert.equal(p.cache()[1].estadoCodigo, 'REPORTADA');
  assert.deepEqual(p.navegaciones, [['/administrador/incidencias/detalle', 1]]); assert.equal(p.c.avisos().length, 0);
});
test('Portería recibe cambios y abre el detalle desde su propia bandeja', async () => {
  let estado = 'ASIGNADA';
  const p = pantalla(async () => leer([incidencia(estado)]), perfil('4', 'seguridad'), {
    detalle: async () => assert.fail('Portería debe cargar el detalle desde su bandeja'),
  });
  await p.c.consultar();
  estado = 'EN_ATENCION';
  await p.c.consultar();
  assert.equal(p.c.panelAbierto(), true);
  assert.equal(p.c.avisos()[0].responsable, 'Ana Pérez');
  estado = 'SOLUCIONADA';
  await p.c.consultar();
  assert.equal(p.c.titulo(p.c.avisos()[0]), 'Solución registrada');
  await p.c.abrir(p.c.avisos()[0]);
  assert.deepEqual(p.navegaciones, [['/seguridad/incidencias/detalle', 1]]);
  assert.deepEqual(p.cache(), []);
  assert.equal(p.c.panelAbierto(), false);
});
test('Una incidencia nueva se incorpora al detalle; un fallo no descarta el aviso ni navega', async () => {
  let datos = []; let falla = true;
  const p = pantalla(async () => leer(datos), perfil(), { detalle: async id => { if (falla) throw new Error('sin conexión'); return { id, estadoCodigo: 'SOLUCIONADA' }; } });
  await p.c.consultar(); datos = [incidencia('SOLUCIONADA', 3)]; await p.c.consultar(); const aviso = p.c.avisos()[0];
  await p.c.abrir(aviso); assert.equal(p.c.errorDetalle(), aviso.clave); assert.equal(p.c.avisos().length, 1); assert.deepEqual(p.navegaciones, []);
  falla = false; await p.c.abrir(aviso); assert.equal(p.cache()[0].id, '3'); assert.equal(p.c.avisos().length, 0);
});
test('Abrir un detalle no realiza peticiones duplicadas ni actualiza la caché después de cerrar sesión', async () => {
  const d = diferido(); let datos = [incidencia()], peticiones = 0;
  const p = pantalla(async () => leer(datos), perfil(), { detalle: async () => { peticiones++; return d.promise; } });
  await p.c.consultar(); datos = [incidencia('EN_ATENCION')]; await p.c.consultar(); const aviso = p.c.avisos()[0];
  const carga = p.c.abrir(aviso); await p.c.abrir(aviso); assert.equal(peticiones, 1);
  p.usuario.set(null); p.c.ngOnDestroy(); d.resolve({ id: '1', estadoCodigo: 'EN_ATENCION' }); await carga;
  assert.deepEqual(p.cache(), []); assert.deepEqual(p.navegaciones, []);
});
test('La lectura del detalle exige el mismo ID y una fecha de reporte real antes de mapearlo', async () => {
  let respuesta = { ...incidencia('EN_ATENCION'), fechaReporte: '2026-12-14T10:00:00' };
  const llamadas = [];
  const injector = createEnvironmentInjector([{ provide: HttpClient, useValue: { get: url => { llamadas.push(url); return of(respuesta); } } }]); cerrar.push(() => injector.destroy());
  const s = runInInjectionContext(injector, () => new IncidenciasAdminService());
  s.cabeceras = async () => new (qa('@angular/common/http').HttpHeaders)();
  assert.equal((await s.consultarDetalle('1')).estadoCodigo, 'EN_ATENCION'); assert.equal(llamadas[0], API_BASE_URL + '/incidencia/1');
  respuesta = { ...respuesta, id: 2 }; await assert.rejects(s.consultarDetalle('1'));
  respuesta = { ...respuesta, id: 1, fechaReporte: null }; await assert.rejects(s.consultarDetalle('1'));
  await assert.rejects(s.consultarDetalle('../otro'));
});

const { AvisosAlertasInternasUiService } = load('core/services/avisos-alertas-internas-ui.service');
const { AvisosAlertasInternasComponent } = load('shared/avisos-alertas-internas/avisos-alertas-internas.component');
const { leerAvisosAlertasInternas, SeguimientoAlertasInternas } = load('shared/alertas/seguimiento-alertas-internas');
const alerta = (estado = 'EMITIDA', id = 1) => ({ id, estado: { codigo: estado }, tipoAlerta: { nombre: 'Filtración' }, ubicacion: 'Torre 1', descripcion: 'Revisar tubería', residente: { nombres: 'Rosa' } });
const leerAlertas = datos => leerAvisosAlertasInternas(datos);
function pantallaInterna(consultar = async () => [], cuenta = perfil('1', 'seguridad'), navegar = async () => true) {
  const usuario = signal(cuenta), listeners = new Set(), navegaciones = [];
  const documento = { visibilityState: 'visible', addEventListener: (_, cb) => listeners.add(cb), removeEventListener: (_, cb) => listeners.delete(cb) };
  const injector = createEnvironmentInjector([PanelAvisosService, AvisosAlertasInternasUiService, SeguimientoIncidenciasUiService,
    { provide: AuthService, useValue: { usuario } }, { provide: AvisosAlertasInternasService, useValue: { consultar } },
    { provide: DOCUMENT, useValue: documento }, { provide: Router, useValue: { url: '/otra', navigate: async (...args) => { navegaciones.push(args); return navegar(); } } }]);
  const c = runInInjectionContext(injector, () => new AvisosAlertasInternasComponent());
  c.perfilId = cuenta?.id ?? '1'; c.perfilRol = cuenta?.rol ?? 'seguridad';
  const ui = injector.get(AvisosAlertasInternasUiService), tecnico = injector.get(SeguimientoIncidenciasUiService);
  cerrar.push(() => { c.ngOnDestroy(); injector.destroy(); });
  return { c, usuario, documento, listeners, ui, tecnico, navegaciones };
}
test('Alertas internas: solo las EMITIDAS no observadas avisan, incluidas las pendientes del primer ingreso', () => {
  const s = new SeguimientoAlertasInternas();
  assert.equal(s.actualizar(leerAlertas([alerta(), alerta('RECIBIDA', 2), alerta('ATENDIDA', 3)])).length, 1);
  assert.equal(s.actualizar(leerAlertas([alerta()])).length, 0);
  s.actualizar([]); assert.equal(s.actualizar(leerAlertas([alerta()])).length, 0);
  assert.equal(s.actualizar(leerAlertas([alerta('EMITIDA', 4)])).length, 1);
});
test('Alertas internas: respuestas mal formadas no se convierten en una bandeja vacía', () => {
  for (const datos of [null, {}, [alerta(), alerta()], [alerta('OTRA')], [{ ...alerta(), ubicacion: '' }], [{ ...alerta(), descripcion: {} }]]) assert.throws(() => leerAlertas(datos));
  assert.equal(leerAlertas([{ ...alerta(), residente: null, descripcion: null }])[0].residente, '');
});
test('Alertas internas: portería y administrador consultan GET con Bearer; los demás roles no consultan', async () => {
  for (const rol of ['seguridad', 'administrador', 'residente', 'mantenimiento']) {
    const llamadas = [];
    const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario: signal(perfil('1', rol)) } },
      { provide: HttpClient, useValue: { get: (url, opts) => { llamadas.push({ url, opts }); return of([alerta()]); } } }]);
    cerrar.push(() => injector.destroy());
    const s = runInInjectionContext(injector, () => new AvisosAlertasInternasService());
    if (['seguridad', 'administrador'].includes(rol)) {
      assert.equal((await s.consultar()).length, 1); assert.equal(llamadas[0].url, API_BASE_URL + '/alerta-interna/bandeja');
      assert.equal(llamadas[0].opts.headers.get('Authorization'), 'Bearer token-controlado');
    } else { await assert.rejects(s.consultar()); assert.equal(llamadas.length, 0); }
  }
});
test('Alertas internas: un token tardío de otra sesión no dispara el GET y un GET bloqueado tiene timeout', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const token = diferido(), usuario = signal(perfil('1', 'seguridad')); let llamadas = 0;
  firebase.currentUser = { uid: 'antes', getIdToken: () => token.promise };
  const injector = createEnvironmentInjector([{ provide: AuthService, useValue: { usuario } },
    { provide: HttpClient, useValue: { get: () => { llamadas++; return new Subject(); } } }]); cerrar.push(() => injector.destroy());
  const s = runInInjectionContext(injector, () => new AvisosAlertasInternasService());
  const tardio = assert.rejects(s.consultar()); usuario.set(perfil('2', 'seguridad')); token.resolve('anterior'); await tardio; assert.equal(llamadas, 0);
  firebase.currentUser = { uid: 'actual', getIdToken: async () => 'token-controlado' };
  const pendiente = assert.rejects(s.consultar(), e => e.name === 'TimeoutError'); await esperar(); t.mock.timers.tick(15000); await pendiente;
});
test('Alertas internas: cerrar el popup no confirma recepción ni repite el aviso; una nueva alerta vuelve a abrirlo', async () => {
  let datos = [alerta(), alerta('ATENDIDA', 2)]; const p = pantallaInterna(async () => leerAlertas(datos));
  await p.c.consultar(); assert.equal(p.ui.abierto(), true); assert.equal(p.ui.total(), 1); assert.equal(p.ui.pendientes(), 1);
  p.c.cerrar(); await p.c.consultar(); assert.equal(p.ui.abierto(), false); assert.equal(p.ui.pendientes(), 1);
  datos = [alerta('RECIBIDA'), alerta('EMITIDA', 3)]; await p.c.consultar(); assert.equal(p.ui.abierto(), true); assert.equal(p.ui.total(), 2); assert.equal(p.ui.pendientes(), 1);
  datos = [alerta('ATENDIDA'), alerta('ATENDIDA', 3)]; await p.c.consultar(); assert.equal(p.ui.total(), 0); assert.deepEqual(p.c.alertas(), []);
});
test('Alertas internas: sondeo de 20 segundos, pausa oculta, reconsulta al volver y limpieza al salir', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] }); let llamadas = 0;
  const p = pantallaInterna(async () => { llamadas++; return leerAlertas([alerta()]); }); p.c.ngOnChanges(); await esperar();
  assert.equal(llamadas, 1); t.mock.timers.tick(20000); await esperar(); assert.equal(llamadas, 2);
  p.documento.visibilityState = 'hidden'; t.mock.timers.tick(40000); await esperar(); assert.equal(llamadas, 2);
  p.documento.visibilityState = 'visible'; for (const f of p.listeners) f(); await esperar(); assert.equal(llamadas, 3);
  p.c.ngOnDestroy(); t.mock.timers.tick(20000); await esperar(); assert.equal(llamadas, 3); assert.equal(p.listeners.size, 0);
});
test('Alertas internas: evita solapamiento y descarta respuestas de una cuenta anterior', async () => {
  const d = diferido(); let llamadas = 0;
  const p = pantallaInterna(() => { llamadas++; return d.promise; }); const carga = p.c.consultar(); await p.c.consultar(); assert.equal(llamadas, 1);
  p.usuario.set(null); p.c.ngOnDestroy(); d.resolve(leerAlertas([alerta()])); await carga;
  assert.equal(p.ui.total(), null); assert.deepEqual(p.c.alertas(), []); assert.equal(p.ui.abierto(), false);
});
test('Alertas internas: el error conserva datos y recuperar la consulta detecta pendientes sin fingir una lista vacía', async () => {
  let datos = [alerta('RECIBIDA')], falla = false;
  const p = pantallaInterna(async () => { if (falla) throw Error(); return leerAlertas(datos); });
  await p.c.consultar(); falla = true; await p.c.consultar(); assert.equal(p.ui.error(), true); assert.equal(p.c.alertas().length, 1);
  falla = false; datos = [alerta('EMITIDA', 2)]; await p.c.consultar(); assert.equal(p.ui.error(), false); assert.equal(p.ui.abierto(), true);
});
test('Los paneles no se superponen: una alerta pendiente tiene prioridad sobre avisos técnicos automáticos', async () => {
  const p = pantallaInterna(async () => leerAlertas([alerta()]));
  p.tecnico.abrir(); assert.equal(p.tecnico.abierto(), true); await p.c.consultar(); assert.equal(p.tecnico.abierto(), false); assert.equal(p.ui.abierto(), true);
  p.tecnico.abrir(true); assert.equal(p.ui.abierto(), true); p.tecnico.alternar(); assert.equal(p.ui.abierto(), false); assert.equal(p.tecnico.abierto(), true);
});
test('Ver alerta abre la bandeja del rol y solicita refrescar aun si la pantalla ya estaba abierta', async () => {
  for (const rol of ['seguridad', 'administrador']) {
    const p = pantallaInterna(async () => leerAlertas([alerta()]), perfil('1', rol)); let refrescos = 0;
    const s = p.ui.actualizarBandeja.subscribe(() => refrescos++); cerrar.push(() => s.unsubscribe());
    await p.c.consultar(); await p.c.abrir(p.c.alertas()[0]);
    assert.deepEqual(p.navegaciones[0], [[rol === 'seguridad' ? '/seguridad/alertas' : '/administrador/alertas/internas'], { queryParams: { id: 1 } }]);
    assert.equal(refrescos, 1); assert.equal(p.ui.abierto(), false);
  }
  const p = pantallaInterna(async () => leerAlertas([alerta()]), perfil('1', 'seguridad'), async () => false);
  await p.c.consultar(); await p.c.abrir(p.c.alertas()[0]); assert.equal(p.c.errorDetalle(), true); assert.equal(p.ui.abierto(), true);
});
test('La bandeja retira el detalle anterior al abrir otro ID y recupera un refresco solicitado durante una carga', async () => {
  const { BandejaAlertasComponent } = load('features/alertas-internas/bandeja-alertas.component');
  const { AlertasInternasService } = load('core/services/alertas-internas.service');
  const { ActivatedRoute } = qa('@angular/router'); const { BehaviorSubject } = qa('rxjs');
  const d = diferido(); let id = 1, consultas = 0, escrituras = 0;
  const mapa = () => ({ get: () => String(id) }), parametros = new BehaviorSubject(mapa());
  const injector = createEnvironmentInjector([PanelAvisosService, AvisosAlertasInternasUiService,
    { provide: AuthService, useValue: { usuario: signal(perfil('1', 'administrador')) } },
    { provide: AlertasInternasService, useValue: { obtenerBandeja: async () => ++consultas === 1 ? d.promise : [alerta('EMITIDA', 2)], confirmarRecepcion: () => escrituras++ } },
    { provide: ActivatedRoute, useValue: { queryParamMap: parametros.asObservable(), snapshot: { queryParamMap: { get: () => String(id) } } } },
    { provide: Router, useValue: {} }]); cerrar.push(() => { if (!injector.destroyed) injector.destroy(); });
  const c = runInInjectionContext(injector, () => new BandejaAlertasComponent()); c.ngOnInit(); c.alertaSeleccionada.set(alerta());
  id = 2; parametros.next(mapa()); assert.equal(c.alertaSeleccionada(), null);
  const ui = injector.get(AvisosAlertasInternasUiService); ui.actualizarBandeja.next();
  d.resolve([alerta()]); await esperar(); assert.equal(consultas, 2); assert.equal(c.alertaSeleccionada().id, 2);
  await c.avanzarFlujo(c.alertaSeleccionada()); assert.equal(escrituras, 0);
  injector.destroy(); ui.actualizarBandeja.next(); assert.equal(consultas, 2);
});
