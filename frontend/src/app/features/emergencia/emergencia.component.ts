import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { PageHeroComponent } from '../../shared/page-hero/page-hero.component';

interface LineaEmergencia {
  titulo: string;
  texto: string;
  telefono: string;
  icono: string;
}

@Component({
  selector: 'app-emergencia',
  standalone: true,
  imports: [PageHeroComponent],
  templateUrl: './emergencia.component.html',
  styleUrl: './emergencia.component.scss',
})
export class EmergenciaComponent {
  private readonly auth = inject(AuthService);

  readonly backLink = computed(() => {
    const rol = this.auth.usuario()?.rol;
    if (rol === 'mantenimiento') return '/mantenimiento/inicio';
    if (rol === 'seguridad') return '/seguridad/inicio';
    if (rol === 'administrador') return '/administrador/dashboard';
    return '/inicio';
  });

  readonly subtitulo = computed(() => {
    const rol = this.auth.usuario()?.rol;
    if (rol === 'mantenimiento') return 'Contactos de emergencia para Mantenimiento.';
    return 'Contactos de emergencia del condominio.';
  });

  readonly lineas: LineaEmergencia[] = [
    {
      titulo: 'Policía Nacional',
      texto: 'Delitos y situaciones de riesgo.',
      telefono: '105',
      icono: 'local_police',
    },
    {
      titulo: 'Bomberos',
      texto: 'Incendios y rescates.',
      telefono: '116',
      icono: 'local_fire_department',
    },
    {
      titulo: 'SAMU',
      texto: 'Emergencias médicas en Lima.',
      telefono: '106',
      icono: 'medical_services',
    },
  ];
}
