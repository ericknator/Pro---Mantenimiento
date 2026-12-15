import { RolUsuario } from '../../models/usuario.model';
import { fechaCivilCosto, fechaHoyCostosLima } from '../costos/periodos-costos';

export interface TareaCalendario {
  id: number;
  titulo: string;
  fecha: string | null;
  estado: string;
  estadoCodigo: string;
  activo: string;
  responsable: string;
}

function objeto(valor: unknown): Record<string, unknown> {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor)
    ? valor as Record<string, unknown> : {};
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

export function tareasCalendario(datos: unknown, rol: RolUsuario, perfilId: string): TareaCalendario[] {
  if (!['mantenimiento', 'administrador'].includes(rol) || !/^[1-9]\d*$/.test(perfilId)) {
    throw new Error('No se pudo verificar el perfil para consultar el calendario.');
  }
  if (!Array.isArray(datos)) throw new Error('La consulta no devolvió una lista de tareas válida.');
  const ids = new Set<number>();
  const tareas: TareaCalendario[] = [];
  for (const dato of datos) {
    const t = objeto(dato);
    if (!Number.isSafeInteger(t['id']) || (t['id'] as number) <= 0 || ids.has(t['id'] as number)) {
      throw new Error('La consulta contiene tareas sin identificar o duplicadas.');
    }
    ids.add(t['id'] as number);
    const responsable = objeto(t['responsable']);
    if (rol === 'mantenimiento' && String(responsable['id']) !== perfilId) continue;
    const estado = objeto(t['estado']);
    let fecha: string | null = null;
    try { fecha = fechaCivilCosto(t['programadaPara']); } catch { /* Se conserva como fecha no disponible. */ }
    tareas.push({
      id: t['id'] as number,
      titulo: texto(t['titulo']) || 'Título no disponible',
      fecha,
      estado: texto(estado['nombre']) || 'Estado no disponible',
      estadoCodigo: texto(estado['codigo']),
      activo: texto(objeto(t['activo'])['nombre']) || 'Activo no informado',
      responsable: [texto(responsable['nombres']), texto(responsable['apellidos'])].filter(Boolean).join(' ') || 'Sin responsable informado',
    });
  }
  return tareas.sort((a, b) => (a.fecha ?? '9999-99-99').localeCompare(b.fecha ?? '9999-99-99') || a.id - b.id);
}

export function hoyCalendario(ahora = new Date()): string {
  return fechaHoyCostosLima(ahora);
}

export function mesValido(mes: string): boolean {
  return /^(?:[1-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(mes);
}

export function moverMes(mes: string, paso: number): string {
  if (!mesValido(mes) || ![-1, 1].includes(paso)) return mes;
  const [anio, numero] = mes.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, numero - 1 + paso, 1));
  const siguiente = `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, '0')}`;
  return mesValido(siguiente) ? siguiente : mes;
}

export function diasCalendario(mes: string): Array<string | null> {
  if (!mesValido(mes)) return [];
  const [anio, numero] = mes.split('-').map(Number);
  const inicio = (new Date(Date.UTC(anio, numero - 1, 1)).getUTCDay() + 6) % 7;
  const cantidad = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  return Array.from({ length: 42 }, (_, i) => i >= inicio && i < inicio + cantidad
    ? `${mes}-${String(i - inicio + 1).padStart(2, '0')}` : null);
}
