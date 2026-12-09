#!/usr/bin/env python3
"""Render a built FlowMotion page to video / GIF / stills.

usage: python tools/render.py PAGE.html [--mp4 out.mp4] [--webm out.webm] [--gif out.gif]
                              [--poster out.png] [--still 12.5:frame.png ...] [--fps 30]

- Frame-exact: every frame is rendered with FM.render(t), so the video never stutters.
- Output size = the spec's canvas size (e.g. 1920x1080, 1080x1920, 3840x2160).
- MP4 is H.264 yuv420p with faststart: plays in PowerPoint, Keynote, browsers, Teams, LINE.
- --poster saves a frame from the end hold (the summary state) for slides / thumbnails.
- Needs ffmpeg on PATH for --mp4/--webm/--gif.
"""
import argparse, shutil, subprocess, sys
from _browser import open_page


def ffmpeg_pipe(out, fps, kind, size):
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not found on PATH")
    base = ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(fps), "-c:v", "png", "-i", "-"]
    if kind == "mp4":
        enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart"]
    elif kind == "webm":
        enc = ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "32", "-pix_fmt", "yuv420p"]
    else:  # gif: half size, 15 fps, palette
        w = min(size["width"], 960)
        enc = ["-vf", f"fps=15,scale={w}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", "-loop", "0"]
    return subprocess.Popen(base + enc + [out], stdin=subprocess.PIPE)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("page")
    ap.add_argument("--mp4"); ap.add_argument("--webm"); ap.add_argument("--gif")
    ap.add_argument("--poster")
    ap.add_argument("--still", action="append", default=[], help="SECONDS:out.png (repeatable)")
    ap.add_argument("--fps", type=int, default=30)
    a = ap.parse_args()
    if not (a.mp4 or a.webm or a.gif or a.poster or a.still):
        ap.error("nothing to render: give --mp4, --webm, --gif, --poster or --still")

    with open_page(a.page) as (page, size, errors):
        dur = page.evaluate("FM.duration")
        for spec in a.still:
            t, out = spec.split(":", 1)
            page.evaluate(f"FM.render({float(t)})"); page.screenshot(path=out); print(out)
        if a.poster:
            page.evaluate(f"FM.render({dur - 1.0})"); page.screenshot(path=a.poster); print(a.poster)
        sinks = [ffmpeg_pipe(o, a.fps, k, size) for k, o in (("mp4", a.mp4), ("webm", a.webm), ("gif", a.gif)) if o]
        if sinks:
            n = int(round(dur * a.fps))
            for i in range(n):
                page.evaluate(f"FM.render({i / a.fps})")
                png = page.screenshot(type="png")
                for s in sinks:
                    s.stdin.write(png)
                if i % (a.fps * 5) == 0:
                    print(f"  frame {i}/{n}", file=sys.stderr)
            for s in sinks:
                s.stdin.close(); s.wait()
            for o in (a.mp4, a.webm, a.gif):
                if o: print(o)
        if errors:
            print("page errors:", *errors, sep="\n  ", file=sys.stderr)
        print(f"duration {dur}s · {size['width']}x{size['height']}", file=sys.stderr)


if __name__ == "__main__":
    main()
