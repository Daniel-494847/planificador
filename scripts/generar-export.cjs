// Convierte js/export.js en un servicio TypeScript del frontend Angular.
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
let texto = fs.readFileSync(path.join(raiz, 'js', 'export.js'), 'utf8');

const reemplazos = [
  ['function crc32(bytes) {', 'function crc32(bytes: Uint8Array): number {'],
  ['function textoABytes(texto) {', 'function textoABytes(texto: unknown): Uint8Array {'],
  [
    'function crearZipSinCompresion(archivos) {',
    'function crearZipSinCompresion(archivos: ArchivoZip[]): Blob {',
  ],
  [
    'function construirHtmlWord(contenidoHtml, meta = {}) {',
    'function construirHtmlWord(contenidoHtml: string, meta: DocxMeta = {}): string {',
  ],
  [
    'function crearDocxDesdeHtml(contenidoHtml, meta = {}) {',
    'function crearDocxDesdeHtml(contenidoHtml: string, meta: DocxMeta = {}): Blob {',
  ],
  [
    'function limpiarNombreArchivo(texto) {',
    'function limpiarNombreArchivo(texto: unknown): string {',
  ],
];

for (const [antes, despues] of reemplazos) {
  if (!texto.includes(antes)) {
    console.error('No se encontró: ' + JSON.stringify(antes));
    process.exit(1);
  }
  texto = texto.replace(antes, despues);
}

// La función descargarDocx pasa a ser un método del servicio.
const firma = 'function descargarDocx(contenidoHtml, meta = {}) {';
if (!texto.includes(firma)) {
  console.error('No se encontró descargarDocx');
  process.exit(1);
}

const indice = texto.indexOf(firma);
const cuerpo = texto
  .slice(indice + firma.length)
  .replace(/\s+$/, '')
  .split(/\r?\n/)
  .map((linea) => (linea ? '    ' + linea : linea))
  .join('\n')
  .replace(/mostrarAviso\(/g, 'this.aviso.mostrar(')
  .replace(
    /'No se pudo generar el \.docx: ' \+ error\.message/g,
    "'No se pudo generar el .docx: ' + (error instanceof Error ? error.message : String(error))"
  );

const antesDeFirma = texto.slice(0, indice);

const cabecera = `// Exportación a .docx real (ZIP + OOXML con altChunk de HTML).
// No requiere librerías externas ni servidor.
// Módulo generado a partir de js/export.js.
import { Injectable, inject } from '@angular/core';
import { AvisoService } from '../../shared/aviso.service';
import { escaparHTML } from './util';

export interface DocxMeta {
  numero?: string;
  mes?: string;
  gestion?: string;
  curso?: string;
  unidad?: string;
}

interface ArchivoZip {
  nombre: string;
  datos: string | Uint8Array;
}

`;

const servicio = `
@Injectable({ providedIn: 'root' })
export class ExportService {
  private readonly aviso = inject(AvisoService);

  descargarDocx(contenidoHtml: string, meta: DocxMeta = {}): void {${cuerpo}
}
`;

const destino = path.join(raiz, 'frontend', 'src', 'app', 'planificador', 'services', 'export.service.ts');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, cabecera + antesDeFirma + servicio, 'utf8');
console.log('Escrito:', destino);
