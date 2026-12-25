"""
Slice every individual question from the 3 MathonGo Quizrr Ranker Package (QRP) PDFs
(physics-qrps.pdf, chemistry-qrps.pdf, mathematics-qrps.pdf — 36 sets, 2,340 questions)
into crisp WebP images under qrp/slices/ and emit qrp/qrp_questions.js.

Layout verified visually on all 3 PDFs:
- Single-column A4 (595.0 x 841.9 pt)
- Header rule at y ~ 48.0..49.5 pt -> CONTENT_TOP = 50.5 pt
- Footer rule at y ~ 789.7..792.0 pt -> CONTENT_BOTTOM = 788.0 pt
- Faint diagonal MathonGo watermark at grayscale 241..251 (real ink is < 225)
- Question markers: bold `N.` at x0 < 48 pt (sequential 1..declared_total)
- Some questions span across page breaks; continuation slices are stitched vertically
  into a single crisp WebP per question (no header/footer in between).
- Some Physics/Chemistry questions have diagrams positioned slightly above `N.`;
  image bboxes overlapping marker_y are automatically included in the slice.
- Answer keys: 1 page per set, 4-column table with `N. (ans)` entries.
"""

import os
import re
import json
import time
from datetime import datetime, timezone
import numpy as np
import pymupdf
from PIL import Image

BASE_PDF = r'C:\Users\meeli\OneDrive\Desktop\STUDY\Mathongo Advanced-20261225T053005Z-1-001'
OUT_DIR = r'C:\Users\meeli\OneDrive\Desktop\JEE ultimate\CHEMGRAM X MATHS TOP PYQ\qrp'
SLICES_DIR = os.path.join(OUT_DIR, 'slices')
ASSETS_DIR = os.path.join(OUT_DIR, 'assets')
OUT_JS = os.path.join(OUT_DIR, 'qrp_questions.js')

os.makedirs(SLICES_DIR, exist_ok=True)

PDFS = [
    ('Physics', 'phy', os.path.join(BASE_PDF, 'physics-qrps.pdf')),
    ('Chemistry', 'chem', os.path.join(BASE_PDF, 'chemistry-qrps.pdf')),
    ('Maths', 'math', os.path.join(BASE_PDF, 'mathematics-qrps.pdf')),
]

# Verified page geometry (in PDF points)
CONTENT_TOP = 50.5
CONTENT_BOTTOM = 788.0
CROP_X0 = 24.0
CROP_X1 = 571.0
TARGET_WIDTH = 980
RENDER_SCALE = TARGET_WIDTH / (CROP_X1 - CROP_X0)  # ~1.7916x -> crisp 980px wide
INK_THRESHOLD = 228  # real ink/diagrams < 228; faint watermark is 241..251
PAD_Y = 12           # clean top/bottom padding in px
STITCH_GAP = 10      # white gap in px when stitching a cross-page question
WEBP_QUALITY = 76
WEBP_METHOD = 2

