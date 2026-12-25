import os, re, json, pymupdf
from PIL import Image

BASE = r'C:\Users\meeli\OneDrive\Desktop\STUDY\Mathongo Advanced-20261225T053005Z-1-001'
OUT = r'C:\Users\meeli\OneDrive\Desktop\JEE ultimate\CHEMGRAM X MATHS TOP PYQ\qrp'
ASSETS = os.path.join(OUT, 'assets')
os.makedirs(ASSETS, exist_ok=True)

PDFS = [
    ('Physics', 'phy', os.path.join(BASE, 'physics-qrps.pdf')),
    ('Chemistry', 'chem', os.path.join(BASE, 'chemistry-qrps.pdf')),
    ('Maths', 'math', os.path.join(BASE, 'mathematics-qrps.pdf')),
]

def parse_toc_sets(doc, subj, slug):
    toc = doc.get_toc()
    # Collect level-1 QRP entries and pair with level-2 Answer key
    sets = []
    for i, (lvl, title, start_pg) in enumerate(toc):
        if lvl == 1 and title.strip().upper().startswith('QRP'):
            # Find end page = next level-1 entry - 1 (or end of doc)
            end_pg = len(doc)
            ans_pg = None
            for j in range(i + 1, len(toc)):
                nlvl, ntitle, npg = toc[j]
                if nlvl == 1:
                    end_pg = npg - 1
                    break
                if nlvl == 2 and 'answer' in ntitle.lower() and ans_pg is None:
                    ans_pg = npg
            # Clean title
            m = re.match(r'(QRP\s*\d+)\s*[:\-–]\s*(.*)', title.strip(), re.I)
            code = m.group(1).upper().replace('  ', ' ') if m else f'QRP {len(sets)+1:02d}'
            topics = m.group(2).strip() if m else title.strip()
            q_start = start_pg
            q_end = (ans_pg - 1) if ans_pg and ans_pg > start_pg else end_pg
            a_start = ans_pg if ans_pg else None
            a_end = end_pg if ans_pg else None
            sets.append({
                'id': f'{slug}_qrp_{len(sets)+1:02d}',
                'subject': subj,
                'slug': slug,
                'code': code,
                'num': len(sets) + 1,
                'title': topics,
                'qRange': [q_start, q_end],
                'aRange': [a_start, a_end] if a_start else None,
                'qPages': [],
                'aPages': []
            })
    return sets

all_sets = []
total_pages = 0

for subj, slug, path in PDFS:
    doc = pymupdf.open(path)
    sets = parse_toc_sets(doc, subj, slug)
    print(f'=== {subj}: {len(sets)} QRP sets ({len(doc)} pages) ===')
    for s in sets:
        for pg in range(s['qRange'][0], s['qRange'][1] + 1):
            fname = f"{slug}_{s['num']:02d}_q{pg - s['qRange'][0] + 1:02d}.webp"
            fpath = os.path.join(ASSETS, fname)
            if not os.path.exists(fpath):
                page = doc[pg - 1]
                scale = min(1.55, 980.0 / max(1.0, page.rect.width))
                pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
                im = Image.frombytes('RGB', [pix.width, pix.height], pix.samples)
                im.save(fpath, 'WEBP', quality=68, method=2)
            s['qPages'].append(f'assets/{fname}')
            total_pages += 1
        if s['aRange']:
            for pg in range(s['aRange'][0], s['aRange'][1] + 1):
                fname = f"{slug}_{s['num']:02d}_a{pg - s['aRange'][0] + 1:02d}.webp"
                fpath = os.path.join(ASSETS, fname)
                if not os.path.exists(fpath):
                    page = doc[pg - 1]
                    scale = min(1.55, 980.0 / max(1.0, page.rect.width))
                    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
                    im = Image.frombytes('RGB', [pix.width, pix.height], pix.samples)
                    im.save(fpath, 'WEBP', quality=68, method=2)
                s['aPages'].append(f'assets/{fname}')
                total_pages += 1
        print(f"  {s['code']}: Q={len(s['qPages']):2d}p  Key={len(s['aPages']):2d}p  | {s['title'][:50]}")
        del s['qRange'], s['aRange'], s['slug']
        all_sets.append(s)

with open(os.path.join(OUT, 'qrp_data.js'), 'w', encoding='utf-8') as f:
    f.write('window.QRP_DATA = ' + json.dumps({'sets': all_sets}, separators=(',', ':')) + ';\n')

sz_mb = sum(os.path.getsize(os.path.join(ASSETS, x)) for x in os.listdir(ASSETS)) / (1024 * 1024)
print(f'DONE: sets={len(all_sets)}  pages={total_pages}  assets={sz_mb:.2f} MB')
