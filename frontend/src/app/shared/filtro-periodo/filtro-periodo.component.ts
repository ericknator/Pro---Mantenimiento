import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorPeriodo, mesActualLima, PeriodoConsulta } from './periodo-consulta';

@Component({
  selector: 'app-filtro-periodo',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './filtro-periodo.component.html',
  styleUrl: './filtro-periodo.component.scss',
})
export class FiltroPeriodoComponent {
  private static siguienteId = 0;
  readonly id = `periodo-${FiltroPeriodoComponent.siguienteId++}`;
  readonly seleccion = signal<PeriodoConsulta>(mesActualLima());
  readonly error = signal<string | null>(null);

  @Input() cargando = false;
  @Input() etiquetaBoton = 'Actualizar indicadores';
  @Input() set periodo(valor: PeriodoConsulta | null) {
    if (valor) {
      this.seleccion.set({ ...valor });
      this.error.set(errorPeriodo(valor));
    }
  }

  @Output() readonly consultar = new EventEmitter<PeriodoConsulta>();
  @Output() readonly periodoEditado = new EventEmitter<void>();

  editar(campo: keyof PeriodoConsulta, valor: string): void {
    this.seleccion.update((actual) => ({ ...actual, [campo]: valor }));
    this.error.set(null);
    this.periodoEditado.emit();
  }

  aplicar(): void {
    const periodo = this.seleccion();
    const error = errorPeriodo(periodo);
    this.error.set(error);
    if (!error && !this.cargando) this.consultar.emit({ ...periodo });
  }
}
