import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';
import { auth } from './firebase.config';
import { EstadoParaAviso, leerEstadosParaAvisos } from '../../shared/incidencias/seguimiento-avisos';

@Injectable({ providedIn: 'root' })
export class AvisosIncidenciasService {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(AuthService);

  async consultar(): Promise<EstadoParaAviso[]> {
    const perfil = this.sesion.usuario();
    const usuario = auth.currentUser;
    if (perfil?.rol !== 'administrador' || !usuario) throw new Error('No hay una sesión administrativa válida.');
    const headers = new HttpHeaders({ Authorization: `Bearer ${await usuario.getIdToken()}` });
    const datos = await firstValueFrom(this.http.get<unknown>(`${API_BASE_URL}/incidencia`, { headers }).pipe(timeout(15000)));
    return leerEstadosParaAvisos(datos);
  }
}
