import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';

/**
 * Envía las cookies de sesión en todas las peticiones al backend.
 * Los errores se re-lanzan para que cada servicio decida el mensaje.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ withCredentials: true }));

/** Extrae el mensaje de error devuelto por el backend. */
export function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error as { error?: string } | null;
    if (cuerpo && typeof cuerpo.error === 'string') return cuerpo.error;
    if (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504) {
      return 'No se pudo conectar con el servidor. Inicia el backend (python backend/app.py) y vuelve a intentarlo.';
    }
    return error.message;
  }
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
}
