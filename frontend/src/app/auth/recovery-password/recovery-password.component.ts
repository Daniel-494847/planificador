import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { mensajeError } from '../../core/auth.interceptor';

/** Pantalla de recuperación de contraseña. */
@Component({
  selector: 'app-recovery-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './recovery-password.component.html',
  styleUrl: './recovery-password.component.css',
})
export class RecoveryPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly cargando = signal(false);
  protected readonly error = signal('');

  protected readonly formulario = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected campoInvalido(campo: 'email'): boolean {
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
      const { email } = this.formulario.getRawValue();
      this.error.set(await this.auth.solicitarRestablecimientoContrasena(email));
      setTimeout(() => this.router.navigateByUrl('/login'), 3000);
    } catch (err) {
      this.error.set(mensajeError(err));
      setTimeout(() => this.error.set(''), 5000);
    } finally {
      this.cargando.set(false);
    }
  }
}