/**
 * src/difusion.ts — modelo educativo de absorción de una molécula a través de la piel.
 *
 * NO es un modelo clínico. Usa relaciones clásicas y publicadas para que el comportamiento
 * cualitativo (y el orden de magnitud) sea correcto:
 *
 *  - Permeabilidad del estrato córneo: Potts & Guy (1992), Pharm. Res. 9:663–669
 *      log10 kp [cm/h] = −2.7 + 0.71·logP − 0.0061·MW
 *  - Partición estrato córneo/agua: K_sc = (P_oct)^0.7  (aprox. clásica, p. ej. Raykar et al. 1988)
 *  - Resistencia de las capas acuosas (epidermis viable): kp_aq ≈ 2.5 / √MW cm/h
 *      (Cleek & Bunge 1993, Pharm. Res. 10:497–506)
 *  - Contexto, NO implementado: la regla de los 500 Da (Bos & Meinardi 2000,
 *    Exp. Dermatol. 9:165–169) explica por qué el ejemplo del hialurónico no penetra,
 *    pero el modelo no la aplica como regla: el tope de masa es DOMINIO.mwMax = 1000 Da
 *    y la caída la produce el término −0.0061·M de Potts y Guy.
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

/**
 * Dominio en el que la correlación de Potts y Guy tiene respaldo. Se ajustó al conjunto de
 * Flynn, de moléculas pequeñas; fuera de ahí no hay datos que la sostengan y, para masas
 * grandes, el exponente −0.0061·M hace que kp caiga por debajo de lo representable y dé
 * cero, que no es una predicción de impermeabilidad sino un desbordamiento.
 * Los límites son una convención explícita de este modelo, no una frontera medida.
 */
export const DOMINIO = { mwMax: 1000, logPMin: -3, logPMax: 6 } as const;

/**
 * Constantes fisiológicas del modelo. Van como argumento, no fijas en el módulo, para que
 * el análisis de sensibilidad corra EL SOLVER con cada combinación y no una fórmula
 * analítica aparte: si no, mover la profundidad dérmica en el análisis no movía nada
 * dentro del modelo transitorio y las dos cosas podían separarse sin que nadie lo notara.
 */
export type Fisiologia = {
  /** Espesor de cada capa, µm */
  grosor: { sc: number; ve: number; dermis: number };
  /** Depuración capilar de primer orden en la dermis, 1/h */
  depuracion: number;
};

export function enDominio({ mw, logP }: Molecula): boolean {
  return (
    Number.isFinite(mw) && Number.isFinite(logP) &&
    mw > 0 && mw <= DOMINIO.mwMax &&
    logP >= DOMINIO.logPMin && logP <= DOMINIO.logPMax
  );
}

/** Falla pronto y con un mensaje claro: la librería se puede llamar sin pasar por la página. */
function exigir(cond: boolean, mensaje: string): void {
  if (!cond) throw new RangeError(`dermasim: ${mensaje}`);
}
function exigirMolecula(m: Molecula): void {
  exigir(Number.isFinite(m.mw) && m.mw > 0, `la masa molecular debe ser finita y positiva (recibido ${m.mw})`);
  exigir(Number.isFinite(m.logP), `log P debe ser finito (recibido ${m.logP})`);
}

export type Capa = "sc" | "ve" | "dermis";

export const GROSOR = { sc: 15, ve: 100, dermis: 400 } as const; // µm
export const NODOS = { sc: 30, ve: 20, dermis: 40 } as const;
const DEPURACION_DERMIS = 3; // 1/h, retiro por capilares (primer orden)
const UM_POR_CM = 1e4;

/** Valores por omisión: los que usa la página. Ver la tabla de parámetros del README. */
export const FISIOLOGIA: Fisiologia = {
  grosor: { ...GROSOR },
  depuracion: DEPURACION_DERMIS,
};

function exigirFisiologia(f: Fisiologia): void {
  for (const k of ["sc", "ve", "dermis"] as const) {
    exigir(Number.isFinite(f.grosor[k]) && f.grosor[k] > 0, `grosor.${k} debe ser finito y positivo (recibido ${f.grosor[k]})`);
  }
  exigir(Number.isFinite(f.depuracion) && f.depuracion > 0, `la depuración debe ser finita y positiva (recibido ${f.depuracion})`);
}

export type Parametros = {
  /** false cuando la molécula queda fuera del dominio de la correlación: ver DOMINIO */
  enDominio: boolean;
  /** La fisiología con la que se calcularon estos parámetros */
  fisiologia: Fisiologia;
  kpSc: number;    // cm/h, Potts–Guy
  kpAq: number;    // cm/h, capas acuosas
  kpTotal: number; // cm/h, en serie
  kSc: number;     // partición estrato córneo / agua
  dSc: number;     // µm²/h
  dAq: number;     // µm²/h
  /**
   * Tiempo de latencia del estrato córneo, h. Se evalúa como h²/6D, pero OJO con leer de ahí
   * una dependencia cuadrática: dSc se deriva hacia atrás de kpSc como kpSc·h/kSc, así que la
   * h del numerador se cancela y la latencia escala LINEAL con el grosor del córneo. Duplicar
   * el córneo duplica la latencia; no la cuadruplica. Medido en la propia librería.
   * Vale Infinity cuando kpSc cae por debajo de lo representable (masas grandes): en ese caso
   * enDominio es false, que es la bandera que hay que mirar.
   */
  latencia: number;
  cVehiculo: number; // mg/mL disueltos en el vehículo: min(nominal, solubilidad)
  saturado: boolean; // true si la solubilidad limita la concentración
};

