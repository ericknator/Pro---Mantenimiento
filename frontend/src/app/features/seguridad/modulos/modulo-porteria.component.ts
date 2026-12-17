import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ModuloApoyoComponent } from '../../../shared/modulo-apoyo/modulo-apoyo.component';
import { ModuloPorteria, VISTAS_PORTERIA } from './modulo-porteria.data';

@Component({
  selector: 'app-modulo-porteria',
  imports: [ModuloApoyoComponent],
  template: `
    <app-modulo-apoyo [vista]="vista" volver="/seguridad/inicio" volverTexto="Inicio de Portería" />
  `,
})
export class ModuloPorteriaComponent {
  private readonly modulo: ModuloPorteria = inject(ActivatedRoute).snapshot.data['modulo'];
  readonly vista = VISTAS_PORTERIA[this.modulo];
}
