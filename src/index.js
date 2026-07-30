/**
 * API pública de la capa de dominio.
 *
 * Todo lo que se consuma desde afuera (un controller HTTP, un job, otro módulo)
 * debería importarse desde acá; el resto de `src/` es detalle interno.
 */

export { getActiveLeafPaths } from './operations/getActiveLeafPaths.js';
export { findCategoryById } from './operations/findCategoryById.js';
export { analyzeStructure } from './operations/analyzeStructure.js';

export { AnomalyCode } from './validation/anomalies.js';

export { PATH_SEPARATOR, UNNAMED_SEGMENT, formatPath, isLeaf } from './domain/category.js';
export { walkTree } from './traversal/walkTree.js';
export { walkSafely } from './traversal/walkSafely.js';
