import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { onAuthStateChanged, User } from 'firebase/auth';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { auth } from './firebase.config';
import { ActivoApi } from '../../models/activo.model';
import { IncidenciaApi } from '../../models/incidencia.model';
import { IntervencionPreventivaApi, TareaPreventivaApi } from '../../models/tarea-preventiva.model';

export type PeriodoCostoKey = '3m' | '6m' | 'anio' | 'personalizado';

export interface RangoPeriodo {
  desde: string;
  hasta: string;
}

export interface IntervencionCostoItem {
  clave: string;
  origen: 'PREVENTIVO' | 'CORRECTIVO';
  origenId: number;
  activoId: number;
  fecha: string;
  codigo: string;
  descripcion: string;
  subtitulo: string;
  responsable: string;
  costo: number | null;
  comprobante?: string | null;
  nota?: string | null;
  registradoLocal?: boolean;
}

export interface ResumenActivoCosto {
  activoId: number;
  codigo: string;
  nombre: string;
  ubicacion: string;
  categoria: string;
  totalCosto: number;
  cantidadIntervenciones: number;
  cantidadConCosto: number;
  cantidadSinCosto: number;
  porcentajeParticipacion: number;
  intervenciones: IntervencionCostoItem[];
}

export interface RegistroCostoPayload {
  clave: string;
  monto: number;
  fechaGasto: string;
  responsable: string;
  comprobante?: string;
  nota?: string;
}

interface CostoLocalGuardado {
  monto: number;
  fechaGasto: string;
  responsable: string;
  comprobante?: string;
  nota?: string;
  registradoEn: string;
}

const STORAGE_KEY = 'pms_costos_intervenciones_v1';

@Injectable({
  providedIn: 'root',
})
export class CostosMantenimientoService {
  private readonly http = inject(HttpClient);
  private cacheActivos: ActivoApi[] = [];
  private cacheTareas: TareaPreventivaApi[] = [];
  private cacheIntervenciones: IntervencionPreventivaApi[] = [];
  private cacheIncidencias: IncidenciaApi[] = [];
  private cargado = false;

