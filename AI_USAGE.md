# Uso de IA


Claude Code, como asistente dentro del editor.

## Para qué la usé

**1. Definir la estructura del repositorio.**
El layout de carpetas y la separación en capas, los definí con ayuda de la IA, 
a partir del requisito del enunciado de separar validación, recorrido y reglas
de negocio. 
También el scaffolding inicial: `package.json`, uso del test runner nativo de 
Node en vez de sumar dependencias.

**2. Los tests.**
La suite (`tests/`) la escribí con ayuda de IA, principalmente por 
falta de tiempo. LA IA me ayudo con los fixtures y los casos borde: raíz inactiva, 
raíz que es hoja, nodo activo cuyos hijos están todos inactivos, bosque de varias
raíces, no-mutación de la entrada y la cadena de 50.000 niveles. Revisé que 
cada caso efectivamente cubriera una regla del enunciado y no fuera relleno.

**3. El ordenamiento con `Intl.Collator('es')`.**
Yo había resuelto el orden alfabético con `Array.prototype.sort()` sin
comparador. La IA señaló que eso ordena por code point de UTF-16 y no por orden
alfabético del castellano: `"Ñandú"` queda después de `"Zapatos"`, y `"Árboles"`
también. La solución con `Intl.Collator('es')` y el test que la cubre salieron
de ahí.