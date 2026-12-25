"""
Extract individual crisp WebP question & solution slices, accurate answer keys
(Single, Multi, Reasoning, Comprehension, Matrix-Match, Integer/Numerical),
chapter tags, and multi-signal difficulty/ROI scores from all 36 MathonGo
JEE Advanced PDFs into `adv/slices/` and `adv/adv_questions.js`.
"""

import os
import re
import json
import math
import datetime
import pymupdf
from PIL import Image, ImageChops

SRC = r'C:\Users\meeli\OneDrive\Desktop\STUDY\Mathongo Advanced-20261225T053005Z-1-001\Mathongo Advanced'
OUT = r'C:\Users\meeli\OneDrive\Desktop\JEE ultimate\CHEMGRAM X MATHS TOP PYQ\adv'
SLICES_DIR = os.path.join(OUT, 'slices')
ADV_DATA_PATH = os.path.join(OUT, 'adv_data.js')
OUT_JS_PATH = os.path.join(OUT, 'adv_questions.js')

os.makedirs(SLICES_DIR, exist_ok=True)

SUBJ_CODE = {'Physics': 'phy', 'Chemistry': 'chem', 'Maths': 'math'}
RENDER_SCALE = 2.0        # ~1190px full page -> ~1000-1120px trimmed content width
PAD_PX = 12               # clean whitespace padding around trimmed slice
MAX_STITCH_H = 2200       # stitch cross-page slices vertically up to this height
WEBP_QUALITY = 78

