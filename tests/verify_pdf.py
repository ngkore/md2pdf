"""Check the real sample after running npm run sample."""
from pathlib import Path
import sys
import pdfplumber
from pypdf import PdfReader

sample = Path(sys.argv[1] if len(sys.argv)>1 else "samples/Orbital-Mechanics.pdf")
reader = PdfReader(sample)
assert reader.outline
with pdfplumber.open(sample) as pdf:
    text = [p.extract_text(x_tolerance=1.5) for p in pdf.pages]
    assert " ".join(text[0].split()) == reader.metadata.title
    assert text[1].startswith("Table of contents")
    assert text[2].startswith("Orbital Mechanics")
    assert "print(steps, final.radius())" in text[-1]
    assert sum("Radius (km)" in s for s in text) >= 2
    assert len(reader.pages[1].annotations) == 10
    for line, annot in zip(text[1].splitlines()[1:-1], reader.pages[1].annotations, strict=True):
        title, number = line.rsplit(" ", 1)
        assert title in text[int(number)-1]
        assert annot.get_object()["/Dest"][0].idnum == reader.pages[int(number)-1].indirect_reference.idnum
    fills = [r["non_stroking_color"] for p in pdf.pages[2:] for r in p.rects if r["height"] > 10 and r["width"] > 440]
    assert len(fills) >= 5 and fills[1] == fills[3] and fills[2] == fills[4]
    assert fills[1] != fills[2] and fills[0] != fills[2]
    names = {c['fontname'] for p in pdf.pages for c in p.chars}
    assert any('ABeeZee-Regular' in f for f in names), names
    assert any('ABeeZee-Italic' in f for f in names), names
    assert abs(min(c['x0'] for c in pdf.pages[2].chars)-72)<.01
    for label in ["NOTE","TIP","IMPORTANT","WARNING","CAUTION"]:
        assert any(label in t.splitlines() for t in text)
    assert not any("[!" in t for t in text)
    ratios = []
    for i, p in enumerate(pdf.pages, 1):
        if i > 1:
            assert text[i-1].splitlines()[-1] == str(i)
        for obj in p.chars + p.images + p.rects + p.curves:
            if obj.get("text") and abs(obj["y0"] - 34) < 2:
                assert obj["text"].isdigit()
                continue
            assert obj["x0"] >= 71.9 and obj["x1"] <= p.width-71.9, (i,obj)
            assert obj["top"] >= 71.9 and obj["bottom"] <= p.height-71.9, (i,obj)
        ratios.extend(image["width"]/image["height"] for image in p.images)
        for font in reader.pages[i-1]["/Resources"]["/Font"].get_object().values():
            assert "/FontFile2" in font.get_object()["/DescendantFonts"][0].get_object()["/FontDescriptor"]
    assert len(ratios)==2 and abs(ratios[0]-2.88)<0.001 and abs(ratios[1]-10/3)<0.001
    print(len(pdf.pages), "pages verified")
