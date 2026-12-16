import { DOCUMENT } from '@angular/common';
import { Component, HostListener, Input, OnChanges, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AvisosAlertasInternasService } from '../../core/services/avisos-alertas-internas.service';
import { AvisosAlertasInternasUiService } from '../../core/services/avisos-alertas-internas-ui.service';
import { AvisoAlertaInterna, SeguimientoAlertasInternas } from '../alertas/seguimiento-alertas-internas';

@Component({
  selector: 'app-avisos-alertas-internas',
  templateUrl: './avisos-alertas-internas.component.html',
  styleUrls: ['../avisos-incidencias/avisos-incidencias.component.scss', './avisos-alertas-internas.component.scss'],
})
export class AvisosAlertasInternasComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) perfilId = '';
  @Input({ required: true }) perfilRol = '';
  readonly interfaz = inject(AvisosAlertasInternasUiService);
  private readonly servicio = inject(AvisosAlertasInternasService);
  private readonly sesion = inject(AuthService);
  private readonly documento = inject(DOCUMENT);
  private readonly router = inject(Router);
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private version = 0;
  private esperando = false;
  private seguimiento = new SeguimientoAlertasInternas();
  private readonly alVolver = () => { if (this.documento.visibilityState === 'visible') void this.consultar(); };

  readonly alertas = signal<AvisoAlertaInterna[]>([]);
  readonly cargando = signal(false);
  readonly consultado = signal(false);
  readonly error = signal('');
  readonly errorDetalle = signal(false);
  readonly abriendo = signal<number | null>(null);
  readonly mostrarTodas = signal(false);
  readonly anuncio = signal('');
  readonly visibles = computed(() => this.mostrarTodas() ? this.alertas() : this.alertas().slice(0, 3));

  ngOnChanges(): void {
    this.detener();
    this.seguimiento = new SeguimientoAlertasInternas();
    if (!this.sesionValida()) return;
    this.documento.addEventListener('visibilitychange', this.alVolver);
    this.intervalo = setInterval(() => { void this.consultar(); }, 20000);
    void this.consultar();
  }
  ngOnDestroy(): void { this.detener(); }
  private sesionValida(): boolean {
    const perfil = this.sesion.usuario();
    return /^[1-9]\d*$/.test(this.perfilId) && ['administrador', 'seguridad'].includes(this.perfilRol)
      && perfil?.id === this.perfilId && perfil.rol === this.perfilRol;
  }
  private detener(): void {
    this.version++;
    if (this.intervalo !== null) clearInterval(this.intervalo);
    this.intervalo = null;
    this.documento.removeEventListener('visibilitychange', this.alVolver);
    this.esperando = false;
    this.interfaz.reiniciar();
    this.alertas.set([]); this.error.set(''); this.anuncio.set(''); this.errorDetalle.set(false);
    this.consultado.set(false); this.cargando.set(false); this.abriendo.set(null); this.mostrarTodas.set(false);
  }
  async consultar(): Promise<void> {
    if (!this.sesionValida()) { this.detener(); return; }
    if (this.esperando || this.documento.visibilityState !== 'visible') return;
    const version = this.version;
    this.esperando = true; this.cargando.set(true);
    try {
      const datos = await this.servicio.consultar();
      if (version !== this.version || !this.sesionValida()) return;
      const nuevas = this.seguimiento.actualizar(datos);
      this.alertas.set(datos.filter(alerta => alerta.estado !== 'ATENDIDA')
        .sort((a, b) => Number(b.estado === 'EMITIDA') - Number(a.estado === 'EMITIDA') || b.id - a.id));
      this.interfaz.total.set(this.alertas().length);
      this.interfaz.pendientes.set(this.alertas().filter(alerta => alerta.estado === 'EMITIDA').length);
      this.consultado.set(true);
      if (nuevas.length) {
        this.anuncio.set(`${nuevas.length === 1 ? 'Alerta interna pendiente de recepción' : nuevas.length + ' alertas internas pendientes de recepción'}. ${nuevas.map(a => a.tipo).join(', ')}.`);
        this.interfaz.abrir();
      }
      this.error.set(''); this.interfaz.error.set(false);
    } catch {
      if (version === this.version && this.sesionValida()) {
        this.error.set('No se pudieron actualizar las alertas internas.'); this.interfaz.error.set(true);
      }
    } finally { if (version === this.version) { this.esperando = false; this.cargando.set(false); } }
  }
  @HostListener('document:keydown.escape')
  cerrar(): void { this.interfaz.cerrar(); this.mostrarTodas.set(false); }
  async abrir(alerta: AvisoAlertaInterna): Promise<void> {
    if (!this.sesionValida() || this.abriendo() !== null) return;
    const version = this.version;
    const ruta = this.perfilRol === 'seguridad' ? '/seguridad/alertas' : '/administrador/alertas/internas';
    this.abriendo.set(alerta.id); this.errorDetalle.set(false);
    try {
      const navegada = await this.router.navigate([ruta], { queryParams: { id: alerta.id } });
      if (version !== this.version || !this.sesionValida()) return;
      if (!navegada && this.router.url.split('?')[0] !== ruta) throw new Error('No se pudo abrir la bandeja.');
      this.interfaz.actualizarBandeja.next();
      this.cerrar();
    } catch { if (version === this.version && this.sesionValida()) this.errorDetalle.set(true); }
    finally { if (version === this.version) this.abriendo.set(null); }
  }
  nombreEstado(alerta: AvisoAlertaInterna): string {
    return alerta.estado === 'EMITIDA' ? 'Sin recepción' : alerta.estado === 'RECIBIDA' ? 'Recibida' : 'En atención';
  }
}
