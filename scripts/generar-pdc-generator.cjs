// Construye frontend/src/app/planificador/services/pdc-generator.ts a partir de js/app.js
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const origen = fs.readFileSync(path.join(raiz, 'js', 'app.js'), 'utf8');

function extraer(desde, hasta) {
  const i = origen.indexOf(desde);
  const j = origen.indexOf(hasta, i);
  if (i < 0 || j < 0) {
    console.error('No se encontró el tramo:', desde.slice(0, 50));
    process.exit(1);
  }
  return origen.slice(i, j);
}

// 1) Generadores de textos (momentos, objetivos, adaptaciones).
const parte1 = extraer(
  'function generarMomentosEspecificos(area, contenido, semana) {',
  '// ===================== VALIDACIÓN DE SINTAXIS DEL PDC ====================='
);

// 2) Validación de sintaxis.
const parte2 = extraer(
  'function validarSintaxisPDC(html) {',
  '// ===================== DESCARGAR EN WORD ====================='
);

// 3) Construcción del documento.
const parte3 = extraer(
  'function construirPDC(trim, adapt, mes, fechaIni, fechaFin, numeroPDC, seleccionados, datosDoc) {',
  '// ===================== REVISIÓN LOCAL E INICIALIZACIÓN ====================='
);

let texto = [parte1, parte2, parte3].join('\n');

const reemplazos = [
  // Firmas tipadas.
  ['function generarMomentosEspecificos(area, contenido, semana) {',
   'function generarMomentosEspecificos(area: string, contenido: string, semana: number): Momentos {'],
  ['function shuffle(arr) {', 'function shuffle<T>(arr: T[]): T[] {'],
  ['function pick(arr) {', 'function pick<T>(arr: T[]): T {'],
  ['const verbosObjetivo = {', 'const verbosObjetivo: Record<string, string[]> = {'],
  ['function variarIndicadores(indBase) {', 'export function variarIndicadores(indBase: Indicadores): Indicadores {'],
  ['function generarObjetivoArea(area, contenidos) {',
   'export function generarObjetivoArea(area: string, contenidos: string[]): string {'],
  ['function generarAdaptacionArea(area, contenidos, tipo) {',
   'export function generarAdaptacionArea(area: string, contenidos: string[], tipo: string): AdaptacionArea {'],
  ['function validarSintaxisPDC(html) {', 'export function validarSintaxisPDC(html: string): string[] {'],
  ['function construirPDC(trim, adapt, mes, fechaIni, fechaFin, numeroPDC, seleccionados, datosDoc) {',
   'function construirPDC(\n    trim: string,\n    adapt: string,\n    mes: string,\n    fechaIni: string,\n    fechaFin: string,\n    numeroPDC: string,\n    seleccionados: Record<string, string[]>,\n    datosDoc: DatosDocumento,\n    manual: Record<string, TemaManual[]>\n): PdcResultado {'],

  // Sin DOM: el estado manual llega como parámetro.
  ['Object.entries((estado.manual && estado.manual[trim]) || {})',
   'Object.entries(manual || {})'],

  // Sin DOM: los datos del documento siempre llegan desde la página.
  ['const datos = datosDoc || obtenerDatosDocumento();', 'const datos = datosDoc;'],

  // Retorno puro en lugar de escribir en el DOM.
  [`const problemasSintaxis = validarSintaxisPDC(html);
            window.__pdcProblemasSintaxis = problemasSintaxis;
            if (problemasSintaxis.length > 0) {
                console.warn('PDC con problemas de sintaxis:', problemasSintaxis);
            }

            document.getElementById('contenido-pdc').innerHTML = html;
            window.scrollTo({ top: document.getElementById('resultado').offsetTop - 20, behavior: 'smooth' });
        }`,
   `const problemas = validarSintaxisPDC(html);
            if (problemas.length > 0) {
                console.warn('PDC con problemas de sintaxis:', problemas);
            }
            return { html, problemas };
        }`],
];

for (const [antes, despues] of reemplazos) {
  if (!texto.includes(antes)) {
    console.error('No se encontró: ' + JSON.stringify(antes.slice(0, 70)));
    process.exit(1);
  }
  texto = texto.replace(antes, despues);
}

const cabecera = `// Generación del documento Plan de Desarrollo Curricular.
// Port a TypeScript de las funciones de generación de js/app.js (sin DOM).
import {
  AREAS_META,
  bancosIndicadores,
  patData,
} from '../data/pat.data';
import { normalizarTexto } from './classifier';
import { escaparHTML, nombreGestion, nombreUnidadCorto } from './util';
import type { Indicadores, Momentos, TemaManual } from '../../core/models';

export interface DatosDocumento {
  distrito: string;
  unidad: string;
  curso: string;
  docente: string;
  gestion: string;
  proyecto: string;
}

export interface PdcEntrada {
  /** '1' | '2' | '3' */
  trimestre: string;
  /** 'sin_adaptaciones' | 'significativa' | 'no_significativa' | 'acceso' */
  adaptacion: string;
  mes: string;
  fechaIni: string;
  fechaFin: string;
  numeroPDC: string;
  datos: DatosDocumento;
  /** Contenidos por área, ya con temas manuales incluidos y sin duplicados. */
  seleccionados: Record<string, string[]>;
  /** Temas manuales del trimestre, para respetar la semana elegida. */
  manual: Record<string, TemaManual[]>;
}

export interface PdcResultado {
  html: string;
  problemas: string[];
}

interface AdaptacionArea {
  dificultad: string;
  adaptacion: string;
  criterios: Indicadores;
}

`;

const pie = `
/**
 * Genera el HTML completo del PDC a partir de la entrada de la página.
 * Devuelve el documento y los problemas de sintaxis detectados.
 */
export function generarPdc(entrada: PdcEntrada): PdcResultado {
  const manual = entrada.manual[entrada.trimestre] ?? {};
  return construirPDC(
    entrada.trimestre,
    entrada.adaptacion,
    entrada.mes,
    entrada.fechaIni,
    entrada.fechaFin,
    entrada.numeroPDC,
    entrada.seleccionados,
    entrada.datos,
    manual
  );
}
`;

const destino = path.join(raiz, 'frontend', 'src', 'app', 'planificador', 'services', 'pdc-generator.ts');
fs.writeFileSync(destino, cabecera + texto + pie, 'utf8');
console.log('Escrito:', destino);
