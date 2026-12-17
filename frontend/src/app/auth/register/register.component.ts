import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { mensajeError } from '../../core/auth.interceptor';

/** Pantalla de creación de cuenta. */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly cargando = signal(false);
  protected readonly cargandoGoogle = signal(false);
  protected readonly error = signal('');

  protected readonly formulario = this.fb.nonNullable.group(
    {
      nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
      confirmar: ['', [Validators.required]],
    },
    { validators: [coincidenPasswords] }
  );

  protected campoInvalido(campo: 'nombre' | 'email' | 'password' | 'confirmar'): boolean {
    const control = this.formulario.get(campo);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  protected contrasenaNoCoincide(): boolean {
    return !!this.formulario.errors?.['coinciden'] && this.formulario.get('confirmar')!.touched;
  }

  async enviar(): Promise<void> {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.cargando.set(true);
    this.error.set('');
    try {
      const { nombre, email, password } = this.formulario.getRawValue();
      await this.auth.registrarse(nombre, email, password);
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

  /**
   * Autoregistro con Firebase: crea la cuenta con correo y contraseña en
   * Firebase y registra al usuario en el servidor en el mismo paso.
   */
  async crearConFirebase(): Promise<void> {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.error.set('Completa el formulario para crear la cuenta con Firebase.');
      return;
    }
    this.cargando.set(true);
    this.error.set('');
    try {
      const { nombre, email, password } = this.formulario.getRawValue();
      await this.auth.registrarseConFirebase(nombre, email, password);
      await this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set(mensajeError(err));
    } finally {
      this.cargando.set(false);
    }
  }

  /** Alt: crear la cuenta con Google vía Firebase (autoregistro automático). */
  async crearConGoogle(): Promise<void> {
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

function coincidenPasswords(grupo: AbstractControl): { coinciden: boolean } | null {
  const password = grupo.get('password')?.value;
  const confirmar = grupo.get('confirmar')?.value;
  return password && confirmar && password !== confirmar ? { coinciden: true } : null;
}
