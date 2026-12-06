# Historial de cambios

El versionado de AulaNexo sigue el versionado semántico (SemVer). Cada versión de abajo tiene una etiqueta del mismo nombre en GitHub. La entrega 2 no tiene etiqueta en este repositorio: el producto no cambió; el ensayo fue el inventario, en otro directorio.

## [1.1.0] - 2026-11-04

### Añadido

- GitHub Actions construye `aula-nexo-db` y `aula-nexo-app` en cada push. Todavía no prueba que los contenedores se hablen.

## [1.0.0] - 2026-11-04

### Añadido

- Entrega 1. `aula-app` y `aula-db` quedan en dos contenedores y se hablan por el nombre `aula-db`, dentro de la red `aula_net`.

## [0.1.0] - 2026-11-04

### Añadido

- Nace el LMS: la API, el aula y el esquema de PostgreSQL.

[1.1.0]: https://github.com/wramirez83/AulaNexo/releases/tag/v1.1.0
[1.0.0]: https://github.com/wramirez83/AulaNexo/releases/tag/v1.0.0
[0.1.0]: https://github.com/wramirez83/AulaNexo/releases/tag/v0.1.0
