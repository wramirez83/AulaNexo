# Historial de cambios

El versionado de AulaNexo sigue el versionado semántico (SemVer). Cada versión de abajo tiene una etiqueta del mismo nombre en GitHub. La entrega 2 no tiene etiqueta en este repositorio: el producto no cambió; el ensayo fue el inventario, en otro directorio.

## [1.2.0] - 2026-12-06

### Añadido

- Entrega 3. GitHub Actions, en `.github/workflows/ci.yml`, construye las dos imágenes y prueba el diálogo en cada push a `main` y en cada pull request.
- El workflow `.github/workflows/registro.yml` repite esa prueba y, si queda en verde, publica `aula-nexo-db` y `aula-nexo-app` en GitHub Container Registry.
- Jenkins sondea GitHub, inyecta las credenciales `aula-db` y `aula-jwt`, y corta el build si los contenedores no se hablan.

### Corregido

- El commit `1be0ff9` apuntó el ensayo al nombre `aula-roto`. La ejecución [47606777974](https://github.com/wramirez83/AulaNexo/actions/runs/47606777974) y el build #3 de Jenkins terminaron en rojo, con el mensaje «Se esperaba el servicio aula-db y llego aula-roto». Esta versión restituye `aula-db`. La publicación no salió en ese build.

## [1.1.0] - 2026-11-04

### Añadido

- GitHub Actions construye `aula-nexo-db` y `aula-nexo-app` en cada push. Todavía no prueba que los contenedores se hablen.

## [1.0.0] - 2026-11-04

### Añadido

- Entrega 1. `aula-app` y `aula-db` quedan en dos contenedores y se hablan por el nombre `aula-db`, dentro de la red `aula_net`.

## [0.1.0] - 2026-11-04

### Añadido

- Nace el LMS: la API, el aula y el esquema de PostgreSQL.

[1.2.0]: https://github.com/wramirez83/AulaNexo/releases/tag/v1.2.0
[1.1.0]: https://github.com/wramirez83/AulaNexo/releases/tag/v1.1.0
[1.0.0]: https://github.com/wramirez83/AulaNexo/releases/tag/v1.0.0
[0.1.0]: https://github.com/wramirez83/AulaNexo/releases/tag/v0.1.0
