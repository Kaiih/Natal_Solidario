#!/usr/bin/env python3
"""
Gera o mapa do trajeto da carreata (mapa/trajeto.js) com dados reais do OpenStreetMap:
bairros de Curitiba, ruas principais, rios e o caminho pelas ruas (calculado pelo OSRM).

Uso:
    python3 tools/gerar_mapa.py

Para mudar o trajeto, edite a lista PONTOS abaixo (na ordem em que a carreata passa)
e rode o script de novo. Precisa de internet. Depois, faça commit de mapa/trajeto.js
e dos .html (o script atualiza o ?v= dos links sozinho).

Dados © colaboradores do OpenStreetMap (ODbL) — https://www.openstreetmap.org/copyright
"""
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "mapa" / "trajeto.js"

# tipo: "saida"    = casinha com bandeira
#       "parada"   = alfinete vermelho numerado (vilas/comunidades)
#       "doces"    = caminho onde entregamos bastante (montinho de doces)
#       "passagem" = só caminho
# rotulo: lado do nome — "direita", "esquerda", "cima" ou "baixo"
PONTOS = [
    {"nome": "Capão Raso",                 "tipo": "saida",    "lat": -25.5046, "lon": -49.2985, "rotulo": "baixo"},
    {"nome": "Campo Alegre - CIC",         "tipo": "doces",    "lat": -25.4976, "lon": -49.3187, "rotulo": "cima"},
    {"nome": "Vila Nossa Senhora da Luz",  "tipo": "parada",   "lat": -25.5045, "lon": -49.3237, "rotulo": "direita"},
    {"nome": "Terminal do CIC",            "tipo": "passagem", "lat": -25.5116, "lon": -49.3247, "rotulo": "baixo"},
    {"nome": "Fazendinha",                 "tipo": "passagem", "lat": -25.4774, "lon": -49.3264, "rotulo": "direita"},
    {"nome": "R. Des. Cid Campelo",        "tipo": "doces",    "lat": -25.5014, "lon": -49.3379, "rotulo": "direita"},
    {"nome": "Vila Barigui",               "tipo": "parada",   "lat": -25.5134, "lon": -49.3324, "rotulo": "esquerda"},
    {"nome": "Av. Juscelino Kubitschek",   "tipo": "doces",    "lat": -25.4901, "lon": -49.3446, "rotulo": "direita"},
    {"nome": "Terminal do Caiuá",          "tipo": "passagem", "lat": -25.4839, "lon": -49.3500, "rotulo": "cima"},
    {"nome": "Sabará - CIC",               "tipo": "parada",   "lat": -25.5000, "lon": -49.3470, "rotulo": "esquerda"},
    {"nome": "Comunidade Corbélia",        "tipo": "parada",   "lat": -25.5064, "lon": -49.3558, "rotulo": "baixo"},
    {"nome": "Vila Verde",                 "tipo": "parada",   "lat": -25.5300, "lon": -49.3376, "rotulo": "direita"},
    {"nome": "Parque Industrial",          "tipo": "doces",    "lat": -25.5109, "lon": -49.3082, "rotulo": "baixo"},
    {"nome": "Vila Formosa (Novo Mundo)",  "tipo": "parada",   "lat": -25.4902, "lon": -49.3061, "rotulo": "cima"},
]

# Bairros desenhados no fundo (os que aparecem na região do trajeto)
BAIRROS = [
    "Cidade Industrial de Curitiba", "Capão Raso", "Novo Mundo", "Fazendinha", "Portão",
    "Pinheirinho", "Santa Quitéria", "Campo Comprido", "São Miguel", "Augusta", "Tatuquara",
    "Sítio Cercado", "Lindóia", "Fanny", "Guaíra", "Vila Izabel", "Seminário", "Mossunguê",
    "Campina do Siqueira", "Orleans", "Santo Inácio", "Riviera", "Caximba", "Campo de Santana",
    "Xaxim", "Hauer", "Água Verde",
]
# Nome curto e posição manual (lat, lon) para o rótulo de alguns bairros
BAIRRO_ROTULO = {
    "Cidade Industrial de Curitiba": ("CIC", -25.5205, -49.3505),
}

LARGURA = 900            # largura do desenho (unidades do SVG)
MARGEM_GRAUS = 0.0085    # folga em volta dos pontos

# Como desenhar o caminho entre os pontos:
#   "curvas" = uma linha suave e contínua passando por todos os pontos, na ordem (fica limpo, sem linhas emboladas)
#   "ruas"   = segue as ruas de verdade, calculado pelo OSRM (mais real, mas vai e volta pelas mesmas avenidas)
CAMINHO = "curvas"
USER_AGENT = "natal-solidario-mapa/1.0"
OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]