# Comprehensive topic keyword map for chapter inference within each set's TOC topics
TOPIC_KEYWORDS = {
    # Physics
    'Mathematics in Physics': [
        'vector', 'scalar product', 'dot product', 'cross product', 'unit vector',
        'binomial approximation', 'calculus', 'derivative', 'differentiation', 'integral',
        'graphical', 'coplanar', 'angle between', 'resultant', 'component', 'position vector'
    ],
    'Units & Dimensions': [
        'dimension', 'dimensional', 'vernier', 'screw gauge', 'significant figure',
        'percentage error', 'error', 'least count', 'fundamental unit', 'system of units',
        'si unit', 'density of a cylindrical', 'resistivity', 'planck', 'homogeneity', 'caliper'
    ],
    'Motion in One Dimension': [
        'straight line', 'tower', 'dropped from rest', 'vertically upward', 'train',
        'car moving', 'highway', 'braking', 'retardation', 'one dimension', 'position-time',
        'velocity-time', 'acceleration-time', 'stopping distance', 'free fall', 'ball is dropped',
        'positive x-axis', 'moves along the x-axis', 'nth second'
    ],
    'Motion in Two Dimensions': [
        'projectile', 'river', 'rain', 'boat', 'swimmer', 'horizontal ground',
        'inclined plane', 'trajectory', 'maximum height', 'range', 'time of flight',
        'projected horizontally', 'projected from', 'vertical plane', 'two particle',
        'flatcar', 'xy-plane', 'circular motion', 'centripetal', 'closest approach', 'collision course'
    ],
    'Laws of Motion': [
        'newton', 'friction', 'pulley', 'tension', 'string', 'wedge', 'incline',
        'normal force', 'pseudo force', 'block', 'equilibrium', 'apparent weight',
        'lift', 'elevator', 'banking', 'static friction', 'kinetic friction', 'spring is cut',
        'inextensible', 'acceleration of block', 'conical pendulum'
    ],
    'Work Power Energy': [
        'work done', 'kinetic energy', 'potential energy', 'power', 'conservative',
        'non-conservative', 'work-energy', 'vertical circle', 'loop', 'escape',
        'spring constant', 'compression of spring', 'power delivered', 'average power',
        'efficiency', 'mechanical energy', 'equilibrium position'
    ],
    'Center of Mass & Collision': [
        'center of mass', 'centre of mass', 'collision', 'restitution', 'elastic',
        'inelastic', 'impulse', 'momentum', 'recoil', 'explosion', 'rocket', 'variable mass',
        'oblique collision', 'head-on', 'ballistic', 'bullet', 'shell'
    ],
    'Rotational Motion': [
        'torque', 'moment of inertia', 'angular momentum', 'angular velocity', 'rolling',
        'pure rolling', 'radius of gyration', 'flywheel', 'disc', 'sphere', 'cylinder',
        'hinge', 'topple', 'toppling', 'instantaneous axis', 'angular acceleration', 'rigid body',
        'rotational', 'spools', 'ring', 'rod pivoted'
    ],
    'Atomic Physics': [
        'bohr', 'hydrogen', 'rydberg', 'spectral', 'lyman', 'balmer', 'paschen',
        'ionization', 'excitation', 'x-ray', 'moseley', 'characteristic', 'bragg',
        'energy level', 'photon emitted', 'orbit radius', 'transition', 'cutoff wavelength'
    ],
    'Nuclear Physics': [
        'nucleus', 'nuclear', 'radioactive', 'half-life', 'mean life', 'decay', 'binding energy',
        'fission', 'fusion', 'alpha', 'beta', 'gamma', 'q-value', 'mass defect', 'activity',
        'isotope', 'isobar', 'packing fraction', 'disintegration'
    ],
    'Dual Nature of Matter': [
        'photoelectric', 'work function', 'stopping potential', 'de broglie', 'threshold',
        'photon', 'einstein', 'radiation pressure', 'matter wave', 'wavelength of electron',
        'photocurrent', 'intensity of light', 'cathode', 'emitter', 'compton'
    ],
    'Kinetic Theory of Gases': [
        'rms speed', 'average speed', 'most probable', 'mean free path', 'degree of freedom',
        'degrees of freedom', 'ideal gas', 'monatomic', 'diatomic', 'polyatomic', 'maxwell',
        'pressure of gas', 'kinetic theory', 'molar specific heat', 'gas mixture', 'equipartition'
    ],
    'Thermal Properties of Matter': [
        'thermal expansion', 'linear expansion', 'calorimetry', 'specific heat', 'latent heat',
        'conduction', 'thermal conductivity', 'radiation', 'stefan', 'wien', 'newton\'s law of cooling',
        'black body', 'blackbody', 'emissivity', 'bimetallic', 'pendulum clock', 'ice', 'steam',
        'melting', 'boiling', 'temperature scale', 'thermometer', 'rod of length'
    ],
    'Thermodynamics': [
        'isothermal', 'adiabatic', 'isobaric', 'isochoric', 'carnot', 'heat engine',
        'refrigerator', 'entropy', 'first law', 'second law', 'cyclic process', 'indicator diagram',
        'pv diagram', 'polytropic', 'internal energy', 'work done by gas', 'heat supplied',
        'efficiency of engine', 'reversible', 'irreversible'
    ],
    'Mechanical Properties of Solids': [
        'young\'s modulus', 'bulk modulus', 'shear modulus', 'rigidity', 'poisson',
        'stress', 'strain', 'elasticity', 'elongation', 'breaking stress', 'wire stretches',
        'elastic potential energy', 'hooke', 'compressibility', 'steel wire', 'copper wire'
    ],
    'Mechanical Properties of Fluids': [
        'pressure', 'buoyancy', 'buoyant', 'archimedes', 'bernoulli', 'viscosity', 'viscous',
        'terminal velocity', 'stokes', 'poiseuille', 'surface tension', 'capillary', 'bubble',
        'soap bubble', 'droplet', 'reynolds', 'torricelli', 'efflux', 'manometer', 'barometer',
        'float', 'floating', 'hydraulic', 'continuity equation', 'streamline', 'contact angle'
    ],
    'Oscillations': [
        'shm', 'simple harmonic', 'oscillat', 'pendulum', 'spring-mass', 'amplitude',
        'time period', 'angular frequency', 'phase difference', 'damped', 'forced', 'resonance',
        'mean position', 'extreme position', 'restoring force', 'beats'
    ],
    'Electrostatics': [
        'electric field', 'electric potential', 'gauss', 'dipole', 'coulomb', 'point charge',
        'electrostatic', 'equipotential', 'flux', 'conducting shell', 'hollow sphere',
        'solid sphere', 'infinite sheet', 'line charge', 'charge density', 'self energy',
        'electrostatic pressure', 'cavity', 'earthing'
    ],
    'Gravitation': [
        'gravitational', 'gravity', 'planet', 'satellite', 'kepler', 'escape velocity',
        'orbital velocity', 'geostationary', 'earth', 'moon', 'altitude', 'depth below',
        'binary star', 'gravitational potential', 'acceleration due to gravity', 'orbit'
    ],
    'Capacitance': [
        'capacitor', 'capacitance', 'dielectric', 'parallel plate', 'spherical capacitor',
        'cylindrical capacitor', 'rc circuit', 'time constant', 'charging', 'discharging',
        'common potential', 'loss of energy', 'switch closed', 'breakdown'
    ],
    'Current Electricity': [
        'resistor', 'resistance', 'ohm', 'kirchhoff', 'wheatstone', 'meter bridge',
        'potentiometer', 'galvanometer', 'ammeter', 'voltmeter', 'drift velocity',
        'current density', 'emf', 'internal resistance', 'cell', 'battery', 'bulb',
        'shunt', 'color code', 'heating effect', 'joule heating', 'current electricity'
    ],
    'Magnetic Effects of Current': [
        'magnetic field', 'biot-savart', 'ampere', 'solenoid', 'toroid', 'lorentz',
        'cyclotron', 'moving charge', 'current-carrying', 'straight wire', 'circular loop',
        'magnetic force', 'hall effect', 'velocity selector', 'helical', 'pitch'
    ],
    'Magnetic Properties of Matter': [
        'diamagnetic', 'paramagnetic', 'ferromagnetic', 'susceptibility', 'permeability',
        'hysteresis', 'curie', 'bar magnet', 'magnetic dipole', 'earth\'s magnetic',
        'dip', 'declination', 'magnetization', 'retentivity', 'coercivity', 'magnetic moment',
        'vibration magnetometer', 'tangent galvanometer'
    ],
    'Electromagnetic Induction': [
        'faraday', 'lenz', 'induced emf', 'induced current', 'motional emf', 'magnetic flux',
        'self inductance', 'mutual inductance', 'inductor', 'eddy current', 'lr circuit',
        'growth of current', 'decay of current', 'time constant', 'rails', 'rotating rod',
        'solenoid', 'flux linkage', 'flux changes'
    ],
    'Alternating Current': [
        'alternating current', 'ac circuit', 'lcr', 'impedance', 'reactance', 'phase angle',
        'power factor', 'resonance frequency', 'quality factor', 'bandwidth', 'transformer',
        'rms voltage', 'rms current', 'peak voltage', 'wattless', 'choke coil', 'average power in ac'
    ],
    'Wave Optics': [
        'young\'s double slit', 'ydse', 'interference', 'fringe', 'diffraction', 'polarization',
        'polaroid', 'brewster', 'malus', 'thin film', 'optical path', 'coherent', 'slit',
        'central maxima', 'resolving power', 'rayleigh', 'fresnel', 'phase difference'
    ],
    'Ray Optics': [
        'mirror', 'lens', 'prism', 'refraction', 'refractive index', 'snell', 'total internal',
        'critical angle', 'focal length', 'magnification', 'power of lens', 'spherical surface',
        'silvered', 'microscope', 'telescope', 'deviation', 'dispersion', 'minimum deviation',
        'concave', 'convex', 'image formed', 'real image', 'virtual image', 'optical fiber', 'slab'
    ],
    'Semiconductors': [
        'diode', 'zener', 'transistor', 'logic gate', 'and gate', 'or gate', 'nand', 'nor',
        'xor', 'not gate', 'boolean', 'truth table', 'p-n junction', 'rectifier', 'forward bias',
        'reverse bias', 'depletion', 'doping', 'n-type', 'p-type', 'intrinsic', 'extrinsic',
        'led', 'photodiode', 'solar cell', 'band gap', 'forbidden', 'semiconductor'
    ],
    'Waves & Sound': [
        'wave', 'sound', 'doppler', 'standing wave', 'organ pipe', 'open pipe', 'closed pipe',
        'string fixed', 'overtone', 'harmonic', 'beat', 'decibel', 'loudness', 'intensity level',
        'resonance tube', 'speed of sound', 'longitudinal', 'transverse', 'progressive wave',
        'superposition', 'echo', 'tuning fork'
    ],
    'EM Waves': [
        'electromagnetic wave', 'em wave', 'displacement current', 'poynting', 'maxwell',
        'radiation pressure', 'speed of light', 'microwave', 'infrared', 'ultraviolet',
        'radio wave', 'gamma ray', 'x-ray', 'spectrum', 'vacuum', 'magnetic field amplitude'
    ],
    # Chemistry
    'Some Basic Concepts of Chemistry': [
        'molar mass', 'mole', 'stoichiometry', 'limiting reagent', 'empirical formula',
        'molecular formula', 'molarity', 'molality', 'mole fraction', 'ppm', 'percentage yield',
        'sequential reaction', 'multiple proportion', 'definite proportion', 'avogadro',
        'concentration', 'solution is mixed', 'dilution', 'equivalent weight', 'normality', 'vapour density'
    ],
    'Structure of Atom': [
        'bohr', 'quantum number', 'orbital', 'radial node', 'angular node', 'de broglie',
        'heisenberg', 'uncertainty', 'schrodinger', 'photoelectric', 'rydberg', 'spectral line',
        'lyman', 'balmer', 'paschen', 'aufbau', 'pauli', 'hund', 'electronic configuration',
        'wave function', 'magnetic moment', 'subshell', 'ionization energy of h'
    ],
    'Solutions': [
        'raoult', 'colligative', 'osmotic', 'freezing point', 'boiling point', 'depression',
        'elevation', 'van \'t hoff', 'vant hoff', 'azeotrope', 'henry', 'vapour pressure',
        'ideal solution', 'non-ideal', 'reverse osmosis', 'isotonic', 'cryoscopic', 'ebullioscopic'
    ],
    'Electrochemistry': [
        'nernst', 'emf', 'cell potential', 'faraday', 'electrolysis', 'conductance',
        'conductivity', 'molar conductivity', 'kohlrausch', 'electrode', 'galvanic', 'daniell',
        'salt bridge', 'gibbs free energy', 'fuel cell', 'lead storage', 'corrosion', 'electrochemical'
    ],
    'Chemical Kinetics': [
        'rate constant', 'rate law', 'order of reaction', 'half-life', 'arrhenius',
        'activation energy', 'first order', 'second order', 'zero order', 'pseudo first',
        'collision theory', 'catalyst', 'rate of reaction', 'molecularity', 'integrated rate',
        'parallel reaction', 'consecutive', 'pre-exponential'
    ],
    'Chemical Equilibrium': [
        'kp', 'kc', 'le chatelier', 'reaction quotient', 'degree of dissociation',
        'equilibrium constant', 'vapour density', 'gaseous equilibrium', 'haber', 'ostwald',
        'contact process', 'inert gas', 'forward reaction', 'backward reaction'
    ],
    'Ionic Equilibrium': [
        'ph', 'poh', 'buffer', 'solubility product', 'ksp', 'common ion', 'hydrolysis',
        'weak acid', 'weak base', 'ka', 'kb', 'kw', 'henderson', 'titration', 'indicator',
        'amphiprotic', 'polyprotic', 'salt hydrolysis', 'conjugate acid', 'equivalence point'
    ],
    'Redox Reactions': [
        'oxidation state', 'oxidation number', 'disproportionation', 'oxidizing agent',
        'reducing agent', 'redox', 'balancing', 'kmno4', 'k2cr2o7', 'iodometric', 'iodimetric',
        'n-factor', 'equivalent', 'titration', 'peroxide', 'bleaching', 'hypo'
    ],
    'Thermodynamics': [
        'enthalpy', 'entropy', 'gibbs', 'internal energy', 'hess', 'bond energy',
        'heat of combustion', 'heat of formation', 'neutralization', 'calorimeter',
        'isothermal', 'adiabatic', 'spontaneous', 'reversible', 'irreversible', 'kirchhoff',
        'state function', 'extensive', 'intensive', 'work done', 'born-haber', 'lattice energy'
    ],
    'Classification of Elements and Periodicity in Properties': [
        'ionization enthalpy', 'ionization energy', 'electron gain enthalpy', 'electron affinity',
        'electronegativity', 'atomic radius', 'ionic radius', 'isoelectronic', 'periodic table',
        'group', 'period', 'mendeleev', 'diagonal relationship', 'shielding', 'slater',
        'amphoteric', 'acidic oxide', 'basic oxide', 'metallic character'
    ],
    'Chemical Bonding and Molecular Structure': [
        'hybridization', 'hybridisation', 'vsepr', 'bond order', 'molecular orbital', 'mot',
        'dipole moment', 'fajan', 'lattice', 'hydrogen bond', 'resonance', 'formal charge',
        'lone pair', 'bond angle', 'bond length', 'back bonding', 'bridge bond', 'bent\'s rule',
        'paramagnetic', 'diamagnetic', 'sigma', 'pi bond', 'drago'
    ],
    'IUPAC Nomenclature': [
        'iupac', 'correct name', 'preferred name', 'principal functional', 'suffix', 'prefix',
        'locant', 'bicyclo', 'spiro', 'longest chain', 'substituent', 'numbering'
    ],
    'General Organic Chemistry': [
        'acidic strength', 'basic strength', 'stability', 'carbocation', 'carbanion',
        'free radical', 'inductive', 'mesomeric', 'hyperconjugation', 'resonance', 'aromatic',
        'antiaromatic', 'non-aromatic', 'huckel', 'tautomer', 'enol', 'electrophile', 'nucleophile',
        'pka', 'pkb', 'heat of hydrogenation', 'heat of combustion', 'lone pair', 'goc'
    ],
    'Isomerism': [
        'isomer', 'optical', 'geometrical', 'enantiomer', 'diastereomer', 'meso', 'chiral',
        'racemic', 'stereoisomer', 'conformer', 'conformational', 'newman', 'sawhorse',
        'chair', 'e/z', 'r/s', 'cip', 'cis', 'trans', 'tautomerism', 'metamerism', 'chain isomer',
        'position isomer', 'functional isomer', 'rotamer', 'plane of symmetry', 'centre of symmetry'
    ],
    'Hydrocarbons': [
        'alkane', 'alkene', 'alkyne', 'benzene', 'aromatic', 'ozonolysis', 'hydroboration',
        'oxymercuration', 'markovnikov', 'anti-markovnikov', 'friedel-crafts', 'wurtz',
        'kolbe', 'lindlar', 'birch', 'bromination', 'nitration', 'sulphonation', 'halogenation',
        'polymerization', 'acetylene', 'ethylene', 'toluene', 'dehydrohalogenation', 'dehydration'
    ],
    'Haloalkanes & Haloarenes': [
        'sn1', 'sn2', 'e1', 'e2', 'alkyl halide', 'aryl halide', 'chloroform', 'grignard',
        'finkelstein', 'swarts', 'wurtz-fittig', 'fittig', 'sandmeyer', 'gattermann',
        'nucleophilic substitution', 'elimination', 'ddt', 'freon', 'haloalkane', 'haloarene',
        'walden', 'inversion', 'racemization', 'haloform', 'chlorobenzene'
    ],
    'Alcohols Phenols Ethers': [
        'alcohol', 'phenol', 'ether', 'lucas', 'victor meyer', 'reimer-tiemann', 'kolbe',
        'williamson', 'epoxide', 'oxirane', 'pinacol', 'cumene', 'anisole', 'picric acid',
        'dehydration', 'esterification', 'hi cleavage', 'cleavage of ether', 'diol', 'glycerol'
    ],
    'Aldehydes & Ketones': [
        'aldehyde', 'ketone', 'aldol', 'cannizzaro', 'tollens', 'fehling', 'benedict',
        'iodoform', 'haloform', 'clemmensen', 'wolff-kishner', 'rosenmund', 'stephen',
        'etard', 'reimer-tiemann', 'benzoin', 'perkin', 'knoevenagel', 'wittig', 'oxime',
        'hydrazone', 'semicarbazone', 'acetal', 'hemiacetal', 'schiff', '2,4-dnp', 'carbonyl'
    ],
    'Carboxylic Acid Derivatives': [
        'carboxylic', 'ester', 'amide', 'acid chloride', 'anhydride', 'saponification',
        'transesterification', 'hvz', 'hell-volhard', 'decarboxylation', 'soda lime',
        'fischer', 'lactone', 'lactam', 'claisen', 'acyl', 'hydrolysis of ester', 'benzoic acid'
    ],
    'Amines': [
        'amine', 'aniline', 'diazonium', 'gabriel', 'phthalimide', 'hoffmann', 'carbylamine',
        'hinsberg', 'schmidt', 'curtius', 'mendius', 'azo dye', 'coupling', 'basicity of amine',
        'nitrobenzene', 'isocyanide', 'cyanide', 'nitrile', 'sulphanilic', 'zwitterion', 'benzidine'
    ],
    'Biomolecules': [
        'glucose', 'fructose', 'sucrose', 'maltose', 'lactose', 'starch', 'cellulose',
        'glycogen', 'amino acid', 'peptide', 'protein', 'enzyme', 'vitamin', 'dna', 'rna',
        'nucleic acid', 'nucleotide', 'nucleoside', 'mutarotation', 'anomer', 'epimer',
        'osazone', 'isoelectric', 'zwitterion', 'carbohydrate', 'reducing sugar', 'glycosidic'
    ],
    'Coordination Compounds': [
        'complex', 'ligand', 'chelate', 'edta', 'crystal field', 'cft', 'cfse', 'spectrochemical',
        'coordination number', 'ean', 'werner', 'vbt', 'synergic', 'carbonyl', 'jahn-teller',
        'high spin', 'low spin', 'inner orbital', 'outer orbital', 'optical isomerism in complex',
        'linkage isomer', 'ionization isomer', 'hydrate isomer', 'spin-only', 'bohr magneton'
    ],
    'd & f Block Elements': [
        'transition element', 'lanthanoid', 'lanthanide', 'actinoid', 'actinide', 'kmno4',
        'k2cr2o7', 'dichromate', 'permanganate', 'contraction', 'alloy', 'interstitial',
        'variable oxidation', 'colored ion', 'coloured ion', 'f-block', 'd-block', 'pyrolusite',
        'chromite', 'mischmetal', 'catalytic property'
    ],
    'p Block Elements': [
        'boron', 'borax', 'diborane', 'boric acid', 'aluminium', 'silicon', 'silicate', 'silicone',
        'zeolite', 'graphite', 'diamond', 'fullerene', 'nitrogen', 'ammonia', 'nitric acid',
        'phosphorus', 'phosphine', 'p2o5', 'oxygen', 'ozone', 'sulphur', 'h2so4', 'oleums',
        'halogen', 'chlorine', 'interhalogen', 'noble gas', 'xenon', 'xef', 'oxyacid', 'oxoacid',
        'group 13', 'group 14', 'group 15', 'group 16', 'group 17', 'group 18', 'allotrope', 'brown ring'
    ],
    'Practical Chemistry': [
        'qualitative analysis', 'salt analysis', 'cation', 'anion', 'precipitate', 'flame test',
        'borax bead', 'brown ring', 'chromyl chloride', 'nessler', 'ring test', 'group reagent',
        'confirmatory test', 'titration', 'mohr', 'indicator', 'volumetric', 'sodium nitroprusside',
        'prussian blue', 'turnbull', 'white precipitate', 'yellow precipitate', 'red precipitate',
        'black precipitate', 'effervescence', 'pungent', 'h2s'
    ],
    'Purification & Characterisation of Organic Compounds': [
        'dumas', 'kjeldahl', 'carius', 'lassaigne', 'chromatography', 'distillation',
        'fractional', 'steam distillation', 'vacuum distillation', 'sublimation', 'crystallization',
        'rf value', 'tlc', 'adsorption', 'partition', 'differential extraction', 'sodium extract',
        'prussian blue', 'beilstein', 'liebig', 'quantitative estimation', 'empirical'
    ],
    # Maths
    'Basics of Mathematics': [
        'inequality', 'logarithm', 'log', 'modulus', 'greatest integer', 'fractional part',
        'wavy curve', 'real values of x', 'domain', 'interval', 'absolute value', 'surds', 'exponent'
    ],
    'Quadratic Equations': [
        'quadratic', 'roots', 'discriminant', 'common root', 'location of roots', 'vertex',
        'cubic', 'biquadratic', 'vieta', 'sum of roots', 'product of roots', 'polynomial',
        'equation has real roots', 'alpha', 'beta'
    ],
    'Sequences and Series': [
        'arithmetic progression', 'geometric progression', 'harmonic progression', 'agp',
        'ap', 'gp', 'hp', 'am-gm', 'am >= gm', 'series', 'sum of first', 'common difference',
        'common ratio', 'telescoping', 'sigma', 'sequence', 'nth term', 'mean'
    ],
    'Trigonometry': [
        'sin', 'cos', 'tan', 'cot', 'sec', 'cosec', 'trigonometric', 'general solution',
        'triangle', 'height and distance', 'angle of elevation', 'sine rule', 'cosine rule',
        'circumradius', 'inradius', 'exradius', 'identity', 'periodic', 'compound angle'
    ],
    'Permutation & Combination': [
        'permutation', 'combination', 'arrange', 'ways', 'committee', 'word', 'letter',
        'digit', 'derangement', 'circular permutation', 'beggar', 'identical', 'distinct',
        'divisors', 'rank', 'dictionary', 'selection', 'distribution', 'paths', 'grid', 'chessboard'
    ],
    'Binomial Theorem': [
        'binomial', 'expansion', 'coefficient', 'middle term', 'independent of x',
        'general term', 'multinomial', 'remainder', 'divisible', 'greatest term', 'last two digits',
        'numerically greatest', 'pascal', 'ncr'
    ],
    'Straight Lines': [
        'straight line', 'slope', 'collinear', 'centroid', 'orthocenter', 'orthocentre',
        'incenter', 'circumcenter', 'angle bisector', 'pair of straight', 'homogeneous',
        'perpendicular distance', 'image of a point', 'reflection', 'concurrent', 'family of lines',
        'foot of perpendicular', 'triangle with vertices'
    ],
    'Circles': [
        'circle', 'chord', 'tangent', 'normal', 'radical axis', 'common tangent', 'orthogonal',
        'director circle', 'chord of contact', 'diameter', 'circumcircle', 'incircle', 'secant',
        'cyclic', 'power of a point', 'family of circles', 'concentric'
    ],
    'Parabola': [
        'parabola', 'focal chord', 'latus rectum', 'directrix', 'focus', 'parametric',
        'focal distance', 'vertex', 'subnormal', 'subtangent', 'tangent to the parabola',
        'normal to the parabola', 'double ordinate'
    ],
    'Ellipse': [
        'ellipse', 'eccentricity', 'auxiliary circle', 'major axis', 'minor axis', 'foci',
        'director circle', 'eccentric angle', 'focal distances', 'conjugate diameter',
        'tangent to the ellipse', 'normal to the ellipse'
    ],
    'Hyperbola': [
        'hyperbola', 'asymptote', 'rectangular hyperbola', 'transverse axis', 'conjugate axis',
        'conjugate hyperbola', 'eccentricity', 'foci', 'directrix', 'latus rectum'
    ],
    'Matrices': [
        'matrix', 'matrices', 'adjoint', 'inverse', 'symmetric', 'skew-symmetric', 'orthogonal',
        'idempotent', 'nilpotent', 'involutory', 'trace', 'cayley-hamilton', 'characteristic',
        'eigen', 'singular', 'non-singular', 'row operation', 'rank', 'transpose'
    ],
    'Determinants': [
        'determinant', 'cramer', 'system of linear', 'trivial solution', 'non-trivial',
        'consistent', 'inconsistent', 'infinitely many solutions', 'no solution', 'cofactor',
        'minor', 'homogeneous system', 'vandermonde'
    ],
    'Sets & Relations': [
        'set', 'subset', 'reflexive', 'symmetric', 'transitive', 'equivalence relation',
        'partial order', 'venn', 'cartesian product', 'cardinality', 'power set', 'disjoint',
        'number of relations', 'universal set'
    ],
    'Functions': [
        'domain', 'range', 'one-one', 'onto', 'injective', 'surjective', 'bijective',
        'composite', 'inverse function', 'periodic', 'period', 'even function', 'odd function',
        'functional equation', 'mapping', 'codomain', 'signum', 'greatest integer', 'fractional part'
    ],
    'Inverse Trigonometry': [
        'inverse trigonometric', 'arcsin', 'arccos', 'arctan', 'sin-1', 'cos-1', 'tan-1',
        'principal value', 'cot-1', 'sec-1', 'cosec-1', 'inverse trig'
    ],
    'Limits, Continuity and Differentiability': [
        'limit', 'continuous', 'continuity', 'differentiable', 'differentiability', 'l\'hopital',
        'sandwich', 'indeterminate', 'left hand', 'right hand', 'discontinuous', 'non-differentiable',
        'derivative', 'chain rule', 'implicit', 'logarithmic differentiation', 'second derivative'
    ],
    'Application of Derivatives': [
        'tangent', 'normal', 'increasing', 'decreasing', 'monotonic', 'maxima', 'minima',
        'maximum', 'minimum', 'extremum', 'rolle', 'lagrange', 'lmvt', 'mean value theorem',
        'inflection', 'concavity', 'rate of change', 'critical point', 'global maximum',
        'subtangent', 'subnormal', 'angle of intersection', 'approximation'
    ],
    'Indefinite Integration': [
        'indefinite', 'antiderivative', 'primitive', 'constant of integration', 'substitution',
        'integration by parts', 'partial fraction', 'dx', 'evaluate the integral'
    ],
    'Definite Integration': [
        'definite', 'king property', 'leibniz', 'newton-leibniz', 'riemann', 'limit of a sum',
        'wallis', 'reduction formula', 'periodic integral', 'upper limit', 'lower limit',
        'beta', 'gamma', 'from 0 to', 'integrate'
    ],
    'Area Under Curves': [
        'area bounded', 'area enclosed', 'area of the region', 'area under', 'region bounded',
        'region enclosed', 'curves', 'bounded by', 'square units', 'sq. units', 'area between'
    ],
    'Differential Equation': [
        'differential equation', 'dy/dx', 'order and degree', 'integrating factor', 'homogeneous',
        'variable separable', 'exact', 'bernoulli', 'linear differential', 'general solution',
        'particular solution', 'orthogonal trajectory', 'slope of the tangent at'
    ],
    'Three Dimensional Geometry': [
        'direction cosine', 'direction ratio', 'skew lines', 'shortest distance', 'plane',
        'coplanar lines', 'line in 3d', '3d', 'sphere', 'image of point in plane', 'foot of perpendicular',
        'angle between line and plane', 'tetrahedron', 'octant', 'z-axis', 'x, y, z'
    ],
    'Vector Algebra': [
        'vector', 'dot product', 'cross product', 'scalar triple', 'vector triple',
        'coplanar vectors', 'collinear vectors', 'unit vector', 'projection', 'parallelepiped',
        'tetrahedron', 'area of triangle', 'area of parallelogram', 'lagrange identity', 'position vector'
    ],
    'Complex Number': [
        'complex number', 'argand', 'modulus', 'argument', 'conjugate', 'de moivre',
        'cube root of unity', 'omega', 'nth root of unity', 'locus', 'imaginary', 'real part',
        'euler', 'polar form', 'rotation theorem', 'purely imaginary', 'purely real'
    ],
    'Probability': [
        'probability', 'bayes', 'conditional', 'independent event', 'mutually exclusive',
        'coin', 'dice', 'die', 'card', 'urn', 'bag', 'ball', 'binomial distribution',
        'random variable', 'expectation', 'expected value', 'at least', 'at most', 'tossed'
    ],
    'Statistics': [
        'variance', 'standard deviation', 'mean deviation', 'median', 'mode', 'coefficient of variation',
        'statistics', 'observation', 'frequency', 'quartile', 'dispersion', 'mean of', 'incorrect observation'
    ],
}

