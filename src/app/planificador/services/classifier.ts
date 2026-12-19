// Clasificador de áreas y revisión ortográfica local.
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

// ===================== CLASIFICADOR Y REVISIÓN LOCAL =====================
// Todo funciona sin internet ni servidor: léxico construido con el PAT,
// los bancos de indicadores y palabras clave por área.

const STOPWORDS_ES: Set<string> = new Set((
'de la el los las un una unos unas y o u en a al del por para con sin sobre entre ' +
'que se su sus mi mis tu tus nuestro nuestra nuestros nuestras es son fue ser estar ' +
'como mas pero si no ni ya muy todo toda todos todas este esta estos estas ese esa esos esas ' +
'lo le les me te nos os hay han ha he hemos desde hasta cuando donde porque cual cuales quien ' +
'quienes cuanto cuanta cuantos cuantas mediante través según cada otro otra otros otras mismo ' +
'misma mismos mismas también tampoco así solo sólo puede pueden debe deben ser está están ' +
'realiza realizan desarrolla desarrollan aplica aplican identifica identifican explica explican ' +
'describe describen reconoce reconocen diferencia diferencian clasifica clasifican relaciona relacionan ' +
'elabora elaboran produce producen participa participan construye construyen redacta redactan ' +
'ejecuta ejecutan demuestra demuestran manifiesta manifiestan practica practican asume asumen ' +
'evidencia evidencian muestra muestran'
).split(/\s+/).filter(Boolean));

let _lexicoAreas: Record<string, LexicoArea> | null = null;

