/**
 * src/lib/difusion.ts — modelo educativo de absorción de una molécula a través de la piel.
 *
 * NO es un modelo clínico. Usa relaciones clásicas y publicadas para que el comportamiento
 * cualitativo (y el orden de magnitud) sea correcto:
 *
 *  - Permeabilidad del estrato córneo: Potts & Guy (1992), Pharm. Res. 9:663–669
 *      log10 kp [cm/h] = −2.7 + 0.71·logP − 0.0061·MW
 *  - Partición estrato córneo/agua: K_sc = (P_oct)^0.7  (aprox. clásica, p. ej. Raykar et al. 1988)
 *  - Resistencia de las capas acuosas (epidermis viable): kp_aq ≈ 2.5 / √MW cm/h
 *      (Cleek & Bunge 1993, Pharm. Res. 10:497–506)
 *  - Regla de los 500 Da: Bos & Meinardi (2000), Exp. Dermatol. 9:165–169
 *  - Solubilidad en agua (tope de la concentración del vehículo): ecuación general de
 *    solubilidad, Ran & Yalkowsky (2001), J. Chem. Inf. Comput. Sci. 41:354–357,
 *      log S [mol/L] = 0.5 − logP   (sin el término de punto de fusión: cota superior)
 *    Con este tope aparece el "flujo máximo" (kp·S) con un óptimo de logP intermedio,
 *    como describen Magnusson et al. (2004), J. Invest. Dermatol. 122:993–999.
 *
 * Geometría (1D, de la superficie hacia adentro):
 *   estrato córneo 15 µm  →  epidermis viable 100 µm  →  dermis 400 µm (con depuración capilar)
 *
 * Numérica: volúmenes finitos sobre la "actividad" a = C/K (continua entre capas, así la
 * partición en las interfaces queda automática) y Euler implícito (incondicionalmente estable),
 * resolviendo un sistema tridiagonal por paso con el algoritmo de Thomas.
 *
 * Unidades internas: µm, horas. La concentración del vehículo es 1 (normalizada); para
 * reportar µg/cm² se escala con la concentración real del vehículo: la nominal (1 % = 10 mg/mL)
 * o la solubilidad en agua, la que sea menor.
 */

export type Molecula = { mw: number; logP: number };

export type Capa = "sc" | "ve" | "dermis";

export const GROSOR = { sc: 15, ve: 100, dermis: 400 } as const; // µm
export const NODOS = { sc: 30, ve: 20, dermis: 40 } as const;
const DEPURACION_DERMIS = 3; // 1/h, retiro por capilares (primer orden)
const UM_POR_CM = 1e4;

export type Parametros = {
  kpSc: number;    // cm/h, Potts–Guy
  kpAq: number;    // cm/h, capas acuosas
  kpTotal: number; // cm/h, en serie
  kSc: number;     // partición estrato córneo / agua
  dSc: number;     // µm²/h
  dAq: number;     // µm²/h
  latencia: number; // h, tiempo de latencia del estrato córneo (h²/6D)
  cVehiculo: number; // mg/mL disueltos en el vehículo: min(nominal, solubilidad)
  saturado: boolean; // true si la solubilidad limita la concentración
};

/** Concentración nominal del vehículo: 1 % = 10 mg/mL. */
export const CONC_NOMINAL = 10;

/** Solubilidad en agua estimada, mg/mL (= g/L), por la ecuación general de solubilidad. */
export function solubilidad({ mw, logP }: Molecula): number {
  return 10 ** (0.5 - logP) * mw;
}

export function parametros({ mw, logP }: Molecula): Parametros {
  const kpSc = 10 ** (-2.7 + 0.71 * logP - 0.0061 * mw);
  const kpAq = 2.5 / Math.sqrt(mw);
  const kpTotal = 1 / (1 / kpSc + 1 / kpAq);
  const kSc = 10 ** (0.7 * logP);
  // kp = K·D/h  →  D = kp·h/K   (kp en µm/h)
  const dSc = (kpSc * UM_POR_CM * GROSOR.sc) / kSc;
  const dAq = kpAq * UM_POR_CM * GROSOR.ve; // K = 1 en capas acuosas
  const latencia = GROSOR.sc ** 2 / (6 * dSc);
  const sol = solubilidad({ mw, logP });
  const cVehiculo = Math.min(CONC_NOMINAL, sol);
  return { kpSc, kpAq, kpTotal, kSc, dSc, dAq, latencia, cVehiculo, saturado: sol < CONC_NOMINAL };
}

