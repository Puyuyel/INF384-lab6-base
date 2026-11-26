# Diseño: Consulta de cursos habilitados

## Overview

> **Visión general**

Endpoint `POST /habilitados` que recibe el arreglo `aprobados` (códigos de 6 caracteres) y devuelve los cursos que el alumno puede matricular: aquellos cuyo `id` no está en `aprobados` y cuyos prerrequisitos están todos en `aprobados`. La lógica de cálculo es una función pura que consume exclusivamente `src/data/repositorio.js`; ninguna ruta lee `data/cursos.json` de forma directa.

## Architecture

> **Arquitectura**

```mermaid
flowchart LR
    A[Cliente] -->|POST /habilitados| B[express.json limit 10kb]
    B -->|ParseError 400 / 413| E[Middleware de errores]
    B --> C[routes/habilitados.js]
    C -->|validación| V{aprobados válido?}
    V -->|no| E
    V -->|sí| S[services/habilitados.js]
    S --> R[data/repositorio.js]
    R --> D[data/cursos.json]
    S -->|Set de códigos + catálogo| C
    C -->|200| A
    E -->|400 / 413 / 500| A
```

La validación ocurre en la ruta antes de cualquier cómputo; el cálculo es puro y testeable sin HTTP. El middleware de errores genérico, al final de la cadena en `src/app.js`, traduce cualquier excepción a `500 { "error": "error interno" }` sin filtrar información interna.

## Components and Interfaces

> **Componentes e interfaces**

| Componente | Responsabilidad |
| --- | --- |
| `src/routes/habilitados.js` | Define `POST /habilitados`. Valida el cuerpo (presencia de `aprobados`, tipo arreglo, elementos string, patrón `^[0-9A-Z]{6}$`, máximo 100 elementos), deduplica, delega el cálculo y construye la respuesta ordenada. Responde 400/413 ante entrada inválida. |
| `src/services/habilitados.js` | Lógica pura de cálculo: `calcularHabilitados(aprobados)` usa `repositorio.listar()` como único origen de datos y el `Set` de aprobados para filtrar y ordenar. No accede a `data/cursos.json`. |
| `src/data/repositorio.js` | Existente y sin cambios: `listar()`, `listarPorCiclo(ciclo)`, `obtener(codigo)`. Única vía de acceso al catálogo. |
| `src/app.js` | Monta el router en `/habilitados`, configura `express.json({ limit: '10kb' })` y registra el middleware de manejo de errores genérico al final de la cadena. |

### Interfaz de `src/services/habilitados.js`

```js
// Recibe un Set (o arreglo) de códigos aprobados ya validados y deduplicados.
// Devuelve el arreglo de cursos habilitados, ordenados por ciclo (null al final)
// y luego por id.
function calcularHabilitados(aprobados) // → CursoHabilitado[]
```

### Contrato del endpoint

`POST /habilitados` con cuerpo `{ "aprobados": ["1INF25", "1INF27", "1INF49"] }` → `200` con un arreglo de cursos habilitados:

```json
[
  {
    "id": "1GES92",
    "name": "Taller de Habilidades Interpersonales",
    "credits": 1.0,
    "cycle": 5,
    "type": "obligatorio",
    "prerequisites": []
  },
  {
    "id": "1INF29",
    "name": "Sistemas Operativos",
    "credits": 2.5,
    "cycle": 6,
    "type": "obligatorio",
    "prerequisites": ["1INF25"]
  }
]
```

El orden es ciclo ascendente, `cycle: null` (electivos) al final, y dentro de cada grupo por `id` ascendente.

## Decisiones del endpoint

