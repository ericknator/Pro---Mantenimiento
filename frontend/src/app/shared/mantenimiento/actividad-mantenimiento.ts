import { RolUsuario } from '../../models/usuario.model';
import { fechaCivilCosto } from '../costos/periodos-costos';

export interface RegistroMantenimiento {
  id: string;
  referenciaId: number;
  origen: 'PREVENTIVO' | 'CORRECTIVO';
  codigo: string;
  descripcion: string;
  activo: string;
  ubicacion: string;
  responsable: string;
  estado: string;
  estadoCodigo: string;
  fecha: string | null;
  etiquetaFecha: string;
}
export interface ResultadoActividad {
  registros: RegistroMantenimiento[];
  avisos: string[];
}
type Objeto = Record<string, unknown>;
const ESTADOS = new Set(['REPORTADA', 'CLASIFICADA', 'ASIGNADA', 'EN_ATENCION', 'SOLUCIONADA', 'CERRADA', 'REABIERTA']);
const objeto = (dato: unknown): Objeto => dato !== null && typeof dato === 'object' && !Array.isArray(dato) ? dato as Objeto : {};
const texto = (dato: unknown): string => typeof dato === 'string' ? dato.trim() : '';
const idValido = (dato: unknown): dato is number => typeof dato === 'number' && Number.isSafeInteger(dato) && dato > 0;
const referencia = (dato: unknown): unknown => typeof dato === 'number' ? dato : objeto(dato)['id'];
const nombre = (dato: unknown): string => {
  const persona = objeto(dato);
  return [texto(persona['nombres']), texto(persona['apellidos'])].filter(Boolean).join(' ');
};
function fecha(dato: unknown): string | null {
  try { return fechaCivilCosto(dato); } catch { return null; }
}
function lista(datos: unknown): Objeto[] {
  if (!Array.isArray(datos)) throw new Error('No se recibió una lista válida de registros.');
  const ids = new Set<number>();
  return datos.map(dato => {
    const registro = objeto(dato);
    const id = registro['id'];
    if (!idValido(id) || ids.has(id)) throw new Error('La consulta contiene registros sin identificar o duplicados.');
    ids.add(id);
    return registro;
  });
}
export function validarPerfilActividad(rol: RolUsuario, perfilId: string): void {
  if (!['administrador', 'mantenimiento'].includes(rol) || !/^[1-9]\d*$/.test(perfilId) || !idValido(Number(perfilId))) {
    throw new Error('No se pudo verificar el perfil de mantenimiento.');
  }
}
export function ordenarActividad(registros: RegistroMantenimiento[]): RegistroMantenimiento[] {
  return [...registros].sort((a, b) => {
    if (!a.fecha && b.fecha) return 1;
    if (a.fecha && !b.fecha) return -1;
    return (b.fecha ?? '').localeCompare(a.fecha ?? '') || a.id.localeCompare(b.id);
  });
}
export function correctivos(datos: unknown, rol: RolUsuario, perfilId: string): RegistroMantenimiento[] {
  validarPerfilActividad(rol, perfilId);
  const registros = lista(datos).filter(i => rol === 'administrador' || String(referencia(i['responsableActual'])) === perfilId)
    .map(i => {
      const estado = objeto(i['estado']);
      const estadoCodigo = texto(estado['codigo']);
      if (!ESTADOS.has(estadoCodigo)) throw new Error('Una incidencia no tiene un estado verificable.');
      const activo = objeto(i['activo']);
      return {
        id: `INC-${i['id']}`, referenciaId: i['id'] as number, origen: 'CORRECTIVO' as const,
        codigo: texto(i['codigo']) || `Incidencia ${i['id']}`,
        descripcion: texto(i['descripcion']) || 'Descripción no disponible',
        activo: texto(activo['nombre']) || 'Sin activo asociado',
        ubicacion: texto(i['ubicacion']) || 'Ubicación no informada',
        responsable: nombre(i['responsableActual']) || 'Sin responsable informado',
        estado: texto(estado['nombre']) || estadoCodigo, estadoCodigo,
        fecha: fecha(i['fechaReporte']), etiquetaFecha: 'Fecha de reporte',
      };
    });
  return ordenarActividad(registros);
}
export function historialMantenimiento(
  datosTareas: unknown, datosIntervenciones: unknown, datosIncidencias: unknown, rol: RolUsuario, perfilId: string,
): ResultadoActividad {
  validarPerfilActividad(rol, perfilId);
  const todasTareas = lista(datosTareas);
  const tareas = todasTareas.filter(t => rol === 'administrador' || String(referencia(t['responsable'])) === perfilId);
  const mapaTareas = new Map(tareas.map(t => [t['id'] as number, t]));
  const idsTodasTareas = new Set(todasTareas.map(t => t['id'] as number));
  const atendidas = new Set<number>();
  const avisos: string[] = [];
  const registros: RegistroMantenimiento[] = [];
  for (const intervencion of lista(datosIntervenciones)) {
    const tareaId = referencia(intervencion['tareaPreventiva']);
    if (!idValido(tareaId) || !idsTodasTareas.has(tareaId)) {
      if (!avisos.length) avisos.push('Hay intervenciones cuya tarea no está disponible en la consulta.');
      continue;
    }
    const tarea = mapaTareas.get(tareaId);
    if (!tarea) continue;
    atendidas.add(tareaId);
    const activo = objeto(tarea['activo']);
    registros.push({
      id: `PREV-${intervencion['id']}`, referenciaId: tareaId, origen: 'PREVENTIVO',
      codigo: `Tarea ${tareaId}`, descripcion: texto(intervencion['accionesRealizadas']) || 'Acciones no disponibles',
      activo: texto(activo['nombre']) || 'Activo no informado',
      ubicacion: texto(activo['ubicacion']) || 'Ubicación no informada',
      responsable: nombre(intervencion['ejecutorUsuario']) || 'Ejecutor no informado',
      estado: 'Intervención registrada', estadoCodigo: 'REGISTRADA',
      fecha: fecha(intervencion['ejecutadoEn']), etiquetaFecha: 'Fecha de ejecución',
    });
  }
  const sinIntervencion = tareas.filter(t => texto(objeto(t['estado'])['codigo']) === 'EJECUTADA' && !atendidas.has(t['id'] as number)).length;
  if (sinIntervencion) avisos.push(`${sinIntervencion} tarea(s) ejecutada(s) no tienen una intervención disponible en esta consulta.`);
  const incidencias = lista(datosIncidencias);
  const porId = new Map(incidencias.map(i => [i['id'], i]));
  for (const registro of correctivos(incidencias, rol, perfilId)) {
    if (!['SOLUCIONADA', 'CERRADA'].includes(registro.estadoCodigo)) continue;
    registros.push({ ...registro, fecha: fecha(porId.get(registro.referenciaId)!['fechaSolucion']), etiquetaFecha: 'Fecha de solución' });
  }
  return { registros: ordenarActividad(registros), avisos };
}

export function filtrarActividad(registros: RegistroMantenimiento[], busqueda: string, estado = 'TODOS', origen = 'TODOS'): RegistroMantenimiento[] {
  const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-PE');
  const buscar = normalizar(busqueda.trim());
  return registros.filter(r => (estado === 'TODOS' || r.estadoCodigo === estado)
    && (origen === 'TODOS' || r.origen === origen)
    && (!buscar || normalizar([r.codigo, r.descripcion, r.activo, r.ubicacion, r.responsable].join(' ')).includes(buscar)));
}
