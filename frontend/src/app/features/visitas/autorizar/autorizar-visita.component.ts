import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import {
  TipoVisitaApi,
  UnidadResidenteItem,
  VisitaApi,
  VisitasService,
} from '../../../core/services/visitas.service';
import {
  crearFormularioAutorizacion,
  DatosAutorizacion,
  erroresAutorizacion,
  normalizarEntradaDni,
  normalizarFechaHoraCivil,
  prepararSolicitudAutorizacion,
} from '../../../shared/visitas/validacion-autorizacion';

@Component({
  selector: 'app-autorizar-visita',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './autorizar-visita.component.html',
  styleUrl: './autorizar-visita.component.scss',
})
export class AutorizarVisitaComponent implements OnInit {
  private readonly visitasService = inject(VisitasService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly form = crearFormularioAutorizacion(true);
  readonly formValor = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  readonly tipos = signal<TipoVisitaApi[]>([]);
  readonly unidades = signal<UnidadResidenteItem[]>([]);
  readonly cargandoCatalogos = signal(false);
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);
  readonly intentandoEnviar = signal(false);
  readonly creada = signal<VisitaApi | null>(null);

  readonly usuarioNombre = computed(
    () => this.authService.usuario()?.nombre ?? 'Residente'
  );

  readonly erroresCampos = computed(() => {
    const val = { ...this.form.getRawValue(), ...this.formValor() } as DatosAutorizacion;
    return erroresAutorizacion(val, true);
  });

  readonly visitanteResumen = computed(() => {
    const val = { ...this.form.getRawValue(), ...this.formValor() } as DatosAutorizacion;
    const nombre = val.nombreVisitante?.trim();
    const doc = val.documentoVisitante?.trim();
    if (!nombre) {
      return '—';
    }
    return doc ? `${nombre} · DNI ${doc}` : nombre;
  });

  readonly motivoResumen = computed(() => {
    const val = { ...this.form.getRawValue(), ...this.formValor() } as DatosAutorizacion;
    const encontrado = this.tipos().find((t) => t.id === Number(val.tipoVisitaId));
    return encontrado?.nombre ?? '—';
  });

  readonly unidadResumen = computed(() => {
    const val = { ...this.form.getRawValue(), ...this.formValor() } as DatosAutorizacion;
    const encontrada = this.unidades().find((u) => u.id === Number(val.unidadId));
    return encontrada?.etiqueta ?? '—';
  });

  readonly vigenciaResumen = computed(() => {
    const val = { ...this.form.getRawValue(), ...this.formValor() } as DatosAutorizacion;
    const d = this.visitasService.formatearFechaHora(val.vigenteDesde);
    const h = this.visitasService.formatearFechaHora(val.vigenteHasta);
    if (d === '—' || h === '—') {
      return '—';
    }
    return `${d} → ${h}`;
  });

  readonly duracionResumen = computed(() => {
    if (this.periodoInvalido()) {
      return 'Periodo inválido';
    }
    const val = { ...this.form.getRawValue(), ...this.formValor() } as DatosAutorizacion;
    const desde = normalizarFechaHoraCivil(val.vigenteDesde ?? '');
    const hasta = normalizarFechaHoraCivil(val.vigenteHasta ?? '');
    if (!desde || !hasta || hasta <= desde) {
      return '—';
    }
    const ms = new Date(`${hasta}Z`).getTime() - new Date(`${desde}Z`).getTime();
    const minutos = Math.round(ms / 60_000);
    if (minutos < 60) {
      return `${minutos} min`;
    }
    const horas = Math.floor(minutos / 60);
    const resto = minutos % 60;
    return resto > 0 ? `${horas} h ${resto} min` : `${horas} ${horas === 1 ? 'hora' : 'horas'}`;
  });

  readonly periodoInvalido = computed(() => {
    const val = { ...this.form.getRawValue(), ...this.formValor() } as DatosAutorizacion;
    const desde = normalizarFechaHoraCivil(val.vigenteDesde ?? '');
    const hasta = normalizarFechaHoraCivil(val.vigenteHasta ?? '');
    return Boolean(desde && hasta && hasta <= desde);
  });

  ngOnInit(): void {
    this.precargarFechasPorDefecto();
    void this.cargarCatalogos();
  }

