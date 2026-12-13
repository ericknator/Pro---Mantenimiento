import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { onAuthStateChanged, User } from 'firebase/auth';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { auth } from './firebase.config';
import { ActivoApi } from '../../models/activo.model';
import { IncidenciaApi } from '../../models/incidencia.model';
import { IntervencionPreventivaApi, TareaPreventivaApi } from '../../models/tarea-preventiva.model';
import { costoConfirmado, fechaCivilCosto, fechaHoyCostosLima, rangoCostos } from '../../shared/costos/periodos-costos';
import { errorPeriodo, esFechaCivil } from '../../shared/filtro-periodo/periodo-consulta';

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
  private versionCarga = 0;

  calcularRango(tipo: PeriodoCostoKey, custom?: RangoPeriodo): RangoPeriodo {
    return rangoCostos(tipo, custom);
  }

  async cargarDatosBase(forzar = false): Promise<void> {
    if (this.cargado && !forzar) return;
    const version = ++this.versionCarga;
    this.cargado = false;
    this.cacheActivos = []; this.cacheTareas = []; this.cacheIntervenciones = []; this.cacheIncidencias = [];
    const headers = await this.obtenerHeaders();
    const [activosRes, tareasRes, intervRes, incRes] = await Promise.allSettled([
      firstValueFrom(this.http.get<ActivoApi[]>(`${API_BASE_URL}/activo`, { headers })),
      firstValueFrom(this.http.get<TareaPreventivaApi[]>(`${API_BASE_URL}/tarea-preventiva`, { headers })),
      firstValueFrom(this.http.get<IntervencionPreventivaApi[]>(`${API_BASE_URL}/intervencion-preventiva`, { headers })),
      firstValueFrom(this.http.get<IncidenciaApi[]>(`${API_BASE_URL}/incidencia`, { headers })),
    ]);

    if (version !== this.versionCarga) throw new Error('La consulta fue sustituida por una actualización más reciente.');
    if (activosRes.status === 'rejected' || tareasRes.status === 'rejected' ||
        intervRes.status === 'rejected' || incRes.status === 'rejected') {
      throw new Error('No se pudieron consultar todas las fuentes de costos. Reintenta; no se confirma ausencia de datos.');
    }
    for (const lista of [activosRes.value, tareasRes.value, intervRes.value, incRes.value]) {
      if (!Array.isArray(lista) || lista.some(r => !r || typeof r.id !== 'number' || !Number.isSafeInteger(r.id) || r.id <= 0) ||
          new Set(lista.map(r => r.id)).size !== lista.length) {
        throw new Error('Una consulta devolvió registros incompletos o duplicados. No se pudieron verificar los costos.');
      }
    }
    this.cacheActivos = activosRes.value;
    this.cacheTareas = tareasRes.value;
    this.cacheIntervenciones = intervRes.value;
    this.cacheIncidencias = incRes.value;
    this.cargado = true;
  }

  obtenerRankingPorPeriodo(rango: RangoPeriodo): ResumenActivoCosto[] {
    const error = errorPeriodo(rango);
    if (error) throw new Error(error);
    if (!this.cargado) throw new Error('Consulta nuevamente los costos antes de mostrar resultados.');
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

    for (let idx = 0; idx < this.cacheIntervenciones.length; idx++) {
      const interv = this.cacheIntervenciones[idx];
      const tareaId = typeof interv.tareaPreventiva === 'number'
        ? interv.tareaPreventiva
        : interv.tareaPreventiva?.id;
      if (tareaId) tareasConIntervencion.add(tareaId);
      const tarea = tareaId ? mapaTareas.get(tareaId) : undefined;
      const activoId = tarea?.activo?.id;
      if (!activoId || !mapaActivos.has(activoId)) throw new Error('No se pudo asociar una intervención con su activo.');

      const fecha = this.extraerFechaIso(interv.ejecutadoEn);
      if (!this.estaEnRango(fecha, rango)) continue;

      const idInterv = interv.id!;
      const clave = `PREV-${idInterv}`;
      const local = mapaLocal[clave];
      const costoFinal = costoConfirmado(interv.costo);

      const responsableBackend =
        interv.proveedor?.razonSocial ||
        interv.proveedor?.nombre ||
        [interv.ejecutorUsuario?.nombres, interv.ejecutorUsuario?.apellidos].filter(Boolean).join(' ') ||
        'Sin responsable informado';

      const item: IntervencionCostoItem = {
        clave,
        origen: 'PREVENTIVO',
        origenId: idInterv,
        activoId,
        fecha,
        codigo: `MNT-${String(idInterv).padStart(4, '0')}`,
        descripcion: tarea?.titulo || 'Mantenimiento preventivo',
        subtitulo: interv.accionesRealizadas || interv.observaciones || 'Intervención preventiva ejecutada',
        responsable: responsableBackend,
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
      if (!activoId || !mapaActivos.has(activoId)) throw new Error('No se pudo asociar una tarea con su activo.');

      const fecha = this.extraerFechaIso(tarea.fechaFin);
      if (!this.estaEnRango(fecha, rango)) continue;

      const clave = `TAREA-${tarea.id}`;
      const local = mapaLocal[clave];
      const responsableBackend = tarea.responsable
        ? `${tarea.responsable.nombres} ${tarea.responsable.apellidos}`.trim()
        : 'Sin responsable informado';

      const item: IntervencionCostoItem = {
        clave,
        origen: 'PREVENTIVO',
        origenId: tarea.id,
        activoId,
        fecha,
        codigo: `MNT-${String(tarea.id).padStart(4, '0')}`,
        descripcion: tarea.titulo || 'Mantenimiento preventivo',
        subtitulo: tarea.descripcion || 'Tarea preventiva ejecutada',
        responsable: responsableBackend,
        costo: null,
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
      if (!mapaActivos.has(activoId)) throw new Error('No se pudo asociar una incidencia con su activo.');
      if (!inc.fechaSolucion) continue;

      const fecha = this.extraerFechaIso(inc.fechaSolucion);
      if (!this.estaEnRango(fecha, rango)) continue;

      const clave = `INC-${inc.id}`;
      const local = mapaLocal[clave];
      const costoFinal = costoConfirmado(incExt.costo);

      const responsableBackend = inc.responsableActual
        ? `${inc.responsableActual.nombres} ${inc.responsableActual.apellidos}`.trim()
        : 'Sin responsable asignado';

      const item: IntervencionCostoItem = {
        clave,
        origen: 'CORRECTIVO',
        origenId: inc.id,
        activoId,
        fecha,
        codigo: inc.codigo || `INC-${String(inc.id).padStart(4, '0')}`,
        descripcion: inc.categoria?.nombre || 'Incidencia reportada',
        subtitulo: inc.descripcion || inc.ubicacion || 'Atención correctiva',
        responsable: responsableBackend,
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
      const conCosto = items.filter((item) => item.costo !== null);
      const centimos = conCosto.reduce((acc, item) => acc + Math.round(item.costo! * 100), 0);
      if (!Number.isSafeInteger(centimos)) throw new Error('El total de costos excede el rango verificable.');
      const totalCosto = centimos / 100;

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
    if (!/^(?:PREV|INC|TAREA)-[1-9]\d*$/.test(payload.clave) || !esFechaCivil(payload.fechaGasto) ||
        costoConfirmado(payload.monto) === null || payload.monto <= 0) {
      throw new Error('Revisa la intervención, el monto y la fecha del borrador.');
    }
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
  ): boolean {
    const prefijo = origen === 'PREVENTIVO' ? 'PREV' : 'INC';
    try {
      this.registrarCostoIntervencion({
        clave: `${prefijo}-${origenId}`, monto,
        fechaGasto: /Z$/.test(fechaGasto) ? fechaHoyCostosLima(new Date(fechaGasto)) : this.extraerFechaIso(fechaGasto),
        responsable,
      });
      return true;
    } catch { return false; }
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
      throw new Error('No se pudo guardar el borrador en este navegador.');
    }
  }

  private extraerFechaIso(valor?: string | null): string {
    return fechaCivilCosto(valor);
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
