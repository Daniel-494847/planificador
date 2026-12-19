import { Injectable } from '@angular/core';
import { clasificarTexto, normalizarTexto, nivelConfianza } from './classifier';
import { AREAS_META, nombreAreaEstandar } from '../data/pat.data';
import type { CamposFormulario } from '../../core/models';

// ===================== IMPORTACIÓN DE PLAN ANUAL =====================
// Lee .docx, .pdf, .txt, .md o .csv en el navegador, extrae temas candidatos
// y los clasifica por área. Nada sale del equipo.

const LIMITE_ARCHIVO_BYTES = 12 * 1024 * 1024;
const LIMITE_TEMAS = 250;

export interface TemaImportado {
  texto: string;
  area: string;
  confianza: number;
  trimestre: string;
  semana: number;
  incluir: boolean;
  curso?: string;
  paralelo?: string;
}

export interface PlantillaLeida {
  datos: Partial<CamposFormulario>;
  temas: {
    texto: string;
    area: string;
    trimestre: string;
    semana: number;
    curso: string;
    paralelo: string;
  }[];
  ejemplos: number;
  sinTrimestre: number;
}

export interface ResumenImportacion {
  total: number;
  clasificados: number;
  dudosos: number;
  trimestres: string[];
  datosDetectados: boolean;
  ejemplos: number;
  sinTrimestre: number;
  esPlantilla: boolean;
}

export interface ResultadoImportacion {
  temas: TemaImportado[];
  plantillaDatos: Partial<CamposFormulario> | null;
  resumen: ResumenImportacion;
}

function decodificarEntidadesXml(texto: string): string {
  return texto
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num: string) => String.fromCodePoint(parseInt(num, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

async function descomprimirDeflateRaw(datos: ArrayBuffer): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(
      'Este navegador no puede leer archivos .docx. Usa Chrome, Edge o Firefox actualizado.'
    );
  }
  const stream = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function leerArchivoDeZip(
  buffer: ArrayBuffer,
  nombreBuscado: string
): Promise<Uint8Array | null> {
  const bytes = new Uint8Array(buffer);
  const vista = new DataView(bytes.buffer);
  let finCentral = -1;

  // Buscar el "End of Central Directory" desde el final.
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) {
    if (vista.getUint32(i, true) === 0x06054b50) {
      finCentral = i;
      break;
    }
  }
  if (finCentral === -1) throw new Error('El archivo .docx no tiene un ZIP válido.');

  const totalEntradas = vista.getUint16(finCentral + 10, true);
  let offset = vista.getUint32(finCentral + 16, true);

  for (let i = 0; i < totalEntradas; i++) {
    if (vista.getUint32(offset, true) !== 0x02014b50) break;

    const metodo = vista.getUint16(offset + 10, true);
    const tamComprimido = vista.getUint32(offset + 20, true);
    const largoNombre = vista.getUint16(offset + 28, true);
    const largoExtra = vista.getUint16(offset + 30, true);
    const largoComentario = vista.getUint16(offset + 32, true);
    const offsetLocal = vista.getUint32(offset + 42, true);
    const nombre = new TextDecoder('utf-8').decode(
      bytes.slice(offset + 46, offset + 46 + largoNombre)
    );

    if (nombre === nombreBuscado) {
      if (vista.getUint32(offsetLocal, true) !== 0x04034b50) {
        throw new Error('Entrada ZIP dañada en ' + nombreBuscado + '.');
      }
      const nombreLocal = vista.getUint16(offsetLocal + 26, true);
      const extraLocal = vista.getUint16(offsetLocal + 28, true);
      const inicioDatos = offsetLocal + 30 + nombreLocal + extraLocal;
      if (tamComprimido === 0xffffffff || offsetLocal === 0xffffffff) {
        throw new Error('El archivo .docx usa ZIP64, que no está soportado.');
      }
      const datos = bytes.slice(inicioDatos, inicioDatos + tamComprimido);
      if (metodo === 0) return datos;
      if (metodo === 8) return await descomprimirDeflateRaw(datos.buffer as ArrayBuffer);
      throw new Error('Método de compresión no soportado en el .docx (' + metodo + ').');
    }

    offset += 46 + largoNombre + largoExtra + largoComentario;
  }

  return null;
}

