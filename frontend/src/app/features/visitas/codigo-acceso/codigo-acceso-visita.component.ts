import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import QRCode from 'qrcode';
import {
  EstadoVisualVisita,
  VisitaApi,
  VisitasService,
} from '../../../core/services/visitas.service';

@Component({
  selector: 'app-codigo-acceso-visita',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './codigo-acceso-visita.component.html',
  styleUrl: './codigo-acceso-visita.component.scss',
})
export class CodigoAccesoVisitaComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly visitasService = inject(VisitasService);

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
    return v ? this.visitasService.clasificarEstado(v) : null;
  });

  readonly subtituloVisita = computed(() => {
    const v = this.visita();
    if (!v) {
      return '';
    }
    const motivo = v.tipoVisita?.nombre ?? 'Visita';
    const doc = v.documentoVisitante ? `DNI ${v.documentoVisitante}` : 'Sin documento';
    const unidad = this.visitasService.formatearUnidad(v.unidad);
    return `${motivo} · ${doc} · ${unidad}`;
  });

  readonly puedeMostrarQrActivo = computed(() => {
    const v = this.visita();
    return Boolean(v?.codigoAcceso && this.estadoVisual() === 'VIGENTE');
  });

  ngOnInit(): void {
    const idParam = Number(this.route.snapshot.paramMap.get('id'));
    const auto = this.route.snapshot.queryParamMap.get('auto') === '1';

    if (!Number.isInteger(idParam) || idParam <= 0) {
      this.errorCarga.set('Identificador de visita no válido.');
      return;
    }

    void this.cargarDetalle(idParam, auto);
  }

  async cargarDetalle(id: number, autoGenerar = false): Promise<void> {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.errorGeneracion.set(null);

    try {
      const encontrada = await this.visitasService.obtenerVisitaPorId(id);
      this.visita.set(encontrada);

      const estado = this.visitasService.clasificarEstado(encontrada);
      if (estado === 'VIGENTE' && encontrada.codigoAcceso) {
        await this.generarImagenQr(encontrada.codigoAcceso);
      } else if (estado === 'VIGENTE' && !encontrada.codigoAcceso && autoGenerar) {
        await this.solicitarCodigo();
      }
    } catch (err: unknown) {
      this.visita.set(null);
      this.errorCarga.set(
        this.visitasService.extraerMensajeError(err, 'No se pudo cargar la autorización de visita.')
      );
    } finally {
      this.cargando.set(false);
    }
  }

  async solicitarCodigo(): Promise<void> {
    const actual = this.visita();
    if (!actual || this.generando()) {
      return;
    }

    this.generando.set(true);
    this.errorGeneracion.set(null);
    this.avisoAccion.set(null);

    try {
      const actualizada = await this.visitasService.generarCodigoAcceso(actual.id);
      this.visita.set(actualizada);

      if (actualizada.codigoAcceso) {
        await this.generarImagenQr(actualizada.codigoAcceso);
      } else {
        this.qrDataUrl.set(null);
        this.errorGeneracion.set('El servidor no devolvió un código de acceso válido.');
      }
    } catch (err: unknown) {
      this.qrDataUrl.set(null);
      this.errorGeneracion.set(
        this.visitasService.extraerMensajeError(
          err,
          'No se pudo generar el código temporal para esta autorización.'
        )
      );
    } finally {
      this.generando.set(false);
    }
  }

  private async generarImagenQr(texto: string): Promise<void> {
    const url = await QRCode.toDataURL(texto, {
      width: 280,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
    this.qrDataUrl.set(url);
  }

  async copiarCodigo(): Promise<void> {
    const codigo = this.visita()?.codigoAcceso;
    if (!codigo) {
      return;
    }

    try {
      await navigator.clipboard.writeText(codigo);
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
    } catch {
      this.avisoAccion.set(`Código de acceso: ${codigo}`);
    }
  }

  async compartirCodigo(): Promise<void> {
    const v = this.visita();
    if (!v?.codigoAcceso) {
      return;
    }

    const texto = `Pase de visita para ${v.nombreVisitante}\nCódigo: ${v.codigoAcceso}\nVálido: ${this.formatearFecha(v.vigenteDesde)} hasta ${this.formatearFecha(v.vigenteHasta)}\nUnidad: ${this.visitasService.formatearUnidad(v.unidad)}`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Código de acceso ${v.codigoAcceso}`,
          text: texto,
        });
        return;
      } catch {
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(texto);
      this.avisoAccion.set('Datos del pase copiados al portapapeles para compartir.');
      setTimeout(() => this.avisoAccion.set(null), 3000);
    } catch {
      this.avisoAccion.set('Usa el botón COPIAR para compartir el código manualmente.');
    }
  }

  descargarQr(): void {
    const url = this.qrDataUrl();
    const codigo = this.visita()?.codigoAcceso;
    if (!url || !codigo) {
      return;
    }

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `${codigo}.png`;
    enlace.click();
  }

  formatearFecha(valor?: string | number[] | null): string {
    return this.visitasService.formatearFechaHora(valor);
  }

  fechaVencimientoTexto(): string {
    const v = this.visita();
    if (!v) {
      return '';
    }
    const texto = this.visitasService.formatearFechaHora(v.vigenteHasta);
    const partes = texto.split(' ');
    return partes.length === 2 ? `${partes[0]} a las ${partes[1]}` : texto;
  }

  fechaInicioTexto(): string {
    const v = this.visita();
    if (!v) {
      return '';
    }
    const texto = this.visitasService.formatearFechaHora(v.vigenteDesde);
    const partes = texto.split(' ');
    return partes.length === 2 ? `${partes[0]} a las ${partes[1]}` : texto;
  }
}
