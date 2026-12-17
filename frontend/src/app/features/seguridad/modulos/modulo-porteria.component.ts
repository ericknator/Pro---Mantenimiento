import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeroComponent } from '../../../shared/page-hero/page-hero.component';
import { ModuloPorteria, VISTAS_PORTERIA } from './modulo-porteria.data';

@Component({
  selector: 'app-modulo-porteria',
  imports: [PageHeroComponent, RouterLink],
  templateUrl: './modulo-porteria.component.html',
  styleUrl: './modulo-porteria.component.scss',
})
export class ModuloPorteriaComponent {
  private readonly modulo: ModuloPorteria = inject(ActivatedRoute).snapshot.data['modulo'];
  readonly vista = VISTAS_PORTERIA[this.modulo];
  readonly emergencia = this.modulo === 'emergencia';
}
