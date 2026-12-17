import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.lista()) await auth.sesion();
  if (auth.esAdmin()) return true;
  return router.createUrlTree(['/']);
};
