# Category Tree

Capa de dominio para analizar, consultar y modificar estructuras jerárquicas de
categorías.

## Ejecución

Requiere **Node.js >= 22.6** (se usa el test runner nativo y su soporte de globs).
No hay dependencias que instalar.

```bash
npm test          # corre toda la suite
npm run test:watch
```

Uso:

```js
import { getActiveLeafPaths } from './src/index.js';

getActiveLeafPaths(structure);
// -> ["Electrónica/Accesorios", "Electrónica/Celulares", "Electrónica/Computadoras/Laptops"]

findCategoryById(structure, 5);
// -> { node: {...}, path: "Electrónica/Computadoras/Laptops", depth: 2, parentId: 2, isLeaf: true }

findCategoryById(structure, 999);
// -> null
```

## Estructura del proyecto

```
src/
  domain/category.js                 vocabulario del dominio: qué es un path, qué es una hoja, cómo se ordenan
  traversal/walkTree.js              recorrido genérico (la única pieza que sabe navegar la estructura)
  operations/getActiveLeafPaths.js   regla de negocio de Fase 1
  operations/findCategoryById.js     regla de negocio de Fase 2
  index.js                           API pública
tests/
  fixtures/structures.js
  getActiveLeafPaths.test.js
  findCategoryById.test.js
  walkTree.test.js
```

La separación es intencional: **recorrido** (`traversal/`) ≠ **reglas de negocio**
(`operations/`) ≠ **vocabulario del dominio** (`domain/`). Las fases siguientes
agregan operaciones nuevas sobre el mismo recorrido, y la validación que pide la
Fase 3 entra como una capa propia sin tocar lo anterior.

## Decisiones principales

**Recorrido iterativo, no recursivo.** `walkTree` usa una pila explícita. Un DFS
recursivo revienta con `RangeError: Maximum call stack size exceeded` alrededor
de los ~10.000 niveles, y el enunciado anticipa "estructuras grandes, con mucha
profundidad". Hay un test con una cadena de 50.000 niveles.

**El recorrido es un generador.** El consumidor decide qué hacer con cada visita
y puede cortar antes de tiempo sin materializar la lista completa de nodos —
algo que la búsqueda por ID de Fase 2 aprovecha directamente.

**Los paths se calculan bajo demanda.** Cada visita guarda su path como una
lista enlazada persistente hacia la raíz: agregar un nivel es O(1) y los
hermanos comparten el prefijo. Materializar el path como array o string cuesta
O(profundidad), pero sólo se paga para los nodos que el consumidor efectivamente
nombra. La alternativa obvia — copiar el path del padre en cada nodo — es
O(profundidad) por nodo, o sea **O(n²) en un árbol con forma de cadena**: para
la cadena de 50.000 niveles del test eso son ~1.250 millones de copias, contra
los ~30 ms que tarda hoy.

**La poda de ramas inactivas ocurre en el recorrido, no en un filtro posterior.**
`getActiveLeafPaths` le pasa a `walkTree` un `descend` que no baja por nodos
inactivos. Así la regla "un ancestro inactivo invalida toda la rama" queda
expresada en un solo lugar, y no se recorren subárboles cuyo resultado ya se
sabe descartado.

**Orden alfabético con `Intl.Collator('es')`, no con `<`.** El orden de code
points de UTF-16 no es el orden alfabético del castellano: `"Ñandú"` quedaría
después de `"Zapatos"`, y `"Árboles"` también. Hay un test que cubre ese caso.

**`findCategoryById` devuelve `null` si el ID no existe.** El enunciado deja
abierto el comportamiento; elegí `null` por la misma semántica que
`Array.prototype.find` o `Map.get`: no encontrar un ID es un resultado esperado
de una búsqueda, no una condición excepcional. Lanzar obligaría a envolver en
`try/catch` incluso cuando la pregunta que se quiere responder es justamente
"¿existe?". Las reglas de negocio que sí necesitan tratar la ausencia como error
—Fase 4, "no se puede mover a un padre inexistente"— chequean el `null` y lanzan
su propio error de dominio, que es donde esa decisión corresponde.

**Complejidad.** Fase 1: tiempo O(k + m·d + m log m · d), donde k = nodos
visitados (sólo los de ramas activas), m = hojas activas, d = profundidad. El
factor `d` viene de materializar y comparar paths. Espacio O(k) para los
eslabones de path vivos, más O(m·d) para el resultado. Fase 2: tiempo O(k) hasta
la coincidencia —el recorrido corta apenas la encuentra—, O(n) en el peor caso
de ID inexistente; espacio O(d·b) para la pila más O(d) para el path devuelto.

## Supuestos

- **Fase 1 y 2 asumen datos válidos**, como habilita el enunciado:
  `subcategories` es siempre un array, no hay nodos `null` ni ciclos. Por eso
  todavía no hay capa de validación; entra en Fase 3.
- **Hoja = sin subcategorías.** Un nodo activo con hijos no aparece en el
  resultado aunque todos sus hijos estén inactivos: sigue sin ser hoja.
- **Una raíz activa y sin hijos es una hoja válida**, y su path es su propio
  nombre.
- **Se acepta también un array de raíces** (bosque), además de un único nodo. Es
  gratis dado que el recorrido normaliza la entrada, y es habitual que una
  integración externa entregue varias raíces.
- **El orden se aplica sobre el path completo ya formateado**, que es
  literalmente lo que pide el enunciado ("las rutas deben devolverse ordenadas
  alfabéticamente"), y no segmento por segmento.
- **Las operaciones no mutan la entrada.**
- **Buscar por ID no filtra por `active`**: el enunciado no lo pide en Fase 2, y
  es una consulta estructural — quien consulta decide qué hacer con un nodo
  inactivo. `findCategoryById` sí devuelve la **referencia real** al nodo (no una
  copia), porque la Fase 4 necesita identidad para ubicarlo dentro del árbol.
- **La comparación de ID es estricta**: `"5"` no encuentra al nodo `5`. Evita
  falsos positivos con datos de integraciones externas.
- **Con IDs duplicados gana la primera coincidencia en pre-order.** En Fase 2 la
  estructura se asume válida (IDs únicos); el criterio existe para que el
  resultado sea determinista igual. Fase 3 los reporta como `DUPLICATE_ID`.
