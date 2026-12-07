const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const qa = createRequire(join(process.env.SPRINT4_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { createEnvironmentInjector, runInInjectionContext } = qa('@angular/core');
const { HttpErrorResponse } = qa('@angular/common/http');
const { Router } = qa('@angular/router');
const load = (path) => qa('./compiled/app/' + path + '.js');
const { IndicadoresMantenimientoComponent } = load('features/administrador/mantenimiento/indicadores/indicadores-mantenimiento.component');
const { IndicadoresMantenimientoService } = load('core/services/indicadores-mantenimiento.service');
const { errorPeriodo, mesActualLima } = load('shared/filtro-periodo/periodo-consulta');
const { ConsultaCostosPeriodoComponent, validarRespuestaCostos } = load('shared/costos/consulta-costos-periodo.component');
const { crearFormularioAutorizacion, erroresAutorizacion, prepararAutorizacion, prepararSolicitudAutorizacion, normalizarFechaHoraCivil } = load('shared/visitas/validacion-autorizacion');
const { EstadoQrVisitaComponent } = load('shared/visitas/estado-qr.component');
const { ResultadoAccesoComponent } = load('shared/visitas/resultado-acceso.component');
const { EstadoEventoVisitaComponent, estadoEventoVisita } = load('shared/visitas/estado-evento-visita.component');
const { AutorizarVisitaComponent } = load('features/visitas/autorizar/autorizar-visita.component');
const { VisitasService } = load('core/services/visitas.service');
const { AuthService } = load('core/services/auth.service');
const periodo = { desde: '2026-12-01', hasta: '2026-12-31' };
const tick = () => new Promise(setImmediate);
const diferido = () => {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
};
const metricas = (desde, hasta, pendientes = 2) => ({ pendientes, vencidas: 1, ejecutadas: 3,
  fallasRecurrentes: 0, fechaInicio: desde, fechaFin: hasta });
const fixtureIndicadores = (overrides = {}) => {
  const llamadas = [];
  const service = {
    fechaHoyLima: () => '2026-12-05',
    obtenerIndicadores: async (d, h) => { llamadas.push([d, h]); return metricas(d, h); },
    obtenerTareasPorAtender: async () => [], obtenerFallasRecurrentes: async () => [], ...overrides,
  };
  const injector = createEnvironmentInjector([{ provide: IndicadoresMantenimientoService, useValue: service }]);
  const component = runInInjectionContext(injector, () => new IndicadoresMantenimientoComponent());
  return { component, llamadas, injector };
};
function aplicar(c, desde = periodo.desde, hasta = periodo.hasta) {
  c.seleccionarPreset('personalizado');
  c.editarFechaPersonalizada('desde', desde); c.editarFechaPersonalizada('hasta', hasta);
  c.aplicarPersonalizado();
}

test('PMS-307: fechas civiles válidas, bisiesto y cambio de mes en Lima', () => {
  assert.ok(errorPeriodo({ desde: '2026-02-29', hasta: '2026-03-01' }));
  assert.equal(errorPeriodo({ desde: '2024-02-29', hasta: '2024-02-29' }), null);
  assert.deepEqual(mesActualLima(new Date('2026-12-01T02:00:00Z')),
    { desde: '2026-11-01', hasta: '2026-11-30' });
});
test('PMS-307: cada preset transmite un periodo preciso y personalizado permite un solo día', async () => {
  const { component: c, llamadas } = fixtureIndicadores();
  c.seleccionarPreset('3m'); await tick();
  c.seleccionarPreset('6m'); await tick();
  c.seleccionarPreset('anio'); await tick();
  aplicar(c, '2026-12-05', '2026-12-05'); await tick();
  assert.deepEqual(llamadas, [['2026-10-01', '2026-12-31'], ['2026-07-01', '2026-12-31'],
    ['2026-01-01', '2026-12-05'], ['2026-12-05', '2026-12-05']]);
  assert.equal(c.indicadores().fechaInicio, '2026-12-05');
});
test('PMS-307: rango invertido o vacío no envía consulta ni mantiene cifras anteriores', async () => {
  const { component: c, llamadas } = fixtureIndicadores();
  aplicar(c); await tick();
  aplicar(c, '2026-12-20', '2026-12-10'); await tick();
  assert.equal(llamadas.length, 1); assert.ok(c.errorFiltro()); assert.equal(c.indicadores(), null);
  aplicar(c, '', '2026-12-31'); assert.equal(llamadas.length, 1);
});
test('PMS-307: una respuesta antigua no reemplaza la última selección', async () => {
  const uno = diferido(), dos = diferido();
  const { component: c } = fixtureIndicadores({ obtenerIndicadores: (d) => d === '2026-11-01' ? uno.promise : dos.promise });
  aplicar(c, '2026-11-01', '2026-11-30');
  aplicar(c); dos.resolve(metricas(periodo.desde, periodo.hasta, 7)); await tick();
  uno.resolve(metricas('2026-11-01', '2026-11-30', 99)); await tick();
  assert.equal(c.indicadores().pendientes, 7); assert.equal(c.cargando(), false);
});
test('PMS-307: editar o destruir el dashboard descarta consultas en curso', async () => {
  for (const cancelar of [(c) => c.editarFechaPersonalizada('desde', '2026-12-03'), (c) => c.ngOnDestroy()]) {
    const pendiente = diferido();
    const { component: c } = fixtureIndicadores({ obtenerIndicadores: () => pendiente.promise });
    aplicar(c); cancelar(c); pendiente.resolve(metricas(periodo.desde, periodo.hasta)); await tick();
    assert.equal(c.indicadores(), null);
  }
});
test('PMS-307: los errores secundarios no se presentan como ausencia de registros', async () => {
  const { component: c } = fixtureIndicadores({
    obtenerTareasPorAtender: async () => { throw Error('500'); },
    obtenerFallasRecurrentes: async () => { throw Error('403'); },
  });
  aplicar(c); await tick();
  assert.ok(c.indicadores()); assert.ok(c.errorTareas()); assert.ok(c.errorFallas());
});
test('PMS-307: 404 y permisos fallidos se muestran como error, sin indicadores ficticios', async () => {
  for (const status of [404, 401, 403, 0]) {
    const { component: c } = fixtureIndicadores({ obtenerIndicadores: async () => { throw new HttpErrorResponse({ status }); } });
    aplicar(c); await tick(); assert.equal(c.indicadores(), null); assert.ok(c.errorCarga());
  }
});
test('PMS-307: respuestas de otro periodo, incompletas o negativas son rechazadas', async () => {
  for (const datos of [null, {}, metricas('2020-01-01', '2020-01-31'),
    metricas(periodo.desde, periodo.hasta, -1), metricas(periodo.desde, periodo.hasta, NaN)]) {
    const { component: c } = fixtureIndicadores({ obtenerIndicadores: async () => datos });
    aplicar(c); await tick(); assert.equal(c.indicadores(), null); assert.ok(c.errorCarga());
  }
});
test('PMS-307: reintentar consulta el mismo periodo y conserva ceros verificados', async () => {
  let fallar = true;
  const { component: c } = fixtureIndicadores({ obtenerIndicadores: async (d, h) => {
    if (fallar) throw Error('500');
    return { ...metricas(d, h, 0), vencidas: 0, ejecutadas: 0 };
  }});
  aplicar(c); await tick(); fallar = false; c.reintentar(); await tick();
  assert.equal(c.indicadores().pendientes, 0); assert.equal(c.errorCarga(), null);
});

const costos = (registros = [{ id: 1, fecha: '2026-12-03', costoRegistrado: true }]) => ({
  activoId: 2, fechaInicio: periodo.desde, fechaFin: periodo.hasta, moneda: 'PEN', totalAcumulado: '125.50', intervenciones: registros,
});
const fixtureCostos = (respuesta) => {
  const c = new ConsultaCostosPeriodoComponent(); c.activoId = 2; c.cargar = async () => respuesta;
  return c;
};
test('PMS-312: consulta el activo/periodo exactos y conserva el total del servidor', async () => {
  const c = fixtureCostos(costos()); let llamada;
  c.cargar = async (id, p) => { llamada = [id, p]; return costos(); };
  await c.consultar(periodo);
  assert.deepEqual(llamada, [2, periodo]); assert.equal(c.estado(), 'con-datos'); assert.equal(c.datos().totalAcumulado, '125.50');
});
test('PMS-312: ausencia e información incompleta se diferencian de un fallo', async () => {
  const c = fixtureCostos({ ...costos([]), totalAcumulado: null });
  await c.consultar(periodo); assert.equal(c.estado(), 'sin-datos');
  c.cargar = async () => costos([{ id: 1, fecha: '2026-12-03', costoRegistrado: false }]);
  await c.consultar(periodo); assert.equal(c.estado(), 'incompleta'); assert.equal(c.datos().totalAcumulado, null);
  c.cargar = async () => { throw Error('500'); };
  await c.consultar(periodo); assert.equal(c.estado(), 'error'); assert.equal(c.datos(), null);
});
test('PMS-312: no acepta otro activo, fechas fuera del rango, duplicados ni totales sin respaldo', () => {
  for (const dato of [{ ...costos(), activoId: 3 }, { ...costos(), fechaInicio: '2020-01-01' }, costos([]),
    costos([{ id: 1, fecha: '2026-11-30', costoRegistrado: true }]),
    costos([{ id: 1, fecha: '2026-12-03', costoRegistrado: true }, { id: 1, fecha: '2026-12-03', costoRegistrado: true }]),
    { ...costos(), totalAcumulado: 'NaN' }, { ...costos(), moneda: null }]) {
    assert.throws(() => validarRespuestaCostos(dato, 2, periodo));
  }
});
test('PMS-312: cambiar activo o periodo invalida respuestas y limpia el detalle del padre', async () => {
  const c = fixtureCostos(costos()); const pendiente = diferido(); const eventos = [];
  c.resultado.subscribe((r) => eventos.push(r)); c.cargar = () => pendiente.promise;
  const trabajo = c.consultar(periodo); c.activoId = 9; c.ngOnChanges();
  pendiente.resolve(costos()); await trabajo;
  assert.equal(c.datos(), null); assert.equal(c.estado(), 'sin-consulta'); assert.deepEqual(eventos, [null, null]);
});
test('PMS-312: un rango inválido no consulta el servicio', async () => {
  const c = fixtureCostos(costos()); let llamadas = 0;
  c.cargar = async () => { llamadas++; return costos(); };
  await c.consultar({ desde: '2026-12-30', hasta: '2026-12-01' }); assert.equal(llamadas, 0);
});

const visita = () => ({ nombreVisitante: '  Visitante de prueba  ', documentoVisitante: '  01234567  ', observacion: '',
  unidadId: 4, tipoVisitaId: 1, vigenteDesde: '2026-12-05T08:00', vigenteHasta: '2026-12-05T20:00' });
test('PMS-322: documento obligatorio por defecto conforme al servicio de registro', () => {
  assert.deepEqual(erroresAutorizacion(visita()), {});
  const invalidos = { ...visita(), nombreVisitante: '  ', unidadId: null, tipoVisitaId: null, vigenteDesde: '', vigenteHasta: '' };
  assert.deepEqual(Object.keys(erroresAutorizacion(invalidos)).sort(),
    ['nombreVisitante', 'unidadId', 'tipoVisitaId', 'vigenteDesde', 'vigenteHasta'].sort());
  const sinDocumento = { ...visita(), documentoVisitante: '  ' };
  assert.ok(erroresAutorizacion(sinDocumento).documentoVisitante);
  assert.deepEqual(erroresAutorizacion(sinDocumento, false), {});
  assert.equal(prepararAutorizacion(sinDocumento), null);
  const form = crearFormularioAutorizacion(); form.setValue(sinDocumento);
  assert.equal(form.valid, false);
});
test('PMS-322: rechaza fin anterior o igual al inicio según CHECK SQL y fechas imposibles', () => {
  for (const fin of ['2026-12-05T07:59', '2026-12-05T08:00', '2026-02-30T20:00', '2026-12-05T24:00']) {
    assert.ok(erroresAutorizacion({ ...visita(), vigenteHasta: fin }).vigenteHasta);
  }
  assert.equal(normalizarFechaHoraCivil('2026-12-05T08:00'), '2026-12-05T08:00:00');
});
test('PMS-322: comprueba longitudes del esquema y formato de DNI acordado', () => {
  const errores = erroresAutorizacion({ ...visita(), nombreVisitante: 'a'.repeat(151),
    documentoVisitante: 'a'.repeat(31), observacion: 'a'.repeat(501) });
  assert.equal(Object.keys(errores).length, 3);
  assert.deepEqual(erroresAutorizacion({ ...visita(), documentoVisitante: '01234567' }), {});
});
test('PMS-322: el FormGroup bloquea datos inválidos y prepara cadenas sin espacios extremos', () => {
  const form = crearFormularioAutorizacion(); assert.equal(form.valid, false);
  form.setValue(visita()); assert.equal(form.valid, true);
  assert.equal(prepararAutorizacion(form.getRawValue()).nombreVisitante, 'Visitante de prueba');
  form.controls.vigenteHasta.setValue(form.controls.vigenteDesde.value);
  assert.equal(form.valid, false); assert.equal(prepararAutorizacion(form.getRawValue()), null);
});

test('PMS-322: prepara el contrato real con referencias anidadas y sin campos asignados por servidor', () => {
  const entrada = { ...visita(), observacion: '  Entrega  ', id: 999,
    autorizadoPor: { id: 999 }, estadoVisita: { codigo: 'VIGENTE' }, codigoAcceso: 'no-enviar' };
  assert.deepEqual(prepararSolicitudAutorizacion(entrada), {
    nombreVisitante: 'Visitante de prueba', documentoVisitante: '01234567', observacion: 'Entrega',
    unidad: { id: 4 }, tipoVisita: { id: 1 },
    vigenteDesde: '2026-12-05T08:00:00', vigenteHasta: '2026-12-05T20:00:00',
  });
});
test('PMS-322: no prepara una solicitud con documento vacío, unidad inválida o vigencia invertida', () => {
  for (const datos of [{ ...visita(), documentoVisitante: '' }, { ...visita(), unidadId: null },
    { ...visita(), vigenteHasta: '2026-12-05T07:59' }]) {
    assert.equal(prepararSolicitudAutorizacion(datos), null);
  }
});

test('PMS-322: exige 8 dígitos y conserva ceros iniciales en la solicitud', () => {
  for (const dni of ['1234567', '123456789', '0123A567', '12.34567', '+1234567', '0123 567', '１２３４５６７８']) {
    assert.ok(erroresAutorizacion({ ...visita(), documentoVisitante: dni }).documentoVisitante);
    assert.equal(prepararSolicitudAutorizacion({ ...visita(), documentoVisitante: dni }), null);
  }
  assert.equal(prepararSolicitudAutorizacion(visita()).documentoVisitante, '01234567');
});

const fixtureAutorizacion = () => {
  const solicitudes = [];
  const injector = createEnvironmentInjector([
    { provide: VisitasService, useValue: {
      registrarVisita: async (datos) => { solicitudes.push(datos); return { id: 10, ...datos }; },
    } },
    { provide: AuthService, useValue: { usuario: () => null } },
    { provide: Router, useValue: { navigate: async () => true } },
  ]);
  const component = runInInjectionContext(injector, () => new AutorizarVisitaComponent());
  return { component, solicitudes, injector };
};
test('PMS-322: el campo filtra caracteres y exceso y envía el DNI como texto con cero inicial', async () => {
  const { component: c, solicitudes, injector } = fixtureAutorizacion();
  try {
    c.form.setValue(visita());
    const entrada = { value: '0a123456789' };
    c.actualizarDni({ target: entrada });
    assert.equal(entrada.value, '01234567');
    assert.equal(c.form.controls.documentoVisitante.value, '01234567');
    await c.registrar();
    assert.equal(solicitudes.length, 1);
    assert.equal(solicitudes[0].documentoVisitante, '01234567');
    assert.equal(typeof solicitudes[0].documentoVisitante, 'string');
  } finally { injector.destroy(); }
});
test('PMS-322: registrar no llama al servicio si el DNI se altera a un formato inválido', async () => {
  const { component: c, solicitudes, injector } = fixtureAutorizacion();
  try {
    for (const dni of ['', '1234567', '123456789', 'AB123456']) {
      c.form.setValue({ ...visita(), documentoVisitante: dni });
      await c.registrar();
      assert.equal(solicitudes.length, 0);
      assert.equal(c.creada(), null);
    }
  } finally { injector.destroy(); }
});

test('PMS-327: vencida, revocada, usada y estado desconocido no habilitan solicitud', () => {
  const c = new EstadoQrVisitaComponent();
  for (const estado of ['VENCIDA', 'REVOCADA', 'CANCELADA', 'USADA', 'INVALIDA', 'PROGRAMADA', 'PREAUTORIZADA', 'constructor', null]) {
    c.estado = estado; assert.equal(c.puedeSolicitar, false); assert.ok(c.mensaje);
  }
  c.estado = 'VIGENTE'; assert.equal(c.puedeSolicitar, true);
});
test('PMS-327: error o carga ocultan una vigencia positiva anterior', () => {
  const c = new EstadoQrVisitaComponent(); c.estado = 'VIGENTE';
  c.cargando = true; assert.equal(c.puedeSolicitar, false);
  c.cargando = false; c.error = true; assert.equal(c.puedeSolicitar, false);
});
test('PMS-332: permiso explícito y visita válida habilitan el evento, sin llamar API', () => {
  const c = new ResultadoAccesoComponent(); const eventos = [];
  c.registrarIngreso.subscribe((id) => eventos.push(id));
  c.resultado = { visitaId: 10, permitido: true, motivo: 'VIGENTE' };
  assert.equal(c.permitido, true); c.solicitarIngreso(); assert.deepEqual(eventos, [10]);
  c.registrando = true; c.solicitarIngreso(); assert.deepEqual(eventos, [10]);
});
test('PMS-332: expirado, revocado, usado, ambiguo y error nunca habilitan ingreso', () => {
  const c = new ResultadoAccesoComponent(); let eventos = 0; c.registrarIngreso.subscribe(() => eventos++);
  for (const motivo of ['EXPIRADO', 'REVOCADO', 'UTILIZADO', 'INVALIDO', 'DESCONOCIDO', 'constructor']) {
    c.resultado = { visitaId: 10, permitido: true, motivo }; c.solicitarIngreso();
    assert.equal(c.permitido, false); assert.equal(typeof c.mensaje, 'string');
  }
  c.resultado = { visitaId: 0, permitido: true, motivo: 'VIGENTE' }; c.solicitarIngreso();
  c.resultado = { visitaId: 10, permitido: true, motivo: 'VIGENTE' }; c.error = true; c.solicitarIngreso();
  c.error = false; c.cargando = true; c.solicitarIngreso(); assert.equal(eventos, 0);
});
const evento = () => ({ id: 2, visita: { id: 10 }, fechaIngreso: '2026-12-05T10:33:00', fechaSalida: null });
test('PMS-338: diferencia sin ingreso, en edificio y completado en el mismo evento', () => {
  assert.equal(estadoEventoVisita(null), 'SIN_INGRESO');
  assert.equal(estadoEventoVisita(evento()), 'EN_EL_EDIFICIO');
  assert.equal(estadoEventoVisita({ ...evento(), fechaSalida: '2026-12-05T12:05:00' }), 'COMPLETADO');
});
test('PMS-338: salida sin ingreso, fecha inválida y salida anterior son inconsistentes', () => {
  for (const e of [{ ...evento(), fechaIngreso: null, fechaSalida: '2026-12-05T12:05:00' },
    { ...evento(), fechaSalida: '2026-12-05T09:00:00' }, { ...evento(), fechaIngreso: '2026-02-30T10:00' },
    { ...evento(), id: 0 }]) assert.equal(estadoEventoVisita(e), 'INCONSISTENTE');
});
test('PMS-338: la hora se conserva y la carga o error no anuncian confirmación previa', () => {
  const c = new EstadoEventoVisitaComponent(); c.evento = evento();
  assert.equal(c.fechaVisible(c.evento.fechaIngreso), '05/12/2026 10:33:00');
  c.cargando = true; assert.equal(c.titulo, 'Consultando movimiento');
  c.cargando = false; c.error = true; assert.equal(c.titulo, 'Movimiento no verificado');
});

