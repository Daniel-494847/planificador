// Utilidades compartidas del planificador.

export function escaparHTML(texto: unknown): string {
  return String(texto == null ? '' : texto).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c
  );
}

export function slugArea(area: string): string {
  return String(area)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '');
}

export function nombreUnidadLargo(unidad: string): string {
  const texto = String(unidad || '').trim();
  return /^(unidad educativa|u\.?e\.?)(\s|$)/i.test(texto) ? texto : 'Unidad Educativa ' + texto;
}

export function nombreUnidadCorto(unidad: string): string {
  const texto = String(unidad || '').trim();
  if (/^unidad educativa\s+/i.test(texto)) return 'UE ' + texto.replace(/^unidad educativa\s+/i, '');
  if (/^u\.?e\.?\s+/i.test(texto)) return 'UE ' + texto.replace(/^u\.?e\.?\s+/i, '');
  return 'UE ' + texto;
}

export function nombreGestion(gestion: string): string {
  const texto = String(gestion || '').trim();
  return /^gesti[oó]n\b/i.test(texto) ? texto : 'Gestión ' + texto;
}
