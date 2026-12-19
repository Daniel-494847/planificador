import { Injectable, signal } from '@angular/core';
import { getApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';

const KEY_STORAGE = 'gemini_api_key';

@Injectable({ providedIn: 'root' })
export class GeminiService {
  readonly apiKey = signal<string>(localStorage.getItem(KEY_STORAGE) ?? '');
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly tieneApiKey = signal<boolean>(!!this.apiKey().trim());

  guardarApiKey(key: string): void {
    const limpia = key.trim();
    this.apiKey.set(limpia);
    this.tieneApiKey.set(!!limpia);
    if (limpia) localStorage.setItem(KEY_STORAGE, limpia);
    else localStorage.removeItem(KEY_STORAGE);
  }

  async mejorarTexto(texto: string, instruccion: string): Promise<string> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const prompt = `${instruccion}\n\nTEXTO:\n${texto}`;
      const key = this.apiKey().trim();
      const out = key ? await this.llamarConApiKey(prompt, key) : await this.llamarConFirebaseAI(prompt);
      if (!out) throw new Error('Gemini no devolvi? texto.');
      return out.trim();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error al conectar con Gemini.';
      this.error.set(msg);
      throw e;
    } finally {
      this.cargando.set(false);
    }
  }

  private async llamarConApiKey(prompt: string, key: string): Promise<string> {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
        }),
      }
    );
    if (!resp.ok) {
      const msg = await resp.text().catch(() => '');
      throw new Error(`Gemini (${resp.status}): ${msg.slice(0, 180)}`);
    }
    const data = await resp.json();
    return data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  }

  private async llamarConFirebaseAI(prompt: string): Promise<string> {
    const ai = getAI(getApp(), { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, { model: 'gemini-2.0-flash' });
    const result = await model.generateContent(prompt);
    return result.response.text();
  }
}
