import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { onAuthStateChanged, User } from 'firebase/auth';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { auth } from './firebase.config';
import { IncidenciaApi } from '../../models/incidencia.model';
import { IntervencionPreventivaApi, TareaPreventivaApi } from '../../models/tarea-preventiva.model';

export type PeriodoDashboard = 'hoy' | 'mes' | '3m';

export interface AlertaPopupItem {
  id: number;
  codigo: string;
  titulo: string;
  ubicacion: string;
  descripcion: string;
  estado: string;
  responsable: string;
  reportadoPor: string;
  horaReporte: string;
  ultimaAccionHora: string;
  prioridadAlta: boolean;
}

export interface CategoriaIncidenciaResumen {
  nombre: string;
  cantidad: number;
  porcentaje: number;
}

export interface ItemAtencionUrgente {
  codigo: string;
  titulo: string;
  subtitulo: string;
  badge: string;
  tono: 'critica' | 'atencion' | 'vencido' | 'deuda';
  ruta: string;
}

export interface ProximoMantenimientoItem {
  id: number;
  dia: string;
  mes: string;
  titulo: string;
  subtitulo: string;
  estado: 'VENCIDO' | 'PENDIENTE' | 'PROGRAMADO';
  ruta: string;
}

export interface BarraFinanzaMes {
  mes: string;
  ingresos: number;
  gastos: number;
  alturaIngresos: number;
  alturaGastos: number;
}

export interface ResumenDashboardAdmin {
  actualizadoHora: string;
  incidenciasAbiertas: number;
  incidenciasCriticas: number;
  incidenciasEnAtencion: number;
  totalIncidenciasPeriodo: number;
  alertasActivas: number;
  alertasEnAtencion: number;
  alertasNuevas: number;
  mantenimientosPendientes: number;
  mantenimientosVencidos: number;
  morosidadTotal: number;
  unidadesMorosas: number;
  emergenciasActivas: number;
  ultimaEmergenciaTexto: string;
  visitasEsperadasHoy: number;
  visitasEnEdificioHoy: number;
  categoriasIncidencias: CategoriaIncidenciaResumen[];
  requiereAtencion: ItemAtencionUrgente[];
  proximosMantenimientos: ProximoMantenimientoItem[];
  ingresosMes: number;
  gastosMes: number;
  saldoMes: number;
  gastoMantenimientoMes: number;
  porcentajeCobranza: number;
  barrasFinanzas: BarraFinanzaMes[];
  alertasPopup: AlertaPopupItem[];
  disponibleFinanzas: boolean;
  disponibleIncidencias: boolean;
}

interface AlertaBandejaApi {
  id: number;
  codigo?: string;
  tipoAlerta?: { nombre?: string; codigo?: string } | null;
  ubicacion?: string;
  descripcion?: string;
  estado?: { nombre?: string; codigo?: string } | null;
  emisor?: { nombres?: string; apellidos?: string } | null;
  responsable?: { nombres?: string; apellidos?: string } | null;
  creadoEn?: string;
  actualizadoEn?: string;
}

interface CuotaUnidadApi {
  id: number;
  unidad?: { id?: number; codigo?: string; numero?: string; torre?: { nombre?: string } | null } | null;
  estado?: { codigo?: string; nombre?: string } | null;
  periodo?: string;
  concepto?: string;
  monto?: number;
  fechaVencimiento?: string;
}

interface VisitaApi {
  id: number;
  estadoVisita?: { codigo?: string; nombre?: string } | null;
  vigenteDesde?: string;
  vigenteHasta?: string;
}

@Injectable({
  providedIn: 'root',
})
export class DashboardAdminService {
  private readonly http = inject(HttpClient);

