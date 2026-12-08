"""Copy the newest browser screenshot from the tool-results folder into shots/<segment>/<n>.png.
Usage: python video/grab.py <segment> <n>"""
import sys, glob, os
from pathlib import Path
from PIL import Image
src = max(glob.glob(os.path.expanduser('~/.claude/projects/*/*/tool-results/mcp-Claude_Browser-blob-*.jpg')), key=os.path.getmtime)
im = Image.open(src)
assert im.width == 800, f'take the screenshot at scale 1 (got {im.size})'
im = im.crop((0, 0, 800, 545))  # the pane's height wobbles by a few px
dst = Path(__file__).parent / 'shots' / sys.argv[1] / f'{sys.argv[2]}.png'
dst.parent.mkdir(parents=True, exist_ok=True)
im.save(dst)
print(dst)
