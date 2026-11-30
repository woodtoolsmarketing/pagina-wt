# Actualizar stock de Tienda Nube desde un Excel

Herramienta para cargar/actualizar el **stock** de los productos de Tienda Nube a
partir de una planilla, y **publicar** automáticamente los que queden con stock > 0.

> ## ⚠️ POLÍTICA: solo STOCK, nunca PRECIO
> Este sistema **solo** toca **stock** y **visibilidad**. **Nunca** el precio.
> Los precios se cargan **a mano desde el panel de Tienda Nube**, variante por
> variante — **jamás** por import masivo de CSV (así se metieron precios mal,
> ÷10 / ÷100, en noviembre de 2026).
>
> - El único CSV válido para stock es **`tiendanube-productos.csv`** (columna *Precio* **vacía**).
> - Los archivos **`*.NO-IMPORTAR.txt`** tienen precios inventados: **no se importan nunca**.
> - El candado de código (`solo-stock.js` + `solo_stock.py`) **bloquea** cualquier escritura
>   de precio por la API (corré `node solo-stock.js` y `python solo_stock.py` para verlo).
> - **Pero el candado NO puede frenar un import manual desde el panel.** Si importás un CSV,
>   que **nunca** lleve la columna *Precio* con datos (ni dejes que Tienda Nube la interprete
>   como "poner en 0").

## Cómo se usa (flujo recomendado)

1. **`1-generar-plantilla.cmd`** → crea `stock-plantilla.xlsx` con TODOS los productos
   (columna SKU + nombre + stock actual). *Opcional*: podés usar tu propio Excel en vez de esto.
2. Abrí la planilla y completá la columna **Stock** con las cantidades reales
   (dejá en 0 los que no tenés). Guardá.
3. **`2-simular.cmd`** → muestra qué cambiaría, **sin escribir nada**. Revisá que esté bien.
4. **`3-aplicar.cmd`** → aplica: actualiza el stock en la tienda y **publica los que queden con stock > 0**.

> Podés **arrastrar tu propio Excel/CSV** encima de `2-simular.cmd` o `3-aplicar.cmd`
> en vez de usar la plantilla.

## Qué columnas necesita el archivo

Solo dos (detecta el nombre solo, sin importar acentos/mayúsculas):

- **SKU** → acepta: `SKU`, `Código`, `Cod`, `Modelo`, `Referencia`, `Identificador`.
- **Stock** → acepta: `Stock`, `Cantidad`, `Existencias`, `Stock Actual`, `Disponible`, `Unidades`.

El resto de las columnas se ignoran. El match con la tienda es **por SKU**
(los SKU que no existan en la tienda se listan aparte, no rompen nada).

## Opciones (línea de comando)

```
py -3 actualizar-stock.py "archivo.xlsx"                      simulación
py -3 actualizar-stock.py "archivo.xlsx" --aplicar            aplica (stock + publica con stock>0)
py -3 actualizar-stock.py "archivo.xlsx" --aplicar --sin-publicar        solo stock, no publica
py -3 actualizar-stock.py "archivo.xlsx" --aplicar --ocultar-sin-stock   además oculta los que quedan en 0
py -3 actualizar-stock.py --plantilla                        regenera stock-plantilla.xlsx
```

## Notas

- **Sin `--aplicar` nunca escribe nada** (simulación). Es la forma segura de revisar.
- Publica solo los que quedan con **stock > 0**; a los demás no los toca (salvo `--ocultar-sin-stock`).
- Usa la API de Tienda Nube con el token de `api-config.json` (ya configurado).
- Ojo con la **moneda**: los precios de la tienda están en USD. Antes de publicar en masa,
  conviene confirmar que se muestran bien a los clientes.