  async cargarResumen(periodo: PeriodoDashboard): Promise<ResumenDashboardAdmin> {
    const headers = await this.obtenerHeaders();

    try {
      const directo = await firstValueFrom(
        this.http.get<ResumenDashboardAdmin>(`${API_BASE_URL}/dashboard-admin?periodo=${periodo}`, { headers })
      );
      if (directo && typeof directo.incidenciasAbiertas === 'number') {
        return directo;
      }
    } catch {
      void 0;
    }

    const [incRes, alertasRes, tareasRes, intervRes, cuotasRes, visitasRes] = await Promise.allSettled([
      firstValueFrom(this.http.get<IncidenciaApi[]>(`${API_BASE_URL}/incidencia`, { headers })),
      firstValueFrom(this.http.get<AlertaBandejaApi[]>(`${API_BASE_URL}/alerta-interna/bandeja`, { headers })),
      firstValueFrom(this.http.get<TareaPreventivaApi[]>(`${API_BASE_URL}/tarea-preventiva`, { headers })),
      firstValueFrom(this.http.get<IntervencionPreventivaApi[]>(`${API_BASE_URL}/intervencion-preventiva`, { headers })),
      firstValueFrom(this.http.get<CuotaUnidadApi[]>(`${API_BASE_URL}/cuota-unidad`, { headers })),
      firstValueFrom(this.http.get<VisitaApi[]>(`${API_BASE_URL}/visita`, { headers })),
    ]);

    const incidencias = incRes.status === 'fulfilled' && Array.isArray(incRes.value) ? incRes.value : [];
    const alertas = alertasRes.status === 'fulfilled' && Array.isArray(alertasRes.value) ? alertasRes.value : [];
    const tareas = tareasRes.status === 'fulfilled' && Array.isArray(tareasRes.value) ? tareasRes.value : [];
    const intervenciones = intervRes.status === 'fulfilled' && Array.isArray(intervRes.value) ? intervRes.value : [];
    const cuotas = cuotasRes.status === 'fulfilled' && Array.isArray(cuotasRes.value) ? cuotasRes.value : [];
    const visitas = visitasRes.status === 'fulfilled' && Array.isArray(visitasRes.value) ? visitasRes.value : [];

    const ahora = new Date();
    const hoyIso = this.formatearIso(ahora);
    const fechaCorte = this.obtenerFechaCorte(ahora, periodo);

    const incidenciasPeriodo = incidencias.filter((i) => this.fechaEnPeriodo(i.fechaReporte, fechaCorte));
    const incidenciasAbiertasList = incidenciasPeriodo.filter((i) => {
      const cod = (i.estado?.codigo || i.estado?.nombre || '').toUpperCase();
      return !cod.includes('SOLUCIONADA') && !cod.includes('CERRADA');
    });
    const incidenciasEnAtencion = incidenciasAbiertasList.filter((i) =>
      (i.estado?.codigo || i.estado?.nombre || '').toUpperCase().includes('ATENC')
    ).length;
    const incidenciasCriticasList = incidenciasAbiertasList.filter((i) => {
      const cat = (i.categoria?.nombre || '').toUpperCase();
      return cat.includes('GASF') || cat.includes('ELEC') || cat.includes('ASCEN') || cat.includes('SEGUR');
    });

    const catMap = new Map<string, number>();
    for (const inc of incidenciasPeriodo) {
      const nombre = inc.categoria?.nombre || 'General';
      catMap.set(nombre, (catMap.get(nombre) ?? 0) + 1);
    }
    const maxCat = Math.max(1, ...Array.from(catMap.values()));
    const categoriasIncidencias: CategoriaIncidenciaResumen[] = Array.from(catMap.entries())
      .map(([nombre, cantidad]) => ({
        nombre,
        cantidad,
        porcentaje: Math.round((cantidad / maxCat) * 100),
      }))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 5);

    const alertasActivasList = alertas.filter((a) => {
      const est = (a.estado?.codigo || a.estado?.nombre || '').toUpperCase();
      return !est.includes('ATENDIDA') && !est.includes('CERRADA');
    });
    const alertasEnAtencion = alertasActivasList.filter((a) =>
      (a.estado?.codigo || a.estado?.nombre || '').toUpperCase().includes('ATENC')
    ).length;
    const alertasNuevas = alertasActivasList.length - alertasEnAtencion;

    const emergenciasList = alertasActivasList.filter((a) => {
      const tipo = (a.tipoAlerta?.nombre || a.tipoAlerta?.codigo || '').toUpperCase();
      return tipo.includes('EMERG') || tipo.includes('INCEND') || tipo.includes('MEDICA');
    });

    const alertasPopup: AlertaPopupItem[] = alertasActivasList.map((a) => {
      const tipo = a.tipoAlerta?.nombre || 'Alerta interna';
      const ubicacion = a.ubicacion || 'Áreas comunes';
      const emisor = a.emisor ? `${a.emisor.nombres ?? ''} ${a.emisor.apellidos ?? ''}`.trim() : 'Portería / Residente';
      const resp = a.responsable ? `${a.responsable.nombres ?? ''} ${a.responsable.apellidos ?? ''}`.trim() : 'Portería / Seguridad';
      const est = a.estado?.nombre || 'Emitida';
      return {
        id: a.id,
        codigo: a.codigo || `ALT-${String(a.id).padStart(4, '0')}`,
        titulo: `${tipo} · ${ubicacion}`,
        ubicacion,
        descripcion: a.descripcion || 'Alerta interna activa pendiente de atención en el condominio.',
        estado: est,
        responsable: resp || 'Mantenimiento',
        reportadoPor: emisor || 'Portería',
        horaReporte: this.extraerHora(a.creadoEn),
        ultimaAccionHora: this.extraerHora(a.actualizadoEn || a.creadoEn),
        prioridadAlta: true,
      };
    });

