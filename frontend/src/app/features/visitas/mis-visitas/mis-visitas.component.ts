import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  EstadoVisualVisita,
  VisitaApi,
  VisitasService,
} from '../../../core/services/visitas.service';

type FiltroVisita = 'todas' | 'vigentes' | 'programadas' | 'vencidas' | 'usadas';

@Component({
  selector: 'app-mis-visitas',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './mis-visitas.component.html',
  styleUrl: './mis-visitas.component.scss',
})
export class MisVisitasComponent implements OnInit, OnDestroy {
  private readonly visitasService = inject(VisitasService);
  private reloj: ReturnType<typeof setInterval> | null = null;
  private destruido = false;
  readonly ahora = signal(this.visitasService.ahoraLimaIso());

  readonly visitas = signal<VisitaApi[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly filtro = signal<FiltroVisita>('todas');

  readonly vigentesCount = computed(
    () => this.visitas().filter((v) => this.estadoDe(v) === 'VIGENTE').length
  );

  readonly programadasCount = computed(
    () => this.visitas().filter((v) => this.estadoDe(v) === 'PROGRAMADA').length
  );

  readonly vencidasCount = computed(
    () => this.visitas().filter((v) => this.estadoDe(v) === 'VENCIDA').length
  );

  readonly usadasCount = computed(
    () => this.visitas().filter((v) => this.estadoDe(v) === 'USADA').length
  );

  readonly visitasFiltradas = computed(() => {
    const f = this.filtro();
    const lista = this.visitas();

    switch (f) {
      case 'vigentes':
        return lista.filter((v) => this.estadoDe(v) === 'VIGENTE');
      case 'programadas':
        return lista.filter((v) => this.estadoDe(v) === 'PROGRAMADA');
      case 'vencidas':
        return lista.filter((v) => this.estadoDe(v) === 'VENCIDA');
      case 'usadas':
        return lista.filter((v) => this.estadoDe(v) === 'USADA');
      default:
        return lista;
    }
  });

  ngOnInit(): void {
    this.reloj = setInterval(() => this.actualizarReloj(), 1000);
    void this.cargarVisitas();
  }

  ngOnDestroy(): void {
    this.destruido = true;
    if (this.reloj !== null) clearInterval(this.reloj);
  }

  actualizarReloj(): void {
    if (!this.destruido) this.ahora.set(this.visitasService.ahoraLimaIso());
  }

  cambiarFiltro(f: FiltroVisita): void {
    this.filtro.set(f);
  }

  async cargarVisitas(): Promise<void> {
    if (this.cargando() || this.destruido) {
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    try {
      const lista = await this.visitasService.obtenerMisVisitas();
      if (this.destruido) return;
      this.actualizarReloj();
      this.visitas.set(lista);
    } catch (err: unknown) {
      if (this.destruido) return;
      this.visitas.set([]);
      this.error.set(
        this.visitasService.extraerMensajeError(err, 'No se pudieron cargar tus visitas autorizadas.')
      );
    } finally {
      if (!this.destruido) this.cargando.set(false);
    }
  }

  estadoDe(visita: VisitaApi): EstadoVisualVisita {
    return this.visitasService.clasificarEstado(visita, this.ahora());
  }

  rangoVigencia(visita: VisitaApi): string {
    const desde = this.visitasService.formatearFechaHora(visita.vigenteDesde);
    const hasta = this.visitasService.formatearFechaHora(visita.vigenteHasta);
    return `${desde} → ${hasta}`;
  }

  subtituloVisita(visita: VisitaApi): string {
    const motivo = visita.tipoVisita?.nombre ?? 'Visita';
    const doc = visita.documentoVisitante ? `DNI ${visita.documentoVisitante}` : 'Sin documento';
    return `${motivo} · ${doc}`;
  }

  etiquetaAccion(visita: VisitaApi): string {
    const estado = this.estadoDe(visita);
    if (estado === 'VIGENTE' || estado === 'PROGRAMADA') {
      return 'VER QR ›';
    }
    return 'VER DETALLE ›';
  }
}

