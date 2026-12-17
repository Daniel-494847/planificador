// ===================== PERSISTENCIA LOCAL =====================
// Guarda el formulario, los temas manuales y las selecciones en localStorage.
// También permite exportar/importar un respaldo completo en JSON.

const ESTADO_KEY_BASE = 'pdc_estado_v2';
const ESTADO_VERSION = 2;

let estado = {
    version: ESTADO_VERSION,
    datos: {},
    manual: {},        // { "1": { "Matemática": [{ id, texto, semana }] } }
    seleccionados: {}, // { "1": { "Matemática": ["tema pat", ...] } }
    ia: null           // { activo, proveedor, urlBase, modelo, clave } (opcional)
};

let _guardadoPendiente = null;

function claveEstado() {
    const usuario = window.PDC_USER_ID || 'guest';
    return `${ESTADO_KEY_BASE}_${usuario}`;
}

function estadoVacio() {
    return { version: ESTADO_VERSION, datos: {}, manual: {}, seleccionados: {}, ia: null };
}

function clavePeligrosa(clave) {
    return clave === '__proto__' || clave === 'constructor' || clave === 'prototype';
}

function sanearDatos(datos) {
    const salida = {};
    if (!datos || typeof datos !== 'object') return salida;
    for (const id of CAMPOS_FORMULARIO) {
        if (typeof datos[id] === 'string') salida[id] = datos[id].slice(0, 5000);
    }
    return salida;
}

function sanearManual(manual) {
    const salida = {};
    if (!manual || typeof manual !== 'object') return salida;

    for (const [trim, areas] of Object.entries(manual)) {
        if (!['1', '2', '3'].includes(trim) || !areas || typeof areas !== 'object') continue;
        const areasLimpias = {};

        for (const [area, lista] of Object.entries(areas)) {
            if (clavePeligrosa(area) || !Array.isArray(lista)) continue;
            const temas = [];

            lista.slice(0, 500).forEach((tema, indice) => {
                if (!tema || typeof tema !== 'object' || typeof tema.texto !== 'string') return;
                const texto = tema.texto.trim().slice(0, 260);
                if (!texto) return;
                const semana = Number(tema.semana);
                temas.push({
                    id: typeof tema.id === 'string' && tema.id
                        ? tema.id.slice(0, 120)
                        : `recuperado-${trim}-${indice}`,
                    texto,
                    semana: Number.isInteger(semana) && semana >= 0 && semana <= 4 ? semana : 0
                });
            });

            if (temas.length) areasLimpias[area] = temas;
        }

        if (Object.keys(areasLimpias).length) salida[trim] = areasLimpias;
    }

    return salida;
}

function sanearSeleccionados(seleccionados) {
    const salida = {};
    if (!seleccionados || typeof seleccionados !== 'object') return salida;

    for (const [trim, areas] of Object.entries(seleccionados)) {
        if (!['1', '2', '3'].includes(trim) || !areas || typeof areas !== 'object') continue;
        const areasLimpias = {};

        for (const [area, lista] of Object.entries(areas)) {
            if (clavePeligrosa(area) || !Array.isArray(lista)) continue;
            const contenidos = lista
                .filter(valor => typeof valor === 'string' && valor.trim())
                .slice(0, 500)
                .map(valor => valor.trim().slice(0, 400));
            if (contenidos.length) areasLimpias[area] = contenidos;
        }

        if (Object.keys(areasLimpias).length) salida[trim] = areasLimpias;
    }

    return salida;
}

function sanearEstado(guardado) {
    if (!guardado || typeof guardado !== 'object') return estadoVacio();
    return {
        version: ESTADO_VERSION,
        datos: sanearDatos(guardado.datos),
        manual: sanearManual(guardado.manual),
        seleccionados: sanearSeleccionados(guardado.seleccionados),
        ia: typeof sanearIA === 'function' ? sanearIA(guardado.ia) : null
    };
}

async function cargarEstado() {
    const clave = claveEstado();
    try {
        let crudo = localStorage.getItem(clave);
        if (!crudo && window.PDC_USER_ID !== 'guest') {
            const legado = localStorage.getItem(ESTADO_KEY_BASE);
            if (legado) {
                localStorage.setItem(clave, legado);
                crudo = legado;
            }
        }
        if (crudo) {
            const guardado = JSON.parse(crudo);
            if (guardado && typeof guardado === 'object') estado = sanearEstado(guardado);
        }
    } catch (error) {
        console.warn('No se pudo cargar el estado guardado:', error);
    }

    if (window.PDC_USUARIO_ACTUAL && window.PDC_AUTH) {
        try {
            const datos = await window.PDC_AUTH.solicitud('/api/estado');
            if (datos.estado) estado = sanearEstado(datos.estado);
        } catch (error) {
            console.warn('No se pudo cargar el estado desde la cuenta:', error);
        }
    }
    return estado;
}

async function guardarEstado() {
    try {
        localStorage.setItem(claveEstado(), JSON.stringify(estado));
        marcarGuardado();
    } catch (error) {
        console.warn('No se pudo guardar el estado:', error);
    }

    if (window.PDC_USUARIO_ACTUAL && window.PDC_AUTH) {
        try {
            await window.PDC_AUTH.solicitud('/api/estado', {
                method: 'PUT',
                body: JSON.stringify({ estado })
            });
        } catch (error) {
            console.warn('No se pudo guardar el estado en la cuenta:', error);
        }
    }
}

