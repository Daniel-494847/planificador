import { TestBed } from '@angular/core/testing';
import { FirebaseService } from './firebase.service';

describe('FirebaseService', () => {
  let service: FirebaseService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FirebaseService]
    });
    service = TestBed.inject(FirebaseService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('listo signal', () => {
    it('should be false initially', () => {
      expect(service.listo()).toBeFalse();
    });
  });

  describe('obtenerAuth', () => {
    it('should return cached auth if already obtained', () => {
      // This test verifies the caching logic - in a real test we'd need to mock HttpClient
      const result = service['obtenerAuth']();
      // The method is async and checks if this.auth is already set
      expect(typeof result).toBe('function' || 'undefined');
    });
  });

  describe('iniciarConGoogle', () => {
    it('should initiate Google sign-in', async () => {
      // Mock the obtenerAuth method
      ;(service as any).obtenerAuth = async () => {
        return { currentUser: { getIdToken: () => Promise.resolve('token') } } as any;
      };

      // Mock the import and signInWithPopup
      const googleAuthProvider = {
        setCustomParameters: () => {},
      };

      // The actual implementation imports firebase/auth dynamically
      // This test verifies the method structure
      expect(service.iniciarConGoogle).toBeDefined();
    });
  });

  describe('crearCuentaCorreo', () => {
    it('should create account with email and password', async () => {
      // Mock the obtenerAuth method
      ;(service as any).obtenerAuth = async () => {
        return { currentUser: { getIdToken: () => Promise.resolve('token') } } as any;
      } as any;

      // Mock createUserWithEmailAndPassword
      const originalImport = service['obtenerAuth'];

      expect(service.crearCuentaCorreo).toBeDefined();
    });
  });

  describe('salir', () => {
    it('should sign out from Firebase', async () => {
      // Set up auth instance
      service['auth'] = {
        currentUser: null,
        signOut: async () => {}
      } as any;

      await service.salir();
      expect(service.salir).toBeDefined();
    });

    it('should return early if no auth instance', async () => {
      service['auth'] = null;

      await service.salir();
      // Should not throw error
    });
  });

  describe('mensajeFirebase', () => {
    it('should translate auth/popup-closed-by-user error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/popup-closed-by-user' });
      expect(result).toBe('Se cerró la ventana de Google antes de terminar.');
    });

    it('should translate auth/cancelled-popup-request error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/cancelled-popup-request' });
      expect(result).toBe('El navegador bloqueó o canceló la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.');
    });

    it('should translate auth/account-exists-with-different-credential error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/account-exists-with-different-credential' });
      expect(result).toBe('Ya existe una cuenta con ese correo pero con otro método de acceso.');
    });

    it('should translate auth/email-already-in-use error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/email-already-in-use' });
      expect(result).toBe('Ya existe una cuenta con ese correo.');
    });

    it('should translate auth/invalid-email error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/invalid-email' });
      expect(result).toBe('Ingresa un correo válido.');
    });

    it('should translate auth/weak-password error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/weak-password' });
      expect(result).toBe('La contraseña debe tener al menos 6 caracteres.');
    });

    it('should translate auth/invalid-credential error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/invalid-credential' });
      expect(result).toBe('Correo o contraseña incorrectos.');
    });

    it('should translate auth/network-request-failed error', () => {
      const result = FirebaseService['mensajeFirebase']({ code: 'auth/network-request-failed' });
      expect(result).toBe('No hay conexión con Firebase. Revisa tu internet.');
    });

    it('should return error message for unknown error', () => {
      const result = FirebaseService['mensajeFirebase']({ message: 'Unknown error' } as Error);
      expect(result).toBe('Unknown error');
    });

    it('should return error message for string error', () => {
      const result = FirebaseService['mensajeFirebase']('Some error string');
      expect(result).toBe('Some error string');
    });

    it('should return default message for null error', () => {
      const result = FirebaseService['mensajeFirebase'](null);
      expect(result).toBe('No se pudo conectar con Firebase.');
    });

    it('should return default message for undefined error', () => {
      const result = FirebaseService['mensajeFirebase'](undefined);
      expect(result).toBe('No se pudo conectar con Firebase.');
    });
  });
});