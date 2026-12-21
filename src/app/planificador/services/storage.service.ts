import { Injectable, signal } from '@angular/core';
import type { CamposFormulario, DatosCursoPdc, EstadoPdc, TemaManual } from '../../core/models';
import { normalizarTexto } from './classifier';

const ESTADO_KEY_BASE = 'pdc_estado_v2';
export const ESTADO_VERSION = 4;
const VERSION_SELECCION_TEMAS_MANUALES = 3;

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
  'grado',
  'grado',
  'paralelo',
  'proyectoSP',
] as const;

function estadoVacio(): EstadoPdc {
  return { version: ESTADO_VERSION, datos: {}, manual: {}, seleccionados: {}, cursos: {} };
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
      areasLimpias[area] = contenidos;
    }

    if (Object.keys(areasLimpias).length) salida[trim] = areasLimpias;
  }

  return salida;
}

function incluirTemasManualesEnSeleccion(
  manual: EstadoPdc['manual'],
  seleccionados: EstadoPdc['seleccionados']
): void {
  for (const [trim, areas] of Object.entries(manual)) {
    const seleccionadosPorArea = seleccionados[trim] ?? {};
    for (const [area, temas] of Object.entries(areas)) {
      seleccionadosPorArea[area] = [
        ...new Set([...(seleccionadosPorArea[area] ?? []), ...temas.map((tema) => tema.texto)]),
      ];
    }
    seleccionados[trim] = seleccionadosPorArea;
  }
}

function sanearPat(pat: unknown): DatosCursoPdc['pat'] {
  const salida: DatosCursoPdc['pat'] = {};
  if (!pat || typeof pat !== 'object') return salida;

  for (const [trim, areas] of Object.entries(pat as Record<string, unknown>)) {
    if (!['1', '2', '3'].includes(trim) || !areas || typeof areas !== 'object') continue;
    const areasLimpias: Record<string, string[]> = {};
    for (const [area, temas] of Object.entries(areas as Record<string, unknown>)) {
      if (clavePeligrosa(area) || !Array.isArray(temas)) continue;
      const lista = temas
        .filter((tema): tema is string => typeof tema === 'string' && !!tema.trim())
        .slice(0, 500)
        .map((tema) => tema.trim().slice(0, 400));
      if (lista.length) areasLimpias[area] = lista;
    }
    if (Object.keys(areasLimpias).length) salida[trim] = areasLimpias;
  }
  return salida;
}

function sanearCursos(cursos: unknown): Record<string, DatosCursoPdc> {
  const salida: Record<string, DatosCursoPdc> = {};
  if (!cursos || typeof cursos !== 'object') return salida;

  for (const [curso, datos] of Object.entries(cursos as Record<string, unknown>)) {
    if (!/^[1-6]$/.test(curso) || !datos || typeof datos !== 'object') continue;
    const d = datos as Partial<DatosCursoPdc>;
    salida[curso] = {
      pat: sanearPat(d.pat),
      manual: sanearManual(d.manual),
      seleccionados: sanearSeleccionados(d.seleccionados),
    };
  }
  return salida;
}

export function sanearEstado(guardado: unknown): EstadoPdc {
  if (!guardado || typeof guardado !== 'object') return estadoVacio();
  const g = guardado as Partial<EstadoPdc>;
  const manual = sanearManual(g.manual);
  const seleccionados = sanearSeleccionados(g.seleccionados);
  const cursos = sanearCursos(g.cursos);
  const versionGuardada = Number(g.version) || 0;
  if (versionGuardada < VERSION_SELECCION_TEMAS_MANUALES) {
    incluirTemasManualesEnSeleccion(manual, seleccionados);
    for (const datosCurso of Object.values(cursos)) {
      incluirTemasManualesEnSeleccion(datosCurso.manual, datosCurso.seleccionados);
    }
  }
  const datos = sanearDatos(g.datos);
  if (versionGuardada < ESTADO_VERSION) datos['gestion'] = '2027';
  return {
    version: ESTADO_VERSION,
    datos,
    manual,
    seleccionados,
    cursos,
  };
}

