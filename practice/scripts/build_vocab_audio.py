"""
สร้างไฟล์เสียงการ์ดคำศัพท์จาก data/vocab.json (หน้า vocab.html)

- ต่อหนึ่งคำ สร้าง 4 ไฟล์: คำศัพท์ และประโยคตัวอย่าง x สำเนียง US / UK
- ไฟล์อยู่ที่ practice/audio/vocab/<id>-<word|ex>-<us|uk>.mp3
- สร้างใหม่เฉพาะคำที่ข้อความหรือเสียงเปลี่ยน (เช็คจาก practice/audio/vocab/manifest.json)

วิธีใช้:
    pip install edge-tts
    python practice/scripts/build_vocab_audio.py            # เฉพาะที่เปลี่ยน
    python practice/scripts/build_vocab_audio.py --force    # สร้างใหม่ทั้งหมด
"""
import asyncio
import hashlib
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = ROOT / "data" / "vocab.json"
OUT = ROOT / "practice" / "audio" / "vocab"
MANIFEST = OUT / "manifest.json"
RATE_WORD = "-10%"   # คำเดี่ยวอ่านช้าลงเล็กน้อยให้ฟังชัด
RATE_EX = "-5%"


def spoken(word):
    # "reach for" อ่านได้ตามปกติ / ตัดเครื่องหมายที่ไม่ต้องอ่าน
    return word.replace("…", "").strip()


async def synth(text, voice, rate, path):
    for attempt in range(3):
        try:
            await edge_tts.Communicate(text, voice, rate=rate).save(str(path))
            return
        except Exception as exc:  # network hiccup → retry
            if attempt == 2:
                raise
            print(f"  retry {attempt + 1}: {exc}")
            await asyncio.sleep(2)


async def main(force):
    data = json.loads(DATA.read_text("utf-8"))
    voices = data["voices"]
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {} if force or not MANIFEST.exists() else json.loads(MANIFEST.read_text("utf-8"))
    made = 0
    for wk in data["weeks"]:
        for g in wk["groups"]:
            for w in g["words"]:
                h = hashlib.sha256(json.dumps([w["word"], w["example"], voices, RATE_WORD, RATE_EX],
                                              ensure_ascii=False).encode()).hexdigest()[:16]
                files = [OUT / f"{w['id']}-{k}-{acc.lower()}.mp3" for k in ("word", "ex") for acc in voices]
                if manifest.get(w["id"]) == h and all(f.exists() for f in files):
                    continue
                for acc, voice in voices.items():
                    await synth(spoken(w["word"]), voice, RATE_WORD, OUT / f"{w['id']}-word-{acc.lower()}.mp3")
                    await synth(w["example"], voice, RATE_EX, OUT / f"{w['id']}-ex-{acc.lower()}.mp3")
                manifest[w["id"]] = h
                made += 1
                print(f"✓ {w['id']} {w['word']}")
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    print(f"สร้างเสียงคำศัพท์ {made} คำ")


if __name__ == "__main__":
    asyncio.run(main("--force" in sys.argv))
