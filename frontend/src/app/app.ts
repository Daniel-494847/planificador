import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisosComponent } from './shared/avisos.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AvisosComponent],
  template: `
    <router-outlet />
    <app-avisos />
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
  `,
})
export class App {}
