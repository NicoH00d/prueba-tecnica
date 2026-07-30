### Estado de la entrega
Completé hasta la **Fase 3** en aproximadamente **1 hora y media**.
Las fases 1, 2 y 3 están cerradas: implementación, tests y documentación de
decisiones. **La última fase estable es la Fase 3** — 41 tests en verde con
`npm test`. La Fase 4 quedó sin empezar por tiempo.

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

analyzeStructure(datosCrudos);
// -> {
//      activeLeafPaths: ["Electrónica/Accesorios", ...],
//      totalNodes: 6, activeNodes: 5, inactiveNodes: 1, maxDepth: 2,
//      anomalies: [{ code: "NULL_CHILD", id: null, path: "Electrónica", detail: "..." }]
//    }
```

## Fases completadas

-  **Fase 1** — `getActiveLeafPaths(structure)`
-  **Fase 2** — `findCategoryById(structure, id)`
-  **Fase 3** — `analyzeStructure(structure)`
-  **Fase 4** — No hubo tiempo

## Estructura del proyecto

```
src/
  domain/category.js                 vocabulario del dominio: qué es un path, qué es una hoja, cómo se ordenan
  traversal/pathLink.js              paths perezosos, compartidos por los dos recorridos
  traversal/walkTree.js              recorrido de un árbol válido (fases 1 y 2)
  traversal/walkSafely.js            recorrido de datos no confiables (fase 3)
  validation/anomalies.js            códigos de anomalía y su formato
  validation/inspectNode.js          qué hace inválido a un nodo (puro, sin estado)
  validation/idRegistry.js           detección de ids repetidos (la única validación con estado)
  operations/getActiveLeafPaths.js   regla de negocio de Fase 1
  operations/findCategoryById.js     regla de negocio de Fase 2
  operations/analyzeStructure.js     regla de negocio de Fase 3
  index.js                           API pública
tests/
  fixtures/structures.js
  getActiveLeafPaths.test.js
  findCategoryById.test.js
  analyzeStructure.test.js
  walkTree.test.js