async function extraerTextoDocx(buffer: ArrayBuffer): Promise<string> {
  const xmlBytes = await leerArchivoDeZip(buffer, 'word/document.xml');
  if (!xmlBytes) throw new Error('No se encontró el contenido del documento Word.');

  let xml = new TextDecoder('utf-8').decode(xmlBytes);
  xml = xml
    .replace(/<w:tab[^>]*\/>/g, '\t')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<\/w:tc>/g, '\t')
    .replace(/<\/w:tr>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:instrText[^>]*>[\s\S]*?<\/w:instrText>/g, '')
    .replace(/<[^>]+>/g, '');

  return decodificarEntidadesXml(xml);
}

// El lector de PDF (pdf.js) se sirve desde /vendor/pdf y se carga con
// una etiqueta <script> para no agrandar el paquete de la aplicación.
async function extraerTextoPdf(buffer: ArrayBuffer): Promise<string> {
  const w = window as unknown as { pdfjsLib?: Record<string, any> };
  if (!w.pdfjsLib) {
    await new Promise<void>((resolver, rechazar) => {
      const script = document.createElement('script');
      script.src = '/vendor/pdf/pdf.min.js';
      script.onload = () => resolver();
      script.onerror = () =>
        rechazar(
          new Error(
            'No se pudo cargar el lector de PDF. Revisa que exista /vendor/pdf/pdf.min.js o convierte el archivo a .docx.'
          )
        );
      document.head.appendChild(script);
    });
  }
  const pdfjs = w.pdfjsLib;
  if (!pdfjs) {
    throw new Error('No se pudo cargar el lector de PDF (pdf.js no respondió).');
  }

  if (pdfjs['GlobalWorkerOptions']) {
    pdfjs['GlobalWorkerOptions'].workerSrc = '/vendor/pdf/pdf.worker.min.js';
  }

  const documento = await pdfjs['getDocument']({ data: new Uint8Array(buffer) }).promise;
  let salida = '';
  for (let pagina = 1; pagina <= documento.numPages; pagina++) {
    const hoja = await documento.getPage(pagina);
    const contenido = await hoja.getTextContent();
    for (const item of contenido.items) {
      salida += (item.str || '') + (item.hasEOL ? '\n' : ' ');
    }
    salida += '\n';
  }
  return salida;
}

const ENCABEZADOS_IGNORADOS =
  /^(plan anual( trimestralizado)?|plan de desarrollo curricular|pdc|trimestre|primer trimestre|segundo trimestre|tercer trimestre|objetivos?|contenidos?|actividades?|recursos|evaluaci[oó]n|criterios?( de evaluaci[oó]n)?|indicadores?|datos referenciales|introducci[oó]n|conclusi[oó]n|bibliograf[ií]a|firma|sello|docente|maestro|distrito|unidad educativa|nivel|curso|gesti[oó]n|fecha|semana|mes|a[nñ]o|periodos?|proyecto socio.?productivo)$/i;

const ENCABEZADOS_ESPECIALES =
  /^(plan anual|plan de desarrollo curricular|pdc|áreas?\s+de\s+(saberes|conocimientos?)|áreas?\s+curriculares?)\b/i;

const ENCABEZADOS_CON_PREFIJO =
  /^(objetivos?|actividades?|recursos|evaluaci[oó]n|criterios?|indicadores?|proyecto( socio.?productivo)?|plan anual|datos referenciales|ejes? articulador(?:es)?|dimensi[oó]n(?:es)?|campos?|periodos?|fechas?|docentes?|maestros?|unidad educativa|distrito|nivel|curso|gesti[oó]n|semana|mes|a[nñ]o|n[uú]mero)\s*:/i;

const PREFIJO_ENCABEZADO = /^(área|area|contenidos?|tema)\s*:\s*(.+)$/i;

const PALABRAS_SOLAS_IGNORADAS =
  /^(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|ser|saber|hacer|pr[aá]ctica|teor[ií]a|producci[oó]n|valoraci[oó]n)$/i;

const ETIQUETAS_TIEMPO = /^(semana|periodo|mes|a[nñ]o|fecha)\s*\d*\s*:?\s*$/i;

function limpiarTema(linea: string): string {
  return String(linea || '')
    .replace(/\u00a0/g, ' ')
    .replace(/^[\s\-–—•*·º#]+/, '')
    .replace(/^\d+[.)]\s*/, '')
    .replace(/^[a-zA-Z][.)]\s+/, '')
    .replace(/^\(\d+\)\s*/, '')
    .replace(/^\d+\s*[.\-–—]\s*/, '')
    .replace(/\s+/g, ' ')
    .replace(/[.;:,]+$/, '')
    .trim();
}

