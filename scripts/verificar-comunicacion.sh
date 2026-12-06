#!/usr/bin/env bash
# Comprueba que los dos contenedores de AulaNexo se hablan por el nombre aula-db.
# No imprime claves. Falla con código distinto de cero si el enlace no se cumple.
set -euo pipefail

: "${POSTGRES_DB:=aula_lms}"
: "${POSTGRES_USER:?Defina POSTGRES_USER}"
: "${POSTGRES_PASSWORD:?Defina POSTGRES_PASSWORD}"
: "${JWT_SECRET:?Defina JWT_SECRET}"
: "${IMAGE_APP:?Defina IMAGE_APP}"
: "${IMAGE_DB:?Defina IMAGE_DB}"
: "${APP_PORT:=18095}"
: "${DB_HOST:=aula-db}"
: "${BASE_URL:=http://127.0.0.1:${APP_PORT}}"

NET="${NET:-aulanexo_ci_net}"
APP="${APP_NAME:-aulanexo-ci-app}"
DB="${DB_NAME:-aulanexo-ci-db}"

cleanup() {
  docker rm -f "$APP" "$DB" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker rm -f "$APP" "$DB" >/dev/null 2>&1 || true
docker network rm "$NET" >/dev/null 2>&1 || true
docker network create "$NET" >/dev/null

echo "== 1. aula-db en la red ${NET}, alias ${DB_HOST} =="
docker run -d --name "$DB" --network "$NET" --network-alias "$DB_HOST" \
  -e POSTGRES_DB="$POSTGRES_DB" \
  -e POSTGRES_USER="$POSTGRES_USER" \
  -e POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
  "$IMAGE_DB" >/dev/null

listo=0
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  if docker exec "$DB" pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; then
    listo=1
    break
  fi
  sleep 2
done
if [[ "$listo" -ne 1 ]]; then
  echo "aula-db no aceptó conexiones." >&2
  exit 1
fi
echo "aula-db acepta conexiones en ${POSTGRES_DB}."

echo "== 2. aula-app apunta al servicio aula-db =="
docker run -d --name "$APP" --network "$NET" -p "${APP_PORT}:8080" \
  -e "DATABASE_URL=postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${DB_HOST}:5432/${POSTGRES_DB}" \
  -e JWT_SECRET="$JWT_SECRET" \
  -e PORT=8080 \
  "$IMAGE_APP" >/dev/null

if ! docker exec -e ESPERADO="aula-db" "$APP" node -e 'const u=new URL(process.env.DATABASE_URL); if(u.hostname!==process.env.ESPERADO){console.error("Se esperaba el servicio "+process.env.ESPERADO+" y llego "+u.hostname); process.exit(1)} console.log("hostname="+u.hostname); console.log("puerto="+u.port); console.log("base="+u.pathname.slice(1));'; then
  echo "El contenedor aula-app no usa el nombre del servicio aula-db." >&2
  exit 1
fi

echo "== 3. aula-app lee la base a través de ese nombre =="
salud=""
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  if salud="$(curl -fsS "${BASE_URL}/api/salud" 2>/dev/null)"; then
    break
  fi
  salud=""
  sleep 2
done
if [[ -z "$salud" ]]; then
  echo "aula-app no pudo consultar aula-db en /api/salud." >&2
  exit 1
fi
printf '%s\n' "$salud"
printf '%s' "$salud" | grep -Eq '"base_de_datos": ?"conectada"'
printf '%s' "$salud" | grep -Eq '"base": ?"aula_lms"'

echo "== 4. Ida y vuelta: una lección vista sale por la API y está en PostgreSQL =="
sesion="$(curl -fsS -X POST "${BASE_URL}/api/sesion" \
  -H 'Content-Type: application/json' \
  -d '{"correo":"julian.perez@entidad.edu","clave":"aula2026"}')"
token="$(printf '%s' "$sesion" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
if [[ -z "$token" ]]; then
  echo "La API no entregó sesión. Los contenedores no completaron el diálogo." >&2
  exit 1
fi
curl -fsS -X POST "${BASE_URL}/api/lecciones/1/completar" \
  -H "Authorization: Bearer ${token}" \
  -H 'Content-Type: application/json' \
  -d '{}' >/dev/null
curso="$(curl -fsS "${BASE_URL}/api/cursos/1" -H "Authorization: Bearer ${token}")"
printf '%s' "$curso" | docker exec -i "$APP" node -e 'let s=""; process.stdin.on("data",d=>s+=d); process.stdin.on("end",()=>{ const d=JSON.parse(s); const vista=d.modulos.flatMap(m=>m.lecciones).find(l=>l.id===1); console.log(d.titulo); console.log("leccion="+vista.titulo); console.log("completada="+String(vista.completada).toLowerCase()); if(!vista.completada) process.exit(1); });'

filas="$(docker exec "$DB" sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT count(*) FROM leccion_progreso WHERE leccion_id = 1;"')"
filas="$(printf '%s' "$filas" | tr -d '[:space:]')"
echo "filas_leccion_1=${filas}"
if [[ "${filas:-0}" -lt 1 ]]; then
  echo "La API dijo que la lección quedó vista, pero aula-db no tiene la fila." >&2
  exit 1
fi

echo "Comunicacion verificada: aula-app y aula-db se hablan por el nombre aula-db."
