import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FirebaseService } from './firebase.service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [FirebaseService]
    });
    service = TestBed.inject(AuthService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('usuario signal', () => {
    it('should be null initially', () => {
      const result = service.usuario();
      expect(result).toBeNull();
    });
  });

  describe('esAdmin computed', () => {
    it('should be false when usuario is null', () => {
      expect(service.esAdmin()).toBeFalse();
    });

    it('should be true when usuario has admin rol', () => {
      service.usuario.set({ id: 1, nombre: 'Admin', email: 'admin@test.com', rol: 'administrador' } as any);
      expect(service.esAdmin()).toBeTrue();
    });

    it('should be true when usuario has admin rol (admin)', () => {
      service.usuario.set({ id: 1, nombre: 'Admin', email: 'admin@test.com', rol: 'admin' } as any);
      expect(service.esAdmin()).toBeTrue();
    });
  });

  describe('esDocente computed', () => {
    it('should be false when usuario is null', () => {
      expect(service.esDocente()).toBeFalse();
    });

    it('should be true when usuario has docente rol', () => {
      service.usuario.set({ id: 1, nombre: 'Teacher', email: 'teacher@test.com', rol: 'docente' } as any);
      expect(service.esDocente()).toBeTrue();
    });

    it('should be true when usuario has usuario rol', () => {
      service.usuario.set({ id: 1, nombre: 'User', email: 'user@test.com', rol: 'usuario' } as any);
      expect(service.esDocente()).toBeTrue();
    });
  });

  describe('autenticado computed', () => {
    it('should be false when usuario is null', () => {
      expect(service.autenticado()).toBeFalse();
    });

    it('should be true when usuario is set', () => {
      service.usuario.set({ id: 1, nombre: 'User', email: 'user@test.com', rol: 'docente' } as any);
      expect(service.autenticado()).toBeTrue();
    });
  });

  describe('invitado signal', () => {
    it('should be false when usuario is set', () => {
      service.usuario.set({ id: 1, nombre: 'User', email: 'user@test.com', rol: 'docente' } as any);
      expect(service.invitado()).toBeFalse();
    });
  });

  describe('claveUsuario getter', () => {
    it('should return guest when usuario is null', () => {
      expect(service.claveUsuario).toBe('guest');
    });

    it('should return user id when usuario is set', () => {
      service.usuario.set({ id: 42, nombre: 'User', email: 'user@test.com', rol: 'docente' } as any);
      expect(service.claveUsuario).toBe('42');
    });
  });
});

describe('iniciarSesion', () => {
  it('should call http.post with correct parameters', async () => {
    const httpClient = TestBed.inject(HttpClient);
    const spy = jest.spyOn(httpClient, 'post');

    // Mock the HTTP response
    ;(spy as any).mockReturnValueOnce(
      Promise.resolve({ usuario: { id: 1, nombre: 'Test', email: 'test@test.com', rol: 'docente' } })
    );

    await service.iniciarSesion('test@test.com', 'password123');
    expect(spy).toHaveBeenCalledWith(
      '/auth/login',
      { email: 'test@test.com', password: 'password123' },
      { withCredentials: true }
    );
  });

  it('should set usuario and invitado on success', async () => {
    const httpClient = TestBed.inject(HttpClient);
    ;(httpClient.post as any).mockReturnValueOnce(
      Promise.resolve({ usuario: { id: 1, nombre: 'Test', email: 'test@test.com', rol: 'docente' } })
    );

    await service.iniciarSesion('test@test.com', 'password123');
    expect(service.usuario()).not.toBeNull();
    expect(service.invitado()).toBeFalse();
    localStorage.removeItem('pdc_invitado');
  });

  it('should handle error setting usuario to null', async () => {
    const httpClient = TestBed.inject(HttpClient);
    ;(httpClient.post as any).mockReturnValueOnce(
      Promise.reject(new Error('Login failed'))
    );

    await service.iniciarSesion('test@test.com', 'wrongpassword').catch(() => {});
    expect(service.usuario()).toBeNull();
  });
});