function esAreaONombrePropio(texto: string): boolean {
  const normal = normalizarTexto(texto);
  for (const [area, meta] of Object.entries(AREAS_META)) {
    if (normal === normalizarTexto(area)) return true;
    for (const alias of (meta.aliases || [])) {
      if (normal === normalizarTexto(alias)) return true;
    }
  }
  return false;
}

function extraerTemasDeTexto(texto: string): string[] {
  const lineas = String(texto || '').replace(/\r/g, '').split('\n');
  const temas: string[] = [];
  const vistos = new Set<string>();

  const agregar = (candidato: string, profundidad = 0): void => {
    const textoBase = String(candidato || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!textoBase) return;

    // Un párrafo largo puede contener varios temas separados por oraciones.
    if (profundidad < 2 && textoBase.length > 260 && textoBase.length <= 900) {
      const oraciones = textoBase.split(/(?<=[.;:])\s+/).filter(Boolean);
      if (oraciones.length > 1) {
        oraciones.forEach((oracion) => agregar(oracion, profundidad + 1));
        return;
      }
    }

    const textoLimpio = limpiarTema(textoBase);
    if (!textoLimpio) return;
    if (textoLimpio.length < 4 || textoLimpio.length > 260) return;
    if (/^\d+([.,]\d+)*$/.test(textoLimpio)) return;
    if (/^p[aá]gina\s*\d+/i.test(textoLimpio)) return;
    if (ETIQUETAS_TIEMPO.test(textoLimpio)) return;
    if (ENCABEZADOS_ESPECIALES.test(textoLimpio)) return;
    if (ENCABEZADOS_CON_PREFIJO.test(textoLimpio)) return;

    // "Área: Matemática" es encabezado; "Contenidos: fracciones" conserva
    // el tema que viene después de los dos puntos.
    const prefijo = textoLimpio.match(PREFIJO_ENCABEZADO);
    if (prefijo) {
      if (/^áreas?$/i.test(prefijo[1])) return;
      const resto = prefijo[2].trim();
      if (
        resto &&
        profundidad < 3 &&
        !esAreaONombrePropio(resto) &&
        !ENCABEZADOS_IGNORADOS.test(resto)
      ) {
        agregar(resto, profundidad + 1);
      }
      return;
    }

    if (ENCABEZADOS_IGNORADOS.test(textoLimpio)) return;
    if (PALABRAS_SOLAS_IGNORADAS.test(textoLimpio)) return;
    if (esAreaONombrePropio(textoLimpio)) return;
    const clave = normalizarTexto(textoLimpio);
    if (clave.length < 4 || vistos.has(clave)) return;
    vistos.add(clave);
    temas.push(textoLimpio);
  };

  for (const linea of lineas) {
    const celdas = linea.split('\t');
    for (const celda of celdas) {
      if (!celda.trim()) continue;
      const partes = celda.split(/\s*[;•]\s*/);
      for (const parte of partes) agregar(parte);
      if (temas.length >= LIMITE_TEMAS) return temas;
    }
  }

  return temas;
}

function parsearCsvLine(linea: string, delimitador: string): string[] {
  const celdas: string[] = [];
  let actual = '';
  let enComillas = false;
  let i = 0;
  while (i < linea.length) {
    const ch = linea[i];
    if (ch === '"') {
      if (enComillas && linea[i + 1] === '"') {
        actual += '"';
        i += 2;
      } else {
        enComillas = !enComillas;
        i += 1;
      }
    } else if (ch === delimitador && !enComillas) {
      celdas.push(actual);
      actual = '';
      i += 1;
    } else {
      actual += ch;
      i += 1;
    }
  }
  celdas.push(actual);
  return celdas.map((celda) => celda.trim());
}

