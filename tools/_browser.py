"""Shared helper: open a built FlowMotion page in headless Chromium at its exact canvas size."""
import os, shutil
from contextlib import contextmanager
from pathlib import Path

CANDIDATES = [
    os.environ.get("CHROME_PATH"),
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


@contextmanager
def open_page(html_path):
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        raise SystemExit("needs Playwright:  pip install playwright  &&  python -m playwright install chromium")
    url = Path(html_path).resolve().as_uri()
    with sync_playwright() as p:
        browser = None
        try:
            browser = p.chromium.launch(args=["--no-sandbox"])
        except Exception:
            for c in CANDIDATES:
                if c and (Path(c).exists() or shutil.which(c)):
                    browser = p.chromium.launch(executable_path=c, args=["--no-sandbox"])
                    break
        if browser is None:
            raise SystemExit("no Chromium found: run  python -m playwright install chromium  or set CHROME_PATH")
        # first pass: learn the canvas size
        page = browser.new_page()
        page.add_init_script("window.__RENDER=1")
        page.goto(url)
        page.wait_for_function("window.FM_READY === true", timeout=20000)
        size = page.evaluate("FM.size")
        page.close()
        page = browser.new_page(viewport={"width": size["vw"], "height": size["vh"]}, device_scale_factor=size["scale"])
        page.add_init_script("window.__RENDER=1")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("window.FM_READY === true", timeout=20000)
        page.wait_for_timeout(300)
        try:
            yield page, size, errors
        finally:
            browser.close()
