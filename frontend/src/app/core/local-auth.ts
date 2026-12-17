import type { Usuario } from './models';

export interface UsuarioLocal extends Usuario {
  password: string;
  activo: boolean;
  creado_en: string;
}

const KEY_USERS = 'pdc_local_users';
const KEY_SESSION = 'pdc_local_session';

function nowIso() { return new Date().toISOString(); }
function uid() { return Date.now() + Math.floor(Math.random() * 1000); }

function seed(): UsuarioLocal[] {
  return [
    { id: 1, nombre: 'Administrador', email: 'admin@pdc.local', password: 'admin1234', rol: 'administrador', activo: true, creado_en: nowIso() },
    { id: 2, nombre: 'PC Doctor Bermejo', email: 'pcdoctorbermejo@gmail.com', password: '10deabrilde1991', rol: 'administrador', activo: true, creado_en: nowIso() },
  ];
}

export function loadUsers(): UsuarioLocal[] {
  try {
    const raw = localStorage.getItem(KEY_USERS);
    if (!raw) { const s = seed(); saveUsers(s); return s; }
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length) return arr;
  } catch {}
  const s = seed(); saveUsers(s); return s;
}
export function saveUsers(users: UsuarioLocal[]) { localStorage.setItem(KEY_USERS, JSON.stringify(users)); }

export function getSessionUser(): Usuario | null {
  try {
    const id = localStorage.getItem(KEY_SESSION);
    if (!id) return null;
    const u = loadUsers().find(x => String(x.id) === String(id));
    if (!u || !u.activo) return null;
    return pub(u);
  } catch { return null; }
}
export function setSession(id: string | number | null) {
  if (id == null) localStorage.removeItem(KEY_SESSION); else localStorage.setItem(KEY_SESSION, String(id));
}
export function pub(u: UsuarioLocal): Usuario { return { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo }; }

export function localLogin(email: string, password: string): Usuario {
  const u = loadUsers().find(x => (x.email||'').toLowerCase() === email.toLowerCase());
  if (!u || u.password !== password) throw { error: { error: 'Correo o contraseña incorrectos.' } };
  if (!u.activo) throw { error: { error: 'Tu cuenta está deshabilitada. Contacta al administrador.' } };
  setSession(u.id); return pub(u);
}
export function localLogout() { setSession(null); }
export function localList() { return loadUsers().map(pub).map((u,i)=>({ ...u, creado_en: loadUsers()[i].creado_en })); }
export function localCreate(data: {nombre:string;email:string;password:string;rol:'docente'|'administrador'}) {
  const users = loadUsers();
  const email = data.email.toLowerCase();
  if (users.some(u => (u.email||'').toLowerCase() === email)) throw { error: { error: 'Ya existe una cuenta con ese correo.' } };
  if (!data.password || data.password.length < 8) throw { error: { error: 'La contraseña debe tener al menos 8 caracteres.' } };
  const u: UsuarioLocal = { id: uid(), nombre: data.nombre, email, password: data.password, rol: data.rol, activo: true, creado_en: nowIso() };
  users.push(u); saveUsers(users); return { ...pub(u), creado_en: u.creado_en };
}
export function localUpdate(id: string|number, data: any) {
  const users = loadUsers();
  const i = users.findIndex(u => String(u.id) === String(id));
  if (i < 0) throw { error: { error: 'La cuenta no existe.' } };
  const u = users[i];
  if (data.nombre) u.nombre = data.nombre;
  if (data.rol) u.rol = data.rol;
  if (typeof data.activo === 'boolean') u.activo = data.activo;
  if (data.password) { if (data.password.length < 8) throw { error: { error: 'La contraseña debe tener entre 8 y 128 caracteres.' } }; u.password = data.password; }
  users[i]=u; saveUsers(users); return { ...pub(u), creado_en: u.creado_en };
}
export function localDelete(id: string|number) {
  const users = loadUsers().filter(u => String(u.id) !== String(id));
  saveUsers(users);
}
export function useLocalAuth(): boolean {
  const w = window as any;
  // Si hay backend configurado, usar servidor.
  if ((w.__PDC_API_BASE__ || '').trim()) return false;
  // En desarrollo local (proxy/backend), usar servidor.
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return false;
  // En hosting estático (GitHub Pages, etc.) sin backend: modo local.
  return true;
}