/** Concentración nominal del vehículo: 1 % = 10 mg/mL. */
export const CONC_NOMINAL = 10;

/**
 * Solubilidad en agua estimada, mg/mL (= g/L), por la ecuación general de solubilidad:
 * log10 S [mol/L] = 0.5 − logP, y luego × MW para pasar de mol/L a g/L.
 *
 * NO está acotada físicamente y no debe leerse como cota superior de la solubilidad medida.
 * Sin el término de punto de fusión, lo que calcula es la solubilidad del soluto líquido
 * hipotético, y para moléculas muy hidrofílicas se dispara: la urea da 24 467 mg/mL, o sea
 * 24.5 g/mL, por encima de la densidad del agua, contra ~1 080 mg/mL medidos. Adentro del
 * modelo es inofensivo porque cVehiculo toma min(CONC_NOMINAL, S), pero quien la llame
 * directo tiene que saberlo.
 */
export function solubilidad(m: Molecula): number {
  exigirMolecula(m);
  return 10 ** (0.5 - m.logP) * m.mw;
}

export function parametros(m: Molecula, fisiologia: Fisiologia = FISIOLOGIA): Parametros {
  exigirMolecula(m);
  exigirFisiologia(fisiologia);
  const { mw, logP } = m;
  const kpSc = 10 ** (-2.7 + 0.71 * logP - 0.0061 * mw);
  const kpAq = 2.5 / Math.sqrt(mw);
  const kpTotal = 1 / (1 / kpSc + 1 / kpAq);
  const kSc = 10 ** (0.7 * logP);
  // kp = K·D/h  →  D = kp·h/K   (kp en µm/h)
  const dSc = (kpSc * UM_POR_CM * fisiologia.grosor.sc) / kSc;
  // K = 1 en capas acuosas. OJO: grosor.ve NO entra en la resistencia acuosa (rAq = 1/kpAq,
  // con kpAq de Cleek y Bunge), pero sí fija dAq, y de ahí salen λ = √(D/kcl) y la conductancia
  // dérmica. El efecto neto queda INVERTIDO respecto a la intuición: una epidermis viable más
  // gruesa da más dAq, λ mayor, una dermis que estorba menos y por tanto MÁS flujo.
  // Medido con ibuprofeno: h_ve 50→200 µm sube el flujo de 1.771 a 2.227 µg/cm²/h.
  const dAq = kpAq * UM_POR_CM * fisiologia.grosor.ve;
  const latencia = fisiologia.grosor.sc ** 2 / (6 * dSc);
  const sol = solubilidad({ mw, logP });
  const cVehiculo = Math.min(CONC_NOMINAL, sol);
  return { enDominio: enDominio(m), fisiologia, kpSc, kpAq, kpTotal, kSc, dSc, dAq, latencia, cVehiculo, saturado: sol < CONC_NOMINAL };
}

/**
 * Flujo en estado estacionario suponiendo sumidero perfecto bajo la epidermis, en µg/cm²/h.
 * Es la cota superior clásica: ignora que a la dermis le cuesta trabajo retirar la molécula.
 */
export function flujoEstacionario(p: Parametros, concMgMl = p.cVehiculo): number {
  exigir(Number.isFinite(concMgMl) && concMgMl >= 0, `la concentración debe ser finita y no negativa (recibido ${concMgMl})`);
  return p.kpTotal * concMgMl * 1000; // cm/h × µg/cm³
}

/**
 * Reparto de la resistencia total al transporte entre las tres capas, en fracción de 0 a 1.
 * La dermis aporta resistencia porque los capilares retiran con una constante finita: la
 * molécula alcanza a difundirse una profundidad λ = √(D/kcl) antes de ser retirada, y el
 * dominio tiene espesor finito con el fondo sin flujo.
 * La cuota de la dermis es, exactamente, la brecha entre flujoEstacionario y flujoModelo.
 */