# ---------------------------------------------------------------------------
# PCM Chapter / Topic Keyword Dictionary (regex -> chapter name)
# ---------------------------------------------------------------------------
CHAPTER_RULES = {
    'Physics': [
        ('Units & Errors', [r'vernier', r'screw\s*gauge', r'significant\s*figure', r'dimension(s|al)?', r'error\s*in\s*measur', r'percentage\s*error']),
        ('Ray Optics', [r'focal\s*length', r'\blens(es)?\b', r'prism', r'refractive\s*index', r'refraction', r'concave\s*mirror', r'convex\s*mirror', r'spherical\s*mirror', r'snell', r'total\s*internal']),
        ('Wave Optics', [r'young.?s\s*double', r'\bydse\b', r'interference', r'diffraction', r'fringe', r'polariz', r'coherent', r'slit', r'optical\s*path']),
        ('Modern Physics', [r'photoelectric', r'de[\s\-]*broglie', r'work\s*function', r'x[\s\-]*ray', r'compton', r'bohr', r'hydrogen\s*atom', r'photon', r'stopping\s*potential', r'balmer|lyman']),
        ('Nuclear Physics', [r'radioactiv', r'half[\s\-]*life', r'nucle(us|i|ar)', r'fission', r'fusion', r'binding\s*energy', r'decay\s*constant', r'alpha\s*decay|beta\s*decay', r'activity\s*of']),
        ('Thermodynamics & KTG', [r'monoatomic|diatomic|polyatomic', r'ideal\s*gas', r'adiabatic', r'isothermal', r'isobaric|isochoric', r'carnot', r'entropy', r'heat\s*engine', r'molar\s*heat', r'rms\s*speed', r'\bpv\b', r'pv\^', r'γ|', r'internal\s*energy', r'polytropic', r'piston']),
        ('Heat Transfer & Calorimetry', [r'thermal\s*conductiv', r'stefan', r'wien', r'black\s*body', r'radiation', r'calorimet', r'latent\s*heat', r'specific\s*heat', r'newton.?s\s*law\s*of\s*cooling', r'emissiv', r'thermal\s*expansion']),
        ('Electrostatics', [r'gauss.?s?\s*law', r'electric\s*flux', r'electric\s*dipole', r'point\s*charge', r'conducting\s*sphere|spherical\s*shell', r'electrostatic', r'coulomb', r'equipotential', r'charged\s*ring|charged\s*disc', r'earthing|grounded']),
        ('Capacitors', [r'capacitor', r'capacitance', r'dielectric', r'parallel\s*plate', r'rc\s*circuit']),
        ('Current Electricity', [r'potentiometer', r'wheatstone', r'galvanometer', r'ammeter', r'voltmeter', r'meter\s*bridge', r'kirchhoff', r'drift\s*velocity', r'resistor|resistance', r'ohm.?s?\s*law', r'emf\s*of', r'battery|cells?\s*in']),
        ('Magnetism & Moving Charges', [r'biot[\s\-]*savart', r'ampere.?s?\s*law', r'lorentz', r'cyclotron', r'solenoid', r'toroid', r'magnetic\s*dipole', r'magnetic\s*field', r'charged\s*particle.*magnetic', r'current\s*carrying\s*wire', r'magnetic\s*moment']),
        ('EMI & AC', [r'faraday', r'lenz', r'induced\s*emf', r'inductance|inductor', r'mutual\s*induct', r'self[\s\-]*induct', r'motional\s*emf', r'\blcr\b|\brl\b|\blc\b', r'alternating\s*current', r'resonance.*circuit', r'transformer', r'impedance', r'magnetic\s*flux', r'eddy']),
        ('SHM & Waves', [r'simple\s*harmonic|\bshm\b', r'pendulum', r'doppler', r'standing\s*wave', r'stationary\s*wave', r'organ\s*pipe', r'string\s*fixed', r'beats\b', r'sound\s*wave', r'intensity\s*of\s*sound', r'decibel', r'wave\s*equation', r'angular\s*frequency']),
        ('Fluid Mechanics', [r'buoyan', r'archimedes', r'bernoulli', r'viscos', r'stokes', r'surface\s*tension', r'capillar', r'meniscus', r'terminal\s*velocity', r'streamline', r'continuity\s*equation', r'hydrostatic', r'density\s*of\s*liquid', r'float(s|ing)?\s*in', r'reynold']),
        ('Elasticity & Properties', [r'young.?s?\s*modulus', r'bulk\s*modulus', r'shear\s*modulus', r'poisson', r'stress|strain', r'elastic\s*energy']),
        ('Gravitation', [r'gravitat', r'escape\s*velocity', r'orbital\s*velocity', r'kepler', r'satellite', r'planet(s|ary)?', r'earth.?s?\s*surface.*radius']),
        ('Rotational Motion', [r'moment\s*of\s*inertia', r'angular\s*momentum', r'torque', r'pure\s*rolling|rolling\s*without', r'rigid\s*body', r'hinge(d)?', r'disc|cylinder|sphere.*roll', r'topple|toppling', r'instantaneous\s*axis', r'angular\s*velocity', r'angular\s*acceleration']),
        ('Centre of Mass & Collisions', [r'centre\s*of\s*mass|center\s*of\s*mass', r'\bcom\b', r'collision', r'restitution', r'recoil', r'impulse', r'head[\s\-]*on', r'inelastic|elastic\s*collision', r'plank.*block|block.*plank', r'bullet.*block']),
        ('Work, Energy & Power', [r'work[\s\-]*energy', r'kinetic\s*energy', r'potential\s*energy', r'conservative\s*force', r'power\s*delivered', r'vertical\s*circle', r'spring\s*constant|stiffness\s*k', r'elongation.*spring']),
        ('Laws of Motion & Friction', [r'friction', r'pulley', r'wedge', r'incline(d)?\s*plane', r'tension\s*in', r'free\s*body', r'pseudo\s*force', r'contact\s*force', r'normal\s*reaction', r'string.*mass', r'block.*mass']),
        ('Kinematics & Vectors', [r'projectile', r'trajectory', r'relative\s*velocity', r'river.*boat|swimmer', r'retard(ing|ation)', r'acceleration', r'displacement', r'velocity[\s\-]*time', r'moving\s*on\s*x[\s\-]*axis', r'unit\s*vector', r'resultant\s*of\s*2\s*vector']),
    ],
    'Chemistry': [
        ('Electrochemistry', [r'nernst', r'electrolysis|electrolytic', r'faraday', r'galvanic', r'electrode\s*potential', r'cell\s*potential', r'molar\s*conduct', r'kohlrausch', r'emf\s*of\s*(the\s*)?cell', r'salt\s*bridge', r'electrochemical']),
        ('Chemical Kinetics', [r'first\s*order|second\s*order|zero\s*order', r'rate\s*constant', r'half[\s\-]*life', r'arrhenius', r'activation\s*energy', r'rate\s*law', r'order\s*of\s*(the\s*)?reaction', r'molecularity']),
        ('Solutions & Colligative', [r'van.?t\s*hoff', r'raoult', r'osmotic\s*pressure', r'boiling\s*point\s*elevat', r'freezing\s*point\s*depress', r'vapour\s*pressure', r'colligative', r'azeotrope', r'henry.?s?\s*law', r'ideal\s*solution', r'liquid(s)?\s*a\s*and\s*b']),
        ('Ionic Equilibrium', [r'\bph\b', r'\bpoh\b', r'pka|pkb', r'\bksp\b', r'solubility\s*product', r'simultaneous\s*solubility', r'buffer\s*solution', r'hydrolysis\s*of\s*salt', r'indicator', r'titration.*acid', r'weak\s*acid|weak\s*base', r'common\s*ion']),
        ('Chemical Equilibrium', [r'\bkp\b|\bkc\b', r'le\s*chatelier', r'equilibrium\s*constant', r'degree\s*of\s*dissociation', r'vapour\s*density', r'at\s*equilibrium']),
        ('Thermodynamics & Thermochemistry', [r'enthalpy', r'entropy', r'gibbs', r'hess.?s?\s*law', r'joule[\s\-]*thomson', r'Δh|Δg|Δs|rg|h|g', r'adiabatic|isothermal', r'carnot', r'heat\s*of\s*combustion|formation', r'reversible\s*expansion', r'spontaneous']),
        ('Gaseous State', [r'van\s*der\s*waals', r'compressibility\s*factor', r'real\s*gas', r'effusion|diffusion', r'graham', r'kinetic\s*theory', r'boyle|charles', r'ideal\s*gas', r'mean\s*free\s*path', r'root\s*mean\s*square']),
        ('Atomic Structure', [r'radial\s*(distribution|node|probability)', r'angular\s*node', r'quantum\s*number', r'bohr', r'de[\s\-]*broglie', r'heisenberg', r'schr[oö]dinger', r'orbital(s)?', r'wave\s*function', r'rydberg', r'hydrogen\s*spectrum', r'aufbau|pauli|hund']),
        ('Mole Concept & Redox', [r'hypo\s*solution', r'molarity|molality|normality', r'equivalence|equivalent', r'millimole', r'stoichiometr', r'oxidation\s*number|oxidation\s*state', r'disproportionat', r'redox', r'titrat', r'limiting\s*reagent', r'empirical\s*formula', r'molecular\s*formula']),
        ('Solid State & Surface', [r'unit\s*cell', r'\bfcc\b|\bbcc\b|\bhcp\b', r'packing\s*efficiency', r'bragg', r'schottky|frenkel', r'void(s)?', r'adsorption', r'freundlich', r'colloid', r'zeta\s*potential', r'coagulation', r'hardy[\s\-]*schulze', r'catalyst']),
        ('Coordination Compounds', [r'coordination', r'ligand(s)?', r'crystal\s*field|\bcft\b', r'chelate', r'edta', r'\[fe\(|\[co\(|\[cr\(|\[ni\(|\[pt\(|\[cu\(|\[ag\(', r'spectrochemical', r'synergic', r'spin[\s\-]*only', r'magnetic\s*moment', r'isomerism\s*in\s*complex']),
        ('Chemical Bonding', [r'hybridiz', r'vsepr', r'molecular\s*orbital|\bmot\b', r'bond\s*order', r'dipole\s*moment', r'back\s*bonding', r'hydrogen\s*bond', r'lattice\s*energy', r'fajan', r'bent.?s?\s*rule', r'paramagnetic|diamagnetic']),
        ('Metallurgy', [r'ore(s)?\b', r'mineral(s)?\b', r'froth\s*floatation', r'roasting|calcination', r'smelting', r'elligham|ellingham', r'blister\s*copper', r'bauxite|galena|cinnabar|haematite|malachite', r'zone\s*refining', r'cyanide\s*process', r'bessemer']),
        ('p-Block & s/d/f-Block', [r'oxyacid', r'sulphur|sulfur|phosphor|silicate|borax|diborane|xenon|halogen|chlorine|nitride|ozone|peroxide', r'permanganate|dichromate|kmno4|k2cr2o7', r'lanthanide|actinide', r'alkali\s*metal|alkaline\s*earth', r's[\s\-]*block|p[\s\-]*block|d[\s\-]*block', r'qualitative\s*analysis|flame\s*test|precipitat|brown\s*ring|nessler']),
        ('GOC & Stereochemistry', [r'optically?\s*active|optical\s*purity|enantiomer|diastereomer|racemic|racemiz|chiral|meso\b', r'stereoisomer|geometrical\s*isomer|conform(er|ation)', r'aromatic|anti[\s\-]*aromatic|huckel', r'basicity|acidity|pka', r'steric\s*inhibition', r'hyperconjugat|inductive\s*effect|resonance', r'carbocation|carbanion|free\s*radical', r'tautomer']),
        ('Hydrocarbons & Haloalkanes', [r'alkene|alkyne|alkane', r'\bsn1\b|\bsn2\b|\be1\b|\be2\b', r'inversion.*retention|front\s*side\s*attack', r'markovnikov', r'ozonolysis', r'wurtz|kolbe|friedel[\s\-]*crafts', r'electrophilic\s*addition|nucleophilic\s*substitut', r'grignard', r'haloalkane|alkyl\s*halide|aryl\s*halide', r'dehydrohalogen']),
        ('Oxygen & Nitrogen Compounds', [r'aldehyde|ketone|carbonyl', r'aldol|cannizzaro|perkin|reimer[\s\-]*tiemann|hoffmann|gabriel|sandmeyer|diazoni', r'carboxylic\s*acid|ester|lactone|anhydride|amide|acid\s*chloride', r'alcohol|phenol|ether|epoxide|williamson', r'amine|aniline|picramide|diazotiz', r'lialh4|nabh4|socl2|pcc|tollens|fehling|iodoform', r'haloform|clemmensen|wolff[\s\-]*kishner|baeyer']),
        ('Biomolecules & Polymers', [r'glucose|fructose|sucrose|maltose|starch|cellulose|carbohydrate|anomer|mutarotat|osazone', r'amino\s*acid|peptide|protein|isoelectric|zwitter', r'polymer|nylon|bakelite|dacron|teflon|vulcaniz', r'hio4|periodic\s*acid']),
    ],
    'Maths': [
        ('Matrices & Determinants', [r'matrix|matrices', r'determinant', r'skew[\s\-]*symmetric', r'orthogonal\s*matrix', r'adjoint|adj\(', r'invertible|singular\s*matrix', r'cayley[\s\-]*hamilton', r'trace\s*of']),
        ('Probability', [r'probabilit', r'bayes', r'conditional', r'dice|die\b|coins?|cards?\b|urn|balls?\s*drawn', r'independent\s*events?', r'random\s*variable', r'expected\s*value', r'variance']),
        ('P&C & Binomial', [r'permutat|combinat', r'number\s*of\s*ways', r'arrange(d|ment)?', r'binomial', r'coefficient\s*of\s*x', r'multinomial', r'derangement', r'divisors?\s*of', r'right\s*angled?\s*triangle.*polygon']),
        ('Vectors & 3D', [r'unit\s*vector', r'position\s*vector', r'dot\s*product|cross\s*product', r'scalar\s*triple|vector\s*triple', r'coplanar', r'collinear.*vector', r'tetrahedron', r'equation\s*of\s*(the\s*)?plane', r'skew\s*lines?', r'direction\s*cosine', r'shortest\s*distance', r'image\s*of.*plane']),
        ('Conic Sections', [r'parabola', r'ellipse', r'hyperbola', r'conic', r'foci|focus', r'directrix', r'eccentricity', r'latus\s*rectum', r'focal\s*chord', r'asymptote', r'auxiliary\s*circle']),
        ('Circles', [r'circle(s)?\b', r'chord\s*of\s*contact', r'radical\s*axis', r'common\s*tangent', r'circumcircle|incircle', r'orthogonal\s*circle', r'director\s*circle', r'cyclic\s*quadrilateral']),
        ('Straight Lines', [r'straight\s*line', r'pair\s*of\s*(straight\s*)?lines?', r'orthocentre|centroid|circumcentre|incentre', r'angle\s*bisector', r'slope\s*of', r'distance\s*of.*line']),
        ('Complex Numbers', [r'complex\s*number', r'arg\(|argument', r'modulus.*z\b|\|z', r'cube\s*roots?\s*of\s*unity', r'roots?\s*of\s*unity', r'de\s*moivre', r'imaginary\s*part|real\s*part', r'conjugate']),
        ('Quadratic & Equations', [r'quadratic', r'roots?\s*of\s*(the\s*)?equation', r'polynomial', r'discriminant', r'vieta', r'common\s*root', r'cubic|biquadratic', r'real\s*roots?']),
        ('Sequences & Series', [r'arithmetic\s*progression|\ba\.p\.?\b', r'geometric\s*progression|\bg\.p\.?\b', r'harmonic\s*progression|\bh\.p\.?\b', r'\bam\b.*\bgm\b|am[\s\-]*gm', r'telescop', r'sum\s*of\s*the\s*series', r'infinite\s*series', r'∑|']),
        ('Differential Equations', [r'differential\s*equation', r'dy\s*/?\s*dx', r'y.?[\+\-].*=.*x', r'integrating\s*factor', r'order\s*and\s*degree', r'curve\s*satisf']),
        ('Definite Integration & Area', [r'∫|', r'definite\s*integral', r'area\s*(bounded|enclosed|of\s*the\s*region)', r'leibniz|newton[\s\-]*leibniz', r'limit\s*of\s*a?\s*sum', r'reduction\s*formula']),
        ('Indefinite Integration', [r'antiderivative|primitive', r'indefinite\s*integral', r'dx\s*/']),
        ('Limits, Continuity & Diff.', [r'lim\s*|limit\s*of', r'continu(ous|ity)', r'differentiab', r'left\s*hand|right\s*hand', r'greatest\s*integer|fractional\s*part']),
        ('AOD (Maxima / Tangents)', [r'local\s*(min|max)', r'global\s*(min|max)', r'increasing\s*function|decreasing\s*function', r'monoton', r'tangent\s*and\s*normal|equation\s*of\s*tangent', r'rolle|lagrange|mean\s*value', r'inflection', r'concav', r'subtangent|subnormal', r'rate\s*of\s*change', r'least\s*value|maximum\s*value|minimum\s*value']),
        ('Functions & Sets', [r'domain|range\s*of', r'one[\s\-]*one|onto|biject|inject|surject', r'inverse\s*function', r'composite\s*function', r'periodic\s*function', r'even\s*function|odd\s*function', r'equivalence\s*relation', r'reflexive|symmetric|transitive', r'functional\s*equation', r'subset|set\s*a\s*=']),
        ('Trigonometry & SOT', [r'inverse\s*trig', r'sin[\s\-]*1|cos[\s\-]*1|tan[\s\-]*1|arcsin|arctan', r'triangle\s*abc|∠b|b|sides?\s*of\s*a\s*triangle', r'sine\s*rule|cosine\s*rule', r'sin\s*\(|cos\s*\(|tan\s*\(|cot\s*\(|sec\s*\(|cosec', r'general\s*solution.*trig']),
    ],
}

