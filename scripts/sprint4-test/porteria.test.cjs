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
