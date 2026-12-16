import { Injectable, signal } from '@angular/core';

type PanelAvisos = 'incidencias' | 'alertas';

@Injectable({ providedIn: 'root' })
export class PanelAvisosService {
  readonly activo = signal<PanelAvisos | null>(null);

  abrir(panel: PanelAvisos, automatico = false): void {
    if (automatico && panel === 'incidencias' && this.activo() === 'alertas') return;
    this.activo.set(panel);
  }
  cerrar(panel: PanelAvisos): void { if (this.activo() === panel) this.activo.set(null); }
}
