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

function responderJSON(res, datos) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(datos));
}

function leerCuerpo(req, alFinalizar) {
    let cuerpo = '';
    req.on('data', parte => { cuerpo += parte; });
    req.on('end', () => alFinalizar(cuerpo));
}

// Lista de usuarios que "guarda" el servidor simulado de la prueba.
const usuariosAdmin = [
    { id: 1, nombre: 'Prof. Prueba', email: 'prof@prueba.test', rol: 'admin', creado_en: '2026-01-01T00:00:00+00:00' }
];

function iniciarServidor() {
    return new Promise((resolve) => {
        const servidor = http.createServer((req, res) => {
            let ruta = decodeURIComponent((req.url || '/').split('?')[0]);
            if (ruta === '/') ruta = '/index.html';

            // --- Cuentas, sincronización y Gemini (simulados) ---
            if (ruta === '/api/admin/usuarios' && req.method === 'GET') {
                responderJSON(res, { usuarios: usuariosAdmin });
                return;
            }
            if (ruta === '/api/admin/usuarios' && req.method === 'POST') {
                leerCuerpo(req, cuerpo => {
                    let datos = {};
                    try { datos = JSON.parse(cuerpo || '{}'); } catch (_) { datos = {}; }
                    const usuario = {
                        id: usuariosAdmin.length + 1,
                        nombre: String(datos.nombre || ''),
                        email: String(datos.email || ''),
                        rol: datos.rol === 'admin' ? 'admin' : 'usuario',
                        creado_en: '2026-01-02T00:00:00+00:00'
                    };
                    usuariosAdmin.push(usuario);
                    responderJSON(res, { usuario });
                });
                return;
            }
            if (ruta.startsWith('/api/admin/usuarios/') && req.method === 'PUT') {
                leerCuerpo(req, cuerpo => {
                    let datos = {};
                    try { datos = JSON.parse(cuerpo || '{}'); } catch (_) { datos = {}; }
                    const id = Number(ruta.split('/').pop());
                    const usuario = usuariosAdmin.find(u => u.id === id) || { id, creado_en: '2026-01-01T00:00:00+00:00' };
                    if (datos.nombre) usuario.nombre = String(datos.nombre);
                    if (datos.rol) usuario.rol = datos.rol === 'admin' ? 'admin' : 'usuario';
                    responderJSON(res, { usuario });
                });
                return;
            }
            if (ruta.startsWith('/api/admin/usuarios/') && req.method === 'DELETE') {
                const id = Number(ruta.split('/').pop());
                const indice = usuariosAdmin.findIndex(u => u.id === id);
                if (indice >= 0) usuariosAdmin.splice(indice, 1);
                responderJSON(res, { ok: true });
                return;
            }
            if (ruta === '/auth/me') {
                responderJSON(res, {
                    usuario: { id: 1, nombre: 'Prof. Prueba', email: 'prof@prueba.test', rol: 'admin' }
                });
                return;
            }
            if (ruta === '/auth/config') {
                responderJSON(res, { google_client_id: '' });
                return;
            }
            if (ruta === '/auth/login' && req.method === 'POST') {
                leerCuerpo(req, cuerpo => {
                    let datos = {};
                    try { datos = JSON.parse(cuerpo || '{}'); } catch (_) { datos = {}; }
                    responderJSON(res, {
                        usuario: {
                            id: 1,
                            nombre: 'Prof. Prueba',
                            email: String(datos.email || 'prof@prueba.test'),
                            rol: 'admin'
                        }
                    });
                });
                return;
            }
            if (ruta === '/api/ia/conectar') {
                responderJSON(res, { proveedor: 'Gemini', modelo: 'gemini-2.5-flash', conectado: true });
                return;
            }
            if (ruta === '/api/ia/chat' && req.method === 'POST') {
                leerCuerpo(req, cuerpo => {
                    let datos = {};
                    try { datos = JSON.parse(cuerpo || '{}'); } catch (_) { datos = {}; }
                    const instruccion = String(datos.instruccion || '');
                    let respuesta = 'Respuesta de prueba de la IA.';
                    if (instruccion.includes('arreglo JSON')) {
                        let lista = [];
                        try { lista = JSON.parse(String(datos.mensaje || '[]')); } catch (_) { lista = []; }
                        respuesta = JSON.stringify(lista.map((item, i) => ({
                            i: item.i,
                            area: i === 0 ? 'Educación Musical' : 'Técnica Tecnológica'
                        })));
                    }
                    responderJSON(res, { respuesta, proveedor: 'Gemini' });
                });
                return;
            }
            if (ruta === '/api/estado') {
                if (req.method === 'PUT') {
                    leerCuerpo(req, () => responderJSON(res, { ok: true }));
                    return;
                }
                responderJSON(res, { estado: null });
                return;
            }

            // --- Proveedor propio compatible con OpenAI (modo avanzado) ---
            if (ruta === '/mock-ia/v1/chat/completions' && req.method === 'POST') {
                leerCuerpo(req, () => {
                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({
                        choices: [{ message: { content: 'Respuesta del proveedor personalizado.' } }]
                    }));
                });
                return;
            }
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
        if (msg.type() !== 'error') return;
        // Los fallos de red a propósito (modo sin conexión) no son errores de la app.
        if (/Failed to load resource|net::ERR_/i.test(msg.text())) return;
        erroresConsola.push('console: ' + msg.text());
    });
    pagina.on('pageerror', error => erroresConsola.push('pageerror: ' + error.message));

    try {
        await pagina.goto(`http://127.0.0.1:${puerto}/`, { waitUntil: 'networkidle' });
        afirmar((await pagina.title()).includes('Generador de PDC'), 'No carga el título');
        if (await pagina.locator('#auth-guest').isVisible()) await pagina.click('#auth-guest');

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
        if (await pagina.locator('#auth-guest').isVisible()) await pagina.click('#auth-guest');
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

        // Importación de la plantilla de temas por trimestre (.csv).
        await pagina.setInputFiles('#archivoPlan', path.join(FIXTURES, 'plantilla-temas-prueba.csv'));
        await pagina.click('button:has-text("Analizar y clasificar")');
        await pagina.waitForFunction(() => {
            const el = document.getElementById('import-status');
            return el && el.textContent.includes('Trimestres') && !el.querySelector('.spinner-inline');
        }, { timeout: 15000 });
        const filasPlantilla = await pagina.locator('#import-table-wrap tbody tr').count();
        afirmar(filasPlantilla === 2, 'La plantilla debería producir 2 temas (las filas EJEMPLO se omiten)');
        afirmar(await pagina.locator('#import-table-wrap select.import-trimestre').count() === 2, 'Falta la columna Trimestre en la revisión');
        afirmar((await pagina.locator('#import-status').textContent()).includes('Trimestres: 2, 3'), 'No detectó los trimestres de la plantilla');

        await pagina.click('button:has-text("Agregar temas seleccionados")');
        await pagina.waitForTimeout(600);
        afirmar(await pagina.inputValue('#unidadEducativa') === 'UE Plantilla Prueba', 'No aplicó la unidad educativa de la plantilla');
        afirmar(await pagina.inputValue('#distrito') === 'Distrito Plantilla', 'No aplicó el distrito de la plantilla');
        afirmar(await pagina.inputValue('#gestion') === '2028', 'No aplicó la gestión de la plantilla');
        afirmar(await pagina.inputValue('#docente') === 'Prof. Plantilla', 'No aplicó el maestro(a) de la plantilla');
        afirmar(await pagina.inputValue('#curso') === 'Sexto C', 'No combinó curso y paralelo de la plantilla');
        afirmar(await pagina.inputValue('#proyectoSP') === 'Proyecto de prueba', 'No aplicó el proyecto socio-productivo');
        afirmar(await pagina.inputValue('#trimestre') === '2', 'No saltó al primer trimestre importado');
        afirmar(await pagina.locator('#areas-checkboxes .manual-chip').count() === 1, 'El trimestre 2 debería tener 1 tema importado');

        await pagina.selectOption('#trimestre', '3');
        await pagina.waitForTimeout(300);
        afirmar(await pagina.locator('#areas-checkboxes .manual-chip').count() === 1, 'El trimestre 3 debería tener 1 tema importado');
        await pagina.selectOption('#trimestre', '1');
        await pagina.waitForTimeout(300);
        afirmar(await pagina.locator('#areas-checkboxes .manual-chip').count() === 6, 'El trimestre 1 debería conservar sus 6 temas');

        // Revisión local de ortografía.
        await pagina.fill('#texto-revision-pdc', 'El el estudiante a sido evaluado. , bien');
        await pagina.click('button:has-text("Revisar texto")');
        const revision = await pagina.locator('#resultado-revision-pdc').textContent();
        afirmar(revision.includes('Palabra repetida'), 'No detecta palabra repetida');
        afirmar(revision.includes('a sido') && revision.includes('ha sido'), 'No detecta "a sido"');

        // ===== Asistente IA: Gemini con la cuenta (sin clave) =====
        const estadoInicio = await pagina.locator('#ia-estado').textContent();
        afirmar(/Gemini conectado/i.test(estadoInicio), 'No conectó Gemini automáticamente con la sesión: ' + estadoInicio);

        await pagina.fill('#iaTextoEntrada', 'El el estudiante a sido evaluado.');
        await pagina.click('#iaConsultar');
        await pagina.waitForFunction(() => {
            const el = document.getElementById('iaResultado');
            return el && el.style.display !== 'none' && el.value.includes('Respuesta de prueba');
        }, { timeout: 15000 });

        // La IA sugiere las áreas de los temas de la plantilla importada.
        await pagina.setInputFiles('#archivoPlan', path.join(FIXTURES, 'plantilla-temas-prueba.csv'));
        await pagina.click('button:has-text("Analizar y clasificar")');
        await pagina.waitForFunction(() => {
            const el = document.getElementById('import-status');
            return el && el.textContent.includes('Trimestres') && !el.querySelector('.spinner-inline');
        }, { timeout: 15000 });
        await pagina.click('#sugerirAreasIA');
        await pagina.waitForFunction(() => {
            const celdas = Array.from(document.querySelectorAll('#import-table-wrap select.import-area'));
            return celdas.length === 2
                && celdas[0].value === 'Educación Musical'
                && celdas[1].value === 'Técnica Tecnológica';
        }, { timeout: 15000 });

        // Sin conexión: la IA avisa y el resto de la app sigue funcionando.
        await contexto.setOffline(true);
        await pagina.click('#iaConsultar');
        await pagina.waitForFunction(
            () => /conexión|contactar/i.test(document.getElementById('ia-estado').textContent),
            { timeout: 5000 }
        );
        await contexto.setOffline(false);

        // ===== Panel del administrador: añadir credenciales =====
        afirmar(await pagina.locator('#admin-abrir').isVisible(), 'No aparece el botón de administrador');
        await pagina.click('#admin-abrir');
        await pagina.waitForSelector('#admin-overlay', { state: 'visible' });
        await pagina.fill('#admin-nombre', 'Profe Nuevo');
        await pagina.fill('#admin-email', 'nuevo@escuela.bo');
        await pagina.fill('#admin-password', 'clave12345');
        await pagina.click('#admin-form button[type="submit"]');
        await pagina.waitForFunction(() => {
            const filas = Array.from(document.querySelectorAll('#admin-lista tr'));
            return filas.length === 2 && filas.some(fila => fila.textContent.includes('nuevo@escuela.bo'));
        }, { timeout: 5000 });
        await pagina.click('#admin-cerrar');
        await pagina.waitForSelector('#admin-overlay', { state: 'detached' });

        // Sin sesión: pide iniciar sesión en lugar de pedir una clave.
        await pagina.evaluate(() => {
            window.PDC_USUARIO_ACTUAL = null;
            window.dispatchEvent(new CustomEvent('pdc-auth-ready'));
        });
        await pagina.waitForFunction(
            () => /Inicia sesión/.test(document.getElementById('ia-estado').textContent),
            { timeout: 5000 }
        );

        // ===== Modo avanzado: proveedor propio compatible con OpenAI =====
        await pagina.click('summary:has-text("Configuración de la IA")');
        await pagina.selectOption('#iaProveedor', 'personalizado');
        await pagina.fill('#iaUrlBase', `http://127.0.0.1:${puerto}/mock-ia/v1`);
        await pagina.fill('#iaModelo', 'modelo-mock');
        await pagina.fill('#iaClave', 'clave-de-prueba');
        await pagina.fill('#iaTextoEntrada', 'Texto para el proveedor personalizado.');
        await pagina.click('#iaConsultar');
        await pagina.waitForFunction(() => {
            const el = document.getElementById('iaResultado');
            return el && el.value.includes('Respuesta del proveedor personalizado');
        }, { timeout: 15000 });

        // ===== Iniciar sesión con correo y contraseña =====
        // Firebase no está habilitado en el mock de pruebas, así que el
        // formulario debe volver a la cuenta del servidor.
        await pagina.evaluate(() => {
            const barra = document.getElementById('auth-user-bar');
            if (barra) barra.remove();
            window.PDC_AUTH.mostrarLogin();
        });
        await pagina.waitForSelector('#auth-overlay', { state: 'visible' });
        await pagina.fill('#auth-email', 'prof@prueba.test');
        await pagina.fill('#auth-password', 'clave12345');
        await pagina.click('#auth-submit');
        await pagina.waitForSelector('#auth-overlay', { state: 'detached' });
        afirmar(await pagina.locator('#auth-user-bar').isVisible(), 'No inició sesión con correo y contraseña');
        afirmar(await pagina.locator('#admin-abrir').isVisible(), 'La sesión iniciada no conserva el rol administrador');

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
