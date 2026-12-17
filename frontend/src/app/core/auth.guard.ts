import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Exige sesión activa (o modo invitado) para entrar al planificador. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.lista()) {
    await auth.sesion();
  }
  if (auth.autenticado() || auth.esInvitado()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

/** Impide entrar a /login o /register con una sesión ya abierta. */
export const soloSinSesionGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.lista()) {
    await auth.sesion();
  }
  if (auth.autenticado()) {
    return router.createUrlTree(['/']);
  }
  return true;
};
