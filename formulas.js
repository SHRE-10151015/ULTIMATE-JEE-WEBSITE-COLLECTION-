/* Verified JEE Main Mathematics Core Formula & Beginner Trick Sheet (All 20 Chapters, 100% Offline) */
window.PYQ_FORMULAS = {
  "Vectors": {
    level: "Easy · High ROI",
    core: [
      ["Magnitude", "|a| = √(x² + y² + z²);  unit vector â = a / |a|"],
      ["Dot Product", "a · b = |a||b| cos θ = x₁x₂ + y₁y₂ + z₁z₂"],
      ["Projection of a on b", "(a · b) / |b|  (vector: [(a · b) / |b|²] b)"],
      ["Cross Product", "|a × b| = |a||b| sin θ;  a × b ⊥ a and b"],
      ["Area of Triangle / ||gm", "Δ = ½|AB × AC|;  ||gm with diagonals d₁, d₂: ½|d₁ × d₂|"],
      ["Lagrange Identity", "|a × b|² + (a · b)² = |a|²|b|²"],
      ["Scalar Triple Product", "[a b c] = a · (b × c) = det([a, b, c]); coplanar ⇔ [a b c] = 0"],
      ["Vector Triple Product", "a × (b × c) = (a · c)b − (a · b)c"]
    ],
    tricks: [
      "Always square |a + b|² = |a|² + |b|² + 2a·b when magnitudes and angles appear.",
      "For 'find angle with c = α(a×b) + βb', remember (a×b) ⊥ b so Pythagoras gives |c|² directly!",
      "If p × b = c × b, then (p − c) ∥ b ⇒ p = c + λb; use the given dot product to find λ."
    ]
  },
  "3D Geometry": {
    level: "Easy · High ROI",
    core: [
      ["Line (Vector / Cartesian)", "r = a + λb  |  (x−x₁)/a = (y−y₁)/b = (z−z₁)/c"],
      ["Angle Between Lines", "cos θ = |(b₁ · b₂) / (|b₁||b₂|)|"],
      ["Shortest Dist. (Skew)", "d = |((a₂ − a₁) · (b₁ × b₂)) / |b₁ × b₂||"],
      ["Shortest Dist. (Parallel)", "d = |(a₂ − a₁) × b| / |b|"],
      ["Foot of Perpendicular", "Take general point P(λ) on line; set QP · b = 0 to solve λ"],
      ["Image of Point Q in Line", "M = (Q + Q') / 2 where M is the foot of perpendicular"],
      ["Distance Along a Line", "Use direction cosines of the given line: P(λ) = Q + λ(d̂) and solve intersection"]
    ],
    tricks: [
      "Before taking shortest distance, convert lines like (3x−11)/2 into (x − 11/3) / (2/3)!",
      "Two lines intersect ⇔ shortest distance = 0 ⇔ [(a₂−a₁) b₁ b₂] = 0 (and not parallel).",
      "In 3D questions, almost every problem reduces to 1 parameter λ and one dot product = 0."
    ]
  },
  "Statistics": {
    level: "Easiest · Guaranteed Marks",
    core: [
      ["Mean (x̄)", "x̄ = (Σfᵢxᵢ) / N,  where N = Σfᵢ"],
      ["Variance (σ²)", "σ² = (Σfᵢxᵢ²)/N − x̄² = Σfᵢ(xᵢ − x̄)² / N"],
      ["Standard Deviation", "σ = √(σ²)"],
      ["Mean Deviation (Mean)", "MD = Σfᵢ|xᵢ − x̄| / N  (about median M: Σfᵢ|xᵢ − M| / N)"],
      ["Shift / Scale Effect", "If yᵢ = axᵢ + b:  ȳ = ax̄ + b,  σᵧ² = a²σₓ²,  MDᵧ = |a|MDₓ"],
      ["Combined Mean & Variance", "x̄ = (n₁x̄₁+n₂x̄₂)/(n₁+n₂);  σ² = [n₁(σ₁²+d₁²)+n₂(σ₂²+d₂²)]/(n₁+n₂), dᵢ = x̄ᵢ−x̄"]
    ],
    tricks: [
      "Shift all xᵢ by subtracting the mean first — numbers drop from 100s to single digits!",
      "Wrong-observation fix: subtract old xᵢ (and xᵢ²), add new xᵢ (and xᵢ²), keep N the same.",
      "Always verify whether the question asks for Variance (σ²) or SD (σ)."
    ]
  },
  "Matrices & Determinants": {
    level: "Easy–Med · High ROI",
    core: [
      ["Determinant Properties", "|kA| = kⁿ|A|;  |AB| = |A||B|;  |Aᵀ| = |A|;  |A⁻¹| = 1/|A|"],
      ["Adjoint Identities (n×n)", "A(adj A) = |A|I;  |adj A| = |A|ⁿ⁻¹;  adj(adj A) = |A|ⁿ⁻² A"],
      ["Nested Adjoint", "|adj(adj A)| = |A|⁽ⁿ⁻¹⁾²;  adj(kA) = kⁿ⁻¹ adj A;  adj(AB) = adj(B)adj(A)"],
      ["2×2 Inverse", "[[a,b],[c,d]]⁻¹ = (1/(ad−bc)) [[d,−b],[−c,a]]"],
      ["Cayley–Hamilton (2×2)", "A² − (tr A)A + |A|I = 0"],
      ["Cramer's Rule (3×3)", "Δ≠0: unique;  Δ=0 & any Δᵢ≠0: no sol;  Δ=Δ₁=Δ₂=Δ₃=0: usually ∞"]
    ],
    tricks: [
      "For 2×2 matrix power/equation questions, write A² − (tr A)A + |A|I = 0 immediately!",
      "In AB⁻¹ = A⁻¹, check det first and remember similar matrices BCB⁻¹ = A share trace, det & characteristic eq!",
      "For skew-symmetric matrix A (Aᵀ = −A): diagonal = 0, and odd-order |A| = 0."
    ]
  },
  "Quadratic Equations": {
    level: "Easy–Med",
    core: [
      ["Vieta's Formulas", "α + β = −b/a,   αβ = c/a"],
      ["Difference of Roots", "|α − β| = √D / |a|,  where D = b² − 4ac"],
      ["Newton's Sum (Sₙ=αⁿ+βⁿ)", "aSₙ + bSₙ₋₁ + cSₙ₋₂ = 0"],
      ["Range of ax²+bx+c", "Vertex at x = −b/(2a), value = −D/(4a)"],
      ["Common Root (one)", "(a₁b₂ − a₂b₁)(b₁c₂ − b₂c₁) = (c₁a₂ − c₂a₁)²"],
      ["Location of Roots", "Check D ≥ 0, f(k), and vertex −b/(2a) vs k"]
    ],
    tricks: [
      "For reciprocal degree-4 equations (e⁴ˣ + 8e³ˣ + 13e²ˣ − 8eˣ + 1 = 0), divide by e²ˣ and put t = eˣ − e⁻ˣ (or + e⁻ˣ)!",
      "For Sₙ = αⁿ − βⁿ questions, NEVER solve for α, β — use Newton's recurrence directly.",
      "Always check if a root must be positive/real (e.g., t = eˣ > 0, sin θ ∈ [−1,1])."
    ]
  },
  "Sequence & Series": {
    level: "Easy–Med · High ROI",
    core: [
      ["AP Formulas", "Tₙ = a + (n−1)d;   Sₙ = (n/2)[2a + (n−1)d]"],
      ["GP Formulas", "Tₙ = arⁿ⁻¹;   Sₙ = a(rⁿ−1)/(r−1);   S∞ = a/(1−r) (|r|<1)"],
      ["Power Sums", "Σk = n(n+1)/2;   Σk² = n(n+1)(2n+1)/6;   Σk³ = [n(n+1)/2]²"],
      ["AM ≥ GM ≥ HM", "For positive reals: (a+b)/2 ≥ √(ab) ≥ 2ab/(a+b)"],
      ["Telescoping Pattern", "1/[k(k+d)] = (1/d)[1/k − 1/(k+d)]"]
    ],
    tricks: [
      "3 terms in GP: a/r, a, ar.  4 terms in GP: a/r³, a/r, ar, ar³ (product kills r immediately!).",
      "For rational-term sums Σ 1/(...), factor denominator into consecutive terms and telescope.",
      "Check n = 1 or n = 2 quickly to double-check closed-form answers."
    ]
  },
  "Binomial Theorem": {
    level: "Easy–Med · High ROI",
    core: [
      ["General Term", "Tᵣ₊₁ = ⁿCᵣ · xⁿ⁻ʳ · yʳ"],
      ["Middle Term", "n even: Tₙ/₂₊₁;   n odd: T(ₙ₊₁)/₂ and T(ₙ₊₃)/₂"],
      ["Multinomial Coeff.", "Coeff of xᵖyᵠzʳ in (x+y+z)ⁿ = n! / (p!q!r!)"],
      ["Vandermonde Identity", "Σ ᵐCᵣ · ⁿCₖ₋ᵣ = ᵐ⁺ⁿCₖ"],
      ["Key Series Sums", "ΣⁿCᵣ = 2ⁿ;  Σ(−1)ʳⁿCᵣ = 0;  Σr·ⁿCᵣ = n2ⁿ⁻¹;  Σ(ⁿCᵣ)² = ²ⁿCₙ"],
      ["Remainder Pattern", "Rewrite base as (multiple ± 1)ⁿ and expand last 1–2 terms mod k"]
    ],
    tricks: [
      "For 'sum of coefficients of xᵖ', set x = 1 (or average f(1) & f(−1) for even/odd powers).",
      "For remainder of 3ⁿ ÷ 5 or 7ⁿ ÷ 49, group into (3² = 10−1) or (7² = 50−1) first!",
      "In 'independent of x', solve power of x = 0 and check 0 ≤ r ≤ n is an integer."
    ]
  },
  "Straight Lines": {
    level: "Easy · High ROI",
    core: [
      ["Distance Point to Line", "d = |ax₁ + by₁ + c| / √(a² + b²)"],
      ["Parallel Lines Distance", "d = |c₁ − c₂| / √(a² + b²)"],
      ["Angle Between Lines", "tan θ = |(m₁ − m₂) / (1 + m₁m₂)|"],
      ["Foot / Image in Line", "(x−x₁)/a = (y−y₁)/b = −k(ax₁+by₁+c)/(a²+b²)  (k=1 foot, k=2 image)"],
      ["Triangle Centers", "Centroid: (Σx)/3;  Orthocenter: alt. intersect;  Incenter: (ax₁+bx₂+cx₃)/(a+b+c)"],
      ["Parametric Line", "x = x₁ + r cos θ,  y = y₁ + r sin θ"]
    ],
    tricks: [
      "For a right triangle: Circumcenter = midpoint of hypotenuse, Orthocenter = right-angle vertex!",
      "Draw a rough sketch for every coordinate question — half the traps vanish on a 5-sec graph.",
      "Family of lines through intersection: L₁ + λL₂ = 0."
    ]
  },
  "Circles": {
    level: "Medium",
    core: [
      ["General Circle", "x²+y²+2gx+2fy+c=0  ⇒  Center(−g, −f),  r = √(g²+f²−c)"],
      ["Tangent at (x₁, y₁)", "T = 0:  xx₁ + yy₁ + g(x+x₁) + f(y+y₁) + c = 0"],
      ["Tangent Slope Form", "y = mx ± r√(1 + m²)  (for x² + y² = r²)"],
      ["Chord of Contact / Midpt", "CoC: T = 0;   Chord with midpoint (x₁,y₁): T = S₁"],
      ["Orthogonal Circles", "2g₁g₂ + 2f₁f₂ = c₁ + c₂"],
      ["Radical Axis", "S₁ − S₂ = 0  (common chord when circles intersect)"]
    ],
    tricks: [
      "Circles touching externally: C₁C₂ = r₁ + r₂;  internally: C₁C₂ = |r₁ − r₂|.",
      "A circle touching a curve at P has its center on the NORMAL to the curve at P!",
      "Tangent length from external point P = √S₁."
    ]
  },
  "Conic Sections": {
    level: "Medium · High ROI",
    core: [
      ["Parabola y² = 4ax", "Focus(a,0), Directrix x=−a, LR=4a, Param(at²,2at), Tan: y=mx+a/m"],
      ["Ellipse x²/a²+y²/b²=1", "b² = a²(1−e²),  LR = 2b²/a,  Foci(±ae,0),  PF₁+PF₂ = 2a"],
      ["Hyperbola x²/a²−y²/b²=1", "b² = a²(e²−1),  LR = 2b²/a,  Foci(±ae,0),  |PF₁−PF₂| = 2a"],
      ["Focal Distance (Ellipse)", "a ± ex₁;   (Parabola): x₁ + a;   (Hyperbola): |ex₁ ± a|"],
      ["Slope Tangent", "Ellipse: y = mx ± √(a²m²+b²);  Hyperbola: y = mx ± √(a²m²−b²)"],
      ["Vertical Hyperbola", "−x²/a² + y²/b² = 1  ⇒  a² = b²(e²−1),  LR = 2a²/b,  Foci(0, ±be)"]
    ],
    tricks: [
      "WATCH vertical conics (b > a in ellipse, or −x²/a²+y²/b²=1 in hyperbola): swap a ↔ b!",
      "Latus rectum of ANY parabola = 4a, where a = perpendicular distance from vertex to directrix!",
      "Length of focal chord of y²=4ax with parameter t: a(t + 1/t)² ≥ 4a."
    ]
  },
  "Limits, Continuity & Differentiability": {
    level: "Medium · High ROI",
    core: [
      ["Standard Limits", "sin(x)/x → 1, (1−cos x)/x² → 1/2, (eˣ−1)/x → 1, ln(1+x)/x → 1"],
      ["1^∞ Form", "lim f(x)^g(x) = exp(lim g(x)·[f(x) − 1])"],
      ["Taylor (as x → 0)", "sin x ≈ x − x³/6;  cos x ≈ 1 − x²/2 + x⁴/24;  eˣ ≈ 1 + x + x²/2"],
      ["Newton–Leibniz Rule", "d/dx ∫[g(x)→h(x)] f(t)dt = f(h(x))h'(x) − f(g(x))g'(x)"],
      ["L'Hôpital's Rule", "For 0/0 or ∞/∞: differentiate numerator & denominator separately"],
      ["Non-diff Points", "|g(x)| is non-diff where g(x)=0 with odd multiplicity & g'(x)≠0"]
    ],
    tricks: [
      "Use Taylor expansions instead of double L'Hôpital — 3× faster and way fewer sign mistakes!",
      "For lim n→∞ (√(n²+an+b) − n), expand as n + a/2 + O(1/n) instantly.",
      "Always check Left & Right hand limits at breakpoints of [x], {x}, |x|, sgn(x)."
    ]
  },
  "Application of Derivatives": {
    level: "Medium",
    core: [
      ["Monotonicity", "f'(x) > 0 increasing,  f'(x) < 0 decreasing"],
      ["Extrema Test", "f'(c)=0:  f''(c) < 0 ⇒ local MAX,  f''(c) > 0 ⇒ local MIN"],
      ["Tangent & Normal", "Slope of tangent = f'(x₀);  slope of normal = −1/f'(x₀)"],
      ["Concavity / Inflection", "f''(x) changes sign at inflection point"],
      ["Max/Min on [a,b]", "Compare f(a), f(b), and f(critical points)"]
    ],
    tricks: [
      "For trig extrema (like f(x) = 4cos³x + 3√3cos²x − 10), substitute t = cos x ∈ [−1,1], watch endpoints & chain rule −sin x!",
      "If f(x) = g(x) + h(x) seems messy, check sign of f'(x) via factorization first.",
      "Number of real roots of f(x)=0: plot turning points via f'(x)=0 and count sign changes."
    ]
  },
  "Integration": {
    level: "Hard · High ROI",
    core: [
      ["King's Property", "∫[a→b] f(x)dx = ∫[a→b] f(a+b−x)dx"],
      ["Even / Odd on [−a, a]", "Odd: 0;   Even: 2∫[0→a] f(x)dx"],
      ["Queen's Property", "∫[0→2a] f(x)dx = ∫[0→a] [f(x)+f(2a−x)]dx"],
      ["Cancel Trick", "∫ eˣ[f(x) + f'(x)]dx = eˣf(x) + C"],
      ["By Parts (ILATE)", "∫ u·dv = uv − ∫ v·du"],
      ["Standard Trig Form", "∫ dx/(a²sin²x + b²cos²x) = (1/(ab)) tan⁻¹((a/b)tan x) + C"]
    ],
    tricks: [
      "See a definite integral with symmetric limits or π/2? Try King's Property FIRST (I + I = ...).",
      "For x²f(x) − x = 4∫₀ˣ tf(t)dt, differentiate both sides using Leibniz to get a 1st-order ODE!",
      "Divide numerator & denominator by cos²x whenever you see a²sin²x + b²cos²x."
    ]
  },
  "Differential Equations": {
    level: "Easy–Med · High ROI",
    core: [
      ["Linear ODE (1st order)", "dy/dx + Py = Q  ⇒  IF = e^(∫P dx),  y·IF = ∫(Q·IF)dx + C"],
      ["Variable Separable", "∫ g(y)dy = ∫ f(x)dx + C"],
      ["Homogeneous ODE", "dy/dx = f(y/x)  ⇒  put y = vx,  dy/dx = v + x(dv/dx)"],
      ["Bernoulli Form", "dy/dx + Py = Qyⁿ  ⇒  divide by yⁿ, put v = y¹⁻ⁿ"],
      ["Exact Pair Shortcuts", "d(xy)=xdy+ydx;  d(y/x)=(xdy−ydx)/x²;  d(tan⁻¹(y/x))=(xdy−ydx)/(x²+y²)"]
    ],
    tricks: [
      "Always compute IF = e^(∫P dx) cleanly and watch P(x) sign (e.g., −tan x ⇒ IF = cos x).",
      "If linear in x instead of y, check dx/dy + P(y)x = Q(y)!",
      "Plug in the given initial condition IMMEDIATELY after integrating to kill C."
    ]
  },
  "Area Under Curve": {
    level: "Easy–Med",
    core: [
      ["Between Two Curves", "A = ∫[a→b] |f(x) − g(x)| dx"],
      ["Horizontal Strips", "A = ∫[c→d] |x_right(y) − x_left(y)| dy"],
      ["Parabola & Line / Two ||", "y²=4ax & x²=4by ⇒ A = 16ab/3;  y²=4ax & y=mx ⇒ A = 8a²/(3m³)"],
      ["Symmetry", "Check even/odd symmetry to halve integration work"]
    ],
    tricks: [
      "ALWAYS draw a quick rough graph first — find exact intersection points before integrating.",
      "If vertical strips force splitting into 3 integrals, try horizontal (dy) strips!"
    ]
  },
  "Complex Numbers": {
    level: "Medium",
    core: [
      ["Euler / Polar Form", "z = r(cos θ + i sin θ) = re^(iθ);  |z₁z₂| = |z₁||z₂|"],
      ["Conjugate Rules", "z·z̄ = |z|²;  (z₁/z₂)̄ = z̄₁/z̄₂"],
      ["Cube Roots of Unity", "1 + ω + ω² = 0,  ω³ = 1,  ω² = ω̄ = 1/ω"],
      ["Circle & Line Loci", "|z−z₀| = r (circle);  |z−z₁| = |z−z₂| (perp bisector)"],
      ["Triangle Inequality", "||z₁| − |z₂|| ≤ |z₁ + z₂| ≤ |z₁| + |z₂|"],
      ["Rotation (Coni)", "(z₃−z₁)/(z₂−z₁) = (|z₃−z₁|/|z₂−z₁|) e^(iθ)"]
    ],
    tricks: [
      "Never rush into x + iy if geometry works (|z+2|=1 is just a circle centered at −2, radius 1!).",
      "Im(w) = 0 ⇔ w = w̄;   Re(w) = 0 ⇔ w + w̄ = 0.",
      "For 'z + 1/z = 1', recognize z = −ω or −ω² instantly!"
    ]
  },
  "Permutations & Combinations": {
    level: "Medium–Hard",
    core: [
      ["nPr & nCr", "ⁿPᵣ = n!/(n−r)!;   ⁿCᵣ = n!/[r!(n−r)!]"],
      ["Circular Arrangements", "(n−1)!  (necklace/garland: (n−1)!/2)"],
      ["Beggar's Method (≥0)", "x₁+x₂+...+xᵣ = n (xᵢ≥0) ⇒ ⁿ⁺ʳ⁻¹Cᵣ₋₁"],
      ["Positive Int Sol (≥1)", "x₁+x₂+...+xᵣ = n (xᵢ≥1) ⇒ ⁿ⁻¹Cᵣ₋₁"],
      ["Derangements Dₙ", "D₁=0, D₂=1, D₃=2, D₄=9, D₅=44  (Dₙ = n! Σ(−1)ᵏ/k!)"]
    ],
    tricks: [
      "Dictionary rank: write letters alphabetically, count unused smaller letters × (remaining!) + 1.",
      "Never separate 'all together' — tie them as 1 block, arrange blocks, then permute inside.",
      "When 'at least one' shows up, try Total − None first."
    ]
  },
  "Probability": {
    level: "Medium · High ROI",
    core: [
      ["Conditional Prob.", "P(A|B) = P(A ∩ B) / P(B)"],
      ["Bayes' Theorem", "P(Eᵢ|A) = [P(Eᵢ)P(A|Eᵢ)] / Σ P(Eⱼ)P(A|Eⱼ)"],
      ["Independent Events", "P(A ∩ B) = P(A)P(B)  (A', B' also independent)"],
      ["Binomial Dist.", "P(X=r) = ⁿCᵣ pʳ qⁿ⁻ʳ;   Mean = np,   Var = npq"],
      ["Addition Rule", "P(A ∪ B) = P(A) + P(B) − P(A ∩ B)"]
    ],
    tricks: [
      "Strictly increasing rolls (i-th > (i−1)-th) on 3 dice = just pick 3 distinct faces: ⁶C₃ / 6³ = 20/216 = 5/54!",
      "In Bayes' problems, draw a 2-step probability tree before calculating.",
      "If n is small (2 dice = 36 pairs), list/count favorable sums cleanly instead of guessing."
    ]
  },
  "Sets, Relations & Functions": {
    level: "Medium",
    core: [
      ["Subsets & Relations", "Subsets = 2ⁿ;  Total relations A→A = 2^(n²)"],
      ["Reflexive / Symmetric", "Reflexive: 2^(n²−n);   Symmetric: 2^(n(n+1)/2)"],
      ["Equivalence Relation", "Reflexive + Symmetric + Transitive (count partitions/Bell number: B₃=5, B₄=15)"],
      ["Injective / Bijective", "1-1 (m→n): ⁿPₘ;   Bijective (n→n): n!"],
      ["Onto (n → 2 / 3)", "Total − invalid via Inclusion–Exclusion: Σ(−1)ᵏ ᵐCₖ (m−k)ⁿ"],
      ["Functional Eq. Hint", "Check f(x+y)=f(x)f(y) ⇒ aˣ;  f(x+y)=f(x)+f(y) ⇒ kx;  f(xy)=f(x)+f(y) ⇒ k log x"]
    ],
    tricks: [
      "For equivalence relations, just count ordered pairs needed to satisfy R + S + T!",
      "Domain traps: denominator ≠ 0, √(≥0), log(>0), sin⁻¹/cos⁻¹ ∈ [−1,1].",
      "For one-one check on continuous f, check if f'(x) keeps one sign everywhere."
    ]
  },
  "Trigonometry": {
    level: "Medium",
    core: [
      ["Triple Angle", "sin 3θ = 3sin θ − 4sin³θ;   cos 3θ = 4cos³θ − 3cos θ"],
      ["Product-to-Sum", "2sinAcosB = sin(A+B)+sin(A−B);  2cosAcosB = cos(A−B)+cos(A+B)"],
      ["Max / Min of a sin+b cos", "Range is [−√(a²+b²),  +√(a²+b²)]"],
      ["ITF Principal Ranges", "sin⁻¹, tan⁻¹ ∈ [−π/2, π/2];   cos⁻¹ ∈ [0, π]"],
      ["ITF Identities", "sin⁻¹x + cos⁻¹x = π/2;  tan⁻¹x + cot⁻¹x = π/2;  tan⁻¹x+tan⁻¹y = tan⁻¹((x+y)/(1−xy)) (xy<1)"]
    ],
    tricks: [
      "Watch the xy > 1 branch in tan⁻¹x + tan⁻¹y = π + tan⁻¹((x+y)/(1−xy)) (for x,y > 0)!",
      "In trig equations, ALWAYS verify solutions against denominator ≠ 0 and principal intervals.",
      "Substitute clean angles (0°, 30°, 45°, 60°) to eliminate wrong MCQ options fast."
    ]
  }
};