def clean_topic_name(t):
    t = t.strip()
    t = re.sub(r'\s+', ' ', t)
    # Normalize slight plural/typo differences from PDF TOC
    fixes = {
        'Motion in One Dimensions': 'Motion in One Dimension',
        'Motion in Two Dimensions': 'Motion in Two Dimension',
    }
    return fixes.get(t, t)

def parse_toc_sets(doc, subj, slug):
    toc = doc.get_toc()
    sets = []
    for i, (lvl, title, start_pg) in enumerate(toc):
        if lvl == 1 and title.strip().upper().startswith('QRP'):
            end_pg = len(doc)
            ans_pg = None
            for j in range(i + 1, len(toc)):
                nlvl, ntitle, npg = toc[j]
                if nlvl == 1:
                    end_pg = npg - 1
                    break
                if nlvl == 2 and 'answer' in ntitle.lower() and ans_pg is None:
                    ans_pg = npg
            m = re.match(r'(QRP\s*\d+)\s*[:\-–]\s*(.*)', title.strip(), re.I)
            code = re.sub(r'\s+', ' ', m.group(1).upper()) if m else f'QRP {len(sets)+1:02d}'
            raw_topics = m.group(2).strip() if m else title.strip()
            topics = [clean_topic_name(x) for x in raw_topics.split(',') if x.strip()]
            num = len(sets) + 1
            sets.append({
                'id': f'{slug}_qrp_{num:02d}',
                'subject': subj,
                'slug': slug,
                'code': code,
                'num': num,
                'title': raw_topics,
                'topics': topics,
                'qRange': [start_pg, (ans_pg - 1) if ans_pg and ans_pg > start_pg else end_pg],
                'aRange': [ans_pg, end_pg] if ans_pg else None,
            })
    return sets

