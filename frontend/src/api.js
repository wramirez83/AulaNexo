export async function api(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("aula_token");
  const respuesta = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const error = new Error(data.mensaje || "No fue posible completar la acción.");
    error.estado = respuesta.status;
    throw error;
  }
  return data;
}
