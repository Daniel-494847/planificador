// URL base del backend (Flask).
// - En local: vacío para usar proxy de Angular / servidor local.
// - En GitHub Pages u otro host estático: apunta al backend desplegado.
(function () {
  var host = (location.hostname || '').toLowerCase();
  var esLocal = host === 'localhost' || host === '127.0.0.1' || host === '';
  window.__PDC_API_BASE__ = esLocal ? '' : 'https://planificador-pdc-api.onrender.com';
})();