| Caso | Decisión | Razón |
| --- | --- | --- |
| Lista vacía `[]` | `200` con los cursos sin requisitos (26 en la malla actual) | Es una entrada válida: alumno sin cursos aprobados aún puede matricular los cursos sin prerrequisitos. |
| Códigos duplicados | Se aceptan y se deduplican antes del cálculo | Los duplicados no cambian el resultado; tratar el conjunto como `Set` es lo natural. |
| Código con formato válido pero inexistente en la malla | Se ignora (no afecta el resultado) | Puede ser un curso de Estudios Generales, fuera del alcance de la malla. |
| Minúsculas (`"1inf25"`) | `400`, sin normalizar | El formato de la malla es en mayúsculas; normalizar en silencio escondería errores del cliente. |
| Más de 100 elementos en `aprobados` | `400` | La malla tiene 87 cursos; ningún alumno legítimo necesita más. |
| Cuerpo no JSON o sin campo `aprobados` | `400 { "error": ... }` | El parser de Express y la validación de forma del cuerpo cubren ambos casos. |
| Electivos (`cycle: null`) | Se incluyen si cumplen requisitos | El cálculo no distingue tipo de curso; un electivo habilitado es matriculable. |
| Forma de la respuesta | `200` con arreglo de `{ id, name, credits, cycle, type, prerequisites }` (prerrequisitos como arreglo de códigos, p. ej. `["1INF25"]`), ordenado por ciclo (null al final) y luego por id | Orden determinista y auditable; se incluye `prerequisites` como arreglo de códigos para satisfacer el criterio 1.6. |
| Método distinto de POST | Comportamiento por defecto de Express (404) | No se define handler para otros métodos; la política general de la API es no anunciar rutas inexistentes. |

## Data Models

> **Modelos de datos**

**Entrada** (cuerpo de `POST /habilitados`):

```ts
{ aprobados: string[] } // 0..100 elementos, cada uno /^[0-9A-Z]{6}$/
```

**Curso del catálogo** (`data/cursos.json`, sin cambios):

```ts
{
  id: string,          // ^[0-9A-Z]{6}$
  name: string,
  credits: number,
  cycle: number | null, // 5..10 para obligatorios, null para electivos
  type: 'obligatorio' | 'electivo',
  prerequisites: string[] // códigos de cursos del catálogo
}
```

**CursoHabilitado** (elemento de la respuesta):

```ts
{
  id: string,
  name: string,
  credits: number,
  cycle: number | null,
  type: string,
  prerequisites: string[]
}
```

La deduplicación se hace con `new Set(aprobados)`; el filtro es `!aprobados.has(curso.id) && curso.prerequisites.every(p => aprobados.has(p))`.

## Error Handling

> **Manejo de errores**

| Caso | Respuesta |
| --- | --- |
| Sin campo `aprobados` | `400 { "error": "el campo aprobados es requerido" }` |
| `aprobados` no es arreglo | `400 { "error": "aprobados debe ser un arreglo de códigos" }` |
| Elemento no string | `400 { "error": "cada elemento de aprobados debe ser un string" }` |
| Elemento no cumple `^[0-9A-Z]{6}$` | `400 { "error": "código inválido: debe tener 6 caracteres alfanuméricos en mayúsculas" }` |
| Más de 100 elementos | `400 { "error": "aprobados admite como máximo 100 elementos" }` |
| Cuerpo > 10 kb | `413 { "error": "cuerpo demasiado grande" }` (detectado por `express.json({ limit: '10kb' })`) |
| JSON malformado | `400 { "error": "cuerpo JSON inválido" }` (error de parseo de Express capturado por el middleware de errores) |
| Error no controlado | `500 { "error": "error interno" }`, sin stack, sin `"at "`, sin rutas |

El middleware de errores en `src/app.js` inspecciona `err.type === 'entity.too.large'` (413) y `err.type === 'entity.parse.failed'` (400) de `body-parser`, y en cualquier otro caso responde `500` con el mensaje fijo `"error interno"`, sin distinction por entorno: el cuerpo nunca expone `err.message` de errores no controlados. El límite de 10 kb garantiza que la validación de más de 100 elementos sea rechazada en tiempo constante, muy por debajo de 1000 ms.

## Quality y security gates

Todos los gates corren tanto en `pull_request` como en `push` a `main`. La mayoría bloquean el pipeline ante hallazgos; el gate SAST solo avisa y publica los resultados en la pestaña Security del repositorio.