def parse_answer_key(doc, a_range):
    """Parse all `N. (ans)` entries from the answer key page(s)."""
    answers = {}
    if not a_range:
        return answers
    for p in range(a_range[0], a_range[1] + 1):
        page = doc[p - 1]
        for b in page.get_text('dict')['blocks']:
            if b['type'] != 0:
                continue
            if b['bbox'][1] < 48 or b['bbox'][1] > 788:
                continue
            txt = ' '.join(''.join(s['text'] for s in l['spans']).strip() for l in b['lines']).strip()
            for m in re.finditer(r'(\d{1,3})\.\s*\(([^)]+)\)', txt):
                qn = int(m.group(1))
                raw = m.group(2).strip()
                if re.match(r'^[a-dA-D]$', raw):
                    answers[qn] = ('mcq', raw.upper())
                elif re.match(r'^[a-dA-D](?:\s*,\s*[a-dA-D])+$', raw):
                    norm = ','.join(x.strip().upper() for x in raw.split(','))
                    answers[qn] = ('multi', norm)
                else:
                    # numerical (int, negative int, decimal)
                    clean_num = raw.replace(' ', '')
                    answers[qn] = ('num', clean_num)
    return answers

def find_question_markers(doc, q_range, expected_count):
    """
    Find exact (qNum, page_num, y0, y1, x0) markers for 1..expected_count in order.
    Uses bold `N.` at x0 < 48 pt, strictly monotonic sequential validation.
    """
    candidates = []
    for p in range(q_range[0], q_range[1] + 1):
        page = doc[p - 1]
        for b in page.get_text('dict')['blocks']:
            if b['type'] != 0:
                continue
            if b['bbox'][1] < 48.0 or b['bbox'][1] > 788.0:
                continue
            if b['bbox'][0] > 48.0:
                continue
            for l in b['lines']:
                if l['bbox'][0] > 48.0:
                    continue
                txt = ''.join(s['text'] for s in l['spans']).strip()
                m = re.match(r'^(\d{1,3})\.(?:\s|$)', txt)
                if m:
                    qn = int(m.group(1))
                    s0 = l['spans'][0]
                    is_bold = ('bold' in s0['font'].lower()) or bool(s0['flags'] & 16)
                    candidates.append((qn, p, l['bbox'][1], l['bbox'][3], l['bbox'][0], is_bold))
                    break

    # Pick exact sequential 1..expected_count
    selected = []
    target = 1
    for c in candidates:
        qn, p, y0, y1, x0, is_bold = c
        if qn == target and is_bold:
            selected.append((qn, p, y0, y1, x0))
            target += 1
    # Fallback pass if any bold flag quirk happened
    if len(selected) != (expected_count or len(selected)):
        selected2 = []
        target = 1
        for c in candidates:
            qn, p, y0, y1, x0, _ = c
            if qn == target:
                selected2.append((qn, p, y0, y1, x0))
                target += 1
        if len(selected2) > len(selected):
            selected = selected2
    return selected

