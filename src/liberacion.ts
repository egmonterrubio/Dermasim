/**
 * src/liberacion.ts — modelo educativo de liberación de un fármaco desde una nanopartícula.
 *
 * Dos arquitecturas clásicas (Siepmann & Siepmann 2012, J. Control. Release 161:351–362):
 *
 *  1. Nanocápsula (reservorio): núcleo con el fármaco disuelto y una cubierta de polímero.
 *     La cubierta controla la velocidad. Con la cubierta en estado cuasi estacionario:
 *        dM/dt = −(4π D a R / h) · C_núcleo,   C_núcleo = M / (4/3 π a³)
 *        →  M_t/M_0 liberado = 1 − exp(−k t),   k = 3 D R / (a² h)
 *     donde R = radio externo, a = radio del núcleo, h = R − a (grosor de la cubierta).
 *
 *  2. Nanoesfera (matriz): el fármaco está repartido en todo el polímero.
 *     Difusión en una esfera con carga uniforme y superficie en sumidero perfecto
 *     (Crank, The Mathematics of Diffusion, 2.ª ed., ec. 6.20):
 *        M_t/M_∞ = 1 − (6/π²) Σ (1/n²) exp(−n² π² D t / R²)
 *     y el perfil radial (ec. 6.18) para animar el agotamiento de afuera hacia adentro.
 *
 * Unidades: radios en nm, D en cm²/s, tiempos en horas.
 */

export type Arquitectura = "capsula" | "matriz";

/**
 * Dominio en el que estos modelos tienen sentido, el mismo que documenta la metodología.
 * Es informativo, igual que DOMINIO en difusion.ts: las funciones aceptan cualquier valor
 * finito y positivo, y es quien llama el que decide qué hacer con enDominioParticula.
 * Los límites son una convención explícita de este modelo, no una frontera medida.
 */
export const DOMINIO_PARTICULA = {
  diametroNmMin: 20,
  diametroNmMax: 2000,
  logDMin: -18,
  logDMax: -13,
} as const;

export type Particula = {
  arquitectura: Arquitectura;
  diametroNm: number;
  cubiertaNm: number; // solo cápsula
  logD: number; // log10 del coeficiente de difusión en el polímero, cm²/s
};

/** Falla pronto y con un mensaje claro: la librería se puede llamar sin pasar por la página. */
function exigir(cond: boolean, mensaje: string): void {
  if (!cond) throw new RangeError(`dermasim: ${mensaje}`);
}
function exigirParticula(p: Particula): void {
  exigir(p.arquitectura === "capsula" || p.arquitectura === "matriz", `arquitectura desconocida: ${p.arquitectura}`);
  exigir(Number.isFinite(p.diametroNm) && p.diametroNm > 0, `el diámetro debe ser finito y positivo (recibido ${p.diametroNm})`);
  exigir(Number.isFinite(p.logD), `log D debe ser finito (recibido ${p.logD})`);
  exigir(10 ** p.logD > 0, `log D da una difusividad por debajo de lo representable (recibido ${p.logD})`);
  if (p.arquitectura === "capsula") {
    exigir(Number.isFinite(p.cubiertaNm) && p.cubiertaNm >= 0, `el grosor de la cubierta debe ser finito y no negativo (recibido ${p.cubiertaNm})`);
  }
}

export function enDominioParticula(p: Particula): boolean {
  return (
    Number.isFinite(p.diametroNm) && Number.isFinite(p.logD) &&
    p.diametroNm >= DOMINIO_PARTICULA.diametroNmMin &&
    p.diametroNm <= DOMINIO_PARTICULA.diametroNmMax &&
    p.logD >= DOMINIO_PARTICULA.logDMin &&
    p.logD <= DOMINIO_PARTICULA.logDMax
  );
}

const NM_POR_CM = 1e7;
const S_POR_H = 3600;

