import { isLeaf } from '../domain/category.js';
import { walkTree } from '../traversal/walkTree.js';

/**
 * Fase 2 — Busca una categoría por ID, a cualquier profundidad.
 *
 * Comportamiento cuando el ID no existe: devuelve **`null`**.
 *
 * Es la misma semántica que `Array.prototype.find` o `Map.get`. No encontrar un
 * ID es un resultado esperado de una búsqueda, no una condición excepcional:
 * lanzar obligaría a envolver en `try/catch` incluso cuando la pregunta que se
 * quiere responder es justamente "¿existe?". Las reglas de negocio que sí
 * necesitan tratar la ausencia como error (Fase 4: "no se puede mover a un
 * padre inexistente") chequean el `null` y lanzan su propio error de dominio,
 * que es donde esa decisión corresponde.
 *
 * La comparación de `id` es estricta (`!==`): no hay coerción de tipos, así que
 * `"5"` no encuentra al nodo `5`. Evita falsos positivos con datos que llegan
 * de integraciones externas.
 *
 * Complejidad: O(k) en tiempo hasta encontrar el nodo, donde k es la cantidad
 * de nodos visitados antes de la coincidencia — el recorrido corta apenas la
 * encuentra, no completa el árbol. Peor caso (ID inexistente) O(n). Espacio
 * O(d · b) para la pila del recorrido, más O(d) para materializar el path del
 * nodo encontrado.
 *
 * @typedef {import('../domain/category.js').Category} Category
 * @typedef {import('../domain/category.js').CategoryInput} CategoryInput
 *
 * @typedef {object} CategoryLocation
 *   Una categoría junto con su ubicación en el árbol.
 * @property {Category} node          El nodo encontrado. Es la referencia real
 *   dentro de la estructura, no una copia: no debe mutarse.
 * @property {string} path            Path completo ("Electrónica/Computadoras/Laptops").
 * @property {number} depth           Profundidad; la raíz es 0.
 * @property {number | null} parentId `id` del padre, o `null` si es una raíz.
 * @property {boolean} isLeaf         Si el nodo no tiene subcategorías.
 *
 * @param {CategoryInput} structure Estructura válida (Fase 2 asume datos consistentes).
 * @param {number} id ID buscado.
 * @returns {CategoryLocation | null} La ubicación del nodo, o `null` si no existe.
 */
export function findCategoryById(structure, id) {
  for (const visit of walkTree(structure)) {
    if (visit.node.id !== id) continue;

    return {
      node: visit.node,
      path: visit.path,
      depth: visit.depth,
      parentId: visit.parentId,
      isLeaf: isLeaf(visit.node),
    };
  }

  return null;
}