def get_image_bboxes_on_page(page):
    """Return list of (x0, y0, x1, y1) for non-watermark embedded images on page."""
    rects = []
    for info in page.get_image_info():
        r = info['bbox']
        if r[3] <= CONTENT_TOP or r[1] >= CONTENT_BOTTOM:
            continue
        # Filter out tiny artifacts or full-page background
        w = r[2] - r[0]
        h = r[3] - r[1]
        if w > 500 and h > 650:
            continue
        rects.append(r)
    return rects

def get_text_bottom_above(page, y_limit, y_min=CONTENT_TOP):
    """Find bottom y of text lines strictly above y_limit (for protecting diagrams above next Q)."""
    bottom = y_min
    for b in page.get_text('dict')['blocks']:
        if b['type'] != 0:
            continue
        for l in b['lines']:
            ly0, ly1 = l['bbox'][1], l['bbox'][3]
            if ly0 >= y_min and ly1 < y_limit - 1.0:
                if ly1 > bottom:
                    bottom = ly1
    return bottom

def find_safe_cut_y(gray, marker_y_pt, prev_bound_pt, img_rects_pt, y_offset_pt=CONTENT_TOP):
    """
    Determine exact top y (in PDF pt) to begin question slice whose `N.` is at marker_y_pt.
    Protects diagrams that sit slightly above `N.` (like PHY QRP 02 Q8) and finds a clean
    blank gap above any tall equations/superscripts/hats.
    """
    # 1. Start from marker_y_pt - 5 pt (safe for superscripts/hats/arrows)
    cut_pt = marker_y_pt - 5.0

    # 2. If an embedded image overlaps vertically near marker_y_pt and starts below prev_bound_pt, pull cut_pt above it
    for (ix0, iy0, ix1, iy1) in img_rects_pt:
        if iy0 < marker_y_pt + 2.0 and iy1 > marker_y_pt - 6.0:
            if iy0 > prev_bound_pt - 2.0:
                cut_pt = min(cut_pt, iy0 - 4.0)

    # 3. Also look upward in rendered gray pixels for a clean gap (in case vector graphics stick above marker_y_pt)
    # Clamp search strictly below prev_bound_pt
    cut_pt = max(prev_bound_pt + 1.0, cut_pt)
    max_pull_pt = max(prev_bound_pt + 1.0, cut_pt - 14.0)
    px_hi = int(np.clip((cut_pt - y_offset_pt) * RENDER_SCALE, 0, gray.shape[0] - 1))
    px_lo = int(np.clip((max_pull_pt - y_offset_pt) * RENDER_SCALE, 0, px_hi))

    if px_hi > px_lo:
        # Check if cut_pt itself slices through dark ink (diagram/fraction sticking up)
        row_has_ink = (gray[px_lo:px_hi + 1, :] < INK_THRESHOLD).any(axis=1)
        if row_has_ink[-1]:
            # Walk up until we hit 2 consecutive blank rows
            for i in range(len(row_has_ink) - 1, 0, -1):
                if not row_has_ink[i] and not row_has_ink[i - 1]:
                    cut_pt = y_offset_pt + (px_lo + i) / RENDER_SCALE
                    break

    return max(CONTENT_TOP, min(cut_pt, marker_y_pt))

