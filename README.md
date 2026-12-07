# dermasim

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24946357.svg)](https://doi.org/10.5281/zenodo.24946357)

Educational models of **dermal transport** and **controlled release from nanoparticles**, with
a verification suite that runs in one command.

Two independent models, both small enough to read in an afternoon:

1. **Skin absorption** — one-dimensional diffusion through stratum corneum, viable epidermis and
   dermis, with first-order capillary clearance. Solved with finite volumes and implicit Euler.
2. **Release from a particle** — a reservoir nanocapsule (first-order release) and a uniformly
   loaded nanosphere (Crank's classic solution for diffusion in a sphere). Both closed form.

They power the interactive simulators at [egmonterrubio.com/lab](https://egmonterrubio.com/lab).

> **Verification is not validation.** The checks in this repository show that the equations are
> solved correctly. They do not show that the equations describe a real person's skin well. These
> models are for teaching and for building intuition — not for calculating doses, efficacy,
> safety or real systemic exposure.

## Running it

Node 22.6 or newer. No dependencies.

```bash
git clone https://github.com/egmonterrubio/dermasim
cd dermasim
npm run verificar
```

That runs all 12 checks and rewrites `resultados/verificacion.json`.

```ts
import { simular, parametros, flujoModelo, resistencias } from "./src/difusion.ts";

const ibuprofeno = { mw: 206.28, logP: 3.97 };
const p = parametros(ibuprofeno);

flujoModelo(p);        // µg/cm²/h at steady state, full model
resistencias(p);       // { sc: 0.40, acuosa: 0.17, dermis: 0.43, kpModelo }
simular(ibuprofeno, 24, 240); // 24 h of exposure in 240 frames
```

## The skin model

Diffusion through three layers in series, with a removal term standing in for the capillaries:

$$\frac{\partial C}{\partial t} = \frac{\partial}{\partial x}\left(D(x)\frac{\partial C}{\partial x}\right) - k_{cl}(x)\,C$$

Permeability comes from published correlations — Potts & Guy for the stratum corneum, Cleek &
Bunge for the watery layers — added as resistances in series:

$$\log_{10} k_{p,sc} = -2.7 + 0.71\,\log P - 0.0061\,M, \qquad k_{p,aq} = \frac{2.5}{\sqrt{M}}$$

The model needs $D$ and $K$ separately, so partitioning comes from a classic correlation and the
diffusivity follows from $k_p = KD/h$:

$$K_{sc} = P^{0.7}, \qquad D_{sc} = \frac{k_{p,sc}\,h_{sc}}{K_{sc}}$$

**Conditions.** Clean skin at $t=0$; constant vehicle activity at the surface (infinite dose); no
flux at the bottom of the domain; continuity of the activity $a = C/K$ across layer interfaces,
which is what imposes the partition jump.

**Numerics.** Finite volumes over the activity (90 cells: 30/20/40), implicit Euler at
$\Delta t = 0.01$ h, one tridiagonal solve per step.

### Where the resistance sits

This is the single most useful output of the model, and it explains why the classic perfect-sink
estimate $k_p C$ sometimes matches the full model and sometimes does not — the dermis's share of
the total resistance *is* the gap between them.

| Molecule | log P | Stratum corneum | Watery layers | Dermis |
|---|---|---|---|---|
| Urea | −2.11 | 100 % | 0 % | 0 % |
| Caffeine | −0.07 | 100 % | 0 % | 0 % |
| Nicotine | 1.17 | 97 % | 1 % | 2 % |
| Testosterone | 3.32 | 85 % | 5 % | 11 % |
| Ibuprofen | 3.97 | 40 % | 17 % | **43 %** |

## The release model

For a **nanocapsule**, a quasi-steady shell gives first-order release:

$$\frac{M_t}{M_0} = 1 - e^{-kt}, \qquad k = \frac{3DR}{(R-h)^2 h}$$

At **fixed outer radius**, a thicker shell lengthens the path but also shrinks the core, so the
drug left behind gets more concentrated. The two effects cancel at

$$\frac{dk}{dh} = 0 \implies h = \frac{R}{3}$$

Past that thickness, release speeds up again. The minimum exists *only* because $R$ is held fixed:
hold the core fixed and let the shell grow outward and $k$ falls monotonically.

For a **nanosphere** with uniform loading and a perfect sink outside, this is Crank's solution:

$$\frac{M_t}{M_\infty} = 1 - \frac{6}{\pi^2}\sum_{n=1}^{\infty}\frac{1}{n^2}e^{-n^2\pi^2 D t / R^2}$$

Below $\tau = 10^{-3}$ the series converges slowly, so the short-time approximation is used
instead; the size of the jump at the join is one of the checks.

## Verification

`npm run verificar` runs 12 checks against analytic solutions, against mass balance, and against
the model itself as the mesh and time step refine. Current results, machine-readable, live in
[`resultados/verificacion.json`](resultados/verificacion.json). The highlights:

| Check | Result |
|---|---|
| Steady-state flux vs. the three-resistance analytic solution | 0.010 % max error over five molecules |
| Mass in = mass retained + mass cleared, over 48 h | 0.46 % max error |
| Spatial convergence order | 2.04 (centred finite volumes) |
| Temporal convergence order, measured during the lag phase | 0.99 (implicit Euler is first order) |
| Time-step error left at the production Δt | ≤ 1.5 % once absorption passes 1 % of total; 0.003 % at 24 h |
| Capsule curve vs. $1 - e^{-kt}$ | < 10⁻⁴ % |
| Slowest-release thickness, found numerically | 33.33 nm vs. $R/3 = 33.33$ nm |
| Crank radial profile integrated over the sphere vs. released fraction | < 10⁻³ % of dose |

## Parameters and where they come from

| Symbol | Value | Unit | Source |
|---|---|---|---|
| $h_{sc}$ | 15 | µm | Within the 11–18 µm measured by Sandby-Møller et al. (2003) across body sites |
| $h_{ve}$ | 100 | µm | Idealised; **above** the 57–82 µm of Sandby-Møller and the ~70 µm of Wang et al. (2023). Dropping it to 70 µm moves the flux by less than 7 % |
| $h_{dermis}$ | 400 | µm | **Not** the anatomical dermis (1–4 mm): the depth of superficial dermis in the domain, with a no-flux bottom. See sensitivity below |
| $k_{cl}$ | 3 | h⁻¹ | Within the 0.32–5.0 h⁻¹ reported by Kretsos et al. (2008) |
| $k_{p,sc}$ | correlation | cm/h | Potts & Guy (1992) |
| $k_{p,aq}$ | correlation | cm/h | Cleek & Bunge (1993) |
| $S$ | correlation | mg/mL | Ran & Yalkowsky (2001), **without** the melting-point term |
| $\Delta t$ | 0.01 | h | Chosen by convergence |

### Sensitivity of the two least-constrained parameters

The criterion that governs both is $\lambda = \sqrt{D/k_{cl}}$, the depth the capillaries reach.
The 400 µm domain is adequate while $L > \lambda$. At $k_{cl} = 3$ h⁻¹, $\lambda \approx 240$ µm
and $L/\lambda \approx 1.7$. At the low end of Kretsos's range, $\lambda$ passes 700 µm,
$L/\lambda$ falls to 0.55, and the no-flux bottom starts to govern the answer.

Change in steady-state flux for ibuprofen, the most sensitive of the examples:

| | 100 µm | 200 µm | 400 µm | 1000 µm | 2000 µm |
|---|---|---|---|---|---|
| $k_{cl} = 3$ h⁻¹ | −37.2 % | −13.7 % | reference | +3.1 % | +3.1 % |

| | 0.324 h⁻¹ | 1 h⁻¹ | 3 h⁻¹ | 5.04 h⁻¹ |
|---|---|---|---|---|
| $L = 400$ µm | −67.0 % | −33.5 % | reference | +12.8 % |

Polar molecules are insensitive to both, because the stratum corneum carries all the resistance.

## Limitations

Beyond the geometry above, the model does not include: ionization with pH, metabolism in the
skin, the appendageal route through follicles and glands, differences between body sites and
between people, what a real formulation does, or pharmacokinetics once the molecule reaches the
blood. It therefore underestimates small polar molecules such as urea.

Three things about the correlations are worth stating explicitly:

- **Potts & Guy** was fitted to whole epidermal membrane permeabilities, not isolated stratum
  corneum. Using it as $k_{p,sc}$ and adding the aqueous resistance separately counts part of
  that resistance twice. The split follows Cleek & Bunge, who argue the aqueous resistance was
  nearly always negligible in Flynn's data; it weighs most on lipophilic molecules.
- **The solubility equation** implemented omits the melting-point term of the full form,
  $\log_{10} S = 0.5 - 0.01(T_m - 25) - \log P$, so it overestimates the solubility of a
  crystalline solid and with it the flux.
- **log P is that of the neutral species.** For an ionizable molecule a good share is charged at
  physiological pH and permeates far less. Ibuprofen (pKa ≈ 4.4) is treated as entirely neutral.

## References

- Potts RO, Guy RH. Predicting skin permeability. *Pharm Res.* 1992;9(5):663–669. [doi:10.1023/A:1015810312465](https://doi.org/10.1023/A:1015810312465)
- Cleek RL, Bunge AL. A new method for estimating dermal absorption from chemical exposure. 1. General approach. *Pharm Res.* 1993;10(4):497–506. [doi:10.1023/A:1018981515480](https://doi.org/10.1023/A:1018981515480)
- Sandby-Møller J, Poulsen T, Wulf HC. Epidermal thickness at different body sites. *Acta Derm Venereol.* 2003;83(6):410–413. [doi:10.1080/00015550310015419](https://doi.org/10.1080/00015550310015419)
- Kretsos K, Miller MA, Zamora-Estrada G, Kasting GB. Partitioning, diffusivity and clearance of skin permeants in mammalian dermis. *Int J Pharm.* 2008;346(1–2):64–79. [doi:10.1016/j.ijpharm.2007.06.020](https://doi.org/10.1016/j.ijpharm.2007.06.020)
- Wang J, Nitsche JM, Kasting GB, Wittum G, Nägel A. Transdermal and lateral effective diffusivities for drug transport in stratum corneum from a microscopic anisotropic diffusion model. *Eur J Pharm Biopharm.* 2023;188:271–286. [doi:10.1016/j.ejpb.2023.01.025](https://doi.org/10.1016/j.ejpb.2023.01.025)
- Ran Y, Yalkowsky SH. Prediction of drug solubility by the general solubility equation (GSE). *J Chem Inf Comput Sci.* 2001;41(2):354–357. [doi:10.1021/ci000338c](https://doi.org/10.1021/ci000338c)
- Crank J. *The Mathematics of Diffusion.* 2nd ed. Oxford: Clarendon Press; 1975. Eqs. 6.18 and 6.20.
- Siepmann J, Siepmann F. Modeling of diffusion controlled drug delivery. *J Control Release.* 2012;161(2):351–362. [doi:10.1016/j.jconrel.2011.10.006](https://doi.org/10.1016/j.jconrel.2011.10.006)

## Citing this

> Gonzalez Monterrubio, E. (2026). *dermasim: educational models of dermal transport and
> controlled release* (v1.0.0) [Software]. Zenodo. https://doi.org/10.5281/zenodo.24946358

Two DOIs, for two different jobs:

| | DOI | Use it when |
|---|---|---|
| **Concept** | [10.5281/zenodo.24946357](https://doi.org/10.5281/zenodo.24946357) | Citing the software in general. Always resolves to the latest version. |
| **Version** | [10.5281/zenodo.24946358](https://doi.org/10.5281/zenodo.24946358) | Citing v1.0.0 specifically — what you want if a result depends on the version you ran. |

GitHub's "Cite this repository" button reads [`CITATION.cff`](CITATION.cff) and will hand you
BibTeX or APA directly.

## License

Code: MIT, see [`LICENSE`](LICENSE).
Documentation in `docs/` and this README: CC BY 4.0, see [`LICENSE-docs`](LICENSE-docs).
