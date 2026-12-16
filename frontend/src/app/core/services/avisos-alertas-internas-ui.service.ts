import { Injectable, computed, inject, signal } from '@angular/core';
import { PanelAvisosService } from './panel-avisos.service';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AvisosAlertasInternasUiService {
  private readonly paneles = inject(PanelAvisosService);
  readonly abierto = computed(() => this.paneles.activo() === 'alertas');
  readonly total = signal<number | null>(null);
  readonly pendientes = signal(0);
  readonly error = signal(false);
  readonly actualizarBandeja = new Subject<void>();
  abrir(): void { this.paneles.abrir('alertas'); }
  cerrar(): void { this.paneles.cerrar('alertas'); }
  alternar(): void { if (this.abierto()) this.cerrar(); else this.abrir(); }
  reiniciar(): void { this.cerrar(); this.total.set(null); this.pendientes.set(0); this.error.set(false); }
}
