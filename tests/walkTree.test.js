import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { walkTree } from '../src/index.js';
import { sampleStructure } from './fixtures/structures.js';

describe('walkTree', () => {
  it('emite en pre-order, respetando el orden de subcategories', () => {
    const ids = [...walkTree(sampleStructure())].map((visit) => visit.node.id);

    assert.deepEqual(ids, [1, 2, 5, 6, 3, 4]);
  });

  it('expone path, profundidad y parentId de cada nodo', () => {
    const visits = new Map(
      [...walkTree(sampleStructure())].map((visit) => [visit.node.id, visit]),
    );

    const root = visits.get(1);
    assert.equal(root.path, 'Electrónica');
    assert.equal(root.depth, 0);
    assert.equal(root.parentId, null);

    const laptops = visits.get(5);
    assert.equal(laptops.path, 'Electrónica/Computadoras/Laptops');
    assert.deepEqual(laptops.pathSegments, [
      'Electrónica',
      'Computadoras',
      'Laptops',
    ]);
    assert.equal(laptops.depth, 2);
    assert.equal(laptops.parentId, 2);
  });

  it('no baja a los hijos cuando descend devuelve false', () => {
    // Poda "Computadoras" (id 2): el nodo se emite, sus hijos no.
    const ids = [
      ...walkTree(sampleStructure(), { descend: (visit) => visit.node.id !== 2 }),
    ].map((visit) => visit.node.id);

    assert.deepEqual(ids, [1, 2, 3, 4]);
  });

  it('es perezoso: se puede cortar sin recorrer el árbol entero', () => {
    let visited = 0;

    for (const visit of walkTree(sampleStructure())) {
      visited += 1;
      if (visit.node.id === 2) break;
    }

    assert.equal(visited, 2);
  });
});
