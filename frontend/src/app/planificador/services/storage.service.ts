import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import type { CamposFormulario, EstadoPdc, TemaManual } from '../../core/models';
import { normalizarTexto } from './classifier';

const ESTADO_KEY_BASE = 'pdc_estado_v2';
const ESTADO_VERSION = 2;

export const CAMPOS_FORMULARIO = [
  'trimestre',
  'adaptacion',
  'mes',
  'fechaIni',
  'fechaFin',
  'numeroPDC',
  'unidadEducativa',
  'distrito',
  'gestion',
  'docente',
  'curso',
  'proyectoSP',
] as const;

function estadoVacio(): EstadoPdc {
  return { version: ESTADO_VERSION, datos: {}, manual: {}, seleccionados: {} };
}

function clavePeligrosa(clave: string): boolean {
  return clave === '__proto__' || clave === 'constructor' || clave === 'prototype';
}

function sanearDatos(datos: unknown): CamposFormulario {
  const salida: CamposFormulario = {};
  if (!datos || typeof datos !== 'object') return salida;
  const origen = datos as Record<string, unknown>;
  for (const id of CAMPOS_FORMULARIO) {
    if (typeof origen[id] === 'string') salida[id] = (origen[id] as string).slice(0, 5000);
  }
  return salida;
}

function sanearManual(manual: unknown): EstadoPdc['manual'] {
  const salida: EstadoPdc['manual'] = {};
  if (!manual || typeof manual !== 'object') return salida;

  for (const [trim, areas] of Object.entries(manual as Record<string, unknown>)) {
    if (!['1', '2', '3'].includes(trim) || !areas || typeof areas !== 'object') continue;
    const areasLimpias: Record<string, TemaManual[]> = {};

    for (const [area, lista] of Object.entries(areas as Record<string, unknown>)) {
      if (clavePeligrosa(area) || !Array.isArray(lista)) continue;
      const temas: TemaManual[] = [];

      lista.slice(0, 500).forEach((tema, indice) => {
        if (!tema || typeof tema !== 'object' || typeof (tema as TemaManual).texto !== 'string') return;
        const t = tema as TemaManual;
        const texto = t.texto.trim().slice(0, 260);
        if (!texto) return;
        const semana = Number(t.semana);
        temas.push({
          id: typeof t.id === 'string' && t.id ? t.id.slice(0, 120) : `recuperado-${trim}-${indice}`,
          texto,
          semana: Number.isInteger(semana) && semana >= 0 && semana <= 4 ? semana : 0,
        });
      });

      if (temas.length) areasLimpias[area] = temas;
    }

    if (Object.keys(areasLimpias).length) salida[trim] = areasLimpias;
  }

  return salida;
}

function sanearSeleccionados(seleccionados: unknown): EstadoPdc['seleccionados'] {
  const salida: EstadoPdc['seleccionados'] = {};
  if (!seleccionados || typeof seleccionados !== 'object') return salida;

  for (const [trim, areas] of Object.entries(seleccionados as Record<string, unknown>)) {
    if (!['1', '2', '3'].includes(trim) || !areas || typeof areas !== 'object') continue;
    const areasLimpias: Record<string, string[]> = {};

    for (const [area, lista] of Object.entries(areas as Record<string, unknown>)) {
      if (clavePeligrosa(area) || !Array.isArray(lista)) continue;
      const contenidos = lista
        .filter((valor): valor is string => typeof valor === 'string' && !!valor.trim())
        .slice(0, 500)
        .map((valor) => valor.trim().slice(0, 400));
      if (contenidos.length) areasLimpias[area] = contenidos;
    }

    if (Object.keys(areasLimpias).length) salida[trim] = areasLimpias;
  }

  return salida;
}

export function sanearEstado(guardado: unknown): EstadoPdc {
  if (!guardado || typeof guardado !== 'object') return estadoVacio();
  const g = guardado as Partial<EstadoPdc>;
  return {
    version: ESTADO_VERSION,
    datos: sanearDatos(g.datos),
    manual: sanearManual(g.manual),
    seleccionados: sanearSeleccionados(g.seleccionados),
  };
}

