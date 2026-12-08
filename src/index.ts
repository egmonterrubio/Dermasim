/**
 * Punto de entrada del paquete. Los dos modelos son independientes y se
 * exponen como espacios de nombres para que quede claro cuál es cuál:
 *
 *   import { difusion, liberacion } from "dermasim";
 *
 * Quien solo necesite uno puede importarlo directo y cargar nada más ese:
 *
 *   import { parametros } from "dermasim/difusion";
 */
export * as difusion from "./difusion.js";
export * as liberacion from "./liberacion.js";
