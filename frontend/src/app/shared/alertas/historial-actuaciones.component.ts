import { Component, Input, OnChanges, OnDestroy, signal } from '@angular/core';
import {
  ActuacionAlertaVista, adaptarHistorialActuaciones, idAlertaValido, objetoAlerta,
} from './historial-actuaciones';

@Component({
  selector: 'app-historial-actuaciones', standalone: true,
  template: `<section aria-label="Historial de actuaciones">
    <header><h3>Historial de actuaciones</h3>
    <button type="button" (click)="consultar()"
      [disabled]="estado() === 'cargando' || !puedeConsultar">Actualizar historial</button></header>
    <div role="status" aria-live="polite">
      @switch (estado()) {
        @case ('sin-consulta') {
          <p>{{ alertaId && !cargar ? 'No se puede consultar el historial de esta alerta por el momento.' : 'Consulta la alerta para ver su historial.' }}</p>
        }
        @case ('cargando') { <p>Consultando actuaciones…</p> }
        @case ('error') { <p>{{ error() }}</p> }
        @case ('sin-datos') { <p>No hay actuaciones registradas para esta alerta.</p> }
        @case ('con-datos') {
          <ol>
            @for (actuacion of actuaciones(); track actuacion.id) {
              <li>
                <strong>{{ actuacion.tipo === 'emision' ? 'Alerta emitida' : actuacion.cambioEstado ? 'Cambio de estado' : 'Actuación registrada' }}</strong>
                <p class="meta">{{ fechaVisible(actuacion.creadoEn) }} · {{ actuacion.responsable }}</p>
                @if (actuacion.tipo === 'emision') {
                  <p>Estado inicial: {{ actuacion.estadoNuevo }}</p>
                }
                @if (actuacion.cambioEstado) {
                  <p>{{ actuacion.estadoAnterior }} → {{ actuacion.estadoNuevo }}</p>
                }
                <p>{{ actuacion.observacion || 'Sin observación registrada.' }}</p>
              </li>
            }
          </ol>
        }
      }
    </div>
  </section>`,
  styles: `:host { display: block; } section { padding: 1rem; border: 1px solid #e2e8f0; border-radius: 16px; background: #fff; color: #1e293b; }
    header { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; justify-content: space-between; }
    h3 { margin: 0; font-size: .95rem; } button { min-height: 44px; padding: .6rem .85rem; border: 1px solid #cbd5e1; border-radius: 999px; background: #fff; color: #2563eb; font: inherit; font-size: .8rem; cursor: pointer; }
    button:hover:not(:disabled) { background: #eff6ff; } button:focus-visible { outline: 2px solid #0d9488; outline-offset: 3px; } button:disabled { opacity: .6; cursor: default; }
    ol { list-style: none; padding: 0; margin: 1.25rem 0 0; } li { position: relative; margin-left: .3rem; padding: 0 0 1.25rem 1.2rem; border-left: 2px solid #dbeafe; }
    li::before { content: ''; position: absolute; left: -6px; top: .25rem; width: 10px; height: 10px; border-radius: 50%; background: #0d9488; box-shadow: 0 0 0 3px #fff; }
    li:last-child { padding-bottom: 0; } strong { font-size: .875rem; } p { margin: .5rem 0 0; font-size: .85rem; line-height: 1.5; overflow-wrap: anywhere; } .meta { color: #64748b; font-size: .78rem; }`,
})
export class HistorialActuacionesComponent implements OnChanges, OnDestroy {
  @Input() alertaId: number | null = null;
  /** Inyectar únicamente una consulta del servicio; nunca la operación de registro. */
  @Input() cargar: ((alertaId: number) => Promise<unknown>) | null = null;
  @Input() revision = 0;
  readonly estado = signal<'sin-consulta' | 'cargando' | 'error' | 'sin-datos' | 'con-datos'>('sin-consulta');
  readonly actuaciones = signal<ActuacionAlertaVista[]>([]);
  readonly error = signal<string | null>(null);
  private version = 0;
  private destruido = false;

  get puedeConsultar(): boolean { return idAlertaValido(this.alertaId) && typeof this.cargar === 'function'; }

  ngOnChanges(): void { void this.consultar(); }

  ngOnDestroy(): void { this.destruido = true; this.version++; }

  async consultar(actuacionEsperadaId?: number): Promise<void> {
    if (this.destruido) return;
    const version = ++this.version;
    const alertaId = this.alertaId;
    const cargar = this.cargar;
    this.actuaciones.set([]); this.error.set(null);
    if (!idAlertaValido(alertaId) || typeof cargar !== 'function') {
      this.estado.set('sin-consulta'); return;
    }
    this.estado.set('cargando');
    try {
      const respuesta = await cargar(alertaId);
      if (this.destruido || version !== this.version || this.alertaId !== alertaId || this.cargar !== cargar) return;
      const actuaciones = adaptarHistorialActuaciones(respuesta, alertaId);
      if (actuacionEsperadaId !== undefined && !actuaciones.some((a) => a.id === actuacionEsperadaId)) {
        this.error.set('El registro confirmado todavía no aparece en el historial. Actualiza para comprobarlo.');
        this.estado.set('error'); return;
      }
      this.actuaciones.set(actuaciones);
      this.estado.set(actuaciones.length ? 'con-datos' : 'sin-datos');
    } catch {
      if (this.destruido || version !== this.version || this.alertaId !== alertaId || this.cargar !== cargar) return;
      this.actuaciones.set([]);
      this.error.set('No se pudo verificar el historial de actuaciones. Actualiza antes de continuar.');
      this.estado.set('error');
    }
  }

  /** Solo después de recibir la actuación persistida del servidor, no datos del formulario. */
  async actualizarTrasRegistro(respuesta: unknown): Promise<void> {
    if (this.destruido) return;
    const registro = objetoAlerta(respuesta);
    const alerta = objetoAlerta(registro?.['alerta']);
    if (!registro || !idAlertaValido(registro['id']) || !idAlertaValido(this.alertaId) ||
        alerta?.['id'] !== this.alertaId) {
      this.version++; this.actuaciones.set([]); this.estado.set('error');
      this.error.set('No se pudo asociar el registro confirmado con esta alerta.'); return;
    }
    await this.consultar(registro['id']);
  }

  fechaVisible(fecha: string): string {
    return `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)} ${fecha.slice(11)}`;
  }
}