/**
 * Flujo en estado estacionario suponiendo sumidero perfecto bajo la epidermis, en µg/cm²/h.
 * Es la cota superior clásica: ignora que a la dermis le cuesta trabajo retirar la molécula.
 */
export function flujoEstacionario(p: Parametros, concMgMl = p.cVehiculo): number {
  return p.kpTotal * concMgMl * 1000; // cm/h × µg/cm³
}

/**
 * Reparto de la resistencia total al transporte entre las tres capas, en fracción de 0 a 1.
 * La dermis aporta resistencia porque los capilares retiran con una constante finita: la
 * molécula alcanza a difundirse una profundidad λ = √(D/kcl) antes de ser retirada, y el
 * dominio tiene espesor finito con el fondo sin flujo.
 * La cuota de la dermis es, exactamente, la brecha entre flujoEstacionario y flujoModelo.
 */
export function resistencias(p: Parametros): { sc: number; acuosa: number; dermis: number; kpModelo: number } {
  const lambda = Math.sqrt(p.dAq / DEPURACION_DERMIS); // µm
  const gDermis = (Math.sqrt(p.dAq * DEPURACION_DERMIS) * Math.tanh(GROSOR.dermis / lambda)) / UM_POR_CM; // cm/h
  const rSc = 1 / p.kpSc, rAq = 1 / p.kpAq, rD = 1 / gDermis;
  const total = rSc + rAq + rD;
  return { sc: rSc / total, acuosa: rAq / total, dermis: rD / total, kpModelo: 1 / total };
}

/** Flujo en estado estacionario del modelo completo, con la dermis incluida, en µg/cm²/h. */
export function flujoModelo(p: Parametros, concMgMl = p.cVehiculo): number {
  return resistencias(p).kpModelo * concMgMl * 1000;
}

export type Resultado = {
  /** Profundidad del centro de cada celda, µm */
  x: number[];
  /** Capa de cada celda */
  capa: Capa[];
  /** Tiempos de cada fotograma, h */
  t: number[];
  /** Concentración relativa al vehículo en cada celda, por fotograma */
  c: Float32Array[];
  /** Cantidad acumulada retirada por los capilares (absorción sistémica), µg/cm², por fotograma */
  sistemica: number[];
  /** Cantidad presente en la piel, µg/cm², por fotograma */
  enPiel: number[];
  /**
   * Cantidad acumulada que ha entrado por la superficie, µg/cm², por fotograma.
   * Se acumula en cada paso interno con el mismo esquema implícito que la depuración,
   * para que el balance de masa se compruebe sobre una sola discretización.
   */
  entrada: number[];
};

/**
 * Simula `horas` de exposición a un vehículo de concentración constante (dosis infinita).
 * Devuelve `fotogramas`+1 instantáneas para animar.
 */
export type Opciones = {
  /** Celdas por capa; por omisión, NODOS. Sirve para comprobar convergencia de malla. */
  nodos?: { sc: number; ve: number; dermis: number };
  /** Paso de tiempo máximo en horas; por omisión 0.01. Sirve para comprobar convergencia temporal. */
  dtMax?: number;
};

