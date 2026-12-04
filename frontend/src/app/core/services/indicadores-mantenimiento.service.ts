import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { onAuthStateChanged, type User } from 'firebase/auth';

import { auth } from './firebase.config';
import { API_BASE_URL } from '../config/api.config';
import { TareaPreventivaApi } from '../../models/tarea-preventiva.model';
import { ActivoApi } from '../../models/activo.model';

export interface IndicadoresMantenimientoApi {
  pendientes: number;
  vencidas: number;
  ejecutadas: number;
  fallasRecurrentes: number;
  fechaInicio: string;
  fechaFin: string;
}

export interface TareaPorAtender {
  id: number;
  codigo: string;
  titulo: string;
  activoNombre: string;
  detalle: string;
  estado: 'VENCIDA' | 'PENDIENTE';
  tiempoTexto: string;
  fechaCivil: string;
}

export interface FallaRecurrenteItem {
  activoId: number;
  codigo: string;
  nombre: string;
  ubicacion: string;
  tipo: string;
  totalFallas: number;
}

interface IncidenciaResumenApi {
  id: number;
  fechaReporte?: string | number[] | null;
  activo?: {
    id: number;
    codigo?: string | null;
    nombre?: string | null;
  } | null;
}

@Injectable({ providedIn: 'root' })
export class IndicadoresMantenimientoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = API_BASE_URL;

  private async esperarUsuario(): Promise<User> {
    if (auth.currentUser) {
      return auth.currentUser;
    }

    const usuario = await new Promise<User | null>((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, (actual) => {
        unsubscribe();
        resolve(actual);
      });
    });

    if (!usuario) {
      throw new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized',
        error: { message: 'Debes iniciar sesión para consultar los indicadores.' },
      });
    }

    return usuario;
  }

  private async obtenerHeaders(): Promise<HttpHeaders> {
    const usuario = await this.esperarUsuario();
    const token = await usuario.getIdToken();

    return new HttpHeaders({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    });
  }

  async obtenerIndicadores(
    fechaInicio: string,
    fechaFin: string
  ): Promise<IndicadoresMantenimientoApi> {
    const headers = await this.obtenerHeaders();
    const params = new HttpParams()
      .set('fechaInicio', fechaInicio)
      .set('fechaFin', fechaFin);

    return firstValueFrom(
      this.http.get<IndicadoresMantenimientoApi>(
        `${this.apiBaseUrl}/indicadores-mantenimiento`,
        { headers, params }
      )
    );
  }

  async obtenerTareasPorAtender(
    fechaInicio: string,
    fechaFin: string
  ): Promise<TareaPorAtender[]> {
    const headers = await this.obtenerHeaders();
    const tareas = await firstValueFrom(
      this.http.get<TareaPreventivaApi[]>(
        `${this.apiBaseUrl}/tarea-preventiva`,
        { headers }
      )
    );

    const hoy = this.fechaHoyLima();

    return (tareas ?? [])
      .map((t) => {
        const fechaCivil = this.extraerFechaCivil(t.programadaPara);
        return { tarea: t, fechaCivil };
      })
      .filter(({ tarea, fechaCivil }) => {
        if (!fechaCivil || fechaCivil < fechaInicio || fechaCivil > fechaFin) {
          return false;
        }
        const codigoEstado = (tarea.estado?.codigo ?? '').toUpperCase();
        return codigoEstado !== 'EJECUTADA' && codigoEstado !== 'CANCELADA';
      })
      .map(({ tarea, fechaCivil }) => {
        const codigoEstado = (tarea.estado?.codigo ?? '').toUpperCase();
        const vencida = codigoEstado === 'VENCIDA' || fechaCivil < hoy;
        const anio = fechaCivil.slice(0, 4) || String(new Date().getFullYear());
        const idPad = String(tarea.id).padStart(4, '0');
        const frecuencia = tarea.planMantenimiento?.frecuencia?.nombre ?? tarea.titulo;
        const fechaTexto = this.formatearFechaCorta(fechaCivil);

        return {
          id: tarea.id,
          codigo: `MNT-${anio}-${idPad}`,
          titulo: tarea.titulo,
          activoNombre: tarea.activo?.nombre ?? 'Activo sin nombre',
          detalle: `${frecuencia} · programado ${fechaTexto}`,
          estado: vencida ? ('VENCIDA' as const) : ('PENDIENTE' as const),
          tiempoTexto: this.calcularTiempoRelativo(fechaCivil, hoy),
          fechaCivil,
        };
      })
      .sort((a, b) => {
        if (a.estado !== b.estado) {
          return a.estado === 'VENCIDA' ? -1 : 1;
        }
        return a.fechaCivil.localeCompare(b.fechaCivil);
      });
  }

  async obtenerFallasRecurrentes(
    fechaInicio: string,
    fechaFin: string
  ): Promise<FallaRecurrenteItem[]> {
    const headers = await this.obtenerHeaders();
    const [incidencias, activos] = await Promise.all([
      firstValueFrom(
        this.http.get<IncidenciaResumenApi[]>(
          `${this.apiBaseUrl}/incidencia`,
          { headers }
        )
      ),
      firstValueFrom(
        this.http.get<ActivoApi[]>(
          `${this.apiBaseUrl}/activo`,
          { headers }
        )
      ).catch(() => [] as ActivoApi[]),
    ]);

    const mapaActivos = new Map<number, ActivoApi>();
    for (const activo of activos ?? []) {
      if (activo.id != null) {
        mapaActivos.set(activo.id, activo);
      }
    }

    const conteo = new Map<number, FallaRecurrenteItem>();

    for (const inc of incidencias ?? []) {
      if (!inc.activo?.id) {
        continue;
      }
      const fechaCivil = this.extraerFechaCivil(inc.fechaReporte);
      if (!fechaCivil || fechaCivil < fechaInicio || fechaCivil > fechaFin) {
        continue;
      }

      const existente = conteo.get(inc.activo.id);
      if (existente) {
        existente.totalFallas += 1;
      } else {
        const activoInfo = mapaActivos.get(inc.activo.id);
        conteo.set(inc.activo.id, {
          activoId: inc.activo.id,
          codigo: inc.activo.codigo ?? activoInfo?.codigo ?? `ACT-${inc.activo.id}`,
          nombre: inc.activo.nombre ?? activoInfo?.nombre ?? 'Activo',
          ubicacion: activoInfo?.ubicacion ?? 'Sin ubicación',
          tipo: activoInfo?.tipoActivo?.nombre ?? 'Activo',
          totalFallas: 1,
        });
      }
    }

    return Array.from(conteo.values())
      .filter((item) => item.totalFallas >= 2)
      .sort((a, b) => b.totalFallas - a.totalFallas);
  }

  fechaHoyLima(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private extraerFechaCivil(valor: string | number[] | null | undefined): string {
    if (!valor) {
      return '';
    }
    if (Array.isArray(valor)) {
      const [anio, mes, dia] = valor;
      if (!anio || !mes || !dia) {
        return '';
      }
      return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(valor.trim());
    return match ? match[1] : '';
  }

  private formatearFechaCorta(fechaCivil: string): string {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaCivil);
    if (!partes) {
      return fechaCivil;
    }
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const anio = partes[1];
    const mesIdx = Number(partes[2]) - 1;
    const dia = partes[3];
    return `${dia} ${meses[mesIdx] ?? partes[2]} ${anio}`;
  }

  private calcularTiempoRelativo(fechaCivil: string, hoy: string): string {
    const diffMs = this.aMilisegundosUtc(fechaCivil) - this.aMilisegundosUtc(hoy);
    const dias = Math.round(diffMs / 86_400_000);
    if (dias === 0) {
      return 'Hoy';
    }
    if (dias < 0) {
      const abs = Math.abs(dias);
      return `Hace ${abs} ${abs === 1 ? 'día' : 'días'}`;
    }
    return `En ${dias} ${dias === 1 ? 'día' : 'días'}`;
  }

  private aMilisegundosUtc(fechaCivil: string): number {
    const [anio, mes, dia] = fechaCivil.split('-').map(Number);
    return Date.UTC(anio, mes - 1, dia);
  }
}
