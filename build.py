#!/usr/bin/env python3
"""python3 build.py : assemble dist/site (à héberger) et dist/GR20_carte.html (fichier unique)."""
import hashlib, os, re, shutil
H = os.path.dirname(os.path.abspath(__file__)); os.chdir(H); rd = lambda p: open(p, encoding='utf-8').read()
shutil.rmtree('dist', ignore_errors=True); os.makedirs('dist/site/vendor')
for f in os.listdir('src'): shutil.copy('src/' + f, 'dist/site/')
for f in ('maplibre-gl.js', 'maplibre-gl.css', 'LICENSE.txt'): shutil.copy('vendor/' + f, 'dist/site/vendor/')
h = hashlib.sha256(b''.join(open(os.path.join(d, f), 'rb').read() for d, _, fs in sorted(os.walk('dist/site')) for f in sorted(fs))).hexdigest()[:10]
open('dist/site/sw.js', 'w', encoding='utf-8').write(rd('src/sw.js').replace('__HASH__', h))
s = re.sub(r'<!--PWA-->.*?<!--/PWA-->\n?', '', rd('src/index.html'), flags=re.S)
s = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>' + rd(m[1] if m[1].startswith('vendor') else 'src/' + m[1]) + '</style>', s)
s = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>' + rd(m[1] if m[1].startswith('vendor') else 'src/' + m[1]).replace('</script', '<\\/script') + '</script>', s)
open('dist/GR20_carte.html', 'w', encoding='utf-8').write(s); print('version', h, os.path.getsize('dist/GR20_carte.html') // 1024, 'Ko')