def render_page_region(page):
    """Render the page's content band (CONTENT_TOP..CONTENT_BOTTOM, CROP_X0..CROP_X1) as RGB PIL + grayscale numpy."""
    clip = pymupdf.Rect(CROP_X0, CONTENT_TOP, CROP_X1, CONTENT_BOTTOM)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(RENDER_SCALE, RENDER_SCALE), clip=clip, alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)
    # Quick grayscale (min across RGB detects colored ink too!)
    gray = arr.min(axis=2)
    return arr, gray

def trim_vertical(arr, gray, pad=PAD_Y):
    """Trim top and bottom near-white/watermark rows; return (trimmed_arr, has_ink)."""
    row_ink = (gray < INK_THRESHOLD).any(axis=1)
    idxs = np.where(row_ink)[0]
    if len(idxs) == 0:
        return None, False
    y0 = max(0, int(idxs[0]) - pad)
    y1 = min(arr.shape[0], int(idxs[-1]) + 1 + pad)
    return arr[y0:y1, :, :], True

def stitch_pieces(pieces):
    """Vertically stitch list of RGB numpy arrays with clean white STITCH_GAP between them."""
    if len(pieces) == 1:
        return pieces[0]
    w = max(p.shape[1] for p in pieces)
    total_h = sum(p.shape[0] for p in pieces) + STITCH_GAP * (len(pieces) - 1)
    canvas = np.full((total_h, w, 3), 255, dtype=np.uint8)
    y = 0
    for idx, p in enumerate(pieces):
        canvas[y:y + p.shape[0], :p.shape[1], :] = p
        y += p.shape[0] + (STITCH_GAP if idx < len(pieces) - 1 else 0)
    return canvas

