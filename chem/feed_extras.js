/* =========================================================
   CHEMGRAM — High-Yield Trick Carousels & Rapid 1-Tap Polls
   100% accurate JEE Main Chemistry rank-boosters!
   ========================================================= */
window.CHEM_TRICKS = [
  {
    id: 'tr_mot', handle: '@bonding.mot', subject: 'Inorganic', tag: 'TRICK · MOT',
    title: 'Bond Order in 2 Seconds (10e⁻–20e⁻)',
    slides: [
      { head: 'The Mountain Rule', body: 'Peak at 14 e⁻ → BO = 3.0.\nStep ±1 e⁻ from 14 → drop BO by 0.5.\n\n10→1.0 · 11→1.5 · 12→2.0 · 13→2.5\n14→3.0 · 15→2.5 · 16→2.0 · 17→1.5 · 18→1.0' },
      { head: 'Paramagnetic Trap!', body: 'Odd e⁻ = ALWAYS paramagnetic.\nEven e⁻ = diamagnetic, EXCEPT:\n• 10 e⁻ (B₂)\n• 16 e⁻ (O₂, S₂)\nBoth have 2 unpaired e⁻ in π* / π!' },
      { head: 'Quick Check', body: 'O₂⁺ (15e⁻) vs O₂⁻ (17e⁻) — shorter bond?', reveal: 'O₂⁺! Higher BO (2.5 vs 1.5) → stronger & shorter bond.' }
    ]
  },
  {
    id: 'tr_sn', handle: '@sn1.sn2.halides', subject: 'Organic', tag: 'TRICK · MECHANISM',
    title: 'SN1 vs SN2 — Instant Decision Tree',
    slides: [
      { head: 'Substrate First', body: 'SN1 (carbocation): 3° > allylic/benzylic > 2° >> 1°\nSN2 (backside): CH₃ > 1° > 2° >>> 3° (never!)\nBridgehead halides do NEITHER easily.' },
      { head: 'Solvent & Stereochem', body: 'SN1 → Polar Protic (H₂O, ROH) → Racemisation + Rearrangement!\nSN2 → Polar Aprotic (DMSO, DMF, acetone) → 100% Walden Inversion!' },
      { head: 'Trap Check', body: 'Neopentyl bromide + NaCN in DMSO — fast SN2?', reveal: 'NO! Huge β-branching sterically blocks backside SN2 attack.' }
    ]
  },
  {
    id: 'tr_goc_acid', handle: '@goc.daily', subject: 'Organic', tag: 'TRICK · GOC',
    title: 'Acidity Order Cheat Sheet',
    slides: [
      { head: 'The Master Ladder', body: 'RSO₃H > RCOOH > H₂CO₃ > PhOH > H₂O > ROH > HC≡CH > NH₃ > RH\n\nRule: Strongest acid gives weakest (most stable) conjugate base!' },
      { head: 'Ortho Effect (Benzoic Acids)', body: 'Almost ANY ortho substituent (EWG or EDG!) makes benzoic acid STRONGER than benzoic acid itself due to steric inhibition of resonance (SIR).' },
      { head: 'Trap Check', body: 'More acidic: Phenol or Carbonic acid (H₂CO₃)?', reveal: 'H₂CO₃! That’s why phenols do NOT give brisk CO₂ effervescence with NaHCO₃.' }
    ]
  },
  {
    id: 'tr_cft', handle: '@crystal.field', subject: 'Inorganic', tag: 'TRICK · CFT',
    title: 'Spectrochemical Series & CFSE Shortcut',
    slides: [
      { head: 'Weak → Strong Field', body: 'I⁻ < Br⁻ < SCN⁻ < Cl⁻ < F⁻ < OH⁻ < ox < H₂O  |  NCS⁻ < edta < NH₃ < en < NO₂⁻ < CN⁻ < CO\n\nHalogens/O-donors = weak (high spin).\nN/C-donors = strong (low spin, pairing!).' },
      { head: 'Octahedral Split', body: 't₂g drops by −0.4 Δ₀.\neg rises by +0.6 Δ₀.\nCFSE = (−0.4·x + 0.6·y)Δ₀ + n·P' },
      { head: 'Trap Check', body: 'Is [Co(H₂O)₆]³⁺ high spin or low spin?', reveal: 'LOW spin! Co³⁺ (+3 charge) + O-donor makes Δ₀ > P (except [CoF₆]³⁻ which is high spin).' }
    ]
  },
  {
    id: 'tr_flame', handle: '@flame.saltlab', subject: 'Inorganic', tag: 'TRICK · SALT',
    title: 'Flame Test Colors — Never Forget',
    slides: [
      { head: 'Group 1 & 2 Flames', body: 'Li⁺ → Crimson red\nNa⁺ → Golden yellow\nK⁺ → Violet (lilac)\nCa²⁺ → Brick red\nSr²⁺ → Crimson\nBa²⁺ → Apple green\nCu²⁺ → Blue-green' },
      { head: 'Why Be & Mg Give NO Flame', body: 'Small size → very high ionization enthalpy → visible light energy can’t excite their valence electrons!' },
      { head: 'Trap Check', body: 'Which cation gives apple-green flame?', reveal: 'Ba²⁺ (Barium) — classic JEE Main 4-marker!' }
    ]
  },
  {
    id: 'tr_iodoform', handle: '@carbonyl.club', subject: 'Organic', tag: 'TRICK · TEST',
    title: 'Who Gives Positive Iodoform (CHI₃ ↓)?',
    slides: [
      { head: '2 Exact Structural Groups', body: '1) CH₃–CO– (methyl ketones, acetaldehyde)\n2) CH₃–CH(OH)– (ethanol, 2-propanol, 2-butanol)\n\nObservation: Yellow crystalline ppt of CHI₃.' },
      { head: 'Classic Exceptions!', body: '• Ethanol ✓ · Methanol ✗\n• Acetaldehyde ✓ · Formaldehyde ✗\n• 2-Pentanone ✓ · 3-Pentanone ✗\n• Acetophenone ✓ · Benzophenone ✗' },
      { head: 'Trap Check', body: 'Does acetic acid (CH₃COOH) give iodoform?', reveal: 'NO! OH⁻ immediately neutralizes the acid instead of iodinating it.' }
    ]
  },
  {
    id: 'tr_periodic', handle: '@periodic.trends', subject: 'Inorganic', tag: 'TRICK · EXCEPTIONS',
    title: 'Top 4 Periodic Trend Exceptions',
    slides: [
      { head: 'Electron Gain Enthalpy (most −ve)', body: 'Cl > F > Br > I (3p has less e⁻-e⁻ repulsion than tiny 2p!)\nS > Se > Te > O (oxygen is actually LEAST negative in group 16!)' },
      { head: 'First Ionization Enthalpy', body: 'Be > B (filled 2s² > 2p¹)\nN > O (half-filled 2p³ > 2p⁴)\nMg > Al · P > S' },
      { head: 'Trap Check', body: 'Which has more −ve ΔHₑ₉: O or S?', reveal: 'Sulphur (S)! Tiny 2p oxygen shell repels the incoming electron strongly.' }
    ]
  },
  {
    id: 'tr_raoult', handle: '@raoult.solutions', subject: 'Physical', tag: 'TRICK · SOLUTIONS',
    title: 'Positive vs Negative Deviation',
    slides: [
      { head: 'Positive Deviation (A–B weaker)', body: 'ΔHₘᵢₓ > 0 · ΔVₘᵢₓ > 0 · Minimum-boiling azeotrope!\nExamples: Ethanol + H₂O, Acetone + CS₂, Ethanol + Cyclohexane.' },
      { head: 'Negative Deviation (A–B stronger)', body: 'ΔHₘᵢₓ < 0 · ΔVₘᵢₓ < 0 · Maximum-boiling azeotrope!\nExamples: CHCl₃ + Acetone (H-bond!), HNO₃ + H₂O, HCl + H₂O.' },
      { head: 'Trap Check', body: 'CHCl₃ + Acetone shows which deviation?', reveal: 'NEGATIVE! Forms a new intermolecular H-bond (Cl₃C–H···O=CMe₂).' }
    ]
  },
  {
    id: 'tr_kinetics', handle: '@rate.kinetics', subject: 'Physical', tag: 'TRICK · KINETICS',
    title: '1st Order Time Ratios (Memorize!)',
    slides: [
      { head: 'Golden Ratios (Zero Calc!)', body: 't₇₅% = 2 × t₅₀%\nt₈₇.₅% = 3 × t₅₀%\nt₉₀% = 3.32 × t₅₀%\nt₉₉% = 6.64 × t₅₀% = 2 × t₉₀%\nt₉₉.₉% = 10 × t₅₀%' },
      { head: 'Zero Order Quick Hit', body: 't₁₀₀% = 2 × t₅₀%\nRate = k (independent of [A]!)\nUnits of k: mol L⁻¹ s⁻¹ (mol^(1−n) L^(n−1) s⁻¹).' },
      { head: 'Trap Check', body: 'If t₅₀% = 10 min for 1st order, find t₉₉.₉%.', reveal: '10 × 10 = 100 min! (1/1000 ≈ 1/2¹⁰ → 10 half-lives.)' }
    ]
  },
  {
    id: 'tr_fajan', handle: '@bonding.mot', subject: 'Inorganic', tag: 'TRICK · FAJAN',
    title: 'Covalent Character (Fajan’s Rules)',
    slides: [
      { head: 'Small Cation, Large Anion, High Charge', body: 'Covalent character ↑ when:\n• Cation size ↓ (LiCl > NaCl > KCl)\n• Anion size ↑ (LiI > LiBr > LiCl > LiF)\n• Charge ↑ (SnCl₄ > SnCl₂)' },
      { head: 'Pseudo-Noble Gas Bonus!', body: 'd¹⁰ cations (Cu⁺, Ag⁺, Zn²⁺, Hg²⁺) polarize WAY more than same-size s²p⁶ cations → CuCl is covalent, NaCl is ionic!' },
      { head: 'Trap Check', body: 'Higher melting point: LiCl or NaCl?', reveal: 'NaCl! LiCl has higher covalent character (polarizing Li⁺).' }
    ]
  },
  {
    id: 'tr_dblock', handle: '@dblock.metals', subject: 'Inorganic', tag: 'TRICK · COLORS',
    title: 'KMnO₄ Equivalent Weights (n-factor)',
    slides: [
      { head: '3 Mediums, 3 n-factors (A-N-B = 5-3-1)', body: '• Acidic (MnO₄⁻ → Mn²⁺): n = 5 (colorless)\n• Neutral / faintly alkaline (→ MnO₂): n = 3 (brown ppt)\n• Strongly basic (→ MnO₄²⁻): n = 1 (green)' },
      { head: 'K₂Cr₂O₇ in Acidic Medium', body: 'Cr₂O₇²⁻ → 2Cr³⁺ (orange → green)\nn-factor = 6 ALWAYS (used in H₂SO₄, never HCl because it oxidizes Cl⁻).' },
      { head: 'Trap Check', body: 'Moles of KMnO₄ to oxidize 1 mol FeC₂O₄ in acid?', reveal: '3/5 = 0.6 mol! Fe²⁺→Fe³⁺ (1) + C₂O₄²⁻→2CO₂ (2) → total n = 3.' }
    ]
  },
  {
    id: 'tr_thermo', handle: '@thermo.delta', subject: 'Physical', tag: 'TRICK · THERMO',
    title: 'Spontaneity Table (ΔG = ΔH − TΔS)',
    slides: [
      { head: 'All 4 Cases at a Glance', body: 'ΔH(−), ΔS(+) → Always spontaneous\nΔH(+), ΔS(−) → Never spontaneous\nΔH(−), ΔS(−) → Spontaneous at LOW T\nΔH(+), ΔS(+) → Spontaneous at HIGH T' },
      { head: 'Sign Convention (IUPAC)', body: 'Work done ON system = +w\nWork done BY system = −w\nΔU = q + w\nΔH = ΔU + Δn_g RT' },
      { head: 'Trap Check', body: 'Melting of ice at 25°C — signs of ΔH & ΔS?', reveal: 'ΔH > 0, ΔS > 0 (endothermic + disorder ↑ → spontaneous above 0°C!).' }
    ]
  },
  {
    id: 'tr_bio', handle: '@bio.molecules', subject: 'Organic', tag: 'TRICK · BIO',
    title: 'Reducing vs Non-Reducing Sugars',
    slides: [
      { head: 'Simple Rule', body: 'ALL monosaccharides (glucose, fructose, galactose) = REDUCING!\nDisaccharides: Maltose ✓ · Lactose ✓ · SUCROSE ✗ (both anomeric carbons locked!).' },
      { head: 'Fructose Surprise', body: 'Fructose is a ketose, yet it reduces Tollens & Fehling! Why? Base tautomerizes it into glucose/mannose (Lobry de Bruyn–Alberda van Ekenstein).' },
      { head: 'Trap Check', body: 'Which disaccharide gives negative Tollens test?', reveal: 'Sucrose (C1 of α-glucose linked to C2 of β-fructose).' }
    ]
  },
  {
    id: 'tr_amines', handle: '@amines.daily', subject: 'Organic', tag: 'TRICK · AMINES',
    title: 'Hinsberg & Carbylamine Distinction',
    slides: [
      { head: 'Carbylamine Test (CHCl₃ + alc. KOH)', body: 'ONLY 1° amines (aliphatic & aromatic) give foul-smelling isocyanide (R–N≡C)!\n2° & 3° amines: NO reaction.' },
      { head: 'Hinsberg (PhSO₂Cl + KOH)', body: '• 1° amine → ppt SOLUBLE in KOH (has acidic N–H!)\n• 2° amine → ppt INSOLUBLE in KOH\n• 3° amine → NO reaction with PhSO₂Cl' },
      { head: 'Trap Check', body: 'Basicity in AQUEOUS phase (Me vs Et)?', reveal: 'Me: 2° > 1° > 3° > NH₃\nEt: 2° > 3° > 1° > NH₃ (213 vs 231!).' }
    ]
  },
  {
    id: 'tr_aldol', handle: '@carbonyl.club', subject: 'Organic', tag: 'TRICK · ALDOL',
    title: 'Aldol vs Cannizzaro — 1-Second Rule',
    slides: [
      { head: 'Count the α-Hydrogens!', body: 'Has ≥1 α-H → ALDOL condensation (dil. NaOH, heat → α,β-unsaturated carbonyl).\nHas ZERO α-H → CANNIZZARO (conc. NaOH → alcohol + carboxylate salt!).' },
      { head: 'Classic Zero-α-H VIPs', body: '• HCHO (formaldehyde)\n• PhCHO (benzaldehyde)\n• (CH₃)₃C–CHO (pivalaldehyde)\n• CCl₃–CHO (gives CHCl₃!)' },
      { head: 'Trap Check', body: 'Cross-Cannizzaro: HCHO + PhCHO gives?', reveal: 'HCHO is ALWAYS oxidized → HCOONa + benzyl alcohol (PhCH₂OH)!' }
    ]
  },
  {
    id: 'tr_nernst', handle: '@nernst.cells', subject: 'Physical', tag: 'TRICK · NERNST',
    title: 'Nernst Equation at 298 K',
    slides: [
      { head: 'Shortcut Constant', body: 'E = E° − (0.0591 / n) log₁₀ Q\nAt equilibrium (E = 0): log₁₀ K_c = (n · E°_cell) / 0.0591\nΔG° = −nFE°_cell' },
      { head: 'Concentration Cell', body: 'E°_cell = 0!\nSpontaneous when C_cathode > C_anode.\n(Higher ion concentration sits on the RHS reduction side.)' },
      { head: 'Trap Check', body: 'If E°_cell = 0.0591 V and n = 2, find K_c.', reveal: 'log K_c = 2 → K_c = 100!' }
    ]
  },
  {
    id: 'tr_vant', handle: '@raoult.solutions', subject: 'Physical', tag: 'TRICK · i-FACTOR',
    title: 'van ’t Hoff Factor (i) Instant Recall',
    slides: [
      { head: 'Complete Dissociation', body: 'NaCl → 2 · BaCl₂ → 3 · AlCl₃ → 4 · K₄[Fe(CN)₆] → 5!\nGlucose / Urea → 1 (non-electrolyte).' },
      { head: 'Dimerisation in Benzene', body: 'Benzoic acid / acetic acid in benzene:\n2RCOOH ⇌ (RCOOH)₂ → i = 1 − α/2 (at 100% dimer: i = 0.5!).' },
      { head: 'Trap Check', body: 'Which 0.1 M solution has highest boiling point?', reveal: '0.1 M K₄[Fe(CN)₆] (i = 5 → max ΔTb = i·Kb·m)!' }
    ]
  },
  {
    id: 'tr_hbond', handle: '@bonding.mot', subject: 'Inorganic', tag: 'TRICK · H-BOND',
    title: 'Boiling Point Traps in Hydrides',
    slides: [
      { head: 'Group 15, 16, 17 Orders', body: '• G16: H₂O >> H₂Te > H₂Se > H₂S\n• G17: HF > HI > HBr > HCl\n• G15: SbH₃ > NH₃ > AsH₃ > PH₃!' },
      { head: 'Intramolecular H-Bonding', body: 'o-nitrophenol has intramolecular H-bonding → LESS volatile? NO — MORE volatile (LOWER boiling point, steam-distillable!) than p-nitrophenol!' },
      { head: 'Trap Check', body: 'Highest boiling point in Group 15 hydrides?', reveal: 'SbH₃! Molar mass wins over NH₃’s weaker H-bonding.' }
    ]
  },
  {
    id: 'tr_markov', handle: '@hydro.carbons', subject: 'Organic', tag: 'TRICK · ALKENE',
    title: 'Markovnikov vs Peroxide Effect',
    slides: [
      { head: 'HBr + Peroxide (Kharasch Effect)', body: 'ONLY HBr shows Anti-Markovnikov addition with peroxides (ROOR) via free radicals!\nHCl & HI ALWAYS stay Markovnikov.' },
      { head: 'Hydroboration-Oxidation (HBO)', body: 'BH₃/THF + H₂O₂/OH⁻ → Anti-Markovnikov, SYN addition of H₂O, ZERO rearrangement!' },
      { head: 'Trap Check', body: 'Oxymercuration-Demercuration gives rearrangement?', reveal: 'NO! Cyclic mercurinium ion prevents carbocation shift → clean Markovnikov.' }
    ]
  },
  {
    id: 'tr_vbt', handle: '@crystal.field', subject: 'Inorganic', tag: 'TRICK · SPIN',
    title: 'Magnetic Moment Shortcut (μ = √n(n+2))',
    slides: [
      { head: 'Instant Integer Trick!', body: 'n = 1 → 1.73 BM · n = 2 → 2.83 BM\nn = 3 → 3.87 BM · n = 4 → 4.90 BM\nn = 5 → 5.92 BM\n\nJust read the integer before the decimal = n!' },
      { head: 'Co(II) & Ni(II) VIP Pair', body: '[Ni(CN)₄]²⁻ → dsp², square planar, diamagnetic (n=0).\n[NiCl₄]²⁻ → sp³, tetrahedral, paramagnetic (n=2).\n[Ni(CO)₄] → sp³, tetrahedral, diamagnetic (n=0).' },
      { head: 'Trap Check', body: 'Geometry & magnetism of [Ni(CO)₄]?', reveal: 'Tetrahedral (sp³) & diamagnetic — strong CO pairs all 3d⁸ + 4s² into 3d¹⁰!' }
    ]
  },
  {
    id: 'tr_equil', handle: '@equilibrium.hq', subject: 'Physical', tag: 'TRICK · Kp vs Kc',
    title: 'Le Chatelier + Kp = Kc(RT)^Δng',
    slides: [
      { head: 'Pressure Change Shortcut', body: '↑ Pressure shifts toward FEWER moles of gas (n_g).\nAdding INERT gas at constant V → ZERO shift!\nAdding inert gas at constant P → shifts toward MORE moles of gas.' },
      { head: 'Kp vs Kc Sign Check', body: 'Δn_g = n_products(g) − n_reactants(g).\nΔn_g = 0 → Kp = Kc.\nΔn_g > 0 → Kp > Kc (at T > 12.2 K).' },
      { head: 'Trap Check', body: 'For CaCO₃(s) ⇌ CaO(s) + CO₂(g), find Δn_g.', reveal: 'Δn_g = 1 (ignore solids!). So Kp = P(CO₂).' }
    ]
  },
  {
    id: 'tr_redox', handle: '@redox.balance', subject: 'Physical', tag: 'TRICK · OXIDATION',
    title: 'Peroxide & Paradox Oxidation States',
    slides: [
      { head: 'Never Exceed Group Number!', body: 'If formula gives OS > group max, there IS a peroxide bond (−O−O−)!\n• CrO₅ (butterfly): Cr = +6 (4 peroxo O at −1, 1 O at −2).\n• H₂SO₅ (Caro’s): S = +6.\n• H₂S₂O₈ (Marshall’s): S = +6.' },
      { head: 'Bleaching Powder CaOCl₂', body: 'Contains two different Cl atoms:\nOne Cl⁻ (−1) and one OCl⁻ (+1).\nAverage OS = 0!' },
      { head: 'Trap Check', body: 'Oxidation state of Cr in CrO₅?', reveal: '+6! (NOT +10 — Cr only has 6 valence electrons.)' }
    ]
  },
  {
    id: 'tr_atomic', handle: '@atomic.orbitals', subject: 'Physical', tag: 'TRICK · QUANTUM',
    title: 'Nodes & Spectral Lines in 2 Seconds',
    slides: [
      { head: 'Node Count Formulas', body: '• Radial nodes = n − l − 1\n• Angular nodes = l\n• Total nodes = n − 1\n(Zero exceptions for ANY orbital!)' },
      { head: 'Max Spectral Lines (n₂ → n₁)', body: 'Δn = n₂ − n₁\nLines = Δn(Δn + 1) / 2\nFrom n = 4 to n = 1: 3×4/2 = 6 lines!' },
      { head: 'Trap Check', body: 'Total nodes in a 4d orbital?', reveal: 'n − 1 = 3 total (1 radial + 2 angular).' }
    ]
  },
  {
    id: 'tr_halo', handle: '@sn1.sn2.halides', subject: 'Organic', tag: 'TRICK · ELIMINATION',
    title: 'Saytzeff vs Hofmann Elimination',
    slides: [
      { head: 'Base Size Decides the Alkene!', body: '• Small base (alc. KOH, EtO⁻) → SAYTZEFF (more substituted alkene).\n• Bulky base (t-BuOK, LDA) → HOFMANN (less substituted alkene).' },
      { head: 'Leaving Group Trap', body: 'Poor leaving group (−F, −NR₃⁺) ALSO gives Hofmann major alkene even with small bases!' },
      { head: 'Trap Check', body: '2-bromobutane + t-BuOK gives major product?', reveal: '1-Butene (Hofmann product — less substituted!).' }
    ]
  }
];

