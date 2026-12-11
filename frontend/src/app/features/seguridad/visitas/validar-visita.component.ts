import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { VisitasPorteriaService, mensajeErrorPorteria } from '../../../core/services/visitas-porteria.service';
import { VisitaApi, VisitasService } from '../../../core/services/visitas.service';
import { prepararConsultaPorteria, TipoIdentificadorPorteria } from '../../../shared/visitas/consulta-porteria';
import { ResultadoAccesoComponent, ResultadoAccesoVista } from '../../../shared/visitas/resultado-acceso.component';
import { IngresoActivoVista } from '../../../shared/visitas/movimientos-porteria';
import { MovimientoVisitaComponent } from './movimiento-visita.component';

@Component({
  selector: 'app-validar-visita',
  standalone: true,
  imports: [FormsModule, RouterLink, ResultadoAccesoComponent, MovimientoVisitaComponent],
  templateUrl: './validar-visita.component.html',
  styleUrl: './validar-visita.component.scss',
})
export class ValidarVisitaComponent implements OnInit, OnDestroy {
  private readonly porteria = inject(VisitasPorteriaService);
  readonly formato = inject(VisitasService);
  readonly tipo = signal<Exclude<TipoIdentificadorPorteria, 'VISITA_ID'>>('CODIGO');
  readonly identificador = signal('');
  readonly visitas = signal<VisitaApi[]>([]);
  readonly cargando = signal(false);
  readonly errorLista = signal<string | null>(null);
  readonly validando = signal(false);
  readonly errorValidacion = signal<string | null>(null);
  readonly avisoVigencia = signal<string | null>(null);
  readonly resultado = signal<ResultadoAccesoVista | null>(null);
  readonly visitaMovimientoId = signal<number | null>(null);
  readonly moviendo = signal(false);
  readonly ingresosActivos = signal<IngresoActivoVista[]>([]);
  readonly cargandoIngresos = signal(false);
  readonly errorIngresos = signal<string | null>(null);
  readonly visitasMostradas = computed(() => this.tipo() === 'DNI' && /^\d{8}$/.test(this.identificador())
    ? this.visitas().filter(v => v.documentoVisitante === this.identificador()) : this.visitas());
  private consulta = 0;
  private carga = 0;
  private cargaIngresos = 0;
  private destruido = false;
  private reloj?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    void this.cargarVisitas();
    void this.cargarIngresosActivos();
    this.reloj = setInterval(() => this.revisarVigencia(), 1000);
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.consulta++;
    this.carga++;
    this.cargaIngresos++;
    if (this.reloj) clearInterval(this.reloj);
    this.resultado.set(null);
  }

  cambiarTipo(tipo: Exclude<TipoIdentificadorPorteria, 'VISITA_ID'>): void {
    if (this.moviendo()) return;
    if (!['CODIGO', 'QR', 'DNI'].includes(tipo)) return;
    this.tipo.set(tipo);
    this.identificador.set('');
    this.limpiarResultado();
  }

  editarIdentificador(valor: string): void {
    if (this.moviendo()) return;
    this.identificador.set(this.tipo() === 'DNI' ? valor.replace(/\D/g, '').slice(0, 8) : valor.slice(0, 64));
    this.limpiarResultado();
  }

  private limpiarResultado(): void {
    this.consulta++;
    this.resultado.set(null);
    this.visitaMovimientoId.set(null);
    this.errorValidacion.set(null);
    this.avisoVigencia.set(null);
  }

  async cargarVisitas(conservarMovimiento = false): Promise<void> {
    if (this.cargando() || this.destruido || (this.moviendo() && !conservarMovimiento)) return;
    const carga = ++this.carga;
    if (!conservarMovimiento) this.limpiarResultado();
    this.cargando.set(true);
    this.errorLista.set(null);
    this.visitas.set([]);
    try {
      const visitas = await this.porteria.obtenerEsperadasHoy();
      if (!this.destruido && carga === this.carga) this.visitas.set(visitas);
    } catch (error) {
      if (!this.destruido && carga === this.carga) {
        this.errorLista.set(mensajeErrorPorteria(error, 'No se pudieron consultar las visitas esperadas.'));
      }
    } finally {
      if (!this.destruido && carga === this.carga) this.cargando.set(false);
    }
  }

  async validar(): Promise<void> {
    await this.consultar(this.tipo(), this.identificador());
  }

  async validarVisita(visitaId: number): Promise<void> {
    if (this.cargando() || this.errorLista() || !this.visitasMostradas().some(v => v.id === visitaId)) return;
    await this.consultar('VISITA_ID', String(visitaId));
  }

  private async consultar(tipo: TipoIdentificadorPorteria, valor: string): Promise<void> {
    if (this.validando() || this.moviendo() || this.destruido) return;
    this.limpiarResultado();
    let solicitud;
    try {
      solicitud = prepararConsultaPorteria(tipo, valor);
    } catch (error) {
      this.errorValidacion.set(mensajeErrorPorteria(error, 'Revisa el identificador ingresado.'));
      return;
    }
    const consulta = this.consulta;
    this.validando.set(true);
    try {
      const resultado = await this.porteria.validarAcceso(solicitud);
      if (this.destruido || consulta !== this.consulta) return;
      this.resultado.set(resultado);
      this.visitaMovimientoId.set(resultado.visitaId > 0 ? resultado.visitaId : null);
      this.revisarVigencia();
    } catch (error) {
      if (!this.destruido && consulta === this.consulta) {
        this.errorValidacion.set(mensajeErrorPorteria(error, 'No se pudo validar la autorización.'));
      }
    } finally {
      if (!this.destruido) this.validando.set(false);
    }
  }

  revisarVigencia(): void {
    const resultado = this.resultado();
    if (!resultado?.permitido) return;
    const ahora = this.formato.ahoraLimaIso();
    if (!resultado.vigenteDesde || !resultado.vigenteHasta || ahora < resultado.vigenteDesde || ahora >= resultado.vigenteHasta) {
      this.resultado.set(null);
      this.avisoVigencia.set('La confirmación ya no corresponde a una vigencia actual. Vuelve a validar antes de permitir el ingreso.');
    }
  }

  verMovimiento(visitaId: number): void {
    if (this.moviendo() || this.validando() || this.destruido) return;
    if (!this.visitasMostradas().some(v => v.id === visitaId) &&
        !this.ingresosActivos().some(v => v.evento.visita.id === visitaId)) return;
    this.limpiarResultado();
    this.visitaMovimientoId.set(visitaId);
  }

  async cargarIngresosActivos(): Promise<void> {
    if (this.cargandoIngresos() || this.destruido || this.moviendo()) return;
    const carga = ++this.cargaIngresos;
    this.cargandoIngresos.set(true);
    this.errorIngresos.set(null);
    this.ingresosActivos.set([]);
    try {
      const ingresos = await this.porteria.obtenerIngresosActivos();
      if (!this.destruido && carga === this.cargaIngresos) this.ingresosActivos.set(ingresos);
    } catch (error) {
      if (!this.destruido && carga === this.cargaIngresos) {
        this.errorIngresos.set(mensajeErrorPorteria(error, 'No se pudieron consultar los ingresos activos.'));
      }
    } finally {
      if (!this.destruido && carga === this.cargaIngresos) this.cargandoIngresos.set(false);
    }
  }

  cambiarEstadoMovimiento(ocupado: boolean): void {
    this.moviendo.set(ocupado);
    if (ocupado) {
      this.consulta++;
      this.resultado.set(null);
      this.carga++;
      this.cargando.set(false);
      this.visitas.set([]);
      this.cargaIngresos++;
      this.cargandoIngresos.set(false);
      this.ingresosActivos.set([]);
    }
  }

  refrescarTrasMovimiento(): void {
    this.moviendo.set(false);
    this.resultado.set(null);
    void this.cargarVisitas(true);
    void this.cargarIngresosActivos();
  }
}
