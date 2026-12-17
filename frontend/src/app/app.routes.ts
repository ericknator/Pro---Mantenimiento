import { Route, Routes } from '@angular/router';
import { NAV_ITEMS, NOTIFICACIONES_ITEM, MANTENIMIENTO_ACTIONS, MODULOS_PORTERIA } from './core/data/navigation.data';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { AdminLayoutComponent } from './features/administrador/admin-layout/admin-layout.component';
import { ADMIN_MANTENIMIENTO_ACTIONS, ADMIN_NAV_ITEMS } from './core/data/admin-navigation.data';
import { ADMIN_INCIDENCIAS_ACTIONS, PORTERIA_INCIDENCIAS_ACTIONS } from './core/data/admin-incidencias.data';
import { IncidenciasAdminService } from './core/services/incidencias-admin.service';
import { ADMIN_ALERTAS_ACTIONS } from './core/data/admin-alertas.data';

const modulosPendientes: Route[] = [...NAV_ITEMS, NOTIFICACIONES_ITEM, ...MANTENIMIENTO_ACTIONS]
  .filter((i) =>
    i.route.startsWith('/modulo/') &&
    i.route !== '/modulo/alertas' &&
    i.route !== '/modulo/visitas' &&
    i.route !== '/modulo/comunicados' &&
    i.route !== '/modulo/emergencia' &&
    i.route !== '/modulo/mi-perfil'
  )
  .map((i) => ({
    path: i.route.substring(1),
    title: i.label,
    data: { titulo: i.label, fondo: 'edificio' },
    loadComponent: () => import('./features/placeholder/placeholder.component').then((m) => m.PlaceholderComponent),
  }));

const modulosPorteria: Route[] = MODULOS_PORTERIA.map((modulo) => ({
  path: `seguridad/${modulo}`,
  title: NAV_ITEMS.find((item) => item.route === `/modulo/${modulo}`)?.label,
  canActivate: [roleGuard],
  data: { roles: ['seguridad'], fondo: 'terraza', modulo },
  loadComponent: () => import('./features/seguridad/modulos/modulo-porteria.component').then((m) => m.ModuloPorteriaComponent),
}));

const adminPendientes: Route[] = [
  ...ADMIN_NAV_ITEMS.filter((i) => !['/administrador/dashboard', '/administrador/mantenimiento', '/administrador/incidencias', '/administrador/alertas', '/administrador/residentes', '/administrador/visitas'].includes(i.route)).map((i) => ({
    path: i.route.replace('/administrador/', ''),
    title: i.label,
    data: { titulo: i.label, fondo: 'edificio', volver: '/administrador/dashboard', volverTexto: 'Volver al dashboard' },
  })),
  ...ADMIN_INCIDENCIAS_ACTIONS.filter((i) => i.route !== '/administrador/incidencias/pendientes' && i.route !== '/administrador/incidencias/todas').map((i) => ({
    path: i.route.replace('/administrador/', ''),
    title: i.label,
    data: { titulo: i.label, fondo: 'edificio', volver: '/administrador/incidencias', volverTexto: 'Volver a Incidencias' },
  })),
  ...ADMIN_MANTENIMIENTO_ACTIONS.filter((i) => !['/administrador/mantenimiento/programar', '/administrador/mantenimiento/activos', '/administrador/mantenimiento/historial', '/administrador/mantenimiento/indicadores', '/administrador/mantenimiento/costos', '/administrador/mantenimiento/calendario', '/administrador/mantenimiento/correctivo'].includes(i.route)).map((i) => ({
    path: i.route.replace('/administrador/', ''),
    title: i.label,
    data: { titulo: i.label, fondo: 'edificio', menu: 'rail', volver: '/administrador/mantenimiento', volverTexto: 'Volver a Mantenimiento' },
  })),
  ...ADMIN_ALERTAS_ACTIONS.filter((i) => !['/administrador/alertas/activas', '/administrador/alertas/internas'].includes(i.route)).map((i) => ({
    path: i.route.replace('/administrador/', ''),
    title: i.label,
    data: { titulo: i.label, fondo: 'edificio', volver: '/administrador/alertas', volverTexto: 'Volver a Alertas' },
  })),
].map((r) => ({
  ...r,
  loadComponent: () =>
    import('./features/administrador/pendiente/admin-pendiente.component').then((m) => m.AdminPendienteComponent),
}));