/**
 * Persistencia local: guarda el formulario, los temas manuales y las selecciones.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  readonly estado = signal<EstadoPdc>(estadoVacio());
  readonly ultimoGuardado = signal('');

  private pendiente: ReturnType<typeof setTimeout> | null = null;

  async cargar(): Promise<EstadoPdc> {
    try {
      const crudo = localStorage.getItem(ESTADO_KEY_BASE);
      if (crudo) {
        const guardado = JSON.parse(crudo) as EstadoPdc;
        if (guardado && typeof guardado === 'object') this.estado.set(sanearEstado(guardado));
      }
    } catch (error) {
      console.warn('No se pudo cargar el estado guardado:', error);
    }
    return this.estado();
  }

  async guardar(): Promise<void> {
    const actual = this.estado();
    try {
      localStorage.setItem(ESTADO_KEY_BASE, JSON.stringify(actual));
      this.marcarGuardado();
    } catch (error) {
      console.warn('No se pudo guardar el estado:', error);
    }
  }

  guardarDiferido(): void {
    if (this.pendiente) clearTimeout(this.pendiente);
    this.pendiente = setTimeout(() => void this.guardar(), 350);
  }

  private datosDelCurso(curso: string): DatosCursoPdc {
    const estado = this.estado();
    return estado.cursos?.[curso] ?? {
      pat: {},
      manual: curso === '5' ? estado.manual : {},
      seleccionados: curso === '5' ? estado.seleccionados : {},
    };
  }

  private actualizarCurso(curso: string, actualizar: (datos: DatosCursoPdc) => DatosCursoPdc): void {
    const actual = this.datosDelCurso(curso);
    this.estado.update((estado) => ({
      ...estado,
      cursos: {
        ...(estado.cursos ?? {}),
        [curso]: actualizar(actual),
      },
    }));
  }

  contenidosPat(curso: string, trimestre: string): Record<string, string[]> | undefined {
    return this.datosDelCurso(curso).pat[trimestre];
  }

  guardarSeleccion(curso: string, trim: string, seleccionados: Record<string, string[]>): void {
    if (!trim) return;
    const mapa: Record<string, string[]> = {};
    for (const [area, valores] of Object.entries(seleccionados || {})) {
      const limpios = (valores || []).filter((v) => typeof v === 'string' && v.trim());
      mapa[area] = limpios;
    }
    this.actualizarCurso(curso, (datos) => ({
      ...datos,
      seleccionados: { ...datos.seleccionados, [trim]: mapa },
    }));
    void this.guardar();
  }

  obtenerSeleccion(curso: string, trim: string): Record<string, string[]> {
    return this.datosDelCurso(curso).seleccionados[trim] ?? {};
  }

  manualDelCurso(curso: string): Record<string, Record<string, TemaManual[]>> {
    return this.datosDelCurso(curso).manual;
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

  manualDe(curso: string, trim: string, area: string): TemaManual[] {
    return this.datosDelCurso(curso).manual[trim]?.[area] ?? [];
  }

  private guardarTemasManuales(curso: string, trim: string, area: string, lista: TemaManual[]): void {
    this.actualizarCurso(curso, (datos) => ({
      ...datos,
      manual: {
        ...datos.manual,
        [trim]: { ...(datos.manual[trim] || {}), [area]: lista },
      },
    }));
    void this.guardar();
  }

  /**
   * Agrega un tema personalizado. Devuelve false si ya existía (mismo texto
   * normalizado) o si el texto queda vacío. Equivale a registrarTemaManual().
   */
  agregarTemaManual(curso: string, trim: string, area: string, texto: string, semana = 0): boolean {
    const limpio = String(texto || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260);
    if (!limpio) return false;

    const lista = [...this.manualDe(curso, trim, area)];
    const clave = normalizarTexto(limpio);
    if (lista.some((tema) => normalizarTexto(tema.texto) === clave)) return false;

    const id = `tema_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    lista.push({ id, texto: limpio, semana: Number(semana) || 0 });
    this.guardarTemasManuales(curso, trim, area, lista);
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
    curso: string,
    trim: string,
    area: string,
    id: string,
    cambios: Partial<Pick<TemaManual, 'texto' | 'semana'>>
  ): void {
    const lista = this.manualDe(curso, trim, area).map((tema) =>
      tema.id === id ? { ...tema, ...cambios } : tema
    );
    this.guardarTemasManuales(curso, trim, area, lista);
  }

  eliminarTemaManual(curso: string, trim: string, area: string, id: string): void {
    const lista = this.manualDe(curso, trim, area).filter((tema) => tema.id !== id);
    this.guardarTemasManuales(curso, trim, area, lista);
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
