import { formatPath, toRoots } from '../domain/category.js';

/**
 * Recorrido genérico del árbol. Es la única pieza que sabe *cómo* se navega la
 * estructura; las operaciones de negocio se construyen encima de ella.
 *
 * Decisiones:
 *
 * - **Iterativo, no recursivo.** Con una pila explícita la profundidad del árbol
 *   no consume stack de JS, así que estructuras muy profundas no producen
 *   `RangeError: Maximum call stack size exceeded`. El enunciado anticipa
 *   árboles profundos en fases avanzadas.
 * - **Generador.** El consumidor decide qué hacer con cada visita y puede cortar
 *   antes de tiempo (`break` / `return`), sin materializar la lista completa de
 *   nodos. Fase 2 se apoya justamente en eso.
 * - **`descend` en vez de "filtrar".** El nodo siempre se emite; lo configurable
 *   es si se baja a sus hijos. Eso permite que Fase 1 pode las ramas inactivas
 *   y que, más adelante, otra operación vea esos mismos nodos sin recorrerlos.
 * - **Path perezoso.** Ver {@link Visit}.
 *
 * El orden es pre-order (padre antes que hijos) y respeta el orden de
 * `subcategories`.
 *
 * @typedef {import('../domain/category.js').Category} Category
 * @typedef {import('../domain/category.js').CategoryInput} CategoryInput
 *
 * @param {CategoryInput} input
 * @param {object} [options]
 * @param {(visit: Visit) => boolean} [options.descend]
 *   Decide si se recorren los hijos del nodo visitado. Por defecto se recorre todo.
 * @returns {Generator<Visit, void, void>}
 */
export function* walkTree(input, options = {}) {
  const { descend = alwaysDescend } = options;

  /**
   * Cada marco guarda el nodo pendiente y el eslabón de path de su padre.
   *
   * @type {{ node: Category, parentId: number | null, depth: number, parentLink: PathLink | null }[]}
   */
  const stack = [];

  const roots = toRoots(input);
  for (let i = roots.length - 1; i >= 0; i -= 1) {
    stack.push({ node: roots[i], parentId: null, depth: 0, parentLink: null });
  }

  while (stack.length > 0) {
    const { node, parentId, depth, parentLink } = stack.pop();

    const link = { name: node.name, parent: parentLink };
    const visit = new Visit(node, parentId, depth, link);

    yield visit;

    if (!descend(visit)) continue;

    // En orden inverso: la pila es LIFO y queremos emitir los hijos de
    // izquierda a derecha.
    const children = node.subcategories;
    for (let i = children.length - 1; i >= 0; i -= 1) {
      stack.push({
        node: children[i],
        parentId: node.id,
        depth: depth + 1,
        parentLink: link,
      });
    }
  }
}

/**
 * Eslabón de un path, apuntando hacia la raíz.
 *
 * Es una lista enlazada *persistente*: cada nodo agrega un eslabón O(1) y
 * comparte el prefijo con sus hermanos, en vez de copiar el path del padre.
 * Copiarlo costaría O(profundidad) por nodo, es decir O(n²) en un árbol con
 * forma de cadena — exactamente el caso "mucha profundidad" del enunciado.
 *
 * @typedef {object} PathLink
 * @property {string} name
 * @property {PathLink | null} parent
 */

/**
 * Una visita del recorrido.
 *
 * `pathSegments` y `path` se calculan **bajo demanda** y se memoizan: recorrer
 * no cuesta armar paths, sólo cuesta O(profundidad) para los nodos que el
 * consumidor realmente necesita nombrar. Fase 1, por ejemplo, sólo pide el path
 * de las hojas activas.
 */
class Visit {
  /**
   * @param {Category} node
   * @param {number | null} parentId
   * @param {number} depth
   * @param {PathLink} link
   */
  constructor(node, parentId, depth, link) {
    /** Nodo visitado. @type {Category} */
    this.node = node;
    /** `id` del padre, o `null` si es raíz. @type {number | null} */
    this.parentId = parentId;
    /** Profundidad; las raíces son 0. @type {number} */
    this.depth = depth;

    /** @type {PathLink} */
    this._link = link;
    /** @type {string[] | null} */
    this._segments = null;
    /** @type {string | null} */
    this._path = null;
  }

  /**
   * Nombres desde la raíz hasta el nodo, inclusive.
   *
   * @returns {string[]}
   */
  get pathSegments() {
    if (this._segments === null) {
      const segments = [];
      for (let link = this._link; link !== null; link = link.parent) {
        segments.push(link.name);
      }
      this._segments = segments.reverse();
    }
    return this._segments;
  }

  /**
   * Path completo, ya formateado ("Electrónica/Computadoras/Laptops").
   *
   * @returns {string}
   */
  get path() {
    if (this._path === null) {
      this._path = formatPath(this.pathSegments);
    }
    return this._path;
  }
}

/** @returns {true} */
function alwaysDescend() {
  return true;
}
