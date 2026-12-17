import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { withApiBase } from './api-base';

/**
 * Envía las cookies de sesión en todas las peticiones al backend.
 * Los errores se re-lanzan para que cada servicio decida el mensaje.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const url = withApiBase(req.url);
  return next(req.clone({ url, withCredentials: true }));
};

/** Extrae el mensaje de error devuelto por el backend. */
export function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error as { error?: string } | null;
    if (cuerpo && typeof cuerpo.error === 'string') return cuerpo.error;
    if (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504) {
      return 'No se pudo conectar con el servidor de cuentas. Verifica que el backend esté activo y la URL de API configurada.';
    }
    return error.message;
  }
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
}