window.CHEM_POLLS = [
  { id: 'pl_1', handle: '@bonding.mot', subject: 'Inorganic', q: 'Shorter O–O bond length?', a: 'O₂⁺', b: 'O₂⁻', ans: 'a', why: 'BO(O₂⁺) = 2.5 vs BO(O₂⁻) = 1.5.' },
  { id: 'pl_2', handle: '@goc.daily', subject: 'Organic', q: 'Stronger acid?', a: 'p-nitrophenol', b: 'p-methoxyphenol', ans: 'a', why: '−NO₂ (−M, −I) stabilizes phenoxide ion.' },
  { id: 'pl_3', handle: '@periodic.trends', subject: 'Inorganic', q: 'More negative ΔHₑ₉?', a: 'Fluorine (F)', b: 'Chlorine (Cl)', ans: 'b', why: 'Small 2p shell causes e⁻–e⁻ repulsion in F.' },
  { id: 'pl_4', handle: '@flame.saltlab', subject: 'Inorganic', q: 'Apple-green flame test?', a: 'Ba²⁺', b: 'Sr²⁺', ans: 'a', why: 'Ba²⁺ = apple green; Sr²⁺ = crimson red.' },
  { id: 'pl_5', handle: '@carbonyl.club', subject: 'Organic', q: 'Gives positive Iodoform?', a: '3-Pentanone', b: '2-Pentanone', ans: 'b', why: 'Needs terminal CH₃–CO– group.' },
  { id: 'pl_6', handle: '@bio.molecules', subject: 'Organic', q: 'Non-reducing sugar?', a: 'Maltose', b: 'Sucrose', ans: 'b', why: 'Both anomeric carbons (C1 & C2) are linked.' },
  { id: 'pl_7', handle: '@amines.daily', subject: 'Organic', q: 'Stronger base in water?', a: '(CH₃)₂NH', b: '(CH₃)₃N', ans: 'a', why: 'Methyl series in water: 2° > 1° > 3° > NH₃.' },
  { id: 'pl_8', handle: '@bonding.mot', subject: 'Inorganic', q: 'Lower boiling point?', a: 'o-nitrophenol', b: 'p-nitrophenol', ans: 'a', why: 'Intramolecular H-bond prevents association.' },
  { id: 'pl_9', handle: '@sn1.sn2.halides', subject: 'Organic', q: 'Favors SN2 rate?', a: 'DMSO', b: 'H₂O', ans: 'a', why: 'Polar aprotic solvents don’t cage the nucleophile.' },
  { id: 'pl_10', handle: '@raoult.solutions', subject: 'Physical', q: 'CHCl₃ + Acetone deviation?', a: 'Positive', b: 'Negative', ans: 'b', why: 'New H-bond makes A–B attraction stronger.' },
  { id: 'pl_11', handle: '@dblock.metals', subject: 'Inorganic', q: 'Higher n-factor (acidic)?', a: 'KMnO₄', b: 'K₂Cr₂O₇', ans: 'b', why: 'K₂Cr₂O₇ = 6 vs KMnO₄ = 5 in acid.' },
  { id: 'pl_12', handle: '@crystal.field', subject: 'Inorganic', q: 'Stronger field ligand?', a: 'CN⁻', b: 'SCN⁻', ans: 'a', why: 'C-donor π-acceptor CN⁻ sits near top of series.' },
  { id: 'pl_13', handle: '@bonding.mot', subject: 'Inorganic', q: 'Higher boiling point?', a: 'NH₃', b: 'SbH₃', ans: 'b', why: 'Classic trap: SbH₃ mass beats NH₃ H-bond!' },
  { id: 'pl_14', handle: '@periodic.trends', subject: 'Inorganic', q: 'Higher 1st IE?', a: 'Nitrogen (N)', b: 'Oxygen (O)', ans: 'a', why: 'Half-filled 2p³ stability in Nitrogen.' },
  { id: 'pl_15', handle: '@carbonyl.club', subject: 'Organic', q: 'Undergoes Cannizzaro?', a: 'CH₃CHO', b: 'HCHO', ans: 'b', why: 'HCHO has zero α-hydrogens.' },
  { id: 'pl_16', handle: '@bonding.mot', subject: 'Inorganic', q: 'More covalent?', a: 'LiCl', b: 'NaCl', ans: 'a', why: 'Smaller Li⁺ has higher polarizing power.' },
  { id: 'pl_17', handle: '@rate.kinetics', subject: 'Physical', q: 't₁₀₀% = 2 × t₅₀% for?', a: 'Zero order', b: '1st order', ans: 'a', why: 'Zero order finishes linearly; 1st order never hits 100%.' },
  { id: 'pl_18', handle: '@raoult.solutions', subject: 'Physical', q: 'Higher b.p. (0.1 M)?', a: 'BaCl₂', b: 'AlCl₃', ans: 'b', why: 'AlCl₃ has i = 4 > BaCl₂ (i = 3).' },
  { id: 'pl_19', handle: '@hydro.carbons', subject: 'Organic', q: 'Peroxide Anti-Markovnikov works for?', a: 'HBr only', b: 'HCl, HBr & HI', ans: 'a', why: 'Only HBr has both propagation steps exothermic.' },
  { id: 'pl_20', handle: '@crystal.field', subject: 'Inorganic', q: '[Ni(CO)₄] magnetic nature?', a: 'Paramagnetic', b: 'Diamagnetic', ans: 'b', why: 'CO pairs all electrons → sp³, tetrahedral, 0 unpaired e⁻.' },
  { id: 'pl_21', handle: '@redox.balance', subject: 'Physical', q: 'OS of Cr in CrO₅?', a: '+10', b: '+6', ans: 'b', why: 'Butterfly structure has two peroxide (−O−O−) links.' },
  { id: 'pl_22', handle: '@atomic.orbitals', subject: 'Physical', q: 'Radial nodes in 3p orbital?', a: '1', b: '2', ans: 'a', why: 'n − l − 1 = 3 − 1 − 1 = 1.' },
  { id: 'pl_23', handle: '@equilibrium.hq', subject: 'Physical', q: 'Inert gas at constant V?', a: 'Shifts right', b: 'No shift', ans: 'b', why: 'Partial pressures of reactants/products don’t change.' },
  { id: 'pl_24', handle: '@sn1.sn2.halides', subject: 'Organic', q: '2-bromobutane + t-BuOK major?', a: '1-Butene', b: '2-Butene', ans: 'a', why: 'Bulky base abstracts less hindered β-H (Hofmann).' }
];