/**
 * Persistencia local + cuenta: guarda el formulario, los temas manuales
 * y las selecciones. Equivale a js/storage.js.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly estado = signal<EstadoPdc>(estadoVacio());
  readonly ultimoGuardado = signal('');

  private pendiente: ReturnType<typeof setTimeout> | null = null;

  private claveEstado(): string {
    return `${ESTADO_KEY_BASE}_${this.auth.claveUsuario}`;
  }

  async cargar(): Promise<EstadoPdc> {
    const clave = this.claveEstado();
    try {
      let crudo = localStorage.getItem(clave);
      if (!crudo && this.auth.claveUsuario !== 'guest') {
        const legado = localStorage.getItem(ESTADO_KEY_BASE);
        if (legado) {
          localStorage.setItem(clave, legado);
          crudo = legado;
        }
      }
      if (crudo) {
        const guardado = JSON.parse(crudo) as EstadoPdc;
        if (guardado && typeof guardado === 'object') this.estado.set(sanearEstado(guardado));
      }
    } catch (error) {
      console.warn('No se pudo cargar el estado guardado:', error);
    }

    if (this.auth.autenticado()) {
      try {
        const datos = await firstValueFrom(
          this.http.get<{ estado: EstadoPdc | null }>('/api/estado', { withCredentials: true })
        );
        if (datos.estado) this.estado.set(sanearEstado(datos.estado));
      } catch (error) {
        console.warn('No se pudo cargar el estado desde la cuenta:', error);
      }
    }
    return this.estado();
  }

  async guardar(): Promise<void> {
    const actual = this.estado();
    try {
      localStorage.setItem(this.claveEstado(), JSON.stringify(actual));
      this.marcarGuardado();
    } catch (error) {
      console.warn('No se pudo guardar el estado:', error);
    }

    if (this.auth.autenticado()) {
      try {
        await firstValueFrom(
          this.http.put('/api/estado', { estado: actual }, { withCredentials: true })
        );
      } catch (error) {
        console.warn('No se pudo guardar el estado en la cuenta:', error);
      }
    }
  }

  guardarDiferido(): void {
    if (this.pendiente) clearTimeout(this.pendiente);
    this.pendiente = setTimeout(() => void this.guardar(), 350);
  }

  private marcarGuardado(): void {
    this.ultimoGuardado.set(
      'Guardado ' +
        new Date().toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })
    );
    setTimeout(() => this.ultimoGuardado.set(''), 1800);
  }

  /** Aplica los valores del formulario al estado persistido. */
  capturarDatos(datos: CamposFormulario): void {
    this.estado.update((e) => ({ ...e, datos: { ...datos } }));
  }

  guardarSeleccion(trim: string, seleccionados: Record<string, string[]>): void {
    if (!trim) return;
    const mapa: Record<string, string[]> = {};
    for (const [area, valores] of Object.entries(seleccionados || {})) {
      const limpios = (valores || []).filter((v) => typeof v === 'string' && v.trim());
      if (limpios.length) mapa[area] = limpios;
    }
    this.estado.update((e) => ({
      ...e,
      seleccionados: { ...e.seleccionados, [trim]: mapa },
    }));
    void this.guardar();
  }

  obtenerSeleccion(trim: string): Record<string, string[]> {
    return this.estado().seleccionados[trim] || {};
  }


  manualDe(trim: string, area: string): TemaManual[] {
    const e = this.estado();
    if (!e.manual[trim]) e.manual[trim] = {};
    if (!Array.isArray(e.manual[trim][area])) e.manual[trim][area] = [];
    return e.manual[trim][area];
  }

  guardarTemasManuales(trim: string, area: string, lista: TemaManual[]): void {
    this.estado.update((e) => ({
      ...e,
      manual: {
        ...e.manual,
        [trim]: { ...(e.manual[trim] || {}), [area]: lista },
      },
    }));
    void this.guardar();
  }

  /**
   * Agrega un tema personalizado. Devuelve false si ya existía (mismo texto
   * normalizado) o si el texto queda vacío. Equivale a registrarTemaManual().
   */
  agregarTemaManual(trim: string, area: string, texto: string, semana = 0): boolean {
    const limpio = String(texto || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260);
    if (!limpio) return false;

    const lista = [...this.manualDe(trim, area)];
    const clave = normalizarTexto(limpio);
    if (lista.some((tema) => normalizarTexto(tema.texto) === clave)) return false;

    const id = `tema_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    lista.push({ id, texto: limpio, semana: Number(semana) || 0 });
    this.guardarTemasManuales(trim, area, lista);
    return true;
  }

  /** Mezcla datos del documento leídos de una plantilla en el formulario. */
  aplicarDatosPlantilla(datos: Partial<CamposFormulario>): number {
    if (!datos || typeof datos !== 'object') return 0;
    let aplicados = 0;

    this.estado.update((e) => {
      const datosActuales = { ...e.datos };
      for (const [clave, valor] of Object.entries(datos)) {
        const texto = String(valor == null ? '' : valor).trim().slice(0, 500);
        if (!texto) continue;
        datosActuales[clave] = texto;
        aplicados++;
      }
      return { ...e, datos: datosActuales };
    });
    if (aplicados) void this.guardar();
    return aplicados;
  }

  actualizarTemaManual(
    trim: string,
    area: string,
    id: string,
    cambios: Partial<Pick<TemaManual, 'texto' | 'semana'>>
  ): void {
    const lista = this.manualDe(trim, area).map((tema) =>
      tema.id === id ? { ...tema, ...cambios } : tema
    );
    this.guardarTemasManuales(trim, area, lista);
  }

  eliminarTemaManual(trim: string, area: string, id: string): void {
    const lista = this.manualDe(trim, area).filter((tema) => tema.id !== id);
    this.guardarTemasManuales(trim, area, lista);
  }

  exportarProyecto(): void {
    const e = this.estado();
    const estadoExportar: EstadoPdc = { ...e };
    const respaldo = {
      aplicacion: 'Generador de PDC',
      version: ESTADO_VERSION,
      exportado: new Date().toISOString(),
      estado: estadoExportar,
    };
    const blob = new Blob([JSON.stringify(respaldo, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const fecha = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `respaldo_pdc_${fecha}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async importarRespaldo(archivo: File): Promise<void> {
    const texto = await archivo.text();
    const data = JSON.parse(texto) as { estado?: EstadoPdc } & EstadoPdc;
    const nuevo = data && data.estado ? data.estado : data;
    if (!nuevo || typeof nuevo !== 'object') {
      throw new Error('El archivo no tiene un formato válido.');
    }
    this.estado.set(sanearEstado(nuevo));
    await this.guardar();
  }
}
