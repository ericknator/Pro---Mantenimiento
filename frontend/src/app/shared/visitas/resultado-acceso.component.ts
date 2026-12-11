import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Modelo de presentación para el adaptador de PMS-331; no define un endpoint. */
export interface ResultadoAccesoVista {
  visitaId: number;
  permitido: boolean;
  motivo: string;
  nombreVisitante?: string;
  unidad?: string;
  mensajeServidor?: string;
  vigenteDesde?: string;
  vigenteHasta?: string;
}

@Component({
  selector: 'app-resultado-acceso', standalone: true,
  template: `<section role="status" aria-live="polite" [attr.data-permitido]="permitido">
    <h3>{{ titulo }}</h3><p>{{ mensaje }}</p>
    @if (permitido && resultado; as visita) {
      <p>{{ visita.nombreVisitante }} @if (visita.unidad) { · {{ visita.unidad }} }</p>
      @if (mostrarRegistro) {
        <button type="button" (click)="solicitarIngreso()" [disabled]="registrando">Registrar ingreso</button>
      }
    }
  </section>`,
  styles: `section { padding: 1rem; border: 2px solid var(--c-muted, #64708a); border-radius: 12px; }
    section[data-permitido='true'] { border-color: var(--c-teal, #0f9488); }
    h3 { margin: 0; } button { min-height: 44px; padding: .6rem 1rem; cursor: pointer; }`,
})
export class ResultadoAccesoComponent {
  @Input() resultado: ResultadoAccesoVista | null = null;
  @Input() cargando = false;
  @Input() error = false;
  @Input() registrando = false;
  @Input() mostrarRegistro = true;
  @Output() readonly registrarIngreso = new EventEmitter<number>();
  get permitido(): boolean {
    return !this.cargando && !this.error && this.resultado?.permitido === true &&
      this.resultado.motivo === 'VIGENTE' && Number.isSafeInteger(this.resultado.visitaId) && this.resultado.visitaId > 0;
  }
  get titulo(): string { return this.permitido ? 'ACCESO PERMITIDO' : 'INGRESO NO HABILITADO'; }
  get mensaje(): string {
    if (this.cargando) return 'Comprobando la autorización con el servidor…';
    if (this.error) return 'No se pudo validar el acceso. Reintenta la consulta.';
    if (!this.resultado) return 'Valida una autorización o un código QR para conocer el resultado.';
    if (this.resultado.mensajeServidor?.trim() && (this.permitido ||
        (this.resultado.permitido === false && this.resultado.motivo === 'RECHAZADO'))) {
      return this.resultado.mensajeServidor.trim();
    }
    if (this.permitido) return 'Autorización vigente confirmada. El ingreso aún debe registrarse.';
    const motivos: Record<string, string> = {
      EXPIRADO: 'No autorizado: el código expiró.', VENCIDA: 'No autorizado: la autorización venció.',
      REVOCADO: 'No autorizado: el código fue revocado.', REVOCADA: 'No autorizado: la autorización fue revocada.',
      UTILIZADO: 'No autorizado: el código ya fue utilizado.', INVALIDO: 'No autorizado: código inválido.',
    };
    return Object.hasOwn(motivos, this.resultado.motivo) ? motivos[this.resultado.motivo] : 'No se confirmó un permiso de acceso válido.';
  }
  solicitarIngreso(): void {
    if (this.permitido && this.mostrarRegistro && !this.registrando) this.registrarIngreso.emit(this.resultado!.visitaId);
  }
}
