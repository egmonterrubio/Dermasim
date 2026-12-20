/**
 * scripts/coherencia.mjs — guarda de coherencia de la cita, antes de publicar.
 *
 * NO es parte de la suite de verificación. Esa comprueba que las ecuaciones se resuelven bien;
 * esta comprueba que los metadatos de cita no se contradigan entre sí. Mezclarlas haría que
 * "16/16 comprobaciones pasan" dejara de significar lo que significa.
 *
 * Por qué existe: desde la 2.2.0, CITATION.cff declara el DOI de VERSIÓN, no el de concepto.
 * Eso lo vuelve correcto para citar un resultado reproducible, y a cambio obliga a actualizarlo
 * en cada release. Un DOI de concepto desactualizado es ambiguo pero cierto; un DOI de versión
 * desactualizado es falso, resuelve a una página que existe, y nadie lo nota.
 *
 * Lo que esta guarda NO puede comprobar: que el DOI sea el correcto. Lo acuña el depósito, que
 * ocurre después del release — la misma circularidad de BASELINE.md §3.4. Lo que sí comprueba es
 * que la descripción del identificador nombre la versión que se publica, de modo que no se pueda
 * arrastrar el DOI anterior sin haber editado la línea exacta donde ese DOI vive.
 *
 * Si no puede leer un campo, FALLA. No pasa en silencio: misma política que la guarda `fin()`
 * de la suite frente a un NaN.
 *
 * Ver CONTRIBUTING.md, "Cutting a release".
 */
import { readFileSync } from "node:fs";

const leer = (n) => readFileSync(new URL(`../${n}`, import.meta.url), "utf8");
const fallos = [];
const limpia = (s) => s.trim().replace(/^["']|["']$/g, "");

const pkg = JSON.parse(leer("package.json"));
const cff = leer("CITATION.cff").split("\n");
const readme = leer("README.md");

// Claves de primer nivel del CFF: sin sangría, `clave: valor`.
const raiz = (clave) => {
  const l = cff.find((x) => new RegExp(`^${clave}:\\s`).test(x));
  return l === undefined ? null : limpia(l.slice(l.indexOf(":") + 1));
};

// Primera entrada de `identifiers`: su `value` y su `description`.
const i = cff.findIndex((x) => /^identifiers:\s*$/.test(x));
const bloque = i === -1 ? [] : cff.slice(i + 1, i + 6);
const campo = (clave) => {
  const l = bloque.find((x) => new RegExp(`^\\s+${clave}:\\s`).test(x));
  return l === undefined ? null : limpia(l.slice(l.indexOf(":") + 1));
};

const version = raiz("version");
const doiRaiz = raiz("doi");
const doiId = campo("value");
const descId = campo("description");

if (!version) fallos.push("CITATION.cff: no se pudo leer `version`.");
if (!doiRaiz) fallos.push("CITATION.cff: no se pudo leer `doi`.");
if (!doiId) fallos.push("CITATION.cff: no se pudo leer el `value` de la primera entrada de `identifiers`.");
if (descId === null) fallos.push("CITATION.cff: no se pudo leer la `description` de esa entrada.");

if (version && version !== pkg.version)
  fallos.push(`La versión no coincide: package.json dice ${pkg.version} y CITATION.cff dice ${version}.`);

if (doiRaiz && doiId && doiRaiz !== doiId)
  fallos.push(`El DOI de CITATION.cff no coincide con el de su primer identificador: ${doiRaiz} contra ${doiId}.`);

if (version && descId && !descId.includes(version))
  fallos.push(
    `La descripción del DOI de versión no nombra la versión ${version}: "${descId}".\n` +
      `  Es la guarda contra arrastrar el DOI del release anterior: si cambia la versión, esta línea se edita.`,
  );

if (version && !readme.includes(`(Version ${version})`))
  fallos.push(`README.md: la cita de ejemplo no dice "(Version ${version})".`);

if (doiRaiz && !readme.includes(`https://doi.org/${doiRaiz}`))
  fallos.push(`README.md: la cita de ejemplo no usa el DOI de versión https://doi.org/${doiRaiz}.`);

if (fallos.length) {
  console.error(
    `\ndermasim: la coherencia de la cita falla antes de publicar.\n\n` +
      fallos.map((f) => `  - ${f}`).join("\n") +
      `\n\nVer CONTRIBUTING.md, "Cutting a release".\n`,
  );
  process.exit(1);
}

console.log(`ok   cita-coherente       version ${version}, DOI ${doiRaiz}, README y CITATION.cff concuerdan`);
