#!/usr/bin/env python3
"""
Automated PYQ Extractor for Neha Agrawal JEE Main Mathematics PDFs (2022-2024).
Extracts question PNGs, maps Answer Keys & YouTube timestamps, runs parallel OCR
with LaTeX/symbol normalization, deduplicates across chapterwise & yearwise PDFs,
and exports questions.json + extraction_report.txt.
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor, as_completed
from urllib.parse import parse_qs, urlparse


def ensure_package(pkg_name, import_name=None):
    mod = import_name or pkg_name
    try:
        __import__(mod)
    except ImportError:
        print(f"[setup] Installing missing package: {pkg_name}")
        subprocess.check_call([sys.executable, "-m", "pip", "install", pkg_name])


ensure_package("pymupdf")
ensure_package("rapidocr-onnxruntime", "rapidocr_onnxruntime")
ensure_package("numpy")
ensure_package("opencv-python", "cv2")

import cv2
import numpy as np
import pymupdf

DEFAULT_PDF_DIR = r"C:\Users\meeli\OneDrive\Desktop\STUDY\MATHS\neha mam top pyq"
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(OUT_DIR, "assets")

CANONICAL_CHAPTERS = [
    "Vectors",
    "3D Geometry",
    "Straight Lines",
    "Circles",
    "Conic Sections",
    "Limits, Continuity & Differentiability",
    "Application of Derivatives",
    "Integration",
    "Differential Equations",
    "Area Under Curve",
    "Sequence & Series",
    "Matrices & Determinants",
    "Complex Numbers",
    "Quadratic Equations",
    "Binomial Theorem",
    "Permutations & Combinations",
    "Probability",
    "Sets, Relations & Functions",
    "Trigonometry",
    "Statistics",
]


def normalize_chapter(raw: str) -> str:
    s = re.sub(r"\(\s*\d+\s*(Qs)?\s*\)", "", raw, flags=re.I).strip()
    u = s.upper()
    mapping = [
        ("VECTORS", "Vectors"),
        ("3D", "3D Geometry"),
        ("STRAIGHT", "Straight Lines"),
        ("CIRCLE", "Circles"),
        ("CONIC", "Conic Sections"),
        ("LIMITS", "Limits, Continuity & Differentiability"),
        ("APPLICATION", "Application of Derivatives"),
        ("INTEGRATION", "Integration"),
        ("DIFFERENTIAL EQUATION", "Differential Equations"),
        ("AREA", "Area Under Curve"),
        ("SEQUENCE", "Sequence & Series"),
        ("MATRIC", "Matrices & Determinants"),
        ("COMPLEX", "Complex Numbers"),
        ("QUADRATIC", "Quadratic Equations"),
        ("BINOMIAL", "Binomial Theorem"),
        ("PERMUTATION", "Permutations & Combinations"),
        ("PROBABILITY", "Probability"),
        ("SETS", "Sets, Relations & Functions"),
        ("FUNCTION", "Sets, Relations & Functions"),
        ("TRIGO", "Trigonometry"),
        ("STATISTIC", "Statistics"),
    ]
    for key, val in mapping:
        if key in u:
            return val
    return s.title()


def normalize_session(raw: str, default_year=None):
    u = raw.upper()
    if "JAN" in u and "2024" in u:
        return "JAN 2024", 2024
    if "APRIL" in u and "2024" in u:
        return "APRIL 2024", 2024
    if "2023" in u:
        return "2023", 2023
    if "2022" in u:
        return "2022", 2022
    if default_year:
        return str(default_year), int(default_year)
    return "UNKNOWN", 0


def parse_youtube_url(uri: str):
    if not uri:
        return None, 0, None
    u = urlparse(uri)
    qs = parse_qs(u.query)
    vid = None
    if "youtu.be" in u.netloc:
        vid = u.path.strip("/").split("/")[0]
    elif "youtube.com" in u.netloc:
        if "v" in qs:
            vid = qs["v"][0]
        elif "/live/" in u.path:
            vid = u.path.split("/live/")[-1].split("/")[0]
    t_str = (qs.get("t") or qs.get("start") or ["0"])[0]
    t_sec = int(re.sub(r"\D", "", t_str) or "0")
    canonical = f"https://www.youtube.com/watch?v={vid}&t={t_sec}s" if vid else uri
    return vid, t_sec, canonical


def parse_answer_key(doc, ak_start_page: int) -> dict:
    answers = {}
    pending_qnums = []
    for pno in range(ak_start_page, len(doc)):
        page = doc[pno]
        words = page.get_text("words")
        rows = {}
        for w in words:
            x0, y0, x1, y1, word, *_ = w
            if y0 > 752 or y0 < 50:
                continue
            placed = False
            for ry in list(rows.keys()):
                if abs(ry - y0) < 6.0:
                    rows[ry].append((x0, word))
                    placed = True
                    break
            if not placed:
                rows[y0] = [(x0, word)]
        for ry in sorted(rows.keys()):
            row_words = sorted(rows[ry], key=lambda x: x[0])
            tokens = [w for _, w in row_words]
            if any("ANSWER" in t.upper() for t in tokens):
                continue
            if tokens and all(re.fullmatch(r"\d+\.", t) for t in tokens):
                pending_qnums = [(qx, int(qt[:-1])) for qx, qt in row_words]
            elif pending_qnums:
                for qx, qnum in pending_qnums:
                    best = min(row_words, key=lambda aw: abs(aw[0] - qx))
                    if abs(best[0] - qx) < 28:
                        answers[qnum] = best[1].strip()
                pending_qnums = []
    return answers


def extract_planner_playlists(doc) -> dict:
    """Extract chapter -> 2023 YouTube playlist/video fallback from Page 1 planner."""
    playlists = {}
    if len(doc) == 0:
        return playlists
    page = doc[0]
    if "JEE MAIN 2025 PLANNER" not in page.get_text("text"):
        return playlists
    links = page.get_links()
    for b in page.get_text("blocks"):
        if b[6] != 0:
            continue
        x0, y0, x1, y1, txt, *_ = b
        if x0 > 210 or y0 < 110:
            continue
        chap = normalize_chapter(" ".join(txt.split()))
        if chap not in CANONICAL_CHAPTERS:
            continue
        # Find 2023 PYQ link (around x=400..450, same y)
        for lnk in links:
            uri = lnk.get("uri") or ""
            r = lnk["from"]
            if "youtu" in uri and 390 <= r[0] <= 460 and not (r[3] < y0 - 2 or r[1] > y1 + 2):
                playlists[chap] = uri
                break
    return playlists


def detect_mcq_option_badges(img_bytes: bytes) -> bool:
    """Detect the characteristic black circular option badges (A/B/C/D) in question PNGs."""
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
    if img is None:
        return False
    h, w = img.shape
    # Look in bottom 55% for dark filled circular blobs (~20-45px diameter)
    roi = img[int(h * 0.35):, :]
    _, thresh = cv2.threshold(roi, 60, 255, cv2.THRESH_BINARY_INV)
    num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(thresh)
    circle_count = 0
    for i in range(1, num_labels):
        bw, bh, area = stats[i, cv2.CC_STAT_WIDTH], stats[i, cv2.CC_STAT_HEIGHT], stats[i, cv2.CC_STAT_AREA]
        if 18 <= bw <= 55 and 18 <= bh <= 55 and 0.65 <= bw / max(1, bh) <= 1.45 and area > 200:
            circle_count += 1
    return circle_count >= 3


def repair_latex_and_symbols(raw_lines: list) -> str:
    """Clean OCR-extracted text and wrap mathematical expressions in LaTeX $...$."""
    if not raw_lines:
        return ""
    text = " ".join(ln.strip() for ln in raw_lines if ln.strip())
    text = re.sub(r"\s+", " ", text).strip()
    # Remove leading "Q." or "Q "
    text = re.sub(r"^Q\.?\s*", "", text)

    # Symbol normalizations
    replacements = [
        ("α", r"\alpha"),
        ("β", r"\beta"),
        ("γ", r"\gamma"),
        ("δ", r"\delta"),
        ("Δ", r"\Delta"),
        ("θ", r"\theta"),
        ("λ", r"\lambda"),
        ("μ", r"\mu"),
        ("π", r"\pi"),
        ("σ", r"\sigma"),
        ("φ", r"\phi"),
        ("ω", r"\omega"),
        ("∞", r"\infty"),
        ("∈", r"\in"),
        ("∉", r"\notin"),
        ("≤", r"\le"),
        ("≥", r"\ge"),
        ("≠", r"\ne"),
        ("×", r"\times"),
        ("·", r"\cdot"),
        ("±", r"\pm"),
        ("→", r"\to"),
        ("∑", r"\sum"),
        ("∫", r"\int"),
        ("√", r"\sqrt"),
        ("²", "^2"),
        ("³", "^3"),
    ]
    for src, dst in replacements:
        text = text.replace(src, dst)

    # Fix common OCR patterns like "sin2" -> "\sin^2", "V586" -> "\sqrt{586}"
    text = re.sub(r"\b(sin|cos|tan|cot|sec|csc|log|ln|lim)\b", r"\\\1", text)
    text = re.sub(r"\\(sin|cos|tan|cot|sec|csc)\s*([23])\b", r"\\\1^\2", text)
    text = re.sub(r"(?<![A-Za-z])V(\d+)", r"\\sqrt{\1}", text)
    text = re.sub(r"\\sqrt\s*(\d+)", r"\\sqrt{\1}", text)

    # Wrap isolated LaTeX-looking expressions into inline math $...$ cleanly
    # Avoid double-wrapping; wrap spans containing backslash commands or ^ or =
    def wrap_math_tokens(s: str) -> str:
        tokens = s.split(" ")
        out = []
        buf = []
        def flush():
            if buf:
                expr = " ".join(buf)
                out.append(f"${expr}$")
                buf.clear()

        for tok in tokens:
            is_math = (
                "\\" in tok
                or "^" in tok
                or "_" in tok
                or any(op in tok for op in ("=", "+", "<", ">"))
            ) and not tok.endswith(".")
            if is_math:
                buf.append(tok)
            else:
                flush()
                out.append(tok)
        flush()
        return " ".join(out)

    text = wrap_math_tokens(text)
    return text


_worker_ocr = None


def _init_ocr_worker():
    global _worker_ocr
    from rapidocr_onnxruntime import RapidOCR
    _worker_ocr = RapidOCR()


def _ocr_one(item):
    qid, img_bytes = item
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    has_badges = detect_mcq_option_badges(img_bytes)
    lines = []
    if img is not None and _worker_ocr is not None:
        res, _ = _worker_ocr(img)
        if res:
            lines = [entry[1] for entry in res if len(entry) >= 2 and entry[1]]
    cleaned = repair_latex_and_symbols(lines)
    raw_text = "\n".join(lines)
    return qid, has_badges, raw_text, cleaned


def extract_single_pdf(pdf_path: str):
    fname = os.path.basename(pdf_path)
    doc = pymupdf.open(pdf_path)

    default_year = None
    if "2022" in fname and "2022-2024" not in fname:
        default_year = 2022
    elif "2023" in fname and "2022-2024" not in fname:
        default_year = 2023
    elif "2024" in fname and "2022-2024" not in fname:
        default_year = 2024

    is_subject_pdf = any(k in fname for k in ("157", "164", "322"))
    playlists = extract_planner_playlists(doc)

    ak_page = next(pno for pno, page in enumerate(doc) if "ANSWER KEY" in page.get_text("text"))
    ak_map = parse_answer_key(doc, ak_page)

    cur_chapter = None
    cur_session = (str(default_year), default_year) if default_year else ("UNKNOWN", 0)
    records = []

    for pno in range(ak_page + 1):
        page = doc[pno]
        ptxt = page.get_text("text")
        if pno == 0 and "JEE MAIN 2025 PLANNER" in ptxt:
            continue

        ak_y_cut = 9999.0
        if pno == ak_page:
            for b in page.get_text("blocks"):
                if b[6] == 0 and "ANSWER KEY" in b[4]:
                    ak_y_cut = b[1] - 2.0
                    break

        events = []
        d = page.get_text("dict")
        for blk in d["blocks"]:
            if blk["type"] != 0:
                continue
            for ln in blk["lines"]:
                txt = "".join(sp["text"] for sp in ln["spans"]).strip()
                if not txt:
                    continue
                x0, y0, x1, y1 = ln["bbox"]
                if y0 < 52 or y0 > 752 or y0 >= ak_y_cut:
                    continue
                if "CHAPTERWISE:" in txt or "Questions with Video" in txt or txt == "Questions" or "NEHA AGRAWAL" in txt:
                    continue
                if re.search(r"\(\s*\d+\s*(Qs)?\s*\)", txt, re.I) and "VIDEO" not in txt:
                    events.append((y0, x0, "CHAPTER", txt))
                elif re.search(r"JEE\s*Mains?\s*(JAN|APRIL|2022|2023|2024)", txt, re.I):
                    events.append((y0, x0, "SESSION", txt))

        for w in page.get_text("words"):
            wx0, wy0, wx1, wy1, wt, *_ = w
            if wy0 < 52 or wy0 > 752 or wy0 >= ak_y_cut:
                continue
            if re.fullmatch(r"\d+\.", wt):
                events.append((wy0, wx0, "Q", (int(wt[:-1]), (wx0, wy0, wx1, wy1))))
        events.sort(key=lambda e: (e[0], e[1]))

        imgs = []
        for info in page.get_image_info(xrefs=True):
            xr = info.get("xref", 0)
            w, h = info.get("width", 0), info.get("height", 0)
            bbox = info.get("bbox", (0, 0, 0, 0))
            if (w == 512 and h == 512) or (w == 144 and h == 20) or (w == 1235 and h == 80):
                continue
            if bbox[3] - bbox[1] < 20 or bbox[2] - bbox[0] < 40 or bbox[1] >= ak_y_cut:
                continue
            if xr:
                img_data = doc.extract_image(xr)
                md5 = hashlib.md5(img_data["image"]).hexdigest()
                imgs.append({
                    "bbox": bbox,
                    "w": w,
                    "h": h,
                    "md5": md5,
                    "bytes": img_data["image"],
                    "ext": img_data["ext"],
                    "used": False,
                })

        links = page.get_links()
        for y0, x0, kind, data in events:
            if kind == "CHAPTER":
                cur_chapter = normalize_chapter(data)
            elif kind == "SESSION":
                cur_session = normalize_session(data, default_year)
            elif kind == "Q":
                qnum, _ = data
                best_img = None
                best_score = 1e9
                for im in imgs:
                    if im["used"]:
                        continue
                    ix0, iy0, ix1, iy1 = im["bbox"]
                    dy = iy0 - y0
                    if dy < -5 or dy > 90:
                        continue
                    dx = abs(ix0 - x0)
                    if dx > 70 and not (ix0 <= x0 <= ix1):
                        continue
                    score = dx + dy * 2
                    if score < best_score:
                        best_score = score
                        best_img = im
                if best_img:
                    best_img["used"] = True

                vid, t_sec, yt_url = None, 0, None
                for lnk in links:
                    uri = lnk.get("uri")
                    if not uri or "youtu" not in uri:
                        continue
                    r = lnk["from"]
                    # Check image overlap first, then label overlap
                    if best_img:
                        ib = best_img["bbox"]
                        if r[0] < ib[2] - 5 and r[2] > ib[0] + 5 and r[1] < ib[3] - 5 and r[3] > ib[1] + 5:
                            vid, t_sec, yt_url = parse_youtube_url(uri)
                            break
                    if r[1] <= y0 + 16 and r[3] >= y0 - 4 and r[0] <= x0 + 95 and r[2] >= x0 - 15:
                        vid, t_sec, yt_url = parse_youtube_url(uri)

                records.append({
                    "pdf": fname,
                    "isSubjectPdf": is_subject_pdf,
                    "page": pno + 1,
                    "qnum": qnum,
                    "chapter": cur_chapter,
                    "session": cur_session[0],
                    "year": cur_session[1],
                    "correctAnswer": ak_map.get(qnum, ""),
                    "videoId": vid,
                    "startSeconds": t_sec,
                    "youtubeUrl": yt_url,
                    "md5": best_img["md5"] if best_img else None,
                    "imgWidth": best_img["w"] if best_img else 0,
                    "imgHeight": best_img["h"] if best_img else 0,
                    "imgBytes": best_img["bytes"] if best_img else b"",
                    "imgExt": best_img["ext"] if best_img else "png",
                })

    return records, playlists


def main():
    t_start = time.time()
    pdf_dir = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_PDF_DIR
    os.makedirs(ASSETS_DIR, exist_ok=True)

    pdf_files = sorted(f for f in os.listdir(pdf_dir) if f.lower().endswith(".pdf"))
    all_raw = []
    chapter_playlists = {}
    per_pdf_counts = {}

    for fname in pdf_files:
        recs, playlists = extract_single_pdf(os.path.join(pdf_dir, fname))
        all_raw.extend(recs)
        per_pdf_counts[fname] = len(recs)
        chapter_playlists.update(playlists)
        print(f"[pdf] {fname}: {len(recs)} questions extracted")

    # Deduplicate primarily by image MD5
    groups = defaultdict(list)
    for r in all_raw:
        groups[r["md5"]].append(r)

    # Secondary visual/metadata match: handle corrected re-renders across subject vs year PDFs
    # (specifically same chapter, same session, same answer, same videoId & startSeconds, only 1 in subj and 1 in year)
    sig_index = {}
    for md5, items in list(groups.items()):
        rep = items[0]
        if len(items) == 1 and rep["videoId"]:
            sig = (rep["chapter"], rep["session"], rep["correctAnswer"], rep["videoId"], rep["startSeconds"])
            sig_index.setdefault(sig, []).append(md5)

    merged_near_dups = []
    for sig, md5_list in sig_index.items():
        if len(md5_list) == 2:
            m1, m2 = md5_list
            items1, items2 = groups[m1], groups[m2]
            if items1[0]["isSubjectPdf"] != items2[0]["isSubjectPdf"]:
                # Prefer year PDF image if it is a newer correction (e.g., 2022 Conic hyperbola '-' sign fix)
                year_m, subj_m = (m1, m2) if not items1[0]["isSubjectPdf"] else (m2, m1)
                groups[year_m].extend(groups.pop(subj_m))
                merged_near_dups.append((sig, subj_m[:8], year_m[:8]))

    # Sort deduplicated groups canonically by chapter order, then year desc, then source qnum
    chap_rank = {c: i for i, c in enumerate(CANONICAL_CHAPTERS)}
    session_rank = {"JAN 2024": 0, "APRIL 2024": 1, "2023": 2, "2022": 3}

    def group_sort_key(items):
        subj_items = [x for x in items if x["isSubjectPdf"]]
        rep = subj_items[0] if subj_items else items[0]
        return (
            chap_rank.get(rep["chapter"], 99),
            session_rank.get(rep["session"], 99),
            rep["qnum"],
        )

    ordered_groups = sorted(groups.values(), key=group_sort_key)

    # Parallel OCR + badge detection on all unique images
    print(f"[ocr] Running parallel OCR + MCQ badge detection on {len(ordered_groups)} unique images...")
    ocr_inputs = []
    for idx, items in enumerate(ordered_groups, start=1):
        qid = f"PYQ_{idx:03d}"
        # Prefer year PDF bytes if near-dup merged, else any item
        year_items = [x for x in items if not x["isSubjectPdf"]]
        rep_img = year_items[0] if year_items else items[0]
        ocr_inputs.append((qid, rep_img["imgBytes"]))

    ocr_results = {}
    workers = min(6, max(2, (os.cpu_count() or 4) - 1))
    with ProcessPoolExecutor(max_workers=workers, initializer=_init_ocr_worker) as ex:
        futs = [ex.submit(_ocr_one, inp) for inp in ocr_inputs]
        done = 0
        for fut in as_completed(futs):
            qid, has_badges, raw_text, cleaned = fut.result()
            ocr_results[qid] = (has_badges, raw_text, cleaned)
            done += 1
            if done % 100 == 0 or done == len(ocr_inputs):
                print(f"[ocr] Progress: {done}/{len(ocr_inputs)}")

    final_questions = []
    ak_conflicts = []
    missing_videos = []

    for idx, items in enumerate(ordered_groups, start=1):
        qid = f"PYQ_{idx:03d}"
        subj_items = [x for x in items if x["isSubjectPdf"]]
        year_items = [x for x in items if not x["isSubjectPdf"]]
        rep = subj_items[0] if subj_items else items[0]
        img_source = year_items[0] if year_items else items[0]

        has_badges, raw_ocr, latex_text = ocr_results[qid]

        # Answer key reconciliation
        distinct_aks = sorted(set(x["correctAnswer"] for x in items if x["correctAnswer"]))
        chosen_ak = distinct_aks[0] if distinct_aks else ""
        if len(distinct_aks) > 1:
            # Resolve MCQ-letter vs Numerical using detected option badges!
            num_aks = [a for a in distinct_aks if a not in ("A", "B", "C", "D")]
            mcq_aks = [a for a in distinct_aks if a in ("A", "B", "C", "D")]
            if not has_badges and num_aks:
                chosen_ak = num_aks[0]
            elif has_badges and mcq_aks:
                chosen_ak = mcq_aks[0]
            ak_conflicts.append({
                "id": qid,
                "chapter": rep["chapter"],
                "session": rep["session"],
                "candidates": [(x["pdf"], x["qnum"], x["correctAnswer"]) for x in items],
                "resolved": chosen_ak,
                "hasBadges": has_badges,
            })

        # Question type verification
        if has_badges and chosen_ak in ("A", "B", "C", "D"):
            qtype = "MCQ"
        elif not has_badges and chosen_ak not in ("A", "B", "C", "D"):
            qtype = "NUMERICAL"
        elif has_badges:
            qtype = "MCQ"
        else:
            qtype = "NUMERICAL"

        # Merge video URL (prefer subject PDF video if present, else year PDF video)
        vid, t_sec, yt_url = None, 0, None
        for cand in subj_items + year_items:
            if cand["videoId"]:
                vid = cand["videoId"]
                t_sec = cand["startSeconds"]
                yt_url = cand["youtubeUrl"]
                break

        playlist_fallback = chapter_playlists.get(rep["chapter"])
        if not vid:
            missing_videos.append((qid, rep["chapter"], rep["session"], [(x["pdf"], x["qnum"]) for x in items]))

        # Save crisp question image
        ext = img_source["imgExt"] or "png"
        rel_img_path = f"assets/q_{idx:03d}.{ext}"
        abs_img_path = os.path.join(OUT_DIR, rel_img_path)
        with open(abs_img_path, "wb") as f:
            f.write(img_source["imgBytes"])

        sources = [
            {
                "pdf": x["pdf"],
                "questionNumber": x["qnum"],
                "page": x["page"],
                "session": x["session"],
            }
            for x in items
        ]

        final_questions.append({
            "id": qid,
            "number": idx,
            "sourceQuestionNumber": rep["qnum"],
            "sourcePdf": rep["pdf"],
            "sources": sources,
            "chapter": rep["chapter"],
            "session": rep["session"],
            "year": rep["year"],
            "type": qtype,
            "correctAnswer": chosen_ak,
            "options": ["A", "B", "C", "D"] if qtype == "MCQ" else [],
            "questionText": latex_text,
            "rawOcrText": raw_ocr,
            "image": rel_img_path,
            "imageWidth": img_source["imgWidth"],
            "imageHeight": img_source["imgHeight"],
            "videoId": vid,
            "startSeconds": t_sec,
            "youtubeUrl": yt_url,
            "playlistFallbackUrl": playlist_fallback if not vid else None,
        })

    # Write questions.json
    json_path = os.path.join(OUT_DIR, "questions.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({
            "meta": {
                "title": "JEE Main Mathematics Top PYQs (2022-2024) - Neha Agrawal",
                "totalQuestions": len(final_questions),
                "rawPlacementsExtracted": len(all_raw),
                "sourcePdfs": per_pdf_counts,
                "chapters": CANONICAL_CHAPTERS,
                "generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
            },
            "questions": final_questions,
        }, f, indent=2, ensure_ascii=False)

    # Write extraction_report.txt
    chap_counts = Counter(q["chapter"] for q in final_questions)
    sess_counts = Counter(q["session"] for q in final_questions)
    type_counts = Counter(q["type"] for q in final_questions)
    with_video = sum(1 for q in final_questions if q["videoId"])
    with_ocr = sum(1 for q in final_questions if q["questionText"])

    report_lines = [
        "=== NEHA AGRAWAL JEE MAIN MATHS PYQ EXTRACTION REPORT ===",
        f"Generated: {time.strftime('%Y-%m-%d %H:%M:%S')}",
        f"Elapsed: {time.time() - t_start:.1f}s",
        "",
        "Note on Source PDF Format:",
        "  All 6 source PDFs store question statements & A/B/C/D options as embedded PNG images.",
        "  Each unique question PNG has been saved losslessly in assets/q_XXX.png for pixel-accurate",
        "  rendering, and RapidOCR + regex LaTeX normalization has populated questionText for search.",
        "",
        "Source PDF Counts (Raw Extractions):",
    ]
    for pdf, cnt in per_pdf_counts.items():
        report_lines.append(f"  - {pdf}: {cnt}")
    report_lines.extend([
        f"Total raw placements: {len(all_raw)}",
        f"Merged near-duplicate re-renders: {len(merged_near_dups)} -> {merged_near_dups}",
        f"Total unique deduplicated questions: {len(final_questions)}",
        "",
        "Question Types:",
        f"  - MCQ: {type_counts['MCQ']}",
        f"  - NUMERICAL: {type_counts['NUMERICAL']}",
        "",
        "Session Breakdown:",
    ])
    for sess in ("JAN 2024", "APRIL 2024", "2023", "2022"):
        report_lines.append(f"  - {sess}: {sess_counts.get(sess, 0)}")
    report_lines.append("")
    report_lines.append("Chapter Breakdown:")
    for ch in CANONICAL_CHAPTERS:
        report_lines.append(f"  - {ch}: {chap_counts.get(ch, 0)}")
    report_lines.extend([
        "",
        f"Video Solution Links Matched: {with_video}/{len(final_questions)}",
        f"OCR Searchable Text Populated: {with_ocr}/{len(final_questions)}",
        f"Answer Key Conflicts Resolved: {len(ak_conflicts)}",
    ])
    for c in ak_conflicts:
        report_lines.append(f"  * {c['id']} ({c['chapter']} / {c['session']}): hasBadges={c['hasBadges']}, candidates={c['candidates']} -> resolved='{c['resolved']}'")
    report_lines.append(f"Questions without direct timestamp link in source PDFs ({len(missing_videos)}):")
    for mv in missing_videos:
        report_lines.append(f"  * {mv[0]} ({mv[1]}, {mv[2]}): {mv[3]}")

    report_path = os.path.join(OUT_DIR, "extraction_report.txt")
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("\n".join(report_lines))

    print(f"[done] Exported {len(final_questions)} questions to {json_path}")
    print(f"[done] Wrote report to {report_path}")


if __name__ == "__main__":
    main()
