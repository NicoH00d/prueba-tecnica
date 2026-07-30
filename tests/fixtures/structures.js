/**
 * Fixtures compartidos por los tests.
 *
 * Cada helper devuelve una estructura nueva para que un test no pueda
 * contaminar a otro si alguna operación llegara a mutar la entrada.
 */

/** @typedef {import('../../src/domain/category.js').Category} Category */

/**
 * El árbol del enunciado. "Desktops" (id 6) está inactivo.
 *
 * @returns {Category}
 */
export function sampleStructure() {
  return {
    id: 1,
    name: 'Electrónica',
    active: true,
    subcategories: [
      {
        id: 2,
        name: 'Computadoras',
        active: true,
        subcategories: [
          { id: 5, name: 'Laptops', active: true, subcategories: [] },
          { id: 6, name: 'Desktops', active: false, subcategories: [] },
        ],
      },
      { id: 3, name: 'Celulares', active: true, subcategories: [] },
      { id: 4, name: 'Accesorios', active: true, subcategories: [] },
    ],
  };
}

/**
 * Igual al anterior, pero "Computadoras" está inactiva y sus hijas activas
 * ("Laptops", "Monitores") no deben aparecer: un ancestro inactivo invalida
 * toda la rama.
 *
 * @returns {Category}
 */
export function structureWithInactiveBranch() {
  return {
    id: 1,
    name: 'Electrónica',
    active: true,
    subcategories: [
      {
        id: 2,
        name: 'Computadoras',
        active: false,
        subcategories: [
          { id: 5, name: 'Laptops', active: true, subcategories: [] },
          { id: 7, name: 'Monitores', active: true, subcategories: [] },
        ],
      },
      { id: 3, name: 'Celulares', active: true, subcategories: [] },
    ],
  };
}

/**
 * Cadena de `depth` nodos activos, cada uno con un único hijo.
 * Sirve para verificar que el recorrido no depende del call stack.
 *
 * @param {number} depth
 * @returns {Category}
 */
export function deepChain(depth) {
  /** @type {Category} */
  const root = { id: 0, name: 'n0', active: true, subcategories: [] };

  let current = root;
  for (let i = 1; i < depth; i += 1) {
    /** @type {Category} */
    const child = { id: i, name: `n${i}`, active: true, subcategories: [] };
    current.subcategories.push(child);
    current = child;
  }

  return root;
}
