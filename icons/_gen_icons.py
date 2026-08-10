#!/usr/bin/env python3
# 生成扩展图标（纯标准库，无需 Pillow）。
# 设计：红色圆角方块 + 白色「高亮」横条，呼应「标红 / 高亮」语义。
# 用法：python _gen_icons.py
import io, os, zlib, struct

HERE = os.path.dirname(os.path.abspath(__file__))
RED = (229, 57, 53, 255)      # #E53935
WHITE = (255, 255, 255, 255)
TRANSPARENT = (0, 0, 0, 0)


def in_rounded(x, y, x0, y0, x1, y1, r):
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    dx, dy = x - cx, y - cy
    return dx * dx + dy * dy <= r * r


def make_icon(size):
    outer_r = round(0.22 * size)
    # 高亮横条：水平居中、垂直居中，高度约 0.26*size
    h_margin = round(0.16 * size)
    bar_h = round(0.26 * size)
    bar_y0 = (size - bar_h) // 2
    bar_y1 = bar_y0 + bar_h
    bar_r = round(0.14 * size)
    px = []
    for y in range(size):
        for x in range(size):
            if not in_rounded(x, y, 0, 0, size - 1, size - 1, outer_r):
                px.append(TRANSPARENT)
            elif in_rounded(x, y, h_margin, bar_y0, size - 1 - h_margin, bar_y1, bar_r):
                px.append(WHITE)
            else:
                px.append(RED)
    return px


def write_png(path, size, pixels):
    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filter type 0 (None)
        for x in range(size):
            raw += bytes(pixels[y * size + x])
    comp = zlib.compress(bytes(raw), 9)

    def chunk(typ, data):
        return (struct.pack('>I', len(data)) + typ + data +
                struct.pack('>I', zlib.crc32(typ + data) & 0xFFFFFFFF))

    sig = b'\x89PNG\r\n\x1a\n'
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)  # 8-bit RGBA
    png = sig + chunk(b'IHDR', ihdr) + chunk(b'IDAT', comp) + chunk(b'IEND', b'')
    with io.open(path, 'wb') as f:
        f.write(png)


for s in (16, 48, 128):
    out = os.path.join(HERE, 'icon-%d.png' % s)
    write_png(out, s, make_icon(s))
    print('written', out)
