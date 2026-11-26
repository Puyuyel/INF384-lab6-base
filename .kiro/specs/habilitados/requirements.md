# Requirements Document

## Introduction

Funcionalidad para consultar qué cursos puede matricular un alumno dado el conjunto de cursos que ya aprobó. Un curso está habilitado si todos sus prerrequisitos están dentro del conjunto de aprobados y el curso mismo no ha sido aprobado aún. Un curso sin prerrequisitos siempre está habilitado (si no fue aprobado).

## Glossary

- **Sistema**: API REST implementada en Express que expone los endpoints de consulta de cursos.
- **Repositorio**: Módulo `src/data/repositorio.js` que carga y expone los datos de `data/cursos.json`.
- **Curso**: Objeto con campos `id`, `name`, `credits`, `cycle`, `type` y `prerequisites` definidos en `data/cursos.json`.
- **Aprobados**: Arreglo de códigos de cursos que el alumno ya aprobó, recibido en el cuerpo de la solicitud.
- **Habilitado**: Curso cuyo `id` no está en Aprobados y cuyos todos los `prerequisites` sí están en Aprobados.
- **Código de curso**: Cadena de exactamente 6 caracteres que cumple la expresión regular `^[0-9A-Z]{6}$`.
- **Pipeline**: Flujo de integración continua configurado en `.github/workflows/ci.yml`.

## Requirements

### Requisito 1: Consultar cursos habilitados

**Historia de usuario:**Como alumno, quiero enviar la lista de cursos que aprobé y recibir los cursos que puedo matricular, para planificar mi matrícula del siguiente ciclo.

#### Criterios de aceptación

1.1 CUANDO se realice `POST /habilitados` con un cuerpo `{ "aprobados": [...] }` válido, EL Sistema DEBE responder 200 con un arreglo JSON que contenga únicamente los cursos cuyo `id` no está en `aprobados` y cuyos todos los elementos de `prerequisites` sí están en `aprobados`.

1.2 CUANDO el cuerpo sea `{ "aprobados": ["1INF25","1INF27","1INF49"] }`, EL Sistema DEBE responder con exactamente 27 cursos, incluyendo al menos `1INF29`, `1INF30`, `1INF31` y `1INF32`.

1.3 CUANDO el cuerpo sea `{ "aprobados": [] }`, EL Sistema DEBE responder 200 con los 26 cursos que no tienen prerrequisitos.

1.4 CUANDO se realice `POST /habilitados` con un arreglo `aprobados` que no produce ningún curso habilitado, EL Sistema DEBE responder 200 con un arreglo vacío `[]`.

1.5 CUANDO `aprobados` contenga un código con formato válido que no existe en el Repositorio, EL Sistema DEBE responder 200 con el mismo resultado que sin ese código.

1.6 CUANDO el cuerpo sea `{ "aprobados": ["1INF25","1INF27","1INF49"] }`, CADA objeto del arreglo respuesta DEBE contener los campos `id`, `name`, `credits`, `cycle`, `type` y `prerequisites`.

### Requisito 2: Validación de entrada

**Historia de usuario:**Como alumno, quiero recibir mensajes de error claros cuando envío datos incorrectos, para corregir mi solicitud sin ambigüedad.

#### Criterios de aceptación

2.1 SI el cuerpo de la solicitud no contiene el campo `aprobados`, EL Sistema DEBE responder 400 con un objeto `{ "error": "<mensaje>" }`.

2.2 SI el campo `aprobados` no es un arreglo, EL Sistema DEBE responder 400 con un objeto `{ "error": "<mensaje>" }`.

2.3 SI algún elemento del arreglo `aprobados` no es de tipo `string`, EL Sistema DEBE responder 400 con un objeto `{ "error": "<mensaje>" }`.

2.4 SI algún elemento de `aprobados` no cumple `^[0-9A-Z]{6}$`, EL Sistema DEBE responder 400 con un objeto `{ "error": "<mensaje>" }` cuyo campo `error` no contenga el carácter `<`.

2.5 SI el arreglo `aprobados` tiene más de 100 elementos, EL Sistema DEBE responder 400 con un objeto `{ "error": "<mensaje>" }` en un tiempo menor a 1000 ms desde la recepción de la solicitud.

2.6 SI el cuerpo de la solicitud supera 10 kb, EL Sistema DEBE responder 413 con un objeto `{ "error": "<mensaje>" }` sin stack trace.

2.7 SI el cuerpo de la solicitud no es JSON válido, EL Sistema DEBE responder 400 con un objeto `{ "error": "<mensaje>" }`.

### Requisito 3: Manejo de errores no controlados

**Historia de usuario:**Como operador, quiero que el servicio nunca exponga información interna al cliente, para reducir la superficie de ataque.

#### Criterios de aceptación

3.1 SI ocurre un error no controlado durante el procesamiento de `POST /habilitados`, EL Sistema DEBE responder 500 con exactamente `{ "error": "error interno" }`.

3.2 SI ocurre un error no controlado, EL Sistema DEBE omitir del cuerpo de respuesta todo stack trace, referencias a `"at "` y rutas de archivo del sistema operativo.

### Requisito 4: Cobertura de pruebas

**Historia de usuario:**Como equipo de desarrollo, quiero que el pipeline verifique la cobertura, para mantener la calidad del código a lo largo del tiempo.

#### Criterios de aceptación

4.1 SI la cobertura de líneas medida por Jest es menor al 80 %, EL Pipeline DEBE fallar mediante el mecanismo `coverageThreshold` de la configuración de Jest.

### Requisito 5: Seguridad de dependencias

**Historia de usuario:**Como equipo de desarrollo, quiero que el pipeline detecte vulnerabilidades en las dependencias, para evitar introducir riesgos conocidos.

#### Criterios de aceptación

5.1 SI alguna dependencia del proyecto tiene una vulnerabilidad de nivel `high` o `critical`, EL Pipeline DEBE fallar al ejecutar `npm audit --audit-level=high`.

### Requisito 6: Detección de secretos

**Historia de usuario:**Como equipo de desarrollo, quiero que el pipeline detecte secretos comprometidos en el repositorio, para evitar filtraciones de credenciales.

#### Criterios de aceptación

6.1 SI el repositorio contiene un secreto según las reglas de Gitleaks, EL Pipeline DEBE fallar al ejecutar el paso de escaneo con Gitleaks.
