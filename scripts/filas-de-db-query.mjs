/* Las filas que devuelve `supabase db query -o json`, venga como venga.
 *
 * La CLI no responde siempre igual. Cuando la corre un agente de código
 * —Claude Code y otros, que se anuncian con variables de entorno— envuelve las
 * filas en un sobre: `{"boundary": …, "rows": [...], "warning": …}`. En una
 * terminal común y en GitHub Actions devuelve la lista sola: `[{…}, {…}]`.
 *
 * `revisar-archivos.mjs` se escribió con un agente y esperaba solo el sobre:
 * buscaba la primera `{`, que en GitHub es la primera fila, y fallaba al
 * encontrar la coma de la segunda. La revisión semanal falló así desde el
 * 2026-11-02 sin revisar nada, y el aviso por correo parecía una foto rota.
 *
 * Lo que venga antes del JSON —un aviso de versión nueva, por ejemplo— se
 * salta. Si no hay JSON reconocible, falla diciendo qué llegó, en vez de
 * devolver una lista vacía que se leería como «todo bien».
 */
export function filasDeDbQuery(salida) {
  const texto = String(salida ?? "");
  const inicio = texto.search(/[[{]/);
  if (inicio < 0) throw new Error(`La consulta no devolvió JSON:\n${texto.slice(0, 300)}`);

  const datos = JSON.parse(texto.slice(inicio));
  if (Array.isArray(datos)) return datos;
  if (datos && Array.isArray(datos.rows)) return datos.rows;
  throw new Error(`La consulta devolvió JSON sin filas:\n${texto.slice(inicio, inicio + 300)}`);
}
