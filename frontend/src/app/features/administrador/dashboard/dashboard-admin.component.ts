import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  AlertaPopupItem,
  DashboardAdminService,
  PeriodoDashboard,
  ResumenDashboardAdmin,
} from '../../../core/services/dashboard-admin.service';

const POPUP_SNOOZE_KEY = 'pms_alerta_popup_pospuesta_v1';

@Component({
  selector: 'app-dashboard-admin',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard-admin.component.html',
  styleUrl: './dashboard-admin.component.scss',
})
export class DashboardAdminComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly dashboardService = inject(DashboardAdminService);

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly periodo = signal<PeriodoDashboard>('mes');
  readonly resumen = signal<ResumenDashboardAdmin | null>(null);

  readonly popupVisible = signal(false);
  readonly popupIndice = signal(0);

  readonly fechaHoyTexto = computed(() => {
    const fmt = new Intl.DateTimeFormat('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return fmt.format(new Date());
  });

  readonly mesActualTexto = computed(() => {
    const fmt = new Intl.DateTimeFormat('es-PE', {
      month: 'long',
      year: 'numeric',
    });
    const texto = fmt.format(new Date());
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  });

  readonly alertaActualPopup = computed<AlertaPopupItem | null>(() => {
    const lista = this.resumen()?.alertasPopup ?? [];
    if (lista.length === 0) return null;
    const idx = Math.min(this.popupIndice(), lista.length - 1);
    return lista[idx] ?? null;
  });

  ngOnInit(): void {
    void this.cargarDashboard(true);
  }

  async cargarDashboard(evaluarPopup = false): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const data = await this.dashboardService.cargarResumen(this.periodo());
      this.resumen.set(data);
      if (evaluarPopup && data.alertasPopup.length > 0 && !this.fuePospuesta()) {
        this.popupIndice.set(0);
        this.popupVisible.set(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo cargar el dashboard general.';
      this.error.set(msg);
    } finally {
      this.cargando.set(false);
    }
  }

  cambiarPeriodo(nuevo: PeriodoDashboard): void {
    if (this.periodo() === nuevo) return;
    this.periodo.set(nuevo);
    void this.cargarDashboard(false);
  }

  navegar(ruta: string): void {
    void this.router.navigateByUrl(ruta);
  }

  anteriorAlertaPopup(): void {
    const total = this.resumen()?.alertasPopup.length ?? 0;
    if (total <= 1) return;
    this.popupIndice.update((i) => (i - 1 + total) % total);
  }

  siguienteAlertaPopup(): void {
    const total = this.resumen()?.alertasPopup.length ?? 0;
    if (total <= 1) return;
    this.popupIndice.update((i) => (i + 1) % total);
  }

  recordarMasTarde(): void {
    try {
      sessionStorage.setItem(POPUP_SNOOZE_KEY, '1');
    } catch {
      void 0;
    }
    this.popupVisible.set(false);
  }

  cerrarPopup(): void {
    this.popupVisible.set(false);
  }

  irAVerAlerta(): void {
    this.popupVisible.set(false);
    void this.router.navigateByUrl('/administrador/alertas/activas');
  }

  formatearMoneda(valor: number): string {
    return valor.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  }

  private fuePospuesta(): boolean {
    try {
      return sessionStorage.getItem(POPUP_SNOOZE_KEY) === '1';
    } catch {
      return false;
    }
  }
}