def baixar(url, dados=None, tentativas=4):
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, data=dados, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=120) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # servidor ocupado, sem internet etc.
            if i == tentativas - 1:
                raise
            espera = 3 * 2 ** i
            print(f"   … falhou ({e}); tentando de novo em {espera}s")
            time.sleep(espera)


def overpass(consulta):
    corpo = urllib.parse.urlencode({"data": consulta}).encode()
    ultimo = None
    for url in OVERPASS:
        try:
            return baixar(url, corpo, tentativas=2)
        except Exception as e:
            ultimo = e
            print(f"   … {url} indisponível, tentando outro servidor")
    raise SystemExit(f"Não consegui baixar as ruas do OpenStreetMap ({ultimo}). Tente de novo mais tarde.")


# ---------- projeção e simplificação ----------

def criar_projecao(lat_min, lat_max, lon_min, lon_max):
    fator = math.cos(math.radians((lat_min + lat_max) / 2))
    escala = LARGURA / ((lon_max - lon_min) * fator)
    altura = round((lat_max - lat_min) * escala)

    def proj(lon, lat):
        return ((lon - lon_min) * fator * escala, (lat_max - lat) * escala)
    return proj, altura


def simplificar(pts, tol):
    """Douglas-Peucker: tira pontos que não mudam o desenho (tol em unidades do SVG)."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    comp = math.hypot(dx, dy) or 1e-9
    maior, idx = -1, 0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / comp if comp > 1e-9 else math.hypot(x - x1, y - y1)
        if d > maior:
            maior, idx = d, i
    if maior <= tol:
        return [pts[0], pts[-1]]
    return simplificar(pts[: idx + 1], tol)[:-1] + simplificar(pts[idx:], tol)


def caminho(pts, fechar=False):
    if len(pts) < 2:
        return ""
    s = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    return s + ("Z" if fechar else "")


def curvas_ligando(pts):
    """Linha suave e contínua passando por todos os pontos, na ordem (Catmull-Rom centrípeta,
    convertida em curvas de Bézier). A versão "centrípeta" não faz laços nem bicos nos pontos."""
    def dist(a, b):
        return math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5 or 1e-6

    d = f"M{pts[0][0]:.1f},{pts[0][1]:.1f}"
    for i in range(len(pts) - 1):
        p0 = pts[i - 1] if i > 0 else pts[i]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[i + 2] if i + 2 < len(pts) else pts[i + 1]
        d1, d2, d3 = dist(p0, p1), dist(p1, p2), dist(p2, p3)
        if p0 == p1:   # começo: sem ponto anterior
            b1 = p1
        else:
            b1 = tuple((d1 * d1 * p2[k] - d2 * d2 * p0[k] + (2 * d1 * d1 + 3 * d1 * d2 + d2 * d2) * p1[k])
                       / (3 * d1 * (d1 + d2)) for k in (0, 1))
        if p3 == p2:   # fim: sem próximo ponto
            b2 = p2
        else:
            b2 = tuple((d3 * d3 * p1[k] - d2 * d2 * p3[k] + (2 * d3 * d3 + 3 * d3 * d2 + d2 * d2) * p2[k])
                       / (3 * d3 * (d3 + d2)) for k in (0, 1))
        d += f" C{b1[0]:.1f},{b1[1]:.1f} {b2[0]:.1f},{b2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}"
    return d


def dentro(pts, altura, folga=60):
    return any(-folga <= x <= LARGURA + folga and -folga <= y <= altura + folga for x, y in pts)


def area_centro(anel):
    """Centroide de um polígono (para o nome do bairro)."""
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(anel, anel[1:] + anel[:1]):
        f = x1 * y2 - x2 * y1
        a += f
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    if abs(a) < 1e-9:
        return anel[0]
    return cx / (3 * a), cy / (3 * a)


def main():
    lats = [p["lat"] for p in PONTOS]
    lons = [p["lon"] for p in PONTOS]
    lat_min, lat_max = min(lats) - MARGEM_GRAUS, max(lats) + MARGEM_GRAUS
    lon_min, lon_max = min(lons) - MARGEM_GRAUS, max(lons) + MARGEM_GRAUS
    proj, altura = criar_projecao(lat_min, lat_max, lon_min, lon_max)
    print(f"Desenho: {LARGURA} x {altura}")

    # 1) Trajeto (o OSRM dá a distância pelas ruas; no modo "ruas" também o desenho)
    print("1/3 Calculando o trajeto…")
    coords = ";".join(f"{p['lon']},{p['lat']}" for p in PONTOS)
    rota = baixar(f"https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson")
    if rota.get("code") != "Ok":
        raise SystemExit(f"OSRM não achou o trajeto: {rota.get('code')}")
    km = rota["routes"][0]["distance"] / 1000

    if CAMINHO == "ruas":
        linha = [proj(lon, lat) for lon, lat in rota["routes"][0]["geometry"]["coordinates"]]
        rota_d = caminho(simplificar(linha, 0.8))
        # Marcadores no ponto da rua mais próximo (assim ficam em cima do caminho)
        posicoes = [proj(*w["location"]) for w in rota["waypoints"]]
    else:
        posicoes = [proj(p["lon"], p["lat"]) for p in PONTOS]
        rota_d = curvas_ligando(posicoes)

    pontos = []
    for p, (x, y) in zip(PONTOS, posicoes):
        pontos.append({"nome": p["nome"], "tipo": p["tipo"], "x": round(x, 1), "y": round(y, 1), "rotulo": p["rotulo"]})

    # 2) Ruas principais e rios (Overpass)
    print("2/3 Baixando ruas e rios…")
    bbox = f"{lat_min - 0.01},{lon_min - 0.01},{lat_max + 0.01},{lon_max + 0.01}"
    base = overpass(f'[out:json][timeout:90];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]({bbox});'
                    f'way["waterway"="river"]({bbox}););out geom;')
    ruas = {"grande": [], "media": [], "pequena": []}
    rios = []
    for e in base["elements"]:
        pts = [proj(g["lon"], g["lat"]) for g in e.get("geometry", [])]
        if not dentro(pts, altura):
            continue
        d = caminho(simplificar(pts, 0.7))
        if not d:
            continue
        t = e["tags"]
        if t.get("waterway"):
            rios.append(d)
        elif t["highway"] in ("motorway", "trunk", "primary"):
            ruas["grande"].append(d)
        elif t["highway"] == "secondary":
            ruas["media"].append(d)
        else:
            ruas["pequena"].append(d)

    # 3) Bairros (Nominatim — um por vez, com pausa, como pedem as regras de uso)
    print("3/3 Baixando os bairros…")
    bairros = []
    for nome in BAIRROS:
        q = urllib.parse.urlencode({"q": f"{nome}, Curitiba, Paraná", "format": "json", "polygon_geojson": 1,
                                    "polygon_threshold": 0.0002, "limit": 1, "featuretype": "settlement"})
        r = baixar(f"https://nominatim.openstreetmap.org/search?{q}")
        time.sleep(1.1)
        if not r or r[0]["geojson"]["type"] not in ("Polygon", "MultiPolygon"):
            print(f"   (sem contorno para {nome})")
            continue
        g = r[0]["geojson"]
        poligonos = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        partes, maior = [], []
        for pol in poligonos:
            anel = [proj(lon, lat) for lon, lat in pol[0]]
            if len(anel) > len(maior):
                maior = anel
            partes.append(caminho(simplificar(anel, 0.8), fechar=True))
        if not dentro(maior, altura, folga=0):
            continue
        if nome in BAIRRO_ROTULO:
            curto, la, lo = BAIRRO_ROTULO[nome]
            cx, cy = proj(lo, la)
        else:
            curto = nome
            cx, cy = area_centro(maior)
        # Nome do bairro só se couber no desenho e não ficar em cima de um ponto do trajeto
        mostrar_nome = (80 <= cx <= LARGURA - 80 and 40 <= cy <= altura - 40
                        and all(math.hypot(cx - p["x"], cy - p["y"]) > 90 for p in pontos))
        bairros.append({"nome": curto, "d": " ".join(partes),
                        "x": round(cx, 1), "y": round(cy, 1), "rotulo": mostrar_nome})
        print(f"   {nome}")

    dados = {
        "largura": LARGURA, "altura": altura, "km": round(km, 1),
        "bairros": bairros, "rios": rios, "ruas": ruas,
        "rota": rota_d, "pontos": pontos,
    }
    SAIDA.parent.mkdir(exist_ok=True)
    SAIDA.write_text(
        "// Gerado por tools/gerar_mapa.py — não edite à mão (edite a lista PONTOS no script).\n"
        "// Dados © colaboradores do OpenStreetMap (ODbL).\n"
        f"window.MAPA_TRAJETO = {json.dumps(dados, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(f"✔ {SAIDA.relative_to(RAIZ)} ({SAIDA.stat().st_size // 1024} KB) — trajeto de {km:.1f} km")

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from versionar import versionar
    versionar()


if __name__ == "__main__":
    main()
