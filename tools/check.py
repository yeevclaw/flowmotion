#!/usr/bin/env python3
"""QA a built FlowMotion page: text cut-off, overlaps, safe areas, layout warnings, plus a contact sheet.

usage: python tools/check.py PAGE.html [--sheet sheet.png] [--json]

Exit code 0 = no issues, 1 = issues found (so an agent loop can stop on green).
The contact sheet shows 6 moments (start, failures, end) so a model that can read images
can eyeball the result; a text-only model can rely on the issue list.
"""
import argparse, io, json, re, sys
from pathlib import Path
from build import validate
from _browser import open_page


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("page")
    ap.add_argument("--sheet", help="write a 3x2 contact sheet PNG")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    html = Path(a.page).read_text(encoding="utf-8")
    embedded = re.search(r'<script\b[^>]*\bid=["\']fm-spec["\'][^>]*>(.*?)</script\s*>', html, re.S | re.I)
    try:
        if not embedded:
            raise ValueError("missing embedded fm-spec JSON")
        spec = json.loads(embedded[1])
        if not isinstance(spec, dict):
            raise ValueError("embedded spec must be an object")
        errors = validate(spec)
    except ValueError as exc:
        errors = [str(exc)]
    if errors:
        if a.json:
            print(json.dumps({"issues": [{"kind": "spec", "msg": message} for message in errors]}, ensure_ascii=False, indent=2))
        else:
            for message in errors:
                print(f"[spec] {message}")
        sys.exit(1)

    with open_page(a.page) as (page, size, errors):
        rep = page.evaluate("FM.qa()")
        for e in errors:
            rep["issues"].append({"kind": "script", "msg": e})
        if a.sheet:
            from PIL import Image
            dur = rep["duration"]
            ts = [0.6, dur * 0.2, dur * 0.4, dur * 0.6, dur * 0.8, dur - 1.0]
            shots = []
            for t in ts:
                page.evaluate(f"FM.render({t})")
                shots.append(Image.open(io.BytesIO(page.screenshot(type="png"))).convert("RGB"))
            w = 960; h = round(w * shots[0].height / shots[0].width)
            cols = 3 if size["width"] >= size["height"] else 6
            rows = 6 // cols
            sheet = Image.new("RGB", (w * cols, h * rows), "white")
            for i, im in enumerate(shots):
                sheet.paste(im.resize((w, h)), ((i % cols) * w, (i // cols) * h))
            sheet.save(a.sheet)
            rep["sheet"] = a.sheet
    if a.json:
        print(json.dumps(rep, ensure_ascii=False, indent=2))
    else:
        c = rep["canvas"]
        print(f"canvas {c['width']}x{c['height']} · {rep['stations']} stations · {rep['perRow']}/row · card {rep['cardWidth']}px · log rows {rep['logRows']} · {rep['duration']}s")
        for nt in rep.get("notes", []):
            print("note:", nt)
        if not rep["issues"]:
            print("OK — no issues")
        for i in rep["issues"]:
            print(f"[{i['kind']}]" + (f" t={i['t']}s" if "t" in i else "") + f" {i['msg']}")
        if a.sheet:
            print("sheet:", a.sheet)
    sys.exit(1 if rep["issues"] else 0)


if __name__ == "__main__":
    main()
