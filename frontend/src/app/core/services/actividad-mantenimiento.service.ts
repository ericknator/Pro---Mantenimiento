import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';
import { auth } from './firebase.config';
import { ResultadoActividad, correctivos, historialMantenimiento, validarPerfilActividad } from '../../shared/mantenimiento/actividad-mantenimiento';

@Injectable({ providedIn: 'root' })
export class ActividadMantenimientoService {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(AuthService);

  async consultar(vista: 'correctivos' | 'historial'): Promise<ResultadoActividad> {
    const perfil = this.sesion.usuario();
    const usuario = auth.currentUser;
    if (!perfil || !usuario) throw new Error('Debes iniciar sesión para consultar tus atenciones.');
    validarPerfilActividad(perfil.rol, perfil.id);
    const headers = new HttpHeaders({ Authorization: `Bearer ${await usuario.getIdToken()}` });
    const get = (recurso: string) => firstValueFrom(this.http.get<unknown>(`${API_BASE_URL}/${recurso}`, { headers }));
    const recursoIncidencias = perfil.rol === 'mantenimiento' ? 'incidencia/asignadas' : 'incidencia';
    if (vista === 'correctivos') return { registros: correctivos(await get(recursoIncidencias), perfil.rol, perfil.id), avisos: [] };
    const [tareas, intervenciones, incidencias] = await Promise.all([
      get('tarea-preventiva'), get('intervencion-preventiva'), get(recursoIncidencias),
    ]);
    return historialMantenimiento(tareas, intervenciones, incidencias, perfil.rol, perfil.id);
  }
}
