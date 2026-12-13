import { errorPeriodo, esFechaCivil, PeriodoConsulta } from '../filtro-periodo/periodo-consulta';
import { normalizarFechaHoraCivil } from '../visitas/validacion-autorizacion';

export function fechaHoyCostosLima(ahora = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(ahora);
  const campo = (tipo: string) => partes.find(p => p.type === tipo)!.value;
  return `${campo('year')}-${campo('month')}-${campo('day')}`;
}

export function rangoCostos(tipo: '3m' | '6m' | 'anio' | 'personalizado', custom?: PeriodoConsulta, ahora = new Date()): PeriodoConsulta {
  if (tipo === 'personalizado') {
    if (!custom || errorPeriodo(custom)) throw new Error(custom ? errorPeriodo(custom)! : 'Selecciona un periodo válido.');
    return { ...custom };
  }
  if (!['3m', '6m', 'anio'].includes(tipo)) throw new Error('El periodo seleccionado no es válido.');
  const hasta = fechaHoyCostosLima(ahora);
  const [anio, mes] = hasta.split('-').map(Number);
  const inicio = new Date(Date.UTC(anio, tipo === 'anio' ? 0 : mes - (tipo === '3m' ? 3 : 6), 1));
  const desde = `${inicio.getUTCFullYear()}-${String(inicio.getUTCMonth() + 1).padStart(2, '0')}-01`;
  return { desde, hasta };
}

export function fechaCivilCosto(valor: unknown): string {
  let texto = typeof valor === 'string' ? valor : '';
  if (Array.isArray(valor) && valor.length >= 3 && valor.length <= 7 && valor.every(Number.isInteger)) {
    const [anio, mes, dia, hora = 0, minuto = 0, segundo = 0, nanos = 0] = valor;
    if (nanos < 0 || nanos > 999_999_999) throw new Error('La fecha de una intervención no es válida.');
    texto = `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}T${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}:${String(segundo).padStart(2, '0')}`;
  }
  const sinFraccion = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})\.\d{1,9}$/.exec(texto)?.[1] ?? texto;
  const fecha = esFechaCivil(texto) ? texto : normalizarFechaHoraCivil(sinFraccion);
  if (!fecha) throw new Error('Una intervención no tiene una fecha válida. No se pudo verificar el periodo.');
  return fecha.slice(0, 10);
}

export function costoConfirmado(valor: unknown): number | null {
  if (valor == null) return null;
  if ((typeof valor !== 'number' && typeof valor !== 'string') || !/^\d+(?:\.\d{1,2})?$/.test(String(valor))) {
    throw new Error('Una intervención contiene un costo inválido.');
  }
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero < 0 || !Number.isSafeInteger(Math.round(numero * 100))) {
    throw new Error('Una intervención contiene un costo fuera de rango.');
  }
  return numero;
}
