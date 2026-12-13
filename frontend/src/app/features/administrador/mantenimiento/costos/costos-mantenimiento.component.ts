import { Component, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CostosMantenimientoService,
  IntervencionCostoItem,
  PeriodoCostoKey,
  RangoPeriodo,
  ResumenActivoCosto,
} from '../../../../core/services/costos-mantenimiento.service';
import { errorPeriodo } from '../../../../shared/filtro-periodo/periodo-consulta';

interface ConfirmacionRegistro {
  monto: string;
  codigo: string;
  descripcion: string;
  comprobante?: string;
}

@Component({
  selector: 'app-costos-mantenimiento',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './costos-mantenimiento.component.html',
  styleUrl: './costos-mantenimiento.component.scss',
})
export class CostosMantenimientoComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly costosService = inject(CostosMantenimientoService);
  private version = 0;
  private destruido = false;
  private ruta?: Subscription;
  readonly periodoEditado = signal(false);

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly activoId = signal<number | null>(null);

  readonly periodoSeleccionado = signal<PeriodoCostoKey>('6m');
  readonly rangoPersonalizado = signal<RangoPeriodo>(this.costosService.calcularRango('6m'));
  readonly rangoActivo = signal<RangoPeriodo>(this.costosService.calcularRango('6m'));
  readonly errorRango = signal<string | null>(null);

  readonly ranking = signal<ResumenActivoCosto[]>([]);
  readonly confirmacionRegistro = signal<ConfirmacionRegistro | null>(null);

  readonly modalAbierto = signal(false);
  readonly modalClaveIntervencion = signal('');
  readonly modalMonto = signal<string | number>('');
  readonly modalFechaGasto = signal<string>('');
  readonly modalResponsable = signal<string>('');
  readonly modalComprobante = signal<string>('');
  readonly modalNota = signal<string>('');
  readonly modalMontoTocado = signal(false);

  readonly activoDetalle = computed<ResumenActivoCosto | null>(() => {
    const id = this.activoId();
    if (id === null) return null;
    return this.ranking().find((a) => a.activoId === id) ?? null;
  });

  readonly totalPeriodo = computed(() =>
    this.ranking().reduce((acc, a) => acc + a.totalCosto, 0)
  );

  readonly cantidadConCostoTotal = computed(() =>
    this.ranking().reduce((acc, a) => acc + a.cantidadConCosto, 0)
  );

  readonly activosConCostoCount = computed(() =>
    this.ranking().filter((a) => a.cantidadConCosto > 0).length
  );
  readonly informacionIncompleta = computed(() => this.ranking().some(a => a.cantidadSinCosto > 0));

  readonly mayorGasto = computed<ResumenActivoCosto | null>(() => {
    if (this.informacionIncompleta()) return null;
    const conGasto = this.ranking().filter((a) => a.totalCosto > 0);
    return conGasto.length > 0 ? conGasto[0] : null;
  });

  readonly promedioDetalle = computed(() => {
    const det = this.activoDetalle();
    if (!det || det.cantidadConCosto === 0) return 0;
    return det.totalCosto / det.cantidadConCosto;
  });

  readonly intervencionesSinCosto = computed<IntervencionCostoItem[]>(() => {
    const det = this.activoDetalle();
    if (!det) return [];
    return det.intervenciones.filter((i) => i.costo === null);
  });

  readonly modalMontoInvalido = computed(() => {
    if (!this.modalMontoTocado()) return false;
    const raw = String(this.modalMonto() ?? '').trim();
    const val = Number(raw);
    return !raw || Number.isNaN(val) || val <= 0;
  });

  readonly modalValido = computed(() => {
    const raw = String(this.modalMonto() ?? '').trim();
    const val = Number(raw);
    return (
      Boolean(this.modalClaveIntervencion()) &&
      Boolean(raw) &&
      Number.isFinite(val) &&
      val > 0 &&
      /^\d+(?:\.\d{1,2})?$/.test(raw) &&
      Boolean(this.modalFechaGasto())
    );
  });

  ngOnInit(): void {
    this.ruta = this.route.paramMap.subscribe((params) => {
      const idParam = params.get('id');
      const id = idParam === null ? null : Number(idParam);
      this.activoId.set(id);
      this.confirmacionRegistro.set(null);
      this.modalAbierto.set(false);
      if (id !== null && (!/^[1-9]\d*$/.test(idParam!) || !Number.isSafeInteger(id))) {
        this.invalidarVista(); this.error.set('El identificador del activo no es válido.'); return;
      }
      void this.cargarDatos(false);
    });
  }

  ngOnDestroy(): void { this.destruido = true; this.version++; this.ruta?.unsubscribe(); }

  private invalidarVista(): void {
    this.version++;
    this.cargando.set(false);
    this.ranking.set([]);
    this.error.set(null);
    this.confirmacionRegistro.set(null);
    this.modalAbierto.set(false);
  }

  async cargarDatos(forzar = false): Promise<void> {
    if (this.destruido || this.periodoEditado() || errorPeriodo(this.rangoActivo())) return;
    this.invalidarVista();
    const version = this.version;
    const id = this.activoId();
    const rango = { ...this.rangoActivo() };
    this.cargando.set(true);
    this.error.set(null);
    try {
      await this.costosService.cargarDatosBase(forzar);
      if (this.destruido || version !== this.version || id !== this.activoId() ||
          rango.desde !== this.rangoActivo().desde || rango.hasta !== this.rangoActivo().hasta) return;
      this.recalcularVista();
    } catch (err) {
      if (this.destruido || version !== this.version) return;
      const mensaje = err instanceof Error ? err.message : 'No se pudieron cargar los costos de mantenimiento.';
      this.error.set(mensaje);
    } finally {
      if (!this.destruido && version === this.version) this.cargando.set(false);
    }
  }

  seleccionarPeriodo(tipo: PeriodoCostoKey): void {
    if (this.destruido || !['3m', '6m', 'anio', 'personalizado'].includes(tipo)) return;
    this.periodoSeleccionado.set(tipo);
    this.errorRango.set(null);
    if (tipo !== 'personalizado') {
      const rango = this.costosService.calcularRango(tipo);
      this.rangoActivo.set(rango);
      this.rangoPersonalizado.set({ ...rango });
      this.periodoEditado.set(false);
      void this.cargarDatos(false);
    } else {
      this.invalidarVista();
      this.rangoPersonalizado.set({ ...this.rangoActivo() });
      this.periodoEditado.set(true);
    }
  }

  actualizarCampoPersonalizado(campo: keyof RangoPeriodo, valor: string): void {
    this.invalidarVista();
    this.periodoEditado.set(true);
    this.rangoPersonalizado.update((actual) => ({ ...actual, [campo]: valor }));
    this.errorRango.set(null);
  }

  aplicarRangoPersonalizado(): void {
    const rango = this.rangoPersonalizado();
    const error = errorPeriodo(rango);
    if (error) {
      this.invalidarVista(); this.periodoEditado.set(true); this.errorRango.set(error);
      return;
    }
    this.errorRango.set(null);
    this.rangoActivo.set({ ...rango });
    this.periodoEditado.set(false);
    void this.cargarDatos(false);
  }

  verDetalle(activoId: number): void {
    void this.router.navigate(['/administrador/mantenimiento/costos', activoId]);
  }

  abrirModalCosto(clavePreseleccionada?: string): void {
    const disponibles = this.intervencionesSinCosto();
    const elegida = disponibles.length > 0
      ? (clavePreseleccionada
          ? disponibles.find((i) => i.clave === clavePreseleccionada) ?? disponibles[0]
          : disponibles[0])
      : null;

    this.modalClaveIntervencion.set(elegida?.clave ?? '');
    this.modalMonto.set('');
    this.modalFechaGasto.set(elegida?.fecha ?? this.rangoActivo().hasta);
    this.modalResponsable.set(elegida?.responsable ?? '');
    this.modalComprobante.set('');
    this.modalNota.set('');
    this.modalMontoTocado.set(false);
    this.modalAbierto.set(true);
  }

  alCambiarIntervencionModal(clave: string): void {
    this.modalClaveIntervencion.set(clave);
    const encontrada = this.intervencionesSinCosto().find((i) => i.clave === clave);
    if (encontrada) {
      this.modalFechaGasto.set(encontrada.fecha);
      this.modalResponsable.set(encontrada.responsable);
    }
  }

  cerrarModalCosto(): void {
    this.modalAbierto.set(false);
  }

  guardarCostoModal(): void {
    this.modalMontoTocado.set(true);
    if (!this.modalValido()) return;

    const monto = Number(this.modalMonto());
    const clave = this.modalClaveIntervencion();
    const item = this.intervencionesSinCosto().find((i) => i.clave === clave);

    if (!item) return;
    try { this.costosService.registrarCostoIntervencion({
      clave,
      monto,
      fechaGasto: this.modalFechaGasto(),
      responsable: this.modalResponsable(),
      comprobante: this.modalComprobante(),
      nota: this.modalNota(),
    }); } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo guardar el borrador.'); return;
    }

    this.modalAbierto.set(false);
    this.recalcularVista();

    if (item) {
      this.confirmacionRegistro.set({
        monto: this.formatearMoneda(monto),
        codigo: item.codigo,
        descripcion: item.descripcion,
        comprobante: this.modalComprobante().trim() || undefined,
      });
    }
  }

  formatearMoneda(valor: number): string {
    return valor.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  formatearFechaLatam(iso: string): string {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!partes) return iso;
    return `${partes[3]}/${partes[2]}/${partes[1]}`;
  }

  formatearFechaCorta(iso: string): string {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!partes) return iso;
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const mes = meses[Number(partes[2]) - 1] ?? partes[2];
    return `${partes[3]} ${mes} ${partes[1]}`;
  }

  private recalcularVista(): void {
    const lista = this.costosService.obtenerRankingPorPeriodo(this.rangoActivo());
    this.ranking.set(lista);
  }
}
