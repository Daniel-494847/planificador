import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { Usuario } from './models';

export interface UsuarioAdmin extends Usuario {
  activo: boolean;
  creado_en?: string;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);

  async listarUsuarios(): Promise<UsuarioAdmin[]> {
    const datos = await firstValueFrom(
      this.http.get<{ usuarios: UsuarioAdmin[] }>('/api/admin/usuarios', { withCredentials: true })
    );
    return datos.usuarios ?? [];
  }

  async crearUsuario(payload: { nombre: string; email: string; password?: string; rol: 'docente' | 'administrador' }): Promise<UsuarioAdmin> {
    const datos = await firstValueFrom(
      this.http.post<{ usuario: UsuarioAdmin }>('/api/admin/usuarios', payload, { withCredentials: true })
    );
    return datos.usuario;
  }

  async actualizarUsuario(id: number | string, payload: { nombre?: string; rol?: 'docente' | 'administrador'; password?: string; activo?: boolean }): Promise<UsuarioAdmin> {
    const datos = await firstValueFrom(
      this.http.put<{ usuario: UsuarioAdmin }>(`/api/admin/usuarios/${id}`, payload, { withCredentials: true })
    );
    return datos.usuario;
  }

  async eliminarUsuario(id: number | string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/usuarios/${id}`, { withCredentials: true }));
  }

  async restablecerPassword(id: number | string): Promise<void> {
    await firstValueFrom(
      this.http.post(`/api/admin/usuarios/${id}/restablecer-password`, {}, { withCredentials: true })
    );
  }
}
