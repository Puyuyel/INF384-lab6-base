# Implementation Plan: Consulta de cursos habilitados

## Overview

Implementación del endpoint `POST /habilitados` con enfoque TDD: primero los tests de validación de entrada (criterios 2.1 a 2.7), luego la implementación; después el cálculo puro en un servicio, la ruta que lo expone, el middleware de errores genérico, y por último los gates del pipeline (cobertura, SCA, secretos y el gate SAST opcional). No se corrige lodash ni `config/ejemplo.env` (el usuario lo hará a mano) y no se agregan dependencias nuevas (no fast-check).

## Tasks

- [x] 1. Validación de entrada y límites (TDD)
  - [x] 1.1 Escribir tests de validación (criterios 2.1 a 2.7) en `tests/habilitados.test.js`
    - 2.1: cuerpo `{}` y cuerpo sin campo `aprobados` → 400 con `{ "error": ... }`
    - 2.2: `aprobados` como string, número y `null` → 400
    - 2.3: elementos no string (`[1, "1INF25"]`, `[null]`, `[{}]`) → 400
    - 2.4: `["1inf25"]` y `["1INF30<script>"]` → 400, campo `error` sin el carácter `<`
    - 2.5: 101 y 150 códigos válidos → 400 en menos de 1000 ms (medir duración de la petición)
    - 2.6: cuerpo mayor a 10 kb → 413 con `{ "error": ... }` sin stack trace
    - 2.7: `Content-Type: application/json` con cuerpo `"{no json"` → 400
    - Verificar con `npx jest tests/habilitados.test.js` que fallan en rojo (hecho: 13/14 en rojo; 2.7 ya respondía 400 por el parser)
    - _Requisitos: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_
  - [x] 1.2 Configurar límite de cuerpo, parseo y middleware de errores en `src/app.js`
    - Registrar `express.json({ limit: '10kb' })` como parser de cuerpos
    - Añadir, **inmediatamente después de registrar las rutas**, el middleware de errores genérico de cuatro parámetros `(err, req, res, next)`:
      - `err.type === 'entity.too.large'` → 413 `{ "error": "cuerpo demasiado grande" }`
      - `err.type === 'entity.parse.failed'` → 400 `{ "error": "cuerpo JSON inválido" }`
      - cualquier otro error → 500 `{ "error": "error interno" }` sin exponer `err.message` ni stack trace
    - _Requisitos: 2.6, 2.7, 3.1, 3.2_
  - [x] 1.3 Crear `src/routes/habilitados.js` con la validación del cuerpo
    - Validar presencia de `aprobados`, que sea arreglo, que cada elemento sea string que cumpla `^[0-9A-Z]{6}$` y que haya como máximo 100 elementos; responder 400 con `{ "error": "<mensaje>" }` según la tabla de errores del diseño
    - Delegar el cálculo en `src/services/habilitados.js` (creado en la tarea 2; en este paso puede responder 501/`[]` temporal hasta implementarlo)
    - Montar el router en `/habilitados` en `src/app.js`
    - _Requisitos: 2.1, 2.2, 2.3, 2.4, 2.5_
  - [x] 1.4 Verificar en verde
    - Ejecutar `npm test` y confirmar que los tests de 1.1 pasan
    - _Requisitos: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

- [x] 2. Cálculo de habilitados y ruta `POST /habilitados`
  - [x] 2.1 Escribir tests del cálculo y del contrato del endpoint en `tests/habilitados.test.js`
    - 1.2: `["1INF25","1INF27","1INF49"]` → 200 con exactamente 27 cursos, incluyendo `1INF29`, `1INF30`, `1INF31`, `1INF32`
    - 1.3: `aprobados: []` → 200 con 26 cursos, todos con `prerequisites: []`
    - 1.4: todos los códigos del catálogo como aprobados → 200 con `[]`
    - 1.5: agregar `"ZZZ999"` a los aprobados del ejemplo produce la misma respuesta (misma longitud, mismos ids en el mismo orden)
    - 1.6: cada objeto de la respuesta del ejemplo 1.2 tiene exactamente las claves `id`, `name`, `credits`, `cycle`, `type`, `prerequisites`
    - 1.1 (orden): ningún curso devuelto está en `aprobados`, todos los `prerequisites` de cada curso devuelto están en `aprobados`, orden por ciclo ascendente con `null` al final y por `id` ascendente dentro de cada grupo
    - Método no POST a `/habilitados` → 404
    - _Requisitos: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
  - [x] 2.2 Implementar `src/services/habilitados.js`
    - Función pura `calcularHabilitados(aprobados)`: `new Set(aprobados)` para deduplicar, obtener el catálogo solo con `repositorio.listar()`, filtrar con `!aprobados.has(curso.id) && curso.prerequisites.every(p => aprobados.has(p))`, ordenar por ciclo ascendente con `cycle: null` al final y luego por `id` ascendente; devolver objetos con las seis claves del contrato
    - No acceder a `data/cursos.json` de forma directa
    - _Requisitos: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
  - [x] 2.3 Completar la ruta `POST /habilitados`
    - Llamar a `calcularHabilitados` desde `src/routes/habilitados.js` y responder 200 con el arreglo ordenado
    - _Requisitos: 1.1, 1.6_
  - [x] 2.4 Verificar en verde
    - Ejecutar `npm test` y confirmar que todos los tests de las tareas 1 y 2 pasan
    - _Requisitos: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