def infer_chapter(subj, q_text, s_text=''):
    text = (q_text + ' ' + s_text[:400]).lower()
    best_chap = None
    best_score = 0
    # Weight question text higher than solution text
    q_low = q_text.lower()
    s_low = s_text[:500].lower()
    for chap, patterns in CHAPTER_RULES.get(subj, []):
        sc = 0
        for pat in patterns:
            if re.search(pat, q_low):
                sc += 3
            elif re.search(pat, s_low):
                sc += 1
        if sc > best_score:
            best_score = sc
            best_chap = chap
    if best_chap:
        return best_chap
    return {'Physics': 'General Physics', 'Chemistry': 'General Chemistry', 'Maths': 'General Maths'}[subj]


# ---------------------------------------------------------------------------
# PDF Helpers
# ---------------------------------------------------------------------------
def find_pdf(prefix, subj):
    for f in sorted(os.listdir(SRC)):
        if f.startswith(prefix) and subj.lower() in f.lower() and f.endswith('.pdf'):
            return os.path.join(SRC, f)
    return None

def is_hf_block(txt, y0, y1, is_brilliant):
    low = txt.lower().strip()
    if not low:
        return True
    if y1 < 55 and ('rank enhancer' in low or 'jee advanced' in low or 'mathboletoh' in low):
        return True
    if y0 > 798 and ('mathboletoh' in low or 'rank enhancer' in low or 'jee advanced' in low):
        return True
    if is_brilliant and y1 < 92 and ('brilliant' in low or 'solutions' in low or 'paper-' in low):
        return True
    if is_brilliant and y0 > 774 and ('delhi office' in low or 'kalu sarai' in low or 'azad apartments' in low):
        return True
    return False

