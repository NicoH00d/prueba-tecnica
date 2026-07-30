import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { findCategoryById } from '../src/index.js';
import { deepChain, sampleStructure } from './fixtures/structures.js';

describe('Fase 2 — findCategoryById', () => {
  it('devuelve nodo, path, profundidad, parentId y isLeaf', () => {
    // El ejemplo exacto del enunciado.
    assert.deepEqual(findCategoryById(sampleStructure(), 5), {
      node: { id: 5, name: 'Laptops', active: true, subcategories: [] },
      path: 'Electrónica/Computadoras/Laptops',
      depth: 2,
      parentId: 2,
      isLeaf: true,
    });
  });

  it('devuelve null cuando el ID no existe', () => {
    assert.equal(findCategoryById(sampleStructure(), 999), null);
  });

  it('encuentra la raíz: profundidad 0 y sin padre', () => {
    const found = findCategoryById(sampleStructure(), 1);

    assert.equal(found.path, 'Electrónica');
    assert.equal(found.depth, 0);
    assert.equal(found.parentId, null);
    assert.equal(found.isLeaf, false);
  });

  it('marca isLeaf en false para un nodo intermedio', () => {
    const found = findCategoryById(sampleStructure(), 2);

    assert.equal(found.path, 'Electrónica/Computadoras');
    assert.equal(found.depth, 1);
    assert.equal(found.parentId, 1);
    assert.equal(found.isLeaf, false);
  });

  it('encuentra nodos inactivos: la búsqueda no filtra por active', () => {
    // "Desktops" (id 6) está inactiva. Buscar por ID es una consulta
    // estructural; el estado del nodo lo decide quien consulta.
    const found = findCategoryById(sampleStructure(), 6);

    assert.equal(found.node.name, 'Desktops');
    assert.equal(found.node.active, false);
    assert.equal(found.path, 'Electrónica/Computadoras/Desktops');
  });

  it('devuelve la referencia real al nodo, no una copia', () => {
    // Fase 4 necesita identidad para ubicar el nodo dentro del árbol.
    const structure = sampleStructure();
    const found = findCategoryById(structure, 3);

    assert.equal(found.node, structure.subcategories[1]);
  });

  it('compara el ID de forma estricta: no coerciona tipos', () => {
    assert.equal(findCategoryById(sampleStructure(), '5'), null);
    assert.equal(findCategoryById(sampleStructure(), NaN), null);
  });

  it('con IDs duplicados devuelve la primera coincidencia en pre-order', () => {
    const structure = {
      id: 1,
      name: 'Raíz',
      active: true,
      subcategories: [
        {
          id: 2,
          name: 'Primera',
          active: true,
          subcategories: [{ id: 9, name: 'Profunda', active: true, subcategories: [] }],
        },
        { id: 9, name: 'Segunda', active: true, subcategories: [] },
      ],
    };

    // Pre-order visita "Profunda" antes que "Segunda", aunque esté más abajo.
    assert.equal(findCategoryById(structure, 9).path, 'Raíz/Primera/Profunda');
  });

  it('acepta un bosque: varias raíces', () => {
    const forest = [
      { id: 1, name: 'Hogar', active: true, subcategories: [] },
      {
        id: 2,
        name: 'Autos',
        active: true,
        subcategories: [{ id: 3, name: 'Usados', active: true, subcategories: [] }],
      },
    ];

    const found = findCategoryById(forest, 3);

    assert.equal(found.path, 'Autos/Usados');
    assert.equal(found.depth, 1);
    assert.equal(found.parentId, 2);
  });

  it('no muta la estructura recibida', () => {
    const structure = sampleStructure();
    const snapshot = structuredClone(structure);

    findCategoryById(structure, 5);
    findCategoryById(structure, 999);

    assert.deepEqual(structure, snapshot);
  });

  it('soporta árboles muy profundos sin desbordar el stack', () => {
    const depth = 50_000;
    const found = findCategoryById(deepChain(depth), depth - 1);

    assert.equal(found.depth, depth - 1);
    assert.equal(found.isLeaf, true);
    assert.equal(found.parentId, depth - 2);
  });
});
