import { comparePaths, isLeaf } from '../domain/category.js';
import { walkTree } from '../traversal/walkTree.js';

/**
 * Fase 1 — Devuelve las rutas completas de las categorías hoja activas.
 *
 * Reglas implementadas:
 *
 * 1. Sólo se emiten nodos hoja activos.
 * 2. Si un nodo o alguno de sus ancestros está inactivo, la rama entera se
 *    descarta. Se resuelve podando en el recorrido (`descend`): al no bajar por
 *    un nodo inactivo, sus descendientes nunca se visitan. Es más barato que
 *    recorrer todo y filtrar después, y hace que la regla "un ancestro inactivo
 *    invalida la rama" quede expresada en un solo lugar.
 * 3. El resultado se devuelve ordenado alfabéticamente.
 *
 * Complejidad: O(k + m · d + m log m · d) en tiempo, donde k es la cantidad de
 * nodos efectivamente visitados (sólo los que cuelgan de ramas activas), m la
 * cantidad de hojas activas y d la profundidad. El factor `d` aparece porque
 * cada path se materializa y se compara carácter a carácter. Espacio O(k) para
 * los eslabones de path vivos más O(m · d) para el resultado.
 *
 * @typedef {import('../domain/category.js').CategoryInput} CategoryInput
 *
 * @param {CategoryInput} structure Estructura válida (Fase 1 asume datos consistentes).
 * @returns {string[]} Rutas de las hojas activas, ordenadas alfabéticamente.
 */
export function getActiveLeafPaths(structure) {
  /** @type {string[]} */
  const paths = [];

  for (const visit of walkTree(structure, { descend: isActive })) {
    if (!visit.node.active) continue;
    if (!isLeaf(visit.node)) continue;

    paths.push(visit.path);
  }

  return paths.sort(comparePaths);
}

/**
 * @param {import('../traversal/walkTree.js').Visit} visit
 * @returns {boolean}
 */
function isActive(visit) {
  return visit.node.active;
}