  calcularRango(tipo: PeriodoCostoKey, custom?: RangoPeriodo): RangoPeriodo {
    if (tipo === 'personalizado' && custom?.desde && custom?.hasta) {
      return { desde: custom.desde, hasta: custom.hasta };
    }
    const hoy = new Date();
    const hasta = this.formatearFechaIso(hoy);
    if (tipo === 'anio') {
      return { desde: `${hoy.getFullYear()}-01-01`, hasta };
    }
    const meses = tipo === '3m' ? 3 : 6;
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - meses, hoy.getDate());
    return { desde: this.formatearFechaIso(inicio), hasta };
  }

  async cargarDatosBase(forzar = false): Promise<void> {
    if (this.cargado && !forzar) return;
    const headers = await this.obtenerHeaders();
    const [activosRes, tareasRes, intervRes, incRes] = await Promise.allSettled([
      firstValueFrom(this.http.get<ActivoApi[]>(`${API_BASE_URL}/activo`, { headers })),
      firstValueFrom(this.http.get<TareaPreventivaApi[]>(`${API_BASE_URL}/tarea-preventiva`, { headers })),
      firstValueFrom(this.http.get<IntervencionPreventivaApi[]>(`${API_BASE_URL}/intervencion-preventiva`, { headers })),
      firstValueFrom(this.http.get<IncidenciaApi[]>(`${API_BASE_URL}/incidencia`, { headers })),
    ]);

    if (
      activosRes.status === 'rejected' &&
      tareasRes.status === 'rejected' &&
      intervRes.status === 'rejected' &&
      incRes.status === 'rejected'
    ) {
      throw new Error('No se pudo conectar con el servidor para consultar los costos de mantenimiento.');
    }

    this.cacheActivos = activosRes.status === 'fulfilled' && Array.isArray(activosRes.value) ? activosRes.value : [];
    this.cacheTareas = tareasRes.status === 'fulfilled' && Array.isArray(tareasRes.value) ? tareasRes.value : [];
    this.cacheIntervenciones = intervRes.status === 'fulfilled' && Array.isArray(intervRes.value) ? intervRes.value : [];
    this.cacheIncidencias = incRes.status === 'fulfilled' && Array.isArray(incRes.value) ? incRes.value : [];
    this.cargado = true;
  }

  obtenerRankingPorPeriodo(rango: RangoPeriodo): ResumenActivoCosto[] {
    const mapaLocal = this.leerCostosLocales();
    const mapaActivos = new Map<number, ActivoApi>();
    for (const activo of this.cacheActivos) {
      if (activo.id !== undefined) {
        mapaActivos.set(activo.id, activo);
      }
    }

    const mapaTareas = new Map<number, TareaPreventivaApi>();
    for (const tarea of this.cacheTareas) {
      if (tarea.id !== undefined) {
        mapaTareas.set(tarea.id, tarea);
      }
    }

    const agrupado = new Map<number, IntervencionCostoItem[]>();
    const tareasConIntervencion = new Set<number>();
    const clavesVistas = new Set<string>();

    for (let idx = 0; idx < this.cacheIntervenciones.length; idx++) {
      const interv = this.cacheIntervenciones[idx];
      const tareaId = typeof interv.tareaPreventiva === 'number'
        ? interv.tareaPreventiva
        : interv.tareaPreventiva?.id;
      if (tareaId) tareasConIntervencion.add(tareaId);
      const tarea = tareaId ? mapaTareas.get(tareaId) : undefined;
      const activoId = tarea?.activo?.id;
      if (!activoId) continue;

      const fecha = this.extraerFechaIso(interv.ejecutadoEn || interv.creadoEn);
      if (!this.estaEnRango(fecha, rango)) continue;

      const huella = `${activoId}-${tareaId ?? 0}-${fecha}-${(interv.accionesRealizadas || '').trim().toLowerCase()}`;
      if (clavesVistas.has(huella)) continue;
      clavesVistas.add(huella);

      const idInterv = interv.id ?? tareaId ?? idx + 1;
      const clave = interv.id ? `PREV-${interv.id}` : `PREV-T${tareaId ?? 0}-${idx}`;
      const local = mapaLocal[clave];
      const costoBackend = typeof interv.costo === 'number' && interv.costo > 0 ? interv.costo : null;
      const costoFinal = local ? local.monto : costoBackend;

      const responsableBackend =
        interv.proveedor?.razonSocial ||
        interv.proveedor?.nombre ||
        [interv.ejecutorUsuario?.nombres, interv.ejecutorUsuario?.apellidos].filter(Boolean).join(' ') ||
        'Equipo de Mantenimiento';

      const item: IntervencionCostoItem = {
        clave,
        origen: 'PREVENTIVO',
        origenId: idInterv,
        activoId,
        fecha: local?.fechaGasto || fecha,
        codigo: `MNT-${String(idInterv).padStart(4, '0')}`,
        descripcion: tarea?.titulo || 'Mantenimiento preventivo',
        subtitulo: interv.accionesRealizadas || interv.observaciones || 'Intervención preventiva ejecutada',
        responsable: local?.responsable || responsableBackend,
        costo: costoFinal,
        comprobante: local?.comprobante ?? null,
        nota: local?.nota ?? null,
        registradoLocal: Boolean(local),
      };

      const lista = agrupado.get(activoId) ?? [];
      lista.push(item);
      agrupado.set(activoId, lista);
    }

    for (const tarea of this.cacheTareas) {
      if (!tarea.id || tareasConIntervencion.has(tarea.id)) continue;
      const codigoEstado = tarea.estado?.codigo?.toUpperCase() ?? '';
      if (codigoEstado !== 'EJECUTADA') continue;

      const activoId = tarea.activo?.id;
      if (!activoId) continue;

      const fecha = this.extraerFechaIso(tarea.fechaFin || tarea.fechaInicio || tarea.programadaPara);
      if (!this.estaEnRango(fecha, rango)) continue;

      const clave = `TAREA-${tarea.id}`;
      const local = mapaLocal[clave];
      const responsableBackend = tarea.responsable
        ? `${tarea.responsable.nombres} ${tarea.responsable.apellidos}`.trim()
        : 'Equipo de Mantenimiento';

      const item: IntervencionCostoItem = {
        clave,
        origen: 'PREVENTIVO',
        origenId: tarea.id,
        activoId,
        fecha: local?.fechaGasto || fecha,
        codigo: `MNT-${String(tarea.id).padStart(4, '0')}`,
        descripcion: tarea.titulo || 'Mantenimiento preventivo',
        subtitulo: tarea.descripcion || 'Tarea preventiva ejecutada',
        responsable: local?.responsable || responsableBackend,
        costo: local ? local.monto : null,
        comprobante: local?.comprobante ?? null,
        nota: local?.nota ?? null,
        registradoLocal: Boolean(local),
      };

      const lista = agrupado.get(activoId) ?? [];
      lista.push(item);
      agrupado.set(activoId, lista);
    }

    for (const inc of this.cacheIncidencias) {
      const incExt = inc as IncidenciaApi & {
        activo?: { id?: number } | null;
        costo?: number | null;
      };
      const activoId = incExt.activo?.id;
      if (!activoId) continue;

      const fecha = this.extraerFechaIso(inc.fechaReporte);
      if (!this.estaEnRango(fecha, rango)) continue;

      const clave = `INC-${inc.id}`;
      const local = mapaLocal[clave];
      const costoCrudo = incExt.costo;
      const costoBackend = typeof costoCrudo === 'number' && costoCrudo > 0 ? costoCrudo : null;
      const costoFinal = local ? local.monto : costoBackend;

      const responsableBackend = inc.responsableActual
        ? `${inc.responsableActual.nombres} ${inc.responsableActual.apellidos}`.trim()
        : 'Sin responsable asignado';

      const item: IntervencionCostoItem = {
        clave,
        origen: 'CORRECTIVO',
        origenId: inc.id,
        activoId,
        fecha: local?.fechaGasto || fecha,
        codigo: inc.codigo || `INC-${String(inc.id).padStart(4, '0')}`,
        descripcion: inc.categoria?.nombre || 'Incidencia reportada',
        subtitulo: inc.descripcion || inc.ubicacion || 'Atención correctiva',
        responsable: local?.responsable || responsableBackend,
        costo: costoFinal,
        comprobante: local?.comprobante ?? null,
        nota: local?.nota ?? null,
        registradoLocal: Boolean(local),
      };

      const lista = agrupado.get(activoId) ?? [];
      lista.push(item);
      agrupado.set(activoId, lista);
    }

    const resumenes: ResumenActivoCosto[] = [];
    for (const activo of this.cacheActivos) {
      if (activo.id === undefined) continue;
      const items = (agrupado.get(activo.id) ?? []).sort((a, b) => b.fecha.localeCompare(a.fecha));
      const conCosto = items.filter((item) => item.costo !== null && item.costo > 0);
      const totalCosto = conCosto.reduce((acc, item) => acc + (item.costo ?? 0), 0);

      resumenes.push({
        activoId: activo.id,
        codigo: activo.codigo || `ACT-${activo.id}`,
        nombre: activo.nombre,
        ubicacion: activo.ubicacion || 'Condominio',
        categoria: activo.tipoActivo?.nombre || 'GENERAL',
        totalCosto,
        cantidadIntervenciones: items.length,
        cantidadConCosto: conCosto.length,
        cantidadSinCosto: items.length - conCosto.length,
        porcentajeParticipacion: 0,
        intervenciones: items,
      });
    }

    const totalPeriodo = resumenes.reduce((acc, r) => acc + r.totalCosto, 0);
    for (const r of resumenes) {
      r.porcentajeParticipacion = totalPeriodo > 0 ? Math.round((r.totalCosto / totalPeriodo) * 100) : 0;
    }

    return resumenes.sort((a, b) => {
      if (b.totalCosto !== a.totalCosto) return b.totalCosto - a.totalCosto;
      return b.cantidadIntervenciones - a.cantidadIntervenciones;
    });
  }

  obtenerDetalleActivo(activoId: number, rango: RangoPeriodo): ResumenActivoCosto | null {
    const lista = this.obtenerRankingPorPeriodo(rango);
    return lista.find((item) => item.activoId === activoId) ?? null;
  }

  registrarCostoIntervencion(payload: RegistroCostoPayload): void {
    const actual = this.leerCostosLocales();
    actual[payload.clave] = {
      monto: payload.monto,
      fechaGasto: payload.fechaGasto,
      responsable: payload.responsable.trim() || 'Equipo de Mantenimiento',
      comprobante: payload.comprobante?.trim() || undefined,
      nota: payload.nota?.trim() || undefined,
      registradoEn: new Date().toISOString(),
    };
    this.guardarCostosLocales(actual);
  }

  guardarCostoPorOrigen(
    origen: 'PREVENTIVO' | 'CORRECTIVO',
    origenId: number,
    monto: number,
    fechaGasto: string,
    responsable = 'Equipo de Mantenimiento'
  ): void {
    const prefijo = origen === 'PREVENTIVO' ? 'PREV' : 'INC';
    this.registrarCostoIntervencion({
      clave: `${prefijo}-${origenId}`,
      monto,
      fechaGasto: this.extraerFechaIso(fechaGasto),
      responsable,
    });
  }

  private leerCostosLocales(): Record<string, CostoLocalGuardado> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, CostoLocalGuardado>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private guardarCostosLocales(data: Record<string, CostoLocalGuardado>): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      return;
    }
  }

  private extraerFechaIso(valor?: string | null): string {
    if (!valor) return this.formatearFechaIso(new Date());
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(valor.trim());
    if (match) return match[1];
    const parsed = new Date(valor);
    if (Number.isNaN(parsed.getTime())) return this.formatearFechaIso(new Date());
    return this.formatearFechaIso(parsed);
  }

  private estaEnRango(fecha: string, rango: RangoPeriodo): boolean {
    if (!rango.desde || !rango.hasta) return true;
    return fecha >= rango.desde && fecha <= rango.hasta;
  }

  private formatearFechaIso(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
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