export function simular(
  m: Molecula,
  horas = 24,
  fotogramas = 240,
  concMgMl?: number,
  opciones: Opciones = {},
): Resultado {
  const p = parametros(m);
  concMgMl ??= p.cVehiculo;
  const nodos = opciones.nodos ?? NODOS;
  const dtMax = opciones.dtMax ?? 0.01;

  // Malla: celdas por capa
  const dx: number[] = [], D: number[] = [], K: number[] = [], kcl: number[] = [];
  const capa: Capa[] = [], x: number[] = [];
  let prof = 0;
  for (const nombre of ["sc", "ve", "dermis"] as Capa[]) {
    const n = nodos[nombre], h = GROSOR[nombre] / n;
    for (let i = 0; i < n; i++) {
      dx.push(h);
      D.push(nombre === "sc" ? p.dSc : p.dAq);
      K.push(nombre === "sc" ? p.kSc : 1);
      kcl.push(nombre === "dermis" ? DEPURACION_DERMIS : 0);
      capa.push(nombre);
      x.push(prof + h / 2);
      prof += h;
    }
  }
  const N = dx.length;

  // Conductancias entre celdas, en términos de actividad: G = 1 / (dx_i/(2 D_i K_i) + dx_j/(2 D_j K_j))
  const G = new Float64Array(N + 1);
  G[0] = 1 / (dx[0] / (2 * D[0] * K[0])); // superficie: el vehículo tiene actividad 1
  for (let i = 1; i < N; i++) {
    G[i] = 1 / (dx[i - 1] / (2 * D[i - 1] * K[i - 1]) + dx[i] / (2 * D[i] * K[i]));
  }
  G[N] = 0; // fondo sin flujo; la salida es por depuración capilar

  // Paso de tiempo: Euler implícito es estable con cualquier dt; usamos uno fino para precisión
  const dt = Math.min(dtMax, horas / (fotogramas * 4));
  const pasosPorFotograma = Math.max(1, Math.round(horas / fotogramas / dt));
  const dtReal = horas / fotogramas / pasosPorFotograma;

  // Ecuación por celda (cantidad = K·a·dx):  K dx (a' − a)/dt = G_i (a_{i−1} − a_i) − G_{i+1}(a_i − a_{i+1}) − kcl K dx a'
  const cap = dx.map((h, i) => K[i] * h);
  const lo = new Float64Array(N), di = new Float64Array(N), up = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    lo[i] = i > 0 ? -G[i] : 0;
    up[i] = i < N - 1 ? -G[i + 1] : 0;
    di[i] = cap[i] / dtReal + G[i] + G[i + 1] + kcl[i] * cap[i];
  }

  let a = new Float64Array(N);
  const rhs = new Float64Array(N), cp = new Float64Array(N), dp = new Float64Array(N);
  const escala = concMgMl * 1000 / UM_POR_CM; // (concentración relativa · µm) → µg/cm²

  const res: Resultado = { x, capa, t: [], c: [], sistemica: [], enPiel: [], entrada: [] };
  let acumulada = 0;
  let entrada = 0;
  const guardar = (t: number) => {
    res.t.push(t);
    res.c.push(Float32Array.from(a, (ai, i) => ai * K[i]));
    res.sistemica.push(acumulada * escala);
    res.enPiel.push(a.reduce((s, ai, i) => s + ai * cap[i], 0) * escala);
    res.entrada.push(entrada * escala);
  };
  guardar(0);

  for (let f = 1; f <= fotogramas; f++) {
    for (let s = 0; s < pasosPorFotograma; s++) {
      for (let i = 0; i < N; i++) rhs[i] = (cap[i] / dtReal) * a[i];
      rhs[0] += G[0] * 1; // aporte del vehículo (actividad 1)
      // Thomas
      cp[0] = up[0] / di[0];
      dp[0] = rhs[0] / di[0];
      for (let i = 1; i < N; i++) {
        const m = di[i] - lo[i] * cp[i - 1];
        cp[i] = up[i] / m;
        dp[i] = (rhs[i] - lo[i] * dp[i - 1]) / m;
      }
      const nuevo = new Float64Array(N);
      nuevo[N - 1] = dp[N - 1];
      for (let i = N - 2; i >= 0; i--) nuevo[i] = dp[i] - cp[i] * nuevo[i + 1];
      // Depuración capilar y entrada por la superficie, acumuladas en este mismo paso
      // y sobre el estado recién calculado: misma discretización que resuelve el sistema.
      for (let i = 0; i < N; i++) acumulada += kcl[i] * cap[i] * nuevo[i] * dtReal;
      entrada += G[0] * (1 - nuevo[0]) * dtReal;
      a = nuevo;
    }
    guardar(f * (horas / fotogramas));
  }
  return res;
}

/** Moléculas de ejemplo (MW en Da, logP octanol/agua). */
export const MOLECULAS = [
  { id: "urea", mw: 60.06, logP: -2.11 },
  { id: "cafeina", mw: 194.19, logP: -0.07 },
  { id: "nicotina", mw: 162.23, logP: 1.17 },
  { id: "ibuprofeno", mw: 206.28, logP: 3.97 },
  { id: "testosterona", mw: 288.42, logP: 3.32 },
  { id: "hialuronico", mw: 1_000_000, logP: -4 },
] as const;
