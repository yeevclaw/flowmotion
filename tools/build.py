#!/usr/bin/env python3
"""Build one self-contained HTML page from a FlowMotion spec.

usage: python tools/build.py SPEC.json [-o OUT.html] [--size 1080x1920] [--theme dark|light] [--bg IMAGE]

- Inlines the engine, CSS, spec and background image, so the page works offline and can be
  published anywhere (artifact, intranet, email attachment).
- --size overrides spec.canvas (any aspect ratio: 1920x1080, 1080x1920, 1080x1080, 3840x2160 ...).
- --bg sets spec.theme.bgImage from an image file (e.g. the slide background made by deck_bg.py).
"""
import argparse, base64, json, mimetypes, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENGINE = ROOT / "engine"

REQUIRED = ["title", "stations", "route"]
PALETTES = ("color", "mono", "tonal")
HUE_PRESETS = json.JSONDecoder().raw_decode(
    (ENGINE / "flowmotion.js").read_text(encoding="utf-8").split("const HUE_PRESETS = ", 1)[1]
)[0]
HUE_CHOICES = ", ".join(f"{name}（{preset['label']}）" for name, preset in HUE_PRESETS.items())
HUE_NAMES = set(HUE_PRESETS) | {preset["label"] for preset in HUE_PRESETS.values()}


def validate(spec):
    if not isinstance(spec, dict):
        return ["spec must be an object"]
    errs = [f"missing '{k}'" for k in REQUIRED if k not in spec]
    theme = spec.get("theme", {})
    if not isinstance(theme, dict):
        errs.append("theme must be an object")
    else:
        palette = theme.get("palette", "color")
        if palette not in PALETTES:
            errs.append("theme.palette must be color, mono, or tonal")
        if "hue" in theme:
            hue = theme["hue"]
            if not isinstance(hue, str) or (
                hue.lower() not in HUE_NAMES and not re.fullmatch(r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})", hue)
            ):
                errs.append("theme.hue must be a hex colour (#RGB or #RRGGBB) or a preset: " + HUE_CHOICES)
    layout = spec.get("layout", {})
    if not isinstance(layout, dict):
        errs.append("layout must be an object")
    else:
        for key in ("panels", "log"):
            if key in layout and not isinstance(layout[key], bool):
                errs.append(f"layout.{key} must be a boolean")
        show = layout.get("show", {})
        if not isinstance(show, dict):
            errs.append("layout.show must be an object")
        else:
            for key, value in show.items():
                if key not in ("panel", "counters", "log"):
                    errs.append(f"unknown layout.show key: {key}")
                elif not isinstance(value, bool):
                    errs.append(f"layout.show.{key} must be a boolean")
    ids = [s.get("id") for s in spec.get("stations", [])]
    for i, s in enumerate(spec.get("stations", [])):
        for k in ("id", "name"):
            if k not in s:
                errs.append(f"stations[{i}] missing '{k}'")
    if len(ids) != len(set(ids)):
        errs.append("station ids must be unique")
    for i, v in enumerate(spec.get("route", [])):
        if v.get("at") not in ids:
            errs.append(f"route[{i}].at '{v.get('at')}' is not a station id")
        if v.get("result", "pass") not in ("pass", "fail"):
            errs.append(f"route[{i}].result must be pass or fail")
    for i, lp in enumerate(spec.get("loops", [])):
        if lp.get("from") not in ids or lp.get("to") not in ids:
            errs.append(f"loops[{i}] from/to must be station ids")
    return errs


def data_uri(path):
    mime = mimetypes.guess_type(str(path))[0] or "image/png"
    return f"data:{mime};base64," + base64.b64encode(Path(path).read_bytes()).decode()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("spec")
    ap.add_argument("-o", "--out")
    ap.add_argument("--size", help="WIDTHxHEIGHT, overrides spec.canvas")
    ap.add_argument("--theme", choices=["light", "dark"], help="overrides spec.theme.base")
    ap.add_argument("--bg", help="background image file, overrides spec.theme.bgImage")
    a = ap.parse_args()

    spec_path = Path(a.spec)
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    errs = validate(spec)
    if errs:
        sys.exit("spec errors:\n  - " + "\n  - ".join(errs))

    spec.setdefault("canvas", {})
    if a.size:
        w, h = (int(x) for x in a.size.lower().split("x"))
        spec["canvas"]["width"], spec["canvas"]["height"] = w, h
    spec.setdefault("theme", {})
    if a.theme:
        spec["theme"]["base"] = a.theme
        if a.theme == "dark" and not a.bg:
            spec["theme"].pop("bgImage", None)
    bg = a.bg or spec["theme"].get("bgImage")
    if bg and not str(bg).startswith("data:"):
        p = Path(bg) if Path(bg).is_absolute() else (spec_path.parent / bg)
        if not p.exists():
            sys.exit(f"background image not found: {p}")
        spec["theme"]["bgImage"] = data_uri(p)

    page_bg = "#0B0F14" if spec["theme"].get("base") == "dark" else "#E9EBEF"
    html = (ENGINE / "template.html").read_text(encoding="utf-8")
    spec_json = json.dumps(spec, ensure_ascii=False).replace("</", "<\\/")
    title = spec.get("pageTitle") or spec.get("name") or "FlowMotion"
    html = (html.replace("/*__CSS__*/", (ENGINE / "flowmotion.css").read_text(encoding="utf-8"))
                .replace("/*__ENGINE__*/", (ENGINE / "flowmotion.js").read_text(encoding="utf-8"))
                .replace("__SPEC__", spec_json)
                .replace("__TITLE__", title.replace("<", "&lt;"))
                .replace("__PAGEBG__", page_bg))
    w, h = spec["canvas"].get("width", 1920), spec["canvas"].get("height", 1080)
    out = Path(a.out) if a.out else spec_path.with_name(f"{spec_path.stem}_{w}x{h}.html")
    out.write_text(html, encoding="utf-8")
    print(out)


if __name__ == "__main__":
    main()
