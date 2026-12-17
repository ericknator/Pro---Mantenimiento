import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { onAuthStateChanged, User } from 'firebase/auth';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../../core/config/api.config';
import { auth } from '../../core/services/firebase.config';
import { AuthService } from '../../core/services/auth.service';
import { PageHeroComponent } from '../../shared/page-hero/page-hero.component';

interface ComunicadoApi {
  id: number;
  titulo?: string;
  contenido?: string;
  publicadoEn?: string;
  vigenteDesde?: string | null;
  vigenteHasta?: string | null;
  activo?: boolean;
  autor?: {
    nombres?: string;
    apellidos?: string;
  } | null;
}

export interface ComunicadoItem {
  id: number;
  titulo: string;
  contenido: string;
  categoria: 'MANTENIMIENTO' | 'SEGURIDAD' | 'GENERAL';
  fecha: string;
  autor: string;
  destacado?: boolean;
}

const COMUNICADOS_RESPALDO: ComunicadoItem[] = [
  {
    id: 1,
    titulo: 'Mantenimiento preventivo de bombas de agua y cisterna',
    contenido:
      'Se realizará inspección técnica, limpieza de tablero y calibración de presostatos en Sala de Bombas (Sótano 2). El servicio de agua podría presentar variaciones leves de presión entre las 09:00 y 11:30 horas.',
    categoria: 'MANTENIMIENTO',
    fecha: '2026-12-16T09:00:00',
    autor: 'Administración · Condominio Nuevo Alcázar',
    destacado: true,
  },
  {
    id: 2,
    titulo: 'Revisión semestral de ascensores Torre 1 y Torre 2',
    contenido:
      'El equipo técnico ejecutará pruebas de nivelación, frenos y lubricación de guías. Durante la intervención cada torre mantendrá un ascensor operativo de forma alternada.',
    categoria: 'MANTENIMIENTO',
    fecha: '2026-12-14T15:30:00',
    autor: 'Área de Mantenimiento',
  },
  {
    id: 3,
    titulo: 'Control de accesos con código QR para visitantes y técnicos',
    contenido:
      'Recordamos que todo ingreso de proveedores o visitas debe contar con autorización previa y código QR vigente para agilizar la validación en portería.',
    categoria: 'SEGURIDAD',
    fecha: '2026-12-12T10:15:00',
    autor: 'Portería y Seguridad',
  },
  {
    id: 4,
    titulo: 'Horarios de atención y canales de reporte de incidencias',
    contenido:
      'Para reportar fallas en áreas comunes o equipos del edificio, utiliza el módulo de Incidencias o genera una Alerta interna en caso de requerir atención inmediata en sitio.',
    categoria: 'GENERAL',
    fecha: '2026-12-10T08:45:00',
    autor: 'Administración General',
  },
];

@Component({
  selector: 'app-comunicados',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeroComponent],
  templateUrl: './comunicados.component.html',
  styleUrl: './comunicados.component.scss',
})
export class ComunicadosComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  readonly cargando = signal(true);
  readonly filtroCategoria = signal<'TODOS' | 'MANTENIMIENTO' | 'SEGURIDAD' | 'GENERAL'>('TODOS');
  readonly busqueda = signal('');
  readonly comunicados = signal<ComunicadoItem[]>([]);
  readonly seleccionado = signal<ComunicadoItem | null>(null);

  readonly backLink = computed(() => {
    const rol = this.authService.usuario()?.rol;
    if (rol === 'mantenimiento') return '/mantenimiento/inicio';
    if (rol === 'seguridad') return '/seguridad/inicio';
    if (rol === 'administrador') return '/administrador/dashboard';
    return '/inicio';
  });

  readonly filtrados = computed(() => {
    const cat = this.filtroCategoria();
    const q = this.busqueda().trim().toLowerCase();
    return this.comunicados().filter((c) => {
      const matchCat = cat === 'TODOS' || c.categoria === cat;
      const matchQ =
        !q ||
        c.titulo.toLowerCase().includes(q) ||
        c.contenido.toLowerCase().includes(q) ||
        c.autor.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  });

  ngOnInit(): void {
    void this.cargarComunicados();
  }

  async cargarComunicados(): Promise<void> {
    this.cargando.set(true);
    try {
      const headers = await this.obtenerHeaders();
      const res = await firstValueFrom(
        this.http.get<ComunicadoApi[]>(`${API_BASE_URL}/comunicado`, { headers })
      );
      const activos = Array.isArray(res) ? res.filter((c) => c.activo !== false) : [];
      if (activos.length > 0) {
        const mapeados: ComunicadoItem[] = activos
          .map((c, idx) => ({
            id: c.id,
            titulo: c.titulo?.trim() || 'Comunicado del condominio',
            contenido: c.contenido?.trim() || '',
            categoria: this.inferirCategoria(c.titulo, c.contenido),
            fecha: c.publicadoEn || c.vigenteDesde || new Date().toISOString(),
            autor: c.autor
              ? `${c.autor.nombres ?? ''} ${c.autor.apellidos ?? ''}`.trim() || 'Administración'
              : 'Administración',
            destacado: idx === 0,
          }))
          .sort((a, b) => b.fecha.localeCompare(a.fecha));
        this.comunicados.set(mapeados);
        this.seleccionado.set(mapeados[0] ?? null);
      } else {
        this.comunicados.set(COMUNICADOS_RESPALDO);
        this.seleccionado.set(COMUNICADOS_RESPALDO[0]);
      }
    } catch {
      this.comunicados.set(COMUNICADOS_RESPALDO);
      this.seleccionado.set(COMUNICADOS_RESPALDO[0]);
    } finally {
      this.cargando.set(false);
    }
  }

  seleccionar(item: ComunicadoItem): void {
    this.seleccionado.set(item);
  }

  formatearFecha(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  private inferirCategoria(titulo?: string, contenido?: string): 'MANTENIMIENTO' | 'SEGURIDAD' | 'GENERAL' {
    const texto = `${titulo ?? ''} ${contenido ?? ''}`.toUpperCase();
    if (texto.includes('MANTEN') || texto.includes('ASCENSOR') || texto.includes('BOMBA') || texto.includes('AGUA')) {
      return 'MANTENIMIENTO';
    }
    if (texto.includes('SEGUR') || texto.includes('PORTER') || texto.includes('QR') || texto.includes('ACCESO')) {
      return 'SEGURIDAD';
    }
    return 'GENERAL';
  }

  private async obtenerHeaders(): Promise<HttpHeaders> {
    const usuario = await this.obtenerUsuarioAutenticado();
    if (!usuario) return new HttpHeaders();
    const token = await usuario.getIdToken();
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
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
