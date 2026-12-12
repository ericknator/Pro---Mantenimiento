import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AlertaInterna,
  AlertasInternasService,
} from '../../core/services/alertas-internas.service';
import { AuthService } from '../../core/services/auth.service';

export interface AccionRealizadaLocal {
  id: number;
  alertaId: number;
  tipo: string;
  descripcion: string;
  fechaHora: string;
  registradoPor: string;
  registradaEn: string;
  reciente?: boolean;
}

export interface EventoTimelineAlerta {
  id: string;
  color: 'verde' | 'ambar' | 'azul' | 'rojo';
  fechaTexto: string;
  titulo: string;
  detalle?: string;
  pie: string;
  resaltado?: boolean;
  orden: string;
}

@Component({
  selector: 'app-bandeja-alertas',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './bandeja-alertas.component.html',
  styleUrl: './bandeja-alertas.component.scss',
})
export class BandejaAlertasComponent implements OnInit {
  private readonly alertasService = inject(AlertasInternasService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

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
  readonly accionesRegistradas = signal<AccionRealizadaLocal[]>([]);
  readonly bannerAccionExito = signal<string | null>(null);

  readonly actorNombre = computed(
    () => this.authService.usuario()?.nombre ?? 'Portería Seguridad'
  );

  readonly descripcionInvalida = computed(
    () => this.descripcionTocada() && !this.descripcionAccion().trim()
  );

  readonly formularioAccionValido = computed(
    () =>
      Boolean(
        this.tipoAccion().trim() &&
          this.descripcionAccion().trim() &&
          this.fechaHoraAccion().trim()
      )
  );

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
    this.route.queryParamMap.subscribe((params) => {
      const idStr = params.get('id');
      if (idStr) {
        const id = Number(idStr);
        const encontrada = this.alertas().find((a) => a.id === id);
        if (encontrada) {
          this.alertaSeleccionada.set(encontrada);
        }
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
    this.modoRegistrarAccion.set(true);
    this.tipoAccion.set('Verificación en el lugar');
    this.descripcionAccion.set('');
    this.descripcionTocada.set(false);
    this.bannerAccionExito.set(null);
    this.fechaHoraAccion.set(this.ahoraLimaInput());
  }

  cerrarRegistroAccion(): void {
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

  guardarAccion(): void {
    const alerta = this.alertaSeleccionada();
    this.descripcionTocada.set(true);

    if (!alerta || !this.formularioAccionValido()) {
      return;
    }

    const ahoraInput = this.ahoraLimaInput();
    const horaRegistro = ahoraInput.slice(11, 16);
    const nueva: AccionRealizadaLocal = {
      id: Date.now(),
      alertaId: alerta.id,
      tipo: this.tipoAccion().trim(),
      descripcion: this.descripcionAccion().trim(),
      fechaHora: this.fechaHoraAccion().trim(),
      registradoPor: this.actorNombre(),
      registradaEn: horaRegistro,
      reciente: true,
    };

    this.accionesRegistradas.update((actuales) => [
      nueva,
      ...actuales.map((a) => ({ ...a, reciente: false })),
    ]);

    this.bannerAccionExito.set(
      `Acción registrada y asociada al historial de la alerta ${this.codigoFormateado(alerta)} · ${horaRegistro}`
    );
    this.tipoAccion.set('');
    this.descripcionAccion.set('');
    this.descripcionTocada.set(false);
    this.fechaHoraAccion.set(ahoraInput);
  }

  timelineAlerta(alerta: AlertaInterna): EventoTimelineAlerta[] {
    const eventos: EventoTimelineAlerta[] = [];

    eventos.push({
      id: `emitida-${alerta.id}`,
      color: 'rojo',
      fechaTexto: this.formatearFechaHoraLinea(alerta.fechaEmision),
      titulo: `Alerta emitida · ${alerta.tipoAlerta.nombre}`,
      pie: 'Residente Prueba',
      orden: alerta.fechaEmision || '',
    });

    if (this.esPasoCompletado(alerta, 2)) {
      const fRec = alerta.fechaRecepcion || alerta.actualizadoEn;
      eventos.push({
        id: `recibida-${alerta.id}`,
        color: 'azul',
        fechaTexto: this.formatearFechaHoraLinea(fRec),
        titulo: 'Recepción confirmada por portería',
        pie: this.actorNombre(),
        orden: fRec || '',
      });
    }

    if (this.esPasoCompletado(alerta, 3)) {
      eventos.push({
        id: `atencion-${alerta.id}`,
        color: 'ambar',
        fechaTexto: this.formatearFechaHoraLinea(alerta.actualizadoEn),
        titulo: 'Estado actualizado a EN ATENCIÓN',
        pie: this.actorNombre(),
        orden: alerta.actualizadoEn || '',
      });
    }

    if (this.esPasoCompletado(alerta, 4)) {
      eventos.push({
        id: `atendida-${alerta.id}`,
        color: 'verde',
        fechaTexto: this.formatearFechaHoraLinea(alerta.actualizadoEn),
        titulo: 'Estado actualizado a ATENDIDA',
        pie: this.actorNombre(),
        orden: alerta.actualizadoEn || '',
      });
    }

    for (const acc of this.accionesRegistradas()) {
      if (acc.alertaId !== alerta.id) {
        continue;
      }
      eventos.push({
        id: `accion-${acc.id}`,
        color: 'verde',
        fechaTexto: this.formatearFechaHoraLinea(acc.fechaHora),
        titulo: `Acción: ${acc.tipo}`,
        detalle: acc.descripcion,
        pie: `${acc.registradoPor} · registrada ${acc.registradaEn}`,
        resaltado: acc.reciente,
        orden: `9999-${acc.id}`,
      });
    }

    return eventos.sort((a, b) => b.orden.localeCompare(a.orden));
  }

  codigoFormateado(alerta: AlertaInterna): string {
    return `ALT-2026-${String(alerta.id).padStart(4, '0')}`;
  }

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
        if (refrescada) {
          this.alertaSeleccionada.set(refrescada);
        }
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
    }
  }

  async avanzarFlujo(alerta: AlertaInterna): Promise<void> {
    if (this.procesando()) {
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
    this.alertaSeleccionada.set(actualizada);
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

  private formatearFechaHoraLinea(valor: string | null | undefined): string {
    if (!valor) {
      return '—';
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(valor.trim());
    if (!match) {
      return valor;
    }
    return `${match[4]}:${match[5]} · ${match[3]}/${match[2]}/${match[1]}`;
  }
}
