/**
 * scripts/verificar.ts — comprobaciones numéricas de los dos modelos del lab.
 *
 * Corre el mismo código que corre en el navegador (src/difusion.ts y
 * src/liberacion.ts) y compara sus resultados contra soluciones analíticas,
 * contra el balance de masa y contra sí mismo al refinar la malla y el paso de tiempo.
 *
 * Uso:  node --experimental-strip-types scripts/verificar.ts
 * Escribe resultados/verificacion.json.
 */
import { writeFileSync } from "node:fs";
import {
  simular, parametros, flujoEstacionario, flujoModelo, resistencias, solubilidad, enDominio, FISIOLOGIA, type Fisiologia,
  MOLECULAS, GROSOR, NODOS,
} from "../src/difusion.ts";
import { fraccionLiberada, perfil, cubiertaValida, reservaCubierta, type Particula } from "../src/liberacion.ts";

type Texto = {
  que: string;        // qué se comprueba
  contra: string;     // contra qué
  medida: string;     // el número que resultó
  tolerancia: string; // el criterio
};
type Prueba = {
  id: string;
  modelo: "piel" | "liberacion";
  pasa: boolean;
  es: Texto;
  en: Texto;
};

const pruebas: Prueba[] = [];

/** Nombres de las moléculas en inglés, para los textos y las tablas en inglés. */
const NOMBRE: Record<string, string> = {
  urea: "Urea", cafeina: "Caffeine", nicotina: "Nicotine",
  ibuprofeno: "Ibuprofen", testosterona: "Testosterone",
};
const nm = (id: string) => NOMBRE[id] ?? id;
/**
 * Guarda contra NaN e Infinity. En JavaScript `NaN > peor` es false, así que un valor
 * no finito nunca actualiza el peor caso y la comprobación pasaría en silencio sin
 * haber comprobado nada. Toda condición de aprobación va envuelta en esto.
 */
const fin = (...xs: number[]) => xs.every((x) => Number.isFinite(x));

/**
 * Acumulador del peor caso con la guarda en CADA muestra, no solo al final.
 * Con `if (v > peor) peor = v`, un NaN nunca entra —NaN > x es false— y el máximo se
 * queda finito, así que comprobar `fin(peor)` después no sirve de nada: la prueba
 * aprobaría sin haber comprobado esa muestra. Aquí un valor no finito envenena el
 * resultado, que es lo que debe hacer.
 */
function peorCaso(modo: "max" | "min" = "max") {
  let peor = modo === "max" ? -Infinity : Infinity;
  let etiqueta = "";
  let sano = true;
  return {
    ver(v: number, e = "") {
      if (!Number.isFinite(v)) { sano = false; return; }
      if (modo === "max" ? v > peor : v < peor) { peor = v; etiqueta = e; }
    },
    get valor(): number { return sano && Number.isFinite(peor) ? peor : NaN; },
    get etiqueta(): string { return etiqueta; },
  };
}

const num = (x: number, d = 2) => x.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = (x: number, d = 2) => {
  const v = 100 * x;
  if (v > 0 && v < 10 ** -d) {
    const sup = (n: string) => n.replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c]);
    return `< 10${sup("-" + d).replace("-", "⁻")} %`;
  }
  return `${num(v, d)} %`;
};

/* ===================== Modelo de la piel ===================== */

// 1. Flujo estacionario numérico contra la solución analítica con las MISMAS condiciones:
//    estrato córneo y capas acuosas en serie, más la resistencia de una dermis de espesor
//    finito que retira con constante kcl (resistencia √(D·kcl)·tanh(L/λ), λ = √(D/kcl)).
const KCL = 3; // 1/h, la depuración capilar que usa el modelo
{
  const acc = peorCaso();
  for (const m of MOLECULAS) {
    if (!enDominio(m)) continue; // fuera del dominio no hay número que comprobar
    const horas = 480, fot = 480;
    const r = simular(m, horas, fot);
    const jNum = (r.sistemica[fot] - r.sistemica[fot - 1]) / (horas / fot);
    acc.ver(Math.abs(jNum / flujoModelo(parametros(m)) - 1), m.id);
  }
  const peor = acc.valor, peorMol = acc.etiqueta;
  pruebas.push({
    id: "piel-estacionario",
    modelo: "piel",
    pasa: fin(peor) && peor < 0.005,
    es: {
      que: "Flujo en estado estacionario que calcula la malla",
      contra: "solución analítica de las tres resistencias en serie, con la dermis de espesor finito",
      medida: `error máximo ${pct(peor, 3)} sobre cinco moléculas (${peorMol})`,
      tolerancia: "menor que 0.5 %",
    },
    en: {
      que: "Steady-state flux computed by the mesh",
      contra: "analytic solution of the three resistances in series, with a dermis of finite thickness",
      medida: `largest error ${pct(peor, 3)} across five molecules (${nm(peorMol)})`,
      tolerancia: "under 0.5 %",
    },
  });
}

