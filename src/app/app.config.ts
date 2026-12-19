import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getAuth, provideAuth } from '@angular/fire/auth';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { provideAppCheck } from '@angular/fire/app-check';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

import { routes } from './app.routes';
import { environment } from '../environments/environment';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideAuth(() => getAuth()),
    provideFirestore(() => getFirestore()),
    provideAppCheck(() => {
      const selfAny = self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string };
      // Debug en pruebas. Registra el token debug en Firebase Console > App Check.
      // Para producci?n usa tu site key real de reCAPTCHA v3 y quita la l?nea debug.
      selfAny.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      return initializeAppCheck(undefined as any, {
        provider: new ReCaptchaV3Provider('00000000-0000-0000-0000-000000000000'),
        isTokenAutoRefreshEnabled: true,
      });
    }),
  ],
};