def classify_section(title_txt):
    low = title_txt.lower()
    if 'single correct' in low or 'only one is correct' in low or 'straight objective' in low:
        return ('Single', 'single', 'single')
    if 'multiple correct' in low or 'one or more' in low:
        return ('Multi', 'multi', 'multi')
    if 'reasoning' in low or 'assertion' in low:
        return ('Single', 'single', 'reason')
    if 'comprehension' in low or 'paragraph' in low or 'passage' in low:
        return ('Para', 'single', 'para')
    if 'matrix' in low or 'match' in low:
        return ('Match', 'match', 'match')
    if 'integer' in low or 'numerical' in low or 'subjective' in low:
        return ('Num', 'num', 'num')
    return None

def doc_has_brilliant(doc):
    for p in doc:
        if 'Brilliant Tutorials' in p.get_text():
            return True
    return False

def extract_lines(doc):
    """Extract ordered line records across the whole doc, excluding H/F."""
    is_brilliant = doc_has_brilliant(doc)
    lines = []
    for pi, page in enumerate(doc):
        blocks = page.get_text('dict')['blocks']
        for b in blocks:
            if b['type'] != 0:
                continue
            for l in b['lines']:
                spans = [s for s in l['spans'] if s['text']]
                txt = ''.join(s['text'] for s in spans).strip()
                if not txt:
                    continue
                x0, y0, x1, y1 = l['bbox']
                if is_hf_block(txt, y0, y1, is_brilliant):
                    continue
                # Skip top subject banner on page 1
                if pi == 0 and y1 < 130 and txt.upper() in ('PHYSICS', 'CHEMISTRY', 'MATHEMATICS', 'MATHS'):
                    continue
                first_sp = next((s for s in spans if s['text'].strip()), spans[0])
                font = first_sp['font']
                bold = ('Bold' in font) or ('Heavy' in font)
                size = first_sp['size']
                lines.append({
                    'p': pi, 'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1,
                    'txt': txt, 'bold': bold, 'font': font, 'size': size,
                    'spans': spans
                })
    lines.sort(key=lambda r: (r['p'], round(r['y0'], 1), r['x0']))
    return lines, is_brilliant


