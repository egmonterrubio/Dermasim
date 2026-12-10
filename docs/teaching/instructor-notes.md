# Instructor notes

Answer key and teaching notes for *Skin absorption and controlled release: a problem set*.

**Do not distribute this file to students.**

---

## Where this fits

| | |
| --- | --- |
| Courses | Pharmaceutics, biopharmaceutics, dermal and transdermal delivery, transport phenomena in biological systems, pharmaceutical nanotechnology |
| Level | Upper-level undergraduate or first-year graduate |
| Prerequisites | Fick's first law, the idea of a partition coefficient, resistances in series |
| Time | 90 minutes as a guided computer lab, or one week as a take-home set |
| Preparation | None. The simulators run in a browser with no account and no installation |
| Problem 8 | Optional. Part (a) runs on Node 18+; part (b) needs Node 22.18+, which strips TypeScript types without a flag |

Problems 1–5 use the skin absorption simulator; 6 and 7 use the controlled release simulator.
Problems 2, 4, 6 and 7 each end on a limitation of the model, which is deliberate. If you are
short on time, 1, 3 and 4 form a coherent 45-minute core.

## How the numbers in this key were produced

Every value below was computed with `dermasim` v2.1.0, the same models the web simulators run.
The script that generates them is `answers.mjs` in this folder:

```bash
npm install dermasim
node answers.mjs
```

Run it before assigning the set. If a future version changes a number, the script will tell you
rather than leaving you to discover it from a student.

Students reading values off the web interface will see rounding differences in the last digit.
Grade on the relationships and the orders of magnitude, not on exact decimals.

---

## 1. Get a feel for the barrier

With the default vehicle, molecules in the simulator's own list:

| Molecule | MW | log P | kp (cm/h) | Lag (h) | Flux (µg/cm²/h) |
| --- | --- | --- | --- | --- | --- |
| Urea | 60.06 | −2.11 | 0.00003 | 0.31 | 0.27 |
| Caffeine | 194.19 | −0.07 | 0.00012 | 1.92 | 1.16 |
| Nicotine | 162.23 | 1.17 | 0.00137 | 1.19 | 13.48 |
| Ibuprofen | 206.28 | 3.97 | 0.05119 | 2.07 | 2.03 |
| Testosterone | 288.42 | 3.32 | 0.00750 | 6.67 | 2.93 |

**a.** The rankings differ. By permeability: ibuprofen ≫ testosterone > nicotine > caffeine >
urea. By flux: **nicotine wins**, and ibuprofen falls to fourth.

**b.** Solubility. Flux is permeability times the concentration actually dissolved in the
vehicle, and a high log P destroys aqueous solubility. Ibuprofen's vehicle concentration is
limited to about 0.07 mg/mL by saturation, while nicotine's is not. Permeability describes how
fast a molecule crosses; it says nothing about how much is available to cross.

**c.** Over this range log P dominates, but the answer students should reach is that neither
alone predicts flux — which is exactly the setup for problem 3. Expect some to answer "log P"
confidently; the follow-up question is why nicotine, with a log P of only 1.17, beats everything.

> **Teaching note.** This is the whole problem set in miniature. The quantity everyone quotes
> (kp) is not the quantity that matters (flux), and the gap between them is a second physical
> property hiding in plain sight.

## 2. Is the 500-dalton rule a law?

**a.** The permeability correlation was fitted to small molecules; hyaluronic acid at roughly
10⁶ Da is about a thousand times beyond the correlation's supported range. Pushed anyway, the
exponential underflows and returns zero. A zero produced by numerical underflow and a zero
meaning impermeable are indistinguishable in the output and completely different as claims. The
scale analogy is the point: identical reading, opposite meaning.

**b.** All three are surveys. None measures a limit. The first is about immune sensitisation,
which is not the same as crossing; the second and third describe what pharmaceutical developers
selected for, which depends on cost, stability and patentability as much as on skin.

**c.** A survey supports a claim about the sample — "among the compounds we have, none exceeds
500 Da". It cannot support a claim about what is physically possible.

**d.** The survey becomes self-confirming. Molecules above 500 Da are screened out before being
tested, so the inventory contains fewer of them each year, and each year appears to confirm the
rule more strongly. Students who reach this on their own have understood something about
evidence that generalises well beyond skin.

> **Teaching note.** Worth ten minutes of discussion even if you skip the rest. Students
> encounter many rules of this shape — a census stated as a law — and most are never examined.

## 3. The optimum that moves

**a.** Maximising steady-state flux over log P at fixed molecular weight:

| MW (Da) | Optimal log P | Flux at optimum (µg/cm²/h) |
| --- | --- | --- |
| 150 | 1.68 | 34.98 |
| 300 | 1.98 | 7.34 |
| 500 | 2.20 | 0.65 |

**b.** No universal optimum exists. It drifts upward with molecular weight, and the flux at the
optimum collapses by a factor of about 50 across this range — so "optimise log P" is advice
whose value depends entirely on the mass you are working with.

**c.** Rising log P increases partitioning into the lipid-rich stratum corneum, which raises
permeability. It also lowers aqueous solubility, which lowers the concentration available to
partition. Solubility wins at high log P; partitioning wins at low log P. The optimum is where
they balance, and the balance point depends on molecular weight because mass penalises diffusion
independently of either.

## 4. Where the flux goes: resistances in series

**a.** Urea: the two agree to within 0.1%. Ibuprofen: the full model gives **43.2% less**
(3.58 vs 2.03 µg/cm²/h).

**b.** The dermis contributes **43.2%** of the total resistance. The two numbers are the same,
not merely similar. The full table:

