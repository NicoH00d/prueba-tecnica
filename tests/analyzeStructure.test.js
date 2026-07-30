import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AnomalyCode, analyzeStructure } from '../src/index.js';
import {
  deepChain,
  sampleStructure,
  structureWithAnomalies,
  structureWithCycle,
} from './fixtures/structures.js';

/**
 * @param {import('../src/operations/analyzeStructure.js').StructureReport} report
 * @param {string} code
 */
function anomaliesOf(report, code) {
  return report.anomalies.filter((anomaly) => anomaly.code === code);
}

describe('Fase 3 — analyzeStructure', () => {
  describe('estructura válida', () => {
    it('reporta métricas y ninguna anomalía', () => {
      const report = analyzeStructure(sampleStructure());

      assert.deepEqual(report.anomalies, []);
      assert.equal(report.totalNodes, 6);
      assert.equal(report.activeNodes, 5);
      assert.equal(report.inactiveNodes, 1);
      assert.equal(report.maxDepth, 2);
    });

    it('devuelve las mismas rutas que Fase 1', () => {
      assert.deepEqual(analyzeStructure(sampleStructure()).activeLeafPaths, [
        'Electrónica/Accesorios',
        'Electrónica/Celulares',
        'Electrónica/Computadoras/Laptops',
      ]);
    });

    it('descarta las hojas activas que cuelgan de una rama inactiva', () => {
      const structure = sampleStructure();
      structure.subcategories[0].active = false; // "Computadoras"

      const report = analyzeStructure(structure);

      // "Laptops" sigue activa y contada, pero ya no es alcanzable.
      assert.deepEqual(report.activeLeafPaths, [
        'Electrónica/Accesorios',
        'Electrónica/Celulares',
      ]);
      assert.equal(report.totalNodes, 6);
      assert.equal(report.activeNodes, 4);
    });
  });

  describe('datos inválidos', () => {
    it('reporta cada anomalía sin romper el procesamiento', () => {
      const report = analyzeStructure(structureWithAnomalies());

      const codes = report.anomalies.map((anomaly) => anomaly.code).sort();
      assert.deepEqual(codes, [
        AnomalyCode.DUPLICATE_ID,
        AnomalyCode.INVALID_ACTIVE,
        AnomalyCode.INVALID_ID,
        AnomalyCode.INVALID_NAME,
        AnomalyCode.INVALID_NODE,
        AnomalyCode.INVALID_SUBCATEGORIES,
        AnomalyCode.NULL_CHILD,
      ]);

      // Los 4 hijos procesables más la raíz. El null y el string no son nodos.
      assert.equal(report.totalNodes, 5);
      assert.equal(report.maxDepth, 1);
    });

    it('cada anomalía informa código, id, path parcial y detalle', () => {
      const report = analyzeStructure(structureWithAnomalies());

      const [invalidName] = anomaliesOf(report, AnomalyCode.INVALID_NAME);
      assert.equal(invalidName.id, 2);
      assert.equal(invalidName.path, 'Raíz/(sin nombre)');
      assert.ok(invalidName.detail.length > 0);
    });

    it('ubica un nodo nulo con el path del padre', () => {
      const [nullChild] = anomaliesOf(
        analyzeStructure(structureWithAnomalies()),
        AnomalyCode.NULL_CHILD,
      );

      assert.equal(nullChild.id, null);
      assert.equal(nullChild.path, 'Raíz');
    });

    it('reporta el id duplicado y aun así procesa el nodo', () => {
      const report = analyzeStructure(structureWithAnomalies());
      const [duplicate] = anomaliesOf(report, AnomalyCode.DUPLICATE_ID);

      assert.equal(duplicate.id, 2);
      assert.equal(duplicate.path, 'Raíz/Repetida');
      assert.ok(report.activeLeafPaths.includes('Raíz/Repetida'));
    });

    it('trata un subcategories inválido como hoja', () => {
      const report = analyzeStructure(structureWithAnomalies());

      assert.equal(anomaliesOf(report, AnomalyCode.INVALID_SUBCATEGORIES).length, 1);
      assert.ok(report.activeLeafPaths.includes('Raíz/Rota'));
    });

    it('asume inactivo cuando active no es booleano', () => {
      const report = analyzeStructure(structureWithAnomalies());

      // El nodo "Sin id" no tiene active: cuenta como inactivo y no es hoja activa.
      assert.equal(report.inactiveNodes, 1);
      assert.ok(!report.activeLeafPaths.includes('Raíz/Sin id'));
    });

    it('normaliza los espacios extra sin reportarlos como anomalía', () => {
      const report = analyzeStructure({
        id: 1,
        name: '  Electrónica  ',
        active: true,
        subcategories: [],
      });

      assert.deepEqual(report.anomalies, []);
      assert.deepEqual(report.activeLeafPaths, ['Electrónica']);
    });

    it('no rompe con entradas que no son un árbol', () => {
      for (const garbage of [null, undefined, 42, 'texto', true]) {
        const report = analyzeStructure(garbage);

        assert.equal(report.totalNodes, 0);
        assert.equal(report.maxDepth, null);
        assert.deepEqual(report.activeLeafPaths, []);
        assert.equal(report.anomalies.length, 1);
      }
    });
  });

  describe('ciclos', () => {
    it('detecta el ciclo y termina en vez de colgarse', () => {
      const report = analyzeStructure(structureWithCycle());
      const [cycle] = anomaliesOf(report, AnomalyCode.CYCLE_DETECTED);

      assert.equal(cycle.id, 1);
      assert.equal(cycle.path, 'Raíz/Hija/Nieta/Raíz');
      assert.equal(report.totalNodes, 3); // la reaparición no se cuenta de nuevo
      assert.equal(report.maxDepth, 2);
    });

    it('no confunde un objeto reutilizado en otra rama con un ciclo', () => {
      // El mismo objeto colgado dos veces como hermano no es un ciclo: se
      // recorre dos veces y lo que se reporta es el id duplicado.
      const shared = { id: 9, name: 'Compartida', active: true, subcategories: [] };
      const structure = {
        id: 1,
        name: 'Raíz',
        active: true,
        subcategories: [shared, shared],
      };

      const report = analyzeStructure(structure);

      assert.deepEqual(anomaliesOf(report, AnomalyCode.CYCLE_DETECTED), []);
      assert.equal(anomaliesOf(report, AnomalyCode.DUPLICATE_ID).length, 1);
      assert.equal(report.totalNodes, 3);
    });

    it('sale del ciclo aunque esté a mucha profundidad', () => {
      const root = deepChain(1_000);

      // Cierra la cadena sobre sí misma.
      let last = root;
      while (last.subcategories.length > 0) last = last.subcategories[0];
      last.subcategories.push(root);

      const report = analyzeStructure(root);

      assert.equal(report.totalNodes, 1_000);
      assert.equal(anomaliesOf(report, AnomalyCode.CYCLE_DETECTED).length, 1);
    });
  });

  it('soporta árboles muy profundos sin desbordar el stack', () => {
    const depth = 50_000;
    const report = analyzeStructure(deepChain(depth));

    assert.equal(report.totalNodes, depth);
    assert.equal(report.maxDepth, depth - 1);
    assert.deepEqual(report.anomalies, []);
  });

  it('no muta la estructura recibida', () => {
    const structure = sampleStructure();
    const snapshot = structuredClone(structure);

    analyzeStructure(structure);

    assert.deepEqual(structure, snapshot);
  });
});
