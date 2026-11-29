#!/usr/bin/env python3
"""Cut the base image of the interactive map into tiles.

    python3 scripts/map-tiles.py <official-map.jpg> [--max 8192] [--crop L,T,R,B]

Writes src/assets/img/map/tiles/<z>/<x>/<y>.webp and src/assets/img/map/map.json.
The pin map on /map/ appears in the build as soon as map.json exists.

Only Rockstar's own map imagery goes in here: the in-game map from Hauk's own game, or the
Leonida poster from the Downloads section of rockstargames.com/VI. Pins are stored in percent of this image, so if you ever cut
a new version with another --crop, every pin in src/_data/mapPins.json moves: keep
the crop the same, or re-place the pins.
"""
import argparse, io, json, math, os, shutil, time
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None
TILE = 512
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "assets", "img", "map")

ap = argparse.ArgumentParser()
ap.add_argument("image")
ap.add_argument("--max", type=int, default=8192, help="longest side of the largest zoom level, in pixels")
ap.add_argument("--crop", help="left,top,right,bottom in pixels of the original, to cut off a frame")
ap.add_argument("--quality", type=int, default=80)
ap.add_argument("--bg", default="6,4,10", help="r,g,b used outside the image (edge tiles and the page behind the map)")
a = ap.parse_args()

im = Image.open(a.image)
if im.mode == "CMYK" and im.info.get("icc_profile"):
    # Rockstar's print file is CMYK; a plain convert() gives neon colours, so go through its own profile.
    im = ImageCms.profileToProfile(
        im, ImageCms.ImageCmsProfile(io.BytesIO(im.info["icc_profile"])), ImageCms.createProfile("sRGB"),
        outputMode="RGB", renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC, flags=ImageCms.Flags.BLACKPOINTCOMPENSATION)
im = im.convert("RGB")
if a.crop:
    im = im.crop(tuple(int(v) for v in a.crop.split(",")))
if max(im.size) > a.max:
    f = a.max / max(im.size)
    im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
BG = tuple(int(v) for v in a.bg.split(","))
w, h = im.size
max_zoom = max(0, math.ceil(math.log2(max(w, h) / TILE)))

tiles = os.path.join(OUT, "tiles")
shutil.rmtree(tiles, ignore_errors=True)
n = 0
for z in range(max_zoom, -1, -1):
    f = 2 ** (max_zoom - z)
    level = im if f == 1 else im.resize((max(1, round(w / f)), max(1, round(h / f))), Image.LANCZOS)
    for x in range(math.ceil(level.width / TILE)):
        os.makedirs(os.path.join(tiles, str(z), str(x)), exist_ok=True)
        for y in range(math.ceil(level.height / TILE)):
            tile = Image.new("RGB", (TILE, TILE), BG)
            tile.paste(level.crop((x * TILE, y * TILE, min((x + 1) * TILE, level.width), min((y + 1) * TILE, level.height))), (0, 0))
            tile.save(os.path.join(tiles, str(z), str(x), f"{y}.webp"), "WEBP", quality=a.quality, method=6)
            n += 1

with open(os.path.join(OUT, "map.json"), "w") as fh:
    json.dump({"w": w, "h": h, "tile": TILE, "maxZoom": max_zoom, "path": "/assets/img/map/tiles/",
               "v": time.strftime("%Y%m%d%H%M"), "crop": a.crop or None, "bg": "rgb(%d,%d,%d)" % BG}, fh)
    fh.write("\n")
print(f"{n} tiles, {w}x{h}, zoom 0-{max_zoom}")