// 2. La dermis no es un sumidero perfecto: el flujo simulado tiene que quedar por debajo
//    de kp·C, que es la cota superior clásica. Se reporta cuánto, porque no es poco.
{
  const acc = peorCaso("min");
  let todasPorDebajo = true;
  for (const m of MOLECULAS) {
    if (!enDominio(m)) continue;
    const horas = 480, fot = 480;
    const r = simular(m, horas, fot);
    const jNum = (r.sistemica[fot] - r.sistemica[fot - 1]) / (horas / fot);
    const razon = jNum / flujoEstacionario(parametros(m));
    if (!(razon <= 1.001)) todasPorDebajo = false;
    acc.ver(razon, m.id);
  }
  const menor = acc.valor, menorMol = acc.etiqueta;
  pruebas.push({
    id: "piel-sumidero",
    modelo: "piel",
    pasa: fin(menor) && todasPorDebajo,
    es: {
      que: "Flujo simulado comparado con kp·C, la cota de sumidero perfecto",
      contra: "kp·C en serie (Potts–Guy con Cleek–Bunge), sin resistencia de la dermis",
      medida: `siempre por debajo; hasta ${pct(1 - menor, 0)} menos en el caso más lipofílico (${menorMol})`,
      tolerancia: "nunca por encima de la cota",
    },
    en: {
      que: "Simulated flux against kp·C, the perfect-sink upper bound",
      contra: "kp·C in series (Potts–Guy with Cleek–Bunge), with no dermal resistance",
      medida: `always below it; up to ${pct(1 - menor, 0)} lower for the most lipophilic case (${nm(menorMol)})`,
      tolerancia: "never above the bound",
    },
  });
}

// 3. Balance de masa. La entrada por la superficie ya la acumula el propio integrador
//    en cada paso interno y con el mismo esquema implícito que la depuración, así que
//    la comprobación se hace sobre una sola discretización. Antes se reconstruía por
//    trapecios desde los fotogramas (que son Float32 y van a 4 pasos internos cada uno),
//    y lo que medía era esa diferencia de método, no una pérdida de masa del solver.
{
  const acc = peorCaso();
  for (const m of MOLECULAS) {
    if (!enDominio(m)) continue;
    const horas = 48, fot = 240;
    const r = simular(m, horas, fot);
    acc.ver(Math.abs(r.entrada[fot] - (r.enPiel[fot] + r.sistemica[fot])) / (r.enPiel[fot] + r.sistemica[fot]), m.id);
  }
  const peor = acc.valor, peorMol = acc.etiqueta;
  pruebas.push({
    id: "piel-masa",
    modelo: "piel",
    pasa: fin(peor) && peor < 1e-9,
    es: {
      que: "Masa que entra por la superficie en 48 h",
      contra: "masa que queda en la piel + masa depurada a la circulación",
      medida: `error máximo ${peor.toExponential(1)} relativo (${peorMol})`,
      tolerancia: "al nivel del redondeo, menor que 10⁻⁹",
    },
    en: {
      que: "Mass entering through the surface over 48 h",
      contra: "mass still in the skin + mass cleared into the circulation",
      medida: `largest relative error ${peor.toExponential(1)} (${nm(peorMol)})`,
      tolerancia: "at round-off level, under 10⁻⁹",
    },
  });
}

// 4. Convergencia espacial: orden observado al refinar la malla, con el paso de tiempo
//    fijo y fino para que el error temporal no contamine la medida.
{
  const m = { mw: 194.19, logP: -0.07 }; // cafeína
  const dt = { dtMax: 1 / 1024 };
  const malla = (f: number) => ({ ...dt, nodos: { sc: 30 * f, ve: 20 * f, dermis: 40 * f } });
  const ref = simular(m, 24, 24, undefined, malla(16)).sistemica[24];
  const err = (f: number) => Math.abs(simular(m, 24, 24, undefined, malla(f)).sistemica[24] - ref) / ref;
  const e1 = err(1), e2 = err(2), e4 = err(4);
  const orden = (Math.log2(e1 / e2) + Math.log2(e2 / e4)) / 2;
  pruebas.push({
    id: "piel-malla",
    modelo: "piel",
    pasa: fin(orden, e1, e2, e4) && Math.abs(orden - 2) < 0.3 && e1 < 0.001,
    es: {
      que: "Orden de convergencia en el espacio, refinando de 90 a 180 y 360 celdas",
      contra: "la misma corrida con 1440 celdas",
      medida: `orden observado ${num(orden, 2)}; el error con las 90 celdas de la página es ${pct(e1, 4)}`,
      tolerancia: "orden 2 ± 0.3, como corresponde a volúmenes finitos centrados",
    },
    en: {
      que: "Order of convergence in space, refining from 90 to 180 and 360 cells",
      contra: "the same run with 1440 cells",
      medida: `observed order ${num(orden, 2)}; the error with the page's 90 cells is ${pct(e1, 4)}`,
      tolerancia: "order 2 ± 0.3, as centred finite volumes should give",
    },
  });
}

// 5. Convergencia temporal: Euler implícito es de PRIMER orden. Se mide en pleno
//    transitorio, porque en estado estacionario el esquema es exacto con cualquier paso
//    y la medida saldría engañosamente buena.
{
  const ibu = { mw: 206.28, logP: 3.97 }; // latencia ≈ 2 h: el transitorio se ve bien
  const en2h = (dtMax: number) => simular(ibu, 2, 1, undefined, { dtMax }).sistemica[1];
  const ref = en2h(2 / 8192);
  const err = (dt: number) => Math.abs(en2h(dt) - ref) / ref;
  const e1 = err(0.125), e2 = err(0.0625), e4 = err(0.03125);
  const orden = (Math.log2(e1 / e2) + Math.log2(e2 / e4)) / 2;
  pruebas.push({
    id: "piel-paso",
    modelo: "piel",
    pasa: fin(orden, e1, e2, e4) && Math.abs(orden - 1) < 0.2,
    es: {
      que: "Orden de convergencia en el tiempo, medido durante la latencia",
      contra: "la misma corrida con paso 2/8192 h",
      medida: `orden observado ${num(orden, 2)}`,
      tolerancia: "orden 1 ± 0.2, que es lo que da Euler implícito",
    },
    en: {
      que: "Order of convergence in time, measured during the lag phase",
      contra: "the same run with a 2/8192 h step",
      medida: `observed order ${num(orden, 2)}`,
      tolerancia: "order 1 ± 0.2, which is what implicit Euler gives",
    },
  });
}