| Molecule | kp·C | Full model | Dermis share of resistance | Gap |
| --- | --- | --- | --- | --- |
| Urea | 0.2726 | 0.2725 | 0.0% | 0.0% |
| Caffeine | 1.1627 | 1.1607 | 0.2% | 0.2% |
| Nicotine | 13.7419 | 13.4784 | 1.9% | 1.9% |
| Testosterone | 3.2745 | 2.9259 | 10.6% | 10.6% |
| Ibuprofen | 3.5778 | 2.0312 | 43.2% | 43.2% |

**c.** kp·C assumes a perfect sink below the barrier — that whatever crosses is removed
instantly, so the dermis offers no resistance.

**d.** Safe for molecules whose stratum corneum resistance dominates everything else, which here
means the polar ones. An overestimate for lipophilic molecules, where the skin's own clearance
becomes rate-limiting and the dermis stops being a sink.

> **Teaching note.** The identity in (b) is the best moment in the set. Students expect two
> roughly similar numbers and find the same number twice, because the gap between the two flux
> estimates *is* the resistance the simple formula omits. Ask them to predict the gap for
> caffeine before computing it.

## 5. What the lag time measures

**a.** Lag time scales with the square of path length divided by diffusivity, so it is dominated
by diffusivity in the stratum corneum, which falls steeply with molecular weight. Testosterone
(288 Da, 6.67 h) against urea (60 Da, 0.31 h) is a factor of 21.

**b.** The curve is concave while the concentration profile inside the membrane is still being
established, then straightens once the profile stops changing. The straight line's slope is the
steady-state flux; its intercept on the time axis is the lag.

**c.** Compare against the **bending** part. At steady state nothing is changing in time, so a
time-stepping scheme has nothing left to get wrong — an implicit method can be exact there and
badly inaccurate during the transient. Measuring convergence at steady state flatters the
solver. This repository measures its temporal convergence order during the lag phase for exactly
this reason, and reports 0.99 (first order, as implicit Euler should be) rather than the
misleadingly good number the naive measurement gives.

## 6. Thicker is slower, until it isn't

**a and b.** For a 200 nm capsule (R = 100 nm):

| h (nm) | h/R | k (1/h) | t½ (h) |
| --- | --- | --- | --- |
| 2 | 0.020 | 0.5623 | 1.23 |
| 5 | 0.050 | 0.2393 | 2.90 |
| 10 | 0.100 | 0.1333 | 5.20 |
| 20 | 0.200 | 0.0844 | 8.22 |
| **33.3** | **0.333** | **0.0729** | **9.51** |
| 40 | 0.400 | 0.0750 | 9.24 |
| 45 | 0.450 | 0.0793 | 8.74 |

Release is slowest at **h = R/3**. Past that, thickening the shell makes release faster again.

**c.** Minimising k ∝ 1/[(R − h)²h] means maximising (R − h)²h. Differentiating:
d/dh[(R − h)²h] = (R − h)(R − 3h), which vanishes at h = R/3 (the root h = R is the degenerate
case of no core). The second derivative confirms a maximum of the denominator, hence a minimum
of k.

**d.** Two effects compete. Thickening the shell lengthens the diffusion path, which slows
release. But at fixed outer radius it also shrinks the core, and a smaller core holds less drug,
so the same flux empties it sooner. k is the ratio of the shell's diffusive conductance to the
core's storage capacity, and the minimum is where the second effect overtakes the first.

The wrong account — that the remaining drug becomes more concentrated and therefore leaves
faster — would only hold at constant mass. Here the mass in the core falls as the shell grows,
which is the opposite situation.

> **Teaching note.** Students almost always predict monotonic slowing. Ask for a prediction in
> writing before they run anything; the surprise is worth more than the result.

## 7. When the model's own assumption fails

**a.** Shell holdup, as a ratio of drug in the shell to drug in the core:

| h/R | Shell / core |
| --- | --- |
| 0.020 | 0.031 |
| 0.050 | **0.080** |
| 0.100 | 0.173 |
| 0.200 | 0.406 |
| 0.333 | **0.875** |
| 0.400 | 1.222 |
| 0.450 | 1.562 |

**b.** At h = 0.05R the shell holds 8% of what the core holds, and calling it negligible is
defensible. At h = R/3 it holds 87.5%, and it is not.

**c.** The release curve computed at h = R/3 neglects a reservoir almost as large as the one it
models. The number it returns is not meaningful at the level of precision it appears to offer.
The simulator says so in visible text, which is honest, but saying so is not the same as fixing
it — and this is an open issue in the repository, not a solved problem.

**d.** Carry the shell's drug inventory as a state variable rather than assuming it away, and
compute release from a mass balance that includes it. The model would have to track the amount
stored in the shell, not just the flux through it. In the thin-shell limit any correct version
must reduce to the current closed form, which is the check that would validate it.

> **Teaching note.** This is the most valuable problem in the set and the one students resist,
> because it asks them to treat a published model as provisional. The honest framing: the author
> of the model found this, published it, and left it open.

## 8. Optional: reproduce the numbers yourself

**a.** See `answers.mjs`.

**b.** The suite compares the solver against analytic solutions, mass balance, and its own
behaviour as the mesh and time step refine. That is verification: evidence the equations are
solved correctly. Validation would require comparing predicted permeability against measured
values for real molecules in real skin, and publishing the scatter. The repository states this
distinction explicitly and lists validation as its first open issue.

**c.** Accept any defensible answer. The strongest responses identify a documented claim whose
support is a citation rather than a check — for instance that the layer thicknesses represent
human skin, which no numerical test can establish.

---

*These notes are released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).*