/** Tiempos de la animación: escala logarítmica de 1 minuto a 30 días, en horas. */
export const T_MIN_H = 1 / 60;
export const T_MAX_H = 30 * 24;
export const FOTOGRAMAS = 200;
export const TIEMPOS: number[] = Array.from({ length: FOTOGRAMAS + 1 }, (_, i) =>
  10 ** (Math.log10(T_MIN_H) + (i / FOTOGRAMAS) * (Math.log10(T_MAX_H) - Math.log10(T_MIN_H))),
);

/** Cubierta válida: entre 1 nm y 45 % del radio, para que siempre quede núcleo. */
export function cubiertaValida(p: Particula): number {
  exigirParticula(p);
  const r = p.diametroNm / 2;
  return Math.min(Math.max(1, p.cubiertaNm), r * 0.45);
}

/**
 * Fármaco que guarda la cubierta dividido entre el que guarda el núcleo, con el perfil
 * cuasi estacionario y el núcleo lleno. El modelo de reservorio del que sale 1 − exp(−kt)
 * supone que esta razón es despreciable; deja de serlo mucho antes del tope del control.
 *
 * Con a = radio del núcleo normalizado a R = 1:
 *   cubierta = 3 ∫ r² C(r) dr sobre [a, 1] = 3a/(1−a) · (1/6 − a²/2 + a³/3)
 *   núcleo   = a³
 */
export function reservaCubierta(p: Particula): number {
  exigirParticula(p);
  const a = 1 - cubiertaValida(p) / (p.diametroNm / 2);
  // Hoy es inalcanzable: cubiertaValida acota la cubierta a 0.45·r, así que a ≥ 0.55.
  // Se queda como invariante defensiva por si ese tope cambia, no como rama viva.
  if (a <= 0 || a >= 1) return Infinity;
  const cubierta = ((3 * a) / (1 - a)) * (1 / 6 - (a * a) / 2 + a ** 3 / 3);
  return cubierta / a ** 3;
}

/**
 * Fracción liberada de la nanoesfera en tiempo adimensional τ = D·t/R².
 * Separada del tiempo físico para poder resolver tiempos sin depender de la escala
 * de la animación.
 */
export function fraccionMatriz(tau: number): number {
  if (!(tau > 0)) return 0;
  // Para tiempos muy cortos la serie converge lento: aproximación de tiempo corto (Crank 6.21)
  if (tau < 1e-3) return Math.min(1, 6 * Math.sqrt(tau / Math.PI) - 3 * tau);
  let s = 0;
  for (let n = 1; n <= 200; n++) {
    const e = Math.exp(-n * n * Math.PI * Math.PI * tau);
    s += e / (n * n);
    if (e < 1e-12) break;
  }
  return Math.min(1, Math.max(0, 1 - (6 / (Math.PI * Math.PI)) * s));
}

/** Constante de liberación de la nanocápsula, 1/h. */
export function constanteCapsula(p: Particula): number {
  exigirParticula(p);
  const R = p.diametroNm / 2 / NM_POR_CM;
  const h = cubiertaValida(p) / NM_POR_CM;
  const a = R - h;
  return ((3 * 10 ** p.logD * R) / (a * a * h)) * S_POR_H;
}

/** Fracción liberada (0 a 1) en el tiempo t (h). */
export function fraccionLiberada(p: Particula, tH: number): number {
  exigirParticula(p);
  exigir(Number.isFinite(tH) && tH >= 0, `el tiempo debe ser finito y no negativo (recibido ${tH})`);
  const D = 10 ** p.logD; // cm²/s
  const R = p.diametroNm / 2 / NM_POR_CM; // cm
  const t = tH * S_POR_H;
  if (p.arquitectura === "capsula") {
    // Una sola copia de k, en constanteCapsula (1/h), para que no puedan separarse.
    return 1 - Math.exp(-constanteCapsula(p) * tH);
  }
  return fraccionMatriz((D * t) / (R * R));
}

/** Curva completa de liberación en los TIEMPOS de la animación (fracción 0 a 1). */
export function curva(p: Particula): number[] {
  return TIEMPOS.map((t) => fraccionLiberada(p, t));
}

