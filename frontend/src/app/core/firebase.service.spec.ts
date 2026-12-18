import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FirebaseService } from './firebase.service';
import type { Auth, User, UserCredential } from 'firebase/auth';
import {
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { vi } from 'vitest';

vi.mock('firebase/auth', () => ({
  sendEmailVerification: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));

describe('FirebaseService', () => {
  let service: FirebaseService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [FirebaseService],
    });
    service = TestBed.inject(FirebaseService);
    service['auth'] = {} as Auth;
    vi.clearAllMocks();
  });

  it('returns a Firebase ID token after verified email/password sign-in', async () => {
    const user = {
      emailVerified: true,
      getIdToken: vi.fn().mockResolvedValue('firebase-id-token'),
    };
    vi.mocked(signInWithEmailAndPassword).mockResolvedValue({
      user,
    } as UserCredential);

    await expect(
      service.iniciarConCorreo('user@example.test', 'test-only-password')
    ).resolves.toBe('firebase-id-token');
    expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
      service['auth'],
      'user@example.test',
      'test-only-password'
    );
    expect(sendEmailVerification).not.toHaveBeenCalled();
  });

  it('sends verification and rejects an unverified email/password account', async () => {
    const user = { emailVerified: false } as User;
    vi.mocked(signInWithEmailAndPassword).mockResolvedValue({
      user,
    } as UserCredential);
    vi.mocked(sendEmailVerification).mockResolvedValue(undefined);
    vi.mocked(signOut).mockResolvedValue(undefined);

    await expect(
      service.iniciarConCorreo('user@example.test', 'test-only-password')
    ).rejects.toThrow('Verifica tu correo');
    expect(sendEmailVerification).toHaveBeenCalledWith(user);
    expect(signOut).toHaveBeenCalledWith(service['auth']);
  });
});
