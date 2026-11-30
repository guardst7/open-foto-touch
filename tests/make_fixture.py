from io import BytesIO
from pathlib import Path
import struct
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent / 'fixtures'
ROOT.mkdir(parents=True, exist_ok=True)

def u16(v): return struct.pack('<H', v)
def u32(v): return struct.pack('<I', v)
def entry(tag, typ, count, value):
    return u16(tag) + u16(typ) + u32(count) + value

def inline_short(v): return u16(v) + b'\x00\x00'

def make_makernote():
    # Nikon type-2 MakerNote: 10-byte Nikon header followed by an embedded little-endian TIFF header.
    head = b'Nikon\x00\x02\x10\x00\x00' + b'II' + u16(42) + u32(8)
    ifd_start = len(head)
    values_start_rel = 8 + 2 + 4 * 12 + 4
    wb = b'Auto\x00'
    sharp = b'3\x00'
    quality = b'RAW\x00'
    # TIFF-relative offsets are based on the embedded TIFF header at MakerNote byte 10.
    off_wb = values_start_rel
    off_sharp = off_wb + len(wb)
    off_quality = off_sharp + len(sharp)
    ifd = u16(4)
    ifd += entry(0x0002, 3, 1, inline_short(400))
    ifd += entry(0x0005, 2, len(wb), u32(off_wb))
    ifd += entry(0x0006, 2, len(sharp), sharp + b'\x00\x00')
    ifd += entry(0x0004, 2, len(quality), quality)
    ifd += u32(0)
    result = head + ifd + wb + sharp + quality
    assert len(result) == 10 + values_start_rel + len(wb) + len(sharp) + len(quality)
    return result

# A vivid, simple synthetic preview image with enough detail to exercise adjustments.
img = Image.new('RGB', (640, 424), (76, 104, 126))
p = img.load()
for y in range(img.height):
    for x in range(img.width):
        p[x, y] = (int(42 + 165 * x / img.width), int(55 + 145 * y / img.height), int(120 + 75 * (1 - x / img.width)))
d = ImageDraw.Draw(img)
d.rectangle((35, 275, 605, 390), fill=(43, 57, 42))
d.ellipse((365, 45, 505, 185), fill=(246, 203, 114))
d.polygon([(0, 290), (160, 185), (300, 290)], fill=(55, 75, 82))
d.polygon([(145, 300), (320, 170), (490, 300)], fill=(39, 59, 70))
d.rectangle((255, 230, 365, 345), fill=(161, 94, 55))
d.rectangle((275, 250, 345, 345), fill=(215, 180, 127))
d.text((24, 20), 'NIKON D5100 TEST PREVIEW', fill=(255, 255, 255))
buf = BytesIO()
img.save(buf, format='JPEG', quality=90, optimize=True)
preview = buf.getvalue()
(ROOT / 'preview.jpg').write_bytes(preview)

make = b'Nikon\x00'
model = b'NIKON D5100\x00'
date = b'2012:06:15 14:32:08\x00'
makernote = make_makernote()

# TIFF layout: IFD0 @ 8, IFD1 @ 50, EXIF @ 92, out-of-line data after 158.
ifd0_off, ifd1_off, exif_off = 8, 50, 92
make_off = 160
model_off = make_off + len(make)
date_off = model_off + len(model)
exp_off = date_off + len(date)
fnum_off = exp_off + 8
maker_off = fnum_off + 8
preview_off = maker_off + len(makernote)

ifd0 = u16(3)
ifd0 += entry(0x010f, 2, len(make), u32(make_off))
ifd0 += entry(0x0110, 2, len(model), u32(model_off))
ifd0 += entry(0x8769, 4, 1, u32(exif_off))
ifd0 += u32(ifd1_off)

ifd1 = u16(3)
ifd1 += entry(0x0103, 3, 1, inline_short(6))
ifd1 += entry(0x0201, 4, 1, u32(preview_off))
ifd1 += entry(0x0202, 4, 1, u32(len(preview)))
ifd1 += u32(0)

exif = u16(5)
exif += entry(0x829a, 5, 1, u32(exp_off))
exif += entry(0x829d, 5, 1, u32(fnum_off))
exif += entry(0x8827, 3, 1, inline_short(400))
exif += entry(0x9003, 2, len(date), u32(date_off))
exif += entry(0x927c, 7, len(makernote), u32(maker_off))
exif += u32(0)

header = b'II' + u16(42) + u32(ifd0_off)
out = header + ifd0 + ifd1 + exif
assert len(out) == 158, len(out)
if len(out) < make_off:
    out += b'\x00' * (make_off - len(out))
out += make + model + date + struct.pack('<II', 1, 125) + struct.pack('<II', 56, 10) + makernote + preview
(ROOT / 'synthetic_d5100.nef').write_bytes(out)
print(f'Wrote {ROOT / "synthetic_d5100.nef"} ({len(out)} bytes, preview {len(preview)} bytes)')
