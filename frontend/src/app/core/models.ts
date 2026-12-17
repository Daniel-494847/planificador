/** Modelos compartidos de la aplicación. */

export type RolUsuario = 'administrador' | 'docente';

export interface Usuario {
  id: number | string;
  nombre: string;
  email?: string;
  rol?: RolUsuario | string;
  activo?: boolean;
}

/** Formulario del PDC (campos persistibles). */
export type CamposFormulario = Record<string, string>;

export interface TemaManual {
  id: string;
  texto: string;
  /** 0 = automático, 1..4 = semana fija. */
  semana: number;
}

export interface EstadoPdc {
  version: number;
  datos: CamposFormulario;
  /** { "1": { "Matemática": [TemaManual] } } */
  manual: Record<string, Record<string, TemaManual[]>>;
  /** { "1": { "Matemática": ["contenido pat"] } } */
  seleccionados: Record<string, Record<string, string[]>>;
}


export interface Momentos {
  practica: string;
  teoria: string;
  produccion: string;
  valoracion: string;
}

export interface Indicadores {
  ser: string[];
  saber: string[];
  hacer: string[];
}

export interface MetaArea {
  periodos?: number;
  aliases?: string[];
  keywords?: string[];
  [clave: string]: unknown;
}
