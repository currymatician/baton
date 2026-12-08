"""Render one narration mp3 per script segment with edge-tts; print durations.
Usage: python video/narrate.py [voice]"""
import asyncio, json, subprocess, sys
from pathlib import Path

import edge_tts

HERE = Path(__file__).parent
VOICE = sys.argv[1] if len(sys.argv) > 1 else "en-US-AndrewNeural"


async def main():
    out = HERE / "audio"
    out.mkdir(exist_ok=True)
    total = 0.0
    for seg in json.loads((HERE / "script.json").read_text(encoding="utf-8")):
        mp3 = out / f"{seg['id']}.mp3"
        await edge_tts.Communicate(seg["say"], VOICE, rate="+4%").save(str(mp3))
        dur = float(subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)]).decode().strip())
        total += dur
        print(f"{seg['id']:<14} {dur:5.1f}s")
    print(f"total {total:5.1f}s")
    assert total < 290, "Codegeist videos must be under 5 minutes"


asyncio.run(main())