    const tareasNoFinales = tareas.filter((t) => {
      const cod = (t.estado?.codigo || t.estado?.nombre || '').toUpperCase();
      return !cod.includes('EJECUTADA') && !cod.includes('CANCELADA');
    });
    const tareasVencidas = tareasNoFinales.filter((t) => {
      const cod = (t.estado?.codigo || t.estado?.nombre || '').toUpperCase();
      const fecha = (t.programadaPara || '').slice(0, 10);
      return cod.includes('VENCID') || (Boolean(fecha) && fecha < hoyIso);
    });

    const proximosMantenimientos: ProximoMantenimientoItem[] = tareasNoFinales
      .slice()
      .sort((a, b) => (a.programadaPara || '').localeCompare(b.programadaPara || ''))
      .slice(0, 4)
      .map((t) => {
        const fecha = (t.programadaPara || hoyIso).slice(0, 10);
        const cod = (t.estado?.codigo || t.estado?.nombre || '').toUpperCase();
        const esVencido = cod.includes('VENCID') || fecha < hoyIso;
        const esEnEjecucion = cod.includes('EJECUCION');
        const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
        const meses = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
        return {
          id: t.id,
          dia: partes ? partes[3] : '--',
          mes: partes ? (meses[Number(partes[2]) - 1] ?? 'MES') : 'MES',
          titulo: t.titulo || 'Mantenimiento preventivo',
          subtitulo: `${t.activo?.nombre || 'Activo'} · ${
            t.responsable ? `${t.responsable.nombres} ${t.responsable.apellidos}`.trim() : 'Mantenimiento'
          }`,
          estado: esVencido ? 'VENCIDO' : esEnEjecucion ? 'PENDIENTE' : 'PROGRAMADO',
          ruta: '/administrador/mantenimiento/calendario',
        };
      });

    const cuotasPendientes = cuotas.filter((c) => {
      const est = (c.estado?.codigo || c.estado?.nombre || '').toUpperCase();
      return est.includes('PEND') || est.includes('VENC') || est.includes('MORA');
    });
    const cuotasPagadas = cuotas.filter((c) => (c.estado?.codigo || c.estado?.nombre || '').toUpperCase().includes('PAG'));
    const morosidadTotal = cuotasPendientes.reduce((acc, c) => acc + (Number(c.monto) || 0), 0);
    const unidadesMorosasSet = new Set(cuotasPendientes.map((c) => c.unidad?.id ?? c.id));

    const ingresosMes = cuotasPagadas.reduce((acc, c) => acc + (Number(c.monto) || 0), 0);
    const gastoMantenimientoMes = intervenciones.reduce((acc, i) => acc + (Number(i.costo) || 0), 0);
    const totalCuotasMes = ingresosMes + morosidadTotal;
    const porcentajeCobranza = totalCuotasMes > 0 ? Math.round((ingresosMes / totalCuotasMes) * 100) : 0;

    const visitasHoy = visitas.filter((v) => {
      const desde = (v.vigenteDesde || '').slice(0, 10);
      const hasta = (v.vigenteHasta || desde).slice(0, 10);
      return Boolean(desde) && hoyIso >= desde && hoyIso <= hasta;
    });
    const visitasEnEdificioHoy = visitasHoy.filter((v) =>
      (v.estadoVisita?.codigo || v.estadoVisita?.nombre || '').toUpperCase().includes('INGRES')
    ).length;

    const requiereAtencion: ItemAtencionUrgente[] = [];
    for (const inc of incidenciasCriticasList.slice(0, 2)) {
      requiereAtencion.push({
        codigo: inc.codigo || `INC-${inc.id}`,
        titulo: inc.descripcion || inc.categoria?.nombre || 'Incidencia abierta',
        subtitulo: `${inc.ubicacion || 'Condominio'} · ${inc.estado?.nombre || 'Abierta'}`,
        badge: 'CRÍTICA',
        tono: 'critica',
        ruta: `/administrador/incidencias/detalle/${inc.id}`,
      });
    }
    for (const al of alertasPopup.slice(0, 1)) {
      requiereAtencion.push({
        codigo: al.codigo,
        titulo: al.titulo,
        subtitulo: `${al.reportadoPor} · ${al.ultimaAccionHora}`,
        badge: al.estado.toUpperCase(),
        tono: 'atencion',
        ruta: '/administrador/alertas/activas',
      });
    }
    for (const tv of tareasVencidas.slice(0, 1)) {
      requiereAtencion.push({
        codigo: `MNT-${String(tv.id).padStart(4, '0')}`,
        titulo: tv.titulo || 'Mantenimiento vencido',
        subtitulo: `Programado ${(tv.programadaPara || '').slice(0, 10)} · sin ejecutar`,
        badge: 'VENCIDO',
        tono: 'vencido',
        ruta: '/administrador/mantenimiento/calendario',
      });
    }
    for (const cuota of cuotasPendientes.slice(0, 1)) {
      const uni = cuota.unidad?.codigo || cuota.unidad?.numero || `Unidad ${cuota.id}`;
      requiereAtencion.push({
        codigo: `CUOTA ${cuota.periodo || ''}`.trim(),
        titulo: `${cuota.unidad?.torre?.nombre ? cuota.unidad.torre.nombre + ' · ' : ''}${uni}`,
        subtitulo: `${cuota.concepto || 'Cuota pendiente'} · S/ ${Number(cuota.monto || 0).toFixed(0)}`,
        badge: 'DEUDA',
        tono: 'deuda',
        ruta: '/administrador/finanzas',
      });
    }