const estadoInicialPorteria: Record<string, string> = {
  'en-atencion': 'En atención',
  solucionadas: 'Solucionada',
  asignaciones: 'Asignada',
  historial: 'Cerrada',
};

const listasIncidenciasPorteria: Route[] = PORTERIA_INCIDENCIAS_ACTIONS.map(({ route, label }) => {
  const path = route.replace('/seguridad/incidencias/', '');
  return {
    path,
    title: label,
    data: { fondo: 'edificio', titulo: label, vista: path, estadoInicial: estadoInicialPorteria[path] },
    loadComponent: path === 'pendientes'
      ? () => import('./features/administrador/incidencias/pendientes/pendientes.component').then((m) => m.PendientesComponent)
      : () => import('./features/administrador/incidencias/todas/todas.component').then((m) => m.TodasComponent),
  };
});

export const routes: Routes = [
  {
    path: 'administrador',
    component: AdminLayoutComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['administrador'] },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard general',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/dashboard/dashboard-admin.component').then((m) => m.DashboardAdminComponent),
      },
      {
        path: 'incidencias',
        pathMatch: 'full',
        title: 'Incidencias',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/incidencias/incidencias-hub.component').then((m) => m.IncidenciasHubComponent),
      },
      {
        path: 'incidencias/pendientes',
        title: 'Pendientes',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/incidencias/pendientes/pendientes.component').then((m) => m.PendientesComponent),
      },
      {
        path: 'incidencias/todas',
        title: 'Todas las incidencias',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/incidencias/todas/todas.component').then((m) => m.TodasComponent),
      },
      {
        path: 'incidencias/detalle/:id',
        title: 'Detalle de la incidencia',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/incidencias/detalle/detalle-admin.component').then((m) => m.DetalleAdminComponent),
      },
      { path: 'incidencias/clasificar/:id', redirectTo: 'incidencias/detalle/:id' },
      {
        path: 'mantenimiento',
        pathMatch: 'full',
        title: 'Mantenimiento',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/mantenimiento/mantenimiento-hub.component').then((m) => m.MantenimientoHubComponent),
      },
      {
        path: 'mantenimiento/programar',
        title: 'Programar mantenimiento preventivo',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/mantenimiento/programar/programar.component').then((m) => m.ProgramarMantenimientoComponent),
      },
      {
        path: 'mantenimiento/activos',
        title: 'Registrar activo',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/activos/registrar/registrar-activo.component').then((m) => m.RegistrarActivoComponent),
      },
      {
        path: 'mantenimiento/historial',
        title: 'Historial de activos',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/mantenimiento/historial/historial-activo.component').then((m) => m.HistorialActivoComponent),
      },
      {
        path: 'mantenimiento/historial/:id',
        title: 'Historial de activo',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/mantenimiento/historial/historial-activo.component').then((m) => m.HistorialActivoComponent),
      },
      {
        path: 'mantenimiento/correctivo',
        title: 'Mantenimiento correctivo',
        data: { menu: 'rail', fondo: 'terraza', vista: 'correctivos' },
        loadComponent: () =>
          import('./features/mantenimiento/actividad/actividad-mantenimiento.component').then((m) => m.ActividadMantenimientoComponent),
      },
      {
        path: 'mantenimiento/calendario',
        title: 'Calendario de mantenimiento',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/mantenimiento/calendario/calendario-mantenimiento.component').then((m) => m.CalendarioMantenimientoComponent),
      },
      {
        path: 'mantenimiento/indicadores',
        title: 'Indicadores de mantenimiento',
        data: { fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/mantenimiento/indicadores/indicadores-mantenimiento.component').then(
            (m) => m.IndicadoresMantenimientoComponent
          ),
      },
      {
        path: 'mantenimiento/costos',
        title: 'Costos de mantenimiento',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/mantenimiento/costos/costos-mantenimiento.component').then(
            (m) => m.CostosMantenimientoComponent
          ),
      },
      {
        path: 'mantenimiento/costos/:id',
        title: 'Detalle de costos del activo',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/mantenimiento/costos/costos-mantenimiento.component').then(
            (m) => m.CostosMantenimientoComponent
          ),
      },
      {
        path: 'alertas',
        pathMatch: 'full',
        title: 'Alertas',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/alertas/alertas-hub.component').then((m) => m.AlertasHubComponent),
      },
      {
        path: 'alertas/activas',
        title: 'Alertas activas',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/alertas/activas/alertas-activas.component').then((m) => m.AlertasActivasComponent),
      },
      {
        path: 'alertas/internas',
        title: 'Alertas internas del edificio',
        data: { fondo: 'terraza', menu: 'rail' },
        loadComponent: () => import('./features/alertas-internas/bandeja-alertas.component').then((m) => m.BandejaAlertasComponent),
      },

      // PMS-276: Gestión de usuarios
      {
        path: 'residentes',
        title: 'Gestión de usuarios',
        data: { fondo: 'edificio' },
        loadComponent: () =>
          import('./features/administrador/usuarios/gestion-usuarios/gestion-usuarios.component')
            .then((m) => m.GestionUsuariosComponent),
      },

      {
        path: 'visitas',
        title: 'Visitas del condominio',
        data: { fondo: 'terraza' },
        loadComponent: () =>
          import('./features/administrador/visitas/visitas-admin.component').then((m) => m.VisitasAdminComponent),
      },
      ...adminPendientes,
    ],
  },
  {
    path: 'login',
    title: 'Iniciar sesión',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Inicio',
        canActivate: [roleGuard],
        data: { fondo: 'ciudad', roles: ['residente'] },
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'administrador/inicio',
        title: 'Inicio del administrador',
        canActivate: [roleGuard],
        data: { fondo: 'ciudad', roles: ['administrador'] },
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'mantenimiento/inicio',
        title: 'Inicio de mantenimiento',
        canActivate: [roleGuard],
        data: { fondo: 'ciudad', roles: ['mantenimiento'] },
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'seguridad/inicio',
        title: 'Inicio de portería y seguridad',
        canActivate: [roleGuard],
        data: { fondo: 'ciudad', roles: ['seguridad'] },
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'seguridad/alertas',
        title: 'Bandeja de alertas internas',
        canActivate: [roleGuard],
        data: { roles: ['seguridad'], menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/alertas-internas/bandeja-alertas.component').then((m) => m.BandejaAlertasComponent),
      },
      {
        path: 'seguridad/visitas',
        title: 'Control de visitas',
        canActivate: [roleGuard],
        data: { roles: ['seguridad'], menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/seguridad/visitas/validar-visita.component').then((m) => m.ValidarVisitaComponent),
      },
      {
        path: 'seguridad/incidencias',
        canActivate: [roleGuard],
        data: { roles: ['seguridad'], gestionPorteria: true, fondo: 'edificio' },
        providers: [IncidenciasAdminService],
        children: [
          {
            path: '',
            pathMatch: 'full',
            title: 'Incidencias de portería',
            loadComponent: () =>
              import('./features/administrador/incidencias/incidencias-hub.component').then((m) => m.IncidenciasHubComponent),
          },
          {
            path: 'detalle/:id',
            title: 'Detalle de la incidencia',
            data: { menu: 'rail', fondo: 'terraza' },
            loadComponent: () => import('./features/administrador/incidencias/detalle/detalle-admin.component')
              .then((m) => m.DetalleAdminComponent),
          },
          ...listasIncidenciasPorteria,
        ],
      },
      {
        path: 'incidencias',
        pathMatch: 'full',
        title: 'Incidencias',
        data: { fondo: 'edificio' },
        loadComponent: () => import('./features/incidencias/incidencias.component').then((m) => m.IncidenciasComponent),
      },
      {
        path: 'incidencias/reportar',
        title: 'Reportar incidencia',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () => import('./features/incidencias/reportar/reportar.component').then((m) => m.ReportarComponent),
      },
      {
        path: 'incidencias/mis-incidencias',
        title: 'Mis incidencias',
        data: { fondo: 'edificio', titulo: 'Mis incidencias', filtro: 'todas' },
        loadComponent: () => import('./features/incidencias/listado/listado.component').then((m) => m.ListadoIncidenciasComponent),
      },
      {
        path: 'incidencias/seguimiento',
        title: 'Seguimiento de incidencias',
        data: { fondo: 'edificio', titulo: 'Seguimiento de incidencias', filtro: 'activas' },
        loadComponent: () => import('./features/incidencias/listado/listado.component').then((m) => m.ListadoIncidenciasComponent),
      },
      {
        path: 'incidencias/historial',
        title: 'Historial de incidencias',
        data: { fondo: 'edificio', titulo: 'Historial de incidencias', filtro: 'cerradas' },
        loadComponent: () => import('./features/incidencias/listado/listado.component').then((m) => m.ListadoIncidenciasComponent),
      },
      {
        path: 'incidencias/caso/:id',
        title: 'Seguimiento de incidencia',
        data: { menu: 'rail', fondo: 'edificio' },
        loadComponent: () => import('./features/incidencias/detalle/detalle.component').then((m) => m.DetalleIncidenciaComponent),
      },
      {
        path: 'incidencias/detalle/:id',
        title: 'Detalle de la incidencia',
        data: { menu: 'rail', fondo: 'edificio' },
        loadComponent: () => import('./features/incidencias/detalle/detalle.component').then((m) => m.DetalleIncidenciaComponent),
      },
      {
        path: 'incidencias/asignadas',
        title: 'Incidencias asignadas',
        data: { fondo: 'edificio', titulo: 'Incidencias asignadas', filtro: 'asignadas' },
        loadComponent: () => import('./features/incidencias/listado/listado.component').then((m) => m.ListadoIncidenciasComponent),
      },
      {
        path: 'mantenimiento',
        pathMatch: 'full',
        title: 'Mantenimientos',
        data: { fondo: 'edificio' },
        loadComponent: () => import('./features/mantenimiento/mantenimiento.component').then((m) => m.MantenimientoComponent),
      },
      {
        path: 'mantenimiento/tareas-asignadas',
        title: 'Tareas preventivas asignadas',
        canActivate: [roleGuard],
        data: { menu: 'rail', fondo: 'terraza', titulo: 'Tareas preventivas asignadas', roles: ['mantenimiento', 'administrador'] },
        loadComponent: () =>
          import('./features/mantenimiento/tareas-asignadas/tareas-asignadas.component').then((m) => m.TareasAsignadasComponent),
      },
      {
        path: 'mantenimiento/tarea/:id',
        title: 'Detalle de tarea preventiva',
        canActivate: [roleGuard],
        data: { menu: 'rail', fondo: 'edificio', roles: ['mantenimiento', 'administrador'] },
        loadComponent: () =>
          import('./features/mantenimiento/detalle-tarea/detalle-tarea.component').then((m) => m.DetalleTareaComponent),
      },
      {
        path: 'mantenimiento/correctivos',
        title: 'Mantenimientos correctivos',
        canActivate: [roleGuard],
        data: { menu: 'rail', fondo: 'terraza', vista: 'correctivos', roles: ['mantenimiento', 'administrador'] },
        loadComponent: () =>
          import('./features/mantenimiento/actividad/actividad-mantenimiento.component').then((m) => m.ActividadMantenimientoComponent),
      },
      {
        path: 'mantenimiento/calendario',
        title: 'Calendario de mantenimiento',
        canActivate: [roleGuard],
        data: { menu: 'rail', fondo: 'terraza', roles: ['mantenimiento', 'administrador'] },
        loadComponent: () =>
          import('./features/mantenimiento/calendario/calendario-mantenimiento.component').then((m) => m.CalendarioMantenimientoComponent),
      },
      {
        path: 'mantenimiento/historial',
        title: 'Historial de mantenimientos',
        canActivate: [roleGuard],
        data: { menu: 'rail', fondo: 'terraza', vista: 'historial', roles: ['mantenimiento', 'administrador'] },
        loadComponent: () =>
          import('./features/mantenimiento/actividad/actividad-mantenimiento.component').then((m) => m.ActividadMantenimientoComponent),
      },
         {
        path: 'modulo/alertas',
        title: 'Alertas',
        canActivate: [roleGuard],
        data: { roles: ['residente'], fondo: 'edificio' },
        loadComponent: () =>
          import('./features/alertas/alertas.component').then((m) => m.AlertasComponent),
      },
      {
        path: 'modulo/alertas/generar',
        title: 'Generar alerta interna',
        canActivate: [roleGuard],
        data: { roles: ['residente'], menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/alertas-internas/reportar-alerta.component').then((m) => m.ReportarAlertaComponent),
      },
      {
        path: 'modulo/mis-alertas',
        title: 'Mis alertas',
        canActivate: [roleGuard],
        data: { roles: ['residente'], menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/alertas-internas/mis-alertas.component').then((m) => m.MisAlertasComponent),
      },
      {
        path: 'modulo/alertas/activas',
        title: 'Alertas activas del edificio',
        data: { titulo: 'Alertas activas del edificio', fondo: 'edificio', volver: '/modulo/alertas', volverTexto: 'Volver a Alertas' },
        loadComponent: () => import('./features/placeholder/placeholder.component').then((m) => m.PlaceholderComponent),
      },
      {
        path: 'modulo/alertas/historial',
        title: 'Historial de alertas',
        data: { titulo: 'Historial de alertas', fondo: 'edificio', volver: '/modulo/alertas', volverTexto: 'Volver a Alertas' },
        loadComponent: () => import('./features/placeholder/placeholder.component').then((m) => m.PlaceholderComponent),
      },
      {
        path: 'modulo/alertas/detalle',
        title: 'Detalle de alerta',
        data: { titulo: 'Detalle de alerta', fondo: 'edificio', volver: '/modulo/alertas', volverTexto: 'Volver a Alertas' },
        loadComponent: () => import('./features/placeholder/placeholder.component').then((m) => m.PlaceholderComponent),
      },
      {
        path: 'modulo/mi-perfil',
        title: 'Mi perfil',
        data: { fondo: 'terraza' },
        loadComponent: () => import('./features/perfil/mi-perfil.component').then((m) => m.MiPerfilComponent),
      },
      {
        path: 'modulo/comunicados',
        title: 'Comunicados',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () => import('./features/comunicados/comunicados.component').then((m) => m.ComunicadosComponent),
      },
      {
        path: 'modulo/emergencia',
        title: 'Emergencia',
        data: { menu: 'rail', fondo: 'terraza' },
        loadComponent: () => import('./features/emergencia/emergencia.component').then((m) => m.EmergenciaComponent),
      },
      {
        path: 'modulo/visitas',
        pathMatch: 'full',
        title: 'Mis visitas',
        canActivate: [roleGuard],
        data: { roles: ['residente'], menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/visitas/mis-visitas/mis-visitas.component').then((m) => m.MisVisitasComponent),
      },
      {
        path: 'modulo/visitas/autorizar',
        title: 'Autorizar visita',
        canActivate: [roleGuard],
        data: { roles: ['residente'], menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/visitas/autorizar/autorizar-visita.component').then((m) => m.AutorizarVisitaComponent),
      },
      {
        path: 'modulo/visitas/:id/qr',
        title: 'Código de acceso',
        canActivate: [roleGuard],
        data: { roles: ['residente'], menu: 'rail', fondo: 'terraza' },
        loadComponent: () =>
          import('./features/visitas/codigo-acceso/codigo-acceso-visita.component').then(
            (m) => m.CodigoAccesoVisitaComponent
          ),
      },
      ...modulosPorteria,
      ...modulosPendientes,
    ],
  },
  { path: '**', redirectTo: '' },
];
