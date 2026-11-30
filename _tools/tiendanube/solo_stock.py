# -*- coding: utf-8 -*-
"""
CANDADO "SOLO STOCK" para la API de Tienda Nube (FAIL-CLOSED) - copia Python.

Misma spec que solo-stock.js (ver ese archivo para el detalle de la politica).
El sistema SOLO puede tocar stock/visibilidad de la tienda, NUNCA precio.
Fail-closed: por defecto BLOQUEA toda escritura; solo deja pasar
  - PUT .../products/<id>/variants/<id>  con cuerpo subset de {stock, stock_management}
  - PUT .../products/<id>                con cuerpo subset de {published}
Cualquier otra cosa levanta RuntimeError y no se escribe nada.

Los dos autotests (este y el de solo-stock.js) corren la MISMA tabla:
solo-stock.fixtures.json. Si cambias uno, corre los dos; si divergen, fallan.

Uso del autotest:  python solo_stock.py
"""
import json
import os
import re

_PERMITIDOS_VARIANTE = {"stock", "stock_management"}
_PERMITIDOS_PRODUCTO = {"published"}
_NO_CATALOGO_OK = [re.compile(r"/apps/authorize/token", re.I), re.compile(r"/rest/v1/rpc/", re.I)]
_RE_VARIANTE = re.compile(r"/products/\d+/variants/\d+/?$")
_RE_PRODUCTO = re.compile(r"/products/\d+/?$")


def _path_de(u):
    s = str(u or "")
    m = re.match(r"^[a-z]+://[^/]+(/[^?#]*)", s, re.I)  # esquema://host/path
    if m:
        return m.group(1)
    return s.split("?", 1)[0]


def _cuerpo_legitimo(permitidos, body):
    if not isinstance(body, dict):
        return False
    for k, v in body.items():
        if k not in permitidos:
            return False
        if k == "stock" and not (isinstance(v, int) and not isinstance(v, bool) and v >= 0):
            return False
        if k == "stock_management" and not isinstance(v, bool):
            return False
        if k == "published" and not isinstance(v, bool):
            return False
    return True


def revisar_cuerpo_stock_only(method, url, body):
    """FAIL-CLOSED. Levanta RuntimeError si la escritura no es stock/visibilidad."""
    if str(method).upper() not in ("PUT", "POST", "PATCH", "DELETE"):
        return  # GET/HEAD: solo lee
    p = _path_de(url)
    if any(rx.search(p) for rx in _NO_CATALOGO_OK):
        return  # token OAuth / RPC Supabase: no es el catalogo
    detalle = "%s %s" % (method, p)
    if str(method).upper() != "PUT":
        raise RuntimeError("CANDADO solo-stock: solo se permite PUT sobre la tienda (no %s). BLOQUEADO: %s" % (method, detalle))
    pl = p.lower()  # tolerante a mayusculas
    if _RE_VARIANTE.search(pl):
        if not _cuerpo_legitimo(_PERMITIDOS_VARIANTE, body):
            raise RuntimeError("CANDADO solo-stock: a una variante solo {stock, stock_management}. BLOQUEADO: %s %s" % (detalle, json.dumps(body)))
        return
    if _RE_PRODUCTO.search(pl):
        if not _cuerpo_legitimo(_PERMITIDOS_PRODUCTO, body):
            raise RuntimeError("CANDADO solo-stock: a un producto solo {published: bool}. BLOQUEADO: %s %s" % (detalle, json.dumps(body)))
        return
    raise RuntimeError("CANDADO solo-stock: endpoint no permitido (solo PUT a /products/<id> o .../variants/<id>). BLOQUEADO: %s" % detalle)


if __name__ == "__main__":
    import sys
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    casos = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "solo-stock.fixtures.json"), encoding="utf-8"))
    fallos = 0
    for c in casos:
        bloqueo = False
        try:
            revisar_cuerpo_stock_only(c["method"], c["url"], c.get("body"))
        except RuntimeError:
            bloqueo = True
        ok = (c["esperado"] == "bloquea") == bloqueo
        etiqueta = c.get("nota") or ("%s %s" % (c["method"], c["url"]))
        if not ok:
            fallos += 1
            print("  FALLA [%s] %s" % (c["esperado"], etiqueta))
        else:
            print("  OK  [%s] %s" % ("bloquea" if bloqueo else "pasa ", etiqueta))
    print(("\nAUTOTEST PY: %d fallo(s) sobre %d casos." % (fallos, len(casos))) if fallos else ("\nAUTOTEST PY: %d casos, todo OK." % len(casos)))
    sys.exit(1 if fallos else 0)
