// Next · registro do service worker (modo offline)
// Fora do HTML para permitir a política de segurança CSP.
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js');
}
