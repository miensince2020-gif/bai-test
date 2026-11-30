#!/usr/bin/env python3
"""Đánh số đỏ 1-4 lên ảnh chụp màn hình cho câu 'nhìn ảnh chọn chỗ bấm'.
python3 mkimg.py <ảnh gốc> <ảnh ra.jpg> "x1,y1 x2,y2 x3,y3 x4,y4" [crop "l,t,r,b"]
Toạ độ tính theo ảnh gốc (trước khi crop). Ảnh ra rộng tối đa 900px."""
import sys
from PIL import Image, ImageDraw, ImageFont
src, out, pts = sys.argv[1], sys.argv[2], [tuple(map(int, p.split(','))) for p in sys.argv[3].split()]
crop = tuple(map(int, sys.argv[4].split(','))) if len(sys.argv) > 4 else None
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
im = Image.open(src).convert('RGB'); d = ImageDraw.Draw(im)
for i, (x, y) in enumerate(pts, 1):
    r = 17; d.ellipse((x-r, y-r, x+r, y+r), fill=(225, 29, 72), outline='white', width=3)
    t = str(i); d.text((x - d.textlength(t, font=F)/2, y-13), t, fill='white', font=F)
if crop: im = im.crop(crop)
if im.width > 900: im = im.resize((900, int(im.height*900/im.width)), Image.LANCZOS)
im.save(out, quality=82); print(out, im.size)
