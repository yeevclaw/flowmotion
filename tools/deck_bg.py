#!/usr/bin/env python3
"""Render a deck's own slide background (master gradient, decorations, logo) to an image,
so the animation can sit on exactly the same background as the rest of the deck.

usage: python tools/deck_bg.py DECK.pptx [--slide 1] [-o bg.png] [--width 1920]

Takes the layout of slide N, removes everything placed on the slide itself, and renders what is
left (the master + layout) through LibreOffice. The slide-number field is not included; keep it
live in PowerPoint instead (embed_pptx.py does that). Needs LibreOffice (soffice) and pdftoppm.
Note: LibreOffice draws gradients slightly differently from PowerPoint; compare once on screen.
Put the logo / page-number zone into spec.canvas.safe so nothing animates over it.
"""
import argparse, shutil, subprocess, tempfile
from pathlib import Path
from pptx import Presentation

NS = "{http://schemas.openxmlformats.org/presentationml/2006/main}"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("deck"); ap.add_argument("--slide", type=int, default=1)
    ap.add_argument("-o", "--out", default="deck_bg.png"); ap.add_argument("--width", type=int, default=1920)
    a = ap.parse_args()
    soffice = shutil.which("soffice") or shutil.which("libreoffice") or "/Applications/LibreOffice.app/Contents/MacOS/soffice"
    if not Path(soffice).exists() and not shutil.which(soffice):
        raise SystemExit("LibreOffice not found (soffice). Or export the slide background from PowerPoint by hand: empty slide → File → Export → PNG.")
    prs = Presentation(a.deck)
    keep = prs.slides[a.slide - 1]
    lst = prs.slides._sldIdLst
    tree = keep.shapes._spTree
    for sp in list(tree)[2:]:
        tree.remove(sp)
    for t in keep._element.findall(NS + "timing"):
        keep._element.remove(t)
    # keep only this slide
    ids = list(lst)
    for i, sid in enumerate(ids):
        if i != a.slide - 1:
            lst.remove(sid)
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td) / "bg.pptx"; prs.save(tmp)
        subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", td, str(tmp)], check=True, timeout=180,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        h = round(a.width * prs.slide_height / prs.slide_width)
        stem = str(Path(a.out).with_suffix(""))
        subprocess.run(["pdftoppm", "-png", "-singlefile", "-f", "1", "-l", "1", "-scale-to-x", str(a.width), "-scale-to-y", str(h),
                        str(Path(td) / "bg.pdf"), stem], check=True)
    print(stem + ".png")


if __name__ == "__main__":
    main()
