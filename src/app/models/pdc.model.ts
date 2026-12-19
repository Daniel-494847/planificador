/** Modelos compartidos de la aplicación. */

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
  cursos?: Record<string, DatosCursoPdc>;
}

export interface DatosCursoPdc {
  /** Trimestre -> área -> temas cargados desde el PAT. */
  pat: Record<string, Record<string, string[]>>;
  manual: Record<string, Record<string, TemaManual[]>>;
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


export interface PlanificadorDocument {
  id?: string;
  uid: string;
  estado: EstadoPdc;
  updatedAt: number;
  createdAt: number;
}

export interface FilaPlantillaCsv {
  trimestre: string;
  area: string;
  curso: string;
  paralelo: string;
  tema: string;
  semana: 0 | 1 | 2 | 3 | 4;
}

export interface ResultadoPdc {
  html: string;
  problemas: string[];
}
