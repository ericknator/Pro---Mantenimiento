export interface EstadoParaAviso {
  id: number;
  codigo: string;
  estado: string;
  responsableId: number | null;
  responsable: string;
}

const ESTADOS = new Set(['REPORTADA', 'CLASIFICADA', 'ASIGNADA', 'EN_ATENCION', 'SOLUCIONADA', 'CERRADA', 'REABIERTA']);
const texto = (dato: unknown): string => typeof dato === 'string' ? dato.trim() : '';
const objeto = (dato: unknown): Record<string, unknown> => dato !== null && typeof dato === 'object' && !Array.isArray(dato)
  ? dato as Record<string, unknown> : {};

export function leerEstadosParaAvisos(datos: unknown): EstadoParaAviso[] {
  if (!Array.isArray(datos)) throw new Error('La consulta de incidencias no devolvió una lista válida.');
  const ids = new Set<number>();
  return datos.map(dato => {
    const registro = objeto(dato);
    const id = registro['id'];
    const estado = texto(objeto(registro['estado'])['codigo']);
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || ids.has(id) || !ESTADOS.has(estado)) {
      throw new Error('No se pudieron verificar los identificadores o estados de las incidencias.');
    }
    ids.add(id);
    const responsable = objeto(registro['responsableActual']);
    const responsableId = responsable['id'];
    return {
      id, estado, codigo: texto(registro['codigo']) || `Incidencia ${id}`,
      responsableId: typeof responsableId === 'number' && Number.isSafeInteger(responsableId) && responsableId > 0 ? responsableId : null,
      responsable: [texto(responsable['nombres']), texto(responsable['apellidos'])].filter(Boolean).join(' '),
    };
  });
}

export class SeguimientoAvisosIncidencias {
  private iniciado = false;
  private readonly observados = new Map<number, EstadoParaAviso>();

  actualizar(datos: EstadoParaAviso[]): EstadoParaAviso[] {
    const cambios: EstadoParaAviso[] = [];
    for (const actual of datos) {
      const anterior = this.observados.get(actual.id);
      if (this.iniciado && ['EN_ATENCION', 'SOLUCIONADA'].includes(actual.estado)
        && (!anterior || anterior.estado !== actual.estado || anterior.responsableId !== actual.responsableId)) {
        cambios.push(actual);
      }
    }
    for (const actual of datos) this.observados.set(actual.id, actual);
    this.iniciado = true;
    return cambios;
  }
}
