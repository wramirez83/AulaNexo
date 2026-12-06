# AulaNexo

LMS de una entidad de formación. La aplicación y PostgreSQL corren en dos contenedores y se hablan por el nombre del servicio `aula-db`, dentro de la red `aula_net`.

## Estructura

```text
app/Dockerfile          Imagen de la aplicación (frontend y API)
frontend/               React
backend/                API en Node.js y Express
db/Dockerfile           Imagen de PostgreSQL 16.11
db/init.sql             Esquema y datos de laboratorio
docker-compose.yml      Orquestación de los dos servicios
scripts/                Prueba de comunicación entre contenedores
.github/workflows/ci.yml  Prueba en cada push y publicación en GHCR
.circleci/config.yml    La misma prueba en CircleCI
CHANGELOG.md            Versiones semánticas de las tres entregas
```

## Levantar los contenedores

Hace falta Docker Compose v2. El archivo de ejemplo publica la aplicación en el puerto **8095**. Si ese puerto está ocupado, cambie `APP_PORT` en `.env`.

```bash
cp .env.example .env
```

Edite `.env` y cambie `POSTGRES_PASSWORD` y `JWT_SECRET`. Ese archivo no se sube al repositorio.

```bash
docker compose up --build -d
docker compose ps
```

La aplicación queda en `http://localhost:8095`.

Para detenerla:

```bash
docker compose down
```

`docker compose down -v` borra también los datos de PostgreSQL.

## Cuentas de laboratorio

La clave de estas cuatro cuentas es `aula2026`. Es un dato semilla del piloto, guardado como hash bcrypt en `db/init.sql`. No es la clave de PostgreSQL ni el secreto de la sesión: esos dos viven solo en `.env`.

| Rol | Correo |
| --- | --- |
| Coordinación | coordinacion@entidad.edu |
| Instructor | marina.lopez@entidad.edu |
| Aprendiz | julian.perez@entidad.edu |
| Aprendiz | sara.gomez@entidad.edu |

## Probar la comunicación

`aula-app` abre PostgreSQL en `aula-db:5432`. No usa `localhost` ni una IP fija. Esta prueba guarda una lección vista y la lee de regreso, primero por la API y después en la base:

```bash
./scripts/probar-comunicacion.sh
```

Una consulta corta, sin escribir nada:

```bash
curl -s http://localhost:8095/api/salud
```

La respuesta trae `"base_de_datos": "conectada"` y el nombre `aula_lms`.

## Integración continua

El mismo criterio corre en tres sitios. Los tres construyen las dos imágenes y prueban el diálogo:

| Motor | Dónde está | Qué exige |
| --- | --- | --- |
| Jenkins | `Jenkinsfile` y `jenkins/` | Sondea GitHub, lee las credenciales `aula-db` y `aula-jwt`, construye las dos imágenes y corre la prueba de comunicación. |
| GitHub Actions | `.github/workflows/ci.yml` | En cada push a `main` y en cada pull request construye las dos imágenes y corre la prueba. |
| Registro de imágenes | `.github/workflows/registro.yml` | Repite la prueba y publica las dos imágenes en GHCR cuando `main` queda en verde. |
| CircleCI | `.circleci/config.yml` | La misma construcción y la misma prueba, definida para un ejecutor propio. |

`.travis.yml`, `codeship-services.yml` y `codeship-steps.yml` quedan como la definición anterior. Travis no tiene una sesión en travis-ci.com y Codeship cerró el 31 de enero de 2026. El segundo flujo que sí corre en la nube es `registro.yml`: prueba el diálogo y publica las dos imágenes. `.circleci/config.yml` deja la misma prueba escrita para CircleCI.

La prueba es `scripts/verificar-comunicacion.sh`. Falla si `aula-app` no usa el nombre `aula-db`, si `/api/salud` no responde `conectada`, o si la lección marcada no queda escrita en PostgreSQL.

## Imágenes

| Servicio | Imagen base | Papel |
| --- | --- | --- |
| `aula-app` | `node:22.22.3-alpine` | Sirve la interfaz y la API. Escucha en el puerto 8080. |
| `aula-db` | `postgres:16.11-alpine` | Guarda cursos, matrículas y certificados. Los datos persisten en el volumen `aula_nexo_datos`. |

Las versiones van fijas en el Dockerfile. No se usa la etiqueta `latest`.