def extract_question_text(doc, markers, idx, q_end_page):
    """Extract clean text (for preview, chapter matching, difficulty cues) belonging to question idx."""
    qn, p1, y0, y1, _ = markers[idx]
    if idx + 1 < len(markers):
        _, p2, ny0, _, _ = markers[idx + 1]
    else:
        p2, ny0 = q_end_page, CONTENT_BOTTOM

    chunks = []
    for p in range(p1, p2 + 1):
        page = doc[p - 1]
        lo = (y0 - 4.0) if p == p1 else CONTENT_TOP
        hi = (ny0 - 2.0) if p == p2 else CONTENT_BOTTOM
        for b in page.get_text('dict')['blocks']:
            if b['type'] != 0:
                continue
            by0, by1 = b['bbox'][1], b['bbox'][3]
            if by1 <= lo or by0 >= hi:
                continue
            for l in b['lines']:
                ly0, ly1 = l['bbox'][1], l['bbox'][3]
                if ly1 <= lo or ly0 >= hi:
                    continue
                lt = ''.join(s['text'] for s in l['spans']).strip()
                if lt:
                    chunks.append(lt)
    raw = ' '.join(chunks)
    raw = re.sub(r'\s+', ' ', raw).strip()
    return raw

def make_preview(raw_text, q_num):
    """Clean short first ~110 chars of question text without leading `N.` or option tail."""
    t = re.sub(rf'^{q_num}\.\s*', '', raw_text).strip()
    t = re.sub(r'\s*\(a\)\s.*$', '', t, flags=re.I)
    t = re.sub(r'\s+', ' ', t).strip()
    if len(t) > 110:
        t = t[:107].rsplit(' ', 1)[0] + '…'
    return t

def infer_chapter(text, topics, q_idx, total_qs):
    """Score question text against keywords for topics in the set; positional fallback if zero match."""
    if not topics:
        return 'General'
    if len(topics) == 1:
        return topics[0]

    low = text.lower()
    best_topic = None
    best_score = 0
    for topic in topics:
        # Find best matching key in TOPIC_KEYWORDS (exact or normalized)
        kws = TOPIC_KEYWORDS.get(topic)
        if not kws:
            norm = topic.replace('Dimensions', 'Dimension')
            kws = TOPIC_KEYWORDS.get(norm, [])
        score = 0
        for kw in kws:
            if kw in low:
                # Longer specific phrases weigh slightly more
                score += 2 if ' ' in kw else 1
        # Small boost if topic words appear directly
        if topic.lower() in low:
            score += 3
        if score > best_score:
            best_score = score
            best_topic = topic

    if best_topic and best_score > 0:
        return best_topic

    # Positional fallback (QRP sets are ordered sequentially by syllabus topic!)
    bucket = int((q_idx / max(1, total_qs)) * len(topics))
    bucket = min(bucket, len(topics) - 1)
    return topics[bucket]

def smooth_positional_chapters(q_chapters, topics):
    """Lightly smooth isolated fallback glitches? No — trust strong keyword hits, only smooth singletons if needed."""
    return q_chapters

def infer_difficulty(text, q_type, subject):
    """
    QRP baseline is 'hard'. Tag 'ranker' for multi-statement / match-column / multi-step cues,
    and 'standard' for crisp concise conceptual single-choice questions.
    """
    low = text.lower()
    is_match = ('list i' in low and 'list ii' in low) or ('column i' in low and 'column ii' in low)
    is_multi_stmt = ('(i)' in low and '(ii)' in low and '(iii)' in low) or ('statement i' in low and 'statement ii' in low and 'statement iii' in low)
    is_assertion = ('assertion (a)' in low and 'reason (r)' in low)
    text_len = len(text)

    if is_match or is_multi_stmt or q_type == 'multi':
        return 'ranker'
    if q_type == 'num' and text_len >= 220:
        return 'ranker'
    if subject in ('Physics', 'Maths') and text_len >= 340:
        return 'ranker'
    if q_type == 'mcq' and not is_assertion and text_len < 190:
        return 'standard'
    return 'hard'

