import type { ResultadoAccesoVista } from './resultado-acceso.component';
import type { EventoVisitaVista } from './estado-evento-visita.component';
import { normalizarFechaHoraCivil } from './validacion-autorizacion';

function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? valor as Record<string, unknown> : null;
}

function idValido(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0;
}

/** LocalDateTime de Jackson: texto civil o arreglo; no adivina una zona horaria. */
function fechaApi(valor: unknown): { civil: string; orden: string } | null {
  let texto: string;
  let fraccion = '';
  if (Array.isArray(valor)) {
    if (valor.length < 3 || valor.length > 7 || !valor.every(Number.isInteger)) return null;
    const [anio, mes, dia, hora = 0, minuto = 0, segundo = 0, nanos = 0] = valor;
    if (nanos < 0 || nanos > 999_999_999) return null;
    texto = `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}T${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}:${String(segundo).padStart(2, '0')}`;
    fraccion = String(nanos).padStart(9, '0');
  } else if (typeof valor === 'string') {
    const partes = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)(?:\.(\d{1,9}))?$/.exec(valor);
    if (!partes || (partes[2] && partes[1].length !== 19)) return null;
    texto = partes[1];
    fraccion = (partes[2] ?? '').padEnd(9, '0');
  } else return null;
  const civil = normalizarFechaHoraCivil(texto);
  return civil ? { civil, orden: `${civil}.${fraccion}` } : null;
}

/** POST /api/visita/validar-acceso de eba315a. Validar no registra el ingreso. */
export function adaptarResultadoAcceso(respuesta: unknown): ResultadoAccesoVista {
  const datos = objeto(respuesta);
  if (!datos || typeof datos['autorizado'] !== 'boolean' ||
      datos['resultado'] !== (datos['autorizado'] ? 'PERMITIDO' : 'RECHAZADO') ||
      typeof datos['mensaje'] !== 'string' || !datos['mensaje'].trim()) {
    throw new Error('La respuesta no confirma un resultado de validación coherente.');
  }
  const permitido = datos['autorizado'];
  const visitaId = datos['visitaId'];
  if ((permitido || visitaId != null) && !idValido(visitaId)) {
    throw new Error('La respuesta no identifica una visita válida.');
  }
  if (permitido) {
    const desde = fechaApi(datos['vigenteDesde']);
    const hasta = fechaApi(datos['vigenteHasta']);
    if (!desde || !hasta || hasta.orden <= desde.orden) {
      throw new Error('La respuesta de permiso no contiene una vigencia válida.');
    }
  }
  return {
    visitaId: idValido(visitaId) ? visitaId : 0,
    permitido,
    motivo: permitido ? 'VIGENTE' : 'RECHAZADO',
    mensajeServidor: datos['mensaje'].trim(),
    ...(permitido ? {
      vigenteDesde: fechaApi(datos['vigenteDesde'])!.civil,
      vigenteHasta: fechaApi(datos['vigenteHasta'])!.civil,
    } : {}),
    ...(typeof datos['nombreVisitante'] === 'string'
      ? { nombreVisitante: datos['nombreVisitante'].trim() } : {}),
  };
}

/** Exige el evento persistido, no VisitaEntity ni actualizadoEn del registro. */
export function adaptarEventoVisita(respuesta: unknown, visitaIdEsperada: number): EventoVisitaVista {
  const datos = objeto(respuesta);
  const visita = objeto(datos?.['visita']);
  if (!idValido(visitaIdEsperada) || !datos || !idValido(datos['id']) ||
      !visita || visita['id'] !== visitaIdEsperada) {
    throw new Error('El evento no corresponde a la visita consultada.');
  }
  const ingreso = fechaApi(datos['fechaIngreso']);
  const salida = datos['fechaSalida'] === null ? null : fechaApi(datos['fechaSalida']);
  if (!ingreso || (datos['fechaSalida'] !== null && !salida) ||
      (salida && salida.orden < ingreso.orden)) {
    throw new Error('El evento no confirma una secuencia de ingreso y salida válida.');
  }
  return {
    id: datos['id'], visita: { id: visitaIdEsperada },
    fechaIngreso: ingreso.civil, fechaSalida: salida?.civil ?? null,
  };
}
