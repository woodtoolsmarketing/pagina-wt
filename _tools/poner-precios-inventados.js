/* =====================================================================
   DESACTIVADO Y VACIADO (2026-11-30)
   ---------------------------------------------------------------------
   Esta herramienta inventaba precios y los escribia en un CSV
   (tiendanube-productos-con-precios.csv) para poder ver la tienda
   funcionando ANTES de abrirla. La tienda ya esta abierta con precios
   reales. Generar precios inventados hoy es justo el peligro que hubo que
   sacar: asi se metieron precios mal (÷10 / ÷100) por un import de CSV.

   Por decision del dueno, el sistema NO corrige precios: SOLO stock. Los
   precios se cargan a mano desde el panel de Tienda Nube, variante por
   variante, JAMAS por import masivo de CSV.

   El generador se VACIO a proposito (no alcanza con un exit removible): no
   hay nada que reactivar. El codigo original queda en el historial de git.
   Ver tiendanube/solo-stock.js (candado de la API) y tiendanube/stock.md.
   ===================================================================== */
'use strict';
console.error('poner-precios-inventados.js esta DESACTIVADO y VACIADO: el sistema no edita precios (solo stock).');
console.error('Los precios se cargan a mano en el panel de Tienda Nube. Ver tiendanube/solo-stock.js.');
process.exit(1);
