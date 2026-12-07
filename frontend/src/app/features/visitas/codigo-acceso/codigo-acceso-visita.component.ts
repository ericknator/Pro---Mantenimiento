import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import QRCode from 'qrcode';
import { EstadoVisualVisita, VisitaApi, VisitasService } from '../../../core/services/visitas.service';
import { EstadoQrVisitaComponent } from '../../../shared/visitas/estado-qr.component';

@Component({
  selector: 'app-codigo-acceso-visita',
  standalone: true,
  imports: [RouterLink, EstadoQrVisitaComponent],
  templateUrl: './codigo-acceso-visita.component.html',
  styleUrl: './codigo-acceso-visita.component.scss',
})
export class CodigoAccesoVisitaComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly visitasService = inject(VisitasService);
  private version = 0;
  private destruido = false;
  private reloj: ReturnType<typeof setInterval> | null = null;
  private avisoTimer: ReturnType<typeof setTimeout> | null = null;
  private idActual: number | null = null;

  readonly ahora = signal(this.visitasService.ahoraLimaIso());
  readonly visita = signal<VisitaApi | null>(null);
  readonly cargando = signal(false);
  readonly generando = signal(false);
  readonly errorCarga = signal<string | null>(null);
  readonly errorGeneracion = signal<string | null>(null);
  readonly qrDataUrl = signal<string | null>(null);
  readonly copiado = signal(false);
  readonly avisoAccion = signal<string | null>(null);

  readonly estadoVisual = computed<EstadoVisualVisita | null>(() => {
    const v = this.visita();
    return v ? this.visitasService.clasificarEstado(v, this.ahora()) : null;
  });
  readonly estadoEtiqueta = computed(() =>
    this.estadoVisual() === 'SIN_VERIFICAR' ? 'SIN VERIFICAR' : this.estadoVisual());
  readonly subtituloVisita = computed(() => {
    const v = this.visita();
    if (!v) return '';
    const motivo = v.tipoVisita?.nombre ?? 'Visita';
    const doc = v.documentoVisitante ? `DNI ${v.documentoVisitante}` : 'Sin documento';
    return `${motivo} · ${doc} · ${this.visitasService.formatearUnidad(v.unidad)}`;
  });
  readonly puedeSolicitarCodigo = computed(() =>
    this.estadoVisual() === 'VIGENTE' && !this.cargando() && !this.generando() && !this.errorCarga());
  readonly puedeMostrarQrActivo = computed(() => Boolean(
    this.visita()?.codigoAcceso && this.qrDataUrl() && this.estadoVisual() === 'VIGENTE' &&
    !this.cargando() && !this.generando() && !this.errorCarga() && !this.errorGeneracion()));

  ngOnInit(): void {
    this.actualizarReloj();
    this.reloj = setInterval(() => this.actualizarReloj(), 1000);
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const auto = this.route.snapshot.queryParamMap.get('auto') === '1';
    void this.cargarDetalle(id, auto);
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.version++;
    if (this.reloj !== null) clearInterval(this.reloj);
    if (this.avisoTimer !== null) clearTimeout(this.avisoTimer);
    this.qrDataUrl.set(null);
  }

  actualizarReloj(): void {
    if (this.destruido) return;
    this.ahora.set(this.visitasService.ahoraLimaIso());
    if (this.estadoVisual() !== 'VIGENTE') {
      this.qrDataUrl.set(null);
      this.copiado.set(false);
      this.avisoAccion.set(null);
    }
  }

  private esActual(version: number): boolean {
    return !this.destruido && version === this.version;
  }

  async cargarDetalle(id: number, autoGenerar = false): Promise<void> {
    if (this.destruido) return;
    const version = ++this.version;
    this.idActual = id;
    this.visita.set(null);
    this.qrDataUrl.set(null);
    this.generando.set(false);
    this.copiado.set(false);
    this.errorCarga.set(null);
    this.errorGeneracion.set(null);
    this.avisoAccion.set(null);
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.cargando.set(false);
      this.errorCarga.set('Identificador de visita no válido.');
      return;
    }
    this.cargando.set(true);
    let solicitar = false;
    try {
      const encontrada = await this.visitasService.obtenerVisitaPorId(id);
      if (!this.esActual(version)) return;
      if (!encontrada || encontrada.id !== id) throw new Error('La respuesta no corresponde a la autorización solicitada.');
      this.visita.set(encontrada);
      this.actualizarReloj();
      if (this.estadoVisual() === 'VIGENTE' && encontrada.codigoAcceso) {
        try {
          await this.generarImagenQr(encontrada.codigoAcceso, id, version);
        } catch {
          if (this.esActual(version)) this.errorGeneracion.set('No se pudo mostrar la imagen del código. Reintenta la solicitud.');
        }
      } else {
        solicitar = autoGenerar && this.estadoVisual() === 'VIGENTE';
      }
    } catch (err: unknown) {
      if (!this.esActual(version)) return;
      this.visita.set(null);
      this.qrDataUrl.set(null);
      this.errorCarga.set(this.visitasService.extraerMensajeError(err, 'No se pudo cargar la autorización de visita.'));
    } finally {
      if (this.esActual(version)) this.cargando.set(false);
    }
    if (solicitar && this.esActual(version)) await this.solicitarCodigo();
  }

  async actualizarAutorizacion(): Promise<void> {
    if (this.idActual !== null) await this.cargarDetalle(this.idActual);
  }

  async solicitarCodigo(): Promise<void> {
    if (this.destruido) return;
    this.actualizarReloj();
    const actual = this.visita();
    if (!actual || !this.puedeSolicitarCodigo()) return;
    const version = ++this.version;
    this.generando.set(true);
    this.copiado.set(false);
    this.qrDataUrl.set(null);
    this.errorGeneracion.set(null);
    this.avisoAccion.set(null);
    try {
      const actualizada = await this.visitasService.generarCodigoAcceso(actual.id);
      if (!this.esActual(version)) return;
      if (!actualizada || actualizada.id !== actual.id) throw new Error('La respuesta no corresponde a la autorización solicitada.');
      this.visita.set(actualizada);
      this.actualizarReloj();
      if (this.estadoVisual() !== 'VIGENTE') return;
      if (typeof actualizada.codigoAcceso !== 'string' || !actualizada.codigoAcceso.trim()) {
        this.errorGeneracion.set('El servidor no devolvió un código de acceso válido.');
        return;
      }
      await this.generarImagenQr(actualizada.codigoAcceso, actual.id, version);
    } catch (err: unknown) {
      if (!this.esActual(version)) return;
      this.qrDataUrl.set(null);
      this.errorGeneracion.set(err instanceof HttpErrorResponse && err.status >= 500
        ? 'El servidor no pudo completar la solicitud. No se ha confirmado un código de acceso; reintenta más tarde.'
        : this.visitasService.extraerMensajeError(err, 'No se pudo generar el código temporal para esta autorización.'));
    } finally {
      if (this.esActual(version)) this.generando.set(false);
    }
  }

  private async generarImagenQr(texto: string, id: number, version: number): Promise<void> {
    const url = await QRCode.toDataURL(texto, {
      width: 280, margin: 1, color: { dark: '#0f172a', light: '#ffffff' },
    });
    if (!this.esActual(version)) return;
    this.actualizarReloj();
    if (this.visita()?.id === id && this.visita()?.codigoAcceso === texto &&
        this.estadoVisual() === 'VIGENTE' && !this.errorCarga() && !this.errorGeneracion()) {
      this.qrDataUrl.set(url);
    }
  }

  private avisar(texto: string): void {
    this.avisoAccion.set(texto);
    if (this.avisoTimer !== null) clearTimeout(this.avisoTimer);
    this.avisoTimer = setTimeout(() => {
      if (!this.destruido) {
        this.avisoAccion.set(null);
        this.copiado.set(false);
      }
    }, 3000);
  }

  async copiarCodigo(): Promise<void> {
    this.actualizarReloj();
    if (!this.puedeMostrarQrActivo()) return;
    const codigo = this.visita()!.codigoAcceso!;
    const version = this.version;
    try {
      await navigator.clipboard.writeText(codigo);
      this.actualizarReloj();
      if (!this.esActual(version) || !this.puedeMostrarQrActivo() || this.visita()?.codigoAcceso !== codigo) return;
      this.copiado.set(true);
      this.avisar('Código copiado.');
    } catch {
      this.actualizarReloj();
      if (this.esActual(version) && this.puedeMostrarQrActivo() && this.visita()?.codigoAcceso === codigo) {
        this.avisar(`Código de acceso: ${codigo}`);
      }
    }
  }

  async compartirCodigo(): Promise<void> {
    this.actualizarReloj();
    if (!this.puedeMostrarQrActivo()) return;
    const v = this.visita()!;
    const version = this.version;
    const texto = `Pase de visita para ${v.nombreVisitante}\nCódigo: ${v.codigoAcceso}\nVálido: ${this.formatearFecha(v.vigenteDesde)} hasta ${this.formatearFecha(v.vigenteHasta)}\nUnidad: ${this.visitasService.formatearUnidad(v.unidad)}`;
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: `Código de acceso ${v.codigoAcceso}`, text: texto }); } catch { /* El usuario puede cancelar el diálogo. */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(texto);
      this.actualizarReloj();
      if (this.esActual(version) && this.puedeMostrarQrActivo() && this.visita()?.codigoAcceso === v.codigoAcceso) {
        this.avisar('Datos del pase copiados al portapapeles para compartir.');
      }
    } catch {
      this.actualizarReloj();
      if (this.esActual(version) && this.puedeMostrarQrActivo() && this.visita()?.codigoAcceso === v.codigoAcceso) {
        this.avisar('Usa el botón COPIAR para compartir el código manualmente.');
      }
    }
  }

  descargarQr(): void {
    this.actualizarReloj();
    if (!this.puedeMostrarQrActivo()) return;
    const enlace = document.createElement('a');
    enlace.href = this.qrDataUrl()!;
    enlace.download = `${this.visita()!.codigoAcceso}.png`;
    enlace.click();
  }

  formatearFecha(valor?: string | number[] | null): string {
    return this.visitasService.formatearFechaHora(valor);
  }

  fechaVencimientoTexto(): string {
    return this.visita() ? this.formatearFecha(this.visita()!.vigenteHasta) : '';
  }

  fechaInicioTexto(): string {
    return this.visita() ? this.formatearFecha(this.visita()!.vigenteDesde) : '';
  }
}

