const { test, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const { Window } = require(process.env.SPRINT4_DOM_MODULE);
const ventana = new Window({ url: 'https://example.test' });
for (const nombre of ['window', 'document', 'Node', 'HTMLElement', 'Element', 'Event', 'MouseEvent']) {
  Object.defineProperty(globalThis, nombre, { configurable: true, value: nombre === 'window' ? ventana : ventana[nombre] });
}
const qa = createRequire(join(process.env.SPRINT4_AVISOS_QA_OUTDIR, 'entry.cjs'));
qa('@angular/compiler');
const { signal, provideExperimentalZonelessChangeDetection } = qa('@angular/core');
const { TestBed, DeferBlockBehavior } = qa('@angular/core/testing');
const { BrowserDynamicTestingModule, platformBrowserDynamicTesting } = qa('@angular/platform-browser-dynamic/testing');
const { provideRouter } = qa('@angular/router');
const load = p => qa('./compiled/app/' + p + '.js');
const Module = require('node:module'), original = Module._load;
let AuthService, AvisosIncidenciasService, AvisosIncidenciasComponent, IncidenciasAdminService, AppComponent;
try {
  Module._load = function (name, ...args) { return name === './firebase.config' ? { auth: { currentUser: null } } : original.call(this, name, ...args); };
  ({ AuthService } = load('core/services/auth.service'));
  ({ AvisosIncidenciasService } = load('core/services/avisos-incidencias.service'));
  ({ IncidenciasAdminService } = load('core/services/incidencias-admin.service'));
  ({ AvisosIncidenciasComponent } = load('shared/avisos-incidencias/avisos-incidencias.component'));
  ({ AppComponent } = load('app.component'));
} finally { Module._load = original; }
const { AvisosAlertasInternasService } = load('core/services/avisos-alertas-internas.service');
const { AvisosAlertasInternasComponent } = load('shared/avisos-alertas-internas/avisos-alertas-internas.component');
const { AvisosAlertasInternasUiService } = load('core/services/avisos-alertas-internas-ui.service');
const { AlertasInternasService } = load('core/services/alertas-internas.service');
const { BandejaAlertasComponent } = load('features/alertas-internas/bandeja-alertas.component');
const { leerAvisosAlertasInternas } = load('shared/alertas/seguimiento-alertas-internas');
const { HeaderComponent } = load('layout/header/header.component');
const { SeguimientoIncidenciasUiService } = load('core/services/seguimiento-incidencias-ui.service');
const { leerEstadosParaAvisos } = load('shared/incidencias/seguimiento-avisos');
TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
afterEach(() => TestBed.resetTestingModule());
after(() => ventana.happyDOM.abort());
const cuenta = { id: '1', rol: 'administrador' };
const fila = estado => ({ id: 2, codigo: 'INC-2026-0002', estado: { codigo: estado }, responsableActual: { id: 3, nombres: 'Mantenimiento' } });
async function configurar(componente, consultar, usuario = signal(cuenta), internas = async () => []) {
  TestBed.configureTestingModule({ imports: [componente, HeaderComponent], deferBlockBehavior: DeferBlockBehavior.Playthrough,
    providers: [provideExperimentalZonelessChangeDetection(), provideRouter([]),
      { provide: AvisosAlertasInternasService, useValue: { consultar: internas } },
      { provide: AuthService, useValue: { usuario } }, { provide: AvisosIncidenciasService, useValue: { consultar } },
      { provide: IncidenciasAdminService, useValue: { incidencias: signal([]) } }] });
  await TestBed.compileComponents();
  const fixture = TestBed.createComponent(componente);
  if (componente === AvisosIncidenciasComponent) {
    fixture.componentRef.setInput('perfilId', usuario()?.id);
    fixture.componentRef.setInput('perfilRol', usuario()?.rol);
  }
  fixture.detectChanges();
  return fixture;
}
test('Angular inicializa el sondeo y permite abrir en pantalla una solución anterior al ingreso', async () => {
  let llamadas = 0;
  const fixture = await configurar(AvisosIncidenciasComponent, async () => { llamadas++; return leerEstadosParaAvisos([fila('SOLUCIONADA')]); });
  await fixture.whenStable(); fixture.detectChanges();
  const host = fixture.nativeElement;
  assert.equal(llamadas, 1); assert.equal(host.querySelector('aside'), null);
  assert.equal(host.querySelector('button.seguimiento'), null);
  const cabecera = TestBed.createComponent(HeaderComponent); cabecera.detectChanges();
  const boton = cabecera.nativeElement.querySelector('button.seguimiento'); assert.ok(boton); assert.equal(boton.getAttribute('aria-expanded'), 'false');
  assert.equal(boton.querySelector('.seguimiento__cantidad').textContent.trim(), '1');
  boton.click(); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
  assert.ok(host.querySelector('aside').textContent.includes('Seguimiento técnico'));
  assert.ok(host.querySelector('nav').textContent.includes('Estado actual'));
  assert.ok(host.querySelector('article').textContent.includes('INC-2026-0002'));
  assert.ok(host.querySelector('article').textContent.includes('Solución registrada'));
  assert.equal(fixture.componentInstance.avisos().length, 0);
});
test('El aviso de atención se abre en el DOM cuando la consulta detecta un cambio posterior', async () => {
  let estado = 'ASIGNADA';
  const fixture = await configurar(AvisosIncidenciasComponent, async () => leerEstadosParaAvisos([fila(estado)]));
  await fixture.whenStable(); fixture.detectChanges(); assert.equal(fixture.nativeElement.querySelector('aside'), null);
  estado = 'EN_ATENCION'; await fixture.componentInstance.consultar(); fixture.detectChanges();
  assert.ok(fixture.nativeElement.querySelector('article').textContent.includes('Atención iniciada'));
  fixture.nativeElement.querySelector('header button').click(); fixture.detectChanges();
  assert.equal(fixture.nativeElement.querySelector('aside'), null);
  assert.equal(TestBed.inject(SeguimientoIncidenciasUiService).total(), 1);
});
test('La raíz carga el seguimiento diferido al identificar al administrador y lo retira al salir', async () => {
  const usuario = signal(null); let llamadas = 0;
  const fixture = await configurar(AppComponent, async () => { llamadas++; return leerEstadosParaAvisos([fila('SOLUCIONADA')]); }, usuario);
  await fixture.whenStable(); assert.equal(fixture.nativeElement.querySelector('app-avisos-incidencias'), null); assert.equal(llamadas, 0);
  usuario.set(cuenta); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
  assert.ok(fixture.nativeElement.querySelector('app-avisos-incidencias')); assert.equal(llamadas, 1);
  assert.equal(TestBed.inject(SeguimientoIncidenciasUiService).total(), 1);
  usuario.set(null); fixture.detectChanges(); await fixture.whenStable();
  assert.equal(fixture.nativeElement.querySelector('app-avisos-incidencias'), null);
});

test('La cabecera refleja el panel y los errores de consulta para los roles autorizados', async () => {
  const usuario = signal(cuenta);
  const fixture = await configurar(HeaderComponent, async () => [], usuario);
  const ui = TestBed.inject(SeguimientoIncidenciasUiService);
  let boton = fixture.nativeElement.querySelector('button.seguimiento'); assert.ok(boton);
  ui.total.set(3); fixture.detectChanges(); assert.equal(boton.querySelector('.seguimiento__cantidad').textContent.trim(), '3');
  boton.click(); fixture.detectChanges(); assert.equal(ui.abierto(), true); assert.equal(ui.verEstados(), true);
  assert.equal(boton.getAttribute('aria-expanded'), 'true');
  ui.error.set(true); fixture.detectChanges(); assert.equal(boton.querySelector('.seguimiento__cantidad').textContent.trim(), '!');
  assert.ok(boton.getAttribute('aria-label').includes('no se pudo actualizar'));
  usuario.set({ id: '2', rol: 'mantenimiento' }); fixture.detectChanges();
  assert.equal(fixture.nativeElement.querySelector('button.seguimiento'), null);
  assert.ok(fixture.nativeElement.querySelector('a.bell'));
});

const alertaReal = (estado = 'EMITIDA', id = 17) => ({ id, estado: { codigo: estado, nombre: estado }, tipoAlerta: { nombre: 'Filtración' }, ubicacion: 'Pasillo de la torre 1', descripcion: '<script>alert(1)</script>', fechaEmision: '2026-12-15T20:00:00', residente: { nombres: 'Rosa' } });
test('Portería puede alternar entre seguimiento técnico y alertas internas', async () => {
  const usuario = signal({ id: '4', rol: 'seguridad' }); let consultas = 0;
  const fixture = await configurar(AppComponent, async () => leerEstadosParaAvisos([fila('SOLUCIONADA')]), usuario,
    async () => { consultas++; return leerAvisosAlertasInternas([alertaReal()]); });
  await fixture.whenStable(); fixture.detectChanges();
  assert.equal(consultas, 1); assert.ok(fixture.nativeElement.querySelector('app-avisos-incidencias'));
  const panel = fixture.nativeElement.querySelector('#avisos-alertas-internas'); assert.ok(panel);
  assert.ok(panel.textContent.includes('Filtración')); assert.ok(panel.textContent.includes('Pasillo de la torre 1')); assert.ok(panel.textContent.includes('Sin recepción'));
  assert.equal(panel.querySelector('script'), null); assert.ok(panel.textContent.includes('<script>'));
  const cabecera = TestBed.createComponent(HeaderComponent); cabecera.detectChanges();
  const campana = cabecera.nativeElement.querySelector('button.bell--alertas'); assert.ok(campana); assert.equal(campana.querySelector('.alertas__cantidad').textContent.trim(), '1');
  const seguimiento = cabecera.nativeElement.querySelector('button.seguimiento'); assert.ok(seguimiento);
  assert.equal(seguimiento.querySelector('.seguimiento__cantidad').textContent.trim(), '1');
  seguimiento.click(); fixture.detectChanges();
  assert.ok(fixture.nativeElement.querySelector('#seguimiento-incidencias').textContent.includes('Solución registrada'));
  assert.equal(fixture.nativeElement.querySelector('#avisos-alertas-internas'), null);
  campana.click(); fixture.detectChanges();
  assert.ok(fixture.nativeElement.querySelector('#avisos-alertas-internas'));
  assert.equal(fixture.nativeElement.querySelector('#seguimiento-incidencias'), null);
  assert.equal(TestBed.inject(AvisosAlertasInternasUiService).pendientes(), 1);
  usuario.set({ id: '5', rol: 'residente' }); fixture.detectChanges(); await fixture.whenStable();
  assert.equal(fixture.nativeElement.querySelector('app-avisos-alertas-internas'), null);
  assert.equal(fixture.nativeElement.querySelector('app-avisos-incidencias'), null);
  assert.equal(TestBed.inject(AvisosAlertasInternasUiService).total(), null);
});
test('Administración puede leer el detalle de una alerta sin controles de confirmación o atención', async () => {
  const usuario = signal(cuenta); let consultas = 0;
  TestBed.configureTestingModule({ imports: [BandejaAlertasComponent], providers: [provideExperimentalZonelessChangeDetection(), provideRouter([]),
    { provide: AuthService, useValue: { usuario } }, { provide: AlertasInternasService, useValue: {
      obtenerBandeja: async () => { consultas++; return [alertaReal()]; }, obtenerHistorial: async () => [],
    } }] });
  await TestBed.compileComponents(); const fixture = TestBed.createComponent(BandejaAlertasComponent);
  fixture.detectChanges(); await fixture.whenStable(); fixture.componentInstance.alertaSeleccionada.set(alertaReal()); fixture.detectChanges();
  assert.ok(fixture.nativeElement.textContent.includes('Portería y seguridad gestionan')); assert.equal(fixture.nativeElement.querySelector('.btn-emitir'), null);
  TestBed.inject(AvisosAlertasInternasUiService).actualizarBandeja.next(); await fixture.whenStable(); assert.equal(consultas, 2);
  usuario.set({ id: '4', rol: 'seguridad' }); fixture.detectChanges(); assert.ok(fixture.nativeElement.querySelector('.btn-emitir'));
});

test('Historial visible para administración: emisión, responsable, fecha y observaciones sin ejecutar HTML', async () => {
  const consultas = [];
  TestBed.configureTestingModule({ imports: [BandejaAlertasComponent], providers: [provideExperimentalZonelessChangeDetection(), provideRouter([]),
    { provide: AuthService, useValue: { usuario: signal(cuenta) } },
    { provide: AlertasInternasService, useValue: {
      obtenerBandeja: async () => [alertaReal()], obtenerHistorial: async id => { consultas.push(id); return [
        { id: 2, alerta: { id }, actor: { id: 4, nombres: 'Portería Controlada' },
          estadoAnterior: { id: 1, codigo: 'EMITIDA' }, estadoNuevo: { id: 2, codigo: 'RECIBIDA' },
          observacion: '<img src=x onerror=alert(1)>', creadoEn: '2026-12-16T10:01:00' },
        { id: 1, alerta: { id }, actor: { id: 8, nombres: 'Rosa' }, estadoAnterior: null,
          estadoNuevo: { id: 1, codigo: 'EMITIDA' }, observacion: null, creadoEn: '2026-12-16T10:00:00' },
      ]; },
    } }] });
  await TestBed.compileComponents(); const fixture = TestBed.createComponent(BandejaAlertasComponent);
  fixture.detectChanges(); await fixture.whenStable();
  fixture.componentInstance.alertaSeleccionada.set(alertaReal()); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
  const historial = fixture.nativeElement.querySelector('app-historial-actuaciones');
  assert.deepEqual(consultas, [17]); assert.equal(historial.querySelectorAll('li').length, 2);
  const texto = historial.textContent;
  assert.ok(texto.indexOf('Alerta emitida') < texto.indexOf('Cambio de estado'));
  assert.ok(texto.includes('16/12/2026 10:00:00 · Rosa'));
  assert.ok(texto.includes('EMITIDA → RECIBIDA')); assert.ok(texto.includes('Portería Controlada'));
  assert.ok(texto.includes('<img')); assert.equal(historial.querySelector('img'), null);
  assert.equal(fixture.nativeElement.querySelector('.btn-emitir'), null);
  fixture.componentInstance.alertaSeleccionada.set(alertaReal('EMITIDA', 28)); fixture.detectChanges(); await fixture.whenStable();
  assert.deepEqual(consultas, [17, 28]);
});

test('Portería recupera el historial del servidor al confirmar recepción desde el botón', async () => {
  let recibida = false; const consultas = [];
  TestBed.configureTestingModule({ imports: [BandejaAlertasComponent], providers: [provideExperimentalZonelessChangeDetection(), provideRouter([]),
    { provide: AuthService, useValue: { usuario: signal({ id: '4', rol: 'seguridad' }) } },
    { provide: AlertasInternasService, useValue: {
      obtenerBandeja: async () => [alertaReal()],
      confirmarRecepcion: async id => { recibida = true; return alertaReal('RECIBIDA', id); },
      obtenerHistorial: async id => { consultas.push(id); return [{ id: recibida ? 2 : 1, alerta: { id },
        actor: { id: 4, nombres: recibida ? 'Portero Controlado' : 'Rosa' },
        estadoAnterior: recibida ? { id: 1, codigo: 'EMITIDA' } : null,
        estadoNuevo: { id: recibida ? 2 : 1, codigo: recibida ? 'RECIBIDA' : 'EMITIDA' },
        observacion: null, creadoEn: '2026-12-16T10:00:00' }]; },
    } }] });
  await TestBed.compileComponents(); const fixture = TestBed.createComponent(BandejaAlertasComponent);
  fixture.detectChanges(); await fixture.whenStable(); fixture.componentInstance.alertaSeleccionada.set(alertaReal());
  fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
  fixture.nativeElement.querySelector('button.btn-emitir').click(); await fixture.whenStable(); fixture.detectChanges();
  const historial = fixture.nativeElement.querySelector('app-historial-actuaciones');
  assert.deepEqual(consultas, [17, 17]); assert.ok(historial.textContent.includes('EMITIDA → RECIBIDA'));
  assert.ok(historial.textContent.includes('Portero Controlado')); assert.ok(!historial.textContent.includes('Alerta emitida'));
});

test('Portería registra una acción y vuelve a leerla en el historial con el mismo ID', async () => {
  const alerta = alertaReal('EN_ATENCION');
  const actuaciones = [];
  const estado = { id: 3, codigo: 'EN_ATENCION' };
  TestBed.configureTestingModule({ imports: [BandejaAlertasComponent], providers: [provideExperimentalZonelessChangeDetection(), provideRouter([]),
    { provide: AuthService, useValue: { usuario: signal({ id: '4', rol: 'seguridad' }) } },
    { provide: AlertasInternasService, useValue: {
      obtenerBandeja: async () => [alerta],
      obtenerHistorial: async () => [...actuaciones],
      registrarAccion: async (id, datos) => {
        const registro = { id: 19, alerta: { id }, actor: { id: 4, nombres: 'Portero Controlado' },
          estadoAnterior: estado, estadoNuevo: estado, observacion: datos.descripcion, creadoEn: datos.fechaAccion };
        actuaciones.push(registro);
        return { id: registro.id, alerta: registro.alerta };
      },
    } }] });
  await TestBed.compileComponents();
  const fixture = TestBed.createComponent(BandejaAlertasComponent);
  fixture.detectChanges(); await fixture.whenStable();
  const componente = fixture.componentInstance;
  componente.alertaSeleccionada.set(alerta); fixture.detectChanges();
  fixture.nativeElement.querySelector('button.btn-emitir--accion').click(); fixture.detectChanges();
  componente.descripcionAccion.set('Se verificó el área común.');
  fixture.detectChanges(); await fixture.whenStable();
  fixture.nativeElement.querySelector('button[type=submit]').click(); await fixture.whenStable(); fixture.detectChanges();
  const historial = () => fixture.nativeElement.querySelector('app-historial-actuaciones').textContent;
  assert.ok(fixture.nativeElement.textContent.includes('Acción #19 registrada.'));
  assert.ok(historial().includes('Actuación registrada'));
  assert.ok(historial().includes('Se verificó el área común.'));
  assert.equal(componente.alertaSeleccionada().estado.codigo, 'EN_ATENCION');
  componente.cerrarRegistroAccion(); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
  assert.ok(historial().includes('Se verificó el área común.'));
  assert.equal(actuaciones.length, 1);
});
