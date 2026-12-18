import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { FirebaseService } from './firebase.service';
import type { Usuario } from './models';

const CLAVE_INVITADO = 'pdc_invitado';

interface RespuestaUsuario {
  usuario: Usuario | null;
}

/**
 * Servicio de cuentas: inicio de sesión Firebase y sesión local del servidor.
 * Se comunica con el backend Python (backend/app.py) usando cookies de sesión.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly firebase = inject(FirebaseService);

  constructor() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('pdc_local_users');
      localStorage.removeItem('pdc_local_session');
    }
  }

  /** Usuario activo o null si no hay sesión. */
  readonly usuario = signal<Usuario | null>(null);
  /** true cuando ya se consultó el estado de la sesión. */
  readonly lista = signal(false);
  /** true cuando el usuario eligió continuar sin cuenta. */
  readonly invitado = signal(localStorage.getItem(CLAVE_INVITADO) === '1');

  readonly autenticado = computed(() => !!this.usuario());
  readonly esInvitado = computed(() => !this.usuario() && this.invitado());
  readonly rol = computed(() => this.usuario()?.rol ?? null);
  readonly esAdmin = computed(() => this.rol() === 'administrador' || this.rol() === 'admin');
  readonly esDocente = computed(() => this.rol() === 'docente' || this.rol() === 'usuario' || (!this.esAdmin() && this.autenticado()));

  /** Consulta la sesión activa en el servidor. */
  async sesion(): Promise<Usuario | null> {
    try {
      const datos = await firstValueFrom(
        this.http.get<RespuestaUsuario>('/auth/me', { withCredentials: true })
      );
      this.usuario.set(datos.usuario);
      if (datos.usuario) {
        this.invitado.set(false);
        localStorage.removeItem(CLAVE_INVITADO);
      }
    } catch {
      this.usuario.set(null);
    } finally {
      this.lista.set(true);
    }
    return this.usuario();
  }

  async iniciarSesion(email: string, password: string): Promise<Usuario> {
    const credential = await this.firebase.iniciarConCorreo(email, password);
    return this.desdeFirebase(credential);
  }

  /** Solicita un enlace de restablecimiento de contraseña al backend. */
  async solicitarRestablecimientoContrasena(email: string): Promise<string> {
    const datos = await firstValueFrom(
      this.http.post<{ mensaje: string }>(
        '/auth/password-reset',
        { email },
        { withCredentials: true }
      )
    );
    return datos.mensaje;
  }

  /** Inicio de sesión con Google; el servidor exige un perfil creado por admin. */
  async iniciarSesionGoogle(): Promise<Usuario> {
    const credential = await this.firebase.iniciarConGoogle();
    return this.desdeFirebase(credential);
  }

  /** Intercambia un token de Firebase por la sesión del servidor. */
  private async desdeFirebase(credential: string): Promise<Usuario> {
    const datos = await firstValueFrom(
      this.http.post<RespuestaUsuario>(
        '/auth/firebase',
        { credential },
        { withCredentials: true }
      )
    );
    this.usuario.set(datos.usuario);
    this.invitado.set(false);
    localStorage.removeItem(CLAVE_INVITADO);
    return datos.usuario!;
  }

  async cerrarSesion(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post('/auth/logout', {}, { withCredentials: true })
      );
    } finally {
      void this.firebase.salir();
      this.usuario.set(null);
      this.invitado.set(false);
      localStorage.removeItem(CLAVE_INVITADO);
    }
  }

  /** Modo invitado deshabilitado: se requiere inicio de sesión. */
  continuarSinCuenta(): void {
    this.usuario.set(null);
    this.invitado.set(false);
    localStorage.removeItem(CLAVE_INVITADO);
    this.lista.set(true);
  }

  /** Clave única por usuario para el almacenamiento local. */
  get claveUsuario(): string {
    return this.usuario() ? String(this.usuario()!.id) : 'guest';
  }
}
