import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { MANTENIMIENTO_ACTIONS } from '../../core/data/navigation.data';
import { PageHeroComponent } from '../../shared/page-hero/page-hero.component';
import { TilePanelComponent } from '../../shared/tile-panel/tile-panel.component';

@Component({
  selector: 'app-mantenimiento',
  standalone: true,
  imports: [PageHeroComponent, TilePanelComponent, RouterLink],
  templateUrl: './mantenimiento.component.html',
})
export class MantenimientoComponent {
  private readonly auth = inject(AuthService);
  readonly esResidente = computed(() => this.auth.usuario()?.rol === 'residente');
  readonly acciones = computed(() => ['mantenimiento', 'administrador'].includes(this.auth.usuario()?.rol ?? '') ? MANTENIMIENTO_ACTIONS : []);
}
