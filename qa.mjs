/**
 * Comprobación rápida opcional para un arnés externo de Playwright.
 * La batería completa está en tests/e2e.cjs (`npm test`).
 */
export default async function run(page) {
  await page.selectOption('#trimestre', '1');
  await page.waitForSelector('#areas-checkboxes input[type="checkbox"]:not([id^="all-"])');
  await page.locator('#areas-checkboxes input[type="checkbox"]:not([id^="all-"])').first().check();
  await page.evaluate(() => generarPDC(false));
  await page.waitForSelector('#contenido-pdc table');

  const html = await page.locator('#contenido-pdc').innerHTML();
  const indice = html.indexOf('{contenido}');
  const problemas = [];
  if (html.includes('undefined')) problemas.push('Se detectó undefined');
  if (html.includes('[object Object]')) problemas.push('Se detectó [object Object]');
  if (indice !== -1) problemas.push('Quedó un marcador {contenido}');

  return {
    ok: problemas.length === 0,
    len: html.length,
    problemas,
    leakCtx: indice === -1 ? 'sin leak' : html.substring(Math.max(0, indice - 150), indice + 50)
  };
}
