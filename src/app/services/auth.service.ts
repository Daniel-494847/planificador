import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Auth, authState, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, signOut, user } from '@angular/fire/auth';
import { GoogleAuthProvider, type User } from 'firebase/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(Auth);

  readonly user = toSignal<User | null>(user(this.auth), { initialValue: null });
  readonly uid = computed(() => this.user()?.uid ?? null);
  readonly autenticado = computed(() => !!this.user());
  readonly cargando = signal(false);
  readonly error = signal('');

  async iniciarSesion(correo: string, contrasena: string): Promise<void> {
    this.error.set('');
    this.cargando.set(true);
    try {
      await signInWithEmailAndPassword(this.auth, correo.trim(), contrasena);
    } catch (e) {
      this.error.set(this.mensajeError(e));
      throw e;
    } finally {
      this.cargando.set(false);
    }
  }

  async registrar(correo: string, contrasena: string): Promise<void> {
    this.error.set('');
    this.cargando.set(true);
    try {
      await createUserWithEmailAndPassword(this.auth, correo.trim(), contrasena);
    } catch (e) {
      this.error.set(this.mensajeError(e));
      throw e;
    } finally {
      this.cargando.set(false);
    }
  }

  async iniciarSesionGoogle(): Promise<void> {
    this.error.set('');
    this.cargando.set(true);
    try {
      await signInWithPopup(this.auth, new GoogleAuthProvider());
    } catch (e) {
      this.error.set(this.mensajeError(e));
      throw e;
    } finally {
      this.cargando.set(false);
    }
  }

  async cerrarSesion(): Promise<void> {
    await signOut(this.auth);
  }

  private mensajeError(e: unknown): string {
    const code = (e as { code?: string })?.code ?? '';
    const mapa: Record<string, string> = {
      'auth/invalid-credential': 'Correo o contrase?a incorrectos.',
      'auth/user-not-found': 'No existe una cuenta con ese correo.',
      'auth/wrong-password': 'Contrase?a incorrecta.',
      'auth/email-already-in-use': 'Ese correo ya est? registrado.',
      'auth/weak-password': 'La contrase?a debe tener al menos 6 caracteres.',
      'auth/invalid-email': 'El correo no es v?lido.',
      'auth/popup-closed-by-user': 'Se cerr? la ventana de Google.',
    };
    return mapa[code] ?? 'No se pudo completar la autenticación.';
  }
}
