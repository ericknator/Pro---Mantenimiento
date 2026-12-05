import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';

@Component({
  selector: 'app-errores-autorizacion', standalone: true,
  template: `
    @if (formulario?.invalid && (enviado || formulario?.touched)) {
      <section role="alert" class="validacion">
        <strong>Revisa los datos de la autorización</strong>
        <ul>@for (mensaje of mensajes; track mensaje) { <li>{{ mensaje }}</li> }</ul>
      </section>
    }
  `,
  styles: `.validacion { color: var(--c-danger, #b42323); } ul { padding-left: 1.3rem; }`,
})
export class ErroresAutorizacionComponent {
  @Input() formulario: FormGroup | null = null;
  @Input() enviado = false;
  get mensajes(): string[] {
    const errores: unknown = this.formulario?.errors?.['autorizacion'];
    return errores && typeof errores === 'object' ? Object.values(errores) as string[] : [];
  }
}
