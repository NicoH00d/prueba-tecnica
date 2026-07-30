import { formatPath } from '../domain/category.js';
import { AnomalyCode, createAnomaly } from '../validation/anomalies.js';
import { inspectNode } from '../validation/inspectNode.js';
import { PathAware, extendPath, materializePath } from './pathLink.js';

/**
 * Recorrido de datos **no confiables**.
 *
 * `walkTree` asume un árbol de `Category` válido. Éste no asume nada: recibe
 * cualquier cosa y emite un flujo de eventos con lo que pudo procesar y lo que
 * encontró mal. Son dos recorridos porque recorren cosas distintas —un árbol
 * validado y un dato crudo que puede ni siquiera ser un árbol—, y unificarlos
 * haría que las fases 1, 2 y 4 paguen en cada nodo un rastreo de ciclos y unas
 * comprobaciones defensivas que su contrato de entrada ya garantiza.
 *
 * Emite dos tipos de evento:
 *
 * - `{ type: 'node', visit }` — un nodo procesable, con su ubicación.
 * - `{ type: 'anomaly', anomaly }` — un defecto detectado.
 *
 * Un nodo con defectos leves (nombre vacío, id duplicado, `subcategories` que no
 * es array) emite **ambos**: se procesa igual y además se reporta. Sólo lo que
 * no es un nodo —`null`, un string, un ciclo— emite anomalía y nada más.
 *
 * @typedef {import('../validation/anomalies.js').Anomaly} Anomaly
 * @typedef {{ type: 'node', visit: SafeVisit } | { type: 'anomaly', anomaly: Anomaly }} WalkEvent
 *
 * @param {unknown} input Un valor cualquiera: un árbol, un bosque, o basura.
 * @returns {Generator<WalkEvent, void, void>}
 */
export function* walkSafely(input) {
  // Un input que no es array se trata como raíz única. Las raíces se procesan
  // igual que cualquier hijo, así que un `null` suelto reporta NULL_CHILD sin
  // necesidad de un caso especial para la raíz.
  const roots = Array.isArray(input) ? input : [input];

  /**
   * Nodos que están en el camino actual desde la raíz. Un nodo que reaparece
   * mientras sigue siendo su propio ancestro es un ciclo; uno que reaparece en
   * otra rama es sólo un objeto reutilizado, y recorrerlo de nuevo no cuelga
   * nada. Ese es el motivo de rastrear ancestros y no todo lo visto.
   *
   * @type {Set<object>}
   */
  const ancestors = new Set();

  /** @type {Frame[]} */
  const stack = [];

  for (let i = roots.length - 1; i >= 0; i -= 1) {
    stack.push({ exit: false, value: roots[i], parentId: null, depth: 0, parentLink: null });
  }

  while (stack.length > 0) {
    const frame = stack.pop();

    // Marca de salida: ya terminamos el subárbol de este nodo, deja de ser
    // ancestro. Es lo que en un recorrido recursivo pasaría solo al volver de
    // la llamada; con pila explícita hay que anotarlo.
    if (frame.exit) {
      ancestors.delete(frame.value);
      continue;
    }

    const { value, parentId, depth, parentLink } = frame;
    const inspection = inspectNode(value);

    if (!inspection.usable) {
      // No se puede nombrar el nodo, pero sí ubicarlo: el path del padre es el
      // "path parcial" que pide el enunciado.
      yield anomalyEvent(inspection.issue.code, {
        path: partialPath(parentLink),
        detail: inspection.issue.detail,
      });
      continue;
    }

    const link = extendPath(parentLink, inspection.name);

    if (ancestors.has(value)) {
      // No se emite como nodo: es el mismo objeto ya contado más arriba.
      // Cortar acá es lo que impide el loop infinito.
      yield anomalyEvent(AnomalyCode.CYCLE_DETECTED, {
        id: inspection.id,
        path: formatPath(materializePath(link)),
        detail: 'El nodo ya aparece en el camino desde la raíz; no se recorre su contenido.',
      });
      continue;
    }

    const visit = new SafeVisit(inspection, parentId, depth, link, value);
    yield { type: 'node', visit };

    for (const issue of inspection.issues) {
      yield anomalyEvent(issue.code, {
        id: inspection.id,
        path: visit.path,
        detail: issue.detail,
      });
    }

    const children = inspection.children;
    if (children.length === 0) continue;

    // Sólo entra al conjunto de ancestros lo que efectivamente tiene hijos: una
    // hoja nunca puede formar parte de un ciclo.
    ancestors.add(value);
    stack.push({ exit: true, value, parentId: null, depth, parentLink: null });

    for (let i = children.length - 1; i >= 0; i -= 1) {
      stack.push({
        exit: false,
        value: children[i],
        parentId: inspection.id,
        depth: depth + 1,
        parentLink: link,
      });
    }
  }
}

/**
 * Un nodo procesable, con su ubicación en la estructura.
 *
 * Los campos ya vienen normalizados por `inspectNode`: `name` recortado o
 * marcador, `active` booleano, `children` siempre array.
 */
export class SafeVisit extends PathAware {
  /**
   * @param {import('../validation/inspectNode.js').UsableInspection} inspection
   * @param {number | null} parentId
   * @param {number} depth
   * @param {import('./pathLink.js').PathLink} link
   * @param {object} raw
   */
  constructor(inspection, parentId, depth, link, raw) {
    super(link);
    /** `id` válido, o `null` si no lo era. @type {number | null} */
    this.id = inspection.id;
    /** Nombre normalizado. @type {string} */
    this.name = inspection.name;
    /** Estado normalizado a booleano. @type {boolean} */
    this.active = inspection.active;
    /** Sin subcategorías utilizables. @type {boolean} */
    this.isLeaf = inspection.children.length === 0;
    /** Profundidad; las raíces son 0. @type {number} */
    this.depth = depth;
    /** `id` del padre, o `null` si es raíz o el padre tenía un id inválido. @type {number | null} */
    this.parentId = parentId;
    /** El objeto original, sin normalizar. @type {object} */
    this.raw = raw;
  }
}

/**
 * @typedef {object} Frame
 * @property {boolean} exit
 * @property {unknown} value
 * @property {number | null} parentId
 * @property {number} depth
 * @property {import('./pathLink.js').PathLink | null} parentLink
 */

/**
 * @param {string} code
 * @param {{ id?: number | null, path: string | null, detail: string }} fields
 * @returns {{ type: 'anomaly', anomaly: Anomaly }}
 */
function anomalyEvent(code, fields) {
  return { type: 'anomaly', anomaly: createAnomaly(code, fields) };
}

/**
 * @param {import('./pathLink.js').PathLink | null} parentLink
 * @returns {string | null}
 */
function partialPath(parentLink) {
  return parentLink === null ? null : formatPath(materializePath(parentLink));
}
