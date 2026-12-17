import { NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EDIFICIO_NOMBRE } from '../../../../core/data/navigation.data';
import { IncidenciasAdminService } from '../../../../core/services/incidencias-admin.service';
import { PageHeroComponent } from '../../../../shared/page-hero/page-hero.component';
import { IncidenciaAdmin } from '../../../../models/incidencia-admin.model';

@Component({
  selector: 'app-admin-todas-incidencias',
  imports: [RouterLink, PageHeroComponent, FormsModule, NgClass],
  templateUrl: './todas.component.html',
  styleUrl: './todas.component.scss',
})
export class TodasComponent {
  private readonly service = inject(IncidenciasAdminService);
  private readonly datosRuta = inject(ActivatedRoute, { optional: true })?.snapshot.data ?? {};
  private readonly porteria = this.datosRuta['gestionPorteria'] === true;
  readonly baseIncidencias = this.porteria ? '/seguridad/incidencias' : '/administrador/incidencias';
  readonly titulo = this.datosRuta['titulo'] as string | undefined ?? 'Consultar incidencias';
  readonly vista = this.datosRuta['vista'] as string | undefined;
  eyebrow = `${EDIFICIO_NOMBRE} · ${this.porteria ? 'Portería' : 'Administración'}`;
  cargando = this.service.cargando;
  error = this.service.error;

  readonly filtroEstado = signal<string>(this.datosRuta['estadoInicial'] ?? 'Todos');
  readonly filtroPrioridad = signal<string>('Todas');
  readonly filtroUbicacion = signal<string>('Todas');
  readonly filtroCategoria = signal<string>('Todas');

  readonly estadosDisponibles = [
    'Todos',
    'Reportada',
    'Clasificada',
    'Asignada',
    'En atención',
    'Solucionada',
    'Cerrada',
    'Reabierta',
  ];

  readonly prioridadesDisponibles = ['Todas', 'Crítica', 'Alta', 'Media', 'Baja', 'Sin asignar'];

  readonly categoriasDisponibles = computed(() =>
    ['Todas', ...new Set(this.service.incidencias().map((incidencia) => incidencia.categoria))]
  );

  readonly ubicacionesDisponibles = computed(() => {
    const lista = this.service.incidencias();
    const conjunto = new Set<string>();
    for (const item of lista) {
      if (item.ubicacion?.trim()) {
        conjunto.add(item.ubicacion.trim());
      }
    }
    return ['Todas', ...Array.from(conjunto).sort()];
  });

  readonly hayFiltrosActivos = computed(() => {
    return (
      this.filtroEstado() !== 'Todos' ||
      this.filtroPrioridad() !== 'Todas' ||
      this.filtroUbicacion() !== 'Todas' ||
      this.filtroCategoria() !== 'Todas'
    );
  });

  readonly items = computed(() => {
    let resultado = this.service.incidencias();
    const estado = this.filtroEstado();
    const prioridad = this.filtroPrioridad();
    const ubicacion = this.filtroUbicacion();
    const categoria = this.filtroCategoria();

    if (estado !== 'Todos') {
      resultado = resultado.filter(
        (i) => this.claveEstado(i) === this.normalizarClave(estado)
      );
    }

    if (prioridad !== 'Todas') {
      if (prioridad === 'Sin asignar') {
        resultado = resultado.filter(
          (i) => !i.prioridad || i.prioridad.toLowerCase().includes('sin')
        );
      } else {
        resultado = resultado.filter(
          (i) => this.normalizarClave(i.prioridad) === this.normalizarClave(prioridad)
        );
      }
    }

    if (ubicacion !== 'Todas') {
      resultado = resultado.filter(
        (i) => i.ubicacion?.toLowerCase() === ubicacion.toLowerCase()
      );
    }

    if (categoria !== 'Todas') {
      resultado = resultado.filter((i) => i.categoria === categoria);
    }

    if (this.vista === 'por-prioridad') {
      const peso: Record<string, number> = { CRITICA: 4, ALTA: 3, MEDIA: 2, BAJA: 1 };
      return [...resultado].sort((a, b) => (peso[this.normalizarClave(b.prioridad)] ?? 0)
        - (peso[this.normalizarClave(a.prioridad)] ?? 0));
    }
    if (this.vista === 'por-categoria') {
      return [...resultado].sort((a, b) => a.categoria.localeCompare(b.categoria, 'es'));
    }

    return resultado;
  });

  private normalizarClave(valor: string | null | undefined): string {
    return (valor ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  }

  private claveEstado(incidencia: IncidenciaAdmin): string {
    const codigo = this.normalizarClave(incidencia.estadoCodigo);
    if (codigo) return codigo;
    // Compatibilidad con respuestas históricas que solo incluían el nombre.
    const nombre = this.normalizarClave(incidencia.estado);
    return nombre === 'SOLUCIONADA_PENDIENTE_DE_CONFIRMACION' ? 'SOLUCIONADA' : nombre;
  }

  constructor() {
    this.actualizar();
  }

  limpiarFiltros(): void {
    this.filtroEstado.set('Todos');
    this.filtroPrioridad.set('Todas');
    this.filtroUbicacion.set('Todas');
    this.filtroCategoria.set('Todas');
  }

  actualizar(): void {
    void this.service.cargar(this.porteria);
  }

  claseBadgeEstado(estado?: string | null): string {
    const est = (estado ?? '').toLowerCase().trim();
    if (est.includes('atenci') || est.includes('atencion')) return 'badge--en-atencion';
    if (est.includes('clasif')) return 'badge--clasificada';
    if (est.includes('asig')) return 'badge--asignada';
    if (est.includes('report')) return 'badge--reportada';
    if (est.includes('soluc')) return 'badge--solucionada';
    if (est.includes('cerr')) return 'badge--cerrada';
    if (est.includes('reab')) return 'badge--reabierta';
    return '';
  }

  esPrioridadAlta(prioridad?: string | null): boolean {
    return (prioridad ?? '').toLowerCase().includes('alta');
  }
}
