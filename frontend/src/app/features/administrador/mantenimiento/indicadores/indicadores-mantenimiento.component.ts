import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { errorPeriodo } from '../../../../shared/filtro-periodo/periodo-consulta';
import {
  FallaRecurrenteItem,
  IndicadoresMantenimientoApi,
  IndicadoresMantenimientoService,
  TareaPorAtender,
} from '../../../../core/services/indicadores-mantenimiento.service';

type PresetPeriodo = '3m' | '6m' | 'anio' | 'personalizado';

@Component({
  selector: 'app-indicadores-mantenimiento',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './indicadores-mantenimiento.component.html',
  styleUrl: './indicadores-mantenimiento.component.scss',
})
export class IndicadoresMantenimientoComponent implements OnInit, OnDestroy {
  private readonly indicadoresService = inject(IndicadoresMantenimientoService);
  private consultaVersion = 0;

  readonly presetActivo = signal<PresetPeriodo>('6m');
  readonly fechaInicio = signal('');
  readonly fechaFin = signal('');
  readonly customDesde = signal('');
  readonly customHasta = signal('');
  readonly errorFiltro = signal<string | null>(null);

  readonly cargando = signal(false);
  readonly errorCarga = signal<string | null>(null);
  readonly indicadores = signal<IndicadoresMantenimientoApi | null>(null);
  readonly tareasPorAtender = signal<TareaPorAtender[]>([]);
  readonly fallasRecurrentesLista = signal<FallaRecurrenteItem[]>([]);
  readonly mensajeRecalculado = signal<string | null>(null);
  readonly errorTareas = signal<string | null>(null);
  readonly errorFallas = signal<string | null>(null);
  readonly periodoEditado = signal(false);

  readonly rangoFormateado = computed(() => {
    const ini = this.fechaInicio();
    const fin = this.fechaFin();
    if (!ini || !fin) {
      return '';
    }
    return `${this.formatearFechaLatam(ini)} – ${this.formatearFechaLatam(fin)}`;
  });

  ngOnInit(): void {
    this.seleccionarPreset('6m', false);
  }

  ngOnDestroy(): void {
    this.consultaVersion++;
  }

  private invalidarConsulta(): void {
    this.consultaVersion++;
    this.cargando.set(false);
    this.indicadores.set(null);
    this.tareasPorAtender.set([]);
    this.fallasRecurrentesLista.set([]);
    this.errorCarga.set(null);
    this.errorTareas.set(null);
    this.errorFallas.set(null);
    this.mensajeRecalculado.set(null);
  }

  seleccionarPreset(preset: PresetPeriodo, mostrarBanner = true): void {
    this.presetActivo.set(preset);
    this.errorFiltro.set(null);
    this.periodoEditado.set(false);

    if (preset === 'personalizado') {
      this.customDesde.set(this.fechaInicio());
      this.customHasta.set(this.fechaFin());
      return;
    }

    const rango = this.calcularRangoPreset(preset);
    this.fechaInicio.set(rango.desde);
    this.fechaFin.set(rango.hasta);
    this.customDesde.set(rango.desde);
    this.customHasta.set(rango.hasta);
    void this.consultarPeriodo(rango.desde, rango.hasta, mostrarBanner);
  }

  editarFechaPersonalizada(campo: 'desde' | 'hasta', valor: string): void {
    this.invalidarConsulta();
    this.periodoEditado.set(true);
    if (campo === 'desde') {
      this.customDesde.set(valor);
    } else {
      this.customHasta.set(valor);
    }
    this.errorFiltro.set(null);
  }

  aplicarPersonalizado(): void {
    const desde = this.customDesde().trim();
    const hasta = this.customHasta().trim();
    const error = this.validarRango(desde, hasta);
    this.errorFiltro.set(error);

    if (error) {
      this.invalidarConsulta();
      this.periodoEditado.set(true);
      return;
    }
    if (this.cargando()) {
      return;
    }

    this.fechaInicio.set(desde);
    this.fechaFin.set(hasta);
    this.periodoEditado.set(false);
    void this.consultarPeriodo(desde, hasta, true);
  }

  reintentar(): void {
    const desde = this.fechaInicio();
    const hasta = this.fechaFin();
    if (!desde || !hasta) {
      this.seleccionarPreset('6m', false);
      return;
    }
    void this.consultarPeriodo(desde, hasta, false);
  }

