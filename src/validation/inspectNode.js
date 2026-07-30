import { UNNAMED_SEGMENT } from '../domain/category.js';
import { AnomalyCode, describeType } from './anomalies.js';

/**
 * Examina un valor crudo y decide si puede tratarse como nodo, qué campos son
 * utilizables y qué está mal.
 *
 * Es **pura y sin estado**: no sabe dónde está el nodo ni qué pasó antes. Por
 * eso las anomalías que devuelve son parciales (`code` + `detail`); el `id` y el
 * `path` los completa el recorrido, que es quien conoce la ubicación. La
 * validación dice *qué* está mal, el recorrido dice *dónde*.
 *
 * Criterio general: **normalizar cuando el dato sigue siendo utilizable,
 * reportar cuando no lo es.** Un nombre con espacios de más se recorta sin
 * anomalía —el dato es bueno, sólo venía sucio—; un nombre vacío sí se reporta,
 * porque ya no nombra nada.
 *
 * @typedef {{ code: string, detail: string }} Issue
 *
 * @typedef {object} UnusableInspection
 * @property {false} usable
 * @property {Issue} issue  Por qué el valor no puede tratarse como nodo.
 *
 * @typedef {object} UsableInspection
 * @property {true} usable
 * @property {number | null} id    `id` si es válido, `null` si no.
 * @property {string} name         Nombre recortado, o un marcador si era inválido.
 * @property {boolean} active      Normalizado a booleano.
 * @property {unknown[]} children  Siempre un array; vacío si `subcategories` no servía.
 * @property {Issue[]} issues      Defectos del nodo, que igual se puede procesar.
 *
 * @param {unknown} value
 * @returns {UnusableInspection | UsableInspection}
 */
export function inspectNode(value) {
  if (value === null || value === undefined) {
    return {
      usable: false,
      issue: {
        code: AnomalyCode.NULL_CHILD,
        detail: `El nodo es ${value === null ? 'null' : 'undefined'}.`,
      },
    };
  }

  if (typeof value !== 'object' || Array.isArray(value)) {
    return {
      usable: false,
      issue: {
        code: AnomalyCode.INVALID_NODE,
        detail: `Se esperaba un objeto y llegó ${describeType(value)}.`,
      },
    };
  }

  /** @type {Issue[]} */
  const issues = [];

  return {
    usable: true,
    id: inspectId(value.id, issues),
    name: inspectName(value.name, issues),
    active: inspectActive(value.active, issues),
    children: inspectSubcategories(value.subcategories, issues),
    issues,
  };
}

/**
 * Un `id` válido es un entero. Se descartan strings numéricos a propósito:
 * `findCategoryById` compara de forma estricta, así que aceptar `"5"` acá
 * generaría un nodo que el reporte cuenta pero la búsqueda nunca encuentra.
 *
 * @param {unknown} id
 * @param {Issue[]} issues
 * @returns {number | null}
 */
function inspectId(id, issues) {
  if (Number.isInteger(id)) return /** @type {number} */ (id);

  issues.push({
    code: AnomalyCode.INVALID_ID,
    detail:
      id === undefined
        ? 'Falta el id.'
        : `Se esperaba un id entero y llegó ${describeType(id)}: ${String(id)}.`,
  });
  return null;
}

/**
 * @param {unknown} name
 * @param {Issue[]} issues
 * @returns {string}
 */
function inspectName(name, issues) {
  if (typeof name === 'string') {
    // Los espacios de más se normalizan en silencio: el nombre sigue sirviendo.
    const trimmed = name.trim();
    if (trimmed !== '') return trimmed;

    issues.push({
      code: AnomalyCode.INVALID_NAME,
      detail: 'El nombre está vacío o es sólo espacios.',
    });
    return UNNAMED_SEGMENT;
  }

  issues.push({
    code: AnomalyCode.INVALID_NAME,
    detail:
      name === undefined
        ? 'Falta el nombre.'
        : `Se esperaba un nombre string y llegó ${describeType(name)}.`,
  });
  return UNNAMED_SEGMENT;
}

/**
 * Ante la duda, **inactivo**: si no sabemos si una categoría está publicada, no
 * la publicamos. Un falso "activo" mostraría categorías que no correspondían.
 *
 * @param {unknown} active
 * @param {Issue[]} issues
 * @returns {boolean}
 */
function inspectActive(active, issues) {
  if (typeof active === 'boolean') return active;

  issues.push({
    code: AnomalyCode.INVALID_ACTIVE,
    detail:
      active === undefined
        ? 'Falta active; se asume inactivo.'
        : `Se esperaba un booleano en active y llegó ${describeType(active)}; se asume inactivo.`,
  });
  return false;
}

/**
 * Un `subcategories` inválido degrada el nodo a hoja: se reporta, pero el nodo
 * sigue siendo procesable.
 *
 * @param {unknown} subcategories
 * @param {Issue[]} issues
 * @returns {unknown[]}
 */
function inspectSubcategories(subcategories, issues) {
  if (Array.isArray(subcategories)) return subcategories;

  issues.push({
    code: AnomalyCode.INVALID_SUBCATEGORIES,
    detail:
      subcategories === undefined
        ? 'Falta subcategories; se trata el nodo como hoja.'
        : `Se esperaba un array en subcategories y llegó ${describeType(subcategories)}; se trata el nodo como hoja.`,
  });
  return [];
}
