# Contributing

Issues and pull requests are welcome, including ones that say a model is wrong. That is the
most useful kind.

## Running the checks

The verification suite runs straight from the TypeScript source, so it needs Node 22.18 or
newer — that is where Node strips types with no flag. The published package does not: it ships
compiled JavaScript and runs on Node 18+.

TypeScript is pinned to the 5.x line on purpose. TypeScript 7 ships a native compiler as
nineteen platform-specific optional dependencies, which makes `package-lock.json` resolve
differently on each operating system; a lockfile written on Linux then fails on an Apple
Silicon Mac. The 5.x line is plain JavaScript and the lockfile is portable.

`tsconfig.json` sets `erasableSyntaxOnly`, so `npm run build` fails on any syntax Node cannot
strip — an `enum`, a `namespace` with runtime code, a parameter property. That keeps the source
runnable by `npm run verificar` instead of letting it drift into something only `tsc` can
execute.

```bash
git clone https://github.com/egmonterrubio/Dermasim
cd Dermasim
npm install        # only TypeScript, for the build
npm run verificar  # 16 checks
npm run build      # compiles src/ to dist/
```

`npm run verificar` rewrites `resultados/verificacion.json` and `resultados/verificacion.md`.
Commit those files when the numbers change: the point of keeping them in the repository is
that a reader can see what the checks produced without running anything.

## What a good change looks like

Every claim the models make should be checkable by something in `scripts/verificar.ts`. So a
change to the physics comes with a check, and a check compares against something independent:
an analytic solution, a conservation law, a published correlation, or the model's own behaviour
as the mesh and time step refine. A check that compares the code against itself proves nothing.

Two traps this suite has already fallen into, worth knowing before you add a check:

- **`NaN` passes silently.** `NaN > worst` is `false` in JavaScript, so a naive running maximum
  never admits a `NaN` and the check reports success without having checked anything. Guard
  every sample as it arrives, not the final result. Check `guarda-nan` exists to keep this
  from coming back.
- **Measuring the reconstruction instead of the model.** Mass balance once read 0.46 %, which
  turned out to be the error of rebuilding the inflow by trapezoids from `Float32` frames, not
  an error in the simulation. Accumulate inside the step loop, with the same scheme the model
  uses.

## Scope

The models are deliberately small and one-dimensional. A change that makes them substantially
more complex needs to buy something a reader can name: a claim the models can now honestly
make that they could not before. The open items in that category are filed as issues.

## Language

Code, comments and commit messages are in Spanish; the README, the documentation and the
verification output are in English, because that is where the readers are. Either language is
fine in issues and pull requests.

## Cutting a release

`CITATION.cff` carries the **version** DOI, not the concept DOI. That is what makes a citation of
this software reproducible, and in exchange it has to be updated on every release. The order
below matters, because the version DOI does not exist until the deposit does.

1. Bump `version` in `package.json` and in `CITATION.cff`, and set `date-released`.
2. Commit, tag the commit, and push the branch and the tag.
3. Publish a GitHub Release from that tag. Zenodo mints the version DOI from it.
4. Put that DOI in `CITATION.cff` twice: the top-level `doi`, and the `value` of the first
   `identifiers` entry. Update that entry's `description` to name the new version.
5. Update the citation example in `README.md` — the version in parentheses and the DOI.
6. `npm publish`. `prepublishOnly` runs the build, the verification suite, and `npm run
   coherencia`, which refuses to publish if any of the above disagree.

Step 4's `description` is the guard. The version DOI itself cannot be checked automatically:
nothing in the repository knows what Zenodo will mint. But the description has to name the
version being published, so the previous release's DOI cannot survive a version bump without
someone editing the line it sits on.

Two consequences worth expecting rather than debugging. The archived copy on Zenodo will not
contain the DOI that deposit mints — a deposit cannot contain its own identifier, the same way
the tagged commit cannot contain its own SHA; see `BASELINE.md` §3.4. And `npm publish` run from
the wrong directory fails with a message about the package being private, which is the `private`
flag in a sibling project doing its job, not a problem with this one.
