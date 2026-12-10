/**
 * Regenerates every number in instructor-notes.md.
 *
 *   npm install dermasim
 *   node answers.mjs
 *
 * If a future version of the models changes a value, this script tells you
 * before a student does.
 *
 * Run from inside a clone of this repository instead? Build it first
 * (`npm install && npm run build`): the script imports the compiled package.
 *
 * CC BY 4.0 — Enrique Gonzalez Monterrubio
 */
import {
  parametros, resistencias, flujoModelo, flujoEstacionario,
  enDominio, MOLECULAS, DOMINIO,
} from "dermasim/difusion";
import { constanteCapsula, reservaCubierta, tiempoPara } from "dermasim/liberacion";

const n = (x, d = 4) => (Number.isFinite(x) ? x.toFixed(d) : String(x));
const fila = (...c) => console.log("| " + c.join(" | ") + " |");
const regla = (k) => console.log("|" + " --- |".repeat(k));

console.log("\n## 1. Get a feel for the barrier\n");
fila("Molecule", "MW", "log P", "kp (cm/h)", "Lag (h)", "Flux (µg/cm²/h)"); regla(6);
for (const m of MOLECULAS) {
  if (!enDominio(m)) continue;
  const p = parametros(m);
  fila(m.id, m.mw, m.logP, n(p.kpTotal, 5), n(p.latencia, 2), n(flujoModelo(p), 2));
}

console.log("\n## 2. Domain of applicability\n");
console.log("DOMINIO:", JSON.stringify(DOMINIO));
for (const m of MOLECULAS.filter((x) => !enDominio(x)))
  console.log(`${m.id}: MW ${m.mw} = ${m.mw / DOMINIO.mwMax}x the supported limit -> not estimated`);

console.log("\n## 3. The optimum that moves\n");
fila("MW (Da)", "Optimal log P", "Flux at optimum"); regla(3);
for (const mw of [150, 300, 500]) {
  let mejor = -Infinity, arg = NaN;
  for (let i = -300; i <= 600; i++) {
    const m = { mw, logP: i / 100 };
    if (!enDominio(m)) continue;
    const v = flujoModelo(parametros(m));
    if (v > mejor) { mejor = v; arg = m.logP; }
  }
  fila(mw, n(arg, 2), n(mejor, 2));
}

console.log("\n## 4. Resistances in series\n");
fila("Molecule", "kp·C", "Full model", "Dermis share", "Gap"); regla(5);
for (const m of MOLECULAS.filter(enDominio)) {
  const p = parametros(m), r = resistencias(p);
  const ideal = flujoEstacionario(p), real = flujoModelo(p);
  fila(m.id, n(ideal), n(real), n(r.dermis * 100, 1) + "%", n((1 - real / ideal) * 100, 1) + "%");
}
console.log("\nNote: the last two columns are the same number, not merely similar.");

console.log("\n## 6 and 7. Shell thickness, release rate and holdup\n");
const R = 100;
fila("h (nm)", "h/R", "k (1/h)", "t½ (h)", "shell / core"); regla(5);
for (const h of [2, 5, 10, 20, R / 3, 40, 45]) {
  const cap = { arquitectura: "capsula", diametroNm: 2 * R, cubiertaNm: h, logD: -16 };
  fila(n(h, 1), n(h / R, 3), n(constanteCapsula(cap), 4), n(tiempoPara(cap, 0.5), 2), n(reservaCubierta(cap), 3));
}
console.log("\nRelease is slowest at h = R/3, where the shell holds 87.5% of what the core holds.");
