"""Render the non-screen-capture shots: title card and architecture slide (1920x1080 PNG)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
F = "C:/Windows/Fonts/"
W, H = 1920, 1080
BG, INK, SUB, GREEN, GOLD, LINE = "#0F1A14", "#F4F1EA", "#A9B5AD", "#1F845A", "#F5CD47", "#2C3A31"


def font(name, size):
    return ImageFont.truetype(F + name, size)


def logo(d, x, y, s):
    d.rounded_rectangle([x, y, x + s, y + s], radius=s // 5, fill=GREEN)
    d.polygon([(x + .2 * s, y + .73 * s), (x + .64 * s, y + .29 * s), (x + .71 * s, y + .35 * s), (x + .27 * s, y + .79 * s)], fill="white")
    r = .1 * s
    d.ellipse([x + .73 * s - r, y + .27 * s - r, x + .73 * s + r, y + .27 * s + r], fill=GOLD)


def title():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    logo(d, 160, 330, 150)
    d.text((350, 320), "Baton", font=font("segoeuib.ttf", 140), fill=INK)
    d.text((356, 500), "Pass the baton, not the confusion.", font=font("segoeui.ttf", 56), fill=SUB)
    d.text((160, 900), "Handoff packets for Jira  ·  Forge  ·  Rovo agent  ·  MCP server", font=font("segoeui.ttf", 36), fill=SUB)
    return im


def box(d, xy, head, lines, accent=GREEN):
    x0, y0, x1, y1 = xy
    d.rounded_rectangle(xy, radius=22, fill="#16241C", outline=LINE, width=3)
    d.rectangle([x0, y0 + 22, x0 + 8, y1 - 22], fill=accent)
    d.text((x0 + 36, y0 + 26), head, font=font("seguisb.ttf", 40), fill=INK)
    for i, ln in enumerate(lines):
        d.text((x0 + 36, y0 + 92 + i * 46), ln, font=font("segoeui.ttf", 31), fill=SUB)


def arrow(d, a, b):
    d.line([a, b], fill=SUB, width=4)
    (x0, y0), (x1, y1) = a, b
    if x1 > x0:
        d.polygon([(x1, y1), (x1 - 18, y1 - 11), (x1 - 18, y1 + 11)], fill=SUB)
    else:
        d.polygon([(x1, y1), (x1 + 18, y1 - 11), (x1 + 18, y1 + 11)], fill=SUB)


def arch():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((110, 70), "How Baton is built", font=font("segoeuib.ttf", 64), fill=INK)
    d.text((112, 160), "All on Forge. Data read as the current user, never leaves Atlassian. KVS stores only notes, acks and handoff events.", font=font("segoeui.ttf", 32), fill=SUB)
    box(d, (110, 250, 640, 500), "Jira issue panel", ["UI Kit · packet, note form,", "“I’ve got it” acknowledgement"])
    box(d, (110, 560, 640, 810), "Assignee-change trigger", ["avi:jira:assigned:issue →", "packet comment @new owner"])
    box(d, (1280, 250, 1810, 500), "Rovo agent “Baton”", ["Vacation prep, drafts notes,", "suggests a new owner"], GOLD)
    box(d, (1280, 560, 1810, 810), "MCP server (rovo:mcp)", ["Same 4 tools for Claude,", "Cursor, VS Code"], GOLD)
    box(d, (700, 330, 1220, 730), "Packet engine", ["Pure, unit-tested rules", "decisions · open questions", "blockers · who knows what", "risk score with reasons", "shared by all 4 actions"], "#4C9AFF")
    arrow(d, (640, 375), (700, 450))
    arrow(d, (640, 685), (700, 620))
    arrow(d, (1280, 375), (1220, 450))
    arrow(d, (1280, 685), (1220, 620))
    d.text((110, 850), "actions: get-handoff-packet · list-my-handoffs · suggest-new-owner · record-handoff-note", font=font("consola.ttf", 28), fill=SUB)
    return im


def mcp():
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((110, 70), "Baton as an MCP server", font=font("segoeuib.ttf", 64), fill=INK)
    d.text((112, 160), "rovo:mcp exposes the same four actions the Rovo agent uses, to any MCP client.", font=font("segoeui.ttf", 32), fill=SUB)
    tools = [("get-handoff-packet", "decisions, open questions, blockers, people, risk"),
             ("list-my-handoffs", "your open issues ranked by handoff risk"),
             ("suggest-new-owner", "who worked on it, plus teammates from Teamwork Graph"),
             ("record-handoff-note", "save where you left off, next step, gotchas")]
    for i, (name, what) in enumerate(tools):
        y = 270 + i * 150
        d.rounded_rectangle([110, y, 1810, y + 120], radius=22, fill="#16241C", outline=LINE, width=3)
        d.rectangle([110, y + 22, 118, y + 98], fill=GOLD)
        d.text((150, y + 34), name, font=font("consola.ttf", 44), fill=INK)
        d.text((760, y + 40), what, font=font("segoeui.ttf", 36), fill=SUB)
    d.text((110, 900), "Claude  ·  Cursor  ·  VS Code  ·  any MCP client", font=font("segoeui.ttf", 36), fill=SUB)
    return im


if __name__ == "__main__":
    for seg, im in (("00-title", title()), ("08-mcp", mcp()), ("09-how", arch())):
        out = HERE / "shots" / seg
        out.mkdir(parents=True, exist_ok=True)
        im.save(out / "1.png")
        print("wrote", out / "1.png")
