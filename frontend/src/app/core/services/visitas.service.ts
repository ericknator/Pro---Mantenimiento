import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { onAuthStateChanged, type User } from 'firebase/auth';

import { auth } from './firebase.config';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';
import { normalizarFechaHoraCivil, SolicitudAutorizacionVisita } from '../../shared/visitas/validacion-autorizacion';

export interface TipoVisitaApi {
  id: number;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  activo: boolean;
}

export interface EstadoVisitaApi {
  id: number;
  codigo: string;
  nombre: string;
  esFinal?: boolean;
  activo?: boolean;
}

export interface UnidadVisitaApi {
  id: number;
  piso?: number | null;
  numero?: string | null;
  referencia?: string | null;
  activo?: boolean | null;
  torre?: {
    id?: number;
    codigo?: string | null;
    nombre?: string | null;
  } | null;
}

export interface VisitaApi {
  id: number;
  codigo: string;
  nombreVisitante: string;
  documentoVisitante?: string | null;
  observacion?: string | null;
  vigenteDesde: string | number[];
  vigenteHasta: string | number[];
  codigoAcceso?: string | null;
  creadoEn?: string | number[];
  actualizadoEn?: string | number[];
  unidad?: UnidadVisitaApi | null;
  tipoVisita?: TipoVisitaApi | null;
  estadoVisita?: EstadoVisitaApi | null;
  autorizadoPor?: {
    id?: number;
    nombres?: string;
    apellidos?: string;
  } | null;
}

export interface UnidadResidenteItem {
  id: number;
  etiqueta: string;
}

export type VisitaConsultaAdmin = Pick<VisitaApi,
  'id' | 'codigo' | 'nombreVisitante' | 'vigenteDesde' | 'vigenteHasta' | 'unidad' | 'tipoVisita' | 'estadoVisita'>;

interface UsuarioUnidadApi {
  id: number;
  activo?: boolean | null;
  esPrincipal?: boolean | null;
  usuario?: { id?: number } | null;
  unidad?: UnidadVisitaApi | null;
}

export type EstadoVisualVisita = 'VIGENTE' | 'PROGRAMADA' | 'VENCIDA' | 'USADA' |
  'REVOCADA' | 'CANCELADA' | 'INVALIDA' | 'SIN_VERIFICAR';

