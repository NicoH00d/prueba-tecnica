import { toRoots } from '../domain/category.js';
import { PathAware, extendPath } from './pathLink.js';

/**
 * Recorrido de un árbol **válido**. Es la pieza que usan las fases que asumen
 * datos consistentes (1, 2 y 4); para datos crudos de una integración externa
 * está `walkSafely`, que no confía en la estructura.
 *
 * Decisiones:
 *
 * - **Iterativo, no recursivo.** Con una pila explícita la profundidad del árbol
 *   no consume stack de JS, así que estructuras muy profundas no producen
 *   `RangeError: Maximum call stack size exceeded`.
 * - **Generador.** El consumidor decide qué hacer con cada visita y puede cortar
 *   antes de tiempo (`break` / `return`), sin materializar la lista completa de
 *   nodos. Fase 2 se apoya justamente en eso.
 * - **`descend` en vez de "filtrar".** El nodo siempre se emite; lo configurable
 *   es si se baja a sus hijos. Eso permite que Fase 1 pode las ramas inactivas
 *   sin que el recorrido sepa nada de la regla de negocio.
 * - **Path perezoso**, ver `PathAware`.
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
   * @type {{ node: Category, parentId: number | null, depth: number, parentLink: import('./pathLink.js').PathLink | null }[]}
   */
  const stack = [];

  const roots = toRoots(input);
  for (let i = roots.length - 1; i >= 0; i -= 1) {
    stack.push({ node: roots[i], parentId: null, depth: 0, parentLink: null });
  }

  while (stack.length > 0) {
    const { node, parentId, depth, parentLink } = stack.pop();

    const link = extendPath(parentLink, node.name);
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
 * Una visita del recorrido: el nodo más su ubicación en el árbol.
 *
 * Hereda de `PathAware` el par `pathSegments` / `path`, calculados bajo demanda.
 */
export class Visit extends PathAware {
  /**
   * @param {Category} node
   * @param {number | null} parentId
   * @param {number} depth
   * @param {import('./pathLink.js').PathLink} link
   */
  constructor(node, parentId, depth, link) {
    super(link);
    /** Nodo visitado. @type {Category} */
    this.node = node;
    /** `id` del padre, o `null` si es raíz. @type {number | null} */
    this.parentId = parentId;
    /** Profundidad; las raíces son 0. @type {number} */
    this.depth = depth;
  }
}

/** @returns {true} */
function alwaysDescend() {
  return true;
}
