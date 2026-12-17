// Exportación a .docx real (ZIP + OOXML con altChunk de HTML).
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

// ===================== EXPORTACIÓN A .DOCX REAL =====================
// Genera un paquete DOCX (ZIP + OOXML) usando un "altChunk" con el HTML.
// No requiere librerías externas ni servidor.

const _TABLA_CRC32 = (() => {
    const tabla = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        tabla[n] = c >>> 0;
    }
    return tabla;
})();

function crc32(bytes: Uint8Array): number {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
        c = _TABLA_CRC32[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
}

function textoABytes(texto: unknown): Uint8Array<ArrayBuffer> {
    return new TextEncoder().encode(String(texto));
}

function crearZipSinCompresion(archivos: ArchivoZip[]): Blob {
    const locales: Uint8Array<ArrayBuffer>[] = [];
    const centrales: Uint8Array<ArrayBuffer>[] = [];
    let offset = 0;

    const ahora = new Date();
    const dosTime = ((ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1)) & 0xFFFF;
    const dosDate = (((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate()) & 0xFFFF;

    for (const archivo of archivos) {
        const nombre = textoABytes(archivo.nombre);
        const datos = archivo.datos instanceof Uint8Array
            ? new Uint8Array(Array.from(archivo.datos))
            : textoABytes(archivo.datos);
        const crc = crc32(datos);

        const local = new Uint8Array(30 + nombre.length);
        const lv = new DataView(local.buffer);
        lv.setUint32(0, 0x04034B50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0x0800, true); // nombres en UTF-8
        lv.setUint16(8, 0, true);      // sin compresión
        lv.setUint16(10, dosTime, true);
        lv.setUint16(12, dosDate, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, datos.length, true);
        lv.setUint32(22, datos.length, true);
        lv.setUint16(26, nombre.length, true);
        lv.setUint16(28, 0, true);
        local.set(nombre, 30);

        locales.push(local, datos);

        const central = new Uint8Array(46 + nombre.length);
        const cv = new DataView(central.buffer);
        cv.setUint32(0, 0x02014B50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, dosTime, true);
        cv.setUint16(14, dosDate, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, datos.length, true);
        cv.setUint32(24, datos.length, true);
        cv.setUint16(28, nombre.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);
        central.set(nombre, 46);
        centrales.push(central);

        offset += local.length + datos.length;
    }

    const tamCentral = centrales.reduce((total, c) => total + c.length, 0);
    const fin = new Uint8Array(22);
    const fv = new DataView(fin.buffer);
    fv.setUint32(0, 0x06054B50, true);
    fv.setUint16(4, 0, true);
    fv.setUint16(6, 0, true);
    fv.setUint16(8, archivos.length, true);
    fv.setUint16(10, archivos.length, true);
    fv.setUint32(12, tamCentral, true);
    fv.setUint32(16, offset, true);
    fv.setUint16(20, 0, true);

    return new Blob([...locales, ...centrales, fin], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
}

function construirHtmlWord(contenidoHtml: string, meta: DocxMeta = {}): string {
    const numero = escaparHTML(meta.numero || '4');
    const mes = escaparHTML(meta.mes || 'Mayo');
    const gestion = escaparHTML(meta.gestion || '2026');

    return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8">
<title>PDC Nº ${numero} - ${mes} ${gestion}</title>
<style>
    @page { size: 11in 8.5in; margin: 1.5cm; mso-page-orientation: landscape; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #000; }
    h1, h2, h3, h4, h5, h6, p, strong, td, th, li, div, span { font-family: Arial, Helvetica, sans-serif; color: #000; }
    h2, h3, h4 { font-size: 11pt; }
    table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 11pt; }
    th, td { border: 1px solid #666; padding: 4px 6px; vertical-align: top; color: #000; font-size: 11pt; }
    th { background: #f0f0f0; color: #000; text-align: center; }
    .area-title { background: none; color: #000; padding: 6px 0; margin: 14px 0 6px 0; font-weight: bold; font-size: 11pt; }
    .adapt-title { background: none; color: #000; padding: 5px 0; margin: 10px 0 5px 0; font-weight: bold; font-size: 11pt; }
    .obj-box { background: none; border: none; padding: 4px 0; margin: 6px 0; color: #000; font-size: 11pt; }
    .momento { margin-bottom: 3px; color: #000; }
    .momento strong { color: #000; }
</style>
</head>
<body>
<div class="Section1">
${contenidoHtml}
</div>
</body>
</html>`;
}

function crearDocxDesdeHtml(contenidoHtml: string, meta: DocxMeta = {}): Blob {
    const html = construirHtmlWord(contenidoHtml, meta);
    const ahora = new Date().toISOString();
    const titulo = escaparHTML('PDC ' + (meta.numero || '4') + ' - ' + (meta.mes || 'Mayo') + ' ' + (meta.gestion || '2026'));

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="html" ContentType="text/html"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

    const coreProps = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${titulo}</dc:title>
  <dc:creator>Generador de PDC</dc:creator>
  <cp:lastModifiedBy>Generador de PDC</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${ahora}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${ahora}</dcterms:modified>
</cp:coreProperties>`;

    const appProps = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Generador de PDC</Application>
</Properties>`;

    const documentRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdHtml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/aFChunk" Target="chunk.html"/>
</Relationships>`;

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    <w:altChunk r:id="rIdHtml"/>
    <w:sectPr>
      <w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>
      <w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

    return crearZipSinCompresion([
        { nombre: '[Content_Types].xml', datos: contentTypes },
        { nombre: '_rels/.rels', datos: rels },
        { nombre: 'docProps/core.xml', datos: coreProps },
        { nombre: 'docProps/app.xml', datos: appProps },
        { nombre: 'word/document.xml', datos: documentXml },
        { nombre: 'word/_rels/document.xml.rels', datos: documentRels },
        { nombre: 'word/chunk.html', datos: html }
    ]);
}

function limpiarNombreArchivo(texto: unknown): string {
    return String(texto == null ? '' : texto)
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 80) || 'documento';
}


@Injectable({ providedIn: 'root' })
export class ExportService {
  private readonly aviso = inject(AvisoService);

  descargarDocx(contenidoHtml: string, meta: DocxMeta = {}): void {
        try {
            const blob = crearDocxDesdeHtml(contenidoHtml, meta);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const nombre = 'PDC_' + limpiarNombreArchivo(meta.numero || '4') + '_' +
                limpiarNombreArchivo(meta.mes || 'Mayo') + '_' +
                limpiarNombreArchivo(meta.gestion || '2026') + '_' +
                limpiarNombreArchivo(meta.curso || '') + '_' +
                limpiarNombreArchivo(meta.unidad || '') + '.docx';
            a.href = url;
            a.download = nombre;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            this.aviso.mostrar('Documento .docx generado correctamente.', 'ok');
        } catch (error) {
            console.error(error);
            this.aviso.mostrar(
                'No se pudo generar el .docx: ' +
                    (error instanceof Error ? error.message : String(error)),
                'error',
                6000
            );
        }
    }
}
