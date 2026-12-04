"""Menyetel penanda versi rilis di docs/index.html dan docs/sw.js agar browser dan PWA memuat file terbaru.
Jalankan setiap kali ada perubahan di docs/:  python tools/set_versi.py
"""
import pathlib, re, datetime
D = pathlib.Path(__file__).resolve().parents[1] / 'docs'
v = datetime.datetime.now().strftime('%Y%m%d%H%M')
idx = D / 'index.html'; idx.write_text(re.sub(r'\?v=\w+', f'?v={v}', idx.read_text()))
sw = D / 'sw.js'; sw.write_text(re.sub(r"const VERSI = '\w+';", f"const VERSI = '{v}';", sw.read_text()))
print('versi', v)
