"""Regenerate bundled UI and greeting glyphs with fonttools[woff] after changing the presets.

This optional maintenance script uses the same Fontsource files as the full font
families. Normal builds use the checked-in subsets and need only npm.
"""
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "app" / "fonts"
OUTPUT.mkdir(parents=True, exist_ok=True)
cards = (ROOT / "lib/cards.ts").read_text(encoding="utf-8")
glyphs = set(re.findall(r"[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]", cards))
glyphs.update("把生日，写成一封信。最特别的你惦记你的人亲爱的寄件箱贺卡工作台做卡写下祝福已寄出把心意封好挑选封面纸张点缀贴纸搭配音乐寄给这封信暂时打不开，。！？…—“”·")
glyphs.update(chr(i) for i in range(32, 127))

for source, weight, family in [
    ("noto-serif-sc", 500, "Birthday Serif"),
    ("long-cang", 400, "Birthday Brush"),
]:
    folder = ROOT / "node_modules/@fontsource" / source
    font = TTFont(folder / "files" / f"{source}-chinese-simplified-{weight}-normal.woff2")
    options = subset.Options()
    options.name_IDs = ["*"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text="".join(sorted(glyphs)))
    subsetter.subset(font)
    for record in font["name"].names:
        if record.nameID in {1, 3, 4, 6, 16, 21, 25}:
            name = family.replace(" ", "") if record.nameID in {6, 25} else family
            record.string = name.encode(record.getEncoding())
    font.save(OUTPUT / (family.lower().replace(" ", "-") + ".woff2"))
    license_text = (folder / "LICENSE").read_text(encoding="utf-8")
    (OUTPUT / f"{source}-LICENSE.txt").write_text(license_text.rstrip() + "\n", encoding="utf-8")
