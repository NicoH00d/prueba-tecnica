/**
 * Vocabulario de anomalías.
 *
 * Una anomalía **describe un dato defectuoso, no interrumpe el procesamiento**:
 * el enunciado pide reportar sin romper. Por eso son objetos de datos y no
 * excepciones. Los errores que sí cortan una operación (Fase 4) son otra cosa y
 * viven aparte.
 */

/**
 * Códigos de anomalía.
 *
 * `INVALID_ACTIVE` no está en la lista del enunciado, que dice "algunos códigos
 * esperables": un `active` ausente o no booleano es un caso real de integración
 * externa y silenciarlo sería peor que reportarlo.
 *
 * @readonly
 */
export const AnomalyCode = Object.freeze({
  /** El valor no es un objeto: string, número, booleano o array. */
  INVALID_NODE: 'INVALID_NODE',
  /** Falta `id` o no es un entero. */
  INVALID_ID: 'INVALID_ID',
  /** Ese `id` ya había aparecido antes en la estructura. */
  DUPLICATE_ID: 'DUPLICATE_ID',
  /** Falta `name`, no es string, o queda vacío después de recortar espacios. */
  INVALID_NAME: 'INVALID_NAME',
  /** Falta `active` o no es booleano. */
  INVALID_ACTIVE: 'INVALID_ACTIVE',
  /** Falta `subcategories` o no es un array. */
  INVALID_SUBCATEGORIES: 'INVALID_SUBCATEGORIES',
  /** Una entrada de `subcategories` es `null` o `undefined`. */
  NULL_CHILD: 'NULL_CHILD',
  /** El nodo ya está en el camino desde la raíz: seguir sería un loop infinito. */
  CYCLE_DETECTED: 'CYCLE_DETECTED',
});

/**
 * Una anomalía detectada durante el análisis.
 *
 * @typedef {object} Anomaly
 * @property {string} code   Código de {@link AnomalyCode}.
 * @property {number | null} id
 *   `id` del nodo afectado, o `null` si no se pudo determinar.
 * @property {string | null} path
 *   Path parcial hasta donde se pudo reconstruir, o `null` si no se pudo.
 * @property {string} detail Descripción breve, legible.
 *
 * @param {string} code
 * @param {object} fields
 * @param {number | null} [fields.id]
 * @param {string | null} [fields.path]
 * @param {string} fields.detail
 * @returns {Anomaly}
 */
export function createAnomaly(code, { id = null, path = null, detail }) {
  return { code, id, path, detail };
}

/**
 * Nombra el tipo de un valor para los mensajes de detalle.
 *
 * `typeof null` devuelve `"object"` y `typeof []` también: sin esto los
 * mensajes serían engañosos justo en los casos que estamos reportando.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function describeType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}
