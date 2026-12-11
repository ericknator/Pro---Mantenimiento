export type TipoIdentificadorPorteria = 'CODIGO' | 'QR' | 'DNI' | 'VISITA_ID';

export interface SolicitudValidacionAcceso {
  tipoIdentificador: TipoIdentificadorPorteria;
  identificador: string;
}

export function prepararConsultaPorteria(tipo: TipoIdentificadorPorteria, valor: string): SolicitudValidacionAcceso {
  if (!['CODIGO', 'QR', 'DNI', 'VISITA_ID'].includes(tipo) || typeof valor !== 'string') {
    throw new Error('Selecciona un tipo de identificador válido.');
  }
  const identificador = valor.trim();
  if (tipo === 'DNI' && !/^\d{8}$/.test(identificador)) {
    throw new Error('El DNI debe contener exactamente 8 dígitos.');
  }
  if (tipo === 'VISITA_ID' && (!/^[1-9]\d*$/.test(identificador) || !Number.isSafeInteger(Number(identificador)))) {
    throw new Error('Selecciona una autorización válida.');
  }
  if ((tipo === 'CODIGO' || tipo === 'QR') && !/^[a-zA-Z0-9-]{1,64}$/.test(identificador)) {
    throw new Error('Ingresa el código de acceso o el contenido del QR, sin enlaces ni espacios.');
  }
  return { tipoIdentificador: tipo, identificador: tipo === 'CODIGO' || tipo === 'QR' ? identificador.toUpperCase() : identificador };
}
