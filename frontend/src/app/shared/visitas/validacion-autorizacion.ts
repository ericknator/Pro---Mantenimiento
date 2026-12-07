import { FormControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { esFechaCivil } from '../filtro-periodo/periodo-consulta';

export interface DatosAutorizacion {
  nombreVisitante: string;
  documentoVisitante: string;
  observacion: string;
  unidadId: number | null;
  tipoVisitaId: number | null;
  vigenteDesde: string;
  vigenteHasta: string;
}

/** Campos aceptados al registrar; el servidor asigna actor, código y estado. */
export interface SolicitudAutorizacionVisita {
  nombreVisitante: string;
  documentoVisitante: string;
  observacion: string;
  unidad: { id: number };
  tipoVisita: { id: number };
  vigenteDesde: string;
  vigenteHasta: string;
}

/** DNI del piloto: conservar como texto para no perder ceros iniciales. */
export function normalizarEntradaDni(valor: string): string {
  return valor.replace(/[^0-9]/g, '').slice(0, 8);
}

/** LocalDateTime del contrato actual: conserva la hora civil, sin conversión a UTC. */
export function normalizarFechaHoraCivil(valor: string): string | null {
  if (typeof valor !== 'string') return null;
  const partes = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(valor);
  if (!partes || !esFechaCivil(partes[1]) || Number(partes[2]) > 23 ||
      Number(partes[3]) > 59 || Number(partes[4] ?? 0) > 59) return null;
  return `${partes[1]}T${partes[2]}:${partes[3]}:${partes[4] ?? '00'}`;
}

export function erroresAutorizacion(
  datos: DatosAutorizacion, exigirDocumento = true,
): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!datos.nombreVisitante.trim()) errores['nombreVisitante'] = 'Ingresa el nombre del visitante.';
  else if (datos.nombreVisitante.trim().length > 150) errores['nombreVisitante'] = 'El nombre admite hasta 150 caracteres.';
  const dni = datos.documentoVisitante.trim();
  if (exigirDocumento && !dni) errores['documentoVisitante'] = 'Ingresa el DNI del visitante.';
  else if (dni && !/^[0-9]{8}$/.test(dni)) errores['documentoVisitante'] = 'El DNI debe tener exactamente 8 dígitos.';
  if (datos.observacion.trim().length > 500) errores['observacion'] = 'La observación admite hasta 500 caracteres.';
  if (!Number.isSafeInteger(datos.unidadId) || (datos.unidadId ?? 0) <= 0) errores['unidadId'] = 'Selecciona tu unidad autorizada.';
  if (!Number.isSafeInteger(datos.tipoVisitaId) || (datos.tipoVisitaId ?? 0) <= 0) errores['tipoVisitaId'] = 'Selecciona el tipo de visita.';
  const desde = normalizarFechaHoraCivil(datos.vigenteDesde);
  const hasta = normalizarFechaHoraCivil(datos.vigenteHasta);
  if (!desde) errores['vigenteDesde'] = 'Ingresa una fecha y hora inicial válidas.';
  if (!hasta) errores['vigenteHasta'] = 'Ingresa una fecha y hora final válidas.';
  // El CHECK chk_visita_vigencia del esquema exige fin estrictamente posterior.
  if (desde && hasta && hasta <= desde) errores['vigenteHasta'] = 'La fecha y hora final deben ser posteriores al inicio.';
  return errores;
}

export const validacionAutorizacion = (exigirDocumento = true): ValidatorFn =>
  (control): ValidationErrors | null => {
    const errores = erroresAutorizacion(control.getRawValue() as DatosAutorizacion, exigirDocumento);
    return Object.keys(errores).length ? { autorizacion: errores } : null;
  };

/** Usar en el formulario de PMS-321. La API valida unidad/actor/permisos nuevamente. */
export function crearFormularioAutorizacion(exigirDocumento = true) {
  return new FormGroup({
    nombreVisitante: new FormControl('', { nonNullable: true }),
    documentoVisitante: new FormControl('', { nonNullable: true }),
    observacion: new FormControl('', { nonNullable: true }),
    unidadId: new FormControl<number | null>(null),
    tipoVisitaId: new FormControl<number | null>(null),
    vigenteDesde: new FormControl('', { nonNullable: true }),
    vigenteHasta: new FormControl('', { nonNullable: true }),
  }, { validators: validacionAutorizacion(exigirDocumento) });
}

export function prepararAutorizacion(datos: DatosAutorizacion, exigirDocumento = true): DatosAutorizacion | null {
  if (Object.keys(erroresAutorizacion(datos, exigirDocumento)).length) return null;
  return { ...datos, nombreVisitante: datos.nombreVisitante.trim(),
    documentoVisitante: datos.documentoVisitante.trim(), observacion: datos.observacion.trim(),
    vigenteDesde: normalizarFechaHoraCivil(datos.vigenteDesde)!,
    vigenteHasta: normalizarFechaHoraCivil(datos.vigenteHasta)! };
}

/** Contrato POST /api/visita publicado por el equipo el 05/12/2026. */
export function prepararSolicitudAutorizacion(datos: DatosAutorizacion): SolicitudAutorizacionVisita | null {
  const validos = prepararAutorizacion(datos, true);
  if (!validos) return null;
  return {
    nombreVisitante: validos.nombreVisitante,
    documentoVisitante: validos.documentoVisitante,
    observacion: validos.observacion,
    unidad: { id: validos.unidadId! },
    tipoVisita: { id: validos.tipoVisitaId! },
    vigenteDesde: validos.vigenteDesde,
    vigenteHasta: validos.vigenteHasta,
  };
}

