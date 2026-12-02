#!/usr/bin/env python3
"""Rakit single-file dashboard: dist/PR-Monitoring-Dashboard.html"""
import base64
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)

tpl = (SRC / "index.template.html").read_text(encoding="utf-8")
css = (SRC / "style.css").read_text(encoding="utf-8")
core = (SRC / "core.js").read_text(encoding="utf-8")
ui = (SRC / "ui.js").read_text(encoding="utf-8")
chart = (ROOT / "vendor" / "chart.umd.min.js").read_text(encoding="utf-8")
xlsx = (ROOT / "vendor" / "xlsx.full.min.js").read_text(encoding="utf-8")

logo = base64.b64encode((ROOT / "assets" / "logo_header.png").read_bytes()).decode()

def safe_js(js: str) -> str:
    # hindari urutan </script> yang memutus tag
    return js.replace("</script>", "<\\/script>")

icon_png = ROOT / "assets" / "logo_favicon.png"
if not icon_png.exists():
    from PIL import Image
    im = Image.open(ROOT / "assets" / "logo_header.png")
    side = im.height
    left = (im.width - side) // 2
    im.crop((left, 0, left + side, side)).resize((64, 64), Image.LANCZOS).save(icon_png)
icon = base64.b64encode(icon_png.read_bytes()).decode()

html = (tpl
        .replace("{{LOGO_ICON}}", icon)
        .replace("{{CSS}}", css)
        .replace("{{CHART_JS}}", safe_js(chart))
        .replace("{{XLSX_JS}}", safe_js(xlsx))
        .replace("{{LOGO_B64}}", logo)
        .replace("{{CORE_JS}}", safe_js(core))
        .replace("{{UI_JS}}", safe_js(ui)))

out = DIST / "PR-Monitoring-Dashboard.html"
out.write_text(html, encoding="utf-8")
print(f"OK -> {out} ({out.stat().st_size/1024:.0f} KB)")
