"""Makes src/assets/milky-way.webp and src/assets/moon.webp.

They are committed, so this is needed only to change them. It needs Pillow and
numpy, and two files. Their terms are in docs/SOURCES.md.

1. The Milky Way panorama by ESO/S. Brunier, https://www.eso.org/public/images/eso0932a/
2. The map of the Moon from NASA's CGI Moon Kit, https://svs.gsfc.nasa.gov/4720

  python3 scripts/pictures.py eso0932a.jpg lroc_color_poles_1k.jpg
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

panorama, moon = sys.argv[1:3]

# The panorama has the galactic centre in its middle and galactic longitude growing to the left. The site draws
# the stars itself, at the right place for the year, so a median takes out the ones in the photograph.
WIDE, HIGH = 2048, 1024
PLANETS = [(349.5, -3.8), (292.4, -21.7)]
glow = Image.open(panorama).convert('RGB').resize((2 * WIDE, 2 * HIGH), Image.Resampling.BOX)
glow = glow.filter(ImageFilter.MedianFilter(11)).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(2.5))
light = np.asarray(glow, dtype=np.float32)

# Out in right ascension and declination of J2000: right ascension 0 in the middle, growing to the right.
ra = np.radians((np.arange(WIDE) + 0.5) / WIDE * 360 - 180)[None, :]
dec = np.radians(90 - (np.arange(HIGH) + 0.5) / HIGH * 180)[:, None]
pole_ra, pole_dec, node = np.radians([192.85948, 27.12825, 122.93192])
sin_b = np.sin(dec) * np.sin(pole_dec) + np.cos(dec) * np.cos(pole_dec) * np.cos(ra - pole_ra)
longitude = node - np.arctan2(np.cos(dec) * np.sin(ra - pole_ra), np.sin(dec) * np.cos(pole_dec) - np.cos(dec) * np.sin(pole_dec) * np.cos(ra - pole_ra))
latitude = np.arcsin(np.clip(sin_b, -1, 1))
# The photograph is turned by 3.8 degrees from true galactic axes. This turning was fitted to 63 stars brighter than
# magnitude 2.2, found in it near their catalogue places. With it, 58 of them lie within 0.2 degrees.
TURN = np.array([[0.997994, 0.056117, -0.029297], [-0.055562, 0.998266, 0.019447], [0.030338, -0.01778, 0.999382]])
true = np.stack([np.cos(latitude) * np.cos(longitude), np.cos(latitude) * np.sin(longitude), sin_b], axis=-1) @ TURN.T
longitude, latitude = np.degrees(np.arctan2(true[..., 1], true[..., 0])), np.degrees(np.arcsin(np.clip(true[..., 2], -1, 1)))
across = (0.5 - longitude / 360) % 1 * 2 * WIDE - 0.5
down = np.clip((90 - latitude) / 180 * 2 * HIGH - 0.5, 0, 2 * HIGH - 1.001)
x, y = np.floor(across).astype(int), np.floor(down).astype(int)
fx, fy = (across - x)[..., None], (down - y)[..., None]
at = lambda i, j: light[np.minimum(y + j, 2 * HIGH - 1), (x + i) % (2 * WIDE)]
turned = (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy

# The sky away from the band is black, and the brightest part is as bright as the picture allows.
low, high = np.percentile(turned.mean(axis=2), [45, 99.97])
print(f'Light of the panorama from {low:.0f} to {high:.0f}.')
shown = np.clip((turned - low) / (high - low), 0, 1) ** 0.9 * 255
# Two planets stood in the photograph. Each is covered with the light around it.
for planet_ra, planet_dec in PLANETS:
    i, j, r = round((planet_ra + 180) % 360 / 360 * WIDE), round((90 - planet_dec) / 180 * HIGH), 12
    around = shown[j - r:j + r + 1, i - r:i + r + 1]
    around[:] = np.median(np.concatenate([around[0], around[-1], around[:, 0], around[:, -1]]), axis=0)
Image.fromarray(shown.round().astype('uint8')).save('src/assets/milky-way.webp', quality=60, method=6)

# The Moon always shows us the same side, so only longitudes 100° west to 100° east are kept.
face = Image.open(moon).convert('RGB')
wide, high = face.size
face = face.crop((round(wide * 80 / 360), 0, round(wide * 280 / 360), high)).resize((512, 512), Image.Resampling.LANCZOS)
face.save('src/assets/moon.webp', quality=72, method=6)