def parse_document_structure(doc, is_sol=False):
    """
    Parse sections, passages (for Q PDFs), and individual question/solution
    items with exact vertical slice spans [(page_idx, y_top, y_bot), ...].
    """
    lines, is_brilliant = extract_lines(doc)
    n_pages = len(doc)
    y_min_default = 90.0 if is_brilliant else 52.0
    y_max_default = 774.0 if is_brilliant else 800.0

    # 1. Identify section header markers
    events = []  # {'kind': 'sec'|'para'|'q', ...}
    cur_sec = None  # tuple (schema_sec, qtype, sec_kind)
    cur_sec_idx = -1
    seen_q_in_sec = set()
    last_q_in_sec = 0

    i = 0
    while i < len(lines):
        ln = lines[i]
        txt = ln['txt']
        low = txt.lower()

        # Detect SECTION header
        if re.match(r'^section\s*[–—−\-]?\s*[ivx1-5]+\s*$', low) or \
           (ln['bold'] and re.match(r'^section\s*[–—−\-]', low) and len(txt) < 35):
            # Look ahead up to 4 lines on same page for subtitle
            sub_cls = None
            end_y = ln['y1']
            for k in range(1, 5):
                if i + k < len(lines) and lines[i + k]['p'] == ln['p'] and lines[i + k]['y0'] - ln['y1'] < 45:
                    cand = lines[i + k]
                    c = classify_section(cand['txt'])
                    if c:
                        sub_cls = c
                        end_y = max(end_y, cand['y1'])
                        break
            if sub_cls is None:
                # Some sections omit subtitle; infer strictly using exact section phrases (not bare words like 'match')
                look_txt = ' '.join(lines[i + k]['txt'].lower() for k in range(1, min(12, len(lines) - i))
                                    if lines[i + k]['p'] == ln['p'])
                if re.search(r'multiple\s+correct|one\s+or\s+more', look_txt):
                    sub_cls = ('Multi', 'multi', 'multi')
                elif re.search(r'single\s+correct|only\s+one\s+is\s+correct', look_txt):
                    sub_cls = ('Single', 'single', 'single')
                elif re.search(r'comprehension\s+type|paragraph\s+for\s+question|passage\s*[–—\-]', look_txt):
                    sub_cls = ('Para', 'single', 'para')
                elif re.search(r'matrix[\s\-−–]*match|match\s+the\s+following', look_txt):
                    sub_cls = ('Match', 'match', 'match')
                elif re.search(r'integer\s+answer|numerical\s+type|subjective\s+or\s+numerical', look_txt):
                    sub_cls = ('Num', 'num', 'num')
                elif re.search(r'statement[\s\-]*1|reasoning\s+type|assertion[\s\-]*reason', look_txt):
                    sub_cls = ('Single', 'single', 'reason')
                elif re.search(r'section\s*[–—−\-]?\s*iii\b', low):
                    # Section III without subtitle in these papers is Reasoning Type (Assertion-Reason)
                    sub_cls = ('Single', 'single', 'reason')
            if sub_cls:
                cur_sec = sub_cls
                cur_sec_idx += 1
                seen_q_in_sec = set()
                last_q_in_sec = 0
                events.append({
                    'kind': 'sec', 'p': ln['p'], 'y0': ln['y0'], 'y1': end_y,
                    'sec': cur_sec, 'sec_idx': cur_sec_idx, 'txt': txt
                })
                i += 1
                continue

        # Detect "Space for work" stop marker (cuts off giant blank rough-work boxes on Integer pages!)
        if not is_sol and re.match(r'^space\s+for\s+(rough\s+)?work\b', low):
            events.append({
                'kind': 'stop', 'p': ln['p'], 'y0': ln['y0'], 'y1': ln['y1'],
                'x0': ln['x0'], 'x1': ln['x1'],
                'sec_idx': cur_sec_idx, 'txt': txt
            })
            i += 1
            continue

        # Detect Comprehension Passage header (Q PDFs only)
        if not is_sol and cur_sec and cur_sec[2] == 'para':
            mp = re.search(r'(?:paragraph|passage)\s+for\s+question\s+nos?\.?\s*(\d{1,2})\s*(?:to|-|–|&)\s*(\d{1,2})', low)
            if not mp:
                mp = re.search(r'(?:write[\s\-]*up|comprehension)\s*[-–:]?\s*(?:i|ii|iii|1|2|3)?\s*.*?\b(\d{1,2})\s*(?:to|-|–)\s*(\d{1,2})', low)
            if mp and ln['x0'] < 130:
                q_a, q_b = int(mp.group(1)), int(mp.group(2))
                if 1 <= q_a < q_b <= 25:
                    events.append({
                        'kind': 'para', 'p': ln['p'], 'y0': ln['y0'], 'y1': ln['y1'],
                        'q_start': q_a, 'q_end': q_b, 'sec_idx': cur_sec_idx, 'txt': txt
                    })
                    i += 1
                    continue

        # Detect Question Anchor
        if cur_sec is not None and ln['x0'] < 95 and ln['bold']:
            sec_kind = cur_sec[2]
            qn = None
            m = re.match(r'^(\d{1,2})\.\s*(.*)$', txt)
            if m:
                cand_n = int(m.group(1))
                # Check the bold font is actually on the number span (handles "12." split as ["12", ". "], "12. Statement-1:", or "16. (d)")
                first_sp = next((s for s in ln['spans'] if s['text'].strip()), None)
                if first_sp and re.match(r'^\d{1,2}(?:\.(?:\s|$)|$)', first_sp['text'].strip()):
                    qn = cand_n
            elif sec_kind in ('match', 'num') and re.match(r'^[1-5]$', txt):
                # Handles P6 Physics Matrix Q1 (bold "1" without dot)
                if not is_sol:
                    qn = int(txt)

            if qn is not None and 1 <= qn <= 25 and qn not in seen_q_in_sec:
                # Guard against false positives (e.g. a numbered list inside an instruction/solution):
                # For Match/Num, qn starts at 1 and increases gently (1..6)
                # For Single/Multi/Reason/Para, qn continues from previous section (e.g. 1..18)
                ok = True
                if sec_kind in ('match', 'num') and qn > 6:
                    ok = False
                if seen_q_in_sec and qn < last_q_in_sec:
                    ok = False
                if not seen_q_in_sec and last_q_in_sec == 0:
                    # Wait: ignore bullet "1." inside section instructions if a bold Q starts later?
                    # Instructions in these PDFs never start with bold "1." at x0 < 95.
                    pass
                # Also skip "1. 2. 3." inside Matrix-Match bubble diagram!
                if sec_kind == 'match' and not is_sol and re.match(r'^1\s+2\s+3', txt):
                    ok = False
                if ok:
                    seen_q_in_sec.add(qn)
                    last_q_in_sec = qn
                    events.append({
                        'kind': 'q', 'p': ln['p'], 'x0': ln['x0'], 'y0': ln['y0'], 'y1': ln['y1'],
                        'raw_num': qn, 'sec': cur_sec, 'sec_idx': cur_sec_idx, 'txt': txt
                    })
        i += 1

    # Also catch Reasoning Directions block (between SECTION-III header and first Q)
    # Build items with slice spans
    def make_slices(p0, y0, p1, y1):
        """Return list of (page_idx, y_top, y_bot) between (p0, y0) and (p1, y1)."""
        out = []
        if p0 == p1:
            if y1 - y0 > 8:
                out.append((p0, max(y_min_default, y0), min(y_max_default, y1)))
        else:
            out.append((p0, max(y_min_default, y0), y_max_default))
            for mid in range(p0 + 1, p1):
                out.append((mid, y_min_default, y_max_default))
            if y1 - y_min_default > 8:
                out.append((p1, y_min_default, min(y_max_default, y1)))
        return out

    # For each event, end is the start of the NEXT event (or end of doc content)
    last_page = n_pages - 1
    last_y = y_max_default
    # Find actual lowest content y on last page
    last_p_lines = [ln['y1'] for ln in lines if ln['p'] == last_page]
    if last_p_lines:
        last_y = min(y_max_default, max(last_p_lines) + 8)

    items = []
    passages = {}  # (sec_idx, q_num) -> slices
    for idx, ev in enumerate(events):
        stop_mask = None
        if idx + 1 < len(events):
            nxt = events[idx + 1]
            if nxt['kind'] == 'stop':
                # Preserve full equation descenders/subscripts right above "Space for work"
                # (often only 0.3-3pt gap!) and clip cleanly at top of the "Space for work" line
                end_p, end_y = nxt['p'], nxt['y0'] + 4
                stop_mask = (nxt['p'], nxt['x0'] - 3, nxt['y0'] + 1, nxt['x1'] + 3, nxt['y1'] + 4)
            else:
                end_p, end_y = nxt['p'], nxt['y0'] - 4
            if end_y < y_min_default + 6:
                # Next event starts right at top of page -> end at bottom of prev page
                end_p = max(ev['p'], nxt['p'] - 1)
                end_y = y_max_default
        else:
            end_p, end_y = last_page, last_y

        slices = make_slices(ev['p'], ev['y0'] - 4, end_p, end_y)
        # Collect text inside these slices
        ev_text_lines = []
        for (sp, sy0, sy1) in slices:
            for ln in lines:
                if ln['p'] == sp and sy0 - 2 <= (ln['y0'] + ln['y1']) / 2 <= sy1 + 2:
                    ev_text_lines.append(ln['txt'])
        full_txt = ' '.join(ev_text_lines)

        if ev['kind'] == 'para':
            for qn in range(ev['q_start'], ev['q_end'] + 1):
                passages[(ev['sec_idx'], qn)] = {'slices': slices, 'range': f"{ev['q_start']}_{ev['q_end']}", 'text': full_txt}
        elif ev['kind'] == 'q':
            schema_sec, qtype, sec_kind = ev['sec']
            item_lines = [ln for (sp, sy0, sy1) in slices for ln in lines
                          if ln['p'] == sp and sy0 - 2 <= (ln['y0'] + ln['y1']) / 2 <= sy1 + 2]
            # Capture exact text on the same horizontal row as the anchor (immune to fraction numerator y-sort!)
            anchor_row = sorted(
                [ln for ln in lines if ln['p'] == ev['p'] and abs(ln['y0'] - ev['y0']) <= 10.0 and ln['x0'] >= ev['x0'] - 3],
                key=lambda r: r['x0']
            )
            anchor_row_txt = ' '.join(ln['txt'] for ln in anchor_row)
            items.append({
                'raw_num': ev['raw_num'],
                'section': schema_sec,
                'type': qtype,
                'sec_kind': sec_kind,
                'sec_idx': ev['sec_idx'],
                'start_page': ev['p'],
                'anchor_row': anchor_row_txt,
                'slices': slices,
                'stop_mask': stop_mask,
                'text': full_txt,
                'lines': item_lines,
            })
    return items, passages, is_brilliant


# ---------------------------------------------------------------------------
# Rendering & Auto-Trimming
# ---------------------------------------------------------------------------
def trim_whitespace(im, pad=PAD_PX, bg_thresh=246):
    """Trim pure/near-white borders cleanly and re-add `pad` px white margin."""
    gray = im.convert('L')
    # Map near-white to 255, ink to <255
    mask = gray.point(lambda p: 0 if p >= bg_thresh else 255)
    bbox = mask.getbbox()
    if not bbox:
        return None
    x0, y0, x1, y1 = bbox
    w, h = x1 - x0, y1 - y0
    if w < 24 or h < 10:
        return None
    cropped = im.crop((x0, y0, x1, y1))
    canvas = Image.new('RGB', (w + 2 * pad, h + 2 * pad), (255, 255, 255))
    canvas.paste(cropped, (pad, pad))
    return canvas

