// ===================== CUENTAS Y SESIONES =====================

(function () {
    const API_BASE = window.PDC_API_BASE || (
        ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '5000'
            ? 'http://127.0.0.1:5001'
            : ''
    );

    async function solicitud(ruta, opciones = {}) {
        const respuesta = await fetch(API_BASE + ruta, {
            ...opciones,
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
                ...(opciones.headers || {})
            }
        });
        let datos = {};
        try {
            datos = await respuesta.json();
        } catch (_) {
            datos = {};
        }
        if (!respuesta.ok) {
            throw new Error(datos.error || 'No se pudo conectar con el servidor de cuentas.');
        }
        return datos;
    }

    function crearInterfaz() {
        const overlay = document.createElement('div');
        overlay.id = 'auth-overlay';
        overlay.className = 'auth-overlay';
        overlay.innerHTML = `
            <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-titulo">
                <h2 id="auth-titulo">Inicia sesión</h2>
                <p class="auth-ayuda">Tu cuenta guarda el PDC por usuario y permite usarla en el servidor web o local.</p>
                <div class="auth-tabs">
                    <button type="button" data-auth-tab="login" class="active">Iniciar sesión</button>
                    <button type="button" data-auth-tab="register">Crear cuenta</button>
                </div>
                <form id="auth-form">
                    <div id="auth-nombre-grupo" class="auth-field" hidden>
                        <label for="auth-nombre">Nombre</label>
                        <input id="auth-nombre" type="text" maxlength="80" autocomplete="name">
                    </div>
                    <div class="auth-field">
                        <label for="auth-email">Correo electrónico</label>
                        <input id="auth-email" type="email" maxlength="254" autocomplete="email" required>
                    </div>
                    <div class="auth-field">
                        <label for="auth-password">Contraseña</label>
                        <input id="auth-password" type="password" minlength="8" maxlength="128" autocomplete="current-password" required>
                    </div>
                    <p id="auth-error" class="auth-error" role="alert"></p>
                    <button id="auth-submit" class="btn btn-primary" type="submit">Iniciar sesión</button>
                </form>
                <div id="auth-google" class="auth-google"></div>
                <button id="auth-guest" type="button" class="auth-guest" hidden>Continuar sin cuenta en este navegador</button>
            </div>
        `;
        document.body.appendChild(overlay);
        return overlay;
    }

    function configurarInterfaz(overlay) {
        let modo = 'login';
        const titulo = overlay.querySelector('#auth-titulo');
        const nombreGrupo = overlay.querySelector('#auth-nombre-grupo');
        const nombre = overlay.querySelector('#auth-nombre');
        const email = overlay.querySelector('#auth-email');
        const password = overlay.querySelector('#auth-password');
        const error = overlay.querySelector('#auth-error');
        const submit = overlay.querySelector('#auth-submit');
        const guest = overlay.querySelector('#auth-guest');
        configurarGoogle(overlay);

        overlay.querySelectorAll('[data-auth-tab]').forEach(tab => {
            tab.addEventListener('click', () => {
                modo = tab.dataset.authTab;
                overlay.querySelectorAll('[data-auth-tab]').forEach(item => item.classList.toggle('active', item === tab));
                nombreGrupo.hidden = modo !== 'register';
                nombre.required = modo === 'register';
                password.autocomplete = modo === 'register' ? 'new-password' : 'current-password';
                titulo.textContent = modo === 'register' ? 'Crear cuenta' : 'Inicia sesión';
                submit.textContent = modo === 'register' ? 'Crear cuenta' : 'Iniciar sesión';
                error.textContent = '';
            });
        });

        overlay.querySelector('#auth-form').addEventListener('submit', async evento => {
            evento.preventDefault();
            error.textContent = '';
            submit.disabled = true;
            submit.textContent = 'Conectando...';
            try {
                const datos = await entrarCorreo(email.value, password.value, modo, nombre.value);
                establecerUsuario(datos.usuario);
                overlay.remove();
            } catch (err) {
                error.textContent = err.message;
            } finally {
                submit.disabled = false;
                submit.textContent = modo === 'register' ? 'Crear cuenta' : 'Iniciar sesión';
            }
        });

        guest.addEventListener('click', () => {
            establecerUsuario(null);
            overlay.remove();
        });
    }

    // Firebase Auth: se monta una sola vez y se comparte entre el botón
    // de Google y el formulario de correo y contraseña.
    let authFirebase = null;

    async function obtenerAuthFirebase() {
        if (authFirebase) return authFirebase;
        const config = await solicitud('/auth/config');
        if (!config.firebase) return null;
        const firebaseApp = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
        const firebaseAuth = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js');
        let app = null;
        try {
            app = firebaseApp.getApp('planificador');
        } catch (_) {
            app = firebaseApp.initializeApp(config.firebase, 'planificador');
        }
        authFirebase = { auth: firebaseAuth.getAuth(app), modulos: firebaseAuth };
        return authFirebase;
    }

    // Intenta iniciar (o crear) la cuenta en Firebase Auth. Devuelve la
    // sesión del servidor o null si Firebase no atendió (proveedor de
    // correo desactivado, cuenta solo en el servidor, sin conexión...).
    async function entrarCorreoFirebase(correo, clave, modo, nombre) {
        try {
            const ctx = await obtenerAuthFirebase();
            if (!ctx) return null;
            const resultado = modo === 'register'
                ? await ctx.modulos.createUserWithEmailAndPassword(ctx.auth, correo, clave)
                : await ctx.modulos.signInWithEmailAndPassword(ctx.auth, correo, clave);
            const credential = await resultado.user.getIdToken();
            const cuerpo = { credential };
            if (modo === 'register' && nombre) cuerpo.nombre = nombre;
            return await solicitud('/auth/firebase', {
                method: 'POST',
                body: JSON.stringify(cuerpo)
            });
        } catch (err) {
            console.info('Correo por Firebase no atendió; se usa la cuenta del servidor.', err && err.code);
            return null;
        }
    }

    // Primero Firebase Auth y, si no responde, la cuenta del servidor
    // (las que añade el administrador en su panel).
    async function entrarCorreo(correo, clave, modo, nombre) {
        const porFirebase = await entrarCorreoFirebase(correo, clave, modo, nombre);
        if (porFirebase && porFirebase.usuario) return porFirebase;
        const ruta = modo === 'register' ? '/auth/register' : '/auth/login';
        const payload = { email: correo, password: clave };
        if (modo === 'register') payload.nombre = nombre;
        return solicitud(ruta, {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    }

    async function configurarGoogle(overlay) {
        const contenedor = overlay.querySelector('#auth-google');
        try {
            const ctx = await obtenerAuthFirebase();
            if (!ctx) {
                contenedor.hidden = true;
                return;
            }

            const provider = new ctx.modulos.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });

            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'auth-google-button';
            boton.textContent = 'Continuar con Google';
            boton.addEventListener('click', async () => {
                try {
                    boton.disabled = true;
                    const resultado = await ctx.modulos.signInWithPopup(ctx.auth, provider);
                    const credential = await resultado.user.getIdToken();
                    const datos = await solicitud('/auth/firebase', {
                        method: 'POST',
                        body: JSON.stringify({ credential })
                    });
                    establecerUsuario(datos.usuario);
                    overlay.remove();
                } catch (error) {
                    overlay.querySelector('#auth-error').textContent = error.message;
                } finally {
                    boton.disabled = false;
                }
            });
            contenedor.appendChild(boton);
        } catch (error) {
            contenedor.hidden = true;
            console.warn('Google no está disponible:', error);
        }
    }

    function establecerUsuario(usuario) {
        window.PDC_USUARIO_ACTUAL = usuario;
        window.PDC_USER_ID = usuario ? String(usuario.id) : 'guest';
        mostrarUsuario(usuario);
        window.dispatchEvent(new CustomEvent('pdc-auth-ready', { detail: usuario }));
    }

    function mostrarUsuario(usuario) {
        const anterior = document.getElementById('auth-user-bar');
        if (anterior) anterior.remove();
        if (!usuario) return;

        const barra = document.createElement('div');
        barra.id = 'auth-user-bar';
        barra.className = 'auth-user-bar';
        barra.innerHTML = `
            <span>Sesión: <strong>${escapeHTML(usuario.nombre)}</strong></span>
            <button type="button" class="auth-logout">Cerrar sesión</button>
        `;
        barra.querySelector('.auth-logout').addEventListener('click', cerrarSesion);
        document.querySelector('.header').appendChild(barra);
    }

    function escapeHTML(texto) {
        return String(texto).replace(/[&<>"']/g, caracter => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[caracter]);
    }

    function mostrarLogin() {
        const overlay = crearInterfaz();
        configurarInterfaz(overlay);
        overlay.querySelector('#auth-guest').hidden = false;
        return overlay;
    }

    async function inicializarAutenticacion() {
        try {
            const datos = await solicitud('/auth/me');
            establecerUsuario(datos.usuario);
            return datos.usuario;
        } catch (_) {
            mostrarLogin();
            return new Promise(resolve => {
                window.addEventListener('pdc-auth-ready', evento => resolve(evento.detail), { once: true });
            });
        }
    }

    async function cerrarSesion() {
        await solicitud('/auth/logout', { method: 'POST', body: '{}' });
        window.location.reload();
    }

    window.PDC_AUTH = {
        apiBase: API_BASE,
        solicitud,
        inicializar: inicializarAutenticacion,
        mostrarLogin,
        cerrarSesion
    };
})();
