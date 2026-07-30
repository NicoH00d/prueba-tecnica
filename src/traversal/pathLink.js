import { formatPath } from '../domain/category.js';

/**
 * Eslabón de un path, apuntando hacia la raíz.
 *
 * Es una lista enlazada *persistente*: agregar un nivel cuesta O(1) y los
 * hermanos comparten el prefijo en vez de copiarlo. Copiar el path del padre en
 * cada nodo costaría O(profundidad) por nodo, es decir O(n²) en un árbol con
 * forma de cadena — exactamente el caso "mucha profundidad" del enunciado.
 *
 * @typedef {object} PathLink
 * @property {string} name
 * @property {PathLink | null} parent
 */

/**
 * Extiende un path con un segmento más.
 *
 * @param {PathLink | null} parentLink
 * @param {string} name
 * @returns {PathLink}
 */
export function extendPath(parentLink, name) {
  return { name, parent: parentLink };
}

/**
 * Reconstruye los segmentos de un path recorriendo los eslabones hacia la raíz.
 *
 * @param {PathLink | null} link
 * @returns {string[]}
 */
export function materializePath(link) {
  const segments = [];
  for (let current = link; current !== null; current = current.parent) {
    segments.push(current.name);
  }
  return segments.reverse();
}

/**
 * Base de las visitas de los recorridos: expone el path **bajo demanda** y
 * memoizado.
 *
 * Recorrer no cuesta armar paths; sólo se paga O(profundidad) por los nodos que
 * el consumidor realmente necesita nombrar. En Fase 1 son las hojas activas, en
 * Fase 2 es un único nodo, y en Fase 3 son las hojas activas más los nodos con
 * anomalías.
 */
export class PathAware {
  /** @param {PathLink} link */
  constructor(link) {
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
      this._segments = materializePath(this._link);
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
