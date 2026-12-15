import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { RolUsuario } from '../../models/usuario.model';
import { PageHeroComponent } from '../../shared/page-hero/page-hero.component';

const ROLES: Record<RolUsuario, string> = {
  residente: 'Residente', administrador: 'Administrador', mantenimiento: 'Personal de mantenimiento', seguridad: 'Portería y seguridad',
};
const ACCESOS: Record<RolUsuario, { inicio: string; ruta: string; texto: string }> = {
  residente: { inicio: '/inicio', ruta: '/incidencias/mis-incidencias', texto: 'Mis incidencias' },
  administrador: { inicio: '/administrador/dashboard', ruta: '/administrador/residentes', texto: 'Gestión de usuarios' },
  mantenimiento: { inicio: '/mantenimiento/inicio', ruta: '/mantenimiento/tareas-asignadas', texto: 'Mis tareas preventivas' },
  seguridad: { inicio: '/seguridad/inicio', ruta: '/seguridad/visitas', texto: 'Control de visitas' },
};

@Component({
  selector: 'app-mi-perfil',
  imports: [PageHeroComponent, RouterLink],
  template: `
    <app-page-hero title="Mi perfil" subtitle="Consulta los datos de tu cuenta." [backLink]="acceso()?.inicio || '/inicio'" backLabel="Volver al inicio" tone="dark" />
    @if (usuario(); as perfil) {
      <section class="panel perfil" aria-label="Datos de mi cuenta">
        <header><span class="avatar" aria-hidden="true">{{ iniciales() }}</span><div><h2>{{ perfil.nombre || 'Nombre no disponible' }}</h2><p>{{ nombreRol() }}</p></div></header>
        <dl>
          <div><dt>Nombre completo</dt><dd>{{ perfil.nombre || 'No disponible' }}</dd></div>
          <div><dt>Correo electrónico</dt><dd>{{ perfil.correo || 'No disponible' }}</dd></div>
          <div><dt>Rol</dt><dd>{{ nombreRol() }}</dd></div>
          @if (perfil.rol === 'residente') { <div><dt>Unidad</dt><dd>{{ perfil.unidad || 'No disponible en los datos de la cuenta' }}</dd></div> }
        </dl>
        <p class="nota">Si necesitas corregir tus datos, comunícate con la administración del condominio.</p>
        @if (acceso(); as enlace) { <a class="btn" [routerLink]="enlace.ruta">{{ enlace.texto }}</a> }
      </section>
    } @else { <section class="panel perfil"><p role="status">No hay datos de una sesión activa.</p><a class="btn" routerLink="/login">Ir a iniciar sesión</a></section> }
  `,
  styles: `
    :host { display: grid; gap: 24px; }
    .perfil { max-width: 760px; padding: 28px; }
    header { display: flex; align-items: center; gap: 18px; padding-bottom: 22px; border-bottom: 1px solid #e2e8f0; }
    header h2 { margin: 0; font-size: 1.25rem; overflow-wrap: anywhere; }
    header p { margin: 6px 0 0; color: var(--c-muted); }
    .avatar { display: grid; place-items: center; flex: 0 0 64px; height: 64px; border-radius: 50%; background: #eff6ff; color: var(--c-primary); font-size: 1.4rem; font-weight: 700; }
    dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin: 24px 0; }
    dt { font-size: .8rem; color: var(--c-muted); margin-bottom: 6px; } dd { margin: 0; overflow-wrap: anywhere; font-weight: 600; }
    .nota { color: var(--c-muted); font-size: .85rem; line-height: 1.5; margin: 0 0 20px; }
    @media (max-width: 540px) { dl { grid-template-columns: 1fr; } .perfil { padding: 20px; } }
  `,
})
export class MiPerfilComponent {
  readonly usuario = inject(AuthService).usuario;
  readonly nombreRol = computed(() => { const rol = this.usuario()?.rol; return rol ? ROLES[rol] : 'No disponible'; });
  readonly acceso = computed(() => { const rol = this.usuario()?.rol; return rol ? ACCESOS[rol] : null; });
  readonly iniciales = computed(() => this.usuario()?.nombre.trim().split(/\s+/).slice(0, 2).map(n => n[0] || '').join('').toLocaleUpperCase('es-PE') || '?');
}
