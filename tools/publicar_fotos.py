#!/usr/bin/env python3
"""
Prepara as fotos e vídeos de um ano para a galeria do site.

    python3 tools/publicar_fotos.py 2025
    python3 tools/publicar_fotos.py 2025 --origem ~/Fotos/natal-2025
    python3 tools/publicar_fotos.py 2025 --enviar

O que ele faz:
  1. Lê as fotos/vídeos originais (por padrão em img/<ano>/).
  2. Gera duas versões de cada foto, sem dados de GPS/EXIF:
       midia/<ano>/thumb/<nome>.jpg  -> miniatura da grade (até 800 px)
       midia/<ano>/web/<nome>.jpg    -> versão do lightbox (até 1920 px)
     Vídeos (se o ffmpeg estiver instalado) viram MP4 leve + imagem de capa:
       midia/<ano>/videos/<nome>.mp4 e midia/<ano>/videos/<nome>.jpg
  3. Escreve fotos/<ano>.js, a lista que a página do ano usa para montar a galeria.
  4. Com --enviar, sincroniza midia/<ano>/ com o R2 via rclone.

Fotos repetidas (mesmo conteúdo) são ignoradas. Rodar de novo só processa
o que é novo ou mudou. Se uma foto for apagada da origem, ela some da galeria
e, com --enviar, também do R2.

Requisitos: Python 3 com Pillow (pip install Pillow).
Opcionais: ffmpeg (vídeos) e rclone (envio ao R2).
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow não encontrado. Instale com: pip install Pillow")

RAIZ = Path(__file__).resolve().parent.parent
EXT_FOTO = {".jpg", ".jpeg", ".png", ".webp"}
EXT_VIDEO = {".mp4", ".mov", ".m4v", ".3gp", ".avi", ".mkv"}
THUMB_MAX = 800
WEB_MAX = 1920
QUALIDADE_THUMB = 75
QUALIDADE_WEB = 82
QUALIDADE_ALTA = 92  # para fotos que já chegam pequenas/comprimidas
REMOTE_PADRAO = "r2:natal-solidario"


def slug(nome):
    nome = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode()
    nome = re.sub(r"[^a-zA-Z0-9]+", "-", nome).strip("-").lower()
    return nome or "arquivo"


def hash_arquivo(caminho):
    h = hashlib.sha1()
    with open(caminho, "rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def data_foto(caminho):
    """Data em que a foto foi tirada (EXIF), para ordenar a galeria."""
    try:
        with Image.open(caminho) as img:
            exif = img.getexif()
            data = exif.get_ifd(0x8769).get(36867) or exif.get(306)
            if data:
                return str(data)
    except Exception:
        pass
    return ""


def atualizado(saida, origem):
    return saida.exists() and saida.stat().st_mtime >= origem.stat().st_mtime


def salvar_versao(img, destino, tamanho, qualidade):
    copia = img.copy()
    copia.thumbnail((tamanho, tamanho), Image.LANCZOS)
    destino.parent.mkdir(parents=True, exist_ok=True)
    # Salvar sem exif=... descarta os metadados (GPS, aparelho etc.).
    copia.save(destino, "JPEG", quality=qualidade, optimize=True, progressive=True)
    return copia.size


def processar_foto(args):
    origem, nome, pasta_ano = args
    thumb = pasta_ano / "thumb" / f"{nome}.jpg"
    web = pasta_ano / "web" / f"{nome}.jpg"
    try:
        if atualizado(thumb, origem) and atualizado(web, origem):
            with Image.open(thumb) as t:
                return {"nome": nome, "tamanho": t.size, "novo": False}
        with Image.open(origem) as img:
            ja_pequena = max(img.size) <= WEB_MAX
            if ja_pequena and img.format == "JPEG" and not img.getexif() and "icc_profile" not in img.info:
                # Já está no tamanho de web e sem metadados (ex.: WhatsApp):
                # copia como está, sem comprimir de novo e perder qualidade.
                web.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(origem, web)
                img = img.convert("RGB")
            else:
                img.draft("RGB", (WEB_MAX, WEB_MAX))  # acelera JPEGs grandes
                img = ImageOps.exif_transpose(img).convert("RGB")
                # Foto já pequena: regrava em qualidade alta só para tirar os metadados.
                salvar_versao(img, web, WEB_MAX, QUALIDADE_ALTA if ja_pequena else QUALIDADE_WEB)
            tamanho = salvar_versao(img, thumb, THUMB_MAX, QUALIDADE_THUMB)
        return {"nome": nome, "tamanho": tamanho, "novo": True}
    except Exception as erro:
        return {"nome": nome, "erro": f"{origem.name}: {erro}"}


def processar_video(origem, nome, pasta_ano):
    pasta = pasta_ano / "videos"
    mp4 = pasta / f"{nome}.mp4"
    capa = pasta / f"{nome}.jpg"
    if atualizado(mp4, origem) and atualizado(capa, origem):
        return {"nome": nome, "novo": False}
    pasta.mkdir(parents=True, exist_ok=True)
    base = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(origem)]
    try:
        subprocess.run(base + [
            "-vf", "scale='min(1280,iw)':-2", "-c:v", "libx264", "-crf", "28",
            "-preset", "medium", "-c:a", "aac", "-b:a", "96k",
            "-map_metadata", "-1", "-movflags", "+faststart", str(mp4),
        ], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1", "-i", str(origem),
                        "-frames:v", "1", "-vf", "scale='min(800,iw)':-2", str(capa)], check=True)
    except subprocess.CalledProcessError as erro:
        return {"nome": nome, "erro": f"{origem.name}: ffmpeg falhou ({erro})"}
    return {"nome": nome, "novo": True}


def main():
    p = argparse.ArgumentParser(description="Prepara fotos/vídeos de um ano para a galeria.")
    p.add_argument("ano", type=int)
    p.add_argument("--origem", type=Path, help="pasta com os originais (padrão: img/<ano>)")
    p.add_argument("--saida", type=Path, default=RAIZ / "midia",
                   help="onde gravar as versões geradas (padrão: midia/)")
    p.add_argument("--enviar", action="store_true", help="sincroniza midia/<ano> com o R2 (rclone)")
    p.add_argument("--remote", default=REMOTE_PADRAO,
                   help=f"destino do rclone (padrão: {REMOTE_PADRAO})")
    a = p.parse_args()

    origem = (a.origem or RAIZ / "img" / str(a.ano)).expanduser()
    if not origem.is_dir():
        sys.exit(f"Pasta não encontrada: {origem}")
    pasta_ano = a.saida / str(a.ano)

    arquivos = sorted(f for f in origem.iterdir() if f.is_file())
    fotos, videos, ignorados, repetidos = [], [], [], 0
    vistos, nomes = set(), set()

    print(f"Lendo {origem} ...")
    for f in arquivos:
        ext = f.suffix.lower()
        if ext not in EXT_FOTO | EXT_VIDEO:
            if f.name != ".gitkeep":
                ignorados.append(f.name)
            continue
        h = hash_arquivo(f)
        if h in vistos:
            repetidos += 1
            continue
        vistos.add(h)
        nome = base = slug(f.stem)
        n = 2
        while nome in nomes:
            nome, n = f"{base}-{n}", n + 1
        nomes.add(nome)
        (fotos if ext in EXT_FOTO else videos).append((f, nome))

    if not fotos and not videos:
        sys.exit(f"Nenhuma foto ou vídeo em {origem}. Nada foi alterado "
                 "(isso evita apagar a galeria do site por engano).")

    # Ordem da galeria: data da foto (EXIF), depois nome do arquivo.
    fotos.sort(key=lambda item: (data_foto(item[0]) or "~", item[0].name))

    print(f"{len(fotos)} fotos, {len(videos)} vídeos"
          + (f", {repetidos} repetidas ignoradas" if repetidos else "") + ". Gerando versões...")
    with ProcessPoolExecutor() as pool:
        resultados = list(pool.map(processar_foto, [(f, nome, pasta_ano) for f, nome in fotos]))

    erros = [r["erro"] for r in resultados if "erro" in r]
    itens = [{"tipo": "foto", "nome": r["nome"], "w": r["tamanho"][0], "h": r["tamanho"][1]}
             for r in resultados if "erro" not in r]
    novas = sum(1 for r in resultados if r.get("novo"))

    if videos:
        if shutil.which("ffmpeg"):
            for f, nome in videos:
                r = processar_video(f, nome, pasta_ano)
                if "erro" in r:
                    erros.append(r["erro"])
                else:
                    itens.append({"tipo": "video", "nome": nome})
        else:
            print(f"⚠ ffmpeg não instalado: {len(videos)} vídeo(s) ficaram de fora "
                  "(instale com: sudo apt install ffmpeg)")

    # Remove versões geradas de arquivos que saíram da origem.
    validos = {i["nome"] for i in itens}
    removidos = 0
    for sub in ("thumb", "web", "videos"):
        pasta = pasta_ano / sub
        if pasta.is_dir():
            for f in pasta.iterdir():
                if f.stem not in validos:
                    f.unlink()
                    removidos += 1

    manifesto = RAIZ / "fotos" / f"{a.ano}.js"
    manifesto.parent.mkdir(exist_ok=True)
    manifesto.write_text(
        "// Gerado por tools/publicar_fotos.py — não edite à mão.\n"
        "window.GALERIAS = window.GALERIAS || {};\n"
        f"window.GALERIAS[{a.ano}] = "
        + json.dumps(itens, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )

    # Atualiza o ?v= dos links nas páginas para o navegador não usar a lista antiga.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from versionar import versionar
    versionar()

    tamanho_mb = sum(f.stat().st_size for f in pasta_ano.rglob("*") if f.is_file()) / 1e6
    print(f"✔ {len(itens)} itens na galeria ({novas} fotos novas processadas"
          + (f", {removidos} arquivos antigos removidos" if removidos else "") + ")")
    print(f"✔ {pasta_ano} ocupa {tamanho_mb:.0f} MB")
    print(f"✔ Lista salva em {manifesto.relative_to(RAIZ)}")
    if ignorados:
        print(f"⚠ Ignorados (formato não suportado): {', '.join(ignorados[:10])}"
              + (" ..." if len(ignorados) > 10 else ""))
    for e in erros:
        print(f"✘ {e}")

    if a.enviar:
        if not shutil.which("rclone"):
            sys.exit("rclone não instalado (sudo apt install rclone).")
        destino = f"{a.remote}/{a.ano}"
        print(f"Enviando para {destino} ...")
        # --s3-no-head: o R2 não aceita a conferência pós-envio que algumas versões
        # do rclone fazem (HEAD com versionId) e responde 501 Not Implemented.
        subprocess.run(["rclone", "sync", str(pasta_ano), destino, "--s3-no-head", "--progress"],
                       check=True)
        print("✔ Enviado. Agora é só commitar", manifesto.relative_to(RAIZ))


if __name__ == "__main__":
    main()