- [x] 3. Middleware de errores genérico sin stack trace
  - [x] 3.1 Escribir tests de errores no controlados en `tests/habilitados.test.js`
    - 3.1: `jest.spyOn(repositorio, 'listar').mockImplementation(() => { throw new Error('falla') })` en una petición a `POST /habilitados` → 500 con exactamente `{ "error": "error interno" }`; restaurar el mock con `mockRestore()` al final del test
    - 3.2: en las respuestas de 2.4, 2.6, 2.7 y 3.1, el cuerpo serializado no contiene la secuencia `"at "` ni rutas de archivo del sistema (p. ej. `src/`, `src\`, `t:\`)
    - _Requisitos: 3.1, 3.2_
  - [x] 3.2 Verificar en verde
    - Ejecutar `npm test` y confirmar que toda la suite pasa
    - _Requisitos: 3.1, 3.2_

- [ ] 4. Gate de cobertura
  - [ ] 4.1 Añadir `coverageThreshold` a `jest.config.js`
    - `coverageThreshold: { global: { lines: 80 } }` manteniendo el `collectCoverageFrom` existente
    - _Requisito: 4.1_
  - [ ] 4.2 Ejecutar cobertura y completar pruebas si falta
    - Ejecutar `npm test -- --coverage`; si la cobertura de líneas es menor a 80 %, añadir tests para los caminos no cubiertos hasta alcanzar el umbral
    - _Requisito: 4.1_
  - [ ] 4.3 Ejecutar cobertura en el pipeline
    - Modificar el paso de pruebas en `.github/workflows/ci.yml` a `npm test -- --coverage` para que Jest falle solo si el umbral no se cumple
    - _Requisito: 4.1_

- [ ] 5. Gate de SCA
  - [ ] 5.1 Añadir job separado `audit` al workflow
    - Crear un job independiente `audit` en `.github/workflows/ci.yml` que se ejecute en `pull_request` y `push` a `main`; el job corre `npm ci` seguido de `npm audit --audit-level=high` (sin `continue-on-error`), bloqueante ante vulnerabilidades `high` o `critical`
    - Al ser un job separado, su fallo no oculta el resultado de los jobs de tests ni de los otros gates
    - _Requisito: 5.1_

- [ ] 6. Gate de secretos
  - [ ] 6.1 Añadir job separado `secrets` al workflow
    - Crear un job independiente `secrets` en `.github/workflows/ci.yml` con:
      - `actions/checkout` con `fetch-depth: 0` (necesario para escanear todo el historial)
      - `uses: gitleaks/gitleaks-action@v2` con `env: GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}`
    - Bloqueante ante cualquier hallazgo según las reglas por defecto; al ser un job separado no oculta los resultados de los otros jobs
    - _Requisito: 6.1_

- [ ] 7. Gate SAST opcional (CodeQL, solo avisa)
  - [ ] 7.1 Añadir job separado `codeql` al workflow
    - Crear un job independiente `codeql` con `continue-on-error: true` en `.github/workflows/ci.yml` para análisis CodeQL de JavaScript con el query suite `security-extended`; publicar hallazgos en la pestaña Security sin bloquear el pipeline
    - Al ser un job separado con `continue-on-error: true`, los hallazgos SAST solo avisan sin bloquear otros jobs
    - _Requisito: ninguno (extra opcional según diseño)_

- [ ] 8. Checkpoint final
  - Ejecutar `npm test -- --coverage` y confirmar que toda la suite pasa con cobertura ≥ 80 %; verificar que el YAML de `.github/workflows/ci.yml` es válido; preguntar al usuario si surgen dudas.
  - _Requisitos: 4.1, 5.1, 6.1_

## Notes

- No se incluye ninguna tarea sobre lodash ni `config/ejemplo.env`: el usuario corregirá eso a mano.
- No se agregan dependencias nuevas (no fast-check ni otras); el diseño no define una sección de propiedades de corrección, por lo que no hay tareas de property-based testing.
- Cada sub-tarea de verificación usa `npm test` / `npx jest` (Jest ejecuta una vez y termina por defecto; nunca se usa modo watch).
- Los tests usan supertest contra el `app` exportado, sin levantar servidor.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4"] },
    { "id": 3, "tasks": ["2.1"] },
    { "id": 4, "tasks": ["2.2", "2.3"] },
    { "id": 5, "tasks": ["2.4"] },
    { "id": 6, "tasks": ["3.1"] },
    { "id": 7, "tasks": ["3.2"] },
    { "id": 8, "tasks": ["4.1"] },
    { "id": 9, "tasks": ["4.2"] },
    { "id": 10, "tasks": ["4.3", "5.1", "6.1"] },
    { "id": 11, "tasks": ["7.1"] },
    { "id": 12, "tasks": ["8"] }
  ]
}
```
