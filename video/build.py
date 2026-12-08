"""Assemble video/out/baton.mp4 from shots/<segment>/*.png + audio/<segment>.mp3, with burned-in captions.
Segments without shots are skipped (so partial builds work while capturing).
Usage: python video/build.py"""
import json, subprocess
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE / "out"
PAD = 0.5  # breathing room after each narration segment
TITLE_SECS = 3.0


def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)]).decode())


def ts(s):
    h, m = int(s // 3600), int(s % 3600 // 60)
    return f"{h:02}:{m:02}:{s % 60:06.3f}".replace(".", ",")


def chunks(text, n=12):
    words = text.split()
    return [" ".join(words[i:i + n]) for i in range(0, len(words), n)]


def clip(images, seconds, audio, dst):
    """One segment: images share the time equally, each with a slow push-in; narration on top."""
    per = seconds / len(images)
    fr = 30
    inputs, filters = [], []
    for i, img in enumerate(images):
        inputs += ["-loop", "1", "-t", f"{per:.3f}", "-i", str(img)]
        frames = int(per * fr)
        filters.append(
            f"[{i}:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0F1A14,"
            f"scale=3840:-1,zoompan=z='min(1+0.04*on/{frames},1.04)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps={fr},setsar=1[v{i}]")
    concat = "".join(f"[v{i}]" for i in range(len(images))) + f"concat=n={len(images)}:v=1:a=0[v]"
    audio_args = ["-i", str(audio)] if audio else ["-f", "lavfi", "-t", f"{seconds:.3f}", "-i", "anullsrc=r=48000:cl=stereo"]
    a = len(images)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, *audio_args,
                    "-filter_complex", ";".join(filters + [concat]) + f";[{a}:a]apad,atrim=0:{seconds:.3f}[a]",
                    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", str(fr),
                    "-c:a", "aac", "-ar", "48000", "-ac", "2", "-t", f"{seconds:.3f}", str(dst)], check=True)


def main():
    OUT.mkdir(exist_ok=True)
    script = [{"id": "00-title", "say": ""}] + json.loads((HERE / "script.json").read_text(encoding="utf-8"))
    parts, srt, t, n = [], [], 0.0, 1
    for seg in script:
        shots = sorted((HERE / "shots" / seg["id"]).glob("*.png"))
        if not shots:
            print("skip (no shots):", seg["id"])
            continue
        mp3 = HERE / "audio" / f"{seg['id']}.mp3"
        audio = mp3 if mp3.exists() else None
        seconds = dur(mp3) + PAD if audio else TITLE_SECS
        dst = OUT / f"{seg['id']}.mp4"
        clip(shots, seconds, audio, dst)
        parts.append(dst)
        if seg["say"]:
            cs = chunks(seg["say"])
            step = (seconds - PAD) / len(cs)
            for i, c in enumerate(cs):
                srt.append(f"{n}\n{ts(t + i * step)} --> {ts(t + (i + 1) * step)}\n{c}\n")
                n += 1
        t += seconds
        print(f"built {seg['id']} {seconds:.1f}s")
    (OUT / "captions.srt").write_text("\n".join(srt), encoding="utf-8")
    (OUT / "list.txt").write_text("".join(f"file '{p.name}'\n" for p in parts), encoding="utf-8")
    raw = OUT / "raw.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", raw.name], cwd=OUT, check=True)
    style = "FontName=Segoe UI,FontSize=13,PrimaryColour=&H00FFFFFF,OutlineColour=&H90000000,BorderStyle=3,Outline=4,MarginV=18"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw.name, "-vf", f"subtitles=captions.srt:force_style='{style}'",
                    "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "copy", "baton.mp4"], cwd=OUT, check=True)
    total = dur(OUT / "baton.mp4")
    print(f"video/out/baton.mp4  {total:.1f}s")
    assert total < 299, "Codegeist videos must be under 5 minutes"


if __name__ == "__main__":
    main()
