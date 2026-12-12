/**
 * Pruebas de extremo a extremo del Generador de PDC.
 *
 * Uso:
 *   npm install
 *   npm test
 *
 * Usa Google Chrome o Microsoft Edge instalado en el equipo (playwright-core
 * no descarga navegadores). También puedes indicar otro Chrome con la variable
 * PLAYWRIGHT_CHROMIUM_EXECUTABLE.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { chromium } = require('playwright-core');

const RAIZ = path.resolve(__dirname, '..');
const FIXTURES = path.join(__dirname, 'fixtures');

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf'
};

function iniciarServidor() {
    return new Promise((resolve) => {
        const servidor = http.createServer((req, res) => {
            let ruta = decodeURIComponent((req.url || '/').split('?')[0]);
            if (ruta === '/') ruta = '/index.html';
            const archivo = path.resolve(RAIZ, '.' + ruta);
            if (!archivo.startsWith(RAIZ)) {
                res.writeHead(403);
                res.end('Prohibido');
                return;
            }
            fs.readFile(archivo, (error, datos) => {
                if (error) {
                    res.writeHead(404);
                    res.end('No encontrado');
                    return;
                }
                res.writeHead(200, {
                    'Content-Type': MIME[path.extname(archivo).toLowerCase()] || 'application/octet-stream',
                    'Cache-Control': 'no-cache'
                });
                res.end(datos);
            });
        });
        servidor.listen(0, '127.0.0.1', () => resolve(servidor));
    });
}

function buscarNavegador() {
    const candidatos = [
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser'
    ].filter(Boolean);
    return candidatos.find(c => fs.existsSync(c));
}

function afirmar(condicion, mensaje) {
    if (!condicion) throw new Error('FALLO: ' + mensaje);
}

(async () => {
    const servidor = await iniciarServidor();
    const puerto = servidor.address().port;
    const ejecutable = buscarNavegador();
    const navegador = await chromium.launch({
        headless: true,
        ...(ejecutable ? { executablePath: ejecutable } : {})
    });

    const contexto = await navegador.newContext({
        acceptDownloads: true,
        serviceWorkers: 'block'
    });
    const pagina = await contexto.newPage();
    const erroresConsola = [];
    pagina.on('console', msg => {
        if (msg.type() === 'error') erroresConsola.push('console: ' + msg.text());
    });
    pagina.on('pageerror', error => erroresConsola.push('pageerror: ' + error.message));

    try {
        await pagina.goto(`http://127.0.0.1:${puerto}/`, { waitUntil: 'networkidle' });
        afirmar((await pagina.title()).includes('Generador de PDC'), 'No carga el título');

        await pagina.selectOption('#trimestre', '1');
        await pagina.waitForSelector('#areas-checkboxes .area-box');
        afirmar(await pagina.locator('#areas-checkboxes .area-box').count() === 9, 'No se renderizaron las 9 áreas');

        const temasEncabezado = await pagina.evaluate(() => extraerTemasDeTexto([
            'ÁREA DE SABERES Y CONOCIMIENTOS: MATEMÁTICA',
            'Área: Matemática',
            'Contenidos: Múltiplos y divisores de números naturales',
            'Proyecto de vida',
            'Área de figuras geométricas',
            'Eje articulador: Prevención de la violencia',
            'Objetivo: Resolver problemas',
            'Semana 1',
            'La fotosíntesis de las plantas'
        ].join('\n')));
        afirmar(temasEncabezado.includes('Proyecto de vida'), 'Se perdió el tema Proyecto de vida');
        afirmar(temasEncabezado.includes('Área de figuras geométricas'), 'Se perdió un tema que empieza con Área');
        afirmar(temasEncabezado.includes('Múltiplos y divisores de números naturales'), 'No se extrajo el contenido después de Contenidos:');
        afirmar(!temasEncabezado.some(tema => /SABERES|Eje articulador|Objetivo:|Semana 1/i.test(tema)), 'Se importaron encabezados del plan');

        const primerArea = pagina.locator('#areas-checkboxes .area-box').first();
        await pagina.locator('.cont-ComunicacionyLenguajes').first().check();
        await primerArea.locator('.manual-input-row input').fill('Tema de prueba <b>X</b>');
        await primerArea.locator('.manual-input-row button').click();
        afirmar(await pagina.locator('.manual-chip').count() === 1, 'No se agregó el tema manual');

        await pagina.fill('#unidadEducativa', 'UE Prueba');
        await pagina.fill('#distrito', 'Distrito Test');
        await pagina.fill('#gestion', '2027');
        await pagina.fill('#curso', 'Sexto A');
        await pagina.fill('#docente', 'Prof. Prueba');
        await pagina.fill('#proyectoSP', 'Proyecto <especial> & "comillas"');

        await pagina.click('button:has-text("Generar PDC")');
        await pagina.waitForSelector('#contenido-pdc table');
        const html = await pagina.locator('#contenido-pdc').innerHTML();

        afirmar(html.includes('PLAN DE DESARROLLO CURRICULAR'), 'Falta el título del PDC');
        afirmar(html.includes('Comunicación y Lenguajes'), 'Falta el área seleccionada');
        afirmar(html.includes('Tema de prueba'), 'Falta el tema manual en el documento');
        afirmar(!html.includes('<b>X</b>') && html.includes('&lt;b&gt;X&lt;/b&gt;'), 'No se escapó el HTML del tema manual');
        afirmar(html.includes('UE Prueba') && html.includes('Distrito Test') && html.includes('Gestión 2027'), 'Los datos editables no llegaron al documento');
        afirmar(!html.includes('UE UE'), 'La unidad educativa se duplicó en el pie de página');
        afirmar((await pagina.locator('#header-unidad').textContent()) === 'UE Prueba', 'El encabezado duplicó el nombre de la unidad educativa');
        afirmar(html.includes('Proyecto &lt;especial&gt; &amp;') && html.includes('comillas'), 'El proyecto socio-productivo no llegó al pie');
        afirmar(!html.includes('undefined') && !html.includes('[object Object]'), 'Hay valores undefined/[object Object]');
        afirmar(!html.includes('{contenido}'), 'Quedó un marcador {contenido} sin reemplazar');

        const fuente = await pagina.locator('#contenido-pdc').evaluate(el => {
            const estilo = getComputedStyle(el);
            return { familia: estilo.fontFamily, tamano: estilo.fontSize };
        });
        afirmar(fuente.familia.includes('Arial'), 'La vista previa no usa Arial');
        afirmar(fuente.tamano === '14.6667px', 'La vista previa no usa 11pt');

        const [descarga] = await Promise.all([
            pagina.waitForEvent('download'),
            pagina.click('button:has-text("Descargar Word")')
        ]);
        const rutaDocx = path.join(os.tmpdir(), 'pdc-e2e.docx');
        await descarga.saveAs(rutaDocx);
        const bytes = fs.readFileSync(rutaDocx);
        afirmar(bytes.slice(0, 2).toString() === 'PK', 'El archivo descargado no es un ZIP/DOCX');
        afirmar(bytes.includes(Buffer.from('word/document.xml')), 'El DOCX no contiene document.xml');
        afirmar(bytes.includes(Buffer.from('word/chunk.html')), 'El DOCX no contiene el HTML');
        afirmar(bytes.includes(Buffer.from('Arial')), 'El DOCX no conserva Arial');
        afirmar(bytes.includes(Buffer.from('altChunk')), 'El DOCX no incluye el contenido alternativo');

        // Persistencia en localStorage.
        await pagina.reload({ waitUntil: 'networkidle' });
        await pagina.waitForTimeout(400);
        afirmar(await pagina.inputValue('#unidadEducativa') === 'UE Prueba', 'No se restauró la unidad educativa');
        afirmar(await pagina.inputValue('#trimestre') === '1', 'No se restauró el trimestre');
        afirmar(await pagina.locator('.manual-chip').count() === 1, 'No se restauró el tema manual');

        // Importación de .docx.
        await pagina.setInputFiles('#archivoPlan', path.join(FIXTURES, 'plan-anual-prueba.docx'));
        await pagina.click('button:has-text("Analizar y clasificar")');
        await pagina.waitForSelector('#import-review', { state: 'visible', timeout: 15000 });
        const filasDocx = await pagina.locator('#import-table-wrap tbody tr').count();
        const areasDocx = await pagina.locator('#import-table-wrap select').evaluateAll(els => els.map(e => e.value));
        afirmar(filasDocx === 5, 'El .docx de prueba debería producir 5 temas');
        afirmar(areasDocx.includes('Matemática'), 'No clasificó Matemática en el .docx');
        afirmar(areasDocx.includes('Comunicación y Lenguajes'), 'No clasificó Comunicación en el .docx');
        afirmar(areasDocx.includes('Ciencias Naturales'), 'No clasificó Ciencias Naturales en el .docx');
        afirmar(areasDocx.includes('Educación Física y Deportes'), 'No clasificó Educación Física en el .docx');

        await pagina.click('button:has-text("Agregar temas seleccionados")');
        await pagina.waitForTimeout(600);
        afirmar(await pagina.locator('.manual-chip').count() === 6, 'No se agregaron los temas importados');

        // Importación de .pdf (pdf.js local).
        await pagina.setInputFiles('#archivoPlan', path.join(FIXTURES, 'plan-anual-prueba.pdf'));
        await pagina.click('button:has-text("Analizar y clasificar")');
        await pagina.waitForFunction(() => {
            const el = document.getElementById('import-status');
            return el && el.textContent.includes('Se encontraron') && !el.querySelector('.spinner-inline');
        }, { timeout: 25000 });
        const filasPdf = await pagina.locator('#import-table-wrap tbody tr').count();
        const areasPdf = await pagina.locator('#import-table-wrap select').evaluateAll(els => els.map(e => e.value));
        afirmar(filasPdf === 3, 'El PDF de prueba debería producir 3 temas');
        afirmar(areasPdf.includes('Ciencias Naturales') && areasPdf.includes('Matemática'), 'Clasificación del PDF incorrecta');

        // Revisión local de ortografía.
        await pagina.fill('#texto-revision-pdc', 'El el estudiante a sido evaluado. , bien');
        await pagina.click('button:has-text("Revisar texto")');
        const revision = await pagina.locator('#resultado-revision-pdc').textContent();
        afirmar(revision.includes('Palabra repetida'), 'No detecta palabra repetida');
        afirmar(revision.includes('a sido') && revision.includes('ha sido'), 'No detecta "a sido"');

        afirmar(erroresConsola.length === 0, 'Errores en consola: ' + erroresConsola.join(' | '));
        console.log('OK: todas las pruebas E2E pasaron.');
    } finally {
        await navegador.close();
        servidor.close();
    }
})().catch(error => {
    console.error(error.message);
    process.exit(1);
});
