import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.page.html',
  styleUrl: './login.page.css',
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  protected readonly modoRegistro = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected alternarModo(): void {
    this.modoRegistro.update((v) => !v);
    this.auth.error.set('');
  }

  protected async enviar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { correo, contrasena } = this.form.getRawValue();
    try {
      if (this.modoRegistro()) {
        await this.auth.registrar(correo, contrasena);
      } else {
        await this.auth.iniciarSesion(correo, contrasena);
      }
      await this.router.navigateByUrl('/');
    } catch {
      // El mensaje se muestra desde AuthService.error()
    }
  }

  protected async entrarConGoogle(): Promise<void> {
    try {
      await this.auth.iniciarSesionGoogle();
      await this.router.navigateByUrl('/');
    } catch {
      // El mensaje se muestra desde AuthService.error()
    }
  }
}
