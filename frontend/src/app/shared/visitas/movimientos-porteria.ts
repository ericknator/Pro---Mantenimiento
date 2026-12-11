import { adaptarEventoVisita } from './adaptadores-porteria';
import { EventoVisitaVista } from './estado-evento-visita.component';

export interface IngresoActivoVista {
  evento: EventoVisitaVista;
  nombreVisitante: string;
  documentoVisitante: string | null;
}

function registros(respuesta: unknown): Record<string, unknown>[] {
  if (!Array.isArray(respuesta)) throw new Error('No se recibió una lista de movimientos válida.');
  const ids = new Set<number>();
  for (const registro of respuesta) {
    if (!registro || typeof registro !== 'object' || !Number.isSafeInteger(registro.id) || registro.id <= 0 ||
        !registro.visita || !Number.isSafeInteger(registro.visita.id) || registro.visita.id <= 0 || ids.has(registro.id)) {
      throw new Error('La lista contiene movimientos incompletos o duplicados.');
    }
    ids.add(registro.id);
  }
  return respuesta;
}

export function eventoDeVisita(respuesta: unknown, visitaId: number): EventoVisitaVista | null {
  if (!Number.isSafeInteger(visitaId) || visitaId <= 0) throw new Error('La visita no es válida.');
  const encontrados = registros(respuesta).filter(r => (r['visita'] as { id: number }).id === visitaId);
  if (encontrados.length > 1) throw new Error('Hay varios eventos para esta visita. Revisa los registros antes de operar.');
  return encontrados.length ? adaptarEventoVisita(encontrados[0], visitaId) : null;
}

export function ingresosActivos(respuesta: unknown): IngresoActivoVista[] {
  const visitas = new Set<number>();
  const activos: IngresoActivoVista[] = [];
  for (const registro of registros(respuesta)) {
    const visita = registro['visita'] as { id: number; nombreVisitante?: unknown; documentoVisitante?: unknown };
    const evento = adaptarEventoVisita(registro, visita.id);
    if (evento.fechaSalida !== null) continue;
    if (visitas.has(visita.id)) throw new Error('Una visita tiene varios ingresos activos. Revisa los registros antes de operar.');
    visitas.add(visita.id);
    activos.push({ evento,
      nombreVisitante: typeof visita.nombreVisitante === 'string' && visita.nombreVisitante.trim()
        ? visita.nombreVisitante.trim() : `Visita #${visita.id}`,
      documentoVisitante: typeof visita.documentoVisitante === 'string' ? visita.documentoVisitante : null,
    });
  }
  return activos;
}

export function observacionMovimiento(valor: string): string {
  if (typeof valor !== 'string' || valor.trim().length > 300) throw new Error('La observación admite hasta 300 caracteres.');
  return valor.trim();
}
