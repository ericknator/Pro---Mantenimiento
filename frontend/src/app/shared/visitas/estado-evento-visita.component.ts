import { Component, Input } from '@angular/core';
import { normalizarFechaHoraCivil } from './validacion-autorizacion';

/** Subconjunto de AccesoVisitaEntity. No se crean marcas desde el cliente. */
export interface EventoVisitaVista {
  id: number;
  visita: { id: number };
  fechaIngreso: string | null;
  fechaSalida: string | null;
}

export function estadoEventoVisita(evento: EventoVisitaVista | null): 'SIN_INGRESO' | 'INCONSISTENTE' | 'EN_EL_EDIFICIO' | 'COMPLETADO' {
  if (!evento) return 'SIN_INGRESO';
  if (!Number.isSafeInteger(evento.id) || evento.id <= 0 || !Number.isSafeInteger(evento.visita?.id) || evento.visita.id <= 0) return 'INCONSISTENTE';
  const ingreso = normalizarFechaHoraCivil(evento.fechaIngreso ?? '');
  const salida = evento.fechaSalida == null ? null : normalizarFechaHoraCivil(evento.fechaSalida);
  if (!ingreso || (evento.fechaSalida != null && (!salida || salida < ingreso))) return 'INCONSISTENTE';
  return salida ? 'COMPLETADO' : 'EN_EL_EDIFICIO';
}

@Component({
  selector: 'app-estado-evento-visita', standalone: true,
  template: `<section role="status" aria-live="polite">
    <strong>{{ titulo }}</strong>
    @if (cargando) { <p>Consultando el evento…</p> }
    @else if (error) { <p>No se pudo consultar el evento. Actualiza antes de continuar.</p> }
    @else if (estado === 'INCONSISTENTE') { <p>Revisa las marcas del evento: no se puede confirmar una secuencia de ingreso y salida válida.</p> }
    @else if (estado === 'SIN_INGRESO') { <p>No hay ingreso registrado. No corresponde registrar una salida.</p> }
    @else { @if (evento; as registro) {
      <p>Evento {{ registro.id }} · Visita {{ registro.visita.id }}</p>
      <p>Ingreso: {{ fechaVisible(registro.fechaIngreso) }}</p>
      @if (estado === 'COMPLETADO') { <p>Salida: {{ fechaVisible(registro.fechaSalida) }}</p> }
    } }
  </section>`,
  styles: `section { border-left: 4px solid var(--c-teal, #0f9488); padding: .8rem 1rem; }`,
})
export class EstadoEventoVisitaComponent {
  @Input() evento: EventoVisitaVista | null = null;
  @Input() cargando = false;
  @Input() error = false;
  get estado() { return estadoEventoVisita(this.evento); }
  get titulo(): string {
    if (this.cargando) return 'Consultando movimiento';
    if (this.error) return 'Movimiento no verificado';
    return { SIN_INGRESO: 'Sin ingreso registrado', INCONSISTENTE: 'Registro inconsistente',
      EN_EL_EDIFICIO: 'En el edificio', COMPLETADO: 'Completado' }[this.estado];
  }
  fechaVisible(valor: string | null): string {
    const fecha = normalizarFechaHoraCivil(valor ?? '');
    if (!fecha) return 'Fecha no válida';
    const [dia, hora] = fecha.split('T');
    return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)} ${hora}`;
  }
}
