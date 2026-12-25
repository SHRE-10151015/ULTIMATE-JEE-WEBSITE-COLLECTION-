import os, re, json, pymupdf

SRC = r'C:\Users\meeli\OneDrive\Desktop\STUDY\Mathongo Advanced-20261225T053005Z-1-001\Mathongo Advanced'
DATA_PATH = r'C:\Users\meeli\OneDrive\Desktop\JEE ultimate\CHEMGRAM X MATHS TOP PYQ\adv\adv_data.js'

def find_pdf(prefix, subj):
    for f in sorted(os.listdir(SRC)):
        if f.startswith(prefix) and subj.lower() in f.lower() and f.endswith('.pdf'):
            return os.path.join(SRC, f)
    return None

def parse_sections(text):
    # Track section type by question number ranges
    sec = 'Single'
    q_sec = {}
    for line in text.splitlines():
        low = line.lower()
        if 'multiple correct' in low or 'one or more' in low:
            sec = 'Multi'
        elif 'single correct' in low or 'only one is correct' in low or 'straight objective' in low:
            sec = 'Single'
        elif 'integer' in low or 'numerical' in low or 'decimal' in low:
            sec = 'Num'
        elif 'matrix' in low or 'match the' in low or 'list-i' in low:
            sec = 'Match'
        elif 'paragraph' in low or 'comprehension' in low or 'passage' in low:
            sec = 'Para'
        m = re.match(r'^\s*(\d{1,2})\.\s+', line)
        if m:
            qn = int(m.group(1))
            if 1 <= qn <= 30 and qn not in q_sec:
                q_sec[qn] = sec
    return q_sec

def parse_sol_lengths(text):
    # Split solution text roughly by question header "1. ", "2. "
    matches = list(re.finditer(r'(?m)^\s*(\d{1,2})\.\s+', text))
    lens = {}
    for i, m in enumerate(matches):
        qn = int(m.group(1))
        if not (1 <= qn <= 30):
            continue
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        chunk = re.sub(r'\s+', ' ', text[start:end]).strip()
        if qn not in lens or len(chunk) > lens[qn]:
            lens[qn] = len(chunk)
    return lens

def score_tag(sec, sol_len):
    pts = 0
    # Section base difficulty
    if sec == 'Single': pts += 0
    elif sec == 'Num': pts += 1
    elif sec == 'Para': pts += 1
    elif sec == 'Multi': pts += 2
    elif sec == 'Match': pts += 2
    # Solution length proxy for algebra/derivation length
    if sol_len > 0:
        if sol_len <= 280: pts += 0
        elif sol_len <= 560: pts += 1
        else: pts += 2
    if pts <= 1: return 'doable'
    if pts == 2: return 'mod'
    return 'hard'

with open(DATA_PATH, 'r', encoding='utf-8') as f:
    raw = f.read().strip()
assert raw.startswith('window.ADV_DATA = ')
obj = json.loads(raw[len('window.ADV_DATA = '):].rstrip(';'))

tot_d = tot_m = tot_h = 0
for p in obj['papers']:
    n = p['paper']
    for s in p['subjects']:
        p_path = find_pdf(f'P{n}_', s['subject'])
        s_path = find_pdf(f'S{n}_', s['subject'])
        if not p_path or not s_path:
            continue
        p_text = '\n'.join(pg.get_text() for pg in pymupdf.open(p_path))
        s_text = '\n'.join(pg.get_text() for pg in pymupdf.open(s_path))
        q_sec = parse_sections(p_text)
        s_lens = parse_sol_lengths(s_text)
        qnums = sorted(set(q_sec.keys()) | set(s_lens.keys()))
        if not qnums:
            qnums = list(range(1, 19))
        q_meta = []
        d = m = h = 0
        for qn in qnums:
            if qn > 24:
                continue
            sec = q_sec.get(qn, 'Single')
            sl = s_lens.get(qn, 320)
            tag = score_tag(sec, sl)
            if tag == 'doable': d += 1
            elif tag == 'mod': m += 1
            else: h += 1
            q_meta.append({'q': qn, 'sec': sec, 'tag': tag, 'solLen': sl})
        s['qMeta'] = q_meta
        tot_d += d; tot_m += m; tot_h += h
        print(f'P{n} {s["subject"]:9s}: {len(q_meta):2d} Qs -> {d:2d} doable | {m:2d} mod | {h:2d} hard')

with open(DATA_PATH, 'w', encoding='utf-8') as f:
    f.write('window.ADV_DATA = ' + json.dumps(obj, separators=(',', ':')) + ';\n')

print(f'TOTAL: {tot_d} doable | {tot_m} mod | {tot_h} hard')
