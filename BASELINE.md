# BASELINE — scientific freeze

This document freezes the scientific state of dermasim at a single commit, so that later work has
a fixed point to compare against. It is a record, not a design document: it states what the code
assumes, where each assumption is encoded, what kind of observation would indicate the assumption
is inadequate, whether that assumption can be assessed in isolation, and which published results
can actually be regenerated today.

It exists because dermasim is about to be used for something it was not built for — as the
reference implementation against which a separate, differentiable research model is checked. Once
that work begins, "the current version" stops being recoverable unless it is pinned here.

**Verification is not validation.** Everything recorded below establishes that the equations are
solved correctly. Nothing below establishes that the equations describe a real person's skin well.
Sections 6 and 9 are the ones that matter most to anyone reading this from the research project.

**Principle applied throughout:** the model's weaknesses are frozen, not fixed. Where the
documentation makes a claim that is wrong *about* the model, the error is recorded here and
corrected after the freeze, so that this file remains a faithful snapshot and each correction stays
traceable to its own commit.

---

## 1. Identity of the freeze

| | |
|---|---|
| Frozen state | the tagged commit itself — every path in §2 changes together in it |
| Branch | `master` |
| Tag | `baseline-prometheus-2026-12-17` |
| Package version | 2.2.0 |
| Concept DOI | [10.5281/zenodo.24946357](https://doi.org/10.5281/zenodo.24946357) |
| Version DOI | [10.5281/zenodo.25458716](https://doi.org/10.5281/zenodo.25458716) |
| Frozen on | 2026-12-17 |
| Supersedes | the freeze of 2026-12-09, tag `baseline-prometheus-2026-12-09`, package version 2.1.0 |

**This freeze replaces an earlier one.** The 2026-12-09 record is preserved byte-exact at its own
tag; read it there rather than reconstructing it from git history. It was superseded because an
audit of the code found sixteen defects, of which fourteen were fixed and two were documented as
properties of the model (§10). The physics of the skin and release models is unchanged: of the
sixteen verification results, fifteen are byte-identical to the previous freeze and one — the lag
time check — changed because the check itself was rewritten.

The tagged commit's own SHA is deliberately **not** recorded here — a document cannot contain the
hash of the commit that contains it. Resolve it with:

```sh
git rev-parse baseline-prometheus-2026-12-17
```

Unlike the previous freeze, the frozen state and the tagged commit are the same commit: the fixes,
the regenerated results and this document all land together, so there is no one-commit offset to
explain.

## 2. Scope of the freeze

Freezing the whole repository would mean never improving the public tool again. Only the
scientific surface is frozen.

**Frozen — a change here invalidates the baseline and requires a new freeze and a new tag:**

| Path | Why it is in scope |
|---|---|
| `src/difusion.ts` | skin transport model and its correlations |
| `src/liberacion.ts` | release models |
| `src/index.ts` | public API surface |
| `scripts/verificar.ts` | the verification suite itself |
| `scripts/verificar.mjs` | the runtime guard that starts it (§3.2) |
| `resultados/verificacion.json` | recorded results, machine-readable — hashed **by content**, see §3.3 |
| `resultados/verificacion.md` | recorded results, human-readable — hashed **by content**, see §3.3 |
| `docs/metodologia.md` | the stated assumptions |
| `package.json` | **dependencies, `engines`, and the `scripts` entries that determine how the suite runs** |
| `package-lock.json` | the resolved dependency tree the results were produced under |
| `.nvmrc` | the pinned runtime version |

**Not frozen — free to change without a new freeze:**

- `README.md`, `docs/README.md`, `docs/img/`
- `dist/` (build output, gitignored)
- `CONTRIBUTING.md`, licence files
- fields in `package.json` that carry no scientific or reproducibility weight: `description`,
  `keywords`, `homepage`, `repository`, `bugs`, `author`, `files`, `exports`

## 3. Reproducibility status

This is the part of a freeze most often faked. A recorded number that cannot be regenerated is not
a baseline; it is a souvenir. Every result in §5 was re-run during this freeze.

### 3.1 Result

**All 16 checks regenerate, and the numbers are bit-for-bit identical to the committed ones, across
two different major versions of Node.**

| | Previous freeze | This freeze |
|---|---|---|
| Date | 2026-12-09 | 2026-12-17 |
| Node | v22.23.5 | v22.24.0 |
| npm | 10.9.9 | 10.9.9 |
| OS / arch | Linux 6.8.0 aarch64 | Linux 6.8.0 aarch64 |
| Checks passing | 16 / 16 | 16 / 16 |
| Numerical output | — | fifteen of sixteen checks byte-identical to the previous freeze; `piel-latencia` changed because the check was rewritten (§10) |

Every result in §5 is therefore marked `REPRODUCED`. None is `CLAIMED`.

Agreement across two Node majors is a stronger statement than a single re-run: it shows the
recorded numbers do not depend on the floating-point or V8 details of one runtime. A
**cross-platform** claim cannot be made from this record, because the original run's OS and
architecture were never written down — the re-run was on Linux aarch64 while the repository lives
on a macOS arm64 machine, so the agreement is probably cross-platform, but it is not established.
That gap is the reason the environment is now recorded in full.

### 3.2 Environment

The only dependency is the TypeScript compiler (`typescript 5.9.3`, resolved integrity recorded in
`package-lock.json`); the verification suite runs on the Node runtime with no third-party numerical
libraries. That is the main reason the results are stable — there is no solver library underneath
whose defaults can shift between versions.

`.nvmrc` pins **24.16.0**. 22.23.5 and 22.24.0 are also known to work; the results in §5 were
regenerated on 22.24.0 and are byte-identical in content to those produced on 24.16.0.

**Two Node floors, and they are different.** The previous freeze recorded `engines.node: ">=18"` as
a defect. That was a misreading: `engines` governs installation of the **published package**, which
is compiled JavaScript and genuinely runs on Node 18, so `>=18` is correct and stays. The real floor
is higher only for the **verification suite**, which runs straight from TypeScript and needs a
runtime that strips types without a flag — Node 22.18 or newer. Raising `engines` would wrongly
block consumers who only import `dist`.

What was actually missing was a clear failure. On Node 18 or 20 the suite died with a bare
`SyntaxError`, because the file cannot even be parsed before any version check inside it could run.
`npm run verificar` now starts at `scripts/verificar.mjs`, plain JavaScript that any Node can read,
which checks the version, explains the two floors and exits 1 before importing the TypeScript.

### 3.3 Integrity hashes

**The previous freeze had a design defect here, and this is the fix.** It hashed
`resultados/verificacion.json` and `resultados/verificacion.md` directly — but `npm run verificar`
rewrites both on every run with a fresh `fecha` and `nodo`. The documented verification procedure
therefore invalidated two of the nine hashes it was supposed to confirm, so the baseline could not
be checked without breaking it. Running the suite now leaves every hash below intact.

Two tiers. **Direct** SHA-256 for the files the suite does not write:

```
c0caac81155c1face5c5848c1de5e3b85a13bce6da4fa30deacc8d3c1f591044  src/difusion.ts
223c8c4593534f69c6a80f39ef7868ee56f8735be58fe0d8244ec6b9733f14f1  src/liberacion.ts
d1cee1971c17b944910b4686b03c49dfdf5c802b7f2be8a572ac4741010dc5ad  src/index.ts
4a78cdd7920893f5a79040743eaf60dde459bc51e1f1572ca1da65c05adf34c1  scripts/verificar.ts
f76dcc90e8f686284a70aa61f6b0394867856fcb38fb7a3a114a335b49c22abc  scripts/verificar.mjs
84a73c0c20002638fdf431f3b7fb660d116a4e65175bc4310ce8c9b0a8709b3d  docs/metodologia.md
664c87d7e9cbadc12d73874d70a3f0e144b1cdcf49c6620342c87642fb0cbfdb  package.json
1bcaff10dc9488a461efa34052d46b65590fa7da70db672258945da776646af2  package-lock.json
2722b61f414f07f08be7f1f1316012813818f26f1c40d6a24a748686cec7d2ff  .nvmrc
```

```sh
shasum -a 256 src/difusion.ts src/liberacion.ts src/index.ts \
  scripts/verificar.ts scripts/verificar.mjs docs/metodologia.md \
  package.json package-lock.json .nvmrc
```

**Content** SHA-256 for the two files the suite regenerates, computed with the run stamp removed —
the `fecha` and `nodo` fields of the JSON, the `Run on …` line of the Markdown. These hold across
any number of re-runs on any machine, and a change in one means a numerical result moved:

```
d7a546391344ce38db9c52f90eafa13a1d8ec40c9377154aab9670a8bbfc7979  resultados/verificacion.json
f920606c759a424352acd94511f39f21481d7c57a27730f2837e16c7940c5472  resultados/verificacion.md
```

```sh
python3 - <<'EOF'
import json, hashlib, io, re
d = json.load(io.open("resultados/verificacion.json", encoding="utf-8"))
d.pop("fecha", None); d.pop("nodo", None)
print(hashlib.sha256(json.dumps(d, sort_keys=True, ensure_ascii=False).encode()).hexdigest())
md = re.sub(r"^Run on .*$", "", io.open("resultados/verificacion.md", encoding="utf-8").read(), flags=re.M)
print(hashlib.sha256(md.encode()).hexdigest())
EOF
```

### 3.4 Version DOI

`CITATION.cff` records both: the version DOI as its primary identifier, matching the version it
declares, and the concept DOI beside it. A freeze needs a reference to a specific deposit.

**This freeze needs its own deposit.** The reasoning that let the previous freeze reuse `v2.1.0`'s
DOI — that the frozen scientific surface was byte-identical — no longer applies: `src/`,
`scripts/`, `docs/metodologia.md` and the recorded results all changed. Release **v2.2.0** and
record its version DOI.

The precise identifier of the frozen state is still not the DOI but the tagged commit together with
the hashes in §3.3. The DOI provides the citable archival deposit; the hashes provide the exactness.

> `v2.2.0`'s version DOI is [10.5281/zenodo.25458716](https://doi.org/10.5281/zenodo.25458716),
> deposited 2026-12-20. The concept DOI in §1 is not a substitute — it resolves to whatever version
> is latest, which will drift away from this freeze.

The archived snapshot at that DOI does **not** contain this line, and that is expected rather than
an incomplete release. A deposit cannot contain the identifier the deposit mints, for the same
reason the tagged commit cannot contain its own SHA (§1). The version DOI is recorded here, in the
repository, once the deposit exists; the frozen copy on Zenodo carries the unfilled placeholder.

### 3.5 Procedure from a clean clone

```sh
git clone https://github.com/egmonterrubio/Dermasim.git
cd Dermasim
git checkout baseline-prometheus-2026-12-17
nvm use                 # or any runtime that strips TypeScript types; see §3.2
npm ci                  # installs typescript 5.9.3 from package-lock.json
npm run verificar       # regenerates resultados/verificacion.{json,md}
```

The run rewrites the stamp in those two files, so `git diff -- resultados/` will show the `fecha`
and `nodo` fields changing. That is expected and is exactly why they are hashed by content: verify
with the content hashes in §3.3, which must come out unchanged, rather than with `git diff`.

## 4. Assumptions and their empirical signatures

An assumption written only as prose cannot be violated by code. Each row gives the assumption,
where it is encoded, the check in the suite that would detect a violation (if any), the kind of
observation that would indicate the assumption is inadequate, and whether it can be assessed in
isolation.

**On the fourth column.** It is deliberately *not* headed "would be contradicted by". A
discrepancy between model and measurement falsifies the conjunction of the transport model, its
parameters, and the interpretation of the experiment — never a single assumption on its own. The
column lists signatures that would *point at* a given assumption, not evidence that would convict
it. Its purpose is to be written **before** any comparison against experimental data, so that a
later mismatch is a pre-registered expectation rather than a post-hoc explanation.

**On the fifth column.** Three levels:

- **isolable** — a dedicated experiment can target the assumption with everything else held fixed.
- **conditional** — assessable only with the named controls in place.
- **confounded** — not separable from other assumptions with the kinds of data available; a
  discrepancy cannot be attributed to it at all.

### 4.1 Skin absorption

| # | Assumption | Encoded in | Detected by | Potential empirical signatures of model inadequacy | Isolability |
|---|---|---|---|---|---|
| A1 | Infinite dose: the vehicle holds surface activity at 1 for all time, never depleting | `difusion.ts`, surface boundary condition | no check — a modelling choice, not an error | flux that declines over time as an applied layer depletes, on a membrane where the infinite-dose case is flat | **isolable** — same molecule and membrane under two dose regimes |
| A2 | `D` and `K` are predicted from log P and molecular weight by correlation, never fitted or measured | `difusion.ts` correlations (Potts–Guy, Cleek–Bunge, `K_sc = P^0.7`) | `piel-sumidero` bounds the result against `kp·C` only | systematic, structure-dependent departure from measured transport across a chemical series | **conditional** — requires independently measured `D` and `K` for the same molecule and tissue (Mode B, §6) |
| A3 | Transport is one-dimensional; no appendageal or lateral route | `difusion.ts` geometry | no check | measured absorption above prediction, concentrated in small polar molecules — already expected for urea | **conditional** — requires follicle-occluded vs intact skin on the same specimen; otherwise confounded with `D`, `K`, hydration and solubility |
| A4 | `D` and `K` are piecewise constant within each layer | `difusion.ts` layer parameters | mesh refinement checks the solver, not this assumption | depth-resolved concentration profiles that cannot be reproduced by a piecewise-homogeneous diffusion model under matched initial and boundary conditions; see the note on A4 below | **conditional** — requires matched IC/BC and independent knowledge of where the layer boundaries sit |
| A5 | Capillary removal is first-order and uniform through the dermal domain | `difusion.ts`, `k_cl` | `piel-barrido` quantifies sensitivity to its magnitude, not its form | in vivo dermal concentration profiles inconsistent with a single uniform rate constant | **confounded** with in vitro data, where no capillary term exists at all (§6.3); **conditional** in vivo, requiring depth-resolved sampling such as dermal microdialysis |
| A6 | A no-flux bottom at 515 µm is deep enough | `difusion.ts` bottom boundary | `piel-barrido` depth sweep; already flagged as governing when `L/λ < 0.6` | flux depending on specimen depth in a way the `tanh(L/λ)` conductance does not capture | **conditional** — requires a membrane-thickness series; note the assumption belongs to the in vivo configuration, while thickness series are in vitro (§6.3) |
| A7 | Only the neutral species permeates; ionization is absent | log P inputs | no check | flux varying with donor pH for an ionizable molecule — ibuprofen (pKa ≈ 4.4) is treated as fully neutral | **isolable** — pH series with everything else matched |
| A8 | Solubility from the general solubility equation **without** the melting-point term, giving an approximate liquid-state solubility estimate | `difusion.ts`, `solubilidad` | `piel-solubilidad` verifies the formula is applied, not that it is right | measured solubility departing from the estimate in either direction | **isolable** — solubility is directly measurable |
| A9 | The vehicle does not alter the barrier | surface boundary condition | no check | flux changing with vehicle at matched thermodynamic activity | **conditional** — requires barrier integrity monitored independently (TEWL, impedance) across vehicles |
| A10 | No cutaneous metabolism | absent from the equations | no check | metabolite recovered alongside parent in the receptor compartment | **isolable** — parent and metabolite assayed separately |

**On A4.** A concentration gradient is the expected consequence of diffusion, not evidence
against homogeneity: Fick's law produces gradients with `D` constant. What would point at
heterogeneity is a profile whose *shape* a piecewise-homogeneous model cannot reproduce. A
non-linear steady-state profile is such a shape only under all four of these conditions:
one-dimensional transport, constant `D`, **no source, sink or reaction inside the layer**, and
steady state. The third condition matters here: a homogeneous layer with first-order removal has a
non-linear steady-state profile — `cosh`/`sinh` in `x/λ` — with `D` perfectly constant. In this
model that means the signature applies to the **stratum corneum and viable epidermis**, where
`k_cl = 0` and a linear steady-state profile is expected, and **not to the dermis**, whose
curvature is produced by the clearance term rather than by any spatial variation of `D`.

**On A8.** Dropping the melting-point term yields a value above what the *full* correlation gives
for any solute melting above 25 °C. It does **not** follow that the result bounds the *measured*
solubility from above: the correlation itself carries uncertainty, so the estimate can fall below a
real measurement. What the truncated form computes is the solubility of the hypothetical liquid
solute. `docs/metodologia.md` called this an "upper bound" at the previous freeze, which was wrong
for this reason; it now states the liquid-state reading, and the exported `solubilidad` function
carries the same warning with the urea figure that shows how far the estimate can run.

### 4.2 Release from a particle

| # | Assumption | Encoded in | Detected by | Potential empirical signatures of model inadequacy | Isolability |
|---|---|---|---|---|---|
| B1 | The shell holds a negligible amount of drug next to the core | reservoir derivation in `liberacion.ts` | `lib-reservorio` — **already quantifies the breakdown**: 8 % at `h = 0.05R`, 87 % at `h = R/3`, 156 % at the control's cap | none needed | **already isolated analytically** — the assumption is known to fail where the `h = R/3` minimum sits |
| B2 | Perfect sink at the particle surface | `liberacion.ts` boundary condition | no check | release slowing as the surrounding medium approaches saturation | **isolable** — sink vs non-sink medium, same batch |
| B3 | Quasi-steady concentration profile within the shell | `liberacion.ts` initial profile | no independent check | early-time release departing from the first-order curve | **confounded** — early-time behaviour is also shaped by burst release, surface-associated drug and polydispersity |
| B4 | No polymer erosion or swelling; uniform loading; monodisperse | absent from the equations | no check | release accelerating at late times; batch-to-batch spread wider than the model admits | **confounded** — four assumptions bundled; separating them requires independent characterisation (DLS/SEM for dispersity, gravimetry for erosion, assay for loading uniformity) |

`lib-reservorio` is the template the other rows should aspire to: an assumption with a test that
locates its own breakdown, quantitatively, inside the operating range of the tool.

### 4.3 Deliberate deviations from measurement

Recorded separately because these are choices, not oversights, and a later reader should not
mistake them for errors:

- `h_ve = 100 µm` is **above** the 56.6–81.5 µm range measured by Sandby-Møller et al. and the
  ~70 µm of Wang et al. Justified by sensitivity (dropping to 70 µm moves the flux by under 7 % for
  the most sensitive molecule), not by anatomy.
- `h_dermis = 400 µm` is not the anatomical dermal thickness (1–4 mm). It is the depth of
  superficial dermis entering the calculation, justified by the sensitivity sweep.
- Using Potts–Guy as `k_p,sc` and then adding `k_p,aq` in series counts part of the aqueous
  resistance twice, following Cleek & Bunge's argument that it is negligible for most compounds in
  Flynn's dataset. The approximation weighs most on lipophilic molecules — exactly those where the
  deeper layers matter.

## 5. Preserved verification results

The results themselves are not copied here: they are already versioned at
[`resultados/verificacion.md`](resultados/verificacion.md) and
[`resultados/verificacion.json`](resultados/verificacion.json), and duplicating them would let the
two copies drift. This section records their **status at the freeze**.

All sixteen regenerate exactly. Check identifiers, as emitted by the suite:

| Check | Status | What it establishes |
|---|---|---|
| `piel-estacionario` | REPRODUCED | solver matches the analytic three-resistance solution |
| `piel-sumidero` | REPRODUCED | flux stays below the perfect-sink bound `kp·C` |
| `piel-masa` | REPRODUCED | mass balance closes at round-off |
| `piel-malla` | REPRODUCED | spatial order 2.04, as centred finite volumes require |
| `piel-paso` | REPRODUCED | temporal order 0.99, as implicit Euler requires |
| `piel-paso-produccion` | REPRODUCED | time-stepping error at the production step is bounded |
| `piel-latencia` | REPRODUCED | lag time is the right order against `h²/6D` |
| `piel-solubilidad` | REPRODUCED | vehicle concentration respects the solubility cap |
| `lib-primer-orden` | REPRODUCED | capsule curve matches `1 − exp(−kt)` |
| `lib-minimo` | REPRODUCED | numerical minimum of `k` lands on `h = R/3` |
| `lib-empalme` | REPRODUCED | the formula switch at `τ = 10⁻³` is continuous |
| `lib-perfil` | REPRODUCED | radial profile integrates to the released fraction |
| `lib-perfil-corto` | REPRODUCED | the short-time planar approximation is bounded |
| `lib-reservorio` | REPRODUCED | locates the breakdown of the thin-shell assumption |
| `guarda-nan` | REPRODUCED | the non-finite guard poisons rather than hides a NaN |
| `piel-barrido` | REPRODUCED | the mesh stays accurate across the sensitivity sweep |

Regenerate per §3.5.

## 6. What this baseline does NOT establish

### 6.1 The model has never met data

**Not one of the sixteen checks compares the model against an experimental measurement.** Every
check compares code against mathematics — an analytic solution, a closed form, a series, a
conservation law, or the same code at a finer mesh. That is the correct scope for a teaching tool
and the repository says so plainly. But it means:

1. **No dermasim output has been compared to a measured absorption curve.** Its contact with
   experiment is indirect: parameter *ranges* cited from Sandby-Møller, Kretsos and Wang, and the
   Potts–Guy / Cleek–Bunge correlations fitted by their authors to Flynn's dataset.
2. **Its transport parameters are predicted, not measured** (A2). `D_sc` and `K_sc` come from log P
   and molecular weight, so a disagreement with experiment is confounded across the transport
   model, the correlations and the experimental conditions.
3. **It cannot represent a finite dose** (A1). Adding one is a model extension, not a parameter
   change.
4. **It cannot be compared directly to in vitro permeation data** (§6.3).

### 6.2 Fitting parameters is not validating the architecture

Any first comparison against experiment must separate the confound in (2) by design. Three
scenarios, which answer three different questions and must not be blended into one number:

| Mode | Parameters | Question answered |
|---|---|---|
| **A — a priori prediction** | estimated exclusively from molecular properties; no transport data from the evaluated case | predictive capability of the whole pipeline, correlations included |
| **B — independent experimental parameterisation** | physical parameters measured in experiments *distinct* from the one used for evaluation | validity of the mechanistic model itself, with no circularity |
| **C — inverse inference** | fitted to the experimental curves, with identifiability, uncertainty and held-out evaluation reported | structural flexibility and inferential capability |

Mode B is the one that tests the mechanism, and it is also the one most likely to be infeasible:
independently measured layer-wise `D` and `K`, from experiments distinct from the evaluation set,
are rare. **The trap to check for first:** if a source reports `D` and `K` that were themselves
fitted to the same absorption curves used for evaluation, Mode B silently collapses into Mode C and
the apparent mechanistic validation is circular. Establishing which observables genuinely share an
experiment, and which were derived from one another, is a prerequisite — not a detail.

### 6.3 Capillary clearance and receptor permeation are different phenomena

The model's dermal sink is a distributed first-order removal term standing in for capillaries,
under a no-flux bottom boundary. An in vitro diffusion cell has no capillaries: mass leaves across
the lower face of the membrane into a receptor compartment. These are structurally different
boundary conditions, so **cumulative mass removed by the simulated capillaries cannot be compared
directly to cumulative mass recovered in receptor fluid.**

This matters more than it first appears, because most available experimental data — permeability
repositories and layer-resolved databases alike — is in vitro. The configuration the model
currently implements is the one that cannot be validated against the bulk of the data, and the
configuration that could be validated does not yet exist.

The gap is a configuration, not a redesign: `k_cl = 0` with an absorbing lower boundary at the
membrane thickness gives an in vitro geometry, and the physiology is already parameterised. But it
must be built and verified deliberately, and combined with the finite-dose extension (A1) before
any finite-dose in vitro study can be replicated. That is two extensions, not one.

**The absorbing boundary is itself an assumption.** An absorbing lower face represents an ideal
perfect-sink receptor, and not every diffusion cell satisfies that condition. Receptor fluid can
approach saturation for poorly soluble lipophilic compounds — which is why solubilisers are often
added — an unstirred boundary layer can add resistance, and static cells behave differently from
flow-through ones. Sink conditions must therefore be verified **per experiment** against the
compound's solubility in that receptor medium, using whatever the source study reports, rather than
assumed from the cell type. A commonly applied rule of thumb keeps receptor concentration below
roughly 10 % of saturation solubility, but the applicable criterion and whether the study documents
it should be recorded for each record, not applied generically.

## 7. Known debt at the time of freezing

Recorded so that a later reader can tell what was already known from what was discovered later.
The six items carried by the previous freeze are resolved except two; §10 lists everything the
audit changed.

1. `K_sc = P^0.7` is attributed only in a source comment, hedged as "p. ej. Raykar et al. 1988",
   and absent from both `docs/metodologia.md` and the README reference list (§8). **Deliberately
   left unchanged**: the correlation is part of the frozen model, and its provenance is to be
   traced rather than patched.
2. Assumptions A1, A3, A5, A7, A9, A10, B2, B3 and B4 have no check that would detect their
   violation. Several are not testable without experimental data, but the absence should be
   explicit rather than inferred.
3. The lag-time check is now a **regression** check against ratios recorded on this mesh and time
   step, not a comparison against an independent analytic value for the three-layer lag. Deriving
   that value is real work and belongs in the model, not the suite; until it exists, a change to
   `NODOS` or `dtMax` requires re-recording the reference ratios by hand.
4. `Bos & Meinardi (2000)` stays cited in `src/difusion.ts` as context, explicitly marked as not
   implemented. A reader who wants the 500 Da rule enforced will not find it in the code.

## 8. Bibliographic dependencies

Every correlation and parameter range the model inherits, with the source it came from.

The `Primary` column records whether the source was read and checked at first hand during this
freeze, or inherited through a citation chain. It is initialised to `UNVERIFIED` and is **not** a
claim that the citations are wrong: it is a claim that they have not yet been audited against the
originals. Inherited parameters are a standard failure mode in this literature — a diffusivity
correlation is re-cited across generations of papers and the original temperature, hydration,
species and tissue preparation are quietly lost. For work whose claim rests on being
mechanistically constrained and experimentally anchored, this column is the first thing a reviewer
will test.

| Element used | Source | Primary | Fitted to / measured on |
|---|---|---|---|
| `log k_p,sc` correlation | Potts & Guy, *Pharm Res* 1992;9(5):663–669 | UNVERIFIED | heat-separated **epidermal membrane** permeability, not isolated stratum corneum — see §4.3 |
| `k_p,aq = 2.5/√M`, resistances in series | Cleek & Bunge, *Pharm Res* 1993;10(4):497–506 | UNVERIFIED | argument that aqueous resistance is negligible for most of Flynn's dataset |
| `h_sc`, `h_ve` ranges | Sandby-Møller, Poulsen & Wulf, *Acta Derm Venereol* 2003;83(6):410–413 | UNVERIFIED | biopsy, 71 volunteers, by body site |
| `k_cl` range 0.32–5.04 h⁻¹ | Kretsos, Miller, Zamora-Estrada & Kasting, *Int J Pharm* 2008;346(1–2):64–79 | UNVERIFIED | derived from dermal concentration profiles, mammalian dermis |
| `h_ve ≈ 70 µm` cross-check | Wang, Nitsche, Kasting, Wittum & Nägel, *Eur J Pharm Biopharm* 2023;188:271–286 | UNVERIFIED | microscopic anisotropic diffusion model of stratum corneum |
| General solubility equation | Ran & Yalkowsky, *J Chem Inf Comput Sci* 2001;41(2):354–357 | UNVERIFIED | used **without** the melting-point term (§4.1, A8) |
| Sphere release series, radial profile | Crank, *The Mathematics of Diffusion*, 2nd ed., 1975, eqs. 6.18 and 6.20 | UNVERIFIED | analytic, no experimental dependency |
| Reservoir / matrix release framing | Siepmann & Siepmann, *J Control Release* 2012;161(2):351–362 | UNVERIFIED | review |
| Measured `D` in skin — **not used** | Ellison et al., *Toxicol In Vitro* 2020;69:104990, with corrigendum 2021;71:105050 | **PRIMARY** (corrigendum, read 2026-12-21) | not an input to this model. Dermasim derives `D_sc = k_p,sc·h_sc / K_sc` from Potts–Guy, so no measured diffusivity enters anywhere. Recorded so that the absence is deliberate and legible: the corrigendum is a **units** correction — `D` is cm²/s in Figs. 5–7, supplemental Table 2 and supplemental Fig. 5, while the four corrected stratum-corneum values in the discussion are quoted in cm²/h, a factor of 3600 apart. Wiring measured `D` in later means resolving that first; `piel-difusividad` in the suite is the guard. |
| `K_sc = P^0.7` | cited **only** in the header comment of `src/difusion.ts` as "aprox. clásica, p. ej. Raykar et al. 1988"; hedged, and absent from both `docs/metodologia.md` and the README reference list | **UNTRACED** | unknown |

The last row is the one to resolve first. The exponent sits directly on the partition coefficient —
one of the two quantities the research model intends to treat as a free parameter — and its only
attribution is a hedged example inside a source comment. Tracing it means establishing what was
measured, on what tissue, over what log P range, and whether the exponent was fitted or assumed.
Until that is done it should be treated as an unsourced modelling choice, not as a literature
value.

## 9. Data provenance and validation independence

This is the largest threat to any predictive claim built on dermasim, and it must be settled before
validation begins rather than discovered afterwards.

### 9.1 The problem

Dermasim's stratum corneum permeability comes from Potts–Guy, fitted by its authors to Flynn's
compilation of literature permeability data. Cleek & Bunge's decomposition rests on an argument
about the same compilation. `D_sc` is then derived algebraically from `k_p,sc` and `K_sc`.

Later permeability repositories aggregate literature measurements, and those aggregations plausibly
include Flynn's compilation or the primary studies behind it. **Selecting experimental data
indiscriminately from such repositories risks evaluating dermasim against measurements that already
contributed, indirectly, to building its own equations.**

### 9.2 How far the circularity reaches

The contamination is not uniform across observables, and locating it tells you where the
informative comparisons actually are.

For molecules whose resistance sits almost entirely in the stratum corneum — per the sensitivity
table, urea 100 %, caffeine 100 %, nicotine 97 % — the model's steady-state flux is close to an
algebraic restatement of Potts–Guy. Testing that flux against permeability data drawn from the
Potts–Guy fitting set is therefore not a weak test; it approaches a tautology, and a good agreement
would carry almost no evidential weight.

The model's genuinely independent content lies elsewhere:

- **Transient behaviour** — lag time and the approach to steady state. Potts–Guy is a steady-state
  correlation and says nothing about time, so any time-resolved comparison tests the transport
  model rather than the correlation.
- **Dermal resistance for lipophilic molecules** — 43 % of the total for ibuprofen, 11 % for
  testosterone. This contribution is absent from Potts–Guy altogether and comes from the finite
  clearance term, so it is model content, not inherited content.

Validation effort should be concentrated there.

### 9.3 Experimental independence is not statistical independence

Locating the circularity is necessary but not sufficient, because an observable that a correlation
does not predict can still fail to be independent evidence. Lag time and permeability reported by
the same study share the same specimens, the same analytical method and the same experimental
error; they are also two projections of the same two underlying parameters, since
`k_p ∝ K·D/h` while `lag ≈ h²/6D`. Independence must therefore be assessed along three
dimensions, which can disagree for a single record:

| Dimension | Question |
|---|---|
| **Bibliographic** | did the original study take part in the calibration of the correlations? |
| **Experimental** | do the observables come from the same experiment, sharing specimens, conditions and error? |
| **Mathematical** | is the evaluated prediction determined by a previously fitted correlation? |

The common case makes the distinction concrete: a lag time reported in a study whose permeability
entered the Potts–Guy fitting set is bibliographically contaminated, experimentally dependent, and
mathematically independent. It is therefore informative — but its informational content is bounded.
Given `k_p` from the correlation, adding a lag time supplies **one** further constraint, on `D`; it
does not supply two. Claiming the transient as wholly independent evidence would overstate it by
exactly that factor.

### 9.4 Three channels of contamination

| Channel | Mechanism | Affects |
|---|---|---|
| **QSAR fitting set** | the evaluation data, or its primary sources, were part of the set Potts–Guy or Cleek–Bunge were fitted to | Mode A above all |
| **Nominal parameter selection** | the chosen values of `h_sc`, `h_ve`, `h_dermis` and `k_cl` were taken from specific studies; a dataset drawing on those same studies is partially entangled | Modes A and B |
| **Fit-and-evaluate overlap** | parameters inferred from the same curves used to score the prediction | Mode C, and Mode B whenever reported parameters were themselves fitted (§6.2) |

### 9.5 Classification rule

Before use, every experimental record intended for validation is classified:

- **Independent** — traced and shown not to belong to the correlation-fitting sets or the
  parameter-selection studies. The only class admissible for a predictive claim.
- **Contaminated** — traceable to those sets. Usable for consistency checks, never for predictive
  claims, and reported as such.
- **Independence not established** — not yet traced. Excluded from independent validation, on the
  same operational footing as a contaminated record, but **not labelled contaminated**: the two are
  epistemically different, and asserting contamination that has not been shown is its own error.

The exclusion is deliberately conservative because the two mistakes are not symmetric: wrongly
calling a record independent inflates the claim and is the kind of error that invalidates a paper;
wrongly excluding one costs only statistical power. The label, however, stays honest about which
of the two situations applies — an untraced record is of unknown status, not a known offender.

A validation set is therefore not simply a list of measurements. It is a list of measurements with
provenance attached, and the provenance audit is a prerequisite for the first comparison, not a
later appendix.

## 10. What the audit changed

Sixteen defects were found by reading and running the code. Fourteen were fixed; two were
documented as properties of the model, because fixing them would mean replacing predicted
transport parameters with measured ones — a different model, not a bug fix.

### Documented, not changed

| # | Finding | Disposition |
|---|---|---|
| 1 | The lag time scales **linearly** with stratum corneum thickness, not quadratically: `D_sc` is derived backwards as `k_p,sc·h/K_sc`, so the `h` cancels. Measured 0.960 / 1.920 / 3.839 / 7.678 h at 7.5 / 15 / 30 / 60 µm — a factor of exactly 2.000 per doubling | documented in `docs/metodologia.md`, the README and the `latencia` field; the `h²/6D` label kept but qualified |
| 2 | A **thicker** viable epidermis gives a **higher** flux: `h_ve` never enters the aqueous resistance but does set `D_aq`, hence λ and the dermal conductance. Ibuprofen flux rises 1.771 → 2.227 µg/cm²/h as `h_ve` goes 50 → 200 µm | same three places; a sensitivity sweep over `h_ve` does not measure what it appears to |

Both are consequences of the same choice — deriving diffusivities from permeabilities — and both
bear directly on any reading of the transient, so they are recorded rather than buried.

### Fixed

| # | Finding | Fix |
|---|---|---|
| 3 | `piel-latencia` accepted anything under `6·latAna + 1`, a 6.5× band around an observed 2.44 h, so a regression that tripled the lag would pass | rewritten: the numerical lag must exceed the analytic one, the ratio must stay under 3, and each ratio must sit within 2 % of a recorded reference |
| 4 | That check ran on one molecule written in as magic numbers, duplicating `MOLECULAS["cafeina"]`, while every other skin check loops over the array | now loops over all five in-domain molecules, referencing `MOLECULAS` |
| 5 | `npm run verificar` rewrites the two result files on every run, so the documented procedure invalidated two of the nine integrity hashes | the two regenerated files are hashed **by content** with the run stamp stripped (§3.3) |
| 6 | On Node 18 or 20 the suite failed with a bare `SyntaxError`, and `engines.node` appeared to contradict the docs | `scripts/verificar.mjs`, plain JavaScript, checks the version and explains both floors; `engines` stays `>=18`, which is correct for the published package (§3.2) |
| 7 | Four header comments pointed at `src/lib/difusion.ts` and `src/lib/liberacion.ts`, paths that have not existed | corrected in `src/difusion.ts`, `src/liberacion.ts` and `scripts/verificar.ts` |
| 8 | `Bos & Meinardi (2000)` was listed among the model's ingredients for the 500 Da rule, which the code never implements — `DOMINIO.mwMax` is 1000 and no 500 appears in `src/` | relabelled as context and marked **not implemented**, with the drop attributed to the `−0.0061·M` term where it belongs |
| 9 | `solubilidad` returns physically impossible values with no guard: urea gives 24 467 mg/mL, above the density of water, against ~1 080 mg/mL measured | documented on the exported function with the urea figure, and the "upper bound" reading corrected wherever it appeared |
| 10 | `Parametros.latencia` returns `Infinity` out of domain with no flag, while its sibling `resistencias` returns `valido: false` — asymmetric error handling in one module | documented on the field, pointing at `enDominio` as the flag to read |
| 11 | `k` computed twice, in `constanteCapsula` and again inside `fraccionLiberada`, so the two could silently diverge | `fraccionLiberada` now calls `constanteCapsula`; one copy |
| 12 | `const m` inside the Thomas solver shadowed the `m: Molecula` parameter of `simular` | renamed `pivote` |
| 13 | A `Float64Array` was allocated per time step inside the inner loop — about 94 MB of churn in the mesh-convergence run at 1440 cells × 8192 steps | double-buffered, allocated twice total |
| 14 | `liberacion` had no domain guard where `difusion` has `DOMINIO` and `enDominio`, though the ranges are documented | `DOMINIO_PARTICULA` and `enDominioParticula` added, informative, mirroring `difusion` |
| 15 | The `a <= 0 \|\| a >= 1` guard in `reservaCubierta` is unreachable, since `cubiertaValida` clamps the shell to 0.45·r | kept and labelled a defensive invariant against a future change to that clamp, rather than deleted or left looking live |
| 16 | `perfil` clamped `r` to 1e-3 at the centre instead of taking the limit — a silent approximation near the core | `sin(nπr)/(πr)` factored out, which tends to `n` as `r → 0`, so the centre comes from the analytic limit |

### Evidence that the physics did not move

Fixes 11, 12, 13, 15 and 16 touch code that runs in every check, so the risk was a silent numerical
shift. The regenerated `resultados/verificacion.md` differs from the previous freeze's in exactly
two lines: the run stamp, and the rewritten lag-time row. Every other recorded figure — the 0.010 %
steady-state error, the 6.8e-13 mass balance, orders 2.04 and 0.99, the 43 % dermal share, the
`h = R/3` minimum at 33.33 nm, the 0.53 % short-time profile deviation — is byte-identical. The
worst deviation in the new lag check is 0.003 %.

---

*Generated during the Bloque 0 freeze, 2026-12-09; re-frozen 2026-12-17 after the code audit.
Any change to a path listed as frozen in §2 requires a new freeze and a new tag. This file may be
rewritten to describe a later freeze **only** as a deliberate supersession that names the freeze it
replaces, as §1 does — never edited so that it silently describes a state it does not. Each
superseded record stays byte-exact at its own tag.*