    const barrasFinanzas = this.construirBarrasFinanzas(ahora, cuotas, intervenciones);

    return {
      actualizadoHora: `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`,
      incidenciasAbiertas: incidenciasAbiertasList.length,
      incidenciasCriticas: incidenciasCriticasList.length,
      incidenciasEnAtencion,
      totalIncidenciasPeriodo: incidenciasPeriodo.length,
      alertasActivas: alertasActivasList.length,
      alertasEnAtencion,
      alertasNuevas,
      mantenimientosPendientes: tareasNoFinales.length,
      mantenimientosVencidos: tareasVencidas.length,
      morosidadTotal,
      unidadesMorosas: unidadesMorosasSet.size,
      emergenciasActivas: emergenciasList.length,
      ultimaEmergenciaTexto: emergenciasList[0]?.ubicacion || 'Sin emergencias activas',
      visitasEsperadasHoy: visitasHoy.length,
      visitasEnEdificioHoy,
      categoriasIncidencias,
      requiereAtencion: requiereAtencion.slice(0, 4),
      proximosMantenimientos,
      ingresosMes,
      gastosMes: gastoMantenimientoMes,
      saldoMes: ingresosMes - gastoMantenimientoMes,
      gastoMantenimientoMes,
      porcentajeCobranza,
      barrasFinanzas,
      alertasPopup,
      disponibleFinanzas: cuotasRes.status === 'fulfilled',
      disponibleIncidencias: incRes.status === 'fulfilled',
    };
  }

  private construirBarrasFinanzas(
    ahora: Date,
    cuotas: CuotaUnidadApi[],
    intervenciones: IntervencionPreventivaApi[]
  ): BarraFinanzaMes[] {
    const mesesCortos = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
    const resultado: { mes: string; ingresos: number; gastos: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const ingresos = cuotas
        .filter((c) => (c.periodo || '').startsWith(ym) && (c.estado?.codigo || '').toUpperCase().includes('PAG'))
        .reduce((acc, c) => acc + (Number(c.monto) || 0), 0);
      const gastos = intervenciones
        .filter((inv) => (inv.ejecutadoEn || inv.creadoEn || '').startsWith(ym))
        .reduce((acc, inv) => acc + (Number(inv.costo) || 0), 0);
      resultado.push({
        mes: mesesCortos[d.getMonth()],
        ingresos,
        gastos,
      });
    }

    const maximo = Math.max(1, ...resultado.flatMap((r) => [r.ingresos, r.gastos]));
    return resultado.map((r) => ({
      ...r,
      alturaIngresos: r.ingresos > 0 ? Math.max(18, Math.round((r.ingresos / maximo) * 100)) : 8,
      alturaGastos: r.gastos > 0 ? Math.max(18, Math.round((r.gastos / maximo) * 100)) : 8,
    }));
  }

  private obtenerFechaCorte(ahora: Date, periodo: PeriodoDashboard): string {
    if (periodo === 'hoy') return this.formatearIso(ahora);
    if (periodo === 'mes') {
      return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-01`;
    }
    const hace3 = new Date(ahora.getFullYear(), ahora.getMonth() - 3, ahora.getDate());
    return this.formatearIso(hace3);
  }

  private fechaEnPeriodo(valor: string | undefined, fechaCorte: string): boolean {
    if (!valor) return false;
    const iso = valor.slice(0, 10);
    return iso >= fechaCorte;
  }

  private extraerHora(valor?: string): string {
    if (!valor) return '--:--';
    const match = /T(\d{2}:\d{2})/.exec(valor);
    return match ? match[1] : '--:--';
  }

  private formatearIso(fecha: Date): string {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private async obtenerHeaders(): Promise<HttpHeaders> {
    const usuario = await this.obtenerUsuarioAutenticado();
    if (!usuario) {
      throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
    }
    const token = await usuario.getIdToken();
    return new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });
  }

  private obtenerUsuarioAutenticado(): Promise<User | null> {
    if (auth.currentUser) return Promise.resolve(auth.currentUser);
    return new Promise((resolve) => {
      const unsub = onAuthStateChanged(auth, (user) => {
        unsub();
        resolve(user);
      });
    });
  }
}