```

La separación es intencional: **recorrido** (`traversal/`) ≠ **validación**
(`validation/`) ≠ **reglas de negocio** (`operations/`) ≠ **vocabulario del
dominio** (`domain/`). La Fase 3 agregó `validation/` y un segundo recorrido sin
tocar una línea de la lógica de las fases 1 y 2.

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

**Dos recorridos, no uno.** `walkTree` recorre un árbol de `Category` válido;
`walkSafely` recorre datos crudos que pueden ni siquiera ser un árbol. Unificarlos
haría que las fases 1, 2 y 4 paguen en cada nodo el rastreo de ciclos y las
comprobaciones defensivas que su contrato de entrada ya garantiza. Lo que sí es
común —los paths perezosos— vive en `traversal/pathLink.js` y lo usan los dos.

**La validación dice _qué_ está mal; el recorrido dice _dónde_.** `inspectNode`
es pura y sin estado: recibe un valor y devuelve anomalías parciales
(`code` + `detail`). El `id` y el `path` los completa el recorrido, que es el
único que conoce la ubicación. Por eso la única validación con estado
—`DUPLICATE_ID`, que depende de todo lo visto antes— quedó afuera, en
`idRegistry`.

**Normalizar cuando el dato sirve, reportar cuando no.** Un nombre con espacios
de más se recorta en silencio: el dato es bueno, sólo venía sucio. Un nombre
vacío sí se reporta, porque ya no nombra nada. Un `subcategories` inválido
degrada el nodo a hoja y se reporta, pero el nodo se procesa igual. Un `active`
no booleano se asume **inactivo**: ante la duda no se publica una categoría.

**Ciclos: se rastrean los ancestros, no todo lo visto.** Un nodo que reaparece
siendo su propio ancestro es un ciclo y cortarlo es lo que evita el loop
infinito. Un nodo que reaparece en otra rama es sólo un objeto reutilizado:
recorrerlo de nuevo no cuelga nada, y lo que se reporta es `DUPLICATE_ID`, que
es lo que realmente pasa. Como el recorrido es iterativo, "dejar de ser
ancestro" no ocurre solo al volver de una llamada recursiva: se empujan **marcas
de salida** a la pila, que al desapilarse quitan el nodo del conjunto.

**El reporte sale de una sola pasada.** Contar nodos, medir profundidad, juntar
anomalías y armar las rutas activas ocurre en el mismo recorrido. La regla de
Fase 1 —"un ancestro inactivo invalida la rama"— acá no se puede resolver
podando, porque hay que contar los nodos inactivos y reportar las anomalías que
haya dentro de una rama apagada; se resuelve con un stack de booleanos indexado
por profundidad, que funciona porque el recorrido es pre-order.

**Complejidad.**

| Operación | Tiempo | Espacio |
|---|---|---|
| `getActiveLeafPaths` | O(k + m·d + m log m · d) | O(k) + O(m·d) |
| `findCategoryById` | O(k), peor caso O(n) | O(d·b) + O(d) |
| `analyzeStructure` | O(n + a + m log m · d) | O(d) + O(u) + O(a + m·d) |

n = nodos, k = nodos efectivamente visitados, m = hojas activas, d = profundidad,
b = ramificación, a = anomalías, u = ids únicos. El factor `d` aparece donde hay
que materializar o comparar paths. `findCategoryById` corta apenas encuentra la
coincidencia, por eso k y no n.

## Árboles muy profundos

Tres cosas evitan que la profundidad sea un problema:

1. **Ningún recorrido usa recursión.** Ambos manejan una pila explícita en el
   heap, así que la profundidad no consume call stack y no hay
   `RangeError: Maximum call stack size exceeded` — que en Node llega alrededor
   de los ~10.000 niveles. Cada fase tiene un test con una cadena de 50.000.
2. **Ninguna estructura auxiliar crece con la profundidad al cuadrado.** Los
   paths son listas enlazadas persistentes que comparten prefijo y se
   materializan sólo para los nodos que hay que nombrar. El conjunto de
   ancestros y el stack de ramas inactivas son O(profundidad), no O(nodos ·
   profundidad).
3. **Los recorridos son perezosos.** Nunca existe en memoria una lista con todos
   los nodos: se emiten de a uno y el consumidor puede cortar.

**Limitación conocida:** un DAG patológico —el mismo subárbol compartido muchas
veces sin formar ciclo— se recorre una vez por camino, y eso puede crecer
exponencialmente. Es correcto (no son ciclos) pero caro. La mitigación sería un
conjunto global de nodos ya visitados o un presupuesto máximo de nodos; no está
implementado porque el enunciado plantea reutilización de objetos como
**referencias circulares**, que sí quedan cubiertas.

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

Específicos de Fase 3:

- **"Nodo válido procesado" = objeto que se pudo tratar como nodo.** Un nodo con
  nombre vacío o id duplicado **cuenta y además se reporta**: su subárbol es real
  y su información sirve. No cuentan los valores que ni siquiera son nodos
  (`null`, un string, un array) ni la reaparición de un nodo por un ciclo, que ya
  fue contado más arriba.
- **`maxDepth` es 0-based**, igual que el `depth` de Fase 2: una raíz sola da 0.
  Vale `null` si no se pudo procesar ningún nodo, para no confundir "no hay nada"
  con "hay una única raíz".
- **Un nombre inválido no excluye al nodo de las rutas**: el segmento se
  reemplaza por `(sin nombre)`. El reporte es un diagnóstico, no un catálogo
  limpio — ver `Raíz/(sin nombre)` junto a la anomalía `INVALID_NAME` dice
  exactamente dónde está el problema; esconderlo lo haría más difícil de
  encontrar.
- **Se agregó el código `INVALID_ACTIVE`**, que no está en la lista del
  enunciado. El enunciado dice "algunos códigos esperables", y un `active`
  ausente o no booleano es un caso real de integración externa que silenciar
  sería peor que reportar.
- **`INVALID_SUBCATEGORIES` cubre tanto el campo ausente como el inválido**; los
  distingue el `detail`. Un `id` válido es un **entero**: se descartan strings
  numéricos a propósito, porque `findCategoryById` compara de forma estricta y
  aceptar `"5"` daría un nodo que el reporte cuenta pero la búsqueda nunca
  encuentra.
- **Las anomalías son datos, no excepciones.** El enunciado pide reportar sin
  romper el procesamiento, así que ninguna interrumpe el recorrido. Los errores
  que sí deben cortar una operación son otra cosa y aparecen en Fase 4.
