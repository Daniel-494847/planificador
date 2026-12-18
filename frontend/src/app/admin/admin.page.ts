import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminService, type UsuarioAdmin } from '../core/admin.service';
import { AuthService } from '../core/auth.service';
import { AvisoService } from '../shared/aviso.service';

@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin.page.html',
  styleUrl: './admin.page.css',
})
export class AdminPage implements OnInit {
  private readonly admin = inject(AdminService);
  readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisoService);

  readonly usuarios = signal<UsuarioAdmin[]>([]);
  readonly cargando = signal(false);
  readonly guardando = signal(false);

  // Nuevo docente
  nombre = '';
  email = '';
  password = '';
  rol: 'docente' | 'administrador' = 'docente';

  // Edición
  editId: number | string | null = null;
  editNombre = '';
  editRol: 'docente' | 'administrador' = 'docente';
  editPassword = '';

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.usuarios.set(await this.admin.listarUsuarios());
    } catch (e: any) {
      this.avisos.error(e?.error?.error || e?.message || 'No se pudo cargar la lista de usuarios.');
    } finally {
      this.cargando.set(false);
    }
  }

  async crear(): Promise<void> {
    const password = this.password.trim();
    if (!this.nombre.trim() || !this.email.trim()) {
      this.avisos.error('Completa nombre y correo.');
      return;
    }
    if (password && (password.length < 8 || password.length > 128)) {
      this.avisos.error('La contraseña debe tener entre 8 y 128 caracteres.');
      return;
    }
    this.guardando.set(true);
    try {
      await this.admin.crearUsuario({
        nombre: this.nombre.trim(),
        email: this.email.trim(),
        ...(password ? { password } : {}),
        rol: this.rol,
      });
      this.nombre = ''; this.email = ''; this.password = ''; this.rol = 'docente';
      this.avisos.ok(password
        ? 'Cuenta creada en Firebase. Se envió un correo para verificarla.'
        : 'Perfil creado. El usuario debe acceder con una cuenta existente de Firebase.');
      await this.cargar();
    } catch (e: any) {
      this.avisos.error(e?.error?.error || e?.message || 'No se pudo crear el usuario.');
    } finally {
      this.guardando.set(false);
    }
  }

  empezarEditar(u: UsuarioAdmin): void {
    this.editId = u.id;
    this.editNombre = u.nombre;
    this.editRol = (u.rol === 'administrador' || u.rol === 'admin') ? 'administrador' : 'docente';
    this.editPassword = '';
  }

  cancelarEditar(): void {
    this.editId = null;
    this.editPassword = '';
  }

  async guardarEdicion(u: UsuarioAdmin): Promise<void> {
    this.guardando.set(true);
    try {
      const payload: {
        nombre: string;
        rol: 'docente' | 'administrador';
        password?: string;
      } = { nombre: this.editNombre.trim(), rol: this.editRol };
      if (this.editPassword.trim()) payload.password = this.editPassword;
      await this.admin.actualizarUsuario(u.id, payload);
      this.avisos.ok(this.editPassword.trim()
        ? 'Cuenta Firebase creada. Se envió un correo para verificarla.'
        : 'Usuario actualizado.');
      this.cancelarEditar();
      await this.cargar();
    } catch (e: any) {
      this.avisos.error(e?.error?.error || e?.message || 'No se pudo actualizar.');
    } finally {
      this.guardando.set(false);
    }
  }

  async restablecerPassword(u: UsuarioAdmin): Promise<void> {
    try {
      await this.admin.restablecerPassword(u.id);
      this.avisos.ok('Se envió el enlace de restablecimiento por correo.');
    } catch (e: any) {
      this.avisos.error(e?.error?.error || e?.message || 'No se pudo enviar el enlace.');
    }
  }

  async toggleActivo(u: UsuarioAdmin): Promise<void> {
    try {
      await this.admin.actualizarUsuario(u.id, { activo: !u.activo });
      this.avisos.ok(u.activo ? 'Usuario deshabilitado.' : 'Usuario habilitado.');
      await this.cargar();
    } catch (e: any) {
      this.avisos.error(e?.error?.error || e?.message || 'No se pudo cambiar el estado.');
    }
  }

  async eliminar(u: UsuarioAdmin): Promise<void> {
    if (this.esMismoAdmin(u)) return;
    const ok = confirm('¿Eliminar la cuenta de "' + u.nombre + '" (' + u.email + ')? Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await this.admin.eliminarUsuario(u.id);
      this.avisos.ok('Usuario eliminado.');
      await this.cargar();
    } catch (e: any) {
      this.avisos.error(e?.error?.error || e?.message || 'No se pudo eliminar el usuario.');
    }
  }

  esMismoAdmin(u: UsuarioAdmin): boolean {
    return String(u.id) === String(this.auth.usuario()?.id);
  }
}