// 5b. Cuánto error temporal queda con el paso que de verdad usa la página.
//     Al principio de la curva el error relativo es grande porque lo absorbido es casi cero;
//     se reporta a partir de que lo absorbido ya significa algo.
{
  const a1 = peorCaso(), a10 = peorCaso(), aF = peorCaso();
  for (const m of MOLECULAS) {
    if (!enDominio(m)) continue;
    const fino = simular(m, 24, 240, undefined, { dtMax: 24 / 240 / 64 });
    const prod = simular(m, 24, 240);
    const tot = fino.sistemica[240];
    const err = (i: number) => Math.abs(prod.sistemica[i] - fino.sistemica[i]) / fino.sistemica[i];
    const desde = (frac: number) => {
      let x = 0;
      for (let i = 1; i <= 240; i++) if (fino.sistemica[i] >= frac * tot) x = Math.max(x, err(i));
      return x;
    };
    a1.ver(desde(0.01), m.id);
    a10.ver(desde(0.1), m.id);
    aF.ver(err(240), m.id);
  }
  const peor1 = a1.valor, peor10 = a10.valor, peorFinal = aF.valor, peorMol = a1.etiqueta;
  pruebas.push({
    id: "piel-paso-produccion",
    modelo: "piel",
    pasa: fin(peor1, peor10, peorFinal) && peor1 < 0.02 && peorFinal < 0.001,
    es: {
      que: "Error temporal que queda con el paso de 0.01 h que usa la página",
      contra: "la misma curva con un paso 64 veces más fino",
      medida: `hasta ${pct(peor1, 2)} desde que lo absorbido llega al 1 % del total (${peorMol}); ${pct(peor10, 3)} desde el 10 %; ${pct(peorFinal, 4)} a las 24 h`,
      tolerancia: "menor que 2 % en la curva útil y que 0.1 % en la lectura de 24 h",
    },
    en: {
      que: "Time-stepping error left at the 0.01 h step the page uses",
      contra: "the same curve with a step 64 times finer",
      medida: `up to ${pct(peor1, 2)} once absorption reaches 1 % of the total (${nm(peorMol)}); ${pct(peor10, 3)} past 10 %; ${pct(peorFinal, 4)} at 24 h`,
      tolerancia: "under 2 % along the useful curve and under 0.1 % at the 24 h readout",
    },
  });
}

// 6. Tiempo de latencia numérico contra h²/6D, en todas las moléculas del dominio.
//    Antes corría sobre una sola molécula escrita a mano y aceptaba cualquier valor por
//    debajo de 6·latAna + 1, una banda de 6.5× que no habría detectado una regresión.
{
  // Razones latencia numérica / analítica registradas con la malla y el paso de la página.
  // Son referencia de REGRESIÓN, no una predicción: cada una depende de cómo se reparte la
  // molécula entre capas. Si NODOS o dtMax cambian, hay que volver a registrarlas a mano.
  const REFERENCIA: Record<string, number> = {
    urea: 2.5378, cafeina: 1.2697, nicotina: 1.4668, ibuprofeno: 2.3575, testosterona: 1.3764,
  };
  const horas = 240, fot = 2400, dt = horas / fot;
  const casos = MOLECULAS.filter(enDominio).map((m) => {
    const p = parametros(m);
    const r = simular(m, horas, fot);
    // Recta del tramo estacionario (últimas 24 h) extrapolada al eje del tiempo
    const i2 = fot, i1 = fot - Math.round(24 / dt);
    const pend = (r.sistemica[i2] - r.sistemica[i1]) / (r.t[i2] - r.t[i1]);
    const latNum = r.t[i2] - r.sistemica[i2] / pend;
    const razon = latNum / p.latencia;
    const ref = REFERENCIA[m.id];
    const desvio = Math.abs(razon / ref - 1);
    return {
      id: m.id, latNum, latAna: p.latencia, razon, desvio,
      // La latencia numérica incluye el llenado de epidermis y dermis, así que es mayor.
      ok: fin(latNum, p.latencia, razon, ref) && latNum > p.latencia && razon < 3 && desvio < 0.02,
    };
  });
  const peor = casos.reduce((w, c) => (c.desvio > w.desvio ? c : w), casos[0]);
  const rMin = Math.min(...casos.map((c) => c.razon));
  const rMax = Math.max(...casos.map((c) => c.razon));
  pruebas.push({
    id: "piel-latencia",
    modelo: "piel",
    pasa: casos.length === 5 && casos.every((c) => c.ok),
    es: {
      que: "Tiempo de latencia leído de la curva, en las cinco moléculas del dominio",
      contra: "h²/6D del estrato córneo, y las razones registradas",
      medida: `razones de ${num(rMin, 2)} a ${num(rMax, 2)}; la más alejada de su referencia es ${peor.id}, a ${pct(peor.desvio, 3)}`,
      tolerancia: "mayor que la analítica en las cinco, razón bajo 3, y cada razón a menos de 2 % de la registrada",
    },
    en: {
      que: "Lag time read off the curve, for the five in-domain molecules",
      contra: "h²/6D for the stratum corneum, and the recorded ratios",
      medida: `ratios from ${num(rMin, 2)} to ${num(rMax, 2)}; furthest from its reference is ${nm(peor.id)}, by ${pct(peor.desvio, 3)}`,
      tolerancia: "above the analytic value for all five, ratio under 3, and each ratio within 2 % of the recorded one",
    },
  });
}

