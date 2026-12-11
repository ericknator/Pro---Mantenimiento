import { Component, EventEmitter, inject, Input, OnChanges, OnDestroy, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VisitasPorteriaService, mensajeErrorPorteria } from '../../../core/services/visitas-porteria.service';
import { VisitasService } from '../../../core/services/visitas.service';
import { EstadoEventoVisitaComponent, estadoEventoVisita, EventoVisitaVista } from '../../../shared/visitas/estado-evento-visita.component';
import { ResultadoAccesoVista } from '../../../shared/visitas/resultado-acceso.component';
import { observacionMovimiento } from '../../../shared/visitas/movimientos-porteria';

@Component({
  selector: 'app-movimiento-visita', standalone: true,
  imports: [FormsModule, EstadoEventoVisitaComponent],
  template: `<section class="movimiento" aria-labelledby="movimiento-titulo" [attr.aria-busy]="cargando() || !!registrando()">
    <header><h2 id="movimiento-titulo">Ingreso y salida · Visita {{ visitaId }}</h2>
      <button type="button" (click)="cargar()" [disabled]="cargando() || !!registrando()">Actualizar movimiento</button></header>
    @if (error(); as mensaje) { <p class="error" role="alert">{{ mensaje }}</p> }
    @if (confirmacion(); as mensaje) { <p class="confirmacion" role="status">{{ mensaje }}</p> }
    <app-estado-evento-visita [evento]="evento()" [cargando]="cargando()"
      [error]="!!error() || (!consultado() && !cargando())" />
    <label for="observacion-movimiento">Observación (opcional)</label>
    <textarea id="observacion-movimiento" rows="2" maxlength="300" [ngModel]="observacion()"
      (ngModelChange)="observacion.set($event)" [disabled]="!!registrando() || cargando()"></textarea>
    <div class="acciones">
      <button type="button" class="principal" (click)="registrarIngreso()" [disabled]="!puedeIngresar">
        {{ registrando() === 'ingreso' ? 'Registrando ingreso…' : 'Registrar ingreso' }}</button>
      <button type="button" (click)="registrarSalida()" [disabled]="!puedeSalir">
        {{ registrando() === 'salida' ? 'Registrando salida…' : 'Registrar salida' }}</button>
    </div>
    <p class="nota">El ingreso requiere validación permitida vigente. La salida requiere un ingreso activo confirmado.</p>
  </section>`,
  styles: `.movimiento { background: rgba(255,255,255,.97); border-radius: 24px; padding: 24px; margin-top: 20px; }
    header,.acciones { display:flex; gap:12px; align-items:center; flex-wrap:wrap; } header { justify-content:space-between; margin-bottom:16px; }
    h2 { font-size:.85rem; color:#2563eb; margin:0; } button { min-height:44px; border:1px solid #cbd5e1; border-radius:999px; background:white; padding:10px 16px; font:inherit; font-size:.8rem; cursor:pointer; }
    button:disabled { opacity:.55; cursor:not-allowed; } .principal { background:#2563eb; color:white; border-color:#2563eb; }
    label { display:block; font-size:.85rem; font-weight:700; margin:16px 0 6px; } textarea { width:100%; box-sizing:border-box; border:1px solid #cbd5e1; border-radius:10px; padding:10px; font:inherit; margin-bottom:12px; }
    button:focus-visible,textarea:focus-visible { outline:3px solid #0f9488; outline-offset:3px; }
    .error,.confirmacion { padding:12px; border-radius:10px; font-size:.85rem; overflow-wrap:anywhere; } .error { color:#b91c1c; background:#fef2f2; }
    .confirmacion { color:#166534; background:#f0fdf4; } .nota { font-size:.8rem; color:#475569; line-height:1.5; }`,
})
export class MovimientoVisitaComponent implements OnChanges, OnDestroy {
  private readonly porteria = inject(VisitasPorteriaService);
  private readonly formato = inject(VisitasService);
  @Input() visitaId = 0;
  @Input() permiso: ResultadoAccesoVista | null = null;
  @Output() readonly ocupado = new EventEmitter<boolean>();
  @Output() readonly movimientoConfirmado = new EventEmitter<EventoVisitaVista>();
  readonly evento = signal<EventoVisitaVista | null>(null);
  readonly consultado = signal(false);
  readonly cargando = signal(false);
  readonly registrando = signal<'ingreso' | 'salida' | null>(null);
  readonly error = signal<string | null>(null);
  readonly confirmacion = signal<string | null>(null);
  readonly observacion = signal('');
  private version = 0;
  private destruido = false;

