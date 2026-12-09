#!/usr/bin/env python3
"""Put a rendered MP4 into a PowerPoint deck as a full-bleed, auto-playing, looping video slide.

usage: python tools/embed_pptx.py DECK.pptx VIDEO.mp4 -o OUT.pptx
           [--poster poster.png] [--like 3] [--at 3] [--replace] [--notes notes.txt]

--like N     copy the layout (master background, logo, page-number field) of slide N (default 1)
--at N       position of the new slide (default: right before slide --like)
--replace    remove slide --like after inserting (default keeps it, e.g. as a static backup)
--notes      speaker notes from a text file

The video autoplays when the slide opens and repeats until stopped (PowerPoint: Playback tab →
"Loop until Stopped" / Start "Automatically" are pre-set). The slide-number field of the copied
slide is kept on top of the video, so numbering stays live if slides are reordered.
Needs: pip install python-pptx lxml
"""
import argparse, copy, subprocess
from pathlib import Path
from lxml import etree
from pptx import Presentation

NS = "http://schemas.openxmlformats.org/presentationml/2006/main"
TIMING = """<p:timing xmlns:p="{ns}"><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>
<p:par><p:cTn id="2" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>
<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>
<p:par><p:cTn id="4" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="afterEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>
<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="5" dur="{dur}" fill="hold"/><p:tgtEl><p:spTgt spid="{sid}"/></p:tgtEl></p:cBhvr></p:cmd>
</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>
<p:video><p:cMediaNode vol="80000" mute="1"><p:cTn id="6" repeatCount="indefinite" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="{sid}"/></p:tgtEl></p:cMediaNode></p:video>
</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>"""


def duration_ms(video):
    try:
        out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)])
        return int(round(float(out) * 1000))
    except Exception:
        return 30000


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("deck"); ap.add_argument("video")
    ap.add_argument("-o", "--out", required=True)
    ap.add_argument("--poster"); ap.add_argument("--notes")
    ap.add_argument("--like", type=int, default=1); ap.add_argument("--at", type=int)
    ap.add_argument("--replace", action="store_true")
    a = ap.parse_args()

    prs = Presentation(a.deck)
    ref = prs.slides[a.like - 1]
    new = prs.slides.add_slide(ref.slide_layout)
    tree = new.shapes._spTree
    for sp in list(tree)[2:]:
        tree.remove(sp)
    sldnum = None
    for sp in ref.shapes._spTree.iter(f"{{{NS}}}sp"):
        ph = sp.find(f".//{{{NS}}}ph")
        if ph is not None and ph.get("type") == "sldNum":
            sldnum = copy.deepcopy(sp)
    kw = {"poster_frame_image": a.poster} if a.poster else {}
    mv = new.shapes.add_movie(a.video, 0, 0, prs.slide_width, prs.slide_height, mime_type="video/mp4", **kw)
    mv.name = "FlowMotion video"
    if sldnum is not None:
        tree.append(sldnum)
    timing = etree.fromstring(TIMING.format(ns=NS, dur=duration_ms(a.video), sid=mv.shape_id))
    ext = new._element.find(f"{{{NS}}}extLst")
    (ext.addprevious(timing) if ext is not None else new._element.append(timing))
    if a.notes:
        new.notes_slide.notes_text_frame.text = Path(a.notes).read_text(encoding="utf-8")

    lst = prs.slides._sldIdLst
    ids = list(lst)
    new_id = ids[-1]
    lst.remove(new_id)
    at = (a.at or a.like) - 1
    lst.insert(at, new_id)
    if a.replace:
        ref_id = ids[a.like - 1]
        rid = ref_id.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
        lst.remove(ref_id)
        prs.part.drop_rel(rid)
    prs.save(a.out)
    print(a.out)


if __name__ == "__main__":
    main()
