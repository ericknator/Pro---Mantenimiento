import { Component, Input, OnChanges, OnDestroy, signal } from '@angular/core';
import {
  ActuacionAlertaVista, adaptarHistorialActuaciones, idAlertaValido, objetoAlerta,
} from './historial-actuaciones';

@Component({
  selector: 'app-historial-actuaciones', standalone: true,
  template: `<section aria-label="Historial de actuaciones">
    <h3>Historial de actuaciones</h3>
    <button type="button" (click)="consultar()"
      [disabled]="estado() === 'cargando' || !puedeConsultar">Actualizar historial</button>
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
                <strong>{{ actuacion.cambioEstado ? 'Cambio de estado' : 'Actuación registrada' }}</strong>
                <p>{{ fechaVisible(actuacion.creadoEn) }} · {{ actuacion.responsable }}</p>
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
  styles: `section { padding: 1rem; border: 1px solid var(--c-muted, #64708a); border-radius: 12px; }
    h3 { margin-top: 0; } button { min-height: 44px; padding: .6rem 1rem; }
    li { margin-block: 1rem; } p { overflow-wrap: anywhere; }`,
})
export class HistorialActuacionesComponent implements OnChanges, OnDestroy {
  @Input() alertaId: number | null = null;
  /** Inyectar únicamente una consulta del servicio; nunca la operación de registro. */
  @Input() cargar: ((alertaId: number) => Promise<unknown>) | null = null;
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
