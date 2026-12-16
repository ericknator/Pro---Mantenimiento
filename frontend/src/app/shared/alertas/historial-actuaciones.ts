import { normalizarFechaHoraCivil } from '../visitas/validacion-autorizacion';

export interface ActuacionAlertaVista {
  id: number;
  alertaId: number;
  actorId: number;
  responsable: string;
  observacion: string | null;
  creadoEn: string;
  ordenFecha: string;
  estadoAnterior: string | null;
  estadoNuevo: string;
  tipo: 'emision' | 'cambio-estado' | 'actuacion';
  cambioEstado: boolean;
}

export function objetoAlerta(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? valor as Record<string, unknown> : null;
}

export function idAlertaValido(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0;
}

function marcaCivil(valor: unknown): { fecha: string; orden: string } | null {
  let texto: string;
  let nanos: string;
  if (Array.isArray(valor)) {
    if (valor.length < 3 || valor.length > 7 || !valor.every(Number.isInteger)) return null;
    const [anio, mes, dia, hora = 0, min = 0, seg = 0, fraccion = 0] = valor;
    if (fraccion < 0 || fraccion > 999_999_999) return null;
    texto = `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}T${String(hora).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
    nanos = String(fraccion).padStart(9, '0');
  } else if (typeof valor === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)(?:\.(\d{1,9}))?$/.exec(valor);
    if (!match || (match[2] && match[1].length !== 19)) return null;
    texto = match[1];
    nanos = (match[2] ?? '').padEnd(9, '0');
  } else return null;
  const fecha = normalizarFechaHoraCivil(texto);
  return fecha ? { fecha, orden: `${fecha}.${nanos}` } : null;
}

/** Subconjunto de ActuacionAlertaInternaEntity; no acepta una AlertaInternaEntity. */
export function adaptarHistorialActuaciones(respuesta: unknown, alertaId: number): ActuacionAlertaVista[] {
  if (!idAlertaValido(alertaId) || !Array.isArray(respuesta)) {
    throw new Error('No se recibió una lista confirmada de actuaciones para esta alerta.');
  }
  const ids = new Set<number>();
  const actuaciones = respuesta.map((valor): ActuacionAlertaVista => {
    const datos = objetoAlerta(valor);
    const alerta = objetoAlerta(datos?.['alerta']);
    const actor = objetoAlerta(datos?.['actor']);
    const anterior = objetoAlerta(datos?.['estadoAnterior']);
    const nuevo = objetoAlerta(datos?.['estadoNuevo']);
    const esEmision = datos?.['estadoAnterior'] === null && nuevo?.['codigo'] === 'EMITIDA';
    const marca = marcaCivil(datos?.['creadoEn']);
    if (!datos || !idAlertaValido(datos['id']) || ids.has(datos['id']) ||
        alerta?.['id'] !== alertaId || !actor || !idAlertaValido(actor['id']) || !marca ||
        !nuevo || !idAlertaValido(nuevo['id']) ||
        (!esEmision && (!anterior || !idAlertaValido(anterior['id']) ||
          typeof anterior['codigo'] !== 'string' || !anterior['codigo'].trim())) ||
        typeof nuevo['codigo'] !== 'string' || !nuevo['codigo'].trim()) {
      throw new Error('El historial contiene datos incompletos o que no corresponden a esta alerta.');
    }
    const mismoEstado = !esEmision && anterior!['id'] === nuevo['id'];
    if (!esEmision && mismoEstado !== (anterior!['codigo'] === nuevo['codigo'])) {
      throw new Error('No se pudo verificar la transición de una actuación.');
    }
    const observacion = datos['observacion'];
    if (observacion !== null && typeof observacion !== 'string') {
      throw new Error('No se pudo verificar la descripción de una actuación.');
    }
    const descripcion = typeof observacion === 'string' ? observacion.trim() || null : null;
    if (mismoEstado && !descripcion) {
      throw new Error('La actuación sin cambio de estado no contiene una descripción.');
    }
    const nombre = [actor['nombres'], actor['apellidos']]
      .filter((parte): parte is string => typeof parte === 'string' && !!parte.trim())
      .map((parte) => parte.trim()).join(' ');
    const nombreEstado = (estado: Record<string, unknown>) =>
      typeof estado['nombre'] === 'string' && estado['nombre'].trim()
        ? estado['nombre'].trim() : estado['codigo'] as string;
    ids.add(datos['id']);
    return {
      id: datos['id'], alertaId, actorId: actor['id'],
      responsable: nombre || `Usuario #${actor['id']}`,
      observacion: descripcion, creadoEn: marca.fecha, ordenFecha: marca.orden,
      estadoAnterior: esEmision ? null : nombreEstado(anterior!), estadoNuevo: nombreEstado(nuevo),
      tipo: esEmision ? 'emision' : mismoEstado ? 'actuacion' : 'cambio-estado',
      cambioEstado: !esEmision && !mismoEstado,
    };
  });
  return actuaciones.sort((a, b) => a.ordenFecha < b.ordenFecha ? -1
    : a.ordenFecha > b.ordenFecha ? 1 : a.id - b.id);
}
