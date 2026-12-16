export interface AvisoAlertaInterna {
  id: number;
  tipo: string;
  ubicacion: string;
  descripcion: string;
  estado: 'EMITIDA' | 'RECIBIDA' | 'EN_ATENCION' | 'ATENDIDA';
  residente: string;
}

const objeto = (dato: unknown): Record<string, unknown> => dato !== null && typeof dato === 'object' && !Array.isArray(dato) ? dato as Record<string, unknown> : {};
const texto = (dato: unknown): string => typeof dato === 'string' ? dato.trim() : '';

export function leerAvisosAlertasInternas(datos: unknown): AvisoAlertaInterna[] {
  if (!Array.isArray(datos)) throw new Error('No se recibió una bandeja válida.');
  const ids = new Set<number>();
  return datos.map(dato => {
    const alerta = objeto(dato), id = alerta['id'];
    const estado = texto(objeto(alerta['estado'])['codigo']);
    const tipo = texto(objeto(alerta['tipoAlerta'])['nombre']), ubicacion = texto(alerta['ubicacion']);
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || ids.has(id) ||
      !['EMITIDA', 'RECIBIDA', 'EN_ATENCION', 'ATENDIDA'].includes(estado) || !tipo || !ubicacion ||
      (alerta['descripcion'] != null && typeof alerta['descripcion'] !== 'string')) {
      throw new Error('La bandeja contiene alertas incompletas o duplicadas.');
    }
    ids.add(id);
    const residente = objeto(alerta['residente']);
    return { id, estado: estado as AvisoAlertaInterna['estado'], tipo, ubicacion,
      descripcion: texto(alerta['descripcion']), residente: [texto(residente['nombres']), texto(residente['apellidos'])].filter(Boolean).join(' ') };
  });
}

export class SeguimientoAlertasInternas {
  private readonly observadas = new Set<number>();
  actualizar(datos: AvisoAlertaInterna[]): AvisoAlertaInterna[] {
    const pendientes = datos.filter(alerta => alerta.estado === 'EMITIDA' && !this.observadas.has(alerta.id));
    for (const alerta of datos) this.observadas.add(alerta.id);
    return pendientes;
  }
}