window.CHEM_MYTHS = [
  { id: 'my_1', handle: '@periodic.trends', subject: 'Inorganic', stmt: 'Fluorine has a more negative electron gain enthalpy than Chlorine.', ans: false, why: 'False. Cl (−349) beats F (−328 kJ/mol) because F’s tiny 2p shell strongly repels the incoming e⁻.' },
  { id: 'my_2', handle: '@bio.molecules', subject: 'Organic', stmt: 'Fructose is a ketose, so it fails Tollens’ test.', ans: false, why: 'False. In basic Tollens’ medium, fructose tautomerizes into glucose/mannose and reduces Ag⁺.' },
  { id: 'my_3', handle: '@dblock.metals', subject: 'Inorganic', stmt: 'In strongly basic medium, KMnO₄ has n-factor = 1.', ans: true, why: 'True. MnO₄⁻ → MnO₄²⁻ (green). Acidic = 5, neutral = 3, strongly basic = 1.' },
  { id: 'my_4', handle: '@goc.daily', subject: 'Organic', stmt: 'An electron-donating ortho group like −CH₃ makes benzoic acid stronger than unsubstituted benzoic acid.', ans: true, why: 'True. Ortho effect (SIR) twists −COOH out of the ring plane, boosting acidity.' },
  { id: 'my_5', handle: '@bonding.mot', subject: 'Inorganic', stmt: 'O₂ has an even number of electrons (16), so it is diamagnetic.', ans: false, why: 'False. Classic MOT trap — O₂ has 2 unpaired e⁻ in degenerate π*2p orbitals (paramagnetic).' },
  { id: 'my_6', handle: '@carbonyl.club', subject: 'Organic', stmt: 'Acetic acid (CH₃COOH) gives a yellow precipitate in the iodoform test.', ans: false, why: 'False. OH⁻ deprotonates it to CH₃COO⁻ immediately; no iodoform reaction.' },
  { id: 'my_7', handle: '@bonding.mot', subject: 'Inorganic', stmt: 'NH₃ has a higher boiling point than SbH₃ because of hydrogen bonding.', ans: false, why: 'False. SbH₃’s high molar mass and dispersion forces beat NH₃’s H-bonding.' },
  { id: 'my_8', handle: '@raoult.solutions', subject: 'Physical', stmt: 'Acetone + Chloroform shows negative deviation from Raoult’s law.', ans: true, why: 'True. Forms an intermolecular H-bond between Cl₃C–H and C=O.' },
  { id: 'my_9', handle: '@bio.molecules', subject: 'Organic', stmt: 'Sucrose is a non-reducing disaccharide.', ans: true, why: 'True. Both anomeric carbons (C1 of glucose & C2 of fructose) are locked in the glycosidic bond.' },
  { id: 'my_10', handle: '@crystal.field', subject: 'Inorganic', stmt: '[CoF₆]³⁻ is a low-spin diamagnetic complex.', ans: false, why: 'False. Weak-field F⁻ gives high-spin [CoF₆]³⁻ with 4 unpaired electrons (paramagnetic).' },
  { id: 'my_11', handle: '@flame.saltlab', subject: 'Inorganic', stmt: 'Be and Mg impart bright colors to the Bunsen flame.', ans: false, why: 'False. Their high ionization enthalpies keep valence e⁻ unexcited by flame heat.' },
  { id: 'my_12', handle: '@rate.kinetics', subject: 'Physical', stmt: 'For a first-order reaction, t₉₉% is approximately double t₉₀%.', ans: true, why: 'True. 2.303 log(100) / k = 2 × 2.303 log(10) / k.' },
  { id: 'my_13', handle: '@hydro.carbons', subject: 'Organic', stmt: 'HCl shows Anti-Markovnikov addition in the presence of organic peroxides.', ans: false, why: 'False. Only HBr shows the Kharasch peroxide effect.' },
  { id: 'my_14', handle: '@equilibrium.hq', subject: 'Physical', stmt: 'Adding helium at constant volume shifts N₂ + 3H₂ ⇌ 2NH₃ to the right.', ans: false, why: 'False. Constant-volume inert gas does not change equilibrium concentrations.' },
  { id: 'my_15', handle: '@crystal.field', subject: 'Inorganic', stmt: '[NiCl₄]²⁻ is tetrahedral and paramagnetic with 2 unpaired electrons.', ans: true, why: 'True. Weak-field Cl⁻ leaves 2 unpaired d-electrons (sp³).' },
  { id: 'my_16', handle: '@redox.balance', subject: 'Physical', stmt: 'Both Cl atoms in bleaching powder (CaOCl₂) have oxidation state 0.', ans: false, why: 'False. One is −1 (Cl⁻) and the other is +1 (OCl⁻); only the average is 0.' },
  { id: 'my_17', handle: '@atomic.orbitals', subject: 'Physical', stmt: 'A 4f orbital has 3 angular nodes and 0 radial nodes.', ans: true, why: 'True. l = 3 angular nodes; n − l − 1 = 4 − 3 − 1 = 0 radial nodes.' },
  { id: 'my_18', handle: '@sn1.sn2.halides', subject: 'Organic', stmt: 'Oxymercuration-demercuration of alkenes proceeds with carbocation rearrangement.', ans: false, why: 'False. Cyclic mercurinium ion prevents rearrangement cleanly.' }
];

