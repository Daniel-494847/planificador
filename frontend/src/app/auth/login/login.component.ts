import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { mensajeError } from '../../core/auth.interceptor';

/** Pantalla de inicio de sesión. */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly cargando = signal(false);
  protected readonly cargandoGoogle = signal(false);
  protected readonly error = signal('');

  protected readonly formulario = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected campoInvalido(campo: 'email' | 'password'): boolean {
    const control = this.formulario.get(campo);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  async enviar(): Promise<void> {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.cargando.set(true);
    this.error.set('');
    try {
      const { email, password } = this.formulario.getRawValue();
      await this.auth.iniciarSesion(email, password);
      await this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set(mensajeError(err));
    } finally {
      this.cargando.set(false);
    }
  }

  continuarSinCuenta(): void {
    this.auth.continuarSinCuenta();
    void this.router.navigateByUrl('/');
  }

  /** Inicio de sesión con Google vía Firebase (autoregistro automático). */
  async iniciarConGoogle(): Promise<void> {
    this.cargandoGoogle.set(true);
    this.error.set('');
    try {
      await this.auth.iniciarSesionGoogle();
      await this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set(mensajeError(err));
    } finally {
      this.cargandoGoogle.set(false);
    }
  }
}
