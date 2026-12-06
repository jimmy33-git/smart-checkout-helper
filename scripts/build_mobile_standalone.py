"""建立手機獨立離線版（PWA 靜態資料夾、GitHub Pages docs/ 目錄與單檔離線 HTML），即使關閉電腦也能正常使用。"""

from __future__ import annotations

import shutil
import zipfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MOBILE_SRC = PROJECT_ROOT / "backend" / "mobile"
DIST_DIR = PROJECT_ROOT / "dist"
DOCS_DIR = PROJECT_ROOT / "docs"
PWA_OUT = DIST_DIR / "mobile-pwa"
PWA_ZIP = DIST_DIR / "mobile-pwa.zip"
SINGLE_HTML = DIST_DIR / "省錢結帳助手-手機獨立版.html"

PWA_FILES = (
    "index.html",
    "mobile.css",
    "mobile.js",
    "sw.js",
    "manifest.webmanifest",
    "deals-data.json",
    "icon.svg",
    "icon-192.png",
    "icon-512.png",
)


def _sync_pwa_folder(target_dir: Path, *, create_nojekyll: bool = False) -> None:
    if target_dir.exists():
        shutil.rmtree(target_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    for fname in PWA_FILES:
        src = MOBILE_SRC / fname
        if not src.exists():
            raise FileNotFoundError(f"缺少必要 PWA 檔案：{src}")
        shutil.copy2(src, target_dir / fname)

    if create_nojekyll:
        (target_dir / ".nojekyll").write_text("", encoding="utf-8")


def build_mobile_standalone() -> dict[str, Path]:
    if not MOBILE_SRC.exists():
        raise FileNotFoundError(f"找不到手機版來源目錄：{MOBILE_SRC}")

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    _sync_pwa_folder(PWA_OUT)
    _sync_pwa_folder(DOCS_DIR, create_nojekyll=True)

    # 產生 PWA ZIP（可直接上傳 Netlify Drop / Cloudflare Pages）
    with zipfile.ZipFile(PWA_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for fname in PWA_FILES:
            zf.write(PWA_OUT / fname, arcname=fname)

    # 產生單檔離線 HTML（把 CSS 與 JS 直接內嵌，傳到手機點開就能直接用）
    html = (MOBILE_SRC / "index.html").read_text(encoding="utf-8")
    css = (MOBILE_SRC / "mobile.css").read_text(encoding="utf-8")
    js = (MOBILE_SRC / "mobile.js").read_text(encoding="utf-8").replace("</script>", "<\\/script>")

    html = html.replace('  <link rel="manifest" href="./manifest.webmanifest" />\n', "")
    html = html.replace('  <link rel="icon" href="./icon-192.png" type="image/png" />\n', "")
    html = html.replace('  <link rel="apple-touch-icon" href="./icon-192.png" />\n', "")
    html = html.replace('<link rel="stylesheet" href="./mobile.css" />', f"<style>\n{css}\n  </style>")
    html = html.replace('<script src="./mobile.js"></script>', f"<script>\n{js}\n  </script>")

    SINGLE_HTML.write_text(html, encoding="utf-8")
    return {
        "pwa_dir": PWA_OUT,
        "docs_dir": DOCS_DIR,
        "pwa_zip": PWA_ZIP,
        "single_html": SINGLE_HTML,
    }


if __name__ == "__main__":
    outputs = build_mobile_standalone()
    print("手機獨立版產出完成：")
    print(f"  1. GitHub Pages 目錄：{outputs['docs_dir']}")
    print(f"  2. PWA 靜態資料夾：{outputs['pwa_dir']}")
    print(f"  3. PWA 壓縮包：{outputs['pwa_zip']}")
    print(f"  4. 單檔離線版：{outputs['single_html']}")
