"""將 extension/ 目錄打包為可直接匯入 Android 瀏覽器（Mises / Kiwi / Edge）的 ZIP 壓縮檔。"""

from __future__ import annotations

import zipfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = PROJECT_ROOT / "extension"
DIST_DIR = PROJECT_ROOT / "dist"
OUTPUT_ZIP = DIST_DIR / "smart-checkout-deal-finder.zip"


def package_extension() -> Path:
    if not EXT_DIR.exists():
        raise FileNotFoundError(f"找不到擴充功能目錄：{EXT_DIR}")

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(OUTPUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for path in sorted(EXT_DIR.rglob("*")):
            if path.is_dir():
                continue
            if path.name in (".DS_Store", "Thumbs.db"):
                continue
            arcname = path.relative_to(EXT_DIR)
            zf.write(path, arcname.as_posix())
    return OUTPUT_ZIP


if __name__ == "__main__":
    zip_path = package_extension()
    print(f"已完成擴充功能打包：{zip_path}")