// 7. Solubilidad: el tope del vehículo se aplica donde debe.
{
  const casos = MOLECULAS.map((m) => {
    const p = parametros(m);
    const s = solubilidad(m);
    return p.saturado === s < 10 && Math.abs(p.cVehiculo - Math.min(10, s)) < 1e-9;
  });
  pruebas.push({
    id: "piel-solubilidad",
    modelo: "piel",
    pasa: casos.every(Boolean),
    es: {
      que: "Concentración disponible en el vehículo",
      contra: "min(1 % nominal, solubilidad de la ecuación general)",
      medida: `${casos.filter(Boolean).length} de ${casos.length} moléculas de ejemplo`,
      tolerancia: "todas",
    },
    en: {
      que: "Concentration available in the vehicle",
      contra: "min(1 % nominal, solubility from the general equation)",
      medida: `${casos.filter(Boolean).length} of ${casos.length} example molecules`,
      tolerancia: "all of them",
    },
  });
}

// 7b. Rango físico de las difusividades, en cm²/s: guarda contra un deslizamiento de unidades.
//
// El modelo lleva dSc y dAq en µm²/h; la literatura reporta D en cm²/s. Entre las dos
// convenciones de tiempo hay un factor de 3600, y ese es el modo de falla silencioso del campo:
// un D leído con la unidad equivocada no rompe nada, produce números plausibles y se propaga
// sin avisar. El corrigendum de Ellison et al. 2020 (Toxicology in Vitro 71:105050,
// DOI 10.1016/j.tiv.2020.105050) existe exactamente por eso, y el propio corrigendum cita unas
// unidades en cm²/s y otras en cm²/h en el mismo párrafo.
//
// Las bandas son anchas a propósito: dejan más de 15× de margen por abajo y 29× por arriba
// frente a los valores de hoy, así que un cambio legítimo de parámetros no las toca, pero un
// factor de 3600 en cualquier dirección sí. La referencia dura es la difusión de una molécula
// pequeña en agua libre, ~1e-5 cm²/s: el estrato córneo, que es una barrera lipídica, tiene
// que quedar muy por debajo, y las capas acuosas pueden acercarse sin pasarla.
//
// OJO con el sentido de la comprobación: esto NO valida los valores contra medición. Los dSc
// del modelo salen de Potts–Guy hacia atrás (D = kp·h/K) y caen uno o dos órdenes por debajo
// de los medidos por Ellison en estrato córneo, que los propios autores reconocen altos frente
// a la literatura. Lo que se comprueba aquí es la coherencia dimensional, no el acuerdo.
const CM2_S_POR_UM2_H = 1e-8 / 3600;
const D_SC_MIN = 1e-12, D_SC_MAX = 1e-8; // cm²/s, estrato córneo
const D_AQ_MIN = 1e-8, D_AQ_MAX = 1e-5;  // cm²/s, capas acuosas; el tope es el agua libre
{
  const scMax = peorCaso(), scMin = peorCaso("min");
  const aqMax = peorCaso(), aqMin = peorCaso("min");
  let todas = true, n = 0;
  for (const m of MOLECULAS) {
    if (!enDominio(m)) continue; // fuera del dominio dSc vale 0: no hay rango que comprobar
    n++;
    const p = parametros(m);
    const dSc = p.dSc * CM2_S_POR_UM2_H;
    const dAq = p.dAq * CM2_S_POR_UM2_H;
    scMax.ver(dSc, m.id); scMin.ver(dSc, m.id);
    aqMax.ver(dAq, m.id); aqMin.ver(dAq, m.id);
    if (!(fin(dSc, dAq) && dSc > D_SC_MIN && dSc < D_SC_MAX && dAq > D_AQ_MIN && dAq < D_AQ_MAX)) {
      todas = false;
    }
  }
  const ex = (x: number) => (Number.isFinite(x) ? x.toExponential(1) : "no finito");
  pruebas.push({
    id: "piel-difusividad",
    modelo: "piel",
    pasa: n === 5 && todas && fin(scMax.valor, scMin.valor, aqMax.valor, aqMin.valor),
    es: {
      que: "Difusividades del modelo convertidas a cm²/s, en las cinco moléculas del dominio",
      contra: `bandas físicas: córneo ${ex(D_SC_MIN)}–${ex(D_SC_MAX)}, acuosas ${ex(D_AQ_MIN)}–${ex(D_AQ_MAX)}, con el agua libre (≈1e-5) como tope duro`,
      medida: `córneo de ${ex(scMin.valor)} (${scMin.etiqueta}) a ${ex(scMax.valor)} (${scMax.etiqueta}); acuosas de ${ex(aqMin.valor)} a ${ex(aqMax.valor)}`,
      tolerancia: "las cinco dentro de banda; con más de 15× de margen, solo un factor de 3600 las cruza",
    },
    en: {
      que: "Model diffusivities converted to cm²/s, for the five in-domain molecules",
      contra: `physical bands: corneum ${ex(D_SC_MIN)}–${ex(D_SC_MAX)}, watery ${ex(D_AQ_MIN)}–${ex(D_AQ_MAX)}, with free water (≈1e-5) as the hard ceiling`,
      medida: `corneum from ${ex(scMin.valor)} (${nm(scMin.etiqueta)}) to ${ex(scMax.valor)} (${nm(scMax.etiqueta)}); watery from ${ex(aqMin.valor)} to ${ex(aqMax.valor)}`,
      tolerancia: "all five in band; with over 15× of headroom, only a factor of 3600 crosses them",
    },
  });
}

