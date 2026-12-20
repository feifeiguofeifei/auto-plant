
import json, os
from PIL import Image, ImageDraw, ImageFont
items = json.load(open('shots/equip/index.json', encoding='utf-8'))
os.makedirs('shots/equip', exist_ok=True)
cols, rows = 3, 3
cw, ch, lh = 420, 236, 22
per = cols * rows
try:
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 14)
except Exception:
    font = ImageFont.load_default()
for si in range(0, len(items), per):
    chunk = items[si:si+per]
    sheet = Image.new('RGB', (cols*cw, rows*(ch+lh)), (7, 15, 24))
    dr = ImageDraw.Draw(sheet)
    for k, it in enumerate(chunk):
        im = Image.open(it['file']).convert('RGB').resize((cw, ch), Image.LANCZOS)
        x = (k % cols) * cw; y = (k // cols) * (ch + lh)
        sheet.paste(im, (x, y + lh))
        dr.text((x + 8, y + 2), f"{it['zone']} / {it['id']}  ·  {it['name']}", font=font, fill=(232, 240, 248))
    out = f'shots/equip-sheet-{si//per + 1}.png'
    sheet.save(out)
    print(out, len(chunk))
