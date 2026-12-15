import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SeguimientoIncidenciasUiService {
  readonly abierto = signal(false);
  readonly verEstados = signal(false);
  readonly total = signal<number | null>(null);
  readonly error = signal(false);

  alternar(): void {
    this.verEstados.set(true);
    this.abierto.update(abierto => !abierto);
  }
  reiniciar(): void {
    this.abierto.set(false);
    this.verEstados.set(false);
    this.total.set(null);
    this.error.set(false);
  }
}
