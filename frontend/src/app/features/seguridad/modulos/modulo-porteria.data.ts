import { MODULOS_PORTERIA } from '../../../core/data/navigation.data';

export type ModuloPorteria = typeof MODULOS_PORTERIA[number];

interface Tarjeta {
  icono: string;
  titulo: string;
  texto: string;
  telefono?: string;
}

interface VistaPorteria {
  titulo: string;
  subtitulo: string;
  encabezado: string;
  icono: string;
  descripcion: string;
  tarjetas: Tarjeta[];
  acceso: { label: string; ruta: string };
  fuente?: string;
}

export const VISTAS_PORTERIA: Record<ModuloPorteria, VistaPorteria> = {
  comunicados: {
    titulo: 'Comunicados',
    subtitulo: 'Orientación para el cambio de turno.',
    encabezado: 'Información para el turno',
    icono: 'campaign',
    descripcion: 'Repasa qué información conviene transmitir al personal que recibe el turno.',
    tarjetas: [
      { icono: 'handshake', titulo: 'Relevo en portería', texto: 'Comparte las novedades del turno y los asuntos que requieran seguimiento.' },
      { icono: 'groups', titulo: 'Visitas pendientes', texto: 'Consulta las autorizaciones vigentes y comunica si hay visitantes que todavía están en el edificio.' },
      { icono: 'notification_important', titulo: 'Alertas internas', texto: 'Revisa qué alertas requieren confirmación o atención antes de entregar el turno.' },
    ],
    acceso: { label: 'Ver alertas internas', ruta: '/seguridad/alertas' },
  },
  paquetes: {
    titulo: 'Paquetes',
    subtitulo: 'Guía de recepción, custodia y entrega.',
    encabezado: 'Recepción de paquetes',
    icono: 'inventory_2',
    descripcion: 'Usa esta guía como referencia durante el turno y registra los movimientos en el medio acordado con Administración.',
    tarjetas: [
      { icono: 'move_to_inbox', titulo: 'Recepción', texto: 'Verifica la unidad y el destinatario. Anota la hora y cualquier observación visible del envío.' },
      { icono: 'inventory', titulo: 'Custodia', texto: 'Deja el paquete en el lugar acordado y avisa al destinatario por el canal habitual.' },
      { icono: 'how_to_reg', titulo: 'Entrega', texto: 'Confirma que la persona puede retirar el paquete y deja constancia de la entrega.' },
    ],
    acceso: { label: 'Abrir control de visitas', ruta: '/seguridad/visitas' },
  },
  reservas: {
    titulo: 'Reservas',
    subtitulo: 'Orientación para el uso de áreas comunes.',
    encabezado: 'Acceso a áreas comunes',
    icono: 'calendar_month',
    descripcion: 'Confirma las reservas con Administración o mediante el canal que use el condominio.',
    tarjetas: [
      { icono: 'event_available', titulo: 'Verificar la reserva', texto: 'Confirma el área, el horario y la unidad responsable antes de permitir el uso del espacio.' },
      { icono: 'badge', titulo: 'Validar invitados', texto: 'Si hay invitados, revisa sus autorizaciones en Control de visitas.' },
      { icono: 'room_preferences', titulo: 'Revisar al finalizar', texto: 'Comunica cualquier novedad del espacio para que quede registrada en el relevo.' },
    ],
    acceso: { label: 'Validar una visita', ruta: '/seguridad/visitas' },
  },
  emergencia: {
    titulo: 'Emergencia',
    subtitulo: 'Contactos de emergencia para Portería.',
    encabezado: 'Líneas de emergencia',
    icono: 'emergency',
    descripcion: 'Ante una emergencia, llama al servicio correspondiente e indica la dirección, el punto de acceso y lo ocurrido.',
    tarjetas: [
      { icono: 'local_police', titulo: 'Policía Nacional', texto: 'Delitos y situaciones de riesgo.', telefono: '105' },
      { icono: 'local_fire_department', titulo: 'Bomberos', texto: 'Incendios y rescates.', telefono: '116' },
      { icono: 'medical_services', titulo: 'SAMU', texto: 'Emergencias médicas en Lima.', telefono: '106' },
    ],
    acceso: { label: 'Ver alertas internas', ruta: '/seguridad/alertas' },
    fuente: 'https://www.gob.pe/institucion/sutran/contacto-y-numeros-de-emergencias',
  },
};
