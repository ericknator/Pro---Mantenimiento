const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const qa = createRequire(join(process.env.SPRINT4_ALERTAS_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { HistorialActuacionesComponent } = qa('./compiled/app/shared/alertas/historial-actuaciones.component.js');
const { adaptarHistorialActuaciones } = qa('./compiled/app/shared/alertas/historial-actuaciones.js');
const actuacion = (cambios = {}) => ({ id: 1, alerta: { id: 12 },
  actor: { id: 3, nombres: 'Portería', apellidos: 'Prueba' },
  estadoAnterior: { id: 2, codigo: 'RECIBIDA', nombre: 'Recibida' },
  estadoNuevo: { id: 3, codigo: 'EN_ATENCION', nombre: 'En atención' },
  observacion: 'Inicio de atención registrado', creadoEn: '2026-12-09T13:10:00', ...cambios });
const diferido = () => {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
};
const tick = () => new Promise(setImmediate);
const fixture = (cargar = async () => [actuacion()]) => {
  const c = new HistorialActuacionesComponent(); c.alertaId = 12; c.cargar = cargar; return c;
};

test('PMS-317: ordena actuaciones persistidas y muestra su responsable y fecha originales', () => {
  const rows = adaptarHistorialActuaciones([actuacion({ id: 2, creadoEn: '2026-12-09T13:15:00' }), actuacion()], 12);
  assert.deepEqual(rows.map((x) => x.id), [1, 2]);
  assert.equal(rows[0].actorId, 3); assert.equal(rows[0].responsable, 'Portería Prueba');
  const c = fixture(); assert.equal(c.fechaVisible(rows[0].creadoEn), '09/12/2026 13:10:00');
});
test('PMS-317: distingue actuación sin transición de un cambio de estado', () => {
  const nota = actuacion({ id: 2, estadoAnterior: { id: 3, codigo: 'EN_ATENCION' },
    observacion: 'Se revisó el área indicada.' });
  const rows = adaptarHistorialActuaciones([actuacion(), nota], 12);
  assert.equal(rows[0].cambioEstado, true); assert.equal(rows[1].cambioEstado, false);
  assert.equal(rows[1].observacion, 'Se revisó el área indicada.');
});
test('PMS-317: la emisión admite origen nulo sin inventar un estado anterior ni una actuación', () => {
  const [emision] = adaptarHistorialActuaciones([actuacion({
    estadoAnterior: null, estadoNuevo: { id: 1, codigo: 'EMITIDA', nombre: 'Emitida' },
    actor: { id: 8, nombres: 'Residente', apellidos: 'Controlado' }, observacion: null,
  })], 12);
  assert.equal(emision.tipo, 'emision'); assert.equal(emision.estadoAnterior, null);
  assert.equal(emision.cambioEstado, false); assert.equal(emision.responsable, 'Residente Controlado');
  assert.equal(emision.observacion, null);
  assert.throws(() => adaptarHistorialActuaciones([actuacion({ estadoAnterior: undefined,
    estadoNuevo: { id: 1, codigo: 'EMITIDA' } })], 12));
});
test('PMS-317: recupera una secuencia completa del contrato de historial del backend', () => {
  const estados = ['EMITIDA', 'RECIBIDA', 'EN_ATENCION', 'ATENDIDA'].map((codigo, i) => ({ id: i + 1, codigo }));
  const respuesta = estados.map((estadoNuevo, i) => actuacion({ id: i + 1,
    estadoAnterior: estados[i - 1] ?? null, estadoNuevo, observacion: null,
    creadoEn: `2026-12-16T10:0${i}:00` }));
  const rows = adaptarHistorialActuaciones(respuesta.reverse(), 12);
  assert.deepEqual(rows.map((a) => a.tipo), ['emision', 'cambio-estado', 'cambio-estado', 'cambio-estado']);
  assert.deepEqual(rows.map((a) => a.id), [1, 2, 3, 4]);
});
test('PMS-317: un cambio de revisión vuelve a consultar la misma alerta', async () => {
  let consultas = 0;
  const c = fixture(async () => [actuacion({ id: ++consultas })]);
  c.ngOnChanges(); await tick(); assert.equal(c.actuaciones()[0].id, 1);
  c.revision++; c.ngOnChanges(); await tick(); assert.equal(c.actuaciones()[0].id, 2);
});
test('PMS-317: una actuación sin cambio de estado requiere descripción real', () => {
  for (const observacion of [null, '', '  ']) assert.throws(() => adaptarHistorialActuaciones([
    actuacion({ estadoAnterior: { id: 3, codigo: 'EN_ATENCION' }, observacion }),
  ], 12));
  assert.equal(adaptarHistorialActuaciones([actuacion({ observacion: null })], 12)[0].observacion, null);
});
test('PMS-317: no acepta actuaciones de otra alerta ni identificadores inválidos', () => {
  for (const row of [actuacion({ alerta: { id: 13 } }), actuacion({ alerta: { id: '12' } }),
    actuacion({ id: 0 }), actuacion({ id: Number.MAX_SAFE_INTEGER + 1 })]) {
    assert.throws(() => adaptarHistorialActuaciones([row], 12));
  }
  assert.throws(() => adaptarHistorialActuaciones([actuacion()], 0));
});
test('PMS-317: una respuesta ausente o una alerta sin actuaciones no son una lista vacía confirmada', () => {
  for (const r of [null, {}, { id: 12, actualizadoEn: '2026-12-09T13:10:00' }, { actuaciones: [] }]) {
    assert.throws(() => adaptarHistorialActuaciones(r, 12));
  }
  assert.deepEqual(adaptarHistorialActuaciones([], 12), []);
});
test('PMS-317: rechaza duplicados, actor ausente y estados contradictorios', () => {
  assert.throws(() => adaptarHistorialActuaciones([actuacion(), actuacion()], 12));
  for (const row of [actuacion({ actor: null }), actuacion({ actor: { id: 0 } }),
    actuacion({ estadoAnterior: null }), actuacion({ estadoNuevo: { id: 2, codigo: 'EN_ATENCION' } }),
    actuacion({ observacion: undefined }), actuacion({ observacion: 123 })]) {
    assert.throws(() => adaptarHistorialActuaciones([row], 12));
  }
});
test('PMS-317: conserva marcas Jackson y ordena fracciones dentro del mismo segundo', () => {
  const rows = adaptarHistorialActuaciones([
    actuacion({ id: 1, creadoEn: [2026, 12, 9, 13, 10, 0, 900000000] }),
    actuacion({ id: 2, creadoEn: '2026-12-09T13:10:00.100000000' }),
  ], 12);
  assert.deepEqual(rows.map((x) => x.id), [2, 1]);
  assert.equal(rows[1].creadoEn, '2026-12-09T13:10:00');
});
test('PMS-317: no adivina zonas ni repara fechas imposibles o marcas ausentes', () => {
  for (const creadoEn of [null, '', '2026-02-30T13:10:00', '2026-12-09T13:10:00Z',
    '2026-12-09T13:10:00-05:00', [2026, 12, 9, 24], [2026, 12, 9, 13, 10, 0, -1]]) {
    assert.throws(() => adaptarHistorialActuaciones([actuacion({ creadoEn })], 12));
  }
});
test('PMS-317: usa identidad del actor cuando no hay nombre y no modifica las entidades recibidas', () => {
  const origen = [actuacion({ actor: { id: 3 }, observacion: '  Texto confirmado  ' })];
  const copia = JSON.stringify(origen); const rows = adaptarHistorialActuaciones(origen, 12);
  assert.equal(rows[0].responsable, 'Usuario #3'); assert.equal(rows[0].observacion, 'Texto confirmado');
  assert.equal(JSON.stringify(origen), copia);
});
test('PMS-317: solo una consulta vacía aprobada se muestra como ausencia de actuaciones', async () => {
  const c = fixture(async () => []); await c.consultar();
  assert.equal(c.estado(), 'sin-datos'); assert.deepEqual(c.actuaciones(), []); assert.equal(c.error(), null);
});
test('PMS-317: un fallo retira el historial anterior y no expone el error técnico', async () => {
  const c = fixture(); await c.consultar(); assert.equal(c.actuaciones().length, 1);
  c.cargar = async () => { throw Error('traza técnica privada'); }; await c.consultar();
  assert.equal(c.estado(), 'error'); assert.deepEqual(c.actuaciones(), []);
  assert.doesNotMatch(c.error(), /traza técnica/);
});
test('PMS-317: tras registro confirmado recupera la actuación desde la consulta', async () => {
  const llamadas = []; const c = fixture(async (id) => { llamadas.push(id); return [actuacion({ id: 7 })]; });
  await c.actualizarTrasRegistro({ id: 7, alerta: { id: 12 } });
  assert.deepEqual(llamadas, [12]); assert.equal(c.estado(), 'con-datos'); assert.equal(c.actuaciones()[0].id, 7);
});
test('PMS-317: no confirma un registro que no se recupera del historial', async () => {
  const c = fixture(async () => []); await c.actualizarTrasRegistro({ id: 7, alerta: { id: 12 } });
  assert.equal(c.estado(), 'error'); assert.match(c.error(), /todavía no aparece/);
  assert.deepEqual(c.actuaciones(), []);
});
test('PMS-317: no consulta ni añade optimistamente un registro de otra alerta', async () => {
  let llamadas = 0; const c = fixture(async () => { llamadas++; return [actuacion()]; });
  await c.actualizarTrasRegistro({ id: 7, alerta: { id: 13 } });
  assert.equal(llamadas, 0); assert.equal(c.estado(), 'error'); assert.deepEqual(c.actuaciones(), []);
});
test('PMS-317: descarta una respuesta que llega después de cambiar de alerta', async () => {
  const anterior = diferido(); const c = fixture((id) => id === 12 ? anterior.promise
    : Promise.resolve([actuacion({ id: 2, alerta: { id: 13 } })]));
  const trabajo = c.consultar(); c.alertaId = 13; c.ngOnChanges(); await tick();
  anterior.resolve([actuacion()]); await trabajo;
  assert.equal(c.estado(), 'con-datos'); assert.equal(c.actuaciones()[0].alertaId, 13);
});
test('PMS-317: un error atrasado no elimina el historial de la consulta nueva', async () => {
  const anterior = diferido(); let numero = 0;
  const c = fixture(() => ++numero === 1 ? anterior.promise : Promise.resolve([actuacion({ id: 2 })]));
  const trabajo = c.consultar(); await c.consultar(); anterior.reject(Error('500')); await trabajo;
  assert.equal(c.estado(), 'con-datos'); assert.equal(c.actuaciones()[0].id, 2); assert.equal(c.error(), null);
});
test('PMS-317: al destruir el componente se descartan respuestas y no se emiten nuevas consultas', async () => {
  const pendiente = diferido(); let llamadas = 0;
  const c = fixture(() => { llamadas++; return pendiente.promise; });
  const trabajo = c.consultar(); c.ngOnDestroy(); pendiente.resolve([actuacion()]); await trabajo;
  await c.consultar(); await c.actualizarTrasRegistro({ id: 1, alerta: { id: 12 } });
  assert.equal(llamadas, 1); assert.deepEqual(c.actuaciones(), []);
});
test('PMS-317: una carga vieja no repone el historial después de confirmar otro registro', async () => {
  const anterior = diferido(); let numero = 0;
  const c = fixture(() => ++numero === 1 ? anterior.promise : Promise.resolve([actuacion({ id: 7 })]));
  const trabajo = c.consultar(); await c.actualizarTrasRegistro({ id: 7, alerta: { id: 12 } });
  anterior.resolve([actuacion()]); await trabajo; assert.deepEqual(c.actuaciones().map((x) => x.id), [7]);
});
test('PMS-317: una nueva instancia recupera el mismo registro usando su consulta', async () => {
  const cargar = async () => [actuacion({ id: 7 })];
  const uno = fixture(cargar); await uno.consultar(); uno.ngOnDestroy();
  const dos = fixture(cargar); await dos.consultar();
  assert.equal(dos.actuaciones()[0].id, 7); assert.equal(dos.actuaciones()[0].creadoEn, '2026-12-09T13:10:00');
});
test('PMS-317: sin alerta o consulta configurada no crea peticiones ni historial', async () => {
  const c = new HistorialActuacionesComponent(); await c.consultar(); assert.equal(c.estado(), 'sin-consulta');
  let llamadas = 0; c.cargar = async () => { llamadas++; return []; }; c.alertaId = -1; c.ngOnChanges();
  await tick(); assert.equal(llamadas, 0); assert.deepEqual(c.actuaciones(), []);
});
