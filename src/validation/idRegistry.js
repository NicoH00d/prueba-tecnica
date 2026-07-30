/**
 * Lleva la cuenta de los `id` ya vistos durante un análisis.
 *
 * Es la única validación con estado: decidir si un `id` está duplicado depende
 * de todo lo recorrido antes, no del nodo en sí. Por eso vive acá y no en
 * `inspectNode`, que es puro.
 *
 * @returns {{ register: (id: number) => boolean }}
 *   `register` devuelve `true` la primera vez que ve un `id` y `false` si ya
 *   había aparecido.
 */
export function createIdRegistry() {
  /** @type {Set<number>} */
  const seen = new Set();

  return {
    register(id) {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    },
  };
}
