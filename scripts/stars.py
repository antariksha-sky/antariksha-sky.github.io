"""Makes src/data/stars.ts and src/data/faint-stars.ts. They are committed, so this is needed only to change them.

Sources and terms: docs/SOURCES.md. It needs two files:

1. The stars of the Hipparcos catalogue as CSV, from ESA's archive, https://gea.esac.esa.int/tap-server/tap/sync, with
     select hip, ra, de, plx, e_plx, pmra, pmde, vmag, b_v from public.hipparcos where vmag <= 8.0
2. The page of the IAU Catalog of Star Names, https://exopla.net/star-names/modern-iau-star-names/

  python3 scripts/stars.py hipparcos.csv star-names.html
"""
import base64
import csv
import html
import re
import struct
import sys

catalogue, names_page = sys.argv[1:3]
FAINTEST = 6.5
# Brighter ones, and those that a constellation's lines join, come with the first screen.
FIRST = 4.0

# Names. The columns used: name, Hipparcos number, right ascension, declination, magnitude.
page = open(names_page, encoding='utf-8').read()
names, places = {}, {}
for row in re.findall(r'<tr id="table_2_row[^>]*>(.*?)</tr>', page, re.S):
    cells = [html.unescape(re.sub('<[^>]+>', '', c)).strip() for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
    # Pulcherrima is the fainter star of the pair Izar, and has the same number.
    if cells[3].isdigit() and cells[0] != 'Pulcherrima':
        names[int(cells[3])] = cells[0]
        places[int(cells[3])] = cells[13:15]

lines = set(map(int, re.findall(r'\d+', ' '.join(re.findall(r"'(\d[\d ,]*)'", open('src/data/constellations.ts').read())))))

stars, left_out = [], []
for row in csv.DictReader(open(catalogue, newline='')):
    if float(row['vmag']) > FAINTEST:
        continue
    number = int(row['hip'])
    if not row['ra']:
        # The catalogue gives a few double stars no place. The one with a name has its place from the IAU's list.
        if number not in places:
            left_out.append((number, row['vmag']))
            continue
        row['ra'], row['de'] = places[number]
    parallax = float(row['plx'] or 0)
    error = min(255, round(100 * float(row['e_plx']) / parallax)) if parallax > 0 else 255
    stars.append((float(row['vmag']), number, struct.pack(
        '<IIhhHBBH', round(float(row['ra']) / 360 * 2**24) % 2**24 | (number & 0xff) << 24, round((float(row['de']) + 90) / 180 * (2**24 - 1)) | (number >> 8 & 0xff) << 24,
        round(float(row['pmra'] or 0)), round(float(row['pmde'] or 0)), round(max(0, parallax) * 50), error,
        min(255, max(0, round((float(row['b_v'] or 0.6) + 0.5) * 80))), round((float(row['vmag']) + 2) * 100) | (number >> 16) << 12,
    )))
stars.sort()


def write(path, chosen, about):
    named = '|'.join(f'{i} {names[number]}' for i, (_, number, _) in enumerate(chosen) if number in names)
    packed = base64.b64encode(b''.join(data for _, _, data in chosen)).decode()
    with open(path, 'w', encoding='utf-8') as file:
        file.write(f"""// Made by scripts/stars.py. Do not edit. Sources and licences: docs/SOURCES.md.

/** {len(chosen)} stars, {about}, brightest first. How they are packed is in src/data/unpack.ts. */
export const STARS =
  '{packed}';

/** Their names, each after its place in the list. */
export const NAMES =
  {named!r};
""")


missing = lines - {number for _, number, _ in stars}
if missing:
    sys.exit(f'Lines join stars that are not in the list: {sorted(missing)}')
first = [s for s in stars if s[0] <= FIRST or s[1] in lines]
write('src/data/stars.ts', first, f'to magnitude {FIRST:g} and those that the lines join')
write('src/data/faint-stars.ts', [s for s in stars if s not in first], f'the rest to magnitude {FAINTEST:g}')
print(f'{len(stars)} stars, {len(first)} of them first, {sum(n in names for _, n, _ in stars)} with names. Left out, with no place: {left_out}')
