import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { EstadoVisualVisita, VisitaConsultaAdmin, VisitasService } from '../../../core/services/visitas.service';

const ESTADOS = {
  PROGRAMADA: 'Programada',
  VIGENTE: 'Vigente',
  EN_EDIFICIO: 'En el edificio',
  FINALIZADA: 'Finalizada',
  USADA: 'Usada',
  VENCIDA: 'Vencida',
  REVOCADA: 'Revocada',
  CANCELADA: 'Cancelada',
  INVALIDA: 'Inválida',
  SIN_VERIFICAR: 'Sin verificar',
} as const;

function normalizarBusqueda(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
}

function estadoEnAdministracion(estado: EstadoVisualVisita, codigo?: string): keyof typeof ESTADOS {
  if (estado !== 'USADA') return estado;
  switch (codigo?.toUpperCase()) {
    case 'INGRESADA': return 'EN_EDIFICIO';
    case 'FINALIZADA':
    case 'COMPLETADA':
    case 'SALIDA': return 'FINALIZADA';
    default: return estado;
  }
}

@Component({
  selector: 'app-visitas-admin',
  templateUrl: './visitas-admin.component.html',
  styleUrl: './visitas-admin.component.scss',
})
export class VisitasAdminComponent implements OnInit {
  private readonly servicio = inject(VisitasService);
  private readonly visitas = signal<VisitaConsultaAdmin[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly busqueda = signal('');
  readonly filtroEstado = signal('');
  readonly estados = Object.entries(ESTADOS);

  private readonly filas = computed(() => {
    const visitas = this.visitas();
    if (!visitas.length) return [];

    const ahora = this.servicio.ahoraLimaIso();
    return visitas.map((visita) => {
      const estadoVisual = this.servicio.clasificarEstado(visita, ahora);
      const estado = estadoEnAdministracion(estadoVisual, visita.estadoVisita?.codigo);
      return {
        id: visita.id,
        referencia: visita.codigo || `Visita #${visita.id}`,
        visitante: visita.nombreVisitante,
        unidad: visita.unidad ? this.servicio.formatearUnidad(visita.unidad) : 'Sin unidad informada',
        tipo: visita.tipoVisita?.nombre || '—',
        desde: this.servicio.formatearFechaHora(visita.vigenteDesde),
        hasta: this.servicio.formatearFechaHora(visita.vigenteHasta),
        orden: this.servicio.normalizarFechaIso(visita.vigenteDesde),
        estado,
        etiqueta: ESTADOS[estado],
      };
    }).sort((a, b) => b.orden.localeCompare(a.orden) || b.id - a.id);
  });

  readonly visibles = computed(() => {
    const texto = normalizarBusqueda(this.busqueda());
    const estado = this.filtroEstado();
    return this.filas().filter((visita) =>
      (!estado || visita.estado === estado) &&
      (!texto || normalizarBusqueda(`${visita.visitante} ${visita.unidad} ${visita.referencia}`).includes(texto))
    );
  });

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    if (this.cargando()) return;
    this.cargando.set(true);
    this.error.set(null);
    try {
      this.visitas.set(await this.servicio.obtenerVisitasAdministracion());
    } catch (error) {
      this.visitas.set([]);
      this.error.set(this.servicio.extraerMensajeError(error, 'No se pudieron consultar las visitas.'));
    } finally {
      this.cargando.set(false);
    }
  }
}
