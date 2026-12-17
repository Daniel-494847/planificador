export function getApiBase(): string {
  const w = window as any;
  const base = (w.__PDC_API_BASE__ || localStorage.getItem('pdc_api_base') || '').toString().trim();
  return base.replace(/\/+$/, '');
}

export function withApiBase(url: string): string {
  if (!url.startsWith('/')) return url;
  const base = getApiBase();
  return base ? base + url : url;
}
