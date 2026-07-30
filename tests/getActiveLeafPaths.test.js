import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getActiveLeafPaths } from '../src/index.js';
import {
  deepChain,
  sampleStructure,
  structureWithInactiveBranch,
} from './fixtures/structures.js';

describe('Fase 1 — getActiveLeafPaths', () => {
  it('devuelve las rutas de las hojas activas del caso base', () => {
    assert.deepEqual(getActiveLeafPaths(sampleStructure()), [
      'Electrónica/Accesorios',
      'Electrónica/Celulares',
      'Electrónica/Computadoras/Laptops',
    ]);
  });

  it('excluye una hoja inactiva', () => {
    // "Desktops" (id 6) está inactiva en el fixture base.
    const paths = getActiveLeafPaths(sampleStructure());

    assert.ok(!paths.some((path) => path.includes('Desktops')));
  });

  it('descarta la rama completa cuando el ancestro está inactivo', () => {
    // "Computadoras" está inactiva, pero sus hijas "Laptops" y "Monitores" no.
    assert.deepEqual(getActiveLeafPaths(structureWithInactiveBranch()), [
      'Electrónica/Celulares',
    ]);
  });

  it('devuelve una lista vacía si la raíz está inactiva', () => {
    const structure = sampleStructure();
    structure.active = false;

    assert.deepEqual(getActiveLeafPaths(structure), []);
  });

  it('incluye la raíz cuando es hoja y está activa', () => {
    const structure = { id: 1, name: 'Sola', active: true, subcategories: [] };

    assert.deepEqual(getActiveLeafPaths(structure), ['Sola']);
  });

  it('no incluye nodos intermedios: sólo hojas', () => {
    // "Computadoras" está activa pero su única hija está inactiva. No es hoja,
    // así que tampoco aparece ella.
    const structure = {
      id: 1,
      name: 'Electrónica',
      active: true,
      subcategories: [
        {
          id: 2,
          name: 'Computadoras',
          active: true,
          subcategories: [
            { id: 6, name: 'Desktops', active: false, subcategories: [] },
          ],
        },
      ],
    };

    assert.deepEqual(getActiveLeafPaths(structure), []);
  });

  it('ordena alfabéticamente respetando acentos y "ñ"', () => {
    // Ordenar por code point pondría "Zapatos" antes que "Ñandú" y "Árboles".
    const structure = {
      id: 1,
      name: 'Raíz',
      active: true,
      subcategories: [
        { id: 2, name: 'Zapatos', active: true, subcategories: [] },
        { id: 3, name: 'Ñandú', active: true, subcategories: [] },
        { id: 4, name: 'Árboles', active: true, subcategories: [] },
      ],
    };

    assert.deepEqual(getActiveLeafPaths(structure), [
      'Raíz/Árboles',
      'Raíz/Ñandú',
      'Raíz/Zapatos',
    ]);
  });

  it('acepta un bosque: varias raíces', () => {
    const forest = [
      { id: 1, name: 'Hogar', active: true, subcategories: [] },
      { id: 2, name: 'Autos', active: true, subcategories: [] },
      { id: 3, name: 'Oculto', active: false, subcategories: [] },
    ];

    assert.deepEqual(getActiveLeafPaths(forest), ['Autos', 'Hogar']);
  });

  it('no muta la estructura recibida', () => {
    const structure = sampleStructure();
    const snapshot = structuredClone(structure);

    getActiveLeafPaths(structure);

    assert.deepEqual(structure, snapshot);
  });

  it('soporta árboles muy profundos sin desbordar el stack', () => {
    const depth = 50_000;
    const paths = getActiveLeafPaths(deepChain(depth));

    assert.equal(paths.length, 1);
    assert.ok(paths[0].startsWith('n0/n1/'));
    assert.ok(paths[0].endsWith(`/n${depth - 1}`));
  });
});
