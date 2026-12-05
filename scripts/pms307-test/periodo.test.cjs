const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');

const qaRequire = createRequire(join(process.env.PMS307_QA_OUTDIR, 'entry.cjs'));
qaRequire('@angular/compiler');
const { errorPeriodo, esFechaCivil, mesActualLima } = qaRequire('./compiled/periodo-consulta.js');
const { ConsultaPeriodo } = qaRequire('./compiled/consulta-periodo.js');
const { FiltroPeriodoComponent } = qaRequire('./compiled/filtro-periodo.component.js');
const noviembre = { desde: '2026-11-01', hasta: '2026-11-30' };
const diciembre = { desde: '2026-12-01', hasta: '2026-12-31' };
const diferido = () => {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
};

test('rechaza campos vacíos, fechas imposibles y rangos invertidos', () => {
  for (const rango of [
    { desde: '', hasta: '2026-12-01' }, { desde: '2026-12-01', hasta: '' },
    { desde: '2026-02-29', hasta: '2026-03-01' },
    { desde: '2026-04-31', hasta: '2026-05-01' },
    { desde: '2026-12-02', hasta: '2026-12-01' },
  ]) assert.ok(errorPeriodo(rango));
});

test('acepta un solo día y respeta años bisiestos sin normalizar fechas', () => {
  assert.equal(errorPeriodo({ desde: '2026-12-03', hasta: '2026-12-03' }), null);
  assert.equal(esFechaCivil('2024-02-29'), true);
  assert.equal(esFechaCivil('2000-02-29'), true);
  assert.equal(esFechaCivil('1900-02-29'), false);
  assert.equal(esFechaCivil('2026-2-01'), false);
  assert.equal(esFechaCivil('0000-01-01'), false);
});

test('el mes inicial sigue Lima incluso cuando UTC ya cambió de mes', () => {
  assert.deepEqual(mesActualLima(new Date('2026-12-01T02:00:00Z')), noviembre);
  assert.deepEqual(mesActualLima(new Date('2026-12-01T05:00:00Z')), diciembre);
  assert.deepEqual(mesActualLima(new Date('2024-02-15T12:00:00Z')),
    { desde: '2024-02-01', hasta: '2024-02-29' });
});

test('el filtro emite el rango civil exacto solo al aplicar datos válidos', () => {
  const filtro = new FiltroPeriodoComponent();
  const consultas = [];
  filtro.consultar.subscribe((value) => consultas.push(value));
  filtro.periodo = diciembre;
  filtro.editar('hasta', '2026-11-30');
  filtro.aplicar();
  assert.equal(consultas.length, 0);
  assert.ok(filtro.error());
  filtro.editar('hasta', '2026-12-31');
  filtro.aplicar();
  assert.deepEqual(consultas, [diciembre]);
});

test('editar fechas invalida resultados y cargando evita doble envío', () => {
  const filtro = new FiltroPeriodoComponent();
  let ediciones = 0, consultas = 0;
  filtro.periodoEditado.subscribe(() => ediciones++);
  filtro.consultar.subscribe(() => consultas++);
  filtro.periodo = diciembre;
  filtro.cargando = true;
  filtro.aplicar();
  assert.equal(consultas, 0);
  filtro.editar('desde', '2026-12-03');
  assert.equal(ediciones, 1);
});

test('un rango inválido no consulta y elimina indicadores anteriores', async () => {
  let llamadas = 0;
  const consulta = new ConsultaPeriodo(async () => { llamadas++; return { pendientes: 3 }; });
  await consulta.actualizar(noviembre);
  await consulta.actualizar({ desde: '2026-12-10', hasta: '2026-12-01' });
  assert.equal(llamadas, 1);
  assert.equal(consulta.estado(), 'invalido');
  assert.equal(consulta.datos(), null);
  assert.equal(consulta.periodo(), null);
});

test('cambiar periodo oculta cifras anteriores mientras llegan las nuevas', async () => {
  const pendiente = diferido();
  const llamadas = [];
  const consulta = new ConsultaPeriodo((rango) => {
    llamadas.push(rango);
    return rango.desde === noviembre.desde ? Promise.resolve({ pendientes: 3 }) : pendiente.promise;
  });
  await consulta.actualizar(noviembre);
  const trabajo = consulta.actualizar(diciembre);
  assert.equal(consulta.estado(), 'cargando');
  assert.equal(consulta.datos(), null);
  assert.deepEqual(consulta.periodo(), diciembre);
  pendiente.resolve({ pendientes: 1 });
  await trabajo;
  assert.deepEqual(consulta.datos(), { pendientes: 1 });
  assert.deepEqual(llamadas, [noviembre, diciembre]);
});

test('una respuesta atrasada no reemplaza el último periodo seleccionado', async () => {
  const primero = diferido(), segundo = diferido();
  const consulta = new ConsultaPeriodo((rango) => rango.desde === noviembre.desde ? primero.promise : segundo.promise);
  const a = consulta.actualizar(noviembre), b = consulta.actualizar(diciembre);
  segundo.resolve({ pendientes: 2 }); await b;
  primero.resolve({ pendientes: 99 }); await a;
  assert.deepEqual(consulta.datos(), { pendientes: 2 });
  assert.deepEqual(consulta.periodo(), diciembre);
});

test('el error de una consulta antigua tampoco sobrescribe el último resultado', async () => {
  const primero = diferido();
  const consulta = new ConsultaPeriodo((rango) => rango.desde === noviembre.desde ? primero.promise : Promise.resolve({ vencidos: 1 }));
  const a = consulta.actualizar(noviembre);
  await consulta.actualizar(diciembre);
  primero.reject(new Error('antigua')); await a;
  assert.equal(consulta.estado(), 'listo');
  assert.equal(consulta.error(), null);
});

test('un fallo actual se muestra como error y permite reintentar sin inventar ceros', async () => {
  let fallar = true;
  const consulta = new ConsultaPeriodo(async () => {
    if (fallar) throw new Error('HTTP 500');
    return { pendientes: 0, vencidos: 0 };
  });
  await consulta.actualizar(diciembre);
  assert.equal(consulta.estado(), 'error');
  assert.equal(consulta.datos(), null);
  assert.ok(consulta.error());
  fallar = false;
  await consulta.actualizar(diciembre);
  assert.equal(consulta.estado(), 'listo');
  assert.deepEqual(consulta.datos(), { pendientes: 0, vencidos: 0 });
});

test('una respuesta nula no se trata como indicadores en cero', async () => {
  const consulta = new ConsultaPeriodo(async () => null);
  await consulta.actualizar(diciembre);
  assert.equal(consulta.estado(), 'error');
  assert.equal(consulta.datos(), null);
});

test('editar el periodo o abandonar la pantalla descarta la respuesta en curso', async () => {
  const pendiente = diferido();
  const consulta = new ConsultaPeriodo(() => pendiente.promise);
  const trabajo = consulta.actualizar(noviembre);
  consulta.invalidar();
  pendiente.resolve({ pendientes: 50 }); await trabajo;
  assert.equal(consulta.estado(), 'sin-consulta');
  assert.equal(consulta.datos(), null);
});

test('mutar el objeto del llamador no cambia el periodo aplicado', async () => {
  const entrada = { ...diciembre };
  const pendiente = diferido();
  const consulta = new ConsultaPeriodo(() => pendiente.promise);
  const trabajo = consulta.actualizar(entrada);
  entrada.desde = '2020-01-01';
  pendiente.resolve({ pendientes: 1 }); await trabajo;
  assert.deepEqual(consulta.periodo(), diciembre);
});
