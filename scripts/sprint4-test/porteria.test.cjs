const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const qa = createRequire(join(process.env.SPRINT4_PORTERIA_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { createEnvironmentInjector, runInInjectionContext } = qa('@angular/core');
const { HttpClient, HttpErrorResponse } = qa('@angular/common/http');
const { of, throwError } = qa('rxjs');
const load = p => qa('./compiled/app/' + p + '.js');
const authControlado = { currentUser: { getIdToken: async () => 'token-de-prueba' } };
const Module = require('node:module');
const original = Module._load;
let VisitasPorteriaService, mensajeErrorPorteria, VisitasService, AuthService, ValidarVisitaComponent;
try {
  Module._load = function (name, ...args) {
    return name === './firebase.config' ? { auth: authControlado } : original.call(this, name, ...args);
  };
  ({ VisitasPorteriaService, mensajeErrorPorteria } = load('core/services/visitas-porteria.service'));
  ({ VisitasService } = load('core/services/visitas.service'));
  ({ AuthService } = load('core/services/auth.service'));
  ({ ValidarVisitaComponent } = load('features/seguridad/visitas/validar-visita.component'));
} finally { Module._load = original; }
const { prepararConsultaPorteria } = load('shared/visitas/consulta-porteria');
const { adaptarResultadoAcceso } = load('shared/visitas/adaptadores-porteria');
const { ResultadoAccesoComponent } = load('shared/visitas/resultado-acceso.component');
const { resolverNavegacionPorRol, NAV_ITEMS } = load('core/data/navigation.data');
const { API_BASE_URL } = load('core/config/api.config');
const { VisitasAdminComponent } = load('features/administrador/visitas/visitas-admin.component');
const { MovimientoVisitaComponent } = load('features/seguridad/visitas/movimiento-visita.component');
const { eventoDeVisita, ingresosActivos, observacionMovimiento } = load('shared/visitas/movimientos-porteria');
const disposables = [];
afterEach(() => {
  for (const dispose of disposables.splice(0)) dispose();
  authControlado.currentUser = { getIdToken: async () => 'token-de-prueba' };
});
const diferido = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const respuesta = (cambios = {}) => ({ autorizado: true, resultado: 'PERMITIDO', mensaje: 'Autorización vigente. Puede registrar el ingreso.',
  visitaId: 7, nombreVisitante: 'Visitante controlado', documentoVisitante: '01234567',
  vigenteDesde: '2026-12-11T14:00:00', vigenteHasta: '2026-12-11T14:30:00', ...cambios });
const visita = (id = 7, documentoVisitante = '01234567') => ({ id, codigo: `VIS-FIXTURE-${id}`, documentoVisitante,
  nombreVisitante: 'Visitante controlado', vigenteDesde: '2026-12-11T14:00:00', vigenteHasta: '2026-12-11T14:30:00' });

test('Administración consulta visitas con su sesión y distingue el ingreso activo de la visita finalizada', async () => {
  const llamadas = [];
  const rows = ['INGRESADA', 'FINALIZADA', 'PREAUTORIZADA'].map((codigo, i) => ({
    ...visita(i + 1), codigoAcceso: 'CODIGO-DE-PRUEBA', nombreVisitante: 'Álvaro',
    estadoVisita: { codigo }, unidad: { id: 4, numero: '301' },
  }));
  let rol = 'seguridad';
  let respuestaApi = of(rows);
  const injector = createEnvironmentInjector([
    VisitasService,
    { provide: AuthService, useValue: { usuario: () => ({ rol }) } },
    { provide: HttpClient, useValue: { get: (...args) => { llamadas.push(args); return respuestaApi; } } },
  ]);
  disposables.push(() => injector.destroy());
  const s = injector.get(VisitasService);
  await assert.rejects(s.obtenerVisitasAdministracion(), { status: 403 });
  assert.equal(llamadas.length, 0);
  rol = 'administrador';
  s.ahoraLimaIso = () => '2026-12-12T13:00:00';
  const c = runInInjectionContext(injector, () => new VisitasAdminComponent());
  await c.cargar();
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0][0], `${API_BASE_URL}/visita`);
  assert.equal(llamadas[0][1].headers.get('Authorization'), 'Bearer token-de-prueba');
  assert.deepEqual(c.visibles().map(v => v.etiqueta), ['Vencida', 'Finalizada', 'En el edificio']);
  assert.doesNotMatch(JSON.stringify(c.visibles()), /CODIGO-DE-PRUEBA|01234567/);
  c.busqueda.set('alvaro');
  c.filtroEstado.set('EN_EDIFICIO');
  assert.deepEqual(c.visibles().map(v => v.id), [1]);
  respuestaApi = throwError(() => new HttpErrorResponse({ status: 403 }));
  await c.cargar();
  assert.deepEqual(c.visibles(), []);
  assert.match(c.error(), /autorización/);
});

