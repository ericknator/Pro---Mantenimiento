/** Fechas civiles inclusivas, sin convertir a UTC ni cambiar el día seleccionado. */
export interface PeriodoConsulta {
  readonly desde: string;
  readonly hasta: string;
}

export function esFechaCivil(valor: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!partes) return false;
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  if (anio < 1 || mes < 1 || mes > 12 || dia < 1) return false;
  const bisiesto = anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0);
  const dias = [31, bisiesto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return dia <= dias[mes - 1];
}

export function errorPeriodo(periodo: PeriodoConsulta): string | null {
  if (!periodo.desde || !periodo.hasta) return 'Selecciona la fecha inicial y la fecha final.';
  if (!esFechaCivil(periodo.desde) || !esFechaCivil(periodo.hasta)) {
    return 'Ingresa fechas válidas para el periodo de consulta.';
  }
  if (periodo.hasta < periodo.desde) return 'La fecha final debe ser igual o posterior a la inicial.';
  return null;
}

/** El mes inicial depende del calendario del caso piloto, no del huso del equipo. */
export function mesActualLima(ahora = new Date()): PeriodoConsulta {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima', year: 'numeric', month: '2-digit',
  }).formatToParts(ahora);
  const anio = partes.find((parte) => parte.type === 'year')!.value;
  const mes = partes.find((parte) => parte.type === 'month')!.value;
  const ultimoDia = new Date(Date.UTC(Number(anio), Number(mes), 0)).getUTCDate();
  return { desde: `${anio}-${mes}-01`, hasta: `${anio}-${mes}-${ultimoDia}` };
}