/* ===================== Modelo de liberación ===================== */

// 8. Cápsula: la liberación es de primer orden exacta.
{
  const p: Particula = { arquitectura: "capsula", diametroNm: 200, cubiertaNm: 15, logD: -16 };
  const R = p.diametroNm / 2 / 1e7, h = cubiertaValida(p) / 1e7, a = R - h;
  const k = (3 * 10 ** p.logD * R) / (a * a * h) * 3600; // 1/h
  const acc = peorCaso();
  for (const t of [0.1, 1, 5, 24, 120]) {
    const f = fraccionLiberada(p, t);
    acc.ver(Math.abs(-Math.log1p(-f) / t - k) / k, String(t));
  }
  const peor = acc.valor;
  pruebas.push({
    id: "lib-primer-orden",
    modelo: "liberacion",
    pasa: fin(peor, k) && peor < 1e-4,
    es: {
      que: "Curva de la nanocápsula en cinco tiempos",
      contra: "1 − exp(−kt) con k = 3DR/((R−h)²h)",
      medida: `desviación máxima ${pct(peor, 4)}`,
      tolerancia: "menor que 0.01 %",
    },
    en: {
      que: "Nanocapsule curve at five times",
      contra: "1 − exp(−kt) with k = 3DR/((R−h)²h)",
      medida: `largest deviation ${pct(peor, 4)}`,
      tolerancia: "under 0.01 %",
    },
  });
}

// 9. Cápsula: el mínimo de k está en h = R/3.
{
  const d = 200, R = d / 2;
  let mejor = { h: 0, t50: 0 };
  for (let h = 2; h <= R * 0.49; h += 0.01) {
    const p: Particula = { arquitectura: "capsula", diametroNm: d, cubiertaNm: h, logD: -16 };
    const f = fraccionLiberada(p, 1);
    const t50 = Math.log(2) / (-Math.log(1 - f)); // horas
    if (t50 > mejor.t50) mejor = { h, t50 };
  }
  const err = Math.abs(mejor.h - R / 3) / (R / 3);
  pruebas.push({
    id: "lib-minimo",
    modelo: "liberacion",
    pasa: fin(err, mejor.h) && err < 0.01,
    es: {
      que: "Grosor de cubierta que da la liberación más lenta, buscado numéricamente",
      contra: "h = R/3, el mínimo de k que da la derivada",
      medida: `${num(mejor.h, 2)} nm contra ${num(R / 3, 2)} nm`,
      tolerancia: "dentro del 1 %",
    },
    en: {
      que: "Shell thickness giving the slowest release, found by numerical search",
      contra: "h = R/3, the minimum of k from the derivative",
      medida: `${num(mejor.h, 2)} nm against ${num(R / 3, 2)} nm`,
      tolerancia: "within 1 %",
    },
  });
}

// 10. Matriz: la aproximación de tiempo corto empalma con la serie completa.
{
  const p: Particula = { arquitectura: "matriz", diametroNm: 200, cubiertaNm: 0, logD: -16 };
  const D = 10 ** p.logD, R = p.diametroNm / 2 / 1e7;
  const tDe = (tau: number) => (tau * R * R) / D / 3600; // horas
  const corto = (tau: number) => 6 * Math.sqrt(tau / Math.PI) - 3 * tau;
  const serie = (tau: number) => {
    let s = 0;
    for (let n = 1; n <= 500; n++) s += Math.exp(-n * n * Math.PI * Math.PI * tau) / (n * n);
    return 1 - (6 / (Math.PI * Math.PI)) * s;
  };
  const tau = 1e-3; // el punto donde el código cambia de fórmula
  const brecha = Math.abs(corto(tau) - serie(tau));
  const f = fraccionLiberada(p, tDe(tau));
  pruebas.push({
    id: "lib-empalme",
    modelo: "liberacion",
    pasa: fin(brecha, f) && brecha < 1e-3,
    es: {
      que: "Salto de la curva en τ = 10⁻³, donde el código cambia de fórmula",
      contra: "serie de Crank con 500 términos",
      medida: `brecha ${pct(brecha, 4)} de la dosis; la curva vale ${pct(f, 2)} ahí`,
      tolerancia: "menor que 0.1 % de la dosis",
    },
    en: {
      que: "Jump in the curve at τ = 10⁻³, where the code switches formulas",
      contra: "Crank series with 500 terms",
      medida: `gap ${pct(brecha, 4)} of the dose; the curve reads ${pct(f, 2)} there`,
      tolerancia: "under 0.1 % of the dose",
    },
  });
}

