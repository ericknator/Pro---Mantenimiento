import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';
import { auth } from './firebase.config';
import { TareaCalendario, tareasCalendario } from '../../shared/mantenimiento/calendario';

@Injectable({ providedIn: 'root' })
export class CalendarioMantenimientoService {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(AuthService);

  async consultar(): Promise<TareaCalendario[]> {
    const perfil = this.sesion.usuario();
    const usuario = auth.currentUser;
    if (!perfil || !usuario || !['mantenimiento', 'administrador'].includes(perfil.rol)) {
      throw new Error('La sesión no permite consultar este calendario.');
    }
    const token = await usuario.getIdToken();
    const datos = await firstValueFrom(this.http.get<unknown>(`${API_BASE_URL}/tarea-preventiva`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    }));
    return tareasCalendario(datos, perfil.rol, perfil.id);
  }
}
