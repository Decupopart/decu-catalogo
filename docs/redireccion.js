/* Los enlaces antiguos conservan ruta, producto, filtros y fragmento. */
function destinoDECU(anterior) {
  const origen = new URL(anterior);
  const prefijo = '/decu-catalogo';
  let ruta = origen.pathname;
  if (ruta === prefijo || ruta.startsWith(prefijo + '/')) ruta = ruta.slice(prefijo.length);
  const destino = new URL('https://decupopart.pages.dev/');
  destino.pathname = !ruta || ruta === '/index.html' ? '/' : ruta;
  destino.search = origen.search;
  destino.hash = origen.hash;
  return destino.href;
}
if (typeof module !== 'undefined' && module.exports) module.exports = destinoDECU;
if (typeof window !== 'undefined') {
  const destino = destinoDECU(window.location.href);
  const enlace = document.getElementById('destino');
  if (enlace) enlace.href = destino;
  window.location.replace(destino);
}
