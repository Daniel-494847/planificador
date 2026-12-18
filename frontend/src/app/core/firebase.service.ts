import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';

interface ConfigFirebase {
  firebase?: Record<string, string>;
}

/**
 * Conexión con Firebase (autenticación).
 * La configuración llega del backend (GET /auth/config) y los tokens
 * se verifican en el servidor (POST /auth/firebase).
 */
@Injectable({ providedIn: 'root' })
export class FirebaseService {
  private readonly http = inject(HttpClient);
  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;

  /** true cuando Firebase quedó inicializado correctamente. */
  readonly listo = signal(false);

  /** Colección activa o null. */
  coleccionActiva = signal<string | null>(null);

  private async obtenerAuth(): Promise<Auth> {
    if (this.auth) return this.auth;

    const config = await firstValueFrom(
      this.http.get<ConfigFirebase>('/auth/config', { withCredentials: true })
    );
    if (!config.firebase) {
      throw new Error('Firebase no está configurado en el servidor.');
    }

    const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
    ]);

    const nombre = 'planificador';
    this.app =
      getApps().find((aplicacion) => aplicacion.name === nombre) ??
      initializeApp(config.firebase, nombre);
    this.auth = getAuth(this.app);
    this.listo.set(true);
    return this.auth;
  }

  /** Inicia sesión con Google (popup). Si no existe la cuenta, Firebase la crea. */
  async iniciarConGoogle(): Promise<string> {
    const auth = await this.obtenerAuth();
    const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');

    const proveedor = new GoogleAuthProvider();
    proveedor.setCustomParameters({ prompt: 'select_account' });

    try {
      const resultado = await signInWithPopup(auth, proveedor);
      return await resultado.user.getIdToken();
    } catch (error) {
      throw new Error(mensajeFirebase(error));
    }
  }

  /** Inicia sesión con correo y contraseña administrados por Firebase Auth. */
  async iniciarConCorreo(email: string, password: string): Promise<string> {
    const auth = await this.obtenerAuth();
    const { signInWithEmailAndPassword, sendEmailVerification, signOut } =
      await import('firebase/auth');
    try {
      const resultado = await signInWithEmailAndPassword(auth, email, password);
      if (!resultado.user.emailVerified) {
        try {
          await sendEmailVerification(resultado.user);
        } finally {
          await signOut(auth);
        }
        throw new Error('Verifica tu correo. Se envió un nuevo enlace de confirmación.');
      }
      return await resultado.user.getIdToken();
    } catch (error) {
      throw new Error(mensajeFirebase(error));
    }
  }

  /** Cierra la sesión de Firebase (si estaba abierta). */
  async salir(): Promise<void> {
    if (!this.auth) return;
    const { signOut } = await import('firebase/auth');
    try {
      await signOut(this.auth);
    } catch (error) {
      console.warn('No se pudo cerrar la sesión de Firebase:', error);
    }
  }
}

/** Traduce los errores de Firebase a mensajes en español. */
function mensajeFirebase(error: unknown): string {
  const codigo =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (codigo) {
    case 'auth/popup-closed-by-user':
      return 'Se cerró la ventana de Google antes de terminar.';
    case 'auth/cancelled-popup-request':
    case 'auth/popup-blocked':
      return 'El navegador bloqueó o canceló la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.';
    case 'auth/account-exists-with-different-credential':
      return 'Ya existe una cuenta con ese correo pero con otro método de acceso.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta con ese correo.';
    case 'auth/invalid-email':
      return 'Ingresa un correo válido.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos.';
    case 'auth/network-request-failed':
      return 'No hay conexión con Firebase. Revisa tu internet.';
    case 'auth/too-many-requests':
      return 'Firebase bloqueó temporalmente los intentos. Espera e inténtalo nuevamente.';
    default:
      if (error instanceof Error && error.message) return error.message;
      return 'No se pudo conectar con Firebase.';
  }
}
