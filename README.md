# dermasim

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24946357.svg)](https://doi.org/10.5281/zenodo.24946357)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Models of percutaneous absorption and controlled release from nanoparticles, with a reproducible
verification suite. They power the interactive simulators at
[egmonterrubio.com/lab](https://egmonterrubio.com/lab).

## Overview

Two independent models, both small enough to read in an afternoon:

1. **Skin absorption** — one-dimensional diffusion through stratum corneum, viable epidermis and
   dermis, with first-order capillary clearance. Finite volumes, implicit Euler.
2. **Release from a particle** — a reservoir nanocapsule (first-order release) and a uniformly
   loaded nanosphere (Crank's solution for diffusion in a sphere). Both closed form.

They are written for **teaching and for building intuition**: for someone who wants to see why a
lipophilic molecule piles up in the skin instead of reaching the blood, or why a thicker shell
does not always slow a capsule down. They are read by students, by formulators who want a feel
for the trade-offs, and by anyone who wants to check the arithmetic behind a claim.

> **Verification is not validation.** The checks here show the equations are solved correctly.
> They do not show the equations describe a real person's skin well. Do not use these models to
> calculate doses, efficacy, safety or real systemic exposure.

## Interactive demos

| | |
|---|---|
| **Skin absorption** | [egmonterrubio.com/lab](https://egmonterrubio.com/lab) — pick a molecule or set molecular weight and log P by hand, and watch it cross a cross-section of skin over 24 h. |
| **Controlled release** | Same page, lower down — switch between a nanocapsule and a nanosphere and change diameter, shell thickness and polymer density. |

Both run entirely in the browser, on the code in this repository, with no server.

### Skin absorption

![The skin absorption simulator: a cross-section of skin with the molecule crossing it, the
controls for molecular weight and log P, the readouts for permeability, lag time and steady-state
flux, and the cumulative curve over 24 hours.](docs/img/simulador-piel.png)

### Controlled release

![The controlled release simulator: a cross-section of a nanocapsule with its core and shell, the
controls for diameter, shell thickness and polymer density, the readouts for half-release time and
fraction released, and the release curve on a log time axis.](docs/img/simulador-liberacion.png)

## Teaching

A problem set built on the simulators, ready to assign as it stands.

| | |
|---|---|
| [`problem-set.md`](docs/teaching/problem-set.md) | Eight problems; the first seven need no installation. Each has an answer that is easy to state and hard to guess, and several have an intuitive answer that is wrong. |
| [`instructor-notes.md`](docs/teaching/instructor-notes.md) | Answer key, where the set fits in a syllabus, and what each problem is for. |
| [`answers.mjs`](docs/teaching/answers.mjs) | Regenerates every number in the key from this package, so a future version cannot leave the key quietly stale. |

Written for a 90-minute computer lab or a week's take-home set in pharmaceutics, biopharmaceutics,
dermal and transdermal delivery, or transport phenomena in biological systems. Released under
CC BY 4.0: adapt it for your course, including commercially, with attribution.

Four of the problems end on a limitation of the models rather than a number, which is deliberate.

## Quick start

```bash
npm install dermasim
```

No runtime dependencies. The published package ships compiled ES modules with TypeScript
declarations, so it runs on Node 18 or newer and in any bundler; the TypeScript source is
included too, because reading it is part of the point.

```ts
import { simular, parametros, flujoModelo, resistencias } from "dermasim/difusion";

const ibuprofeno = { mw: 206.28, logP: 3.97 };
const p = parametros(ibuprofeno);

flujoModelo(p);                  // µg/cm²/h at steady state, full model
resistencias(p);                 // { sc: 0.40, acuosa: 0.17, dermis: 0.43, kpModelo }
simular(ibuprofeno, 24, 240);    // 24 h of exposure in 240 frames
```

```ts
import { fraccionLiberada, reservaCubierta, enDominioParticula } from "dermasim/liberacion";

const capsula = { arquitectura: "capsula", diametroNm: 200, cubiertaNm: 15, logD: -16 } as const;

fraccionLiberada(capsula, 24);   // fraction released at 24 h
reservaCubierta(capsula);        // drug held in the shell / drug held in the core
enDominioParticula(capsula);     // true if R and D sit inside the documented ranges
```

Both models are also reachable as namespaces from the root, which keeps it obvious which
one you are calling:

```ts
import { difusion, liberacion } from "dermasim";
```

To run the checks yourself, which is the point of the suite, clone the repository instead.
That path needs Node 22.18 or newer, because the checks run straight from the TypeScript
source, and that is the version where Node strips types without a flag:

```bash
git clone https://github.com/egmonterrubio/Dermasim
cd Dermasim
npm run verificar
```

That runs all 16 checks and rewrites `resultados/verificacion.json` and
`resultados/verificacion.md`.

## Scientific models

### Skin absorption

Diffusion through three layers in series, with a removal term standing in for the capillaries:

$$\frac{\partial C}{\partial t} = \frac{\partial}{\partial x}\left(D(x)\frac{\partial C}{\partial x}\right) - k_{cl}(x)\,C$$

Permeability from published correlations — Potts & Guy for the stratum corneum, Cleek & Bunge for
the watery layers — added as resistances in series:

$$\log_{10} k_{p,sc} = -2.7 + 0.71\,\log P - 0.0061\,M, \qquad k_{p,aq} = \frac{2.5}{\sqrt{M}}$$

The model needs $D$ and $K$ separately, so partitioning comes from a classic correlation and the
diffusivity follows from $k_p = KD/h$:

$$K_{sc} = P^{0.7}, \qquad D_{sc} = \frac{k_{p,sc}\,h_{sc}}{K_{sc}}$$

**Conditions.** Clean skin at $t=0$; constant vehicle activity at the surface (infinite dose); no
flux at the bottom of the domain; continuity of the activity $a = C/K$ across layer interfaces,
which is what imposes the partition jump.

**Numerics.** Finite volumes over the activity (90 cells: 30/20/40), implicit Euler at
$\Delta t = 0.01$ h, one tridiagonal solve per step.

#### Where the resistance sits

The single most useful output of the model. It explains why the classic perfect-sink estimate
$k_p C$ sometimes matches the full model and sometimes does not: **the dermis's share of the
total resistance is exactly the gap between them.**

| Molecule | log P | Stratum corneum | Watery layers | Dermis |
|---|---|---|---|---|
| Urea | −2.11 | 100 % | 0 % | 0 % |
| Caffeine | −0.07 | 100 % | 0 % | 0 % |
| Nicotine | 1.17 | 97 % | 1 % | 2 % |
| Testosterone | 3.32 | 85 % | 5 % | 11 % |
| Ibuprofen | 3.97 | 40 % | 17 % | **43 %** |

### Release from a particle

For a **nanocapsule**, a quasi-steady shell gives first-order release:

$$\frac{M_t}{M_0} = 1 - e^{-kt}, \qquad k = \frac{3DR}{(R-h)^2 h}$$

Inside the shell the quasi-steady profile of a **spherical** layer, not a straight line:

$$C(r) = C_a\,\frac{a(R-r)}{r(R-a)}$$

For a **nanosphere** with uniform loading and a perfect sink outside, Crank's solution:

$$\frac{M_t}{M_\infty} = 1 - \frac{6}{\pi^2}\sum_{n=1}^{\infty}\frac{1}{n^2}e^{-n^2\pi^2 D t / R^2}$$

Below $\tau = Dt/R^2 = 10^{-3}$ the series converges slowly, so a short-time approximation is used
instead; the jump at the join is measured, not assumed.

#### The minimum at h = R/3

$k$ is the ratio of the shell's **diffusive conductance** to the core's **storage capacity**.
Thickening the shell at fixed outer radius lowers both: conductance as $a/h$, capacity as $a^3$.
Below $h = R/3$ the fall in conductance dominates and release slows; above it the fall in capacity
dominates, and release speeds up again:

$$\frac{dk}{dh} = 0 \implies h = \frac{R}{3}$$

The minimum exists **only because $R$ is held fixed**. Hold the core fixed and let the shell grow
outward and $k$ falls monotonically: thicker always slows it down. Same equation, opposite
conclusion; what changed is the constraint.

With a caveat the model imposes on itself. The derivation assumes the shell holds a negligible
amount of drug next to the core. Integrating the profile above says otherwise:

| h/R | shell holds, relative to the core |
|---|---|
| 0.05 | 8 % |
| 0.15 | 28 % |
| 0.25 | 56 % |
| **0.333** | **87 %** |
| 0.45 (cap) | 156 % |

The equation stays the correct consequence of its assumptions, but the thin-shell assumption wears
thin exactly where the minimum sits. The simulator says so on screen once the shell passes 30 %.

## Verification

`npm run verificar` runs 16 checks against analytic solutions, against mass balance, and against
the model itself as the mesh and time step refine. Machine-readable results in
[`resultados/verificacion.json`](resultados/verificacion.json), the same tables as markdown in
[`resultados/verificacion.md`](resultados/verificacion.md). The highlights:

| Check | Result |
|---|---|
| Steady-state flux vs. the three-resistance analytic solution | 0.010 % max error over five molecules |
| Mass in = mass retained + mass cleared, over 48 h | 7·10⁻¹³ relative — round-off |
| Spatial convergence order | 2.04 (centred finite volumes) |
| Temporal convergence order, measured during the lag phase | 0.99 (implicit Euler is first order) |
| Time-step error left at the production Δt | ≤ 1.5 % once absorption passes 1 % of total; 0.003 % at 24 h |
| Capsule curve vs. $1 - e^{-kt}$ | < 10⁻⁴ % |
| Slowest-release thickness, found numerically | 33.33 nm vs. $R/3 = 33.33$ nm |
| Crank radial profile integrated over the sphere vs. released fraction | < 10⁻³ % of dose |
| Same, on the short-time planar branch | 0.53 % of dose |
| Shell holdup, closed form vs. numerical integration | < 10⁻⁴ % |

Every pass condition is guarded against non-finite values: in JavaScript `NaN > worst` is `false`,
so without the guard a check could pass without having checked anything.

## Sensitivity analysis

The two least-constrained parameters are the dermal domain depth and the clearance constant, both
choices rather than measurements. What governs their effect is $\lambda = \sqrt{D/k_{cl}}$, the
depth the capillaries reach.

Truncating the domain does not act like a threshold: the dermal conductance grows as
$g(\infty)\tanh(L/\lambda)$. At $L/\lambda \approx 1.7$, $\tanh$ is 0.94, so the finite domain
contributes 6 % less than an infinite dermis. How much that moves the flux depends on the share of
resistance the dermis carries — none for urea, a few points for ibuprofen. At the low end of
Kretsos's range, $\lambda$ passes 700 µm, $L/\lambda$ falls below 0.6, and the no-flux bottom does
govern the answer.

Change in steady-state flux for ibuprofen, the most sensitive of the examples:

| | 100 µm | 200 µm | 400 µm | 1000 µm | 2000 µm |
|---|---|---|---|---|---|
| $k_{cl} = 3$ h⁻¹ | −37.2 % | −13.7 % | reference | +3.1 % | +3.1 % |

| | 0.324 h⁻¹ | 1 h⁻¹ | 3 h⁻¹ | 5.04 h⁻¹ |
|---|---|---|---|---|
| $L = 400$ µm | −67.0 % | −33.5 % | reference | +12.8 % |

Full tables for all five molecules in [`resultados/verificacion.md`](resultados/verificacion.md).

### Parameters and where they come from

| Symbol | Value | Unit | Source |
|---|---|---|---|
| $h_{sc}$ | 15 | µm | Within the 11–18 µm measured by Sandby-Møller et al. (2003) across body sites |
| $h_{ve}$ | 100 | µm | Idealised; **above** the 57–82 µm of Sandby-Møller and the ~70 µm of Wang et al. (2023). Dropping it to 70 µm moves the flux by under 7 % — **downwards**, see Limitations |
| $h_{dermis}$ | 400 | µm | **Not** the anatomical dermis (1–4 mm): the depth of superficial dermis in the domain, with a no-flux bottom |
| $k_{cl}$ | 3 | h⁻¹ | Within the 0.32–5.0 h⁻¹ reported by Kretsos et al. (2008) |
| $k_{p,sc}$ | correlation | cm/h | Potts & Guy (1992) |
| $k_{p,aq}$ | correlation | cm/h | Cleek & Bunge (1993) |
| $S$ | correlation | mg/mL | Ran & Yalkowsky (2001), **without** the melting-point term, so it is a liquid-state estimate and not a bound on measured solubility |
| $\Delta t$ | 0.01 | h | Chosen by convergence |

## Limitations

The skin model does not include ionization with pH, metabolism in the skin, the appendageal route
through follicles and glands, differences between body sites and between people, what a real
formulation does, or pharmacokinetics once the molecule reaches the blood. It therefore
underestimates small polar molecules such as urea.

Two consequences of predicting the transport parameters instead of measuring them are worth
knowing before reading anything into a sensitivity sweep. **The lag time scales linearly with
stratum corneum thickness, not quadratically**, because $D_{sc}$ is derived backwards from
$k_{p,sc}$ and the $h$ cancels. And **a thicker viable epidermis gives a higher flux**, because
$h_{ve}$ sets $D_{aq}$ and therefore how little the dermis impedes transport, while never entering
the aqueous resistance itself. Both are worked through with numbers in
[`docs/metodologia.md`](docs/metodologia.md).

The release model does not include polymer erosion or swelling, undissolved drug, a boundary layer
or saturation in the surrounding medium, polydispersity, or any interaction with tissue.

Three things about the correlations are worth stating explicitly:

- **Potts & Guy** was fitted to whole epidermal membrane permeabilities, not isolated stratum
  corneum. Using it as $k_{p,sc}$ and adding the aqueous resistance separately counts part of that
  resistance twice. The split follows Cleek & Bunge, who argue the aqueous resistance was nearly
  always negligible in Flynn's data; it weighs most on lipophilic molecules.
- **The solubility equation** implemented omits the melting-point term of the full form,
  $\log_{10} S = 0.5 - 0.01(T_m - 25) - \log P$, so it overestimates the solubility of a
  crystalline solid and with it the flux.
- **log P is that of the neutral species.** For an ionizable molecule a good share is charged at
  physiological pH and permeates far less. Ibuprofen (pKa ≈ 4.4) is treated as entirely neutral.

## Roadmap

Ordered by how much each would change what the models can honestly claim.

- **Validation against experimental data.** Compare predicted $k_p$ against published measured
  values for a set of molecules, and publish the scatter. This is what would turn "verified" into
  "validated" for the first time.
- **Ionization with pH.** Split log P into the neutral and charged species and let skin-surface
  and physiological pH decide the balance. Affects every ionizable drug, which is most of them.
- **Shell holdup in the capsule.** Carry the drug stored in the shell explicitly, so the release
  curve stops depending on an assumption that fails for thick shells.
- **Finite dose.** Let the vehicle deplete, which is what actually happens with a topical product.

## Citation

> Gonzalez Monterrubio, E. (2026). *dermasim: educational models of dermal transport and
> controlled release* (Version 2.2.0) [Computer software]. Zenodo.
> https://doi.org/10.5281/zenodo.24946357

Two DOIs, for two different jobs:

| | DOI | Use it when |
|---|---|---|
| **Concept** | [10.5281/zenodo.24946357](https://doi.org/10.5281/zenodo.24946357) | Citing the software in general. Always resolves to the latest version. |
| **Version** | listed on the [Zenodo record](https://doi.org/10.5281/zenodo.24946357) | Citing one release specifically — what you want if a result depends on the version you ran. |

GitHub's "Cite this repository" button reads [`CITATION.cff`](CITATION.cff) and will hand you
BibTeX or APA directly.

## Contributing

Corrections to the physics are the most welcome kind of contribution, and several of the checks in
this repository exist because someone pointed at a number that looked wrong. Open an issue with
what you think is off and why; if it touches the models, say which check would catch it.

Pull requests are welcome too. Run `npm run verificar` before opening one — the committed results
in `resultados/` should match what the script produces on your machine.

[`CONTRIBUTING.md`](CONTRIBUTING.md) has the setup, what makes a check worth adding, and two
mistakes this suite has already made that are easy to repeat.

## References

- Potts RO, Guy RH. Predicting skin permeability. *Pharm Res.* 1992;9(5):663–669. [doi:10.1023/A:1015810312465](https://doi.org/10.1023/A:1015810312465)
- Cleek RL, Bunge AL. A new method for estimating dermal absorption from chemical exposure. 1. General approach. *Pharm Res.* 1993;10(4):497–506. [doi:10.1023/A:1018981515480](https://doi.org/10.1023/A:1018981515480)
- Sandby-Møller J, Poulsen T, Wulf HC. Epidermal thickness at different body sites. *Acta Derm Venereol.* 2003;83(6):410–413. [doi:10.1080/00015550310015419](https://doi.org/10.1080/00015550310015419)
- Kretsos K, Miller MA, Zamora-Estrada G, Kasting GB. Partitioning, diffusivity and clearance of skin permeants in mammalian dermis. *Int J Pharm.* 2008;346(1–2):64–79. [doi:10.1016/j.ijpharm.2007.06.020](https://doi.org/10.1016/j.ijpharm.2007.06.020)
- Wang J, Nitsche JM, Kasting GB, Wittum G, Nägel A. Transdermal and lateral effective diffusivities for drug transport in stratum corneum from a microscopic anisotropic diffusion model. *Eur J Pharm Biopharm.* 2023;188:271–286. [doi:10.1016/j.ejpb.2023.01.025](https://doi.org/10.1016/j.ejpb.2023.01.025)
- Ran Y, Yalkowsky SH. Prediction of drug solubility by the general solubility equation (GSE). *J Chem Inf Comput Sci.* 2001;41(2):354–357. [doi:10.1021/ci000338c](https://doi.org/10.1021/ci000338c)
- Crank J. *The Mathematics of Diffusion.* 2nd ed. Oxford: Clarendon Press; 1975. Eqs. 6.18 and 6.20.
- Siepmann J, Siepmann F. Modeling of diffusion controlled drug delivery. *J Control Release.* 2012;161(2):351–362. [doi:10.1016/j.jconrel.2011.10.006](https://doi.org/10.1016/j.jconrel.2011.10.006)

## License

Code: MIT, see [`LICENSE`](LICENSE).
Documentation in `docs/` and this README: CC BY 4.0, see [`LICENSE-docs`](LICENSE-docs).