// 11. Matriz: el perfil radial integrado da la fracción que queda dentro.
{
  const p: Particula = { arquitectura: "matriz", diametroNm: 200, cubiertaNm: 0, logD: -16 };
  const D = 10 ** p.logD, R = p.diametroNm / 2 / 1e7;
  const acc = peorCaso();
  for (const tau of [5e-3, 0.02, 0.05, 0.1, 0.2]) {
    const tH = (tau * R * R) / D / 3600;
    // 3 ∫ r² c(r) dr  sobre r de 0 a 1, con Simpson
    const n = 2000;
    let s = 0;
    for (let i = 0; i <= n; i++) {
      const r = i / n;
      const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
      s += w * r * r * perfil(p, tH, r);
    }
    acc.ver(Math.abs((3 * s * (1 / n)) / 3 - (1 - fraccionLiberada(p, tH))), String(tau));
  }
  const peor = acc.valor, peorT = acc.etiqueta;
  pruebas.push({
    id: "lib-perfil",
    modelo: "liberacion",
    pasa: fin(peor) && peor < 0.01,
    es: {
      que: "Perfil radial integrado sobre el volumen de la esfera (ec. 6.18 de Crank)",
      contra: "1 − fracción liberada (ec. 6.20, una fórmula independiente)",
      medida: `diferencia máxima ${pct(peor, 3)} de la dosis, en τ = ${peorT}`,
      tolerancia: "menor que 1 % de la dosis",
    },
    en: {
      que: "Radial profile integrated over the sphere's volume (Crank eq. 6.18)",
      contra: "1 − released fraction (eq. 6.20, an independent formula)",
      medida: `largest difference ${pct(peor, 3)} of the dose, at τ = ${peorT}`,
      tolerancia: "under 1 % of the dose",
    },
  });
}


// 13. Esfera: el perfil radial también se integra en la rama de tiempo corto (τ < 2·10⁻³),
//     donde el código cambia a una aproximación PLANA. Esa aproximación sirve para dibujar
//     una capa delgada junto a la superficie, pero no conserva el volumen de una esfera,
//     así que aquí se mide cuánto se desvía en vez de suponer que no lo hace.
{
  const p: Particula = { arquitectura: "matriz", diametroNm: 200, cubiertaNm: 0, logD: -16 };
  const D = 10 ** p.logD, R = p.diametroNm / 2 / 1e7;
  const integra = (tH: number) => {
    const n = 4000; let s = 0;
    for (let i = 0; i <= n; i++) {
      const r = Math.max(i / n, 1e-9), w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
      s += w * r * r * perfil(p, tH, r);
    }
    return (s * (1 / n)) / 3 * 3;
  };
  const acc = peorCaso();
  for (const tau of [1e-5, 1e-4, 5e-4, 1e-3, 1.9e-3]) {
    const tH = (tau * R * R) / D / 3600;
    acc.ver(Math.abs(integra(tH) - (1 - fraccionLiberada(p, tH))), String(tau));
  }
  const peor = acc.valor, peorTau = acc.etiqueta;
  pruebas.push({
    id: "lib-perfil-corto",
    modelo: "liberacion",
    pasa: fin(peor) && peor < 0.02,
    es: {
      que: "Perfil radial integrado en la rama de tiempo corto (τ < 2·10⁻³), que usa una aproximación plana",
      contra: "1 − fracción liberada",
      medida: `diferencia máxima ${pct(peor, 2)} de la dosis, en τ = ${peorTau}`,
      tolerancia: "menor que 2 %: es una aproximación para dibujar, no para conservar volumen",
    },
    en: {
      que: "Radial profile integrated on the short-time branch (τ < 2·10⁻³), which uses a planar approximation",
      contra: "1 − released fraction",
      medida: `largest difference ${pct(peor, 2)} of the dose, at τ = ${peorTau}`,
      tolerancia: "under 2 %: it is an approximation for drawing, not for conserving volume",
    },
  });
}

// 14. Cápsula: ¿desde qué grosor deja de valer el supuesto del modelo de reservorio?
//     La derivación de 1 − exp(−kt) supone que la cubierta guarda una cantidad despreciable
//     frente al núcleo. Eso se cumple en cubiertas delgadas y deja de cumplirse mucho antes
//     del tope del control, así que conviene medirlo y publicarlo, no darlo por hecho.
const particulaCon = (frac: number): Particula => ({
  arquitectura: "capsula", diametroNm: 200, cubiertaNm: 100 * frac, logD: -16,
});
/** La misma razón por integración numérica del perfil, para contrastar la forma cerrada. */
const holdupNumerico = (frac: number) => {
  const q = particulaCon(frac);
  const a = 1 - cubiertaValida(q) / 100;
  // Simpson sobre [a, 1] exactamente: integrar sobre [0,1] metería el salto en r = a
  // y la regla convergería despacio, midiendo su propio error y no el de la fórmula.
  const n = 2000, h = (1 - a) / n;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const r = a + i * h, w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
    s += (w * r * r * a * (1 - r)) / (r * (1 - a));
  }
  return ((s * h) / 3) * 3 / a ** 3;
};
const holdupCapsula = (frac: number) => reservaCubierta(particulaCon(frac));
{
  const delgada = holdupCapsula(0.05);
  const enMinimo = holdupCapsula(1 / 3);
  const tope = holdupCapsula(0.45);
  // La forma cerrada contra la integral numérica del perfil, en los tres grosores
  const desvio = Math.max(
    ...[0.05, 1 / 3, 0.45].map((f) => Math.abs(holdupCapsula(f) / holdupNumerico(f) - 1)),
  );
  pruebas.push({
    id: "lib-reservorio",
    modelo: "liberacion",
    pasa: fin(delgada, enMinimo, tope, desvio) && delgada < 0.1 && desvio < 1e-4,
    es: {
      que: "Fármaco que guarda la cubierta frente al que guarda el núcleo, que el modelo de reservorio supone despreciable",
      contra: "el supuesto de cubierta delgada del que sale 1 − exp(−kt)",
      medida: `${pct(delgada, 0)} con cubierta al 5 % del radio, ${pct(enMinimo, 0)} en h = R/3, ${pct(tope, 0)} en el tope del control; la forma cerrada coincide con la integral numérica a ${pct(desvio, 4)}`,
      tolerancia: "despreciable solo en cubiertas delgadas: menos del 10 % al 5 % del radio",
    },
    en: {
      que: "Drug held in the shell against the drug held in the core, which the reservoir model assumes negligible",
      contra: "the thin-shell assumption that 1 − exp(−kt) rests on",
      medida: `${pct(delgada, 0)} with a shell at 5 % of the radius, ${pct(enMinimo, 0)} at h = R/3, ${pct(tope, 0)} at the control's cap; the closed form matches the numerical integral to ${pct(desvio, 4)}`,
      tolerancia: "negligible only for thin shells: under 10 % at 5 % of the radius",
    },
  });
}

