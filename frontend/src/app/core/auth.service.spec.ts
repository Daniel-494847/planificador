import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { FirebaseService } from './firebase.service';
import type { Usuario } from './models';
import { vi } from 'vitest';

describe('AuthService', () => {
  let service: AuthService;
  let firebase: {
    iniciarConCorreo: ReturnType<typeof vi.fn>;
    iniciarConGoogle: ReturnType<typeof vi.fn>;
    salir: ReturnType<typeof vi.fn>;
  };
  let http: HttpTestingController;

  beforeEach(() => {
    firebase = {
      iniciarConCorreo: vi.fn().mockResolvedValue('firebase-id-token'),
      iniciarConGoogle: vi.fn().mockResolvedValue('firebase-google-token'),
      salir: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: FirebaseService, useValue: firebase }],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('authenticates email/password through Firebase and exchanges the ID token with the server', async () => {
    const usuario: Usuario = {
      id: 1,
      nombre: 'Docente',
      email: 'docente@example.test',
      rol: 'docente',
    };

    const inicio = service.iniciarSesion(usuario.email, 'password');
    const request = http.expectOne('/auth/firebase');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ credential: 'firebase-id-token' });
    expect(request.request.withCredentials).toBe(true);
    request.flush({ usuario });

    await expect(inicio).resolves.toEqual(usuario);
    expect(firebase.iniciarConCorreo).toHaveBeenCalledWith(usuario.email, 'password');
    expect(service.usuario()).toEqual(usuario);
  });

  it('does not call the legacy local-password endpoint', async () => {
    const inicio = service.iniciarSesion('docente@example.test', 'incorrecta');
    const request = http.expectOne('/auth/firebase');
    request.flush({ error: 'Correo o contraseña incorrectos.' }, { status: 401, statusText: 'Unauthorized' });

    await expect(inicio).rejects.toBeDefined();
    http.expectNone('/auth/login');
  });

  it('sends Google ID tokens to the same server verification endpoint', async () => {
    const usuario: Usuario = {
      id: 1,
      nombre: 'Administrador',
      email: 'admin@example.test',
      rol: 'administrador',
    };
    const inicio = service.iniciarSesionGoogle();
    const request = http.expectOne('/auth/firebase');
    expect(request.request.body).toEqual({ credential: 'firebase-google-token' });
    request.flush({ usuario });

    await expect(inicio).resolves.toEqual(usuario);
  });
});