function detectarSeparadorCsv(texto: string): string {
  const lineas = String(texto || '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return ',';
  const linea = lineas[0];
  if (linea.includes('\t')) return '\t';
  if (linea.includes(';')) return ';';
  if (linea.includes(',')) return ',';
  return ',';
}

const CLAVES_CABECERA_CSV =
  /^(tema|areas?|áreas?|area|descripcion|descripción|semana|fecha|tipo|nombre|contenido|numero|nombre del plan|nombre del documento|periodo|trimestre|trimestres|curso|paralelo)$/i;

function esFilaCabeceraCsv(celdas: string[]): boolean {
  if (!celdas.length) return false;
  return celdas.every((celda) => CLAVES_CABECERA_CSV.test(celda.trim()));
}

/** Convierte el CSV en texto plano: una línea por fila, solo la 1ª celda. */
function convertirCsvATexto(texto: string): string {
  const lineas = String(texto || '').replace(/\r/g, '').split('\n');
  const separador = detectarSeparadorCsv(texto);
  const salida: string[] = [];
  let primera = true;

  for (const linea of lineas) {
    if (!linea.trim()) continue;
    const celdas = parsearCsvLine(linea, separador);
    if (primera && esFilaCabeceraCsv(celdas)) {
      primera = false;
      continue;
    }
    primera = false;
    const celdasConTexto = celdas.filter((celda) => celda.trim());
    if (!celdasConTexto.length) continue;
    salida.push(celdasConTexto[0]);
  }
  return salida.join('\n');
}

// ===================== PLANTILLA DE TEMAS POR TRIMESTRE =====================

const MAPEO_DATOS_PLANTILLA: Record<string, keyof CamposFormulario> = {
  unidadeducativa: 'unidadEducativa',
  unidad: 'unidadEducativa',
  distritoeducativo: 'distrito',
  distrito: 'distrito',
  gestion: 'gestion',
  anogestion: 'gestion',
  maestro: 'docente',
  maestroa: 'docente',
  docente: 'docente',
  profesor: 'docente',
  profesora: 'docente',
  anodeescolaridadcurso: 'curso',
  anodeescolaridad: 'curso',
  curso: 'curso',
  paralelo: 'paralelo',
  proyectosocioproductivo: 'proyectoSP',
  proyecto: 'proyectoSP',
};

const COLUMNAS_PLANTILLA: Record<string, RegExp> = {
  trimestre: /^trimestres?$/,
  area: /^areas?$/,
  curso: /^(curso|anodeescolaridad|anodeescolaridadcurso)$/,
  paralelo: /^paralelo$/,
  tema: /^(temas?|contenidos?|descripcion|contenidotema)$/,
  semana: /^semanas?$/,
};

function normalizarClavePlantilla(texto: unknown): string {
  return String(texto == null ? '' : texto)
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function separadorDeLinea(linea: string): string | null {
  if (linea.includes('\t')) return '\t';
  if (linea.includes(';')) return ';';
  if (linea.includes(',')) return ',';
  return null;
}

function detectarEncabezadoPlantilla(celdas: string[]): Record<string, number> | null {
  const mapa: Record<string, number> = {};
  celdas.forEach((celda, indice) => {
    const clave = normalizarClavePlantilla(celda);
    for (const [nombre, patron] of Object.entries(COLUMNAS_PLANTILLA)) {
      if (mapa[nombre] === undefined && patron.test(clave)) mapa[nombre] = indice;
    }
  });
  if (mapa['trimestre'] === undefined || mapa['tema'] === undefined) return null;
  return mapa;
}

function normalizarTrimestrePlantilla(valor: unknown, porDefecto: string): string {
  const crudo = String(valor == null ? '' : valor).trim();
  if (!crudo) return porDefecto || '';
  const digitos = crudo.match(/\d+/);
  if (digitos) {
    const numero = Number(digitos[0]);
    return numero >= 1 && numero <= 3 ? String(numero) : porDefecto || '';
  }
  const clave = normalizarClavePlantilla(crudo);
  if (clave.startsWith('primer')) return '1';
  if (clave.startsWith('segundo')) return '2';
  if (clave.startsWith('tercer')) return '3';
  if (clave === 'i' || clave === 'ii' || clave === 'iii') return String(clave.length);
  return porDefecto || '';
}

function normalizarSemanaPlantilla(valor: unknown): number {
  const digitos = String(valor == null ? '' : valor).match(/\d+/);
  if (!digitos) return 0;
  const numero = Number(digitos[0]);
  if (numero >= 1 && numero <= 4) return numero;
  // Numeración global de la semana (1 a 40): 5 corresponde a la semana 1
  // del segundo trimestre, y así sucesivamente.
  if (numero > 4 && numero <= 40) return ((numero - 1) % 4) + 1;
  return 0;
}

function parsearDatosPlantilla(lineas: string[]): Partial<CamposFormulario> {
  const datos: Partial<CamposFormulario> = {};
  for (const linea of lineas) {
    const celda = String(linea || '').replace(/^\uFEFF/, '').trim();
    if (!celda) continue;

    let claveTxt = '';
    let valorTxt = '';
    const separador = separadorDeLinea(celda);
    if (separador) {
      const partes = parsearCsvLine(celda, separador);
      claveTxt = partes[0] || '';
      valorTxt = partes.slice(1).join(separador);
    } else {
      const indice = celda.indexOf(':');
      if (indice <= 0) continue;
      claveTxt = celda.slice(0, indice);
      valorTxt = celda.slice(indice + 1);
    }

    const campo = MAPEO_DATOS_PLANTILLA[normalizarClavePlantilla(claveTxt)];
    const valor = String(valorTxt || '').trim().slice(0, 500);
    if (campo && valor) datos[campo] = valor;
  }
  return datos;
}

/** Detecta la estructura de la plantilla; null si no tiene encabezado. */
function parsearPlantillaTemas(texto: string, trimPorDefecto: string): PlantillaLeida | null {
  const lineas = String(texto || '').replace(/\r/g, '').split('\n');
  let indiceEncabezado = -1;
  let separador = '';
  let columnas: Record<string, number> | null = null;

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    if (!linea.trim()) continue;
    const sep = separadorDeLinea(linea);
    if (!sep) continue;
    const mapa = detectarEncabezadoPlantilla(parsearCsvLine(linea, sep));
    if (mapa) {
      indiceEncabezado = i;
      separador = sep;
      columnas = mapa;
      break;
    }
  }
  if (indiceEncabezado === -1 || !columnas) return null;

  const columnasUsadas = columnas;
  const datos = parsearDatosPlantilla(lineas.slice(0, indiceEncabezado));
  const temas: PlantillaLeida['temas'] = [];
  let ejemplos = 0;
  let sinTrimestre = 0;

  for (let i = indiceEncabezado + 1; i < lineas.length; i++) {
    const linea = lineas[i];
    if (!linea.trim()) continue;
    const celdas = parsearCsvLine(linea, separador);
    const obtener = (columna: string): string =>
      columnasUsadas[columna] === undefined
        ? ''
        : String(celdas[columnasUsadas[columna]] || '').trim();

    const textoTema = limpiarTema(obtener('tema'));
    if (!textoTema) continue;
    if (/^ejemplo\b/i.test(textoTema)) {
      ejemplos++;
      continue;
    }
    if (textoTema.length < 4 || textoTema.length > 260) continue;
    if (ENCABEZADOS_IGNORADOS.test(textoTema)) continue;

    const trimestre = normalizarTrimestrePlantilla(obtener('trimestre'), trimPorDefecto);
    if (!trimestre) {
      sinTrimestre++;
      continue;
    }

    temas.push({
      texto: textoTema,
      area: obtener('area'),
      trimestre,
      semana: normalizarSemanaPlantilla(obtener('semana')),
      curso: obtener('curso'),
      paralelo: obtener('paralelo'),
    });
    if (temas.length >= LIMITE_TEMAS) break;
  }

  return { datos, temas, ejemplos, sinTrimestre };
}

function prepararTemasImportados(
  temas: (
    | string
    | {
        texto?: string;
        area?: string;
        trimestre?: string;
        semana?: number;
        curso?: string;
        paralelo?: string;
      }
  )[]
): TemaImportado[] {
  return temas.map((item) => {
    const texto = typeof item === 'string' ? item : String(item?.texto || '');
    const areaPrevia = item && typeof item !== 'string' && item.area ? nombreAreaEstandar(item.area) : '';
    const areaValida = !!(areaPrevia && AREAS_META[areaPrevia]);
    const clasificado = clasificarTexto(texto);
    return {
      texto,
      area: areaValida ? areaPrevia : clasificado.area,
      confianza: areaValida ? 1 : clasificado.confianza,
      trimestre: (item && typeof item !== 'string' && item.trimestre) || '',
      semana: (item && typeof item !== 'string' && item.semana) || 0,
      incluir: true,
      curso: item && typeof item !== 'string' ? item.curso || '' : '',
      paralelo: item && typeof item !== 'string' ? item.paralelo || '' : '',
    };
  });
}

/** Lee texto plano tolerando UTF-8 (con/sin BOM), Windows-1252 e ISO-8859-1. */
function decodificarTextoPlano(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    try {
      return new TextDecoder('windows-1252').decode(bytes).replace(/^\uFEFF/, '');
    } catch {
      return new TextDecoder('iso-8859-1').decode(bytes).replace(/^\uFEFF/, '');
    }
  }
}

