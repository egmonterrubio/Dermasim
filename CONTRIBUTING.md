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
