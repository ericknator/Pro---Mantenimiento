import { Component, computed, inject, OnInit, signal } from '@angular/core';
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
export class MisVisitasComponent implements OnInit {
  private readonly visitasService = inject(VisitasService);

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
    void this.cargarVisitas();
  }

  cambiarFiltro(f: FiltroVisita): void {
    this.filtro.set(f);
  }

  async cargarVisitas(): Promise<void> {
    if (this.cargando()) {
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    try {
      const lista = await this.visitasService.obtenerMisVisitas();
      this.visitas.set(lista);
    } catch (err: unknown) {
      this.visitas.set([]);
      this.error.set(
        this.visitasService.extraerMensajeError(err, 'No se pudieron cargar tus visitas autorizadas.')
      );
    } finally {
      this.cargando.set(false);
    }
  }

  estadoDe(visita: VisitaApi): EstadoVisualVisita {
    return this.visitasService.clasificarEstado(visita);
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
