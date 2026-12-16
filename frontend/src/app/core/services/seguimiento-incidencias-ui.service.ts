import { Injectable, computed, inject, signal } from '@angular/core';
import { PanelAvisosService } from './panel-avisos.service';

@Injectable({ providedIn: 'root' })
export class SeguimientoIncidenciasUiService {
  private readonly paneles = inject(PanelAvisosService);
  readonly abierto = computed(() => this.paneles.activo() === 'incidencias');
  readonly verEstados = signal(false);
  readonly total = signal<number | null>(null);
  readonly error = signal(false);

  alternar(): void {
    this.verEstados.set(true);
    if (this.abierto()) this.cerrar(); else this.abrir();
  }
  abrir(automatico = false): void { this.paneles.abrir('incidencias', automatico); }
  cerrar(): void { this.paneles.cerrar('incidencias'); }
  reiniciar(): void {
    this.cerrar();
    this.verEstados.set(false);
    this.total.set(null);
    this.error.set(false);
  }
}
