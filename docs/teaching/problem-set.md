# Skin absorption and controlled release: a problem set

**Tool:** the interactive simulators at [egmonterrubio.com/lab](https://egmonterrubio.com/lab).
No installation is needed. The last exercise is optional and uses the `dermasim` package.

**What this set is for.** Each problem has an answer that is easy to state and hard to guess.
Several of them have an intuitive answer that is wrong, which is the point: the models are
worth running precisely where intuition fails. Three of the problems end by showing you where
the model stops being trustworthy, which is as much a result as any number.

Work through them in order. Problems 1–5 use the skin absorption simulator; 6 and 7 use the
controlled release simulator.

---

## 1. Get a feel for the barrier

*Objective: estimate the orders of magnitude of percutaneous transport, and separate the two
molecular properties that drive it.*

Run the skin simulator for urea, caffeine, nicotine, ibuprofen and testosterone. For each one
record the permeability coefficient, the lag time, and the steady-state flux.

Then answer:

a. Rank the five by steady-state flux. Is the ranking the same as the ranking by permeability
   coefficient? If not, explain the discrepancy.
b. Ibuprofen has a permeability coefficient roughly 40 times larger than nicotine's, yet a much
   smaller flux. What quantity is missing from "permeability" that explains this?
c. Across these five, which matters more for the flux: molecular weight or log P?

## 2. Is the 500-dalton rule a law?

*Objective: distinguish an empirical generalisation from a physical limit, and recognise when a
model should refuse to answer.*

Select hyaluronic acid in the simulator. It returns **"not estimated"** rather than a number.

a. Read the simulator's explanation. Why would a zero here be misleading? What is the
   difference between a scale reading zero because nothing is on it and a scale reading zero
   because it is broken?
b. The 500-dalton rule comes from Bos & Meinardi (2000), who gave three arguments: that almost
   all common contact allergens are under 500 Da; that the most commonly used topical drugs are
   under 500 Da; and that all drugs in known transdermal patches are under 500 Da. Classify each
   argument: is it a measurement of a limit, or a survey of what exists?
c. The paper's wording is absolute — a compound "must be" under 500 Da. Its evidence says
   "virtually all" and "all known". What kind of claim can the evidence support?
d. Suppose drug developers read the rule and stop testing molecules above 500 Da. What happens
   to the survey over the following twenty years?

## 3. The optimum that moves

*Objective: show that a widely repeated formulation heuristic is conditional, and find what it
depends on.*

A common piece of advice is that skin penetration is best around log P ≈ 2.

Holding molecular weight fixed at 150 Da, vary log P across the simulator's range and find the
value that maximises steady-state flux. Repeat at 300 Da and at 500 Da.

a. Report the three optima.
b. Does a universal optimum exist? If the optimum moves, in which direction does it move with
   increasing molecular weight, and why?
c. Two physical effects pull in opposite directions as log P rises. Name both, and say which one
   wins at low log P and which at high log P.

## 4. Where the flux goes: resistances in series

*Objective: interpret the classic kp·C estimate as a limiting case, and locate the missing
resistance.*

The textbook estimate of steady-state flux is the permeability coefficient times the vehicle
concentration, kp·C. The simulator also reports a steady-state flux from the full three-layer
model. For urea and for ibuprofen, record both numbers, and record the model's breakdown of
where the resistance to transport sits.

a. For urea the two flux values agree. For ibuprofen they do not. By what percentage do they
   differ?
b. Compare that percentage to the share of total resistance contributed by one specific layer.
   What do you notice?
c. State in one sentence what assumption kp·C makes that the full model does not.
d. For which kind of molecule is kp·C a safe estimate, and for which kind is it an overestimate?

## 5. What the lag time measures

*Objective: connect the transient to the physical quantity it reflects, and see why the steady
state hides information.*

Record the lag time for urea and for testosterone.

a. Testosterone's lag is more than twenty times urea's. Which physical quantity does the lag
   time depend on, and why does it differ so much between these two?
b. Run the simulation and watch the cumulative-amount curve. Sketch it. Identify the region
   where the curve is still bending and the region where it has become a straight line.
c. If you wanted to test whether the numerical solver is accurate, would you compare against the
   straight part or the bending part? Justify your answer in terms of what each region depends
   on. (Hint: an implicit scheme can be exact at steady state and still wrong in the transient.)

## 6. Thicker is slower, until it isn't

*Objective: analyse a rate constant with a geometric extremum, and interpret it physically.*

Switch to the controlled release simulator and choose the nanocapsule architecture with a
200 nm diameter. Vary the shell thickness from very thin up to the largest value the simulator
allows, and record the release rate constant and the time to 50% release.

a. Plot the time to 50% release against shell thickness. Describe the shape.
b. At what fraction of the particle radius is release slowest? Express it as a simple fraction.
c. The rate constant for a reservoir capsule goes as k ∝ 1 / [(R − h)² h], where R is the
   particle radius and h the shell thickness. Minimise k analytically and confirm your answer
   to (b).
d. Explain physically what the two competing effects are. One of them is **not** "the drug gets
   more concentrated as it leaves" — explain why that account is wrong for this model.

## 7. When the model's own assumption fails

*Objective: quantify a modelling assumption rather than accepting it, and find where it breaks.*

The reservoir model treats the capsule shell as pure resistance: a barrier the drug crosses,
holding none of it. The simulator reports how much drug the shell actually holds relative to the
core.

a. Record that ratio at a shell thickness of 5% of the radius, and again at the thickness you
   found in problem 6 where release is slowest.
b. The thin-shell literature treats shell holdup as negligible. At which of your two thicknesses
   is that defensible, and at which is it not?
c. Here is the uncomfortable part. The geometry that makes this model interesting — the minimum
   you found in problem 6 — is the same geometry where the neglected term becomes comparable to
   the modelled one. What does this mean for a release curve computed there?
d. Propose, in two or three sentences, how you would change the model to remove this assumption.
   What new quantity would the model have to track?

## 8. Optional: reproduce the numbers yourself

*Objective: treat a published model as something to check rather than to trust.*

```bash
npm install dermasim
```

a. Reproduce your answers to problems 1, 4 and 6 by calling the package directly.
b. The repository ships a verification suite (`npm run verificar`). Run it. What is the
   difference between what that suite demonstrates and what would be needed to show the model
   describes real skin?
c. Find one claim in the repository's documentation that the verification suite does **not**
   test. Propose a check that would test it.

---

## A note on what these models are

The models you have been using are verified, not validated: the checks in the repository show
the equations are solved correctly, not that they describe any particular person's skin. The
permeability correlation behind them was fitted to small molecules, and its predictions carry
uncertainty of roughly an order of magnitude even inside that range. Nothing here is a basis for
a dose, an exposure limit or a safety assessment.

That is a limitation worth sitting with rather than skipping. A model that tells you where it
stops working is more useful than one that always returns a number.

---

*This problem set is released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
You may adapt it for your course, including commercially, with attribution.*

*Gonzalez Monterrubio, E. (2026). Skin absorption and controlled release: a problem set.
<https://github.com/egmonterrubio/Dermasim>*
