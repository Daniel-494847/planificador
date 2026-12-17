// ===================== PANEL DEL ADMINISTRADOR =====================
// La cuenta con rol "admin" puede añadir credenciales (nombre, correo y
// contraseña), cambiar contraseñas, cambiar el rol y eliminar usuarios.
// Requiere el backend (backend/app.py) en marcha; sin backend, el botón
// no aparece y la aplicación sigue funcionando igual.

(function () {
    let overlay = null;

    function esAdmin() {
        const usuario = window.PDC_USUARIO_ACTUAL;
        return !!(usuario && (usuario.rol === 'admin' || usuario.rol === 'administrador'));
    }

    function agregarBoton() {
        if (!esAdmin()) return;
        const barra = document.getElementById('auth-user-bar');
        if (!barra || document.getElementById('admin-abrir')) return;

        const boton = document.createElement('button');
        boton.type = 'button';
        boton.id = 'admin-abrir';
        boton.className = 'auth-admin';
        boton.textContent = 'Administrador';
        boton.addEventListener('click', abrirPanel);
        barra.appendChild(boton);
    }

    function crearOverlay() {
        const capa = document.createElement('div');
        capa.id = 'admin-overlay';
        capa.className = 'admin-overlay';
        capa.innerHTML = `
            <div class="admin-card" role="dialog" aria-modal="true" aria-labelledby="admin-titulo">
                <div class="admin-cabecera">
                    <h2 id="admin-titulo">Administración de cuentas</h2>
                    <button type="button" class="admin-cerrar" id="admin-cerrar" aria-label="Cerrar">×</button>
                </div>

                <form id="admin-form" class="admin-form">
                    <h3>Añadir usuario</h3>
                    <div class="admin-campos">
                        <label for="admin-nombre">Nombre</label>
                        <input id="admin-nombre" type="text" maxlength="80" autocomplete="off" required>
                        <label for="admin-email">Correo electrónico</label>
                        <input id="admin-email" type="email" maxlength="254" autocomplete="off" required>
                        <label for="admin-password">Contraseña</label>
                        <input id="admin-password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required>
                        <label for="admin-rol">Rol</label>
                        <select id="admin-rol">
                            <option value="docente">Docente</option>
                            <option value="administrador">Administrador</option>
                        </select>
                    </div>
                    <p id="admin-error" class="auth-error" role="alert"></p>
                    <button class="btn btn-primary" type="submit">Añadir usuario</button>
                </form>

                <h3>Usuarios (<span id="admin-total">0</span>)</h3>
                <div class="admin-tabla-wrap">
                    <table class="admin-tabla">
                        <thead>
                            <tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Acciones</th></tr>
                        </thead>
                        <tbody id="admin-lista"></tbody>
                    </table>
                </div>
                <p id="admin-aviso" class="admin-aviso" role="status" aria-live="polite"></p>
            </div>
        `;
        document.body.appendChild(capa);

        capa.querySelector('#admin-cerrar').addEventListener('click', cerrarPanel);
        capa.querySelector('#admin-form').addEventListener('submit', crearUsuario);
        capa.addEventListener('click', evento => {
            if (evento.target === capa) cerrarPanel();
        });
        document.addEventListener('keydown', cerrarConEscape);
        return capa;
    }

    function cerrarConEscape(evento) {
        if (evento.key === 'Escape') cerrarPanel();
    }

    function abrirPanel() {
        if (!overlay) overlay = crearOverlay();
        overlay.style.display = 'flex';
        recargar();
    }

    function cerrarPanel() {
        if (!overlay) return;
        overlay.remove();
        overlay = null;
        document.removeEventListener('keydown', cerrarConEscape);
    }

    function aviso(texto, tipo) {
        const el = document.getElementById('admin-aviso');
        if (!el) return;
        el.textContent = texto || '';
        el.className = 'admin-aviso' +
            (tipo === 'error' ? ' admin-error' : tipo === 'ok' ? ' admin-ok' : '');
    }

    async function recargar() {
        aviso('');
        const cuerpo = document.getElementById('admin-lista');
        if (!cuerpo) return;
        try {
            const datos = await window.PDC_AUTH.solicitud('/api/admin/usuarios');
            pintarLista(datos.usuarios || []);
        } catch (error) {
            cuerpo.innerHTML = '';
            aviso(error.message, 'error');
        }
    }

    function pintarLista(usuarios) {
        const cuerpo = document.getElementById('admin-lista');
        const total = document.getElementById('admin-total');
        cuerpo.innerHTML = '';
        if (total) total.textContent = String(usuarios.length);

        for (const usuario of usuarios) {
            const fila = document.createElement('tr');

            const celdaNombre = document.createElement('td');
            celdaNombre.textContent = usuario.nombre;

            const celdaEmail = document.createElement('td');
            celdaEmail.textContent = usuario.email;

            const celdaRol = document.createElement('td');
            celdaRol.textContent = (usuario.rol === 'admin' || usuario.rol === 'administrador') ? 'Administrador' : 'Docente';

            const celdaAcciones = document.createElement('td');
            celdaAcciones.className = 'admin-acciones';
            celdaAcciones.appendChild(botonAccion('Contraseña', () => cambiarContrasena(usuario)));
            celdaAcciones.appendChild(botonAccion(
                usuario.rol === 'admin' ? 'Hacer usuario' : 'Hacer admin',
                () => cambiarRol(usuario, usuario.rol === 'admin' ? 'usuario' : 'admin')
            ));
            celdaAcciones.appendChild(botonAccion('Eliminar', () => eliminar(usuario), 'admin-peligro'));

            fila.append(celdaNombre, celdaEmail, celdaRol, celdaAcciones);
            cuerpo.appendChild(fila);
        }
    }

    function botonAccion(texto, alPulsar, clase) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'admin-accion' + (clase ? ' ' + clase : '');
        boton.textContent = texto;
        boton.addEventListener('click', alPulsar);
        return boton;
    }

    async function crearUsuario(evento) {
        evento.preventDefault();
        const error = document.getElementById('admin-error');
        error.textContent = '';

        const payload = {
            nombre: document.getElementById('admin-nombre').value.trim(),
            email: document.getElementById('admin-email').value.trim(),
            password: document.getElementById('admin-password').value,
            rol: document.getElementById('admin-rol').value
        };
        const boton = document.querySelector('#admin-form button[type="submit"]');
        boton.disabled = true;

        try {
            await window.PDC_AUTH.solicitud('/api/admin/usuarios', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            document.getElementById('admin-form').reset();
            aviso('Usuario añadido correctamente: ' + payload.email, 'ok');
            await recargar();
        } catch (e) {
            error.textContent = e.message;
        } finally {
            boton.disabled = false;
        }
    }

    async function cambiarContrasena(usuario) {
        const nueva = window.prompt(
            'Nueva contraseña para ' + usuario.email + ' (mínimo 8 caracteres):'
        );
        if (!nueva) return;
        try {
            await window.PDC_AUTH.solicitud('/api/admin/usuarios/' + usuario.id, {
                method: 'PUT',
                body: JSON.stringify({ password: nueva })
            });
            aviso('Contraseña actualizada de ' + usuario.email, 'ok');
        } catch (error) {
            aviso(error.message, 'error');
        }
    }

    async function cambiarRol(usuario, rol) {
        try {
            await window.PDC_AUTH.solicitud('/api/admin/usuarios/' + usuario.id, {
                method: 'PUT',
                body: JSON.stringify({ rol })
            });
            aviso('Rol actualizado de ' + usuario.email, 'ok');
            await recargar();
        } catch (error) {
            aviso(error.message, 'error');
        }
    }

    async function eliminar(usuario) {
        if (!window.confirm('¿Eliminar la cuenta de ' + usuario.email + '?')) return;
        try {
            await window.PDC_AUTH.solicitud('/api/admin/usuarios/' + usuario.id, {
                method: 'DELETE'
            });
            aviso('Cuenta eliminada: ' + usuario.email, 'ok');
            await recargar();
        } catch (error) {
            aviso(error.message, 'error');
        }
    }

    window.addEventListener('pdc-auth-ready', agregarBoton);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', agregarBoton);
    } else {
        agregarBoton();
    }

    window.PDC_ADMIN = { abrir: abrirPanel, refrescar: agregarBoton };
})();
