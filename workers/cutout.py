"""
Auto-cutout helper for Reddit memes and AI stickers.
Uses rembg to strip backgrounds, with a pixel-ratio safeguard that falls back
to a rounded white-bordered sticker card for text/multi-panel memes.
"""

import io
import sys
from PIL import Image, ImageDraw, ImageOps

try:
    from rembg import remove as rembg_remove
    HAS_REMBG = True
except Exception:
    HAS_REMBG = False


def make_rounded_sticker_card(img: Image.Image) -> Image.Image:
    """Fallback for text/panel memes: rounded corners + clean white sticker border."""
    rgba = img.convert("RGBA")
    rgba.thumbnail((476, 476), Image.Resampling.LANCZOS)
    w, h = rgba.size

    radius = max(16, min(w, h) // 12)
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle([(0, 0), (w - 1, h - 1)], radius=radius, fill=255)

    rounded = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rounded.paste(rgba, (0, 0), mask)

    border = 12
    canvas_w, canvas_h = w + border * 2, h + border * 2
    card = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    border_draw = ImageDraw.Draw(card)
    border_draw.rounded_rectangle(
        [(0, 0), (canvas_w - 1, canvas_h - 1)],
        radius=radius + border // 2,
        fill=(255, 255, 255, 255),
    )
    card.paste(rounded, (border, border), rounded)
    return card


def opaque_ratio(rgba: Image.Image) -> float:
    alpha = rgba.getchannel("A")
    total = rgba.width * rgba.height
    if total == 0:
        return 0.0
    hist = alpha.histogram()
    opaque = sum(hist[21:])
    return opaque / total


def process(input_path: str, output_path: str) -> None:
    with open(input_path, "rb") as f:
        raw_bytes = f.read()

    original = Image.open(io.BytesIO(raw_bytes))
    original = ImageOps.exif_transpose(original).convert("RGBA")

    if HAS_REMBG:
        try:
            cut_bytes = rembg_remove(raw_bytes)
            cut_img = Image.open(io.BytesIO(cut_bytes)).convert("RGBA")
            ratio = opaque_ratio(cut_img)
            # Safeguard: if rembg stripped >85% or <10% (typical of text/panel memes),
            # preserve the meme as a rounded white-bordered sticker card.
            if 0.15 <= ratio <= 0.90:
                bbox = cut_img.getbbox()
                if bbox:
                    cut_img = cut_img.crop(bbox)
                cut_img.save(output_path, format="PNG")
                return
        except Exception:
            pass

    fallback = make_rounded_sticker_card(original)
    fallback.save(output_path, format="PNG")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: python cutout.py <input_path> <output_png_path>", file=sys.stderr)
        sys.exit(1)
    process(sys.argv[1], sys.argv[2])
