import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { auth } from './firebase.config';
import { AuthService } from './auth.service';
import { VisitaApi } from './visitas.service';
import { adaptarEventoVisita, adaptarResultadoAcceso } from '../../shared/visitas/adaptadores-porteria';
import { prepararConsultaPorteria, SolicitudValidacionAcceso } from '../../shared/visitas/consulta-porteria';
import { ResultadoAccesoVista } from '../../shared/visitas/resultado-acceso.component';
import { EventoVisitaVista } from '../../shared/visitas/estado-evento-visita.component';
import { eventoDeVisita, ingresosActivos, IngresoActivoVista, observacionMovimiento } from '../../shared/visitas/movimientos-porteria';

@Injectable({ providedIn: 'root' })
export class VisitasPorteriaService {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(AuthService);

  private async headers(): Promise<HttpHeaders> {
    await this.sesion.inicializacion;
    if (!this.sesion.autenticado() || !auth.currentUser) {
      throw new HttpErrorResponse({ status: 401 });
    }
    if (this.sesion.usuario()?.rol !== 'seguridad') {
      throw new HttpErrorResponse({ status: 403 });
    }
    return new HttpHeaders({ Authorization: `Bearer ${await auth.currentUser.getIdToken()}` });
  }

  async obtenerEsperadasHoy(): Promise<VisitaApi[]> {
    const headers = await this.headers();
    const respuesta = await firstValueFrom(this.http.get<unknown>(`${API_BASE_URL}/visita/esperadas-hoy`, { headers }));
    if (!Array.isArray(respuesta) || respuesta.some(v => !v || !Number.isSafeInteger(v.id) || v.id <= 0 ||
        typeof v.nombreVisitante !== 'string' || !v.nombreVisitante.trim()) ||
        new Set(respuesta.map(v => v.id)).size !== respuesta.length) {
      throw new Error('El servidor no devolvió una lista de autorizaciones válida.');
    }
    return respuesta;
  }

  async validarAcceso(consulta: SolicitudValidacionAcceso): Promise<ResultadoAccesoVista> {
    const solicitud = prepararConsultaPorteria(consulta.tipoIdentificador, consulta.identificador);
    const headers = await this.headers();
    // Este POST guarda la decisión de acceso en el backend; no se reintenta automáticamente.
    const respuesta = await firstValueFrom(this.http.post<unknown>(`${API_BASE_URL}/visita/validar-acceso`, solicitud, { headers }));
    const resultado = adaptarResultadoAcceso(respuesta);
    if (resultado.permitido) {
      const datos = respuesta as Record<string, unknown>;
      if ((solicitud.tipoIdentificador === 'DNI' && datos['documentoVisitante'] !== solicitud.identificador) ||
          (solicitud.tipoIdentificador === 'VISITA_ID' && resultado.visitaId !== Number(solicitud.identificador))) {
        throw new Error('La respuesta no corresponde a la autorización consultada.');
      }
    }
    return resultado;
  }

  private async obtenerMovimientos(): Promise<unknown> {
    const headers = await this.headers();
    return firstValueFrom(this.http.get<unknown>(`${API_BASE_URL}/acceso-visita/custom`, { headers }));
  }

  async obtenerEventoVisita(visitaId: number): Promise<EventoVisitaVista | null> {
    this.comprobarId(visitaId);
    return eventoDeVisita(await this.obtenerMovimientos(), visitaId);
  }

  async obtenerIngresosActivos(): Promise<IngresoActivoVista[]> {
    return ingresosActivos(await this.obtenerMovimientos());
  }

  async obtenerEvento(eventoId: number, visitaId: number): Promise<EventoVisitaVista> {
    this.comprobarId(eventoId);
    this.comprobarId(visitaId);
    const headers = await this.headers();
    const respuesta = await firstValueFrom(this.http.get<unknown>(`${API_BASE_URL}/acceso-visita/${eventoId}`, { headers }));
    const evento = adaptarEventoVisita(respuesta, visitaId);
    if (evento.id !== eventoId) throw new Error('La consulta devolvió un evento diferente.');
    return evento;
  }

  async registrarIngreso(visitaId: number, observacion: string): Promise<void> {
    await this.registrarMovimiento(visitaId, observacion, 'ingreso', 'INGRESADA');
  }

  async registrarSalida(visitaId: number, observacion: string): Promise<void> {
    await this.registrarMovimiento(visitaId, observacion, 'salida', 'FINALIZADA');
  }

  private comprobarId(id: number): void {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('El identificador no es válido.');
  }

  private async registrarMovimiento(visitaId: number, observacion: string, tipo: 'ingreso' | 'salida', estado: string): Promise<void> {
    this.comprobarId(visitaId);
    const solicitud = { observacion: observacionMovimiento(observacion) };
    const headers = await this.headers();
    const respuesta = await firstValueFrom(this.http.post<VisitaApi>(`${API_BASE_URL}/visita/${visitaId}/registrar-${tipo}`, solicitud, { headers }));
    if (!respuesta || respuesta.id !== visitaId || respuesta.estadoVisita?.codigo !== estado || respuesta.estadoVisita.activo === false) {
      throw new Error('La respuesta no confirma el cambio de estado solicitado. Actualiza el movimiento antes de continuar.');
    }
  }
}

export function mensajeErrorPorteria(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se pudo conectar con el servidor. Verifica tu conexión.';
    if (error.status === 401) return 'Tu sesión expiró. Inicia sesión nuevamente.';
    if (error.status === 403) return 'No tienes permisos de portería para realizar esta operación.';
    if (error.status >= 500) return 'El servidor no pudo completar la operación.';
    const body = error.error;
    if (body && typeof body === 'object') {
      for (const mensaje of [body.mensaje, body.message]) {
        if (typeof mensaje === 'string' && mensaje.trim()) return mensaje.trim();
      }
    }
    return fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
