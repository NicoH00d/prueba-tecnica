import { comparePaths } from '../domain/category.js';
import { walkSafely } from '../traversal/walkSafely.js';
import { AnomalyCode, createAnomaly } from '../validation/anomalies.js';
import { createIdRegistry } from '../validation/idRegistry.js';

/**
 * Fase 3 — Analiza la estructura y reporta anomalías.
 *
 * Recorre datos crudos sin romperse: reporta lo que está mal y sigue. Todo el
 * reporte sale de **una sola pasada**; no hay un recorrido para contar y otro
 * para armar paths.
 *
 * Qué cuenta como "nodo válido procesado": un objeto que se pudo tratar como
 * nodo. Un nodo con nombre vacío o id duplicado **cuenta y además se reporta**,
 * porque su subárbol es real y su información sirve. No cuentan los valores que
 * ni siquiera son nodos (`null`, un string, un array) ni la reaparición de un
 * nodo por un ciclo, que ya fue contado más arriba.
 *
 * Complejidad: tiempo O(n + a + m log m · d), con n nodos procesables,
 * a anomalías, m hojas activas y d profundidad — el término del `sort` domina
 * sólo si hay muchas hojas. Espacio O(d) para la pila, el conjunto de ancestros
 * y el stack de ramas inactivas, más O(u) para los ids vistos y O(a + m·d) para
 * el reporte. **Nada crece con la profundidad al cuadrado**: los paths se
 * materializan sólo para las hojas activas y los nodos con anomalías.
 *
 * @typedef {import('../validation/anomalies.js').Anomaly} Anomaly
 *
 * @typedef {object} StructureReport
 * @property {string[]} activeLeafPaths
 *   Rutas de las hojas activas sin ancestros inactivos, ordenadas alfabéticamente.
 *   Mismo criterio que Fase 1.
 * @property {number} totalNodes     Nodos válidos procesados.
 * @property {number} activeNodes    Cuántos de ellos están activos.
 * @property {number} inactiveNodes  Cuántos están inactivos.
 * @property {number | null} maxDepth
 *   Mayor profundidad alcanzada, con las raíces en 0 —igual que el `depth` de
 *   Fase 2—. Es `null` si no se pudo procesar ningún nodo, para no confundir
 *   "no hay nada" con "hay una única raíz".
 * @property {Anomaly[]} anomalies   En el orden en que se detectaron.
 *
 * @param {unknown} structure Cualquier valor: un árbol, un bosque, o basura.
 * @returns {StructureReport}
 */
export function analyzeStructure(structure) {
  /** @type {string[]} */
  const activeLeafPaths = [];
  /** @type {Anomaly[]} */
  const anomalies = [];
  const ids = createIdRegistry();

  /**
   * Por cada profundidad, si ese nivel o alguno por encima está inactivo.
   *
   * Fase 1 resuelve lo mismo podando el recorrido, pero acá no se puede podar:
   * hay que contar los nodos inactivos y reportar las anomalías que haya dentro
   * de una rama apagada. Como el recorrido es pre-order, cuando llega un nodo de
   * profundidad `d` su ancestro directo ya pasó y dejó su valor en `d - 1`.
   * Cuesta O(profundidad) de memoria y mantiene toda la lógica de `active` acá,
   * fuera del recorrido.
   *
   * @type {boolean[]}
   */
  const inactiveAbove = [];

  let totalNodes = 0;
  let activeNodes = 0;
  let inactiveNodes = 0;
  /** @type {number | null} */
  let maxDepth = null;

  for (const event of walkSafely(structure)) {
    if (event.type === 'anomaly') {
      anomalies.push(event.anomaly);
      continue;
    }

    const { visit } = event;

    totalNodes += 1;
    if (visit.active) activeNodes += 1;
    else inactiveNodes += 1;

    if (maxDepth === null || visit.depth > maxDepth) maxDepth = visit.depth;

    if (visit.id !== null && !ids.register(visit.id)) {
      anomalies.push(
        createAnomaly(AnomalyCode.DUPLICATE_ID, {
          id: visit.id,
          path: visit.path,
          detail: `El id ${visit.id} ya había aparecido en la estructura.`,
        }),
      );
    }

    // Descarta los niveles más profundos de la rama anterior y calcula el propio.
    inactiveAbove.length = visit.depth;
    const hidden = visit.depth > 0 && inactiveAbove[visit.depth - 1];
    inactiveAbove[visit.depth] = hidden || !visit.active;

    if (!hidden && visit.active && visit.isLeaf) {
      activeLeafPaths.push(visit.path);
    }
  }

  return {
    activeLeafPaths: activeLeafPaths.sort(comparePaths),
    totalNodes,
    activeNodes,
    inactiveNodes,
    maxDepth,
    anomalies,
  };
}