  private async consultarPeriodo(
    desde: string,
    hasta: string,
    mostrarBanner: boolean
  ): Promise<void> {
    const error = this.validarRango(desde, hasta);
    if (error) {
      this.invalidarConsulta();
      this.errorFiltro.set(error);
      return;
    }
    this.invalidarConsulta();
    const version = ++this.consultaVersion;
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.indicadores.set(null);
    this.mensajeRecalculado.set(null);

    try {
      const [resultadoMetricas, resultadoTareas, resultadoFallas] = await Promise.allSettled([
        this.indicadoresService.obtenerIndicadores(desde, hasta),
        this.indicadoresService.obtenerTareasPorAtender(desde, hasta),
        this.indicadoresService.obtenerFallasRecurrentes(desde, hasta),
      ]);

      if (version !== this.consultaVersion) {
        return;
      }

      if (resultadoMetricas.status === 'rejected') throw resultadoMetricas.reason;
      const metricas = resultadoMetricas.value;
      if (!metricas || metricas.fechaInicio !== desde || metricas.fechaFin !== hasta ||
          ![metricas.pendientes, metricas.vencidas, metricas.ejecutadas, metricas.fallasRecurrentes]
            .every((valor) => Number.isSafeInteger(valor) && valor >= 0)) {
        throw new Error('La respuesta del servidor no corresponde al periodo o contiene indicadores inválidos.');
      }

      this.indicadores.set(metricas);
      if (resultadoTareas.status === 'fulfilled') this.tareasPorAtender.set(resultadoTareas.value);
      else this.errorTareas.set('No se pudo consultar el detalle de tareas. No se confirma ausencia de registros.');
      if (resultadoFallas.status === 'fulfilled') this.fallasRecurrentesLista.set(resultadoFallas.value);
      else this.errorFallas.set('No se pudo consultar el detalle de fallas recurrentes. Intenta actualizar el periodo.');

      if (mostrarBanner) {
        this.mensajeRecalculado.set(
          `Indicadores recalculados para el periodo ${this.formatearFechaLatam(desde)} – ${this.formatearFechaLatam(hasta)}.`
        );
      }
    } catch (err: unknown) {
      if (version !== this.consultaVersion) {
        return;
      }
      this.indicadores.set(null);
      this.tareasPorAtender.set([]);
      this.fallasRecurrentesLista.set([]);
      this.errorCarga.set(this.obtenerMensajeError(err));
    } finally {
      if (version === this.consultaVersion) {
        this.cargando.set(false);
      }
    }
  }

  private calcularRangoPreset(preset: '3m' | '6m' | 'anio'): { desde: string; hasta: string } {
    const hoy = this.indicadoresService.fechaHoyLima();
    const [anioActual, mesActual, diaActual] = hoy.split('-').map(Number);

    if (preset === 'anio') {
      return {
        desde: `${String(anioActual).padStart(4, '0')}-01-01`,
        hasta: hoy,
      };
    }

    const meses = preset === '3m' ? 3 : 6;
    const inicioDate = new Date(Date.UTC(anioActual, mesActual - 1 - (meses - 1), 1));
    const anioIni = inicioDate.getUTCFullYear();
    const mesIni = String(inicioDate.getUTCMonth() + 1).padStart(2, '0');
    const ultimoDiaMesActual = new Date(Date.UTC(anioActual, mesActual, 0)).getUTCDate();
    const diaFin = Math.max(diaActual, ultimoDiaMesActual);

    return {
      desde: `${String(anioIni).padStart(4, '0')}-${mesIni}-01`,
      hasta: `${String(anioActual).padStart(4, '0')}-${String(mesActual).padStart(2, '0')}-${String(diaFin).padStart(2, '0')}`,
    };
  }

  private validarRango(desde: string, hasta: string): string | null {
    return errorPeriodo({ desde, hasta });
  }

  private formatearFechaLatam(fechaCivil: string): string {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaCivil);
    if (!partes) {
      return fechaCivil;
    }
    return `${partes[3]}/${partes[2]}/${partes[1]}`;
  }

  private obtenerMensajeError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 401 || err.status === 403) {
        return 'No tienes permisos o tu sesión ha expirado. Inicia sesión como administrador.';
      }
      if (err.status === 404) {
        return 'El endpoint de indicadores aún no está disponible en el servidor.';
      }
      if (err.status === 0) {
        return 'No se pudo conectar con el servidor para consultar los indicadores.';
      }
    }
    return 'No se pudieron cargar los indicadores de mantenimiento.';
  }
}
