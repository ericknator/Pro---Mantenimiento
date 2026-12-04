import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
export class IndicadoresMantenimientoComponent implements OnInit {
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

  seleccionarPreset(preset: PresetPeriodo, mostrarBanner = true): void {
    this.presetActivo.set(preset);
    this.errorFiltro.set(null);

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

    if (error || this.cargando()) {
      return;
    }

    this.fechaInicio.set(desde);
    this.fechaFin.set(hasta);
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
    const version = ++this.consultaVersion;
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.indicadores.set(null);
    this.mensajeRecalculado.set(null);

    try {
      const [metricas, tareas, fallas] = await Promise.all([
        this.indicadoresService.obtenerIndicadores(desde, hasta),
        this.indicadoresService.obtenerTareasPorAtender(desde, hasta).catch(() => [] as TareaPorAtender[]),
        this.indicadoresService.obtenerFallasRecurrentes(desde, hasta).catch(() => [] as FallaRecurrenteItem[]),
      ]);

      if (version !== this.consultaVersion) {
        return;
      }

      if (!metricas) {
        throw new Error('La respuesta del servidor no incluyó indicadores.');
      }

      this.indicadores.set(metricas);
      this.tareasPorAtender.set(tareas);
      this.fallasRecurrentesLista.set(fallas);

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
    if (!desde || !hasta) {
      return 'Selecciona la fecha inicial y la fecha final.';
    }
    if (!this.esFechaCivil(desde) || !this.esFechaCivil(hasta)) {
      return 'Ingresa fechas válidas para el periodo de consulta.';
    }
    if (hasta < desde) {
      return 'La fecha final debe ser igual o posterior a la inicial.';
    }
    return null;
  }

  private esFechaCivil(valor: string): boolean {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
    if (!partes) {
      return false;
    }
    const anio = Number(partes[1]);
    const mes = Number(partes[2]);
    const dia = Number(partes[3]);
    if (anio < 1 || mes < 1 || mes > 12 || dia < 1) {
      return false;
    }
    const bisiesto = anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0);
    const diasPorMes = [31, bisiesto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return dia <= diasPorMes[mes - 1];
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