function servicio(opciones = {}) {
  const llamadas = [];
  const sesion = { inicializacion: Promise.resolve(), autenticado: () => true, usuario: () => ({ rol: 'seguridad' }), ...opciones.sesion };
  const http = {
    get: (...args) => { llamadas.push(['GET', ...args]); return opciones.get?.(...args) ?? of([visita()]); },
    post: (...args) => { llamadas.push(['POST', ...args]); return opciones.post?.(...args) ?? of(respuesta()); },
  };
  const injector = createEnvironmentInjector([{ provide: HttpClient, useValue: http }, { provide: AuthService, useValue: sesion }]);
  disposables.push(() => injector.destroy());
  return { s: runInInjectionContext(injector, () => new VisitasPorteriaService()), llamadas };
}
function pantalla(opciones = {}) {
  const llamadas = [];
  let hora = '2026-12-11T14:05:00';
  const service = {
    obtenerEsperadasHoy: async () => [visita()],
    obtenerIngresosActivos: async () => [],
    validarAcceso: async q => { llamadas.push(q); return adaptarResultadoAcceso(respuesta()); },
    ...opciones,
  };
  const injector = createEnvironmentInjector([
    { provide: VisitasPorteriaService, useValue: service },
    { provide: VisitasService, useValue: { ahoraLimaIso: () => hora } },
  ]);
  const c = runInInjectionContext(injector, () => new ValidarVisitaComponent());
  disposables.push(() => { c.ngOnDestroy(); injector.destroy(); });
  return { c, llamadas, hora: h => { hora = h; } };
}