// 15. La guarda, probada contra sí misma: si una muestra sale NaN, el peor caso tiene que
//     salir NaN y la condición de aprobación tiene que fallar. Sin esto, la corrección de
//     arriba no está comprobada: solo está escrita.
{
  const conNaN = peorCaso();
  [0.001, NaN, 0.002].forEach((v) => conNaN.ver(v));
  const sinNaN = peorCaso();
  [0.001, 0.003, 0.002].forEach((v) => sinNaN.ver(v));
  const ingenuo = [0.001, NaN, 0.002].reduce((a, v) => (v > a ? v : a), 0); // el patrón viejo
  const ok = Number.isNaN(conNaN.valor) && sinNaN.valor === 0.003 && !fin(conNaN.valor) && fin(ingenuo);
  pruebas.push({
    id: "guarda-nan",
    modelo: "piel",
    pasa: ok,
    es: {
      que: "La guarda contra valores no finitos, probada con una muestra NaN inyectada",
      contra: "el patrón ingenuo if (v > peor), que deja pasar el NaN y da un máximo finito",
      medida: `con la guarda: ${String(conNaN.valor)}; sin ella: ${ingenuo}`,
      tolerancia: "la guarda tiene que envenenar el resultado; el patrón ingenuo tiene que fallar esta prueba",
    },
    en: {
      que: "The non-finite guard, tested with an injected NaN sample",
      contra: "the naive if (v > worst) pattern, which lets the NaN through and returns a finite maximum",
      medida: `with the guard: ${String(conNaN.valor)}; without it: ${ingenuo}`,
      tolerancia: "the guard must poison the result; the naive pattern must fail this test",
    },
  });
}

/* ===================== Sensibilidad a los dos parámetros peor definidos =====================
 * La profundidad del dominio dérmico y la constante de depuración son elecciones del modelo,
 * no medidas. Aquí se mide cuánto mueven el flujo estacionario, usando la solución analítica
 * de las tres resistencias en serie (la misma que la prueba 1 verifica contra la malla).
 * El criterio que lo explica todo es L/λ, con λ = √(D/kcl): la profundidad a la que los
 * capilares alcanzan a retirar la molécula. Si el dominio es más corto que λ, el fondo sin
 * flujo manda sobre el resultado.
 */
const MOLS = MOLECULAS.filter(enDominio);
const L_REF = GROSOR.dermis, KCL_REF = KCL;
/** La fisiología del barrido, que ahora entra al MISMO código que resuelve el modelo. */
const fisiologiaCon = (L: number, kcl: number): Fisiologia => ({
  grosor: { ...FISIOLOGIA.grosor, dermis: L },
  depuracion: kcl,
});
const jDe = (m: (typeof MOLS)[number], L: number, kcl: number) =>
  flujoModelo(parametros(m, fisiologiaCon(L, kcl)));
const delta = (m: (typeof MOLS)[number], L: number, kcl: number) =>
  `${((jDe(m, L, kcl) / jDe(m, L_REF, KCL_REF) - 1) * 100).toFixed(1)} %`;

const sensibilidad = {
  referencia: { L: L_REF, kcl: KCL_REF },
  moleculas: MOLS.map((m) => m.id),
  flujoReferencia: Object.fromEntries(MOLS.map((m) => [m.id, num(jDe(m, L_REF, KCL_REF), 3)])),
  profundidad: [100, 200, 400, 1000, 2000].map((L) => ({
    L,
    cambios: Object.fromEntries(MOLS.map((m) => [m.id, delta(m, L, KCL_REF)])),
  })),
  depuracion: [0.324, 1, 3, 5.04].map((kcl) => ({
    kcl,
    cambios: Object.fromEntries(MOLS.map((m) => [m.id, delta(m, L_REF, kcl)])),
  })),
  // Reparto de la resistencia total entre las tres capas. La cuota de la dermis es,
  // exactamente, la brecha entre kp·C (sumidero perfecto) y el flujo del modelo completo.
  reparto: MOLS.map((m) => {
    const r = resistencias(parametros(m));
    return {
      id: m.id,
      valido: r.valido,
      logP: m.logP,
      sc: `${(100 * r.sc).toFixed(0)} %`,
      aq: `${(100 * r.acuosa).toFixed(0)} %`,
      dermis: `${(100 * r.dermis).toFixed(0)} %`,
    };
  }),
  // L/λ con la depuración de referencia y con el extremo bajo del rango de Kretsos
  alcance: MOLS.map((m) => {
    const q = parametros(m);
    const lam = (kcl: number) => Math.sqrt(q.dAq / kcl);
    return {
      id: m.id,
      lambda: num(lam(KCL_REF), 0),
      razon: num(L_REF / lam(KCL_REF), 2),
      lambdaBajo: num(lam(0.324), 0),
      razonBajo: num(L_REF / lam(0.324), 2),
    };
  }),
};

