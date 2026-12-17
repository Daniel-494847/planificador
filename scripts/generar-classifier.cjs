// Convierte js/classifier.js en un módulo TypeScript para el frontend Angular.
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
let texto = fs.readFileSync(path.join(raiz, 'js', 'classifier.js'), 'utf8');

const reemplazos = [
  [
    'const STOPWORDS_ES = new Set((',
    'const STOPWORDS_ES: Set<string> = new Set((',
  ],
  [
    'let _lexicoAreas = null;',
    'let _lexicoAreas: Record<string, LexicoArea> | null = null;',
  ],
  [
    'function normalizarTexto(texto) {',
    'export function normalizarTexto(texto: unknown): string {',
  ],
  [
    'function raizPalabra(palabra) {',
    'function raizPalabra(palabra: string): string {',
  ],
  [
    'function tokensDe(texto) {',
    'function tokensDe(texto: string): string[] {',
  ],
  [
    'function agregarAlLexico(destino, texto) {',
    'function agregarAlLexico(destino: LexicoArea, texto: string): void {',
  ],
  [
    'function obtenerLexico() {',
    'function obtenerLexico(): Record<string, LexicoArea> {',
  ],
  [
    'const lexico = {};',
    'const lexico: Record<string, LexicoArea> = {};',
  ],
  [
    'for (const grupo of [\'ser\', \'saber\', \'hacer\']) {',
    "for (const grupo of ['ser', 'saber', 'hacer'] as const) {",
  ],
  [
    'function clasificarTexto(texto) {',
    'export function clasificarTexto(texto: string): ResultadoClasificacion {',
  ],
  [
    'const scores = {};',
    'const scores: Record<string, number> = {};',
  ],
  [
    `    const pares = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const [mejorArea, mejorScore] = pares[0] || ['', 0];
    const segundo = pares[1] ? pares[1][1] : 0;`,
    `    const pares = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const mejorArea = pares[0] ? pares[0][0] : '';
    const mejorScore = pares[0] ? pares[0][1] : 0;
    const segundo = pares[1] ? pares[1][1] : 0;`,
  ],
  [
    'function nivelConfianza(confianza) {',
    'export function nivelConfianza(confianza: number): NivelConfianza {',
  ],
  [
    'function contextoAlrededor(texto, indice, longitud) {',
    'function contextoAlrededor(texto: string, indice: number, longitud: number): string {',
  ],
  [
    'function revisarTextoLocal(textoOriginal) {',
    'export function revisarTextoLocal(textoOriginal: string): ProblemaRevision[] {',
  ],
  [
    'const problemas = [];',
    'const problemas: ProblemaRevision[] = [];',
  ],
  [
    'const agregar = (indice, longitud, mensaje, sugerencia = \'\') => {',
    'const agregar = (indice: number, longitud: number, mensaje: string, sugerencia = \'\'): void => {',
  ],
  [
    'let m;',
    'let m: RegExpExecArray | null;',
  ],
];

for (const [antes, despues] of reemplazos) {
  if (!texto.includes(antes)) {
    console.error('No se encontró: ' + JSON.stringify(antes.slice(0, 60)));
    process.exit(1);
  }
  texto = texto.replace(antes, despues);
}

// Dedent: quita la indentación base usada en el archivo original.
texto = texto
  .split(/\r?\n/)
  .map((linea) => (linea.startsWith('    ') ? linea.slice(4) : linea))
  .join('\n');

const cabecera = `// Clasificador de áreas y revisión ortográfica local.
// Todo funciona sin internet ni servidor: léxico construido con el PAT,
// los bancos de indicadores y palabras clave por área.
// Módulo generado a partir de js/classifier.js.
import {
  AREAS_META,
  AREAS_NOMBRES,
  bancosIndicadores,
  nombreAreaEstandar,
  patData,
} from '../data/pat.data';

export interface LexicoArea {
  tokens: Set<string>;
  raices: Set<string>;
  frases: Set<string>;
}

export interface ResultadoClasificacion {
  area: string;
  confianza: number;
  scores: Record<string, number>;
  tokens: string[];
}

export interface NivelConfianza {
  etiqueta: string;
  clase: string;
}

export interface ProblemaRevision {
  indice: number;
  mensaje: string;
  sugerencia: string;
  contexto: string;
}

`;

const destino = path.join(raiz, 'frontend', 'src', 'app', 'planificador', 'services', 'classifier.ts');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, cabecera + texto, 'utf8');
console.log('Escrito:', destino);
