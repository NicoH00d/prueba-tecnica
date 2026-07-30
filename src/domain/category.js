/**
 * Modelo de dominio: qué es una categoría y qué operaciones elementales
 * tienen sentido sobre ella.
 *
 * En Fase 1 y 2 asumimos una estructura válida (así lo indica el enunciado),
 * por eso acá no hay validación: sólo el vocabulario del dominio. La validación
 * vive aparte para poder agregarla en Fase 3 sin tocar estos helpers.
 *
 * @typedef {object} Category
 * @property {number} id
 * @property {string} name
 * @property {boolean} active
 * @property {Category[]} subcategories
 *
 * @typedef {Category | Category[]} CategoryInput
 *   Un único árbol o un bosque de raíces.
 */

/** Separador de segmentos de un path: "Electrónica/Computadoras/Laptops". */
export const PATH_SEPARATOR = '/';

/**
 * Segmento que ocupa el lugar de un nombre inválido al reconstruir un path.
 *
 * El enunciado pide "path parcial si se pudo reconstruir": sin un marcador, un
 * nombre vacío produciría "Electrónica//Laptops" y el path dejaría de ubicar el
 * problema.
 */
export const UNNAMED_SEGMENT = '(sin nombre)';

/**
 * Une los segmentos de un path en su representación textual.
 *
 * @param {string[]} segments
 * @returns {string}
 */
export function formatPath(segments) {
  return segments.join(PATH_SEPARATOR);
}

/**
 * Comparador de paths.
 *
 * Se usa `Intl.Collator` en lugar de `<`/`>` porque el orden de los code points
 * de UTF-16 no es el orden alfabético del castellano: "Ñ" quedaría después de
 * "Z", y "Électrico" después de "Zapatos". El collator ordena acentos y "ñ"
 * como corresponde.
 *
 * Se instancia una sola vez: construirlo por comparación es caro.
 *
 * @type {(a: string, b: string) => number}
 */
export const comparePaths = new Intl.Collator('es', {
  sensitivity: 'variant',
  numeric: true,
}).compare;

/**
 * Un nodo es hoja cuando no tiene subcategorías.
 *
 * @param {Category} node
 * @returns {boolean}
 */
export function isLeaf(node) {
  return node.subcategories.length === 0;
}

/**
 * Normaliza la entrada a una lista de raíces, para que el recorrido no tenga
 * que distinguir entre "un árbol" y "varios árboles".
 *
 * @param {CategoryInput} input
 * @returns {Category[]}
 */
export function toRoots(input) {
  if (Array.isArray(input)) return input;
  return [input];
}
