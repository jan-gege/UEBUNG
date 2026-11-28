# Erzeugt App-Icons und Manifest neben der fertigen index.html (für „Zum Home-Bildschirm“)
import os, json, math
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(H, '..', '..')
def icon(sz, name, pad=0):
    S = sz * 4; im = Image.new('RGB', (S, S), (37, 99, 235)); d = ImageDraw.Draw(im)
    # sanft ansteigende Kurve (weicher Einsatz, gedehnt) wie im Graph
    pts = []; x0, x1, yb = S * 0.17, S * 0.83, S * 0.72
    for k in range(101):
        t = k / 100; x = x0 + (x1 - x0) * t; a = (10 ** (-22 * (1 - t / 0.88) / 20)) if t < 0.88 else max(0, 1 - (t - 0.88) / 0.06)
        if t < 0.05: a *= t / 0.05
        pts.append((x, yb - a * S * 0.42))
    d.polygon([(x0, yb)] + pts + [(x1, yb)], fill=(120, 170, 255)); d.line(pts, fill=(255, 255, 255), width=int(S * 0.045), joint='curve')
    d.line([(x0, yb), (x1, yb)], fill=(255, 255, 255), width=int(S * 0.02))
    im.resize((sz, sz), Image.LANCZOS).save(os.path.join(OUT, name))
icon(180, 'apple-touch-icon.png'); icon(192, 'icon-192.png'); icon(512, 'icon-512.png')
json.dump({ 'name': 'Dehnübung', 'short_name': 'Dehnübung', 'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#f4f6fa', 'theme_color': '#2563eb', 'lang': 'de',
  'icons': [{ 'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png' }, { 'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable' }] },
  open(os.path.join(OUT, 'manifest.webmanifest'), 'w'), ensure_ascii=False, indent=1)
print('Icons + Manifest geschrieben')
