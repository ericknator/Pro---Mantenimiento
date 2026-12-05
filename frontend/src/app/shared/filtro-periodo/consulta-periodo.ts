import { signal } from '@angular/core';
import { errorPeriodo, PeriodoConsulta } from './periodo-consulta';

export type EstadoConsulta = 'sin-consulta' | 'cargando' | 'listo' | 'error' | 'invalido';

/** Estado local del dashboard. El cargador lo aporta el servicio real de la HU. */
export class ConsultaPeriodo<T> {
  private version = 0;
  private readonly _estado = signal<EstadoConsulta>('sin-consulta');
  private readonly _datos = signal<T | null>(null);
  private readonly _periodo = signal<PeriodoConsulta | null>(null);
  private readonly _error = signal<string | null>(null);

  readonly estado = this._estado.asReadonly();
  readonly datos = this._datos.asReadonly();
  readonly periodo = this._periodo.asReadonly();
  readonly error = this._error.asReadonly();

  constructor(private readonly consultar: (periodo: PeriodoConsulta) => Promise<T>) {}

  /** Usar al editar fechas y al destruir el dashboard para descartar respuestas anteriores. */
  invalidar(): void {
    this.version++;
    this._estado.set('sin-consulta');
    this._datos.set(null);
    this._periodo.set(null);
    this._error.set(null);
  }

  async actualizar(periodo: PeriodoConsulta): Promise<void> {
    this.invalidar();
    const version = this.version;
    const seleccion = { ...periodo };
    const error = errorPeriodo(seleccion);
    if (error) {
      this._error.set(error);
      this._estado.set('invalido');
      return;
    }
    this._periodo.set(seleccion);
    this._estado.set('cargando');
    try {
      const datos = await this.consultar({ ...seleccion });
      if (version !== this.version) return;
      if (datos === null || datos === undefined) throw new Error('Respuesta sin datos verificables.');
      this._datos.set(datos);
      this._estado.set('listo');
    } catch {
      if (version !== this.version) return;
      this._error.set('No se pudieron actualizar los indicadores. Intenta consultar nuevamente.');
      this._estado.set('error');
    }
  }
}
