import { Component, DestroyRef, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AlertaInterna,
  AlertasInternasService,
} from '../../core/services/alertas-internas.service';
import { AuthService } from '../../core/services/auth.service';
import { idAlertaValido } from '../../shared/alertas/historial-actuaciones';
import { normalizarFechaHoraCivil } from '../../shared/visitas/validacion-autorizacion';
import { HistorialActuacionesComponent } from '../../shared/alertas/historial-actuaciones.component';
import { AvisosAlertasInternasUiService } from '../../core/services/avisos-alertas-internas-ui.service';

@Component({
  selector: 'app-bandeja-alertas',
  imports: [DatePipe, FormsModule, RouterLink, HistorialActuacionesComponent],
  templateUrl: './bandeja-alertas.component.html',
  styleUrl: './bandeja-alertas.component.scss',
})
export class BandejaAlertasComponent implements OnInit {
  private readonly alertasService = inject(AlertasInternasService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosAlertasInternasUiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly puedeGestionar = computed(() => this.authService.usuario()?.rol === 'seguridad');
  readonly rutaInicio = computed(() => this.puedeGestionar() ? '/seguridad/inicio' : '/administrador/dashboard');
  private recargaPendiente = false;
  private destruida = false;
  private readonly historial = viewChild(HistorialActuacionesComponent);

  readonly alertas = signal<AlertaInterna[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly filtro = signal<'todas' | 'nuevas' | 'atendidas'>('todas');

  readonly alertaSeleccionada = signal<AlertaInterna | null>(null);
  readonly procesando = signal(false);
  readonly errorAccion = signal<string | null>(null);
  readonly observacionCierre = signal('Situación atendida y controlada por seguridad.');

  readonly modoRegistrarAccion = signal(false);
  readonly tiposAccion = [
    'Verificación en el lugar',
    'Contención / medida preventiva',
    'Coordinación con mantenimiento',
    'Comunicación con residente',
    'Cierre / seguimiento',
    'Otro',
  ];
  readonly tipoAccion = signal('Verificación en el lugar');
  readonly descripcionAccion = signal('');
  readonly descripcionTocada = signal(false);
  readonly fechaHoraAccion = signal('');
  readonly consultaHistorial = (alertaId: number): Promise<unknown> =>
    this.alertasService.obtenerHistorial(alertaId);
  readonly revisionHistorial = signal(0);
  readonly bannerAccionExito = signal<string | null>(null);

  readonly actorNombre = computed(
    () => this.authService.usuario()?.nombre ?? 'Identidad no disponible'
  );

  readonly descripcionInvalida = computed(
    () => this.descripcionTocada() && !this.descripcionAccion().trim()
  );

  readonly formularioAccionValido = computed(() => {
    const descripcion = this.descripcionAccion().trim();
    return this.tiposAccion.includes(this.tipoAccion()) && descripcion.length > 0 &&
      descripcion.length <= 2000 && normalizarFechaHoraCivil(this.fechaHoraAccion()) !== null;
  });

  readonly emitidasCount = computed(() =>
    this.alertas().filter((a) => this.codigoEstado(a) === 'EMITIDA').length
  );

  readonly atendidasCount = computed(() =>
    this.alertas().filter((a) => this.codigoEstado(a) === 'ATENDIDA').length
  );

  readonly alertasFiltradas = computed(() => {
    const f = this.filtro();
    const list = this.alertas();

    if (f === 'nuevas') {
      return list.filter((a) => this.codigoEstado(a) === 'EMITIDA');
    }
    if (f === 'atendidas') {
      return list.filter((a) => this.codigoEstado(a) === 'ATENDIDA');
    }
    return list;
  });

  ngOnInit(): void {
    void this.cargarBandeja();
    this.destroyRef.onDestroy(() => {
      this.destruida = true;
      this.recargaPendiente = false;
    });
    this.avisos.actualizarBandeja.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.cargando()) this.recargaPendiente = true;
      else void this.cargarBandeja();
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const idStr = params.get('id');
      if (idStr) {
        const id = Number(idStr);
        const encontrada = this.alertas().find((a) => a.id === id);
        this.alertaSeleccionada.set(encontrada ?? null);
        this.modoRegistrarAccion.set(false);
      } else {
        this.alertaSeleccionada.set(null);
        this.modoRegistrarAccion.set(false);
      }
    });
  }

  cambiarFiltro(f: 'todas' | 'nuevas' | 'atendidas'): void {
    this.filtro.set(f);
  }

  seleccionarAlerta(alerta: AlertaInterna): void {
    this.alertaSeleccionada.set(alerta);
    this.modoRegistrarAccion.set(false);
    this.errorAccion.set(null);
    this.bannerAccionExito.set(null);
    this.observacionCierre.set('Situación atendida y controlada por seguridad.');
    void this.router.navigate([], { queryParams: { id: alerta.id } });
  }

  deseleccionarAlerta(): void {
    this.alertaSeleccionada.set(null);
    this.modoRegistrarAccion.set(false);
    this.errorAccion.set(null);
    this.bannerAccionExito.set(null);
    void this.router.navigate([], { queryParams: {} });
  }

  abrirRegistroAccion(): void {
    const alerta = this.alertaSeleccionada();
    if (!this.puedeGestionar() || this.procesando() || !alerta || this.codigoEstado(alerta) !== 'EN_ATENCION') return;
    this.errorAccion.set(null);
    this.modoRegistrarAccion.set(true);
    this.tipoAccion.set('Verificación en el lugar');
    this.descripcionAccion.set('');
    this.descripcionTocada.set(false);
    this.bannerAccionExito.set(null);
    this.fechaHoraAccion.set(this.ahoraLimaInput());
  }

  cerrarRegistroAccion(): void {
    if (this.procesando()) return;
    this.errorAccion.set(null);
    this.modoRegistrarAccion.set(false);
    this.bannerAccionExito.set(null);
  }

  onDescripcionInput(valor: string): void {
    this.descripcionAccion.set(valor);
    this.descripcionTocada.set(true);
  }

  marcarDescripcionTocada(): void {
    this.descripcionTocada.set(true);
  }

  async guardarAccion(): Promise<void> {
    const alerta = this.alertaSeleccionada();
    if (!this.puedeGestionar() || this.procesando() || !this.modoRegistrarAccion() ||
        !alerta || this.codigoEstado(alerta) !== 'EN_ATENCION') return;

    this.descripcionTocada.set(true);
    const fechaAccion = normalizarFechaHoraCivil(this.fechaHoraAccion());
    if (!fechaAccion || !this.formularioAccionValido()) {
      this.errorAccion.set('Revisa el tipo, la descripción y la fecha de la acción.');
      return;
    }

    this.procesando.set(true);
    this.errorAccion.set(null);
    this.bannerAccionExito.set(null);
    const sigueEnFormulario = () => !this.destruida && this.modoRegistrarAccion() &&
      this.alertaSeleccionada()?.id === alerta.id;

    try {
      const registro = await this.alertasService.registrarAccion(alerta.id, {
        tipo: this.tipoAccion(), descripcion: this.descripcionAccion().trim(), fechaAccion,
      });
      if (!sigueEnFormulario()) return;
      if (!idAlertaValido(registro?.id) || registro?.alerta?.id !== alerta.id) {
        this.errorAccion.set('No se pudo confirmar el guardado. Revisa el historial antes de reintentar.');
        return;
      }

      this.descripcionAccion.set('');
      this.descripcionTocada.set(false);
      this.fechaHoraAccion.set(this.ahoraLimaInput());
      this.bannerAccionExito.set(`Acción #${registro.id} registrada.`);
      await this.historial()?.actualizarTrasRegistro(registro);
    } catch (error) {
      if (!sigueEnFormulario()) return;
      const estado = error instanceof HttpErrorResponse ? error.status : 0;
      if (estado === 409) {
        this.errorAccion.set('La alerta ya no está en atención. Vuelve al detalle y actualiza la bandeja.');
      } else if (estado === 401 || estado === 403) {
        this.errorAccion.set('Tu sesión no tiene permiso para registrar acciones. Verifica tu cuenta de Portería.');
      } else if (estado === 400) {
        this.errorAccion.set('Revisa el tipo, la descripción y la fecha de la acción.');
      } else {
        this.errorAccion.set('No se pudo confirmar el guardado. Revisa el historial antes de reintentar.');
      }
    } finally {
      this.procesando.set(false);
    }
  }

  codigoFormateado(alerta: AlertaInterna): string { return `#${alerta.id}`; }

  async cargarBandeja(): Promise<void> {
    if (this.cargando()) {
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    try {
      const resultado = await this.alertasService.obtenerBandeja();
      this.alertas.set(resultado);

      const idStr = this.route.snapshot.queryParamMap.get('id');
      if (idStr) {
        const id = Number(idStr);
        const refrescada = resultado.find((a) => a.id === id);
        this.alertaSeleccionada.set(refrescada ?? null);
        if (refrescada) this.revisionHistorial.update((revision) => revision + 1);
      }
    } catch (err: unknown) {
      if (err instanceof HttpErrorResponse) {
        if (err.status === 401) {
          this.error.set('Tu sesión ha expirado. Inicia sesión nuevamente.');
        } else if (err.status === 403) {
          this.error.set('No tienes permisos de seguridad para ver la bandeja.');
        } else {
          this.error.set('No se pudieron cargar las alertas internas.');
        }
      } else {
        this.error.set('Ocurrió un error al consultar las alertas.');
      }
    } finally {
      this.cargando.set(false);
      if (this.recargaPendiente) { this.recargaPendiente = false; void this.cargarBandeja(); }
    }
  }

  async avanzarFlujo(alerta: AlertaInterna): Promise<void> {
    if (!this.puedeGestionar() || this.procesando()) {
      return;
    }

    const estado = this.codigoEstado(alerta);
    this.procesando.set(true);
    this.errorAccion.set(null);

    try {
      if (estado === 'EMITIDA') {
        const actualizada = await this.alertasService.confirmarRecepcion(alerta.id);
        this.actualizarAlertaEnLista(actualizada);
      } else if (estado === 'RECIBIDA') {
        const actualizada = await this.alertasService.actualizarEstado(alerta.id, {
          nuevoEstadoCodigo: 'EN_ATENCION',
          observacion: 'Atención iniciada por portería y seguridad.',
        });
        this.actualizarAlertaEnLista(actualizada);
      } else if (estado === 'EN_ATENCION') {
        const obs = this.observacionCierre().trim() || 'Situación atendida y controlada por seguridad.';
        const actualizada = await this.alertasService.actualizarEstado(alerta.id, {
          nuevoEstadoCodigo: 'ATENDIDA',
          observacion: obs,
        });
        this.actualizarAlertaEnLista(actualizada);
      }
    } catch {
      this.errorAccion.set('No se pudo actualizar el estado de la alerta. Inténtalo de nuevo.');
    } finally {
      this.procesando.set(false);
    }
  }

  private actualizarAlertaEnLista(actualizada: AlertaInterna): void {
    this.alertas.update((actuales) =>
      actuales.map((item) => (item.id === actualizada.id ? actualizada : item))
    );
    if (this.alertaSeleccionada()?.id === actualizada.id) {
      this.alertaSeleccionada.set(actualizada);
      this.revisionHistorial.update((revision) => revision + 1);
    }
  }

  codigoEstado(alerta: AlertaInterna): string {
    return alerta.estado?.codigo ?? 'DESCONOCIDO';
  }

  nombreEstado(alerta: AlertaInterna): string {
    return alerta.estado?.nombre ?? 'Desconocido';
  }

  esPasoCompletado(alerta: AlertaInterna, paso: number): boolean {
    const cod = this.codigoEstado(alerta);
    if (paso === 1) {
      return true;
    }
    if (paso === 2) {
      return cod === 'RECIBIDA' || cod === 'EN_ATENCION' || cod === 'ATENDIDA';
    }
    if (paso === 3) {
      return cod === 'EN_ATENCION' || cod === 'ATENDIDA';
    }
    if (paso === 4) {
      return cod === 'ATENDIDA';
    }
    return false;
  }

  private ahoraLimaInput(): string {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());

    const get = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '00';
    const hora = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hora}:${get('minute')}`;
  }

}
