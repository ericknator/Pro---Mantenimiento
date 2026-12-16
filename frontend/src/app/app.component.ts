import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { AvisosIncidenciasComponent } from './shared/avisos-incidencias/avisos-incidencias.component';
import { AvisosAlertasInternasComponent } from './shared/avisos-alertas-internas/avisos-alertas-internas.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AvisosIncidenciasComponent, AvisosAlertasInternasComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  readonly usuario = inject(AuthService).usuario;
  title = 'pro-mantenimiento';
}
