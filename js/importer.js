// ===================== IMPORTACIÓN DE PLAN ANUAL =====================
// Lee .docx, .pdf, .txt, .md o .csv en el navegador, extrae temas candidatos
// y los clasifica por área. Nada sale del equipo.

const LIMITE_ARCHIVO_BYTES = 12 * 1024 * 1024;
const LIMITE_TEMAS = 250;

let _temasImportados = [];
let _importando = false;

function decodificarEntidadesXml(texto) {
    return texto
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(parseInt(num, 10)))
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&');
}

async function descomprimirDeflateRaw(datos) {
    if (typeof DecompressionStream === 'undefined') {
        throw new Error('Este navegador no puede leer archivos .docx. Usa Chrome, Edge o Firefox actualizado.');
    }
    const stream = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function leerArchivoDeZip(buffer, nombreBuscado) {
    const bytes = new Uint8Array(buffer);
    const vista = new DataView(bytes.buffer);
    let finCentral = -1;

    // Buscar el "End of Central Directory" desde el final.
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) {
        if (vista.getUint32(i, true) === 0x06054B50) { finCentral = i; break; }
    }
    if (finCentral === -1) throw new Error('El archivo .docx no tiene un ZIP válido.');

    const totalEntradas = vista.getUint16(finCentral + 10, true);
    let offset = vista.getUint32(finCentral + 16, true);

    for (let i = 0; i < totalEntradas; i++) {
        if (vista.getUint32(offset, true) !== 0x02014B50) break;

        const metodo = vista.getUint16(offset + 10, true);
        const tamComprimido = vista.getUint32(offset + 20, true);
        const largoNombre = vista.getUint16(offset + 28, true);
        const largoExtra = vista.getUint16(offset + 30, true);
        const largoComentario = vista.getUint16(offset + 32, true);
        const offsetLocal = vista.getUint32(offset + 42, true);
        const nombre = new TextDecoder('utf-8').decode(bytes.slice(offset + 46, offset + 46 + largoNombre));

        if (nombre === nombreBuscado) {
            if (vista.getUint32(offsetLocal, true) !== 0x04034B50) {
                throw new Error('Entrada ZIP dañada en ' + nombreBuscado + '.');
            }
            const nombreLocal = vista.getUint16(offsetLocal + 26, true);
            const extraLocal = vista.getUint16(offsetLocal + 28, true);
            const inicioDatos = offsetLocal + 30 + nombreLocal + extraLocal;
            if (tamComprimido === 0xFFFFFFFF || offsetLocal === 0xFFFFFFFF) {
                throw new Error('El archivo .docx usa ZIP64, que no está soportado.');
            }
            const datos = bytes.slice(inicioDatos, inicioDatos + tamComprimido);
            if (metodo === 0) return datos;
            if (metodo === 8) return await descomprimirDeflateRaw(datos);
            throw new Error('Método de compresión no soportado en el .docx (' + metodo + ').');
        }

        offset += 46 + largoNombre + largoExtra + largoComentario;
    }

    return null;
}