// 16. El barrido, contra el solver. El análisis de sensibilidad usa la expresión analítica;
//     esto comprueba que en los EXTREMOS del barrido —no solo en el centro, donde ya se
//     comprobó— la malla da lo mismo. Si las dos cosas se separan, se nota aquí.
{
  const acc = peorCaso();
  for (const m of MOLS) {
    for (const [L, kcl] of [[100, 3], [2000, 3], [400, 0.324], [400, 5.04], [2000, 0.324]] as const) {
      const fis = fisiologiaCon(L, kcl);
      const r = simular(m, 480, 480, undefined, { fisiologia: fis });
      const jNum = r.sistemica[480] - r.sistemica[479];
      acc.ver(Math.abs(jNum / flujoModelo(parametros(m, fis)) - 1), `${m.id} ${L} µm, ${kcl} 1/h`);
    }
  }
  pruebas.push({
    id: "piel-barrido",
    modelo: "piel",
    pasa: fin(acc.valor) && acc.valor < 0.01,
    es: {
      que: "Flujo de la malla en los extremos del barrido de sensibilidad",
      contra: "la expresión analítica con la misma fisiología",
      medida: `error máximo ${pct(acc.valor, 2)} (${acc.etiqueta})`,
      tolerancia: "menor que 1 %: con el dominio más profundo las 40 celdas de la dermis se quedan cortas",
    },
    en: {
      que: "Mesh flux at the extremes of the sensitivity sweep",
      contra: "the analytic expression with the same physiology",
      medida: `largest error ${pct(acc.valor, 2)} (${acc.etiqueta})`,
      tolerancia: "under 1 %: at the deepest domain the dermis's 40 cells start to run short",
    },
  });
}

/* ===================== Salida ===================== */

const salida = {
  fecha: new Date().toISOString().slice(0, 10),
  nodo: process.version,
  total: pruebas.length,
  sensibilidad,
  pasan: pruebas.filter((p) => p.pasa).length,
  pruebas,
};
writeFileSync(new URL("../resultados/verificacion.json", import.meta.url), JSON.stringify(salida, null, 2) + "\n");

// Las mismas tablas en markdown, para que la documentación no se escriba a mano ni se desfase.
const fila = (c: string[]) => `| ${c.join(" | ")} |`;
const sep = (n: number) => `|${" --- |".repeat(n)}`;
const md: string[] = [
  "<!-- Generado por scripts/verificar.ts. No editar a mano: se regenera con `npm run verificar`. -->",
  "",
  `# Verification and sensitivity results`,
  "",
  `Run on ${salida.fecha} with Node ${salida.nodo}. ${salida.pasan} of ${salida.total} checks pass.`,
  "",
  "Verification is not validation: these checks show the equations are solved correctly, not that",
  "they describe a real person's skin well.",
  "",
  "## Checks",
  "",
  fila(["Check", "Against", "Result", "Criterion", "Status"]),
  sep(5),
  ...pruebas.map((p) =>
    fila([p.en.que, p.en.contra, p.en.medida, p.en.tolerancia, p.pasa ? "pass" : "FAIL"]),
  ),
  "",
  "## Where the resistance sits",
  "",
  fila(["Molecule", "log P", "Stratum corneum", "Watery layers", "Dermis"]),
  sep(5),
  ...sensibilidad.reparto.map((r) => fila([nm(r.id), String(r.logP), r.sc, r.aq, r.dermis])),
  "",
  `## Change in steady-state flux with domain depth (clearance ${sensibilidad.referencia.kcl} h⁻¹)`,
  "",
  fila(["Depth", ...sensibilidad.moleculas.map(nm)]),
  sep(sensibilidad.moleculas.length + 1),
  ...sensibilidad.profundidad.map((f) =>
    fila([`${f.L} µm`, ...sensibilidad.moleculas.map((id) => f.cambios[id])]),
  ),
  "",
  `## Change in steady-state flux with clearance (domain ${sensibilidad.referencia.L} µm)`,
  "",
  fila(["Clearance", ...sensibilidad.moleculas.map(nm)]),
  sep(sensibilidad.moleculas.length + 1),
  ...sensibilidad.depuracion.map((f) =>
    fila([`${f.kcl} h⁻¹`, ...sensibilidad.moleculas.map((id) => f.cambios[id])]),
  ),
  "",
  "## How far the capillaries reach, λ = √(D/k_cl)",
  "",
  fila(["Molecule", "λ at 3 h⁻¹", "L/λ", "λ at 0.32 h⁻¹", "L/λ"]),
  sep(5),
  ...sensibilidad.alcance.map((a) =>
    fila([nm(a.id), `${a.lambda} µm`, a.razon, `${a.lambdaBajo} µm`, a.razonBajo]),
  ),
  "",
  "The dermis's share of the resistance is, exactly, the gap between the model's steady-state flux",
  "and the perfect-sink bound kp·C. The 400 µm domain is adequate while L exceeds λ.",
  "",
];
writeFileSync(new URL("../resultados/verificacion.md", import.meta.url), md.join("\n"));

for (const p of pruebas) console.log(`${p.pasa ? "ok  " : "FALLA"} ${p.id.padEnd(20)} ${p.es.medida}`);
console.log(`\n${salida.pasan}/${salida.total} comprobaciones pasan.`);
if (salida.pasan !== salida.total) process.exitCode = 1;