def main():
    t0 = time.time()
    all_sets = []
    all_questions = []
    total_with_key = 0
    mcq_count = 0
    multi_count = 0
    num_count = 0
    diff_counts = {'standard': 0, 'hard': 0, 'ranker': 0}

    print(f"{'setId':13s} | {'Qs':>3s} | {'keys':>4s} | {'miss':>4s} | {'mcq':>3s} {'num':>3s} | sample Q1..Q3 ans")
    print('-' * 78)

    for subj, slug, pdf_path in PDFS:
        doc = pymupdf.open(pdf_path)
        sets = parse_toc_sets(doc, subj, slug)

        for s in sets:
            q_start, q_end = s['qRange']
            a_range = s['aRange']
            cov_txt = doc[q_start - 1].get_text()
            mt = re.search(r'Total Questions\s*:\s*(\d+)', cov_txt)
            declared = int(mt.group(1)) if mt else None

            answers = parse_answer_key(doc, a_range)
            markers = find_question_markers(doc, (q_start, q_end), declared)

            # Render all question pages for this set ONCE (cached in memory for this set only!)
            page_cache = {}
            cut_cache = {}  # (page_num, idx) -> cut_y_pt

            for p in range(q_start, q_end + 1):
                page = doc[p - 1]
                arr, gray = render_page_region(page)
                img_rects = get_image_bboxes_on_page(page)
                page_cache[p] = (arr, gray, img_rects)

            # Compute exact start cut_y for every marker on its page
            prev_by_page = {}
            for idx, (qn, p, y0, y1, x0) in enumerate(markers):
                arr, gray, img_rects = page_cache[p]
                if p not in prev_by_page:
                    # First question on this page: if cover page (p == q_start), clamp below cover box (~218 pt)
                    prev_bound = 216.0 if p == q_start else CONTENT_TOP
                else:
                    prev_y1 = prev_by_page[p]
                    prev_bound = max(prev_y1 + 2.0, get_text_bottom_above(doc[p - 1], y0 - 2.0, prev_y1 - 2.0))
                cut_y = find_safe_cut_y(gray, y0, prev_bound, img_rects, CONTENT_TOP)
                cut_cache[idx] = cut_y
                prev_by_page[p] = y1

            # Slice & save every question
            set_key_count = 0
            set_mcq = 0
            set_num = 0
            missing_keys = []
            sample_ans = []
            key_pages = [f"assets/{slug}_{s['num']:02d}_a{i+1:02d}.webp" for i in range((a_range[1] - a_range[0] + 1) if a_range else 0)]

            for idx, (qn, p1, y0, y1, x0) in enumerate(markers):
                q_cut_top = cut_cache[idx]
                if idx + 1 < len(markers):
                    _, p2, ny0, _, _ = markers[idx + 1]
                    q_cut_bot = cut_cache[idx + 1]
                else:
                    p2 = q_end
                    q_cut_bot = CONTENT_BOTTOM

                pieces = []
                for p in range(p1, p2 + 1):
                    arr, gray, _ = page_cache[p]
                    lo_pt = q_cut_top if p == p1 else CONTENT_TOP
                    hi_pt = q_cut_bot if p == p2 else CONTENT_BOTTOM
                    lo_px = int(np.clip((lo_pt - CONTENT_TOP) * RENDER_SCALE, 0, arr.shape[0]))
                    hi_px = int(np.clip((hi_pt - CONTENT_TOP) * RENDER_SCALE, lo_px, arr.shape[0]))
                    if hi_px - lo_px < 4:
                        continue
                    sub_arr = arr[lo_px:hi_px, :, :]
                    sub_gray = gray[lo_px:hi_px, :]
                    trimmed, has_ink = trim_vertical(sub_arr, sub_gray, pad=PAD_Y)
                    if has_ink:
                        pieces.append(trimmed)

                if not pieces:
                    raise RuntimeError(f"EMPTY SLICE for {s['id']} Q{qn} on p{p1}..p{p2}")

                stitched = stitch_pieces(pieces)
                fname = f"{slug}_{s['num']:02d}_q{qn:02d}.webp"
                fpath = os.path.join(SLICES_DIR, fname)
                Image.fromarray(stitched, mode='RGB').save(fpath, 'WEBP', quality=WEBP_QUALITY, method=WEBP_METHOD)

                # Metadata
                raw_txt = extract_question_text(doc, markers, idx, q_end)
                preview = make_preview(raw_txt, qn)
                chapter = infer_chapter(raw_txt, s['topics'], idx, len(markers))

                if qn in answers:
                    q_type, ans = answers[qn]
                    has_key = True
                    set_key_count += 1
                    total_with_key += 1
                    if q_type == 'mcq':
                        mcq_count += 1
                        set_mcq += 1
                    elif q_type == 'multi':
                        multi_count += 1
                    else:
                        num_count += 1
                        set_num += 1
                else:
                    q_type, ans, has_key = 'mcq', '', False
                    missing_keys.append(qn)

                diff = infer_difficulty(raw_txt, q_type, subj)
                diff_counts[diff] += 1

                if qn <= 3:
                    sample_ans.append(f"Q{qn}:{ans or '?'}")

                rel_page = p1 - q_start + 1
                all_questions.append({
                    'id': f"{s['id']}_q{qn:02d}",
                    'setId': s['id'],
                    'subject': subj,
                    'code': s['code'],
                    'qNum': qn,
                    'chapter': chapter,
                    'type': q_type,
                    'ans': ans,
                    'hasKey': has_key,
                    'difficulty': diff,
                    'qImgs': [f"slices/{fname}"],
                    'fullQPage': f"assets/{slug}_{s['num']:02d}_q{rel_page:02d}.webp",
                    'keyPage': key_pages[0] if key_pages else '',
                    'preview': preview,
                })

            # Clear memory cache for this set
            page_cache.clear()

            all_sets.append({
                'id': s['id'],
                'subject': subj,
                'code': s['code'],
                'num': s['num'],
                'title': s['title'],
                'topics': s['topics'],
                'qCount': len(markers),
                'keyCount': set_key_count,
                'keyPages': key_pages,
            })

            print(f"{s['id']:13s} | {len(markers):3d} | {set_key_count:4d} | {len(missing_keys):4d} | {set_mcq:3d} {set_num:3d} | {' '.join(sample_ans)}")

        doc.close()

    meta = {
        'totalSets': len(all_sets),
        'totalQs': len(all_questions),
        'totalWithKey': total_with_key,
        'mcqCount': mcq_count,
        'multiCount': multi_count,
        'numCount': num_count,
        'generatedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
    }

    payload = {
        'meta': meta,
        'sets': all_sets,
        'questions': all_questions,
    }

    with open(OUT_JS, 'w', encoding='utf-8') as f:
        f.write('window.QRP_QUESTIONS = ' + json.dumps(payload, separators=(',', ':'), ensure_ascii=False) + ';\n')

    # Print summary + integrity metrics
    elapsed = time.time() - t0
    js_kb = os.path.getsize(OUT_JS) / 1024
    slices_files = os.listdir(SLICES_DIR)
    slices_mb = sum(os.path.getsize(os.path.join(SLICES_DIR, x)) for x in slices_files) / (1024 * 1024)
    print('-' * 78)
    print(f"DONE in {elapsed:.1f}s | sets={meta['totalSets']} Qs={meta['totalQs']} keys={meta['totalWithKey']} (mcq={mcq_count} multi={multi_count} num={num_count})")
    print(f"Difficulty split: {diff_counts}")
    print(f"qrp_questions.js: {js_kb:.1f} KB | slices/: {len(slices_files)} files, {slices_mb:.2f} MB")

    # Spot-check QRP 01 of Physics, Chemistry, Maths
    print('\n=== SPOT CHECK: QRP 01 (Q1..Q10) ===')
    for target_set in ['phy_qrp_01', 'chem_qrp_01', 'math_qrp_01']:
        print(f'\n[{target_set}]')
        for q in all_questions:
            if q['setId'] == target_set and q['qNum'] <= 10:
                print(f"  Q{q['qNum']:02d} [{q['type']:3s}] ans={q['ans']:>4s} | {q['difficulty']:8s} | {q['chapter'][:28]:28s} | {q['preview'][:55]}")

if __name__ == '__main__':
    main()
