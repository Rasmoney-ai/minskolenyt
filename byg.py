#!/usr/bin/env python3
"""Samler filerne i src/ og fonts/ til én færdig index.html.  Kør:  python3 byg.py"""
import base64, datetime, pathlib, re
rod = pathlib.Path(__file__).parent
SKRIFT = {'tekst': [('Atkinson Hyperlegible', 'atkinson-hyperlegible', 400), ('Atkinson Hyperlegible', 'atkinson-hyperlegible', 700)],
          'moderne': [('Bricolage Grotesque', 'bricolage-grotesque', 800)], 'klassisk': [('Young Serif', 'young-serif', 400)], 'legende': [('Titan One', 'titan-one', 400)]}
def indhold(m):
    n = m[1]
    if n == 'dato':
        return datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
    if n.startswith('skrift-'):
        return ''.join(f'@font-face{{font-family:"{f}";font-weight:{v};font-display:swap;src:url(data:font/woff2;base64,'
                       f'{base64.b64encode((rod / f"fonts/{fil}-latin-{v}-normal.woff2").read_bytes()).decode()}) format("woff2")}}' for f, fil, v in SKRIFT[n[7:]])
    return (rod / 'src' / n).read_text('utf-8').strip()
ud = re.sub(r'\{\{([\w.-]+)\}\}', indhold, (rod / 'src/skabelon.html').read_text('utf-8'))
(rod / 'index.html').write_text(ud, 'utf-8')
print(f'index.html: {len(ud.encode()) // 1024} KB')
