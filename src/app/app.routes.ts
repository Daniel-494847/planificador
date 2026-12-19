import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./planificador/planificador.page').then((m) => m.PlanificadorPage),
  },
  { path: '**', redirectTo: '' },
];
