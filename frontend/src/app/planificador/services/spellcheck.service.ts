import { Injectable, signal } from '@angular/core';
import nspell from 'nspell';

export interface CorreccionOrtografica {
  palabra: string;
  sugerencias: string[];
}

export interface ResultadoOrtografia {
  errores: CorreccionOrtografica[];
  origen: 'offline-nspell' | 'online-languagetool';
  mensaje?: string;
}

/**
 * Corrección ortográfica/sintaxis:
 * - Offline: nspell + dictionary-es (diccionario local).
 * - Online: LanguageTool API (cuando hay conexión).
 */
@Injectable({ providedIn: 'root' })
export class SpellcheckService {
  private corrector: any = null;
  private cargandoDiccionario: Promise<void> | null = null;
  readonly listo = signal(false);

  /** Carga el diccionario español local (offline). */
  async cargarDiccionario(): Promise<void> {
    if (this.corrector) return;
    if (this.cargandoDiccionario) return this.cargandoDiccionario;
    this.cargandoDiccionario = (async () => {
      const [aff, dic] = await Promise.all([
        fetch('/dicts/es.aff').then(r => { if (!r.ok) throw new Error('No se pudo cargar es.aff'); return r.text(); }),
        fetch('/dicts/es.dic').then(r => { if (!r.ok) throw new Error('No se pudo cargar es.dic'); return r.text(); }),
      ]);
      this.corrector = nspell(aff, dic);
      this.listo.set(true);
    })();
    return this.cargandoDiccionario;
  }

  /** Revisión offline con nspell + dictionary-es. */
  async revisarOffline(texto: string): Promise<ResultadoOrtografia> {
    await this.cargarDiccionario();
    const palabras = this.extraerPalabras(texto);
    const vistos = new Set<string>();
    const errores: CorreccionOrtografica[] = [];
    for (const palabra of palabras) {
      const clave = palabra.toLowerCase();
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      if (!this.corrector.correct(palabra) && !this.corrector.correct(clave)) {
        errores.push({ palabra, sugerencias: (this.corrector.suggest(palabra) || []).slice(0, 5) });
      }
    }
    return { errores, origen: 'offline-nspell' };
  }

  /** Revisión online con LanguageTool (gramática + ortografía). */
  async revisarOnline(texto: string): Promise<ResultadoOrtografia> {
    const resp = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ text: texto, language: 'es', enabledOnly: 'false' }),
    });
    if (!resp.ok) throw new Error('LanguageTool respondió con error ' + resp.status);
    const data: any = await resp.json();
    const errores: CorreccionOrtografica[] = (data.matches || []).map((m: any) => ({
      palabra: texto.slice(m.offset, m.offset + m.length),
      sugerencias: (m.replacements || []).slice(0, 5).map((r: any) => r.value),
    })).filter((e: CorreccionOrtografica) => e.palabra);
    return { errores, origen: 'online-languagetool', mensaje: (data.matches || []).length + ' observación(es) detectada(s).' };
  }

  /** Auto: online si hay conexión, si falla usa offline. */
  async revisar(texto: string): Promise<ResultadoOrtografia> {
    const limpio = String(texto || '').trim();
    if (!limpio) return { errores: [], origen: 'offline-nspell', mensaje: 'No hay texto para revisar.' };
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      try {
        return await this.revisarOnline(limpio);
      } catch {
        // fallback offline
      }
    }
    return this.revisarOffline(limpio);
  }

  private extraerPalabras(texto: string): string[] {
    return (texto.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g) || []).filter(p => p.length > 2);
  }
}
