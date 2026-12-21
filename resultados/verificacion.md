<!-- Generado por scripts/verificar.ts. No editar a mano: se regenera con `npm run verificar`. -->

# Verification and sensitivity results

Run on 2026-12-21 with Node v22.24.0. 17 of 17 checks pass.

Verification is not validation: these checks show the equations are solved correctly, not that
they describe a real person's skin well.

## Checks

| Check | Against | Result | Criterion | Status |
| --- | --- | --- | --- | --- |
| Steady-state flux computed by the mesh | analytic solution of the three resistances in series, with a dermis of finite thickness | largest error 0.010 % across five molecules (Ibuprofen) | under 0.5 % | pass |
| Simulated flux against kp·C, the perfect-sink upper bound | kp·C in series (Potts–Guy with Cleek–Bunge), with no dermal resistance | always below it; up to 43 % lower for the most lipophilic case (Ibuprofen) | never above the bound | pass |
| Mass entering through the surface over 48 h | mass still in the skin + mass cleared into the circulation | largest relative error 6.8e-13 (Caffeine) | at round-off level, under 10⁻⁹ | pass |
| Order of convergence in space, refining from 90 to 180 and 360 cells | the same run with 1440 cells | observed order 2.04; the error with the page's 90 cells is 0.0051 % | order 2 ± 0.3, as centred finite volumes should give | pass |
| Order of convergence in time, measured during the lag phase | the same run with a 2/8192 h step | observed order 0.99 | order 1 ± 0.2, which is what implicit Euler gives | pass |
| Time-stepping error left at the 0.01 h step the page uses | the same curve with a step 64 times finer | up to 1.46 % once absorption reaches 1 % of the total (Caffeine); 0.176 % past 10 %; 0.0033 % at 24 h | under 2 % along the useful curve and under 0.1 % at the 24 h readout | pass |
| Lag time read off the curve, for the five in-domain molecules | h²/6D for the stratum corneum, and the recorded ratios | ratios from 1.27 to 2.54; furthest from its reference is Testosterone, by 0.003 % | above the analytic value for all five, ratio under 3, and each ratio within 2 % of the recorded one | pass |
| Concentration available in the vehicle | min(1 % nominal, solubility from the general equation) | 6 of 6 example molecules | all of them | pass |
| Model diffusivities converted to cm²/s, for the five in-domain molecules | physical bands: corneum 1.0e-12–1.0e-8, watery 1.0e-8–1.0e-5, with free water (≈1e-5) as the hard ceiling | corneum from 1.6e-11 (Testosterone) to 3.4e-10 (Urea); watery from 4.1e-7 to 9.0e-7 | all five in band; with over 15× of headroom, only a factor of 3600 crosses them | pass |
| Nanocapsule curve at five times | 1 − exp(−kt) with k = 3DR/((R−h)²h) | largest deviation < 10⁻⁴ % | under 0.01 % | pass |
| Shell thickness giving the slowest release, found by numerical search | h = R/3, the minimum of k from the derivative | 33.33 nm against 33.33 nm | within 1 % | pass |
| Jump in the curve at τ = 10⁻³, where the code switches formulas | Crank series with 500 terms | gap < 10⁻⁴ % of the dose; the curve reads 10.40 % there | under 0.1 % of the dose | pass |
| Radial profile integrated over the sphere's volume (Crank eq. 6.18) | 1 − released fraction (eq. 6.20, an independent formula) | largest difference < 10⁻³ % of the dose, at τ = 0.1 | under 1 % of the dose | pass |
| Radial profile integrated on the short-time branch (τ < 2·10⁻³), which uses a planar approximation | 1 − released fraction | largest difference 0.53 % of the dose, at τ = 0.0019 | under 2 %: it is an approximation for drawing, not for conserving volume | pass |
| Drug held in the shell against the drug held in the core, which the reservoir model assumes negligible | the thin-shell assumption that 1 − exp(−kt) rests on | 8 % with a shell at 5 % of the radius, 87 % at h = R/3, 156 % at the control's cap; the closed form matches the numerical integral to < 10⁻⁴ % | negligible only for thin shells: under 10 % at 5 % of the radius | pass |
| The non-finite guard, tested with an injected NaN sample | the naive if (v > worst) pattern, which lets the NaN through and returns a finite maximum | with the guard: NaN; without it: 0.002 | the guard must poison the result; the naive pattern must fail this test | pass |
| Mesh flux at the extremes of the sensitivity sweep | the analytic expression with the same physiology | largest error 0.22 % (ibuprofeno 2000 µm, 3 1/h) | under 1 %: at the deepest domain the dermis's 40 cells start to run short | pass |

## Where the resistance sits

| Molecule | log P | Stratum corneum | Watery layers | Dermis |
| --- | --- | --- | --- | --- |
| Urea | -2.11 | 100 % | 0 % | 0 % |
| Caffeine | -0.07 | 100 % | 0 % | 0 % |
| Nicotine | 1.17 | 97 % | 1 % | 2 % |
| Ibuprofen | 3.97 | 40 % | 17 % | 43 % |
| Testosterone | 3.32 | 85 % | 5 % | 11 % |

## Change in steady-state flux with domain depth (clearance 3 h⁻¹)

| Depth | Urea | Caffeine | Nicotine | Ibuprofen | Testosterone |
| --- | --- | --- | --- | --- | --- |
| 100 µm | -0.1 % | -0.2 % | -2.7 % | -37.2 % | -11.7 % |
| 200 µm | -0.0 % | -0.1 % | -0.8 % | -13.7 % | -3.3 % |
| 400 µm | 0.0 % | 0.0 % | 0.0 % | 0.0 % | 0.0 % |
| 1000 µm | 0.0 % | 0.0 % | 0.2 % | 3.1 % | 0.6 % |
| 2000 µm | 0.0 % | 0.0 % | 0.2 % | 3.1 % | 0.6 % |

## Change in steady-state flux with clearance (domain 400 µm)

| Clearance | Urea | Caffeine | Nicotine | Ibuprofen | Testosterone |
| --- | --- | --- | --- | --- | --- |
| 0.324 h⁻¹ | -0.2 % | -0.8 % | -8.6 % | -67.0 % | -32.0 % |
| 1 h⁻¹ | -0.0 % | -0.2 % | -2.3 % | -33.5 % | -10.5 % |
| 3 h⁻¹ | 0.0 % | 0.0 % | 0.0 % | 0.0 % | 0.0 % |
| 5.04 h⁻¹ | 0.0 % | 0.0 % | 0.5 % | 12.8 % | 2.8 % |

## How far the capillaries reach, λ = √(D/k_cl)

| Molecule | λ at 3 h⁻¹ | L/λ | λ at 0.32 h⁻¹ | L/λ |
| --- | --- | --- | --- | --- |
| Urea | 328 µm | 1.22 | 998 µm | 0.40 |
| Caffeine | 245 µm | 1.64 | 744 µm | 0.54 |
| Nicotine | 256 µm | 1.56 | 778 µm | 0.51 |
| Ibuprofen | 241 µm | 1.66 | 733 µm | 0.55 |
| Testosterone | 222 µm | 1.81 | 674 µm | 0.59 |

The dermis's share of the resistance is, exactly, the gap between the model's steady-state flux
and the perfect-sink bound kp·C. The 400 µm domain is adequate while L exceeds λ.