  private precargarFechasPorDefecto(): void {
    const ahora = this.visitasService.ahoraLimaIso();
    const inicio = ahora.slice(0, 16);
    const fechaBase = new Date(`${ahora}Z`);
    const finDate = new Date(fechaBase.getTime() + 4 * 3_600_000);
    const finIso = finDate.toISOString().slice(0, 16);
    this.form.patchValue({
      vigenteDesde: inicio,
      vigenteHasta: finIso,
    });
  }

  async cargarCatalogos(): Promise<void> {
    this.cargandoCatalogos.set(true);
    this.error.set(null);

    try {
      const [tipos, unidades] = await Promise.all([
        this.visitasService.obtenerTiposVisita(),
        this.visitasService.obtenerUnidadesResidente(),
      ]);

      this.tipos.set(tipos);
      this.unidades.set(unidades);

      if (tipos.length > 0 && !this.form.controls.tipoVisitaId.value) {
        this.form.controls.tipoVisitaId.setValue(tipos[0].id);
      }

      if (unidades.length > 0 && !this.form.controls.unidadId.value) {
        this.form.controls.unidadId.setValue(unidades[0].id);
      }

      if (unidades.length === 0) {
        this.error.set('No se encontraron unidades asociadas a tu usuario para autorizar visitas.');
      }
    } catch (err: unknown) {
      this.error.set(
        this.visitasService.extraerMensajeError(
          err,
          'No se pudieron cargar los datos para registrar visitas.'
        )
      );
    } finally {
      this.cargandoCatalogos.set(false);
    }
  }

  actualizarDni(evento: Event): void {
    const entrada = evento.target as HTMLInputElement | null;
    if (!entrada) return;
    const dni = normalizarEntradaDni(entrada.value);
    if (entrada.value !== dni) entrada.value = dni;
    if (this.form.controls.documentoVisitante.value !== dni) {
      this.form.controls.documentoVisitante.setValue(dni);
    }
  }

  mostrarError(campo: string): string | null {
    if (campo === 'vigenteHasta' && this.periodoInvalido()) {
      return 'La fecha de fin debe ser posterior al inicio.';
    }
    const control = this.form.get(campo);
    if (!this.intentandoEnviar() && !(control?.touched || control?.dirty)) {
      return null;
    }
    return this.erroresCampos()[campo] ?? null;
  }

  async registrar(): Promise<void> {
    if (this.enviando() || this.cargandoCatalogos()) {
      return;
    }

    this.intentandoEnviar.set(true);
    this.form.markAllAsTouched();
    this.error.set(null);

    const crudo = this.form.getRawValue();
    const datos: DatosAutorizacion = {
      nombreVisitante: crudo.nombreVisitante,
      documentoVisitante: crudo.documentoVisitante,
      observacion: crudo.observacion,
      unidadId: crudo.unidadId != null ? Number(crudo.unidadId) : null,
      tipoVisitaId: crudo.tipoVisitaId != null ? Number(crudo.tipoVisitaId) : null,
      vigenteDesde: crudo.vigenteDesde,
      vigenteHasta: crudo.vigenteHasta,
    };

    const solicitud = prepararSolicitudAutorizacion(datos);
    if (!solicitud) {
      this.error.set('Revisa los campos obligatorios antes de registrar la autorización.');
      return;
    }

    this.enviando.set(true);

    try {
      const resultado = await this.visitasService.registrarVisita(solicitud);
      this.creada.set(resultado);
    } catch (err: unknown) {
      this.error.set(
        this.visitasService.extraerMensajeError(err, 'No se pudo registrar la autorización de visita.')
      );
    } finally {
      this.enviando.set(false);
    }
  }

  irAGenerarQr(): void {
    const visita = this.creada();
    if (!visita) {
      return;
    }
    void this.router.navigate(['/modulo/visitas', visita.id, 'qr'], {
      queryParams: { auto: '1' },
    });
  }

  estadoCreadaTexto(): string {
    const v = this.creada();
    if (!v) {
      return 'PREAUTORIZADA';
    }
    return this.visitasService.clasificarEstado(v);
  }

  formatearFecha(valor?: string | number[] | null): string {
    return this.visitasService.formatearFechaHora(valor);
  }

  unidadDeVisita(visita: VisitaApi): string {
    return this.visitasService.formatearUnidad(visita.unidad);
  }
}

