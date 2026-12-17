import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ModuloApoyoComponent } from '../../../shared/modulo-apoyo/modulo-apoyo.component';
import { ModuloAdmin, VISTAS_ADMIN } from './modulo-admin.data';

@Component({
  selector: 'app-modulo-admin',
  imports: [ModuloApoyoComponent],
  template: `
    <app-modulo-apoyo [vista]="vista" volver="/administrador/dashboard" volverTexto="Inicio de Administración" />
  `,
})
export class ModuloAdminComponent {
  private readonly modulo: ModuloAdmin = inject(ActivatedRoute).snapshot.data['modulo'];
  readonly vista = VISTAS_ADMIN[this.modulo];
}