async function extraerTextoDocx(buffer) {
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

async function extraerTextoPdf(buffer) {
    let pdfjs;
    try {
        pdfjs = await import(new URL('vendor/pdf/pdf.min.js', location.href).href);
    } catch (error) {
        throw new Error('No se pudo cargar el lector de PDF. Revisa que exista vendor/pdf/pdf.min.js o convierte el archivo a .docx.');
    }

    const worker = new URL('vendor/pdf/pdf.worker.min.js', location.href).href;
    if (pdfjs.GlobalWorkerOptions) pdfjs.GlobalWorkerOptions.workerSrc = worker;

    const documento = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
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

const ENCABEZADOS_IGNORADOS = /^(plan anual( trimestralizado)?|plan de desarrollo curricular|pdc|trimestre|primer trimestre|segundo trimestre|tercer trimestre|objetivos?|contenidos?|actividades?|recursos|evaluaci[oó]n|criterios?( de evaluaci[oó]n)?|indicadores?|datos referenciales|introducci[oó]n|conclusi[oó]n|bibliograf[ií]a|firma|sello|docente|maestro|distrito|unidad educativa|nivel|curso|gesti[oó]n|fecha|semana|mes|a[nñ]o|periodos?|proyecto socio.?productivo)$/i;

const ENCABEZADOS_ESPECIALES = /^(plan anual|plan de desarrollo curricular|pdc|áreas?\s+de\s+(saberes|conocimientos?)|áreas?\s+curriculares?)\b/i;

const ENCABEZADOS_CON_PREFIJO = /^(objetivos?|actividades?|recursos|evaluaci[oó]n|criterios?|indicadores?|proyecto( socio.?productivo)?|plan anual|datos referenciales|ejes? articulador(?:es)?|dimensi[oó]n(?:es)?|campos?|periodos?|fechas?|docentes?|maestros?|unidad educativa|distrito|nivel|curso|gesti[oó]n|semana|mes|a[nñ]o|n[uú]mero)\s*:/i;

const PREFIJO_ENCABEZADO = /^(área|area|contenidos?|tema)\s*:\s*(.+)$/i;

const PALABRAS_SOLAS_IGNORADAS = /^(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|ser|saber|hacer|pr[aá]ctica|teor[ií]a|producci[oó]n|valoraci[oó]n)$/i;

const ETIQUETAS_TIEMPO = /^(semana|periodo|mes|a[nñ]o|fecha)\s*\d*\s*:?\s*$/i;

function limpiarTema(linea) {
    let texto = String(linea || '')
        .replace(/\u00a0/g, ' ')
        .replace(/^[\s\-–—•*·º#]+/, '')
        .replace(/^\d+[.)]\s*/, '')
        .replace(/^[a-zA-Z][.)]\s+/, '')
        .replace(/^\(\d+\)\s*/, '')
        .replace(/^\d+\s*[.\-–—]\s*/, '')
        .replace(/\s+/g, ' ')
        .replace(/[.;:,]+$/, '')
        .trim();

    // Algunos documentos usan "tema: descripción"; conservamos el tema completo.
    return texto;
}

function esAreaONombrePropio(texto) {
    const normal = normalizarTexto(texto);
    for (const [area, meta] of Object.entries(AREAS_META)) {
        if (normal === normalizarTexto(area)) return true;
        for (const alias of (meta.aliases || [])) {
            if (normal === normalizarTexto(alias)) return true;
        }
    }
    return false;
}

function extraerTemasDeTexto(texto) {
    const lineas = String(texto || '').replace(/\r/g, '').split('\n');
    const temas = [];
    const vistos = new Set();

    const agregar = (candidato, profundidad = 0) => {
        const textoBase = String(candidato || '')
            .replace(/\u00a0/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (!textoBase) return;

        // Un párrafo largo puede contener varios temas separados por oraciones.
        if (profundidad < 2 && textoBase.length > 260 && textoBase.length <= 900) {
            const oraciones = textoBase.split(/(?<=[.;:])\s+/).filter(Boolean);
            if (oraciones.length > 1) {
                oraciones.forEach(oracion => agregar(oracion, profundidad + 1));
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

        // "Área: Matemática" o "Contenidos: ..." son encabezados; si traen
        // un tema después de los dos puntos, se conserva ese tema.
        const prefijo = textoLimpio.match(PREFIJO_ENCABEZADO);
        if (prefijo) {
            // "Área: Matemática" es un encabezado, no un contenido.
            if (/^áreas?$/i.test(prefijo[1])) return;
            const resto = prefijo[2].trim();
            if (resto && profundidad < 3 && !esAreaONombrePropio(resto) && !ENCABEZADOS_IGNORADOS.test(resto)) {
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
            // Si una celda trae varios temas separados por punto y coma o viñetas.
            const partes = celda.split(/\s*[;•]\s*/);
            for (const parte of partes) agregar(parte);
            if (temas.length >= LIMITE_TEMAS) return temas;
        }
    }

    return temas;
}

function parsearCsvLine(linea, delimitador) {
    // Parser de CSV simple: respeta comillas dobles y los escapes ("").
    const celdas = [];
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
    return celdas.map(celda => celda.trim());
}

function detectarSeparadorCsv(texto) {
    const lineas = String(texto || '').split(/\r?\n/).filter(l => l.trim());
    if (!lineas.length) return ',';
    const linea = lineas[0];
    if (linea.includes('\t')) return '\t';
    if (linea.includes(';')) return ';';
    if (linea.includes(',')) return ',';
    return ',';
}

const CLAVES_CABECERA_CSV = /^(tema|areas?|áreas?|area|descripcion|descripción|semana|fecha|tipo|nombre|contenido|numero|nombre del plan|nombre del documento|periodo)$/i;

function esFilaCabeceraCsv(celdas) {
    if (!celdas.length) return false;
    return celdas.every(celda => CLAVES_CABECERA_CSV.test(celda.trim()));
}

// Convierte el CSV en texto plano de plan: una línea por fila de datos y
// solo la primera celda como tema (los demás campos son metadatos).
function convertirCsvATexto(texto) {
    const lineas = String(texto || '').replace(/\r/g, '').split('\n');
    const separador = detectarSeparadorCsv(texto);
    const salida = [];
    let primera = true;

    for (const linea of lineas) {
        if (!linea.trim()) continue;
        const celdas = parsearCsvLine(linea, separador);
        if (primera && esFilaCabeceraCsv(celdas)) {
            primera = false;
            continue;
        }
        primera = false;
        const celdasConTexto = celdas.filter(celda => celda.trim());
        if (!celdasConTexto.length) continue;
        salida.push(celdasConTexto[0]);
    }
    return salida.join('\n');
}

function prepararTemasImportados(temas) {
    return temas.map(texto => {
        const resultado = clasificarTexto(texto);
        return {
            texto,
            area: resultado.area,
            confianza: resultado.confianza,
            incluir: true
        };
    });
}

async function leerArchivoPlan(archivo) {
    const nombre = (archivo.name || '').toLowerCase();
    const buffer = await archivo.arrayBuffer();
    if (nombre.endsWith('.docx')) return await extraerTextoDocx(buffer);
    if (nombre.endsWith('.pdf')) return await extraerTextoPdf(buffer);
    if (nombre.endsWith('.txt') || nombre.endsWith('.md')) {
        return new TextDecoder('utf-8').decode(buffer);
    }
    if (nombre.endsWith('.csv')) {
        return convertirCsvATexto(new TextDecoder('utf-8').decode(buffer));
    }
    if (nombre.endsWith('.doc')) {
        throw new Error('El formato .doc antiguo no se puede leer con precisión. Abre el archivo en Word y guárdalo como .docx.');
    }
    throw new Error('Formato no soportado. Usa .docx, .pdf, .txt, .md o .csv.');
}

async function importarPlanAnual() {
    if (_importando) return;
    const input = document.getElementById('archivoPlan');
    const estadoEl = document.getElementById('import-status');
    const revision = document.getElementById('import-review');
    const archivo = input && input.files && input.files[0];

    if (!archivo) {
        mostrarAviso('Selecciona primero un archivo del plan anual.', 'error');
        return;
    }
    if (archivo.size > LIMITE_ARCHIVO_BYTES) {
        mostrarAviso('El archivo supera los 12 MB. Divide el plan en partes más pequeñas.', 'error');
        return;
    }
    const trim = document.getElementById('trimestre').value;
    if (!trim) {
        mostrarAviso('Selecciona el trimestre antes de importar el plan.', 'error');
        return;
    }

    _importando = true;
    revision.style.display = 'none';
    estadoEl.innerHTML = '<div class="status-msg"><span class="spinner-inline"></span> Leyendo y clasificando el plan anual…</div>';

    try {
        const texto = await leerArchivoPlan(archivo);
        const temas = extraerTemasDeTexto(texto);
        if (!temas.length) {
            throw new Error('No se encontraron temas reconocibles. Verifica que el archivo tenga texto seleccionable (si es un PDF escaneado, necesita OCR).');
        }

        _temasImportados = prepararTemasImportados(temas);
        const clasificados = _temasImportados.filter(t => t.area !== 'Sin clasificar');
        const dudosos = _temasImportados.filter(t => t.confianza > 0 && t.confianza < 0.55);
        estadoEl.innerHTML = '<div class="status-msg ok">Se encontraron <strong>' + temas.length +
            '</strong> temas. Clasificados: <strong>' + clasificados.length + '</strong>. Para revisar: <strong>' +
            dudosos.length + '</strong>.</div>';

        renderizarRevisionImportacion();
        revision.style.display = 'block';
        revision.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
        console.error(error);
        estadoEl.innerHTML = '<div class="status-msg error">' + escaparHTML(error.message) + '</div>';
        mostrarAviso(error.message, 'error', 6500);
    } finally {
        _importando = false;
    }
}

function renderizarRevisionImportacion() {
    const contenedor = document.getElementById('import-table-wrap');
    if (!contenedor) return;
    contenedor.innerHTML = '';

    const tabla = document.createElement('table');
    tabla.className = 'import-table';
    const thead = document.createElement('thead');
    thead.innerHTML = '<tr><th style="width:44px;">Incluir</th><th>Tema detectado</th><th style="width:190px;">Área</th><th style="width:90px;">Confianza</th></tr>';
    tabla.appendChild(thead);

    const tbody = document.createElement('tbody');
    _temasImportados.forEach((tema, indice) => {
        const fila = document.createElement('tr');

        const celdaCheck = document.createElement('td');
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = tema.incluir;
        check.setAttribute('aria-label', 'Incluir tema ' + (indice + 1));
        check.addEventListener('change', () => { tema.incluir = check.checked; actualizarResumenImportacion(); });
        celdaCheck.appendChild(check);

        const celdaTexto = document.createElement('td');
        const divTexto = document.createElement('div');
        divTexto.className = 'import-tema';
        divTexto.textContent = tema.texto;
        celdaTexto.appendChild(divTexto);

        const celdaArea = document.createElement('td');
        const select = document.createElement('select');
        select.className = 'import-area';
        const opcionSin = document.createElement('option');
        opcionSin.value = 'Sin clasificar';
        opcionSin.textContent = '— Sin clasificar —';
        select.appendChild(opcionSin);
        for (const area of AREAS_NOMBRES) {
            const opcion = document.createElement('option');
            opcion.value = area;
            opcion.textContent = area;
            if (area === tema.area) opcion.selected = true;
            select.appendChild(opcion);
        }
        select.addEventListener('change', () => {
            tema.area = select.value;
            actualizarResumenImportacion();
        });
        celdaArea.appendChild(select);

        const celdaConfianza = document.createElement('td');
        const nivel = nivelConfianza(tema.confianza);
        const badge = document.createElement('span');
        badge.className = 'badge-conf ' + nivel.clase;
        badge.textContent = nivel.etiqueta + ' (' + Math.round(tema.confianza * 100) + '%)';
        celdaConfianza.appendChild(badge);

        fila.appendChild(celdaCheck);
        fila.appendChild(celdaTexto);
        fila.appendChild(celdaArea);
        fila.appendChild(celdaConfianza);
        tbody.appendChild(fila);
    });

    tabla.appendChild(tbody);
    contenedor.appendChild(tabla);
    actualizarResumenImportacion();
}

function actualizarResumenImportacion() {
    const resumen = document.getElementById('import-resumen');
    if (!resumen) return;
    const incluidos = _temasImportados.filter(t => t.incluir);
    const sinArea = incluidos.filter(t => !t.area || t.area === 'Sin clasificar');
    resumen.textContent = incluidos.length + ' tema(s) seleccionado(s)' +
        (sinArea.length ? ' · ' + sinArea.length + ' sin área (se omitirán)' : '');
}

function aplicarImportacion() {
    const trim = document.getElementById('trimestre').value;
    if (!trim) return;
    const incluidos = _temasImportados.filter(t => t.incluir && t.area && t.area !== 'Sin clasificar');
    if (!incluidos.length) {
        mostrarAviso('No hay temas con área asignada para agregar.', 'error');
        return;
    }

    let agregados = 0;
    for (const tema of incluidos) {
        const area = nombreAreaEstandar(tema.area);
        if (!AREAS_META[area]) continue;
        if (registrarTemaManual(trim, area, tema.texto, 0, true)) agregados++;
    }

    guardarEstado();
    cargarContenidos();
    cancelarImportacion();
    mostrarAviso(agregados + ' tema(s) agregados a los contenidos personalizados.', 'ok');
    document.getElementById('contenidos-container').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarImportacion() {
    _temasImportados = [];
    const revision = document.getElementById('import-review');
    if (revision) revision.style.display = 'none';
    const estadoEl = document.getElementById('import-status');
    if (estadoEl) estadoEl.innerHTML = '';
    const input = document.getElementById('archivoPlan');
    if (input) input.value = '';
}
