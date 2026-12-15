import { DOCUMENT } from '@angular/common';
import { Component, Input, OnChanges, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AvisosIncidenciasService } from '../../core/services/avisos-incidencias.service';
import { IncidenciasAdminService } from '../../core/services/incidencias-admin.service';
import { EstadoParaAviso, SeguimientoAvisosIncidencias } from '../incidencias/seguimiento-avisos';

interface AvisoIncidencia extends EstadoParaAviso { clave: number; }

@Component({
  selector: 'app-avisos-incidencias',
  templateUrl: './avisos-incidencias.component.html',
  styleUrl: './avisos-incidencias.component.scss',
})
export class AvisosIncidenciasComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) perfilId = '';
  private readonly sesion = inject(AuthService);
  private readonly servicio = inject(AvisosIncidenciasService);
  private readonly documento = inject(DOCUMENT);
  private readonly detalleAdmin = inject(IncidenciasAdminService);
  private readonly router = inject(Router);
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private version = 0;
  private esperando = false;
  private secuencia = 0;
  private seguimiento = new SeguimientoAvisosIncidencias();
  private readonly alVolver = () => { if (this.documento.visibilityState === 'visible') void this.consultar(); };

  readonly avisos = signal<AvisoIncidencia[]>([]);
  readonly error = signal('');
  readonly cargando = signal(false);
  readonly mostrarTodos = signal(false);
  readonly abriendo = signal<number | null>(null);
  readonly errorDetalle = signal<number | null>(null);
  readonly visibles = computed(() => this.mostrarTodos() ? this.avisos() : this.avisos().slice(-3));
  readonly anuncio = computed(() => {
    const aviso = this.avisos().at(-1);
    return aviso ? `${this.titulo(aviso)}: ${aviso.codigo}.` : '';
  });

  ngOnChanges(): void {
    this.detener();
    this.seguimiento = new SeguimientoAvisosIncidencias();
    if (!this.sesionValida()) return;
    this.documento.addEventListener('visibilitychange', this.alVolver);
    this.intervalo = setInterval(() => { void this.consultar(); }, 20000);
    void this.consultar();
  }
  ngOnDestroy(): void { this.detener(); }

  private sesionValida(): boolean {
    const perfil = this.sesion.usuario();
    return /^[1-9]\d*$/.test(this.perfilId) && perfil?.rol === 'administrador' && perfil.id === this.perfilId;
  }
  private detener(): void {
    this.version++;
    if (this.intervalo !== null) clearInterval(this.intervalo);
    this.intervalo = null;
    this.documento.removeEventListener('visibilitychange', this.alVolver);
    this.esperando = false;
    this.cargando.set(false);
    this.avisos.set([]);
    this.error.set('');
    this.mostrarTodos.set(false);
    this.abriendo.set(null);
    this.errorDetalle.set(null);
  }

  async consultar(): Promise<void> {
    if (!this.sesionValida()) { this.detener(); return; }
    if (this.documento.visibilityState !== 'visible' || this.esperando) return;
    const version = this.version;
    this.esperando = true;
    this.cargando.set(true);
    try {
      const datos = await this.servicio.consultar();
      if (version !== this.version || !this.sesionValida()) return;
      const cambios = this.seguimiento.actualizar(datos);
      const actuales = new Map(datos.map(dato => [dato.id, dato]));
      const vigentes = new Map(this.avisos().filter(aviso => {
        const actual = actuales.get(aviso.id);
        return actual?.estado === aviso.estado && actual.responsableId === aviso.responsableId;
      }).map(aviso => [aviso.id, { ...aviso, ...actuales.get(aviso.id)! }]));
      for (const cambio of cambios) {
        vigentes.delete(cambio.id);
        vigentes.set(cambio.id, { ...cambio, clave: ++this.secuencia });
      }
      this.avisos.set([...vigentes.values()]);
      if (!this.avisos().some(aviso => aviso.clave === this.errorDetalle())) this.errorDetalle.set(null);
      this.error.set('');
    } catch {
      if (version === this.version && this.sesionValida()) this.error.set('No se pudieron actualizar los avisos de incidencias.');
    } finally {
      if (version === this.version) { this.esperando = false; this.cargando.set(false); }
    }
  }
  cerrar(clave: number): void {
    this.avisos.update(avisos => avisos.filter(aviso => aviso.clave !== clave));
    if (this.errorDetalle() === clave) this.errorDetalle.set(null);
  }
  cerrarTodos(): void { this.avisos.set([]); this.mostrarTodos.set(false); this.errorDetalle.set(null); }
  async abrir(aviso: AvisoIncidencia): Promise<void> {
    if (!this.sesionValida() || this.abriendo() !== null) return;
    const version = this.version;
    this.abriendo.set(aviso.clave);
    this.errorDetalle.set(null);
    try {
      const detalle = await this.detalleAdmin.consultarDetalle(String(aviso.id));
      if (version !== this.version || !this.sesionValida()) return;
      this.detalleAdmin.incidencias.update(lista => lista.some(item => item.id === detalle.id)
        ? lista.map(item => item.id === detalle.id ? detalle : item) : [...lista, detalle]);
      await this.router.navigate(['/administrador/incidencias/detalle', aviso.id]);
      if (version === this.version && this.sesionValida()) this.cerrar(aviso.clave);
    } catch {
      if (version === this.version && this.sesionValida()) this.errorDetalle.set(aviso.clave);
    } finally { if (version === this.version) this.abriendo.set(null); }
  }
  titulo(aviso: EstadoParaAviso): string { return aviso.estado === 'EN_ATENCION' ? 'Atención iniciada' : 'Solución registrada'; }
  detalle(aviso: EstadoParaAviso): string {
    return aviso.estado === 'EN_ATENCION' ? 'La incidencia está en atención.' : 'La incidencia tiene una solución registrada.';
  }
}
