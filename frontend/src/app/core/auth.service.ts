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
 * Servicio de cuentas: registro, inicio de sesión y sesión actual.
 * Se comunica con el backend Python (backend/app.py) usando cookies de sesión.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly firebase = inject(FirebaseService);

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
    const datos = await firstValueFrom(
      this.http.post<RespuestaUsuario>(
        '/auth/login',
        { email, password },
        { withCredentials: true }
      )
    );
    this.usuario.set(datos.usuario);
    this.invitado.set(false);
    localStorage.removeItem(CLAVE_INVITADO);
    return datos.usuario!;
  }

  /**
   * Inicio de sesión con Google a través de Firebase.
   * Si la cuenta no existe en el servidor, se crea automáticamente (autoregistro).
   */
  async iniciarSesionGoogle(): Promise<Usuario> {
    const credential = await this.firebase.iniciarConGoogle();
    return this.desdeFirebase(credential);
  }

  /**
   * Autoregistro con Firebase: crea la cuenta con correo y contraseña en
   * Firebase y, al mismo tiempo, la cuenta de usuario en el servidor.
   */
  async registrarseConFirebase(
    nombre: string,
    email: string,
    password: string
  ): Promise<Usuario> {
    const credential = await this.firebase.crearCuentaCorreo(email, password);
    return this.desdeFirebase(credential, nombre);
  }

  /** Intercambia un token de Firebase por la sesión del servidor. */
  private async desdeFirebase(credential: string, nombre?: string): Promise<Usuario> {
    const datos = await firstValueFrom(
      this.http.post<RespuestaUsuario>(
        '/auth/firebase',
        { credential, ...(nombre ? { nombre } : {}) },
        { withCredentials: true }
      )
    );
    this.usuario.set(datos.usuario);
    this.invitado.set(false);
    localStorage.removeItem(CLAVE_INVITADO);
    return datos.usuario!;
  }

  async registrarse(nombre: string, email: string, password: string): Promise<Usuario> {
    const datos = await firstValueFrom(
      this.http.post<RespuestaUsuario>(
        '/auth/register',
        { nombre, email, password },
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
      localStorage.setItem(CLAVE_INVITADO, '1');
      this.invitado.set(true);
    }
  }

  /** Continuar sin cuenta (todo se guarda solo en este navegador). */
  continuarSinCuenta(): void {
    this.usuario.set(null);
    this.invitado.set(true);
    localStorage.setItem(CLAVE_INVITADO, '1');
    this.lista.set(true);
  }

  /** Clave única por usuario para el almacenamiento local. */
  get claveUsuario(): string {
    return this.usuario() ? String(this.usuario()!.id) : 'guest';
  }
}