def render_slices(doc, slices, is_brilliant, horizontal_trim=True, stop_mask=None):
    """Render list of (page_idx, y0, y1) bands -> list of trimmed PIL Images."""
    y_min = 90.0 if is_brilliant else 44.0
    y_max = 774.0 if is_brilliant else 804.0
    imgs = []
    # Consistent horizontal margins per page avoid jittery narrow crops (e.g. a tiny "Ans. 3")
    for (pi, sy0, sy1) in slices:
        page = doc[pi]
        cy0 = max(y_min, sy0)
        cy1 = min(y_max, min(page.rect.height, sy1))
        if cy1 - cy0 < 10:
            continue
        clip = pymupdf.Rect(18, cy0, page.rect.width - 18, cy1)
        pix = page.get_pixmap(matrix=pymupdf.Matrix(RENDER_SCALE, RENDER_SCALE), clip=clip, alpha=False)
        im = Image.frombytes('RGB', [pix.width, pix.height], pix.samples)
        if stop_mask and stop_mask[0] == pi:
            # Paint out any top edge of "Space for work" text/rule without shaving equation subscripts above
            from PIL import ImageDraw
            dr = ImageDraw.Draw(im)
            mx0 = int((stop_mask[1] - clip.x0) * RENDER_SCALE)
            my0 = max(0, int((stop_mask[2] - clip.y0) * RENDER_SCALE))
            mx1 = int((stop_mask[3] - clip.x0) * RENDER_SCALE)
            my1 = min(im.height, int((stop_mask[4] - clip.y0) * RENDER_SCALE))
            if my1 > my0 and mx1 > mx0:
                dr.rectangle([mx0, my0, mx1, my1], fill=(255, 255, 255))
        trimmed = trim_whitespace(im, pad=PAD_PX)
        if trimmed is None:
            continue
        # Ensure minimum readable width when image is a tiny single-line answer (keeps layout tidy)
        imgs.append(trimmed)
    return imgs

