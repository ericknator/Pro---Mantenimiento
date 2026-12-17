interface AccesoModulo {
  label: string;
  ruta: string;
}

interface TarjetaModulo {
  icono: string;
  titulo: string;
  texto: string;
  telefono?: string;
  acceso?: AccesoModulo;
}

export interface VistaModuloApoyo {
  titulo: string;
  subtitulo: string;
  encabezado: string;
  icono: string;
  descripcion: string;
  tarjetas: TarjetaModulo[];
  acceso?: AccesoModulo;
  fuente?: string;
  emergencia?: boolean;
}

export const DIRECTORIO_EMERGENCIAS = {
  encabezado: 'Líneas de emergencia',
  descripcion: 'Ante una emergencia, llama al servicio correspondiente e indica la dirección, el punto de acceso y lo ocurrido.',
  icono: 'emergency',
  emergencia: true,
  tarjetas: [
    { icono: 'local_police', titulo: 'Policía Nacional', texto: 'Delitos y situaciones de riesgo.', telefono: '105' },
    { icono: 'local_fire_department', titulo: 'Bomberos', texto: 'Incendios y rescates.', telefono: '116' },
    { icono: 'medical_services', titulo: 'SAMU', texto: 'Emergencias médicas en Lima.', telefono: '106' },
  ],
  fuente: 'https://www.gob.pe/institucion/sutran/contacto-y-numeros-de-emergencias',
};