| Gate | Umbral | Bloquea / avisa | Etapa | Razón |
| --- | --- | --- | --- | --- |
| SCA (`npm audit --audit-level=high`) | Vulnerabilidad `high` o `critical` | Bloquea | PR y push | `high`/`critical` implican explotabilidad real; `moderate` solo avisa porque el servicio no expone esos vectores (dependencias de runtime mínimas) y bloquear por todo retrasaría entregas sin ganancia de riesgo. |
| Secretos (Gitleaks) | Cualquier hallazgo según reglas por defecto | Bloquea | PR y push, con `fetch-depth: 0` | Cualquier secreto comprometido obliga rotación; el escaneo de todo el historial detecta también lo introducido en commits antiguos, no solo el diff del PR. |
| Cobertura (Jest `coverageThreshold`) | `lines: 80 %` | Bloquea | PR y push | `coverageThreshold` hace fallar a Jest mismo, sin umbrales externos; 80 % es alcanzable con la lógica pura + supertest y protege contra regresiones sin cubrir. |
| SAST (CodeQL, JavaScript/TypeScript) | Cualquier hallazgo del query suite `security-extended` | Avisa | PR y push | La action de CodeQL publica los hallazgos en la pestaña Security del repositorio y no falla el job por sí sola; además puede dar falsos positivos que requieren revisión humana antes de decidir si bloquear. |

## Testing Strategy

> **Estrategia de pruebas**

Todos los tests van en `tests/habilitados.test.js` con supertest contra el `app` exportado (sin levantar servidor), uno por criterio de aceptación. No se agregan dependencias nuevas: solo las existentes del proyecto.

| Criterio | Test |
| --- | --- |
| 1.1 | `POST /habilitados` con un conjunto representativo de aprobados (incluye el ejemplo `["1INF25","1INF27","1INF49"]`): se verifica que ningún curso de la respuesta está en `aprobados`, que todos los `prerequisites` de cada curso devuelto están en `aprobados`, y que el orden es por ciclo ascendente con `null` al final y, dentro de cada grupo, por `id` ascendente. |
| 1.2 | `POST /habilitados` con `["1INF25","1INF27","1INF49"]` → 200 con exactamente 27 cursos, incluyendo `1INF29`, `1INF30`, `1INF31`, `1INF32`. |
| 1.3 | `aprobados: []` → 200 con 26 cursos, todos con `prerequisites: []`. |
| 1.4 | Todos los códigos del catálogo como aprobados → 200 con `[]`. |
| 1.5 | El resultado de `["1INF25","1INF27","1INF49","ZZZ999"]` es idéntico (misma longitud, mismos ids en el mismo orden) al resultado de `["1INF25","1INF27","1INF49"]`. |
| 1.6 | Cada objeto de la respuesta del ejemplo 1.2 tiene exactamente las claves `id`, `name`, `credits`, `cycle`, `type`, `prerequisites` (ni más, ni menos). |
| 2.1 | Cuerpo `{}` y cuerpo sin `aprobados` → 400 con `{ "error": ... }`. |
| 2.2 | `aprobados: "1INF25"`, `5`, `null` → 400. |
| 2.3 | `aprobados: [1, "1INF25"]`, `[null]`, `[{}]` → 400. |
| 2.4 | `aprobados: ["1inf25"]` y `["1INF30<script>"]` → 400 y el valor del campo `error` no contiene el carácter `<`. |
| 2.5 | 101 y 150 códigos válidos → 400 en menos de 1000 ms (se mide la duración de la petición). |
| 2.6 | Cuerpo mayor a 10 kb → 413 con `{ "error": ... }` y sin stack. |
| 2.7 | `Content-Type: application/json` con cuerpo `"{no json"` → 400 con `{ "error": ... }`. |
| 3.1 | `jest.spyOn(repositorio, 'listar').mockImplementation(() => { throw new Error('falla') })` → 500 con exactamente `{ "error": "error interno" }`; tras el test se restaura el mock con `mockRestore()`. |
| 3.2 | En las respuestas de los casos 2.4, 2.6, 2.7 y 3.1, el cuerpo serializado no contiene la secuencia `"at "` ni rutas de archivo del sistema (p. ej. `src/`, `src\`, `t:\`). |
| 4.1 | `jest.config.js` con `coverageThreshold: { global: { lines: 80 } }` y `npm test -- --coverage` local; CI corre con cobertura. |
| 5.1 | El workflow contiene el paso `npm audit --audit-level=high` (sin `continue-on-error`). |
| 6.1 | El workflow contiene el paso de Gitleaks con `fetch-depth: 0`. |

Cobertura: los tests de ejemplo fijan resultados exactos (27, 26, `[]`), los casos HTTP concretos (400/413/500) y la higiene de los mensajes de error; el 80 % de cobertura global se verifica con `coverageThreshold` de Jest.
