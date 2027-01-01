# usage: render.py shots.json out.png   (draws what the watch code drew, round 466x466)
import json, sys
from PIL import Image, ImageDraw, ImageFont
shots = json.load(open(sys.argv[1])); S = 2; W = 466
FONT = next(f for f in ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", "/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf") if __import__("os").path.exists(f))
rgb = lambda c: ((c >> 16) & 255, (c >> 8) & 255, c & 255)
font = lambda n: ImageFont.truetype(FONT, int(n))
def draw(shot):
    im = Image.new("RGB", (W*S, W*S)); d = ImageDraw.Draw(im)
    for name, p in shot["ops"]:
        col = rgb(p["color"])
        if name == "drawLine": d.line([p["x1"]*S, p["y1"]*S, p["x2"]*S, p["y2"]*S], fill=col, width=p["line_width"]*S)
        elif name == "drawPoly": d.polygon([(q["x"]*S, q["y"]*S) for q in p["data_array"]], fill=col)
        elif name == "drawText": d.text(((p["x"])*S, (p["y"]+p["text_size"]*.62)*S), p["text"], font=font(p["text_size"]*S), fill=col, anchor="lm", stroke_width=1, stroke_fill=col)
        else:
            x, y, r = p["center_x"]*S, p["center_y"]*S, p["radius"]*S
            if name == "drawCircle": d.ellipse([x-r, y-r, x+r, y+r], fill=col)
            else: d.ellipse([x-r, y-r, x+r, y+r], outline=col, width=p["line_width"]*S)
    for id, t in shot["texts"].items():
        if not t["text"]: continue
        f = font(t["size"]*S); w = d.textlength(t["text"], font=f)
        if w > t["w"]*S: print("TOO WIDE", shot["name"], id, t["text"], round(w/S), ">", t["w"])
        x = t["x"]*S if t["align"] == "left" else (t["x"]+t["w"]/2)*S - w/2
        d.text((x, (t["y"]+t["h"]/2)*S), t["text"], font=f, fill=rgb(t["color"]), anchor="lm", stroke_width=1 if t["size"] > 40 else 0, stroke_fill=rgb(t["color"]))
    return im.resize((W, W), Image.LANCZOS)
cols = 3; pad = 40; rows = -(-len(shots)//cols)
sheet = Image.new("RGB", (cols*(W+pad)+pad, rows*(W+pad+54)+pad), (236, 240, 244)); d = ImageDraw.Draw(sheet)
m = Image.new("L", (W*4, W*4)); ImageDraw.Draw(m).ellipse([0, 0, W*4-1, W*4-1], fill=255); m = m.resize((W, W), Image.LANCZOS)
for i, s in enumerate(shots):
    x = pad+(i % cols)*(W+pad); y = pad+(i//cols)*(W+pad+54)
    d.ellipse([x-10, y-10, x+W+10, y+W+10], fill=(40, 44, 50)); sheet.paste(draw(s), (x, y), m)
    d.text((x+W/2, y+W+34), s["name"], font=font(30), fill=(30, 34, 40), anchor="mm")
sheet.save(sys.argv[2]); print(sheet.size, FONT)
