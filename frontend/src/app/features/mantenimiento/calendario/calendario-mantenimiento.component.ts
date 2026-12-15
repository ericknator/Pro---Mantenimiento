import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CalendarioMantenimientoService } from '../../../core/services/calendario-mantenimiento.service';
import { PageHeroComponent } from '../../../shared/page-hero/page-hero.component';
import { TareaCalendario, diasCalendario, hoyCalendario, mesValido, moverMes } from '../../../shared/mantenimiento/calendario';

@Component({
  selector: 'app-calendario-mantenimiento',
  imports: [RouterLink, PageHeroComponent],
  templateUrl: './calendario-mantenimiento.component.html',
  styleUrl: './calendario-mantenimiento.component.scss',
})
export class CalendarioMantenimientoComponent implements OnInit, OnDestroy {
  private readonly servicio = inject(CalendarioMantenimientoService);
  private readonly auth = inject(AuthService);
  private version = 0;
  readonly hoy = hoyCalendario();
  readonly mes = signal(this.hoy.slice(0, 7));
  readonly dia = signal(this.hoy);
  readonly estado = signal('TODOS');
  readonly tareas = signal<TareaCalendario[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly volver = computed(() => this.auth.usuario()?.rol === 'administrador'
    ? '/administrador/mantenimiento' : '/mantenimiento');
  readonly subtitulo = computed(() => this.auth.usuario()?.rol === 'administrador'
    ? 'Consulta las fechas programadas y los responsables de las tareas preventivas.'
    : 'Consulta las fechas programadas de tus tareas preventivas asignadas.');
  readonly dias = computed(() => diasCalendario(this.mes()));
  readonly tituloMes = computed(() => {
    const [anio, mes] = this.mes().split('-').map(Number);
    return new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(anio, mes - 1, 1)));
  });
  readonly filtradas = computed(() => this.tareas().filter(t => this.estado() === 'TODOS' || t.estadoCodigo === this.estado()));
  readonly sinFecha = computed(() => this.tareas().filter(t => t.fecha === null).length);
  readonly delMes = computed(() => this.filtradas().filter(t => t.fecha?.startsWith(this.mes() + '-')));
  readonly conteos = computed(() => {
    const mapa = new Map<string, number>();
    for (const t of this.delMes()) if (t.fecha) mapa.set(t.fecha, (mapa.get(t.fecha) ?? 0) + 1);
    return mapa;
  });
  readonly delDia = computed(() => this.delMes().filter(t => t.fecha === this.dia()));

  ngOnInit(): void { void this.actualizar(); }
  ngOnDestroy(): void { this.version++; }

  async actualizar(): Promise<void> {
    const version = ++this.version;
    const perfil = this.auth.usuario();
    this.cargando.set(true);
    this.error.set('');
    this.tareas.set([]);
    try {
      const datos = await this.servicio.consultar();
      if (version !== this.version) return;
      if (!perfil || this.auth.usuario()?.id !== perfil.id || this.auth.usuario()?.rol !== perfil.rol) {
        throw new Error('La sesión cambió. Vuelve a consultar el calendario.');
      }
      this.tareas.set(datos);
    } catch (error) {
      if (version !== this.version) return;
      this.error.set(error instanceof HttpErrorResponse && [401, 403].includes(error.status)
        ? 'Tu sesión no permite consultar estas tareas. Revisa tu acceso.'
        : 'No se pudo consultar el calendario. Intenta actualizar nuevamente.');
    } finally {
      if (version === this.version) this.cargando.set(false);
    }
  }

  cambiarMes(mes: string): void {
    if (!mesValido(mes)) return;
    this.mes.set(mes);
    this.dia.set(mes === this.hoy.slice(0, 7) ? this.hoy : mes + '-01');
  }
  seleccionarMes(event: Event): void {
    const entrada = event.target as HTMLInputElement;
    if (mesValido(entrada.value)) this.cambiarMes(entrada.value);
    else entrada.value = this.mes();
  }
  mover(paso: number): void { this.cambiarMes(moverMes(this.mes(), paso)); }
  seleccionar(dia: string): void { if (this.dias().includes(dia)) this.dia.set(dia); }
  numero(dia: string): number { return Number(dia.slice(-2)); }
  fechaTexto(dia: string): string { return dia.split('-').reverse().join('/'); }
  rutaTarea(id: number): string { return `/mantenimiento/tarea/${id}`; }
}
