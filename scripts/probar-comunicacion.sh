#!/usr/bin/env bash
# Comprueba que aula-app habla con aula-db por el nombre del servicio.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  echo "Falta .env. Copie .env.example y cambie las claves." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

BASE="http://127.0.0.1:${APP_PORT}"

echo "== 1. La aplicacion consulta la base =="
curl -fsS "${BASE}/api/salud"
echo

echo "== 2. Host que usa aula-app (la clave no se imprime) =="
docker exec aula-app node -e 'const u=new URL(process.env.DATABASE_URL); if(u.hostname!=="aula-db"){console.error("Se esperaba el servicio aula-db y llego "+u.hostname); process.exit(1)} console.log("hostname="+u.hostname); console.log("puerto="+u.port); console.log("base="+u.pathname.slice(1));'

echo "== 3. Ida: el aprendiz marca una leccion como vista =="
TOKEN="$(curl -fsS -X POST "${BASE}/api/sesion" \
  -H 'Content-Type: application/json' \
  -d '{"correo":"julian.perez@entidad.edu","clave":"aula2026"}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')"
curl -fsS -X POST "${BASE}/api/lecciones/1/completar" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{}'
echo

echo "== 4. Vuelta: la aplicacion lee ese avance =="
curl -fsS "${BASE}/api/cursos/1" -H "Authorization: Bearer ${TOKEN}" \
  | python3 -c 'import sys,json; d=json.load(sys.stdin); vista=[l for m in d["modulos"] for l in m["lecciones"] if l["id"]==1][0]; print(d["titulo"]); print("leccion="+vista["titulo"]); print("completada="+str(vista["completada"]).lower())'

echo "== 5. Vuelta: PostgreSQL tiene la misma fila =="
docker exec aula-db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT u.correo, l.titulo, to_char(lp.completada_en, '\''YYYY-MM-DD HH24:MI'\'') AS completada_en FROM leccion_progreso lp JOIN usuarios u ON u.id = lp.usuario_id JOIN lecciones l ON l.id = lp.leccion_id WHERE l.id = 1;"'
