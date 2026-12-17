import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Diseño compartido de las pantallas de cuenta (login y registro). */
@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="auth-fondo">
      <div class="auth-tarjeta">
        <div class="auth-contenido">
          <div class="auth-cabecera">
            <div class="logo-pdc">PDC</div>
            <h1>Generador de Plan de Desarrollo Curricular</h1>
            <p>
              Educación primaria · trabaja en línea o sin conexión
            </p>
          </div>

          <ul class="auth-pestanas">
            <li>
              <a routerLink="/login" routerLinkActive="active">Iniciar sesión</a>
            </li>
            <li>
              <a routerLink="/register" routerLinkActive="active">Crear cuenta</a>
            </li>
          </ul>

          <router-outlet />
        </div>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .auth-fondo {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      background: linear-gradient(135deg, #1a5276 0%, #154360 60%, #117a65 100%);
    }
    .auth-tarjeta {
      width: 100%;
      max-width: 460px;
      border-radius: 16px;
      background: #fff;
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.25);
      overflow: hidden;
    }
    .auth-contenido { padding: clamp(1.25rem, 5vw, 2.5rem); }
    .auth-cabecera { margin-bottom: 1.5rem; text-align: center; }
    .auth-cabecera h1 {
      margin: 0.25rem 0;
      font-size: 1.25rem;
      font-weight: 700;
    }
    .auth-cabecera p { margin: 0; color: #667085; font-size: 0.875rem; }
    .logo-pdc {
      width: 56px;
      height: 56px;
      margin: 0 auto 0.5rem;
      border-radius: 12px;
      background: #1a5276;
      color: #fff;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.2rem;
    }
    .auth-pestanas {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.25rem;
      margin: 0 0 1.5rem;
      padding: 0.25rem;
      list-style: none;
      border-radius: 999px;
      background: #eef3f6;
    }
    .auth-pestanas a {
      display: block;
      padding: 0.55rem 0.75rem;
      border-radius: 999px;
      color: #1a5276;
      font-weight: 600;
      text-align: center;
      text-decoration: none;
    }
    .auth-pestanas a.active { background: #1a5276; color: #fff; }
  `,
})
export class AuthLayoutComponent {}