describe('iniciarSesionGoogle', () => {
  it('should call firebase.iniciarConGoogle', async () => {
    const firebaseService = TestBed.inject(FirebaseService);
    const spy = jest.spyOn(firebaseService, 'iniciarConGoogle');

    ;(spy as any).mockReturnValueOnce(
      Promise.resolve('fake-id-token')
    );

    await service.iniciarSesionGoogle();
    expect(spy).toHaveBeenCalled();
  });
});

describe('registrarseConFirebase', () => {
  it('should call firebase.crearCuentaCorreo', async () => {
    const firebaseService = TestBed.inject(FirebaseService);
    const spy = jest.spyOn(firebaseService, 'crearCuentaCorreo');

    ;(spy as any).mockReturnValueOnce(
      Promise.resolve('fake-id-token')
    );

    await service.registrarseConFirebase('Test User', 'test@test.com', 'password123');
    expect(spy).toHaveBeenCalledWith('test@test.com', 'password123');
  });
});

describe('desdeFirebase', () => {
  it('should call http.post with correct parameters', async () => {
    const httpClient = TestBed.inject(HttpClient);
    const spy = jest.spyOn(httpClient, 'post');

    ;(spy as any).mockReturnValueOnce(
      Promise.resolve({ usuario: { id: 1, nombre: 'Test', email: 'test@test.com', rol: 'docente' } })
    );

    await service.desdeFirebase('fake-credential', 'Test User');
    expect(spy).toHaveBeenCalledWith(
      '/auth/firebase',
      { credential: 'fake-credential', nombre: 'Test User' },
      { withCredentials: true }
    );
  });

  it('should set usuario on success', async () => {
    const httpClient = TestBed.inject(HttpClient);
    ;(httpClient.post as any).mockReturnValueOnce(
      Promise.resolve({ usuario: { id: 1, nombre: 'Test', email: 'test@test.com', rol: 'docente' } })
    );

    await service.desdeFirebase('fake-credential');
    expect(service.usuario()).not.toBeNull();
  });
});

describe('registrarse', () => {
  it('should call http.post with correct parameters', async () => {
    const httpClient = TestBed.inject(HttpClient);
    const spy = jest.spyOn(httpClient, 'post');

    ;(spy as any).mockReturnValueOnce(
      Promise.resolve({ usuario: { id: 1, nombre: 'Test', email: 'test@test.com', rol: 'docente' } })
    );

    await service.registrarse('Test User', 'test@test.com', 'password123');
    expect(spy).toHaveBeenCalledWith(
      '/auth/register',
      { nombre: 'Test User', email: 'test@test.com', password: 'password123' },
      { withCredentials: true }
    );
  });

  it('should set usuario and invitado on success', async () => {
    const httpClient = TestBed.inject(HttpClient);
    ;(httpClient.post as any).mockReturnValueOnce(
      Promise.resolve({ usuario: { id: 1, nombre: 'Test', email: 'test@test.com', rol: 'docente' } })
    );

    await service.registrarse('Test User', 'test@test.com', 'password123');
    expect(service.usuario()).not.toBeNull();
    expect(service.invitado()).toBeFalse();
    localStorage.removeItem('pdc_invitado');
  });
});

describe('cerrarSesion', () => {
  it('should call firebase.salir and set usuario to null', async () => {
    const firebaseService = TestBed.inject(FirebaseService);
    const spy = jest.spyOn(firebaseService, 'salir');

    await service.cerrarSesion();
    expect(spy).toHaveBeenCalled();
    expect(service.usuario()).toBeNull();
    expect(service.invitado()).toBeTrue();
    localStorage.setItem('pdc_invitado', '1');
  });

  it('should handle error when firebase.salir fails', async () => {
    const firebaseService = TestBed.inject(FirebaseService);
    ;(spy as any).mockRejectedValueOnce(new Error('Sign out failed'));

    await service.cerrarSesion();
    expect(service.usuario()).toBeNull();
  });
});

describe('continuarSinCuenta', () => {
  it('should set usuario to null and invitado to true', () => {
    service.usuario.set({ id: 1, nombre: 'User', email: 'user@test.com', rol: 'docente' } as any);
    expect(service.usuario()).not.toBeNull();

    service.continuarSinCuenta();

    expect(service.usuario()).toBeNull();
    expect(service.invitado()).toBeTrue();
  });
});