function guardarEstadoDiferido() {
    if (_guardadoPendiente) clearTimeout(_guardadoPendiente);
    _guardadoPendiente = setTimeout(() => {
        capturarDatosFormulario();
        guardarEstado();
    }, 350);
}

function marcarGuardado() {
    const el = document.getElementById('estado-guardado');
    if (!el) return;
    el.textContent = 'Guardado ' + new Date().toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
    el.classList.add('visible');
    clearTimeout(marcarGuardado._t);
    marcarGuardado._t = setTimeout(() => el.classList.remove('visible'), 1800);
}

const CAMPOS_FORMULARIO = [
    'trimestre', 'adaptacion', 'mes', 'fechaIni', 'fechaFin', 'numeroPDC',
    'unidadEducativa', 'distrito', 'gestion', 'docente', 'curso', 'proyectoSP'
];

function capturarDatosFormulario() {
    for (const id of CAMPOS_FORMULARIO) {
        const el = document.getElementById(id);
        if (el) estado.datos[id] = el.value;
    }
    return estado.datos;
}

function aplicarDatosFormulario() {
    for (const [id, valor] of Object.entries(estado.datos || {})) {
        const el = document.getElementById(id);
        if (el && valor != null) el.value = valor;
    }
    if (typeof actualizarEncabezado === 'function') actualizarEncabezado();
}

function guardarSeleccionActual(trim, seleccionados) {
    if (!trim) return;
    const mapa = {};
    for (const [area, valores] of Object.entries(seleccionados || {})) {
        const limpios = (valores || []).filter(v => typeof v === 'string' && v.trim());
        if (limpios.length) mapa[area] = limpios;
    }
    estado.seleccionados[trim] = mapa;
    guardarEstado();
}

function obtenerSeleccionGuardada(trim) {
    return (estado.seleccionados && estado.seleccionados[trim]) || {};
}

function manualDe(trim, area) {
    if (!estado.manual[trim]) estado.manual[trim] = {};
    if (!Array.isArray(estado.manual[trim][area])) estado.manual[trim][area] = [];
    return estado.manual[trim][area];
}

function guardarTemasManuales(trim, area, lista) {
    if (!estado.manual[trim]) estado.manual[trim] = {};
    estado.manual[trim][area] = lista;
    guardarEstado();
}

async function inicializarPersistencia() {
    await cargarEstado();
    aplicarDatosFormulario();

    const form = document.querySelector('.form-card');
    if (form) {
        form.addEventListener('input', guardarEstadoDiferido);
        form.addEventListener('change', guardarEstadoDiferido);
    }

    const proyecto = document.getElementById('proyectoSP');
    if (proyecto) {
        proyecto.addEventListener('input', () => {
            capturarDatosFormulario();
            guardarEstadoDiferido();
        });
    }

    window.addEventListener('beforeunload', () => {
        capturarDatosFormulario();
        try { localStorage.setItem(claveEstado(), JSON.stringify(estado)); } catch (_) { /* sin espacio */ }
    });
}

function exportarProyecto() {
    capturarDatosFormulario();
    // La clave de la IA no se copia al respaldo por seguridad.
    const estadoExportar = {
        ...estado,
        ia: estado.ia ? { ...estado.ia, clave: '' } : estado.ia
    };
    const respaldo = {
        aplicacion: 'Generador de PDC',
        version: ESTADO_VERSION,
        exportado: new Date().toISOString(),
        estado: estadoExportar
    };
    const blob = new Blob([JSON.stringify(respaldo, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const fecha = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `respaldo_pdc_${fecha}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    mostrarAviso('Respaldo exportado correctamente (sin la clave de IA, por seguridad).', 'ok');
}

async function importarRespaldo(input) {
    const archivo = input && input.files && input.files[0];
    if (!archivo) return;
    try {
        const texto = await archivo.text();
        const data = JSON.parse(texto);
        const nuevo = data && data.estado ? data.estado : data;
        if (!nuevo || typeof nuevo !== 'object') throw new Error('El archivo no tiene un formato válido.');

        estado = sanearEstado(nuevo);
        await guardarEstado();
        aplicarDatosFormulario();

        const trim = document.getElementById('trimestre').value;
        if (trim) cargarContenidos();
        document.getElementById('resultado').style.display = 'none';
        mostrarAviso('Respaldo importado correctamente.', 'ok');
    } catch (error) {
        console.error(error);
        mostrarAviso('No se pudo importar el respaldo: ' + error.message, 'error');
    } finally {
        input.value = '';
    }
}

function mostrarAviso(mensaje, tipo = 'info', duracion = 4200) {
    let cont = document.getElementById('avisos');
    if (!cont) {
        cont = document.createElement('div');
        cont.id = 'avisos';
        cont.className = 'avisos';
        cont.setAttribute('role', 'status');
        cont.setAttribute('aria-live', 'polite');
        document.body.appendChild(cont);
    }
    const aviso = document.createElement('div');
    aviso.className = 'aviso aviso-' + tipo;
    aviso.textContent = mensaje;
    cont.appendChild(aviso);
    setTimeout(() => aviso.remove(), duracion);
}