@Injectable({ providedIn: 'root' })
export class VisitasService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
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
        error: { message: 'Debes iniciar sesión para gestionar visitas.' },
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

  async obtenerMisVisitas(): Promise<VisitaApi[]> {
    const headers = await this.obtenerHeaders();
    const respuesta = await firstValueFrom(
      this.http.get<VisitaApi[]>(`${this.apiBaseUrl}/visita/mis-visitas`, { headers })
    );
    return respuesta ?? [];
  }

  async obtenerVisitasAdministracion(): Promise<VisitaConsultaAdmin[]> {
    if (this.authService.usuario()?.rol !== 'administrador') {
      throw new HttpErrorResponse({ status: 403 });
    }
    const headers = await this.obtenerHeaders();
    const respuesta = await firstValueFrom(
      this.http.get<VisitaApi[]>(`${this.apiBaseUrl}/visita`, { headers })
    );
    if (!Array.isArray(respuesta)) {
      throw new Error('La consulta de visitas devolvió una respuesta inválida.');
    }
    return respuesta.map(({ id, codigo, nombreVisitante, vigenteDesde, vigenteHasta, unidad, tipoVisita, estadoVisita }) => ({
      id, codigo, nombreVisitante, vigenteDesde, vigenteHasta, unidad, tipoVisita, estadoVisita,
    }));
  }

  async obtenerVisitaPorId(id: number): Promise<VisitaApi> {
    const headers = await this.obtenerHeaders();
    try {
      return await firstValueFrom(
        this.http.get<VisitaApi>(`${this.apiBaseUrl}/visita/${id}`, { headers })
      );
    } catch {
      const lista = await this.obtenerMisVisitas();
      const encontrada = lista.find((v) => v.id === id);
      if (!encontrada) {
        throw new Error('No se encontró la autorización solicitada.');
      }
      return encontrada;
    }
  }

  async obtenerTiposVisita(): Promise<TipoVisitaApi[]> {
    const headers = await this.obtenerHeaders();
    try {
      const tipos = await firstValueFrom(
        this.http.get<TipoVisitaApi[]>(`${this.apiBaseUrl}/tipo-visita/custom`, { headers })
      );
      return (tipos ?? []).filter((t) => t.activo !== false);
    } catch {
      const tipos = await firstValueFrom(
        this.http.get<TipoVisitaApi[]>(`${this.apiBaseUrl}/tipo-visita`, { headers })
      );
      return (tipos ?? []).filter((t) => t.activo !== false);
    }
  }

  async obtenerUnidadesResidente(): Promise<UnidadResidenteItem[]> {
    const headers = await this.obtenerHeaders();
    const usuarioId = Number(this.authService.usuario()?.id ?? 0);

    let registros: UsuarioUnidadApi[] = [];
    try {
      registros = await firstValueFrom(
        this.http.get<UsuarioUnidadApi[]>(`${this.apiBaseUrl}/usuario-unidad/custom`, { headers })
      );
    } catch {
      registros = await firstValueFrom(
        this.http.get<UsuarioUnidadApi[]>(`${this.apiBaseUrl}/usuario-unidad`, { headers })
      );
    }

    const mapa = new Map<number, UnidadResidenteItem>();
    for (const reg of registros ?? []) {
      if (reg.activo === false || !reg.unidad?.id) {
        continue;
      }
      if (usuarioId > 0 && reg.usuario?.id != null && reg.usuario.id !== usuarioId) {
        continue;
      }
      if (!mapa.has(reg.unidad.id)) {
        mapa.set(reg.unidad.id, {
          id: reg.unidad.id,
          etiqueta: this.formatearUnidad(reg.unidad),
        });
      }
    }

    return Array.from(mapa.values());
  }

  async registrarVisita(solicitud: SolicitudAutorizacionVisita): Promise<VisitaApi> {
    const headers = await this.obtenerHeaders();
    return firstValueFrom(
      this.http.post<VisitaApi>(`${this.apiBaseUrl}/visita`, solicitud, { headers })
    );
  }

  async generarCodigoAcceso(id: number): Promise<VisitaApi> {
    const headers = await this.obtenerHeaders();
    return firstValueFrom(
      this.http.post<VisitaApi>(`${this.apiBaseUrl}/visita/${id}/generar-codigo`, {}, { headers })
    );
  }

  clasificarEstado(visita: Pick<VisitaApi, 'id' | 'estadoVisita' | 'vigenteDesde' | 'vigenteHasta'>,
    fechaActual = this.ahoraLimaIso()): EstadoVisualVisita {
    if (!Number.isSafeInteger(visita.id) || visita.id <= 0 || visita.estadoVisita?.activo === false) {
      return 'SIN_VERIFICAR';
    }
    const codigo = typeof visita.estadoVisita?.codigo === 'string' ? visita.estadoVisita.codigo.toUpperCase() : '';
    if (['INGRESADA', 'USADA', 'FINALIZADA', 'COMPLETADA', 'SALIDA'].includes(codigo)) return 'USADA';
    if (codigo === 'REVOCADA') return 'REVOCADA';
    if (codigo === 'CANCELADA' || codigo === 'ANULADA') return 'CANCELADA';
    if (codigo === 'INVALIDA') return 'INVALIDA';
    if (codigo === 'VENCIDA') return 'VENCIDA';
    if (codigo !== 'PREAUTORIZADA' || visita.estadoVisita?.esFinal) return 'SIN_VERIFICAR';

    const ahora = normalizarFechaHoraCivil(fechaActual);
    const desde = this.normalizarFechaIso(visita.vigenteDesde);
    const hasta = this.normalizarFechaIso(visita.vigenteHasta);
    if (!ahora || !desde || !hasta || hasta <= desde) return 'SIN_VERIFICAR';
    if (ahora >= hasta) return 'VENCIDA';
    return ahora < desde ? 'PROGRAMADA' : 'VIGENTE';
  }

  formatearUnidad(unidad?: UnidadVisitaApi | null): string {
    if (!unidad) {
      return 'Unidad asignada';
    }
    const torre = unidad.torre?.nombre ?? '';
    const numero = unidad.numero ? `Dpto. ${unidad.numero}` : '';
    const partes = [torre, numero].filter(Boolean);
    return partes.join(' · ') || unidad.referencia || `Unidad #${unidad.id}`;
  }

  normalizarFechaIso(valor: string | number[] | null | undefined): string {
    if (!valor) {
      return '';
    }
    if (Array.isArray(valor)) {
      const [anio, mes, dia, hora = 0, min = 0, seg = 0, nanos = 0] = valor;
      if (valor.length < 3 || valor.length > 7 || !valor.every(Number.isInteger) ||
          nanos < 0 || nanos > 999_999_999) {
        return '';
      }
      const civil = `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}T${String(hora).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
      return normalizarFechaHoraCivil(civil) ?? '';
    }
    if (typeof valor !== 'string') return '';
    const limpio = valor.trim();
    const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2})(?:\.\d{1,9})?)?$/.exec(limpio);
    if (match) {
      return normalizarFechaHoraCivil(`${match[1]}T${match[2]}:${match[3] ?? '00'}`) ?? '';
    }
    return '';
  }

  formatearFechaHora(valor: string | number[] | null | undefined): string {
    const iso = this.normalizarFechaIso(valor);
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
    if (!match) {
      return '—';
    }
    return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`;
  }

  ahoraLimaIso(): string {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date());

    const get = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '00';
    const hora = get('hour') === '24' ? '00' : get('hour');
    return `${get('year')}-${get('month')}-${get('day')}T${hora}:${get('minute')}:${get('second')}`;
  }

  extraerMensajeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'No se pudo conectar con el servidor. Verifica tu conexión.';
      }
      if (error.status === 401 || error.status === 403) {
        return 'No tienes autorización o tu sesión ha expirado.';
      }

      const body = error.error;
      if (typeof body === 'string' && body.trim()) {
        return body.trim();
      }
      if (typeof body === 'object' && body !== null) {
        const obj = body as { mensaje?: unknown; message?: unknown; trace?: unknown };
        if (typeof obj.mensaje === 'string' && obj.mensaje.trim()) {
          return obj.mensaje.trim();
        }
        if (typeof obj.message === 'string' && obj.message.trim()) {
          return obj.message.trim();
        }
        if (typeof obj.trace === 'string') {
          const match = /RuntimeException:\s*([^\r\n]+)/.exec(obj.trace);
          if (match?.[1]?.trim()) {
            return match[1].trim();
          }
        }
      }
    }

    return error instanceof Error && error.message ? error.message : fallback;
  }
}