def save_slice_images(imgs, base_name):
    """
    Stitch multiple vertical slices into ONE crisp image when total height <= MAX_STITCH_H,
    otherwise emit multiple WebP files. Returns list of relative paths ("slices/...").
    """
    if not imgs:
        return []
    rel_paths = []
    groups = []
    cur = []
    cur_h = 0
    max_w = max(im.width for im in imgs)
    for im in imgs:
        if cur and cur_h + im.height > MAX_STITCH_H:
            groups.append(cur)
            cur = [im]
            cur_h = im.height
        else:
            cur.append(im)
            cur_h += im.height
    if cur:
        groups.append(cur)

    for gi, grp in enumerate(groups):
        if len(grp) == 1:
            final = grp[0]
        else:
            # Align left with subtle 6px vertical gap on white canvas
            gw = max(im.width for im in grp)
            gh = sum(im.height for im in grp) + 6 * (len(grp) - 1)
            final = Image.new('RGB', (gw, gh), (255, 255, 255))
            y = 0
            for im in grp:
                final.paste(im, (0, y))
                y += im.height + 6
        # Ensure crisp target width <= 1140px
        if final.width > 1140:
            ratio = 1140.0 / final.width
            final = final.resize((1140, max(32, int(round(final.height * ratio)))), Image.LANCZOS)
        # Pad very short single-line images (e.g. "16. (d)") to >= 44px height & >= 240px width
        # so they are legible, crisp, never clipped, and always well over 1KB
        if final.height < 44 or final.width < 240:
            tw = max(240, final.width)
            th = max(48, final.height)
            padded = Image.new('RGB', (tw, th), (255, 255, 255))
            padded.paste(final, (0, (th - final.height) // 2))
            final = padded
        fname = f'{base_name}.webp' if len(groups) == 1 else f'{base_name}_{gi+1}.webp'
        fpath = os.path.join(SLICES_DIR, fname)
        final.save(fpath, 'WEBP', quality=WEBP_QUALITY, method=4)
        # Guarantee >1KB if WebP compresses a tiny 1-line text box tightly
        if os.path.getsize(fpath) < 1100:
            final.save(fpath, 'WEBP', lossless=True)
        rel_paths.append(f'slices/{fname}')
    return rel_paths


# ---------------------------------------------------------------------------
# Answer Key Parser (handles ALL 3 subjects + ALL 6 section types!)
# ---------------------------------------------------------------------------
def clean_choice_letters(raw):
    letters = sorted(set(re.findall(r'[a-dA-D]', raw)))
    return ','.join(l.upper() for l in letters)

def parse_matrix_ans(text):
    """Parse Matrix-Match answer like 'A – (4, 5); B – (1, 2, 3); (C) – 1, 2, 5; (D) – (3, 4)'."""
    # Strip question number prefix like '1. '
    t = re.sub(r'^\s*\d{1,2}\.\s*', '', text)
    parts = {}
    # Find (A) - ... or A - ... up to next (B)/B/;
    for m in re.finditer(r'\(?([A-D])\)?\s*[–—−\-:]\s*\(?([1-5p-tP-T,\sand]+)\)?', t):
        row = m.group(1).upper()
        vals = re.findall(r'[1-5]|[p-tP-T]', m.group(2))
        if vals and row not in parts:
            parts[row] = ','.join(dict.fromkeys(v.lower() if v.isalpha() else v for v in vals))
    if len(parts) >= 2:
        ordered = [f'{k}:{parts[k]}' for k in ['A', 'B', 'C', 'D'] if k in parts]
        return '; '.join(ordered)
    return ''

def parse_answer_key(sol_item, qtype):
    if sol_item is None:
        return ''
    text = sol_item['text']
    anchor_row = sol_item.get('anchor_row', '').strip()
    rn = sol_item.get('raw_num', 0)
    lines = [l['txt'].strip() for l in sol_item['lines'] if l['txt'].strip()]
    joined_tail = ' '.join(lines[-6:]) if lines else text

    if qtype == 'match':
        return parse_matrix_ans(text)

    if qtype == 'num':
        # 1. Explicit "Ans. 9", "Ans: 4", "Ans = 1.5", "Answer: 3" (prefer LAST occurrence)
        matches = list(re.finditer(r'(?:ans(?:wer)?\.?\s*[:=]?\s*\(?\s*(-?\d+(?:\.\d+)?)\s*\)?)', text, re.I))
        if matches:
            return matches[-1].group(1)
        # 2. " = 6.0" / " n = 4" / " pH = 6.0" (handles S1 Chemistry Integer!)
        matches = list(re.finditer(r'[∴]\s*[a-zA-Z]{0,3}\s*=\s*(-?\d+(?:\.\d+)?)', text))
        if matches:
            return matches[-1].group(1)
        # 3. "pH  = 6.0" (symbol before therefore!)
        matches = list(re.finditer(r'[∴]\s*=\s*(-?\d+(?:\.\d+)?)', text))
        if matches:
            return matches[-1].group(1)
        # 4. Standalone " 4" or " 9." near tail
        matches = list(re.finditer(r'[∴]\s*\(?\s*(-?\d+(?:\.\d+)?)\s*\)?\s*\.?\s*$', joined_tail))
        if matches:
            return matches[-1].group(1)
        # 5. "needed are 9." / "is 9." / "number of ... = 9" at very end
        m = re.search(r'(?:are|is|equals?|be)\s+(\d{1,2})\s*\.?\s*$', joined_tail, re.I)
        if m:
            return m.group(1)
        # 6. Tail line standalone integer/decimal
        for ln in reversed(lines[-3:]):
            m = re.match(r'^(?:[∴]|ans\.?)?\s*\(?\s*(-?\d+(?:\.\d+)?)\s*\)?\.?$', ln, re.I)
            if m:
                return m.group(1)
        # 7. Leading "1. (4)"
        m = re.match(rf'^{rn}\.\s*\(\s*(-?\d+(?:\.\d+)?)\s*\)', anchor_row)
        if m:
            return m.group(1)
        return ''

    if qtype == 'multi':
        multi_pat = r'(?:\(\s*[a-dA-D](?:\s*(?:,|&|and)\s*[a-dA-D])*\s*\)(?:\s*(?:,|&|and)\s*)?)+'
        # 1. Exact anchor row: "9. (a, b, c)" or "12. (a), (d)" or "5. (a), (b)"
        m = re.match(rf'^{rn}\.\s*({multi_pat})', anchor_row)
        if m:
            ans = clean_choice_letters(m.group(1))
            if ans:
                return ans
        # 2. Anywhere right after "{rn}." in text (in case anchor row split)
        m = re.search(rf'(?:^|\s){rn}\.\s*({multi_pat})', text[:220])
        if m:
            ans = clean_choice_letters(m.group(1))
            if ans:
                return ans
        # 3. End of solution: " (a)(b) and(d)" / " (a) and (b)" / " (a, b, c)" / "Ans. (a, b)"
        matches = list(re.finditer(rf'(?:[∴]|ans(?:wer)?\.?\s*[:=]?)\s*({multi_pat})', text, re.I))
        if matches:
            ans = clean_choice_letters(matches[-1].group(1))
            if ans:
                return ans
        # 4. Standalone choice tuple near tail
        for ln in reversed(lines[-5:]):
            m = re.match(rf'^[∴]?\s*({multi_pat})\s*\.?$', ln, re.I)
            if m:
                ans = clean_choice_letters(m.group(1))
                if ans:
                    return ans
        return ''

    # Single / Reasoning / Para
    # 1. Exact anchor row: "1. (a)" or "12. (d)" or "16. (d)" (IMMUNE to fraction numerator sorting!)
    m = re.match(rf'^{rn}\.\s*\(\s*([a-dA-D])\s*\)', anchor_row)
    if m:
        return m.group(1).upper()
    # 2. Near "{rn}. (x)" inside first 220 chars of text
    m = re.search(rf'(?:^|\s){rn}\.\s*\(\s*([a-dA-D])\s*\)', text[:260])
    if m:
        return m.group(1).upper()
    # 3. Explicit " (b)" or "Ans. (c)" (prefer LAST occurrence!)
    matches = list(re.finditer(r'(?:[∴]|ans(?:wer)?\.?\s*[:=]?)\s*\(\s*([a-dA-D])\s*\)', text, re.I))
    if matches:
        return matches[-1].group(1).upper()
    # 4. Standalone "(b)" on last 4 lines (Physics often puts "(b)" on its own line!)
    for ln in reversed(lines[-4:]):
        m = re.match(r'^[∴]?\s*\(\s*([a-dA-D])\s*\)\s*\.?$', ln)
        if m:
            return m.group(1).upper()
    # 5. "Option (b) is correct" / "choice (c)"
    m = re.search(r'(?:option|choice|answer)\s*(?:is)?\s*\(?\s*([a-dA-D])\s*\)?', joined_tail, re.I)
    if m:
        return m.group(1).upper()
    # 6. "Ans. B" / "Ans: C"
    m = re.search(r'ans(?:wer)?\.?\s*[:=]\s*([a-dA-D])\b', text, re.I)
    if m:
        return m.group(1).upper()
    # 7. Check anchor_row for any leading "(a)".."(d)"
    m = re.search(r'\(\s*([a-dA-D])\s*\)', anchor_row[:28])
    if m:
        return m.group(1).upper()
    return ''


# ---------------------------------------------------------------------------
# Multi-signal Difficulty / Doability & ROI Score
# ---------------------------------------------------------------------------
def compute_difficulty(subject, section, qtype, sec_kind, sol_len, sol_h_px, has_sol):
    pts = 0.0
    if qtype == 'single':
        if sec_kind == 'reason':
            pts += 0.35
        elif sec_kind == 'para':
            pts += 0.75
        else:
            pts += 0.0
    elif qtype == 'num':
        pts += 1.0
    elif qtype == 'multi':
        pts += 1.85
    elif qtype == 'match':
        pts += 2.1

    # Solution text length proxy
    if has_sol and sol_len > 0:
        if sol_len <= 240:
            pts += 0.0
        elif sol_len <= 520:
            pts += 0.75
        elif sol_len <= 900:
            pts += 1.45
        else:
            pts += 2.15
    else:
        pts += 0.9

    # Visual height proxy (captures equation-heavy / diagram-heavy derivations)
    if sol_h_px > 950:
        pts += 0.7
    elif sol_h_px > 550:
        pts += 0.35

    # Subject ROI tweak: conceptual Chem singles are generally fastest marks
    if subject == 'Chemistry' and qtype in ('single',) and sol_len < 480:
        pts -= 0.35
    elif subject == 'Maths' and qtype in ('multi', 'match') and sol_len > 500:
        pts += 0.3

    if pts <= 1.25:
        diff = 'doable'
    elif pts <= 2.55:
        diff = 'mod'
    else:
        diff = 'hard'

    # ROI score 18..96 (higher = better marks-per-minute)
    roi = int(round(max(18, min(96, 94 - pts * 17.5))))
    return diff, roi


def make_preview(text):
    t = re.sub(r'^\s*\d{1,2}\.\s*', '', text)
    # Remove weird private-use glyph chars and collapse whitespace
    t = re.sub(r'[\uf000-\uf8ff]', ' ', t)
    t = re.sub(r'\s+', ' ', t).strip()
    if len(t) > 110:
        cut = t[:108].rsplit(' ', 1)[0]
        t = (cut if len(cut) > 60 else t[:108]).rstrip(' ,;:') + '…'
    return t


# ---------------------------------------------------------------------------
# Main Pipeline
# ---------------------------------------------------------------------------
def main():
    # Load existing adv_data.js for full-page fallbacks
    fallback_map = {}
    with open(ADV_DATA_PATH, 'r', encoding='utf-8') as f:
        raw = f.read().strip()
    adv_data = json.loads(raw[len('window.ADV_DATA = '):].rstrip(';'))
    for p in adv_data['papers']:
        for s in p['subjects']:
            fallback_map[(p['paper'], s['subject'])] = (s['qPages'], s['sPages'])

    all_questions = []
    tot_sol = tot_key = tot_d = tot_m = tot_h = 0

    print(f"{'Paper':<15} | {'Qs':>3} | {'Qimg':>4} | {'Simg':>4} | {'Keys':>4} | {'D/M/H':>11} | Missing Keys")
    print('-' * 82)

    for paper in range(1, 7):
        for subj in ['Physics', 'Chemistry', 'Maths']:
            p_path = find_pdf(f'P{paper}_', subj)
            s_path = find_pdf(f'S{paper}_', subj)
            if not p_path or not s_path:
                print(f'MISSING P{paper} {subj}')
                continue

            q_doc = pymupdf.open(p_path)
            s_doc = pymupdf.open(s_path)

            q_items, q_passages, q_brill = parse_document_structure(q_doc, is_sol=False)
            s_items, _, s_brill = parse_document_structure(s_doc, is_sol=True)

            # Build lookup for solution items by (sec_kind, raw_num)
            # Note: map 'single'/'reason' flexibly just in case a section title differed slightly
            s_lookup = {}
            for si in s_items:
                key = (si['sec_kind'], si['raw_num'])
                if key not in s_lookup:
                    s_lookup[key] = si
                # Also allow raw_num fallback for non-resetting sections (Single/Multi/Reason/Para)
                if si['sec_kind'] in ('single', 'multi', 'reason', 'para'):
                    s_lookup[('main', si['raw_num'])] = si

            # Render shared comprehension passages once per (sec_idx, range)
            rendered_passages = {}
            for (sec_idx, qn), pinfo in q_passages.items():
                pkey = (sec_idx, pinfo['range'])
                if pkey not in rendered_passages:
                    p_imgs = render_slices(q_doc, pinfo['slices'], q_brill)
                    base = f"para_p{paper}_{SUBJ_CODE[subj]}_{pinfo['range']}"
                    rendered_passages[pkey] = save_slice_images(p_imgs, base)

            q_pages, s_pages = fallback_map.get((paper, subj), ([], []))

            p_cnt = p_qimg = p_simg = p_keys = p_d = p_m = p_h = 0
            miss_keys = []

            for idx, qi in enumerate(q_items, start=1):
                q_num = idx
                qid = f"p{paper}_{SUBJ_CODE[subj]}_{q_num:02d}"

                # Match solution item (skip mismatched section swap specifically in P4 Physics Q5..12!)
                si = s_lookup.get((qi['sec_kind'], qi['raw_num']))
                if si is None and qi['sec_kind'] in ('single', 'multi', 'reason', 'para'):
                    if not (paper == 4 and subj == 'Physics' and qi['raw_num'] in range(5, 13)):
                        si = s_lookup.get(('main', qi['raw_num']))

                # Render Question slice(s)
                q_pil = render_slices(q_doc, qi['slices'], q_brill, stop_mask=qi.get('stop_mask'))
                q_saved = save_slice_images(q_pil, f"q_{qid}")
                # Prepend shared Comprehension passage image if applicable
                pinfo = q_passages.get((qi['sec_idx'], qi['raw_num']))
                if pinfo:
                    p_paths = rendered_passages.get((qi['sec_idx'], pinfo['range']), [])
                    q_imgs = p_paths + q_saved
                else:
                    q_imgs = q_saved

                # Render Solution slice(s)
                s_imgs = []
                sol_h_px = 0
                if si is not None:
                    s_pil = render_slices(s_doc, si['slices'], s_brill)
                    sol_h_px = sum(im.height for im in s_pil)
                    s_imgs = save_slice_images(s_pil, f"s_{qid}")

                # Answer Key
                ans = parse_answer_key(si, qi['type'])
                has_key = bool(ans)

                # Chapter & Difficulty
                sol_text = si['text'] if si else ''
                chapter = infer_chapter(subj, qi['text'], sol_text)
                diff, roi = compute_difficulty(
                    subj, qi['section'], qi['type'], qi['sec_kind'],
                    len(sol_text), sol_h_px, bool(s_imgs)
                )

                # Fallback full page paths
                fq = q_pages[min(qi['start_page'], len(q_pages) - 1)] if q_pages else ''
                fs = s_pages[min(si['start_page'], len(s_pages) - 1)] if (si and s_pages) else (s_pages[0] if s_pages else '')

                rec = {
                    'id': qid,
                    'paper': paper,
                    'subject': subj,
                    'qNum': q_num,
                    'section': qi['section'],
                    'type': qi['type'],
                    'ans': ans,
                    'hasKey': has_key,
                    'difficulty': diff,
                    'roiScore': roi,
                    'chapter': chapter,
                    'qImgs': q_imgs,
                    'sImgs': s_imgs,
                    'fullQPage': fq,
                    'fullSPage': fs,
                    'preview': make_preview(qi['text']),
                }
                all_questions.append(rec)

                p_cnt += 1
                if q_imgs: p_qimg += 1
                if s_imgs: p_simg += 1; tot_sol += 1
                if has_key: p_keys += 1; tot_key += 1
                else: miss_keys.append(f"{q_num}({qi['type']}:r{qi['raw_num']})")
                if diff == 'doable': p_d += 1; tot_d += 1
                elif diff == 'mod': p_m += 1; tot_m += 1
                else: p_h += 1; tot_h += 1

            q_doc.close()
            s_doc.close()
            mk_str = ','.join(miss_keys) if miss_keys else '-'
            print(f"P{paper} {subj:<12} | {p_cnt:>3} | {p_qimg:>4} | {p_simg:>4} | {p_keys:>4} | {p_d:>3}/{p_m:>3}/{p_h:>3} | {mk_str}")

    payload = {
        'meta': {
            'totalQs': len(all_questions),
            'totalWithSol': tot_sol,
            'totalWithKey': tot_key,
            'doable': tot_d,
            'mod': tot_m,
            'hard': tot_h,
            'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
        },
        'papers': [1, 2, 3, 4, 5, 6],
        'questions': all_questions,
    }

    with open(OUT_JS_PATH, 'w', encoding='utf-8') as f:
        f.write('window.ADV_QUESTIONS = ' + json.dumps(payload, separators=(',', ':')) + ';\n')

    # Disk size summary
    slice_files = os.listdir(SLICES_DIR)
    sz_mb = sum(os.path.getsize(os.path.join(SLICES_DIR, x)) for x in slice_files) / (1024 * 1024)
    print('-' * 82)
    print(f"TOTAL: {len(all_questions)} Qs | {tot_sol} with Sol | {tot_key} with Key | {tot_d}/{tot_m}/{tot_h} (D/M/H)")
    print(f"SLICES: {len(slice_files)} WebP files | {sz_mb:.2f} MB | JS: {os.path.getsize(OUT_JS_PATH)/1024:.1f} KB")

if __name__ == '__main__':
    main()
