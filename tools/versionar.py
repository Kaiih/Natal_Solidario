#!/usr/bin/env python3
"""
Evita que o navegador dos visitantes use versões antigas (cache) de
style.css, script.js, fotos/<ano>.js e mapa/trajeto.js depois de uma atualização.

Ele coloca um "?v=<código>" no fim de cada link desses arquivos nas páginas,
por exemplo script.js?v=3fa9c1d2. O código muda sempre que o arquivo muda,
então o navegador entende que é um arquivo novo e baixa de novo.

    python3 tools/versionar.py

Rode antes de commitar sempre que mexer em style.css ou script.js.
(O publicar_fotos.py já roda isso sozinho no final.)
"""

import hashlib
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
LINK = re.compile(r'((?:href|src)=")((?:style\.css|script\.js|fotos/\d{4}\.js|mapa/trajeto\.js))(?:\?v=[0-9a-f]*)?(")')


def codigo(arquivo):
    caminho = RAIZ / arquivo
    if not caminho.exists():
        return None
    return hashlib.sha1(caminho.read_bytes()).hexdigest()[:8]


def versionar():
    alteradas = []
    for pagina in sorted(RAIZ.glob("*.html")):
        texto = pagina.read_text(encoding="utf-8")

        def trocar(m):
            v = codigo(m.group(2))
            return f"{m.group(1)}{m.group(2)}?v={v}{m.group(3)}" if v else m.group(0)

        novo = LINK.sub(trocar, texto)
        if novo != texto:
            pagina.write_text(novo, encoding="utf-8")
            alteradas.append(pagina.name)
    return alteradas


if __name__ == "__main__":
    alteradas = versionar()
    print("✔ Versões atualizadas em: " + ", ".join(alteradas) if alteradas else "✔ Tudo já estava atualizado.")
