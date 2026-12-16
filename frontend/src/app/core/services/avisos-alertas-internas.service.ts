import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';
import { auth } from './firebase.config';
import { AvisoAlertaInterna, leerAvisosAlertasInternas } from '../../shared/alertas/seguimiento-alertas-internas';

@Injectable({ providedIn: 'root' })
export class AvisosAlertasInternasService {
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(AuthService);

  async consultar(): Promise<AvisoAlertaInterna[]> {
    const perfil = this.sesion.usuario(), usuario = auth.currentUser;
    if (!perfil || !['administrador', 'seguridad'].includes(perfil.rol) || !usuario) throw new Error('No hay una sesión autorizada.');
    const token = await usuario.getIdToken();
    const actual = this.sesion.usuario();
    if (actual?.id !== perfil.id || actual?.rol !== perfil.rol || auth.currentUser?.uid !== usuario.uid) throw new Error('La sesión cambió.');
    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    const datos = await firstValueFrom(this.http.get<unknown>(`${API_BASE_URL}/alerta-interna/bandeja`, { headers }).pipe(timeout(15000)));
    return leerAvisosAlertasInternas(datos);
  }
}
