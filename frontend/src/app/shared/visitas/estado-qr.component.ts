import { Component, Input } from '@angular/core';

const MENSAJES_QR: Record<string, string> = {
  VIGENTE: 'La autorización está vigente. El servidor debe confirmar la emisión del código.',
  PROGRAMADA: 'La autorización aún no inicia su vigencia. El código de acceso no está habilitado.',
  VENCIDA: 'No se generó un código de acceso: la autorización venció.',
  REVOCADA: 'La autorización fue revocada. El código de acceso no está habilitado.',
  CANCELADA: 'La autorización fue cancelada. El código de acceso no está habilitado.',
  USADA: 'El acceso de esta autorización ya fue utilizado.',
  INVALIDA: 'La autorización no es válida para generar un código de acceso.',
};

/** Mensajes del estado adaptado de la visita; no autoriza ni emite códigos. */
@Component({
  selector: 'app-estado-qr-visita', standalone: true,
  template: `<section role="status" aria-live="polite" [attr.data-estado]="estadoVisible">
    <strong>{{ titulo }}</strong><p>{{ mensaje }}</p>
  </section>`,
  styles: `section { border-left: 4px solid var(--c-muted, #64708a); padding: .8rem 1rem; }
    section[data-estado='VIGENTE'] { border-color: var(--c-teal, #0f9488); }
    p { margin-bottom: 0; }`,
})
export class EstadoQrVisitaComponent {
  @Input() estado: string | null = null;
  @Input() cargando = false;
  @Input() error = false;
  get estadoVisible(): string {
    if (this.cargando) return 'CONSULTANDO';
    if (this.error) return 'ERROR';
    return this.estado && Object.hasOwn(MENSAJES_QR, this.estado) ? this.estado : 'SIN_VERIFICAR';
  }
  get puedeSolicitar(): boolean { return this.estadoVisible === 'VIGENTE'; }
  get titulo(): string {
    if (this.cargando) return 'Consultando autorización';
    if (this.error) return 'No se pudo comprobar la autorización';
    const titulos: Record<string, string> = {
      VIGENTE: 'Autorización vigente', PROGRAMADA: 'Autorización programada (aún no vigente)',
      VENCIDA: 'Autorización vencida', REVOCADA: 'Autorización revocada',
      CANCELADA: 'Autorización cancelada', USADA: 'Código ya utilizado', INVALIDA: 'Autorización inválida',
    };
    return titulos[this.estadoVisible] ?? 'Autorización sin verificar';
  }
  get mensaje(): string {
    if (this.cargando) return 'Consultando la vigencia de la autorización…';
    if (this.error) return 'No se pudo comprobar la autorización. Reintenta antes de solicitar un código.';
    return MENSAJES_QR[this.estadoVisible] ?? 'Todavía no se ha confirmado la vigencia de esta autorización.';
  }
}

