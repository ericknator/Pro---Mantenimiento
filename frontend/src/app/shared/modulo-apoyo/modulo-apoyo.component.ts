import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeroComponent } from '../page-hero/page-hero.component';
import { VistaModuloApoyo } from './modulo-apoyo.data';

@Component({
  selector: 'app-modulo-apoyo',
  imports: [PageHeroComponent, RouterLink],
  templateUrl: './modulo-apoyo.component.html',
  styleUrl: './modulo-apoyo.component.scss',
})
export class ModuloApoyoComponent {
  readonly vista = input.required<VistaModuloApoyo>();
  readonly volver = input.required<string>();
  readonly volverTexto = input.required<string>();
}