async function leerArchivoPlan(archivo: File): Promise<string> {
  const nombre = (archivo.name || '').toLowerCase();
  const buffer = await archivo.arrayBuffer();
  if (nombre.endsWith('.docx')) return await extraerTextoDocx(buffer);
  if (nombre.endsWith('.pdf')) return await extraerTextoPdf(buffer);
  if (nombre.endsWith('.txt') || nombre.endsWith('.md') || nombre.endsWith('.csv')) {
    return decodificarTextoPlano(buffer);
  }
  if (nombre.endsWith('.doc')) {
    throw new Error(
      'El formato .doc antiguo no se puede leer con precisión. Abre el archivo en Word y guárdalo como .docx.'
    );
  }
  throw new Error('Formato no soportado. Usa .docx, .pdf, .txt, .md o .csv.');
}

@Injectable({ providedIn: 'root' })
export class ImporterService {
  /** Límite de archivo aceptado (12 MB). */
  readonly limiteArchivo = LIMITE_ARCHIVO_BYTES;

  /**
   * Lee un archivo del plan anual y devuelve los temas candidatos listos
   * para revisión. Lanza Error con el mensaje que debe ver el docente.
   */
  async importarPlan(archivo: File, trimSeleccionado: string): Promise<ResultadoImportacion> {
    if (!archivo) throw new Error('Selecciona primero un archivo del plan anual.');
    if (archivo.size > LIMITE_ARCHIVO_BYTES) {
      throw new Error('El archivo supera los 12 MB. Divide el plan en partes más pequeñas.');
    }

    const textoCrudo = await leerArchivoPlan(archivo);
    const plantilla = parsearPlantillaTemas(textoCrudo, trimSeleccionado);

    const esPlantillaReal = !!(
      plantilla &&
      (plantilla.temas.length || plantilla.ejemplos || Object.keys(plantilla.datos).length)
    );

    let base: (string | PlantillaLeida['temas'][number])[] = [];
    let plantillaDatos: Partial<CamposFormulario> | null = null;
    let plantillaLeida: PlantillaLeida | null = null;

    if (plantilla && plantilla.temas.length) {
      plantillaDatos = plantilla.datos;
      plantillaLeida = plantilla;
      base = plantilla.temas;
    } else if (esPlantillaReal && plantilla) {
      if (plantilla.ejemplos) {
        throw new Error(
          'La plantilla solo tiene filas de ejemplo (marcadas con "EJEMPLO"). Reemplázalas con tus temas y vuelve a subirla.'
        );
      }
      throw new Error(
        'La plantilla no tiene filas de temas válidas. Revisa las columnas Trimestre, Área y Tema.'
      );
    } else {
      if (!trimSeleccionado) {
        throw new Error('Selecciona el trimestre antes de importar el plan.');
      }
      const esCsv = /\.csv$/i.test(archivo.name || '');
      const texto = esCsv ? convertirCsvATexto(textoCrudo) : textoCrudo;
      const extraidos = extraerTemasDeTexto(texto);
      if (!extraidos.length) {
        throw new Error(
          'No se encontraron temas reconocibles. Verifica que el archivo tenga texto seleccionable (si es un PDF escaneado, necesita OCR).'
        );
      }
      base = extraidos;
    }

    const temas = prepararTemasImportados(base);
    const resumen: ResumenImportacion = {
      total: temas.length,
      clasificados: temas.filter((t) => t.area !== 'Sin clasificar').length,
      dudosos: temas.filter((t) => t.confianza > 0 && t.confianza < 0.55).length,
      trimestres: plantillaLeida
        ? Array.from(new Set(plantillaLeida.temas.map((t) => t.trimestre))).sort()
        : [],
      datosDetectados: !!plantillaLeida && Object.keys(plantillaLeida.datos).length > 0,
      ejemplos: plantillaLeida?.ejemplos ?? 0,
      sinTrimestre: plantillaLeida?.sinTrimestre ?? 0,
      esPlantilla: !!plantillaLeida,
    };

    return { temas, plantillaDatos, resumen };
  }

  /** Nivel de confianza de la clasificación (etiqueta + clase CSS). */
  nivelDe(confianza: number): { etiqueta: string; clase: string } {
    return nivelConfianza(confianza);
  }
}
