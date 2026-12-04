import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { filasDeDbQuery } from "./filas-de-db-query.mjs";

/* La revisión semanal de archivos solo lee.
 *
 * Corre con la clave de la base de producción, cada semana y sin nadie
 * mirando: un borrado que se cuele acá borra fotos de clientes. Lo que hay que
 * borrar —archivos sin uso— se borra a mano, después de mirar el informe. La
 * lógica se prueba en ensayo con `npm run test:archivos:ensayo`. */

const RAIZ = join(import.meta.dirname, "..");
const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), "utf8");

describe("revisión de archivos", () => {
  it("el script no borra ni escribe en la base ni en Storage", () => {
    const script = leer("scripts/revisar-archivos.mjs");
    expect(script).not.toMatch(/\.remove\(|\.delete\(|\.update\(|\.upsert\(|\.insert\(/);
    expect(script).toContain("select * from public.revisar_archivos_storage();");
  });

  it("la función de la base solo lee", () => {
    const sql = leer("supabase/migrations/20261108090000_revisar_archivos_de_storage.sql").replace(/--.*$/gm, "");
    const cuerpo = sql.slice(sql.indexOf("as $$"), sql.lastIndexOf("$$;"));
    expect(cuerpo).not.toMatch(/\b(insert|update|delete|truncate|drop)\b/i);
    expect(sql).toMatch(/\bstable\b/);
  });

  it("corre cada semana contra producción y avisa si falla", () => {
    const flujo = leer(".github/workflows/revisar-archivos.yml");
    expect(flujo).toMatch(/cron: "0 13 \* \* 1"/);
    expect(flujo).toContain("REVISAR_DB_URL: ${{ secrets.SUPABASE_DB_URL }}");
    expect(flujo).toContain("npm run archivos:revisar");
  });
});

/* `supabase db query -o json` responde con un sobre cuando la corre un agente y
   con la lista sola en GitHub. Desde el 2026-11-02 la revisión semanal fallaba
   en GitHub sin revisar nada: el script solo entendía el sobre. */
describe("las filas de la consulta, venga como venga", () => {
  const filas = [
    { tipo: "sin_uso", negocio: "huellitas", bucket: "negocios", ruta: "a/banner/b.webp" },
    { tipo: "rota", negocio: "punto-firme", bucket: "productos", ruta: "a/b/c.webp" },
  ];

  it("la lista sola, como en GitHub y en una terminal", () => {
    expect(filasDeDbQuery(JSON.stringify(filas, null, 2))).toEqual(filas);
  });

  it("el sobre, como cuando la corre un agente", () => {
    const sobre = { boundary: "x", rows: filas, warning: "datos no confiables" };
    expect(filasDeDbQuery(JSON.stringify(sobre, null, 2))).toEqual(filas);
  });

  it("salta lo que venga antes del JSON", () => {
    expect(filasDeDbQuery(`Connecting to remote database...\n${JSON.stringify(filas)}`)).toEqual(filas);
  });

  it("sin filas es una lista vacía, y sin JSON falla en vez de decir «todo bien»", () => {
    expect(filasDeDbQuery("[]")).toEqual([]);
    expect(() => filasDeDbQuery("")).toThrow();
    expect(() => filasDeDbQuery('{"error": "algo"}')).toThrow();
  });

  it("el script usa esta lectura", () => {
    const script = leer("scripts/revisar-archivos.mjs");
    expect(script).toContain("filasDeDbQuery(salida.stdout)");
  });
});
