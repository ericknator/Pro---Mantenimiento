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
const { HeaderComponent } = load('layout/header/header.component');
const { SeguimientoIncidenciasUiService } = load('core/services/seguimiento-incidencias-ui.service');
const { leerEstadosParaAvisos } = load('shared/incidencias/seguimiento-avisos');
TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
afterEach(() => TestBed.resetTestingModule());
after(() => ventana.happyDOM.abort());
const cuenta = { id: '1', rol: 'administrador' };
const fila = estado => ({ id: 2, codigo: 'INC-2026-0002', estado: { codigo: estado }, responsableActual: { id: 3, nombres: 'Mantenimiento' } });
async function configurar(componente, consultar, usuario = signal(cuenta)) {
  TestBed.configureTestingModule({ imports: [componente, HeaderComponent], deferBlockBehavior: DeferBlockBehavior.Playthrough,
    providers: [provideExperimentalZonelessChangeDetection(), provideRouter([]),
      { provide: AuthService, useValue: { usuario } }, { provide: AvisosIncidenciasService, useValue: { consultar } },
      { provide: IncidenciasAdminService, useValue: { incidencias: signal([]) } }] });
  await TestBed.compileComponents();
  const fixture = TestBed.createComponent(componente);
  if (componente === AvisosIncidenciasComponent) fixture.componentRef.setInput('perfilId', '1');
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

test('La cabecera reserva el acceso al administrador y refleja el panel y los errores de consulta', async () => {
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