/**
 * Tiempo (h) para liberar la fracción `f`, sin los topes de la animación.
 * En la cápsula sale en forma cerrada: t = −ln(1 − f)/k.
 * En la esfera se resuelve en tiempo adimensional τ y se vuelve al tiempo físico con R²/D,
 * así que el resultado no depende de la ventana que la página dibuje. Si la interfaz solo
 * muestra 30 días, que lo diga ella; la librería devuelve el número.
 */
export function tiempoPara(p: Particula, f = 0.5): number {
  exigirParticula(p);
  exigir(Number.isFinite(f) && f > 0 && f < 1, `la fracción debe estar entre 0 y 1, sin incluirlos (recibido ${f})`);
  if (p.arquitectura === "capsula") {
    return -Math.log1p(-f) / constanteCapsula(p);
  }
  // Busca τ y luego lo convierte: τ no tiene escala propia, así que no hay tope artificial
  let lo = 0, hi = 1;
  while (fraccionMatriz(hi) < f) {
    hi *= 2;
    if (hi > 1e12) return Infinity; // f tan cerca de 1 que no se alcanza en doble precisión
  }
  for (let i = 0; i < 200; i++) {
    const m = (lo + hi) / 2;
    if (fraccionMatriz(m) < f) lo = m; else hi = m;
  }
  const D = 10 ** p.logD, R = p.diametroNm / 2 / NM_POR_CM;
  return (hi * R * R) / D / S_POR_H;
}

/**
 * Concentración relativa (0 a 1) dentro de la partícula a la distancia r/R del centro.
 * En la matriz, el perfil radial de Crank; en la cápsula, núcleo uniforme y el perfil
 * cuasi estacionario de una capa esférica, C(r) = C_a·a(R − r)/(r(R − a)).
 */
export function perfil(p: Particula, tH: number, rRel: number): number {
  exigirParticula(p);
  exigir(Number.isFinite(tH) && tH >= 0, `el tiempo debe ser finito y no negativo (recibido ${tH})`);
  exigir(Number.isFinite(rRel) && rRel >= 0 && rRel <= 1, `la posición radial debe estar entre 0 y 1 (recibido ${rRel})`);
  if (p.arquitectura === "capsula") {
    const quedan = 1 - fraccionLiberada(p, tH);
    const rNucleo = 1 - cubiertaValida(p) / (p.diametroNm / 2);
    if (rRel <= rNucleo) return quedan;
    // En la cubierta, el perfil cuasi estacionario de una capa ESFÉRICA, no una recta:
    // ∇²C = 0 en esfera da C(r) = A + B/r, y con C(a) = C_núcleo y C(R) = 0,
    //   C(r) = C_núcleo · a(R − r) / (r(R − a))
    // con a = radio del núcleo y R = radio exterior, aquí normalizados a R = 1.
    const a = rNucleo;
    return (quedan * (a * (1 - rRel))) / (rRel * (1 - a));
  }
  const D = 10 ** p.logD;
  const R = p.diametroNm / 2 / NM_POR_CM;
  const tau = (D * tH * S_POR_H) / (R * R);
  if (tau <= 0) return 1;
  // Tiempos muy cortos: solo se agota una capa delgada junto a la superficie (aprox. plana)
  if (tau < 2e-3) return erf((1 - rRel) / (2 * Math.sqrt(tau)));
  // Se factoriza sin(nπr)/(πr), que tiende a n cuando r → 0. Así el centro sale del límite
  // analítico y no de recortar r a 1e-3, que era una aproximación silenciosa.
  const pr = Math.PI * rRel;
  let s = 0;
  for (let n = 1; n <= 80; n++) {
    const e = Math.exp(-n * n * Math.PI * Math.PI * tau);
    if (e < 1e-9) break;
    const sinc = pr === 0 ? n : Math.sin(n * pr) / pr;
    s += ((n % 2 === 0 ? 1 : -1) / n) * sinc * e;
  }
  return Math.min(1, Math.max(0, -2 * s));
}

/** Función error (Abramowitz y Stegun 7.1.26), suficiente para animar. */
function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}