  ngOnChanges(cambios: { [propiedad: string]: unknown }): void {
    if (cambios['visitaId']) {
      this.version++;
      this.evento.set(null);
      this.consultado.set(false);
      this.confirmacion.set(null);
      this.observacion.set('');
      void this.cargar();
    }
  }

  ngOnDestroy(): void { this.destruido = true; this.version++; }

  get puedeIngresar(): boolean {
    const permiso = this.permiso;
    const ahora = this.formato.ahoraLimaIso();
    return !this.destruido && !this.registrando() && !this.cargando() && this.consultado() && !this.error() &&
      !this.evento() && permiso?.permitido === true && permiso.motivo === 'VIGENTE' && permiso.visitaId === this.visitaId &&
      !!permiso.vigenteDesde && !!permiso.vigenteHasta && ahora >= permiso.vigenteDesde && ahora < permiso.vigenteHasta;
  }

  get puedeSalir(): boolean {
    return !this.destruido && !this.registrando() && !this.cargando() && this.consultado() && !this.error() &&
      this.evento()?.visita.id === this.visitaId && estadoEventoVisita(this.evento()) === 'EN_EL_EDIFICIO';
  }

  async cargar(): Promise<void> {
    if (this.destruido || this.registrando()) return;
    const version = ++this.version;
    const id = this.visitaId;
    this.evento.set(null);
    this.consultado.set(false);
    this.error.set(null);
    this.confirmacion.set(null);
    this.cargando.set(true);
    try {
      const evento = await this.porteria.obtenerEventoVisita(id);
      if (!this.actual(version, id)) return;
      this.evento.set(evento);
      this.consultado.set(true);
    } catch (error) {
      if (this.actual(version, id)) this.error.set(mensajeErrorPorteria(error, 'No se pudo consultar el movimiento.'));
    } finally {
      if (this.actual(version, id)) this.cargando.set(false);
    }
  }

  async registrarIngreso(): Promise<void> { if (this.puedeIngresar) await this.registrar('ingreso'); }
  async registrarSalida(): Promise<void> { if (this.puedeSalir) await this.registrar('salida'); }

  private actual(version: number, id: number): boolean {
    return !this.destruido && version === this.version && id === this.visitaId;
  }

  private async registrar(tipo: 'ingreso' | 'salida'): Promise<void> {
    const version = ++this.version;
    const id = this.visitaId;
    const anterior = this.evento();
    let observacion;
    try { observacion = observacionMovimiento(this.observacion()); }
    catch (error) { this.error.set(mensajeErrorPorteria(error, 'Revisa la observación.')); return; }
    this.registrando.set(tipo);
    this.consultado.set(false);
    this.error.set(null);
    this.confirmacion.set(null);
    this.ocupado.emit(true);
    try {
      if (tipo === 'ingreso') await this.porteria.registrarIngreso(id, observacion);
      else await this.porteria.registrarSalida(id, observacion);
      if (!this.actual(version, id)) return;
      const evento = tipo === 'ingreso' ? await this.porteria.obtenerEventoVisita(id)
        : await this.porteria.obtenerEvento(anterior!.id, id);
      if (!this.actual(version, id)) return;
      if (!evento || evento.visita.id !== id || !Number.isSafeInteger(evento.id) || evento.id <= 0 ||
          (tipo === 'ingreso' && estadoEventoVisita(evento) !== 'EN_EL_EDIFICIO') ||
          (tipo === 'salida' && (evento.id !== anterior!.id || evento.fechaIngreso !== anterior!.fechaIngreso ||
            estadoEventoVisita(evento) !== 'COMPLETADO'))) {
        throw new Error('La lectura posterior no confirma el movimiento del mismo evento.');
      }
      this.evento.set(evento);
      this.consultado.set(true);
      this.observacion.set('');
      this.confirmacion.set(`${tipo === 'ingreso' ? 'Ingreso' : 'Salida'} registrado y confirmado en el evento ${evento.id}.`);
      this.movimientoConfirmado.emit(evento);
    } catch (error) {
      if (this.actual(version, id)) {
        this.evento.set(null);
        this.error.set(`${mensajeErrorPorteria(error, 'No se pudo completar la operación.')} No se confirmó el registro; actualiza el movimiento antes de volver a operar.`);
      }
    } finally {
      if (!this.destruido) { this.registrando.set(null); this.ocupado.emit(false); }
    }
  }
}
