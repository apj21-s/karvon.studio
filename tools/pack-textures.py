"""Packs CC0 Poly Haven textures for the 3D site. Usage: pack-textures.py <folder with *_Diffuse.jpg> <dust.webp>
concrete.webp   grey detail of formwork concrete, mean 0.5
ground.webp     R fine gravel, G large dirt patches, B gravel height (all mean 0.5)
dust.webp       two simulated puffs, 24 frames each, lit from the right / above / left in R, G, B"""
import sys
import numpy as np
from PIL import Image, ImageFilter
src, dust = sys.argv[1:3]
out = 'public/world/'

def grey(name, size=1024, flat=60, gain=1.0):
    im = Image.open(f'{src}/{name}_Diffuse.jpg').convert('L').resize((size, size), Image.LANCZOS)
    a = np.asarray(im, float)
    if flat:  # remove slow changes so that the tile does not show
        wide = np.asarray(Image.fromarray(np.tile(np.asarray(im), (3, 3))).filter(ImageFilter.GaussianBlur(flat)), float)[size:2 * size, size:2 * size]
        a = a - wide + a.mean()
    a = (a - a.mean()) / a.std()
    return np.clip(127.5 + a * 30 * gain, 0, 255).astype(np.uint8)

Image.fromarray(grey('concrete_wall_008', gain=1.1)).convert('RGB').save(out + 'concrete.webp', quality=48, method=6)
g = np.stack([grey('sandy_gravel', gain=1.0), grey('dirt_aerial_02', flat=0, gain=1.3), grey('sandy_gravel_02', gain=1.0)], 2)
Image.fromarray(g).save(out + 'ground.webp', quality=50, method=6)
Image.open(dust).resize((1024, 768), Image.LANCZOS).save(out + 'dust.webp', quality=72, method=6)
