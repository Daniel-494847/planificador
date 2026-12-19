import { Injectable, signal } from '@angular/core';
import { getApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';

@Injectable({ providedIn: 'root' })
export class GeminiService {
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly disponible = signal(true); // Disponible v?a Firebase AI (requiere API habilitada en consola)

  private getModel() {
    const ai = getAI(getApp(), { backend: new GoogleAIBackend() });
    return getGenerativeModel(ai, { model: 'gemini-2.0-flash' });
  }

  async mejorarTexto(texto: string, instruccion: string): Promise<string> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const model = this.getModel();
      const prompt = `${instruccion}\n\nTEXTO:\n${texto}`;
      const result = await model.generateContent(prompt);
      const out = result.response.text().trim();
      if (!out) throw new Error('Gemini no devolvi? texto.');
      return out;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error al conectar con Gemini.';
      this.error.set(msg);
      throw e;
    } finally {
      this.cargando.set(false);
    }
  }
}
