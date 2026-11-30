'use strict';
/* =====================================================================
   CANDADO "SOLO STOCK" para la API de Tienda Nube  (FAIL-CLOSED)
   ---------------------------------------------------------------------
   POLITICA (decision del dueno, 2026-11-30): el sistema SOLO puede tocar
   el STOCK y la VISIBILIDAD de la tienda. NUNCA el precio (ni nombre, ni
   descripcion, ni nada mas). Se decidio asi despues de que una carga manual
   dejara ~140 productos con precios mal (÷10 / ÷100). Los precios se manejan
   a mano desde el panel de Tienda Nube, variante por variante, JAMAS por
   import masivo de CSV.

   Este modulo es el candado: TODA escritura a la tienda tiene que pasar por
   `revisarCuerpoStockOnly` ANTES de salir a la red. Es FAIL-CLOSED: por
   defecto BLOQUEA cualquier escritura, y solo deja pasar DOS formas exactas:
     1) PUT  .../products/<id>/variants/<id>   con cuerpo ⊆ {stock, stock_management}
     2) PUT  .../products/<id>                 con cuerpo ⊆ {published}
   Cualquier otra cosa (otro metodo, otro endpoint —price_lists, discounts,
   graphql, products-bulk, products.json, webhooks, crear producto—, otro
   campo, o un valor con tipo raro) TIRA y no se escribe nada.

   Funciona tanto si se le pasa la URL completa (lo hacen empujar-stock.js y
   auto-ocultar-stock.js) como si se le pasa solo el path (lo hace
   actualizar-stock.py via la copia en solo_stock.py). Las lecturas (GET/HEAD)
   y los dos endpoints no-catalogo conocidos (token OAuth y la RPC de Supabase)
   pasan sin tocarse.

   Es "fail-closed" tambien ante si mismo: si este archivo falta, el script que
   lo requiere se cae y no escribe. Mejor no escribir que escribir mal.

   La MISMA spec vive en solo_stock.py (Python). El autotest de los dos corre
   la MISMA tabla de casos: solo-stock.fixtures.json. Si cambias uno, corre
   `node solo-stock.js` Y `python solo_stock.py`: si divergen, fallan.
   ===================================================================== */

const fs = require('fs');
const path = require('path');

const PERMITIDOS_VARIANTE = new Set(['stock', 'stock_management']);
const PERMITIDOS_PRODUCTO = new Set(['published']);

// Endpoints no-catalogo que SI pueden pasar (por si algun dia se rutean por aca).
const NO_CATALOGO_OK = [/\/apps\/authorize\/token/i, /\/rest\/v1\/rpc\//i];

const RE_VARIANTE = /\/products\/\d+\/variants\/\d+\/?$/;
const RE_PRODUCTO = /\/products\/\d+\/?$/;

function esEscritura(method) { return /^(PUT|POST|PATCH|DELETE)$/i.test(String(method || '')); }

// Saca el pathname (sin querystring) tanto de una URL completa como de un path pelado.
function pathDe(u) {
  const s = String(u || '');
  const m = s.match(/^[a-z]+:\/\/[^/]+(\/[^?#]*)/i); // esquema://host/path
  if (m) return m[1];
  const q = s.indexOf('?');
  return q >= 0 ? s.slice(0, q) : s;
}

function cuerpoLegitimo(permitidos, body) {
  if (body === null || body === undefined || typeof body !== 'object' || Array.isArray(body)) return false;
  for (const k of Object.keys(body)) {
    if (!permitidos.has(k)) return false;                 // campo fuera del allowlist (incluye price, PRICE, name, ...)
    const v = body[k];
    if (k === 'stock' && !(Number.isInteger(v) && v >= 0)) return false;   // stock = entero >= 0
    if (k === 'stock_management' && typeof v !== 'boolean') return false;  // booleano
    if (k === 'published' && typeof v !== 'boolean') return false;         // booleano
  }
  return true;
}

/**
 * FAIL-CLOSED. Lanza un Error si la escritura no es EXACTAMENTE stock/visibilidad.
 * No devuelve nada si esta OK.
 */
function revisarCuerpoStockOnly(method, url, body) {
  if (!esEscritura(method)) return;                  // GET/HEAD: solo lee, libre
  const p = pathDe(url);
  if (NO_CATALOGO_OK.some((re) => re.test(p))) return; // token OAuth / RPC Supabase: no es el catalogo

  // A partir de aca: ESCRITURA a la tienda. Fail-closed: bloquear salvo las 2 formas canonicas.
  const detalle = method + ' ' + p;
  if (String(method).toUpperCase() !== 'PUT') {
    throw new Error('CANDADO solo-stock: solo se permite PUT sobre la tienda (no ' + method + '). BLOQUEADO: ' + detalle);
  }
  const pl = p.toLowerCase(); // tolerante a mayusculas (/PRODUCTS)
  if (RE_VARIANTE.test(pl)) {
    if (!cuerpoLegitimo(PERMITIDOS_VARIANTE, body)) {
      throw new Error('CANDADO solo-stock: a una variante solo se le escribe {stock, stock_management} (stock entero>=0, management booleano). BLOQUEADO: ' + detalle + ' ' + JSON.stringify(body));
    }
    return;
  }
  if (RE_PRODUCTO.test(pl)) {
    if (!cuerpoLegitimo(PERMITIDOS_PRODUCTO, body)) {
      throw new Error('CANDADO solo-stock: a un producto solo se le escribe {published: boolean}. BLOQUEADO: ' + detalle + ' ' + JSON.stringify(body));
    }
    return;
  }
  throw new Error('CANDADO solo-stock: endpoint no permitido (solo PUT a /products/<id> o .../variants/<id>). BLOQUEADO: ' + detalle);
}

module.exports = { revisarCuerpoStockOnly };

// --- Autotest: `node solo-stock.js` corre la tabla compartida de casos ---
if (require.main === module) {
  const casos = JSON.parse(fs.readFileSync(path.join(__dirname, 'solo-stock.fixtures.json'), 'utf8'));
  let fallos = 0;
  for (const c of casos) {
    let bloqueo = false;
    try { revisarCuerpoStockOnly(c.method, c.url, c.body); } catch (e) { bloqueo = true; }
    const ok = (c.esperado === 'bloquea') === bloqueo;
    if (!ok) { fallos++; console.error('  FALLA [' + c.esperado + '] ' + (c.nota || (c.method + ' ' + c.url))); }
    else console.log('  OK  [' + (bloqueo ? 'bloquea' : 'pasa ') + '] ' + (c.nota || (c.method + ' ' + c.url)));
  }
  console.log(fallos ? '\nAUTOTEST JS: ' + fallos + ' fallo(s) sobre ' + casos.length + ' casos.' : '\nAUTOTEST JS: ' + casos.length + ' casos, todo OK.');
  process.exit(fallos ? 1 : 0);
}
