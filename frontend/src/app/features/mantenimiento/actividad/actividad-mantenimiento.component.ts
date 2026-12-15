import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ActividadMantenimientoService } from '../../../core/services/actividad-mantenimiento.service';
import { PageHeroComponent } from '../../../shared/page-hero/page-hero.component';
import { RegistroMantenimiento, filtrarActividad } from '../../../shared/mantenimiento/actividad-mantenimiento';

@Component({
  selector: 'app-actividad-mantenimiento',
  imports: [PageHeroComponent, RouterLink],
  templateUrl: './actividad-mantenimiento.component.html',
  styleUrl: './actividad-mantenimiento.component.scss',
})
export class ActividadMantenimientoComponent implements OnInit, OnDestroy {
  private readonly servicio = inject(ActividadMantenimientoService);
  private readonly auth = inject(AuthService);
  private version = 0;
  readonly vista: 'correctivos' | 'historial' = inject(ActivatedRoute).snapshot.data['vista'] === 'historial' ? 'historial' : 'correctivos';
  readonly titulo = this.vista === 'historial' ? 'Historial de mantenimiento' : 'Mantenimiento correctivo';
  readonly volver = computed(() => this.auth.usuario()?.rol === 'administrador' ? '/administrador/mantenimiento' : '/mantenimiento');
  readonly subtitulo = computed(() => this.vista === 'correctivos'
    ? (this.auth.usuario()?.rol === 'administrador' ? 'Consulta las incidencias y su atención.' : 'Consulta las incidencias que tienes asignadas para su atención.')
    : (this.auth.usuario()?.rol === 'administrador' ? 'Consulta intervenciones preventivas y correctivos solucionados o cerrados.' : 'Consulta las intervenciones de tus tareas asignadas y tus correctivos solucionados o cerrados.'));
  readonly registros = signal<RegistroMantenimiento[]>([]);
  readonly avisos = signal<string[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly busqueda = signal('');
  readonly estado = signal('TODOS');
  readonly origen = signal('TODOS');
  readonly visibles = computed(() => filtrarActividad(this.registros(), this.busqueda(), this.estado(), this.origen()));
  readonly sinFecha = computed(() => this.registros().filter(r => r.fecha === null).length);

  ngOnInit(): void { void this.actualizar(); }
  ngOnDestroy(): void { this.version++; }

  async actualizar(): Promise<void> {
    const version = ++this.version;
    const perfil = this.auth.usuario();
    this.cargando.set(true); this.error.set(''); this.registros.set([]); this.avisos.set([]);
    try {
      const resultado = await this.servicio.consultar(this.vista);
      if (version !== this.version) return;
      if (!perfil || perfil.id !== this.auth.usuario()?.id || perfil.rol !== this.auth.usuario()?.rol) {
        throw new Error('La sesión cambió durante la consulta.');
      }
      this.registros.set(resultado.registros); this.avisos.set(resultado.avisos);
    } catch (error) {
      if (version !== this.version) return;
      this.error.set(error instanceof HttpErrorResponse && [401, 403].includes(error.status)
        ? 'Tu sesión no permite consultar estos registros. Revisa tu acceso.'
        : 'No se pudieron consultar los registros. Intenta actualizar nuevamente.');
    } finally { if (version === this.version) this.cargando.set(false); }
  }
  limpiar(): void { this.busqueda.set(''); this.estado.set('TODOS'); this.origen.set('TODOS'); }
  fechaTexto(fecha: string | null): string { return fecha ? fecha.split('-').reverse().join('/') : 'No disponible'; }
  rutaDetalle(registro: RegistroMantenimiento): string {
    if (registro.origen === 'PREVENTIVO') return `/mantenimiento/tarea/${registro.referenciaId}`;
    return this.auth.usuario()?.rol === 'administrador'
      ? `/administrador/incidencias/detalle/${registro.referenciaId}` : `/incidencias/detalle/${registro.referenciaId}`;
  }
}
