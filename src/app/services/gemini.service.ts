import { Injectable, signal } from '@angular/core';
import { getApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';

const KEY_STORAGE = 'gemini_api_key';
const MODEL_STORAGE = 'gemini_model';
const API_VERSION_STORAGE = 'gemini_api_version';
const DEFAULT_MODEL = 'gemini-flash-latest';
const DEFAULT_API_VERSION = 'v1beta';

@Injectable({ providedIn: 'root' })
export class GeminiService {
  readonly apiKey = signal<string>(localStorage.getItem(KEY_STORAGE) ?? '');
  readonly model = signal<string>(localStorage.getItem(MODEL_STORAGE) ?? DEFAULT_MODEL);
  readonly apiVersion = signal<string>(localStorage.getItem(API_VERSION_STORAGE) ?? DEFAULT_API_VERSION);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly tieneApiKey = signal<boolean>(!!this.apiKey().trim());

  guardarConfig(key: string, model: string, apiVersion: string): void {
    const limpia = key.trim();
    const modelo = (model || '').trim() || DEFAULT_MODEL;
    const version = (apiVersion || '').trim() || DEFAULT_API_VERSION;
    this.apiKey.set(limpia);
    this.model.set(modelo);
    this.apiVersion.set(version);
    this.tieneApiKey.set(!!limpia);

    if (limpia) localStorage.setItem(KEY_STORAGE, limpia);
    else localStorage.removeItem(KEY_STORAGE);
    localStorage.setItem(MODEL_STORAGE, modelo);
    localStorage.setItem(API_VERSION_STORAGE, version);
  }

  // compat
  guardarApiKey(key: string): void {
    this.guardarConfig(key, this.model(), this.apiVersion());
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
    const model = (this.model() || DEFAULT_MODEL).trim();
    const version = (this.apiVersion() || DEFAULT_API_VERSION).trim();
    const url = `https://generativelanguage.googleapis.com/${encodeURIComponent(version)}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
      }),
    });
    if (!resp.ok) {
      const msg = await resp.text().catch(() => '');
      throw new Error(`Gemini (${resp.status}) [${version}/${model}]: ${msg.slice(0, 220)}`);
    }
    const data = await resp.json();
    return data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  }

  private async llamarConFirebaseAI(prompt: string): Promise<string> {
    const modelName = (this.model() || DEFAULT_MODEL).trim();
    const ai = getAI(getApp(), { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, { model: modelName });
    const result = await model.generateContent(prompt);
    return result.response.text();
  }
}
