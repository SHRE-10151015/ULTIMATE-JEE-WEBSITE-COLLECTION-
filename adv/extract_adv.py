import os, re, json, pymupdf
from PIL import Image

SRC = r'C:\Users\meeli\OneDrive\Desktop\STUDY\Mathongo Advanced-20261225T053005Z-1-001\Mathongo Advanced'
OUT = r'C:\Users\meeli\OneDrive\Desktop\JEE ultimate\CHEMGRAM X MATHS TOP PYQ\adv'
ASSETS = os.path.join(OUT, 'assets')
os.makedirs(ASSETS, exist_ok=True)

def find_pdf(prefix, subj):
    for f in sorted(os.listdir(SRC)):
        if f.startswith(prefix) and subj.lower() in f.lower() and f.endswith('.pdf'):
            return os.path.join(SRC, f)
    return None

def render_doc(pdf_path, tag):
    doc = pymupdf.open(pdf_path)
    pages = []
    # Scale to ~1150px wide for crisp equations while keeping WebP compact
    for i, page in enumerate(doc):
        fname = f'{tag}_{i+1:02d}.webp'
        fpath = os.path.join(ASSETS, fname)
        if not os.path.exists(fpath):
            scale = min(1.8, 1150.0 / max(1.0, page.rect.width))
            pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            im = Image.frombytes('RGB', [pix.width, pix.height], pix.samples)
            im.save(fpath, 'WEBP', quality=76, method=4)
        pages.append(f'assets/{fname}')
    return pages, len(doc)

def extract_keys(pdf_path):
    doc = pymupdf.open(pdf_path)
    text = '\n'.join(p.get_text() for p in doc)
    keys = {}
    for m in re.finditer(r'(?m)^\s*(\d{1,2})\.\s*\(([a-dA-D, ]{1,9})\)', text):
        qnum = int(m.group(1))
        ans = re.sub(r'\s+', '', m.group(2)).upper()
        if 1 <= qnum <= 30 and qnum not in keys:
            keys[str(qnum)] = ans
    return keys

papers = []
total_q_pages = 0
total_s_pages = 0

for n in range(1, 7):
    subjects = []
    for subj in ['Physics', 'Chemistry', 'Maths']:
        p_path = find_pdf(f'P{n}_', subj)
        s_path = find_pdf(f'S{n}_', subj)
        if not p_path or not s_path:
            print(f'MISSING P{n} {subj}')
            continue
        p_pages, pc = render_doc(p_path, f'p{n}_{subj.lower()[:4]}')
        s_pages, sc = render_doc(s_path, f's{n}_{subj.lower()[:4]}')
        keys = extract_keys(s_path)
        total_q_pages += pc
        total_s_pages += sc
        subjects.append({
            'id': f'p{n}_{subj.lower()}',
            'paper': n,
            'subject': subj,
            'qPages': p_pages,
            'sPages': s_pages,
            'keys': keys
        })
        print(f'P{n} {subj:9s}: Q={pc:2d}p  S={sc:2d}p  keys={len(keys)}')
    papers.append({'paper': n, 'title': f'Advanced Paper {n}', 'subjects': subjects})

data_js = 'window.ADV_DATA = ' + json.dumps({'papers': papers}, separators=(',', ':')) + ';\n'
with open(os.path.join(OUT, 'adv_data.js'), 'w', encoding='utf-8') as f:
    f.write(data_js)

sz_mb = sum(os.path.getsize(os.path.join(ASSETS, x)) for x in os.listdir(ASSETS)) / (1024 * 1024)
print(f'DONE: Q_pages={total_q_pages}  S_pages={total_s_pages}  assets={sz_mb:.2f} MB')
