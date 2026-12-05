import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, signal } from '@angular/core';
import { FiltroPeriodoComponent } from '../filtro-periodo/filtro-periodo.component';
import { errorPeriodo, esFechaCivil, mesActualLima, PeriodoConsulta } from '../filtro-periodo/periodo-consulta';

/** Modelo de presentación que adapta PMS-311 al contrato de costos que publique backend. */
export interface CostosPeriodoVista {
  activoId: number;
  fechaInicio: string;
  fechaFin: string;
  moneda: string | null;
  totalAcumulado: string | null;
  intervenciones: { id: number; fecha: string; costoRegistrado: boolean }[];
}

export type CargarCostosPeriodo = (activoId: number, periodo: PeriodoConsulta) => Promise<CostosPeriodoVista>;
export type EstadoCostos = 'sin-consulta' | 'cargando' | 'sin-datos' | 'incompleta' | 'con-datos' | 'error';

export function validarRespuestaCostos(datos: CostosPeriodoVista, activoId: number, periodo: PeriodoConsulta): void {
  if (!datos || datos.activoId !== activoId || datos.fechaInicio !== periodo.desde || datos.fechaFin !== periodo.hasta ||
      !Array.isArray(datos.intervenciones)) throw new Error('La respuesta no corresponde al activo y periodo consultados.');
  const ids = new Set<number>();
  for (const item of datos.intervenciones) {
    if (!item || !Number.isSafeInteger(item.id) || item.id <= 0 || ids.has(item.id) ||
        !esFechaCivil(item.fecha) || item.fecha < periodo.desde || item.fecha > periodo.hasta ||
        typeof item.costoRegistrado !== 'boolean') throw new Error('El detalle de costos contiene registros inválidos.');
    ids.add(item.id);
  }
  if (datos.intervenciones.length === 0) {
    if (datos.totalAcumulado != null && !/^0(?:\.0{1,2})?$/.test(datos.totalAcumulado)) {
      throw new Error('Se recibió un total sin intervenciones que lo respalden.');
    }
  } else if (datos.intervenciones.every((item) => item.costoRegistrado)) {
    if (typeof datos.totalAcumulado !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(datos.totalAcumulado) ||
        typeof datos.moneda !== 'string' || !/^[A-Z]{3}$/.test(datos.moneda)) {
      throw new Error('Falta un total y una moneda verificables.');
    }
  }
}

@Component({
  selector: 'app-consulta-costos-periodo', standalone: true, imports: [FiltroPeriodoComponent],
  template: `
    <app-filtro-periodo [periodo]="periodo()" [cargando]="estado() === 'cargando'"
      etiquetaBoton="Consultar costos" (consultar)="consultar($event)" (periodoEditado)="invalidar()" />
    <section role="status" aria-live="polite">
      @switch (estado()) {
        @case ('sin-consulta') { <p>Selecciona un activo y aplica el periodo para consultar sus costos.</p> }
        @case ('cargando') { <p>Consultando los costos del activo…</p> }
        @case ('sin-datos') { <p>Este activo no tiene costos registrados en el periodo seleccionado.</p> }
        @case ('incompleta') { <p>Hay intervenciones sin costo registrado. La información está incompleta y no se muestra un total acumulado.</p> }
        @case ('con-datos') { <p>Total registrado: <strong>{{ datos()?.moneda }} {{ datos()?.totalAcumulado }}</strong></p> }
        @case ('error') { <p role="alert">{{ error() }}</p> }
      }
    </section>
  `,
})
export class ConsultaCostosPeriodoComponent implements OnChanges, OnDestroy {
  @Input() activoId: number | null = null;
  @Input() cargar: CargarCostosPeriodo | null = null;
  @Output() readonly resultado = new EventEmitter<CostosPeriodoVista | null>();
  readonly periodo = signal<PeriodoConsulta>(mesActualLima());
  readonly estado = signal<EstadoCostos>('sin-consulta');
  readonly datos = signal<CostosPeriodoVista | null>(null);
  readonly error = signal<string | null>(null);
  private version = 0;
  ngOnChanges(): void { this.invalidar(); }
  ngOnDestroy(): void { this.version++; }

  invalidar(): void {
    this.version++;
    this.datos.set(null);
    this.error.set(null);
    this.estado.set('sin-consulta');
    this.resultado.emit(null);
  }

  async consultar(periodo: PeriodoConsulta): Promise<void> {
    this.invalidar();
    const version = this.version;
    const seleccion = { ...periodo };
    const error = errorPeriodo(seleccion);
    if (error || !Number.isSafeInteger(this.activoId) || (this.activoId ?? 0) <= 0 || !this.cargar) {
      this.error.set(error ?? 'Selecciona un activo y verifica que la consulta de costos esté disponible.');
      this.estado.set('error');
      return;
    }
    const activoId = this.activoId!;
    this.periodo.set(seleccion);
    this.estado.set('cargando');
    try {
      const datos = await this.cargar(activoId, { ...seleccion });
      if (version !== this.version || activoId !== this.activoId) return;
      validarRespuestaCostos(datos, activoId, seleccion);
      const copia = { ...datos, intervenciones: datos.intervenciones.map((item) => ({ ...item })) };
      if (!copia.intervenciones.length || copia.intervenciones.some((item) => !item.costoRegistrado)) {
        copia.totalAcumulado = null;
      }
      this.datos.set(copia);
      this.estado.set(copia.intervenciones.length === 0 ? 'sin-datos' :
        copia.intervenciones.some((item) => !item.costoRegistrado) ? 'incompleta' : 'con-datos');
      this.resultado.emit(copia);
    } catch {
      if (version !== this.version || activoId !== this.activoId) return;
      this.estado.set('error');
      this.error.set('No se pudieron verificar los costos. Reintenta la consulta; no se confirma ausencia de datos.');
    }
  }
}