export function normalizarTexto(texto: unknown): string {
return String(texto == null ? '' : texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñü\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function raizPalabra(palabra: string): string {
if (palabra.length > 5 && palabra.endsWith('es')) return palabra.slice(0, -2);
if (palabra.length > 4 && palabra.endsWith('s')) return palabra.slice(0, -1);
return palabra;
}

function tokensDe(texto: string): string[] {
return normalizarTexto(texto).split(' ').filter(t => t.length >= 3 && !STOPWORDS_ES.has(t));
}

function agregarAlLexico(destino: LexicoArea, texto: string): void {
const normal = normalizarTexto(texto);
if (!normal || normal.length < 4) return;
const tokens = normal.split(' ').filter(t => t.length >= 3 && !STOPWORDS_ES.has(t));
for (const t of tokens) {
    destino.tokens.add(t);
    destino.raices.add(raizPalabra(t));
}
if (tokens.length >= 2) destino.frases.add(normal);
}

function obtenerLexico(): Record<string, LexicoArea> {
if (_lexicoAreas) return _lexicoAreas;
const lexico: Record<string, LexicoArea> = {};
for (const area of AREAS_NOMBRES) {
    lexico[area] = { tokens: new Set(), raices: new Set(), frases: new Set() };
}

const areaEstandar = (nombre: string): string => {
    try { return nombreAreaEstandar(nombre); } catch (_) { return nombre; }
};

// Palabras clave y alias.
for (const [area, meta] of Object.entries(AREAS_META)) {
    for (const kw of (meta.keywords || [])) agregarAlLexico(lexico[area], kw);
    for (const alias of (meta.aliases || [])) agregarAlLexico(lexico[area], alias);
}

// Contenidos del PAT de los tres trimestres.
if (typeof patData === 'object') {
    for (const trimestre of Object.values(patData)) {
        for (const [area, contenidos] of Object.entries(trimestre.areas || {})) {
            const destino = lexico[areaEstandar(area)];
            if (!destino) continue;
            for (const contenido of contenidos) agregarAlLexico(destino, contenido);
        }
    }
}

// Indicadores (SER, SABER, HACER).
if (typeof bancosIndicadores === 'object') {
    for (const [area, banco] of Object.entries(bancosIndicadores)) {
        const destino = lexico[areaEstandar(area)];
        if (!destino) continue;
        for (const grupo of ['ser', 'saber', 'hacer'] as const) {
            for (const texto of (banco[grupo] || [])) agregarAlLexico(destino, texto);
        }
    }
}

_lexicoAreas = lexico;
return lexico;
}

export function clasificarTexto(texto: string): ResultadoClasificacion {
const lexico = obtenerLexico();
const normal = normalizarTexto(texto);
const tokens = tokensDe(texto);
const scores: Record<string, number> = {};

for (const area of AREAS_NOMBRES) {
    const bolsa = lexico[area];
    let score = 0;
    for (const token of tokens) {
        if (bolsa.tokens.has(token)) score += 1;
        else if (bolsa.raices.has(raizPalabra(token))) score += 0.65;
    }
    // Coincidencias de frases completas (más valor).
    for (const frase of bolsa.frases) {
        if (frase.length > 5 && normal.includes(frase)) score += 2.2;
    }
    scores[area] = Math.round(score * 10) / 10;
}

const pares = Object.entries(scores).sort((a, b) => b[1] - a[1]);
const mejorArea = pares[0] ? pares[0][0] : '';
const mejorScore = pares[0] ? pares[0][1] : 0;
const segundo = pares[1] ? pares[1][1] : 0;

if (!mejorArea || mejorScore <= 0) {
    return { area: 'Sin clasificar', confianza: 0, scores, tokens };
}

// La confianza baja si hay empate o si hay muy pocas coincidencias.
let confianza = mejorScore / (mejorScore + 2.2);
if (segundo > 0 && mejorScore - segundo < 0.7) confianza *= 0.75;
confianza = Math.max(0, Math.min(0.99, Math.round(confianza * 100) / 100));

return { area: mejorArea, confianza, scores, tokens };
}

export function nivelConfianza(confianza: number): NivelConfianza {
if (confianza >= 0.55) return { etiqueta: 'Alta', clase: 'alta' };
if (confianza >= 0.3) return { etiqueta: 'Revisar', clase: 'media' };
return { etiqueta: 'Baja', clase: 'baja' };
}

// ===================== REVISIÓN ORTOGRÁFICA LOCAL =====================

const CORRECCIONES_COMUNES = [
{ patron: /\bhaiga\b/gi, sugerencia: 'haya' },
{ patron: /\baiga\b/gi, sugerencia: 'haya' },
{ patron: /\bde echo\b/gi, sugerencia: 'de hecho' },
{ patron: /\ba sido\b/gi, sugerencia: 'ha sido' },
{ patron: /\bdijieron\b/gi, sugerencia: 'dijeron' },
{ patron: /\bhacieron\b/gi, sugerencia: 'hicieron' },
{ patron: /\bponieron\b/gi, sugerencia: 'pusieron' },
{ patron: /\btrajieron\b/gi, sugerencia: 'trajeron' },
{ patron: /\bfuistes\b/gi, sugerencia: 'fuiste' },
{ patron: /\bvinistes\b/gi, sugerencia: 'viniste' },
{ patron: /\bhablastes\b/gi, sugerencia: 'hablaste' },
{ patron: /\bescribistes\b/gi, sugerencia: 'escribiste' },
{ patron: /\ben base a\b/gi, sugerencia: 'con base en' },
{ patron: /\bpor medio de\b/gi, sugerencia: 'mediante' }
];

function contextoAlrededor(texto: string, indice: number, longitud: number): string {
const inicio = Math.max(0, indice - 35);
const fin = Math.min(texto.length, indice + longitud + 35);
let fragmento = texto.slice(inicio, fin).replace(/\s+/g, ' ').trim();
if (inicio > 0) fragmento = '…' + fragmento;
if (fin < texto.length) fragmento = fragmento + '…';
return fragmento;
}

export function revisarTextoLocal(textoOriginal: string): ProblemaRevision[] {
const texto = String(textoOriginal || '');
const problemas: ProblemaRevision[] = [];
if (!texto.trim()) return problemas;

const agregar = (indice: number, longitud: number, mensaje: string, sugerencia = ''): void => {
    problemas.push({
        indice,
        mensaje,
        sugerencia,
        contexto: contextoAlrededor(texto, indice, longitud)
    });
};

// Palabras repetidas: "la la", "de de".
const repetidas = /\b([a-záéíóúüñ]{2,})\s+\1\b/gi;
let m: RegExpExecArray | null;
while ((m = repetidas.exec(texto)) !== null) {
    agregar(m.index, m[0].length, 'Palabra repetida.', 'Elimina una de las dos palabras.');
}

// Espacios dobles.
const dobles = / {2,}/g;
while ((m = dobles.exec(texto)) !== null) {
    agregar(m.index, m[0].length, 'Hay más de un espacio seguido.', 'Deja un solo espacio.');
}

// Espacio antes de signo de puntuación.
const antesPuntuacion = /\s+([,.;:!?])/g;
while ((m = antesPuntuacion.exec(texto)) !== null) {
    agregar(m.index, m[0].length, 'Espacio antes de un signo de puntuación.', 'Quita el espacio antes de "' + m[1] + '".');
}

// Falta de espacio después de coma o punto y coma.
const sinEspacio = /([,;:])(?=[a-záéíóúüñ])/g;
while ((m = sinEspacio.exec(texto)) !== null) {
    agregar(m.index, m[0].length, 'Falta un espacio después de la puntuación.', 'Agrega un espacio después de "' + m[1] + '".');
}

// Punto seguido de minúscula (sin ser decimal ni abreviatura).
const puntoMinuscula = /\.\s+([a-záéíóúüñ])/g;
while ((m = puntoMinuscula.exec(texto)) !== null) {
    agregar(m.index, m[0].length, 'Después de un punto se escribe mayúscula.', 'Escribe "' + m[1].toUpperCase() + '" en mayúscula.');
}

// Signos de puntuación repetidos.
const puntuacionRepetida = /([,.;:!?])\1{1,}/g;
while ((m = puntuacionRepetida.exec(texto)) !== null) {
    agregar(m.index, m[0].length, 'Signos de puntuación repetidos.', 'Deja un solo signo.');
}

// Errores frecuentes.
for (const regla of CORRECCIONES_COMUNES) {
    const re = new RegExp(regla.patron.source, regla.patron.flags);
    while ((m = re.exec(texto)) !== null) {
        agregar(m.index, m[0].length, 'Posible error: "' + m[0] + '".', 'Sugerencia: "' + regla.sugerencia + '".');
    }
}

// Paréntesis o comillas sin cerrar.
const abreParentesis = (texto.match(/\(/g) || []).length;
const cierraParentesis = (texto.match(/\)/g) || []).length;
if (abreParentesis !== cierraParentesis) {
    agregar(0, 1, 'Hay paréntesis sin cerrar (' + abreParentesis + ' abiertos y ' + cierraParentesis + ' cerrados).', 'Revisa los paréntesis.');
}

const comillasDobles = (texto.match(/"/g) || []).length;
if (comillasDobles % 2 !== 0) {
    agregar(0, 1, 'Hay comillas sin cerrar.', 'Verifica que cada comilla tenga su pareja.');
}

// Evitar duplicados por posición y mensaje.
const vistos = new Set();
return problemas.filter(p => {
    const clave = p.indice + '|' + p.mensaje;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
}).sort((a, b) => a.indice - b.indice).slice(0, 50);
}