test('PMS-331: conserva los ceros del DNI y normaliza código y lectura QR', () => {
  assert.deepEqual(prepararConsultaPorteria('DNI', '01234567'), { tipoIdentificador: 'DNI', identificador: '01234567' });
  assert.equal(prepararConsultaPorteria('CODIGO', ' vis-ab12-cd34 ').identificador, 'VIS-AB12-CD34');
  assert.equal(prepararConsultaPorteria('QR', 'VIS-AB12-CD34').tipoIdentificador, 'QR');
  for (const dni of ['', '1234567', '123456789', '01234A67', '１２３４５６７８']) assert.throws(() => prepararConsultaPorteria('DNI', dni));
  for (const qr of ['', 'https://sitio/qr', '{"codigo":"VIS-AB12-CD34"}', '<script>', 'A'.repeat(65)]) assert.throws(() => prepararConsultaPorteria('QR', qr));
});
test('PMS-331: rechaza IDs inválidos y tipos no publicados', () => {
  for (const id of ['0', '-1', '1e3', '7.5', '9007199254740992']) assert.throws(() => prepararConsultaPorteria('VISITA_ID', id));
  assert.throws(() => prepararConsultaPorteria('OTRO', '7'));
});
test('PMS-331: consulta la lista con Bearer y usa el endpoint exacto de validación', async () => {
  const { s, llamadas } = servicio();
  await s.obtenerEsperadasHoy(); await s.validarAcceso({ tipoIdentificador: 'DNI', identificador: '01234567' });
  assert.equal(llamadas[0][1], `${API_BASE_URL}/visita/esperadas-hoy`);
  assert.equal(llamadas[0][2].headers.get('Authorization'), 'Bearer token-de-prueba');
  assert.equal(llamadas[1][1], `${API_BASE_URL}/visita/validar-acceso`);
  assert.deepEqual(llamadas[1][2], { tipoIdentificador: 'DNI', identificador: '01234567' });
  assert.equal(llamadas[1][3].headers.get('Authorization'), 'Bearer token-de-prueba');
  assert.equal(llamadas.filter(x => /registrar-ingreso|registrar-salida/.test(x[1])).length, 0);
});
test('PMS-331: bloquea llamadas sin sesión o con otro rol', async () => {
  for (const sesion of [{ autenticado: () => false }, { usuario: () => ({ rol: 'residente' }) }, { usuario: () => ({ rol: 'administrador' }) }]) {
    const { s, llamadas } = servicio({ sesion });
    await assert.rejects(s.obtenerEsperadasHoy(), e => [401, 403].includes(e.status));
    await assert.rejects(s.validarAcceso({ tipoIdentificador: 'CODIGO', identificador: 'VIS-AB12-CD34' }));
    assert.equal(llamadas.length, 0);
  }
});
test('PMS-331: una lista inválida o duplicada no se presenta como vacía', async () => {
  for (const datos of [null, {}, [visita(0)], [{ id: 7 }], [visita(), visita()]]) {
    const { s } = servicio({ get: () => of(datos) });
    await assert.rejects(s.obtenerEsperadasHoy());
  }
  assert.deepEqual(await servicio({ get: () => of([]) }).s.obtenerEsperadasHoy(), []);
});
test('PMS-332: rechaza permiso incoherente, de otro DNI o de otra visita', async () => {
  for (const datos of [respuesta({ autorizado: 'true' }), respuesta({ resultado: 'RECHAZADO' }), respuesta({ vigenteHasta: null }), respuesta({ documentoVisitante: '99999999' })]) {
    const { s } = servicio({ post: () => of(datos) });
    await assert.rejects(s.validarAcceso({ tipoIdentificador: 'DNI', identificador: '01234567' }));
  }
  await assert.rejects(servicio().s.validarAcceso({ tipoIdentificador: 'VISITA_ID', identificador: '8' }));
});
test('PMS-332: conserva rechazo explícito y el motivo del servidor', async () => {
  const datos = { autorizado: false, resultado: 'RECHAZADO', mensaje: 'Código revocado' };
  const r = await servicio({ post: () => of(datos) }).s.validarAcceso({ tipoIdentificador: 'QR', identificador: 'VIS-AB12-CD34' });
  assert.equal(r.permitido, false); assert.equal(r.mensajeServidor, 'Código revocado'); assert.equal(r.visitaId, 0);
});
test('PMS-331: no reintenta automáticamente un POST fallido ni muestra trazas o HTML', async () => {
  const { s, llamadas } = servicio({ post: () => throwError(() => new HttpErrorResponse({ status: 500, error: { trace: 'traza privada' } })) });
  await assert.rejects(s.validarAcceso({ tipoIdentificador: 'CODIGO', identificador: 'VIS-AB12-CD34' }));
  assert.equal(llamadas.length, 1);
  for (const status of [0, 401, 403, 400, 500]) {
    const mensaje = mensajeErrorPorteria(new HttpErrorResponse({ status, error: '<html>traza privada</html>' }), 'No se pudo validar');
    assert.doesNotMatch(mensaje, /html|traza privada/);
  }
});
test('PMS-331: consulta inicial solo lee visitas; errores de lista permiten validar un código', async () => {
  const { c, llamadas } = pantalla({ obtenerEsperadasHoy: async () => { throw new HttpErrorResponse({ status: 500 }); } });
  c.ngOnInit(); await new Promise(setImmediate);
  assert.equal(llamadas.length, 0); assert.ok(c.errorLista()); assert.deepEqual(c.visitas(), []);
  c.editarIdentificador('VIS-AB12-CD34'); await c.validar();
  assert.equal(llamadas.length, 1); assert.equal(c.resultado().permitido, true);
});
test('PMS-332: permiso explícito muestra resultado, editar o cambiar tipo lo retira', async () => {
  const { c } = pantalla(); c.editarIdentificador('VIS-AB12-CD34'); await c.validar();
  assert.equal(c.resultado().permitido, true);
  c.editarIdentificador('OTRO'); assert.equal(c.resultado(), null);
  await c.validar(); c.cambiarTipo('DNI'); assert.equal(c.resultado(), null); assert.equal(c.identificador(), '');
  c.editarIdentificador('0123456789'); assert.equal(c.identificador(), '01234567');
});
test('PMS-331: campos inválidos no generan una decisión remota', async () => {
  const { c, llamadas } = pantalla();
  await c.validar(); c.cambiarTipo('DNI'); c.editarIdentificador('012'); await c.validar();
  assert.equal(llamadas.length, 0); assert.ok(c.errorValidacion()); assert.equal(c.resultado(), null);
});
test('PMS-331: lista filtra DNI y desambigua con el ID de una autorización visible', async () => {
  const { c, llamadas } = pantalla({ obtenerEsperadasHoy: async () => [visita(), visita(8), visita(9, '99999999')] });
  await c.cargarVisitas(); c.cambiarTipo('DNI'); c.editarIdentificador('01234567');
  assert.deepEqual(c.visitasMostradas().map(v => v.id), [7, 8]);
  await c.validarVisita(9); assert.equal(llamadas.length, 0);
  await c.validarVisita(7); assert.deepEqual(llamadas[0], { tipoIdentificador: 'VISITA_ID', identificador: '7' });
});
test('PMS-332: una nueva validación borra el permiso previo y bloquea el doble envío', async () => {
  const pendiente = diferido(); let solicitudes = 0;
  const { c } = pantalla({ validarAcceso: async () => { solicitudes++; return solicitudes === 1 ? adaptarResultadoAcceso(respuesta()) : pendiente.promise; } });
  c.editarIdentificador('VIS-AB12-CD34'); await c.validar();
  const consulta = c.validar(); assert.equal(c.resultado(), null); assert.equal(c.validando(), true);
  await c.validar(); assert.equal(solicitudes, 2);
  pendiente.resolve(adaptarResultadoAcceso({ autorizado: false, resultado: 'RECHAZADO', mensaje: 'Código vencido' })); await consulta;
  assert.equal(c.resultado().permitido, false); assert.equal(c.validando(), false);
});
test('PMS-332: errores HTTP no conservan un permiso anterior', async () => {
  let falla = false;
  const { c } = pantalla({ validarAcceso: async () => {
    if (falla) throw new HttpErrorResponse({ status: 500 });
    return adaptarResultadoAcceso(respuesta());
  } });
  c.editarIdentificador('VIS-AB12-CD34'); await c.validar(); falla = true; await c.validar();
  assert.equal(c.resultado(), null); assert.ok(c.errorValidacion());
});
test('PMS-332: editar, recargar la lista o destruir descarta respuestas atrasadas', async () => {
  for (const cancelar of [c => c.editarIdentificador('OTRO'), c => c.cambiarTipo('DNI'), c => c.cargarVisitas(), c => c.ngOnDestroy()]) {
    const pendiente = diferido(); const { c } = pantalla({ validarAcceso: () => pendiente.promise });
    c.editarIdentificador('VIS-AB12-CD34'); const consulta = c.validar(); await cancelar(c);
    pendiente.resolve(adaptarResultadoAcceso(respuesta())); await consulta;
    assert.equal(c.resultado(), null);
  }
});
test('PMS-332: el permiso no se mantiene al vencer o fuera de la ventana local', async () => {
  const { c, hora } = pantalla(); c.editarIdentificador('VIS-AB12-CD34'); await c.validar();
  hora('2026-12-11T14:30:00'); c.revisarVigencia(); assert.equal(c.resultado(), null); assert.ok(c.avisoVigencia());
  hora('2026-12-11T13:59:59'); await c.validar(); assert.equal(c.resultado(), null);
});
test('PMS-332: la pantalla sin integración de ingreso no emite eventos de registro', () => {
  const c = new ResultadoAccesoComponent(); c.resultado = adaptarResultadoAcceso(respuesta()); c.mostrarRegistro = false;
  let eventos = 0; c.registrarIngreso.subscribe(() => eventos++); c.solicitarIngreso();
  assert.equal(c.permitido, true); assert.equal(eventos, 0);
});
test('PMS-331: navegación de seguridad abre portería y conserva Mis visitas del residente', () => {
  assert.equal(resolverNavegacionPorRol(NAV_ITEMS, 'seguridad').find(i => i.label === 'Control de visitas').route, '/seguridad/visitas');
  assert.equal(resolverNavegacionPorRol(NAV_ITEMS, 'residente').find(i => i.label === 'Visitas').route, '/modulo/visitas');
});

