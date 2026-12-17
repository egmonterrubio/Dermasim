/**
 * scripts/verificar.mjs — guarda de versión y arranque de la suite.
 *
 * La suite vive en verificar.ts y corre desde el TypeScript, así que necesita un Node que
 * quite los tipos sin bandera: 22.18 o más nuevo. En Node 18 o 20 el archivo ni siquiera
 * se puede analizar, y el error que sale es un SyntaxError que no dice por qué. Este
 * envoltorio es JavaScript plano, así que cualquier Node lo lee y puede explicarlo.
 *
 * El paquete publicado NO tiene este requisito: es JavaScript compilado y corre en Node 18+.
 */
const MIN = [22, 18];
const [mayor, menor] = process.versions.node.split(".").map(Number);

if (mayor < MIN[0] || (mayor === MIN[0] && menor < MIN[1])) {
  console.error(
    `\ndermasim: la suite de verificación necesita Node ${MIN.join(".")} o más nuevo, y este es ` +
      `${process.versions.node}.\n\n` +
      `Corre desde el TypeScript de scripts/verificar.ts, y ${MIN.join(".")} es la versión donde ` +
      `Node quita los tipos sin bandera.\nEl paquete publicado no tiene este requisito: ese es ` +
      `JavaScript compilado y corre en Node 18+.\n\nVer CONTRIBUTING.md.\n`,
  );
  process.exit(1);
}

await import("./verificar.ts");