export function resistencias(p: Parametros): { valido: boolean; sc: number; acuosa: number; dermis: number; kpModelo: number } {
  const { depuracion, grosor } = p.fisiologia;
  const lambda = Math.sqrt(p.dAq / depuracion); // µm
  const gDermis = (Math.sqrt(p.dAq * depuracion) * Math.tanh(grosor.dermis / lambda)) / UM_POR_CM; // cm/h
  const rSc = 1 / p.kpSc, rAq = 1 / p.kpAq, rD = 1 / gDermis;
  const total = rSc + rAq + rD;
  // Si alguna resistencia no es finita (kp por debajo de lo representable, por ejemplo),
  // el reparto no está definido: se dice, en vez de devolver NaN como si fuera un número.
  if (!Number.isFinite(total) || total <= 0) {
    return { valido: false, sc: NaN, acuosa: NaN, dermis: NaN, kpModelo: 0 };
  }
  return { valido: true, sc: rSc / total, acuosa: rAq / total, dermis: rD / total, kpModelo: 1 / total };
}

/** Flujo en estado estacionario del modelo completo, con la dermis incluida, en µg/cm²/h. */
export function flujoModelo(p: Parametros, concMgMl = p.cVehiculo): number {
  exigir(Number.isFinite(concMgMl) && concMgMl >= 0, `la concentración debe ser finita y no negativa (recibido ${concMgMl})`);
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
  /** Constantes fisiológicas; por omisión, FISIOLOGIA. Lo que usa el análisis de sensibilidad. */
  fisiologia?: Fisiologia;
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
  const fisiologia = opciones.fisiologia ?? FISIOLOGIA;
  const p = parametros(m, fisiologia);
  concMgMl ??= p.cVehiculo;
  const nodos = opciones.nodos ?? NODOS;
  const dtMax = opciones.dtMax ?? 0.01;
  exigir(Number.isFinite(horas) && horas > 0, `las horas deben ser finitas y positivas (recibido ${horas})`);
  exigir(Number.isInteger(fotogramas) && fotogramas > 0, `los fotogramas deben ser un entero positivo (recibido ${fotogramas})`);
  exigir(Number.isFinite(concMgMl) && concMgMl >= 0, `la concentración debe ser finita y no negativa (recibido ${concMgMl})`);
  exigir(Number.isFinite(dtMax) && dtMax > 0, `dtMax debe ser finito y positivo (recibido ${dtMax})`);
  for (const k of ["sc", "ve", "dermis"] as const) {
    exigir(Number.isInteger(nodos[k]) && nodos[k] > 0, `nodos.${k} debe ser un entero positivo (recibido ${nodos[k]})`);
  }

  // Malla: celdas por capa
  const dx: number[] = [], D: number[] = [], K: number[] = [], kcl: number[] = [];
  const capa: Capa[] = [], x: number[] = [];
  let prof = 0;
  for (const nombre of ["sc", "ve", "dermis"] as Capa[]) {
    const n = nodos[nombre], h = fisiologia.grosor[nombre] / n;
    for (let i = 0; i < n; i++) {
      dx.push(h);
      D.push(nombre === "sc" ? p.dSc : p.dAq);
      K.push(nombre === "sc" ? p.kSc : 1);
      kcl.push(nombre === "dermis" ? fisiologia.depuracion : 0);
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
  // ceil, no round: con round el paso real puede quedar POR ENCIMA del máximo pedido
  // (dtMax 0.023 h con fotogramas de 0.1 h daba un paso real de 0.025 h).
  const pasosPorFotograma = Math.max(1, Math.ceil(horas / fotogramas / dt));
  const dtReal = horas / fotogramas / pasosPorFotograma;

  // Ecuación por celda (cantidad = K·a·dx):  K dx (a' − a)/dt = G_i (a_{i−1} − a_i) − G_{i+1}(a_i − a_{i+1}) − kcl K dx a'
  const cap = dx.map((h, i) => K[i] * h);
  const lo = new Float64Array(N), di = new Float64Array(N), up = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    lo[i] = i > 0 ? -G[i] : 0;
    up[i] = i < N - 1 ? -G[i + 1] : 0;
    di[i] = cap[i] / dtReal + G[i] + G[i + 1] + kcl[i] * cap[i];
  }

  // Doble búfer: antes se asignaba un Float64Array por paso de tiempo, que en la prueba de
  // convergencia de malla (1440 celdas × 8192 pasos) eran ~94 MB de basura.
  let a = new Float64Array(N);
  let nuevo = new Float64Array(N);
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
        // `pivote`, no `m`: dentro de simular(m: Molecula, ...) una `m` aquí ensombrecía
        // la molécula del argumento.
        const pivote = di[i] - lo[i] * cp[i - 1];
        cp[i] = up[i] / pivote;
        dp[i] = (rhs[i] - lo[i] * dp[i - 1]) / pivote;
      }
      nuevo[N - 1] = dp[N - 1];
      for (let i = N - 2; i >= 0; i--) nuevo[i] = dp[i] - cp[i] * nuevo[i + 1];
      // Depuración capilar y entrada por la superficie, acumuladas en este mismo paso
      // y sobre el estado recién calculado: misma discretización que resuelve el sistema.
      for (let i = 0; i < N; i++) acumulada += kcl[i] * cap[i] * nuevo[i] * dtReal;
      entrada += G[0] * (1 - nuevo[0]) * dtReal;
      const anterior = a;
      a = nuevo;
      nuevo = anterior;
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
