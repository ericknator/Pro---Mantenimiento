import { MODULOS_APOYO_ADMIN } from '../../../core/data/admin-navigation.data';
import { DIRECTORIO_EMERGENCIAS, VistaModuloApoyo } from '../../../shared/modulo-apoyo/modulo-apoyo.data';

export type ModuloAdmin = typeof MODULOS_APOYO_ADMIN[number];

export const VISTAS_ADMIN: Record<ModuloAdmin, VistaModuloApoyo> = {
  edificio: {
    titulo: 'Edificio',
    subtitulo: 'Condominio Nuevo Alcázar · Rímac, Lima.',
    encabezado: 'Gestión del condominio',
    icono: 'apartment',
    descripcion: 'Encuentra los registros del edificio que necesitas para la operación diaria.',
    tarjetas: [
      {
        icono: 'group', titulo: 'Residentes y unidades',
        texto: 'Consulta los usuarios y la unidad vinculada a cada residente.',
        acceso: { label: 'Ver residentes', ruta: '/administrador/residentes' },
      },
      {
        icono: 'precision_manufacturing', titulo: 'Activos y equipos',
        texto: 'Incorpora un equipo al inventario para programar su mantenimiento.',
        acceso: { label: 'Registrar activo', ruta: '/administrador/mantenimiento/activos' },
      },
      {
        icono: 'history', titulo: 'Historial de activos',
        texto: 'Consulta las intervenciones registradas por equipo.',
        acceso: { label: 'Ver historial', ruta: '/administrador/mantenimiento/historial' },
      },
    ],
  },
  finanzas: {
    titulo: 'Finanzas',
    subtitulo: 'Consulta de gastos operativos.',
    encabezado: 'Costos de mantenimiento',
    icono: 'account_balance_wallet',
    descripcion: 'Revisa los costos registrados en las intervenciones del condominio.',
    tarjetas: [
      {
        icono: 'payments', titulo: 'Gasto por activo',
        texto: 'Selecciona un período y consulta qué equipos concentran el gasto de mantenimiento.',
        acceso: { label: 'Consultar costos', ruta: '/administrador/mantenimiento/costos' },
      },
      {
        icono: 'receipt_long', titulo: 'Detalle de intervenciones',
        texto: 'Consulta el historial de un equipo para ver los trabajos asociados.',
        acceso: { label: 'Ver intervenciones', ruta: '/administrador/mantenimiento/historial' },
      },
      {
        icono: 'monitoring', titulo: 'Indicadores del período',
        texto: 'Consulta la actividad de mantenimiento en el mismo rango de fechas para orientar la revisión de costos.',
        acceso: { label: 'Ver indicadores', ruta: '/administrador/mantenimiento/indicadores' },
      },
    ],
  },
  emergencias: {
    titulo: 'Emergencias',
    subtitulo: 'Contactos para la atención de emergencias.',
    ...DIRECTORIO_EMERGENCIAS,
    acceso: { label: 'Consultar alertas internas', ruta: '/administrador/alertas/internas' },
  },
  seguridad: {
    titulo: 'Seguridad',
    subtitulo: 'Supervisión de visitas y alertas del condominio.',
    encabezado: 'Seguimiento de seguridad',
    icono: 'shield',
    descripcion: 'Consulta las autorizaciones de visita y las alertas que gestiona Portería.',
    tarjetas: [
      {
        icono: 'badge', titulo: 'Visitas autorizadas',
        texto: 'Busca una autorización por visitante, unidad o referencia y consulta su estado.',
        acceso: { label: 'Ver visitas', ruta: '/administrador/visitas' },
      },
      {
        icono: 'notification_important', titulo: 'Alertas internas',
        texto: 'Revisa el estado y el historial de las alertas del condominio.',
        acceso: { label: 'Abrir bandeja', ruta: '/administrador/alertas/internas' },
      },
      {
        icono: 'build', titulo: 'Incidencias de seguridad',
        texto: 'Revisa los reportes de seguridad en la bandeja de incidencias.',
        acceso: { label: 'Ver incidencias', ruta: '/administrador/incidencias/todas' },
      },
    ],
  },
  'areas-comunes': {
    titulo: 'Áreas comunes',
    subtitulo: 'Coordinación de trabajos en espacios compartidos.',
    encabezado: 'Mantenimiento de áreas comunes',
    icono: 'event',
    descripcion: 'Revisa el calendario y las incidencias antes de coordinar trabajos en un espacio compartido.',
    tarjetas: [
      {
        icono: 'calendar_month', titulo: 'Calendario de trabajos',
        texto: 'Consulta las fechas de mantenimiento para coordinar el uso de cada espacio.',
        acceso: { label: 'Ver calendario', ruta: '/administrador/mantenimiento/calendario' },
      },
      {
        icono: 'engineering', titulo: 'Mantenimiento preventivo',
        texto: 'Programa una intervención indicando el equipo, la fecha y el responsable.',
        acceso: { label: 'Programar trabajo', ruta: '/administrador/mantenimiento/programar' },
      },
      {
        icono: 'handyman', titulo: 'Incidencias de áreas comunes',
        texto: 'Revisa los reportes de fallas que afectan a los espacios compartidos.',
        acceso: { label: 'Consultar incidencias', ruta: '/administrador/incidencias/todas' },
      },
    ],
  },
  comunicaciones: {
    titulo: 'Comunicaciones',
    subtitulo: 'Guía para preparar avisos del condominio.',
    encabezado: 'Avisos a residentes y Portería',
    icono: 'campaign',
    descripcion: 'Verifica los datos del aviso en la plataforma antes de difundirlo por el canal acordado con el condominio.',
    tarjetas: [
      {
        icono: 'calendar_month', titulo: 'Trabajos programados',
        texto: 'Incluye la fecha, el horario y los espacios o servicios afectados.',
        acceso: { label: 'Revisar calendario', ruta: '/administrador/mantenimiento/calendario' },
      },
      {
        icono: 'assignment', titulo: 'Seguimiento de incidencias',
        texto: 'Confirma el estado del caso y la acción registrada antes de comunicar una novedad.',
        acceso: { label: 'Revisar incidencias', ruta: '/administrador/incidencias/todas' },
      },
      {
        icono: 'notifications', titulo: 'Coordinación con Portería',
        texto: 'Consulta qué alertas siguen abiertas para informar el estado correcto del caso.',
        acceso: { label: 'Ver alertas internas', ruta: '/administrador/alertas/internas' },
      },
    ],
  },
  reportes: {
    titulo: 'Reportes',
    subtitulo: 'Consultas para el seguimiento del condominio.',
    encabezado: 'Indicadores y registros',
    icono: 'bar_chart',
    descripcion: 'Accede a los datos registrados para preparar un resumen del período.',
    tarjetas: [
      {
        icono: 'monitoring', titulo: 'Indicadores de mantenimiento',
        texto: 'Consulta el desempeño de mantenimiento para el rango de fechas seleccionado.',
        acceso: { label: 'Ver indicadores', ruta: '/administrador/mantenimiento/indicadores' },
      },
      {
        icono: 'assignment', titulo: 'Estado de incidencias',
        texto: 'Revisa las incidencias por estado para hacer seguimiento a los casos.',
        acceso: { label: 'Ver incidencias', ruta: '/administrador/incidencias/todas' },
      },
      {
        icono: 'payments', titulo: 'Costos de mantenimiento',
        texto: 'Consulta los costos registrados y los equipos con mayor gasto en el período.',
        acceso: { label: 'Ver costos', ruta: '/administrador/mantenimiento/costos' },
      },
    ],
  },
  configuracion: {
    titulo: 'Configuración',
    subtitulo: 'Accesos y datos que usa la operación del condominio.',
    encabezado: 'Administración de usuarios y activos',
    icono: 'tune',
    descripcion: 'Consulta las cuentas con acceso a la plataforma y registra los equipos que se usan en mantenimiento.',
    tarjetas: [
      {
        icono: 'manage_accounts', titulo: 'Cuentas y roles',
        texto: 'Consulta el rol y el estado de las cuentas registradas.',
        acceso: { label: 'Consultar usuarios', ruta: '/administrador/residentes' },
      },
      {
        icono: 'person_add', titulo: 'Alta de residentes',
        texto: 'Crea una cuenta de residente y vincúlala a su unidad desde Gestión de usuarios.',
        acceso: { label: 'Ir a Gestión de usuarios', ruta: '/administrador/residentes' },
      },
      {
        icono: 'inventory_2', titulo: 'Registro de equipos',
        texto: 'Registra un activo con su ubicación y los datos que necesita el equipo de mantenimiento.',
        acceso: { label: 'Registrar activo', ruta: '/administrador/mantenimiento/activos' },
      },
    ],
  },
};