const evento = (cambios = {}) => ({ id: 41, visita: { id: 7, nombreVisitante: 'Visitante controlado', documentoVisitante: '01234567' },
  fechaIngreso: '2026-12-11T14:06:12', fechaSalida: null, ...cambios });
function movimiento(opciones = {}) {
  const llamadas = [];
  let guardado = null;
  let hora = '2026-12-11T14:05:00';
  const service = {
    obtenerEventoVisita: async id => { llamadas.push(['consulta', id]); return guardado; },
    obtenerEvento: async (id, visitaId) => { llamadas.push(['evento', id, visitaId]); return guardado; },
    registrarIngreso: async (id, obs) => { llamadas.push(['ingreso', id, obs]); guardado = eventoDeVisita([evento()], id); },
    registrarSalida: async (id, obs) => { llamadas.push(['salida', id, obs]); guardado = eventoDeVisita([evento({ fechaSalida: '2026-12-11T14:15:49' })], id); },
    ...opciones,
  };
  const injector = createEnvironmentInjector([
    { provide: VisitasPorteriaService, useValue: service },
    { provide: VisitasService, useValue: { ahoraLimaIso: () => hora } },
  ]);
  const c = runInInjectionContext(injector, () => new MovimientoVisitaComponent());
  c.visitaId = 7; c.permiso = adaptarResultadoAcceso(respuesta());
  disposables.push(() => { c.ngOnDestroy(); injector.destroy(); });
  return { c, llamadas, guardar: e => { guardado = e; }, hora: h => { hora = h; } };
}

