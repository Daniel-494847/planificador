// Convierte js/data.js en un módulo TypeScript para el frontend Angular.
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const origen = fs.readFileSync(path.join(raiz, 'js', 'data.js'), 'utf8');

let lineas = origen.split(/\r?\n/);

// Dedent: quita la indentación base de 8 espacios usada en el archivo original.
lineas = lineas.map((linea) => (linea.startsWith('        ') ? linea.slice(8) : linea));

let texto = lineas.join('\n');

const reemplazos = [
  ['const patData = {', 'const patData: Record<string, PatDataTrimestre> = {'],
  ['const bancosIndicadores = {', 'const bancosIndicadores: Record<string, Indicadores> = {'],
  ['const SINONIMOS_GENERICOS = {', 'const SINONIMOS_GENERICOS: Record<string, string[]> = {'],
  ['const AREAS_META = {', 'const AREAS_META: Record<string, MetaArea> = {'],
  ['function nombreAreaEstandar(area) {', 'export function nombreAreaEstandar(area: string): string {'],
];

for (const [antes, despues] of reemplazos) {
  if (!texto.includes(antes)) {
    console.error('No se encontró: ' + antes);
    process.exit(1);
  }
  texto = texto.replace(antes, despues);
}

const cabecera = `// Datos curriculares del PAT (módulo generado a partir de js/data.js).
import type { Indicadores, MetaArea } from '../../core/models';

export interface PatDataTrimestre {
  objetivoHolistico: string;
  areas: Record<string, string[]>;
}

`;

const pie = `
export { patData, bancosIndicadores, SINONIMOS_GENERICOS, AREAS_META, AREAS_NOMBRES };
`;

const destino = path.join(raiz, 'frontend', 'src', 'app', 'planificador', 'data', 'pat.data.ts');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, cabecera + texto + pie, 'utf8');
console.log('Escrito:', destino);
