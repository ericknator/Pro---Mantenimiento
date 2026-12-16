import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NOTIFICACIONES_ITEM } from '../../core/data/navigation.data';
import { AuthService } from '../../core/services/auth.service';
import { SeguimientoIncidenciasUiService } from '../../core/services/seguimiento-incidencias-ui.service';
import { AvisosAlertasInternasUiService } from '../../core/services/avisos-alertas-internas-ui.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  usuario = this.auth.usuario;
  etiqueta = input('');
  notificaciones = NOTIFICACIONES_ITEM;
  readonly seguimiento = inject(SeguimientoIncidenciasUiService);
  readonly alertasInternas = inject(AvisosAlertasInternasUiService);

  salir(): void {
    this.auth.salir();
    this.router.navigateByUrl('/login');
  }
}
