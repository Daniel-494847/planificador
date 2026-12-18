import { Routes } from '@angular/router';
import { AuthLayoutComponent } from './auth/auth-layout.component';
import { authGuard, soloSinSesionGuard } from './core/auth.guard';
import { adminGuard } from './core/admin.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [soloSinSesionGuard],
    component: AuthLayoutComponent,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./auth/login/login.component').then((m) => m.LoginComponent),
      },
    ],
  },
  {
    path: 'recovery',
    canActivate: [soloSinSesionGuard],
    component: AuthLayoutComponent,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./auth/recovery-password/recovery-password.component').then(
            (m) => m.RecoveryPasswordComponent
          ),
      },
    ],
  },

  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    loadComponent: () =>
      import('./admin/admin.page').then((m) => m.AdminPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./planificador/planificador.page').then((m) => m.PlanificadorPage),
  },
  { path: '**', redirectTo: '' },
];