test('PMS-338: una consulta vacía confirma ausencia; una respuesta inválida no la simula', () => {
  assert.equal(eventoDeVisita([], 7), null);
  assert.equal(eventoDeVisita([evento({ visita: { id: 8 } })], 7), null);
  for (const datos of [null, {}, [evento(), evento()], [evento({ fechaIngreso: null })], [evento({ fechaSalida: '2026-12-11T13:00:00' })]]) {
    assert.throws(() => eventoDeVisita(datos, 7));
  }
  assert.throws(() => eventoDeVisita([evento(), evento({ id: 42 })], 7));
});
test('PMS-337: los ingresos activos incluyen visitas de días anteriores y excluyen los completados', () => {
  const datos = [evento({ fechaIngreso: '2026-12-09T12:00:00', visita: { id: 7, vigenteHasta: '2026-12-09T13:00:00', documentoVisitante: '01234567' } }),
    evento({ id: 42, visita: { id: 8 }, fechaSalida: '2026-12-11T14:10:00' })];
  const activos = ingresosActivos(datos);
  assert.equal(activos.length, 1); assert.equal(activos[0].evento.id, 41);
  assert.equal(activos[0].documentoVisitante, '01234567');
  assert.throws(() => ingresosActivos([evento(), evento({ id: 42 })]));
  assert.throws(() => ingresosActivos([evento({ fechaSalida: 'fecha incorrecta' })]));
});
test('PMS-337: observación opcional admite hasta 300 caracteres y elimina espacios exteriores', () => {
  assert.equal(observacionMovimiento('  Portería  '), 'Portería');
  assert.equal(observacionMovimiento(''), '');
  assert.equal(observacionMovimiento('a'.repeat(300)).length, 300);
  for (const valor of ['a'.repeat(301), null, 123]) assert.throws(() => observacionMovimiento(valor));
});
test('PMS-337: usa endpoints de dominio y recupera el evento persistido con Bearer', async () => {
  const { s, llamadas } = servicio({ get: url => of(url.endsWith('/custom') ? [evento()] : evento()),
    post: url => of({ id: 7, estadoVisita: { codigo: url.endsWith('ingreso') ? 'INGRESADA' : 'FINALIZADA', activo: true } }) });
  await s.registrarIngreso(7, ' visita ');
  assert.equal((await s.obtenerEventoVisita(7)).id, 41);
  await s.registrarSalida(7, ' salida ');
  await s.obtenerEvento(41, 7);
  assert.deepEqual(llamadas.map(x => [x[0], x[1]]), [
    ['POST', `${API_BASE_URL}/visita/7/registrar-ingreso`], ['GET', `${API_BASE_URL}/acceso-visita/custom`],
    ['POST', `${API_BASE_URL}/visita/7/registrar-salida`], ['GET', `${API_BASE_URL}/acceso-visita/41`],
  ]);
  assert.deepEqual(llamadas[0][2], { observacion: 'visita' });
  assert.deepEqual(llamadas[2][2], { observacion: 'salida' });
  for (const call of llamadas) assert.equal(call[call.length - 1].headers.get('Authorization'), 'Bearer token-de-prueba');
});
test('PMS-337: no acepta otro estado o ID ni reintenta escrituras fallidas', async () => {
  for (const datos of [null, { id: 8, estadoVisita: { codigo: 'INGRESADA' } }, { id: 7, estadoVisita: { codigo: 'PREAUTORIZADA' } },
    { id: 7, estadoVisita: { codigo: 'INGRESADA', activo: false } }]) {
    const { s, llamadas } = servicio({ post: () => of(datos) });
    await assert.rejects(s.registrarIngreso(7, '')); assert.equal(llamadas.length, 1);
  }
  const { s, llamadas } = servicio({ post: () => throwError(() => new HttpErrorResponse({ status: 500 })) });
  await assert.rejects(s.registrarSalida(7, '')); assert.equal(llamadas.length, 1);
});
test('PMS-338: rechaza un evento ajeno aunque la respuesta HTTP sea exitosa', async () => {
  for (const datos of [evento({ id: 42 }), evento({ visita: { id: 8 } })]) {
    await assert.rejects(servicio({ get: () => of(datos) }).s.obtenerEvento(41, 7));
  }
});
test('PMS-337: IDs inválidos y rol ajeno no alcanzan los endpoints de movimientos', async () => {
  const { s, llamadas } = servicio();
  for (const id of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(s.registrarIngreso(id, '')); await assert.rejects(s.registrarSalida(id, ''));
    await assert.rejects(s.obtenerEventoVisita(id)); await assert.rejects(s.obtenerEvento(id, 7));
  }
  await assert.rejects(s.registrarIngreso(7, 'a'.repeat(301))); assert.equal(llamadas.length, 0);
  const otro = servicio({ sesion: { usuario: () => ({ rol: 'residente' }) } });
  await assert.rejects(otro.s.registrarIngreso(7, '')); await assert.rejects(otro.s.registrarSalida(7, ''));
  await assert.rejects(otro.s.obtenerIngresosActivos()); assert.equal(otro.llamadas.length, 0);
});
test('PMS-338: consultar nunca escribe; sin ingreso no habilita salida', async () => {
  const { c, llamadas } = movimiento();
  assert.equal(c.puedeIngresar, false); assert.equal(c.puedeSalir, false);
  await c.cargar(); assert.equal(c.consultado(), true); assert.equal(c.puedeIngresar, true);
  await c.registrarSalida(); assert.equal(c.puedeSalir, false); assert.deepEqual(llamadas, [['consulta', 7]]);
});
test('PMS-337: ingreso requiere permiso explícito de la misma visita y vigencia actual', async () => {
  const { c, llamadas, hora } = movimiento(); await c.cargar();
  for (const permiso of [null, { ...adaptarResultadoAcceso(respuesta()), permitido: false },
    { ...adaptarResultadoAcceso(respuesta()), visitaId: 8 }]) {
    c.permiso = permiso; await c.registrarIngreso(); assert.equal(c.puedeIngresar, false);
  }
  c.permiso = adaptarResultadoAcceso(respuesta()); hora('2026-12-11T14:30:00'); await c.registrarIngreso();
  hora('2026-12-11T13:59:59'); await c.registrarIngreso();
  assert.equal(llamadas.filter(x => x[0] === 'ingreso').length, 0);
});
test('PMS-338: ingreso y salida confirman ambas marcas del mismo evento recuperado', async () => {
  const { c, llamadas } = movimiento(); const confirmados = []; const ocupado = [];
  c.movimientoConfirmado.subscribe(e => confirmados.push(e));
  c.ocupado.subscribe(v => { ocupado.push(v); if (v) c.permiso = null; });
  await c.cargar(); c.observacion.set('  Recepción  '); await c.registrarIngreso();
  assert.equal(c.evento().id, 41); assert.equal(c.evento().fechaIngreso, '2026-12-11T14:06:12');
  assert.equal(c.evento().fechaSalida, null); assert.equal(c.puedeIngresar, false); assert.equal(c.puedeSalir, true);
  await c.registrarSalida();
  assert.equal(c.evento().id, 41); assert.equal(c.evento().fechaIngreso, confirmados[0].fechaIngreso);
  assert.equal(c.evento().fechaSalida, '2026-12-11T14:15:49'); assert.equal(c.puedeSalir, false);
  assert.equal(confirmados.length, 2); assert.deepEqual(ocupado, [true, false, true, false]);
  assert.deepEqual(llamadas.find(x => x[0] === 'ingreso'), ['ingreso', 7, 'Recepción']);
  assert.ok(llamadas.some(x => x[0] === 'evento' && x[1] === 41 && x[2] === 7));
});
test('PMS-337: permite salida de ingreso activo aun sin permiso vigente de ingreso', async () => {
  const { c, guardar, hora } = movimiento(); guardar(eventoDeVisita([evento()], 7));
  c.permiso = null; hora('2026-12-18T10:00:00'); await c.cargar();
  assert.equal(c.puedeIngresar, false); assert.equal(c.puedeSalir, true);
  await c.registrarSalida(); assert.equal(c.evento().fechaSalida, '2026-12-11T14:15:49');
});
test('PMS-338: un error de consulta no se presenta como ausencia de ingreso', async () => {
  const { c, llamadas } = movimiento({ obtenerEventoVisita: async () => { throw new HttpErrorResponse({ status: 500 }); } });
  await c.cargar(); assert.ok(c.error()); assert.equal(c.consultado(), false);
  await c.registrarIngreso(); await c.registrarSalida(); assert.equal(llamadas.length, 0);
});
test('PMS-338: doble clic genera un solo ingreso y no permite salida mientras está pendiente', async () => {
  const pendiente = diferido(); const { c, llamadas, guardar } = movimiento({ registrarIngreso: async () => {
    llamadas.push(['ingreso']); await pendiente.promise; guardar(eventoDeVisita([evento()], 7));
  } });
  await c.cargar(); const registro = c.registrarIngreso();
  await c.registrarIngreso(); await c.registrarSalida(); await c.cargar();
  assert.equal(llamadas.filter(x => x[0] === 'ingreso').length, 1);
  pendiente.resolve(); await registro; assert.equal(c.evento().id, 41);
});
test('PMS-338: escritura incierta bloquea nuevos intentos hasta consultar y no inventa marcas', async () => {
  let posts = 0; const { c, guardar } = movimiento({ registrarIngreso: async () => {
    posts++; guardar(eventoDeVisita([evento()], 7)); throw new HttpErrorResponse({ status: 0 });
  } });
  c.ocupado.subscribe(v => { if (v) c.permiso = null; });
  await c.cargar(); await c.registrarIngreso();
  assert.equal(c.evento(), null); assert.equal(c.confirmacion(), null); assert.equal(c.consultado(), false);
  await c.registrarIngreso(); await c.registrarSalida(); assert.equal(posts, 1);
  await c.cargar(); assert.equal(c.evento().id, 41); assert.equal(c.puedeSalir, true);
});
test('PMS-338: no confirma ingreso si la lectura posterior está vacía o corresponde a otra visita', async () => {
  for (const posterior of [null, evento({ visita: { id: 8 } }), evento({ fechaSalida: '2026-12-11T14:10:00' })]) {
    let lectura = 0; const { c } = movimiento({ obtenerEventoVisita: async () => ++lectura === 1 ? null : posterior,
      registrarIngreso: async () => {} });
    await c.cargar(); await c.registrarIngreso();
    assert.equal(c.evento(), null); assert.equal(c.confirmacion(), null); assert.ok(c.error());
  }
});
test('PMS-338: salida rechaza ID de evento o marca de ingreso distintos', async () => {
  for (const posterior of [evento({ id: 42, fechaSalida: '2026-12-11T14:10:00' }),
    evento({ fechaIngreso: '2026-12-11T14:06:13', fechaSalida: '2026-12-11T14:10:00' }), evento()]) {
    const { c, guardar } = movimiento({ registrarSalida: async () => {}, obtenerEvento: async () => posterior });
    guardar(eventoDeVisita([evento()], 7)); await c.cargar(); await c.registrarSalida();
    assert.equal(c.evento(), null); assert.equal(c.confirmacion(), null); assert.ok(c.error());
  }
});
test('PMS-338: cambiar selección o destruir descarta consultas y escrituras tardías', async () => {
  for (const cancelar of [c => { c.visitaId = 8; }, c => c.ngOnDestroy()]) {
    const pendiente = diferido(); const { c } = movimiento({ obtenerEventoVisita: () => pendiente.promise });
    const carga = c.cargar(); cancelar(c); pendiente.resolve(evento()); await carga;
    assert.equal(c.evento(), null); assert.equal(c.consultado(), false);
  }
  const pendiente = diferido(); const { c } = movimiento({ registrarIngreso: () => pendiente.promise });
  await c.cargar(); const registro = c.registrarIngreso(); c.ngOnDestroy(); pendiente.resolve(); await registro;
  assert.equal(c.confirmacion(), null);
});
test('PMS-337: una observación demasiado larga no produce un registro', async () => {
  const { c, llamadas } = movimiento(); await c.cargar(); c.observacion.set('a'.repeat(301)); await c.registrarIngreso();
  assert.ok(c.error()); assert.equal(llamadas.filter(x => x[0] === 'ingreso').length, 0);
});
test('PMS-338: la pantalla conserva el evento seleccionado y bloquea cambios durante el registro', async () => {
  const { c, llamadas } = pantalla(); await c.cargarVisitas();
  c.editarIdentificador('VIS-AB12-CD34'); await c.validar(); assert.equal(c.visitaMovimientoId(), 7);
  c.cambiarEstadoMovimiento(true);
  c.editarIdentificador('OTRO'); c.cambiarTipo('DNI'); c.verMovimiento(8); await c.validar();
  assert.equal(c.visitaMovimientoId(), 7); assert.equal(c.resultado(), null); assert.equal(c.tipo(), 'CODIGO');
  assert.equal(llamadas.length, 1);
  c.refrescarTrasMovimiento(); await new Promise(setImmediate);
  assert.equal(c.visitaMovimientoId(), 7); assert.equal(c.moviendo(), false);
});
test('PMS-337: las listas previas no sobreescriben la recarga posterior a un movimiento', async () => {
  const pendientes = [diferido(), diferido()]; let consultas = 0;
  const { c } = pantalla({ obtenerIngresosActivos: () => pendientes[consultas++].promise });
  const vieja = c.cargarIngresosActivos(); c.cambiarEstadoMovimiento(true); c.cambiarEstadoMovimiento(false);
  const nueva = c.cargarIngresosActivos(); const activos = ingresosActivos([evento()]);
  pendientes[1].resolve(activos); await nueva; pendientes[0].resolve([]); await vieja;
  assert.deepEqual(c.ingresosActivos(), activos); c.verMovimiento(7); assert.equal(c.visitaMovimientoId(), 7);
});