/* FEED_POSTS_START */
window.CHEM_FEED_POSTS = [{"id":"fp_01","handle":"@nightcity.lucy","loc":"Night City · Break Room","src":"assets/feed_art/fp_01.jpg","cap":"yo you’ve been grinding stoichiometry like rent is due. take 5 seconds, unclench your jaw, then go hit the next one.","likes":1420},{"id":"fp_03","handle":"@kira.quietlife","loc":"Morioh Town","src":"assets/feed_art/fp_03.jpg","cap":"packing only high-yield PYQs before Jan 1. no fluff, no panic, just +4s.","likes":1877},{"id":"fp_04","handle":"@reze.cafe","loc":"Crossroads Café","src":"assets/feed_art/fp_04.jpg","cap":"when the question looks like 4 paragraphs of scary organic and turns out to be basic iodoform test.","likes":3290},{"id":"fp_05","handle":"@motoko.sec9","loc":"Sector 9 · Rooftop","src":"assets/feed_art/fp_05.jpg","cap":"quick hydration check. water > energy drink when you’re memorizing CFT spectrochemical series at 11 pm.","likes":1650},{"id":"fp_06","handle":"@aira.shiratori","loc":"After School","src":"assets/feed_art/fp_06.jpg","cap":"friendly reminder that every topper bombed Mole Concept once too. keep scrolling.","likes":1295},{"id":"fp_07","handle":"@kasa.rain","loc":"Kyoto · Rainy Study","src":"assets/feed_art/fp_07.jpg","cap":"silent focus hits different when it’s just you, lo-fi rain, and zero notifications.","likes":2488},{"id":"fp_08","handle":"@miku.synth","loc":"Studio 01","src":"assets/feed_art/fp_08.jpg","cap":"me reading \"Fluorine has higher electron gain enthalpy than Chlorine\" knowing it’s a fake trap.","likes":2740},{"id":"fp_09","handle":"@quiet.mb","loc":"Mother Base","src":"assets/feed_art/fp_09.jpg","cap":"no speeches. just lock in for 10 more minutes and watch your accuracy climb.","likes":1933},{"id":"fp_10","handle":"@cyber.mask","loc":"Neo Tokyo","src":"assets/feed_art/fp_10.jpg","cap":"real ones review their Mistakes tab instead of just solving easy chapters they already know.","likes":2215},{"id":"fp_11","handle":"@shaula.tower","loc":"Pleiades Watchtower","src":"assets/feed_art/fp_11.jpg","cap":"caught you doom-scrolling chemistry PYQs like it’s actual reels. honestly, respect.","likes":1582},{"id":"fp_12","handle":"@tyler.basement","loc":"Paper Street","src":"assets/feed_art/fp_12.jpg","cap":"first rule of Jan 1 prep: we do NOT skip the exceptions in p-block and d-block.","likes":4120}];
