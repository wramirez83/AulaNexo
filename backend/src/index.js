const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool, types } = require("pg");

types.setTypeParser(1082, (value) => value);

const secreto = process.env.JWT_SECRET;
if (!process.env.DATABASE_URL || !secreto) {
  console.error("Faltan DATABASE_URL o JWT_SECRET. Defínalas en el archivo .env.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const app = express();

app.disable("x-powered-by");
app.use(express.json());

function tokenDe(usuario) {
  return jwt.sign(
    { id: usuario.id, rol: usuario.rol, nombre: usuario.nombre },
    secreto,
    { expiresIn: "12h" }
  );
}

function publico(usuario) {
  return {
    id: usuario.id,
    rol: usuario.rol,
    nombre: usuario.nombre,
    correo: usuario.correo,
  };
}

async function leerUsuario(id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.correo, u.nombres || ' ' || u.apellidos AS nombre, r.nombre AS rol
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.id = $1 AND u.activo`,
    [id]
  );
  return rows[0] || null;
}

function exigirSesion(req, res, next) {
  const encabezado = req.headers.authorization || "";
  const token = encabezado.startsWith("Bearer ") ? encabezado.slice(7) : "";
  if (!token) {
    res.status(401).json({ mensaje: "Inicie sesión para continuar." });
    return;
  }
  try {
    req.sesion = jwt.verify(token, secreto);
    next();
  } catch {
    res.status(401).json({ mensaje: "La sesión venció. Entre de nuevo." });
  }
}

function exigirRol(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.sesion.rol)) {
      res.status(403).json({ mensaje: "Su rol no tiene esta acción." });
      return;
    }
    next();
  };
}

app.get("/api/salud", async (_req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT current_database() AS base");
    res.json({
      servicio: "aula-nexo",
      base_de_datos: "conectada",
      base: rows[0].base,
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/sesion", async (req, res, next) => {
  try {
    const correo = String(req.body.correo || "").trim().toLowerCase();
    const clave = String(req.body.clave || "");
    const { rows } = await pool.query(
      `SELECT u.id, u.correo, u.hash_clave,
              u.nombres || ' ' || u.apellidos AS nombre, r.nombre AS rol
       FROM usuarios u
       JOIN roles r ON r.id = u.rol_id
       WHERE lower(u.correo) = $1 AND u.activo`,
      [correo]
    );
    const usuario = rows[0];
    const valida = usuario && (await bcrypt.compare(clave, usuario.hash_clave));
    if (!valida) {
      res.status(401).json({ mensaje: "Correo o clave incorrectos." });
      return;
    }
    res.json({ token: tokenDe(usuario), usuario: publico(usuario) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/yo", exigirSesion, async (req, res, next) => {
  try {
    const usuario = await leerUsuario(req.sesion.id);
    if (!usuario) {
      res.status(401).json({ mensaje: "La sesión ya no es válida." });
      return;
    }
    res.json({ usuario: publico(usuario) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/cursos", exigirSesion, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.titulo, c.descripcion, c.estado, c.inicio, c.fin,
              p.nombre AS programa,
              u.nombres || ' ' || u.apellidos AS instructor,
              m.id IS NOT NULL AS matriculado,
              m.estado AS estado_matricula,
              (SELECT count(*)::int FROM lecciones l
                 JOIN modulos mo ON mo.id = l.modulo_id
                WHERE mo.curso_id = c.id) AS lecciones,
              (SELECT count(*)::int FROM leccion_progreso lp
                 JOIN lecciones l ON l.id = lp.leccion_id
                 JOIN modulos mo ON mo.id = l.modulo_id
                WHERE mo.curso_id = c.id AND lp.usuario_id = $1) AS completadas
       FROM cursos c
       JOIN programas p ON p.id = c.programa_id
       JOIN usuarios u ON u.id = c.instructor_id
       LEFT JOIN matriculas m ON m.curso_id = c.id AND m.usuario_id = $1
       WHERE c.estado = 'abierto'
       ORDER BY c.inicio, c.titulo`,
      [req.sesion.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get("/api/cursos/:id", exigirSesion, async (req, res, next) => {
  try {
    const curso = await pool.query(
      `SELECT c.id, c.titulo, c.descripcion, c.estado, c.inicio, c.fin,
              p.nombre AS programa,
              u.nombres || ' ' || u.apellidos AS instructor,
              m.id AS matricula_id,
              m.estado AS estado_matricula
       FROM cursos c
       JOIN programas p ON p.id = c.programa_id
       JOIN usuarios u ON u.id = c.instructor_id
       LEFT JOIN matriculas m ON m.curso_id = c.id AND m.usuario_id = $2
       WHERE c.id = $1`,
      [req.params.id, req.sesion.id]
    );
    if (!curso.rows[0]) {
      res.status(404).json({ mensaje: "Curso no encontrado." });
      return;
    }
    const modulos = await pool.query(
      `SELECT id, titulo, orden FROM modulos WHERE curso_id = $1 ORDER BY orden`,
      [req.params.id]
    );
    const lecciones = await pool.query(
      `SELECT l.id, l.modulo_id, l.titulo, l.tipo, l.recurso, l.orden,
              lp.usuario_id IS NOT NULL AS completada
       FROM lecciones l
       JOIN modulos mo ON mo.id = l.modulo_id
       LEFT JOIN leccion_progreso lp
         ON lp.leccion_id = l.id AND lp.usuario_id = $2
       WHERE mo.curso_id = $1
       ORDER BY mo.orden, l.orden`,
      [req.params.id, req.sesion.id]
    );
    const certificado = await pool.query(
      `SELECT ce.codigo, ce.emitido_en
       FROM certificados ce
       JOIN matriculas m ON m.id = ce.matricula_id
       WHERE m.usuario_id = $1 AND m.curso_id = $2`,
      [req.sesion.id, req.params.id]
    );
    const porModulo = new Map(modulos.rows.map((modulo) => [modulo.id, { ...modulo, lecciones: [] }]));
    for (const leccion of lecciones.rows) {
      porModulo.get(leccion.modulo_id).lecciones.push(leccion);
    }
    res.json({
      ...curso.rows[0],
      matriculado: Boolean(curso.rows[0].matricula_id),
      modulos: [...porModulo.values()],
      certificado: certificado.rows[0] || null,
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/matriculas", exigirSesion, exigirRol("aprendiz"), async (req, res, next) => {
  try {
    const curso = await pool.query(
      `SELECT id FROM cursos WHERE id = $1 AND estado = 'abierto'`,
      [req.body.curso_id]
    );
    if (!curso.rows[0]) {
      res.status(404).json({ mensaje: "El curso no está abierto." });
      return;
    }
    const { rows } = await pool.query(
      `INSERT INTO matriculas (usuario_id, curso_id, estado)
       VALUES ($1, $2, 'activa')
       ON CONFLICT (usuario_id, curso_id) DO UPDATE SET estado = matriculas.estado
       RETURNING id, estado`,
      [req.sesion.id, req.body.curso_id]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    next(error);
  }
});

app.post("/api/lecciones/:id/completar", exigirSesion, exigirRol("aprendiz"), async (req, res, next) => {
  try {
    const leccion = await pool.query(
      `SELECT l.id, mo.curso_id
       FROM lecciones l
       JOIN modulos mo ON mo.id = l.modulo_id
       WHERE l.id = $1`,
      [req.params.id]
    );
    if (!leccion.rows[0]) {
      res.status(404).json({ mensaje: "Lección no encontrada." });
      return;
    }
    const matricula = await pool.query(
      `SELECT id FROM matriculas WHERE usuario_id = $1 AND curso_id = $2`,
      [req.sesion.id, leccion.rows[0].curso_id]
    );
    if (!matricula.rows[0]) {
      res.status(403).json({ mensaje: "Matricúlese en el curso para registrar la lección." });
      return;
    }
    await pool.query(
      `INSERT INTO leccion_progreso (usuario_id, leccion_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [req.sesion.id, req.params.id]
    );
    res.json({ completada: true });
  } catch (error) {
    next(error);
  }
});

app.get("/api/cursos/:id/evaluacion", exigirSesion, async (req, res, next) => {
  try {
    const evaluacion = await pool.query(
      `SELECT id, titulo, puntaje_minimo FROM evaluaciones WHERE curso_id = $1`,
      [req.params.id]
    );
    if (!evaluacion.rows[0]) {
      res.status(404).json({ mensaje: "Este curso todavía no tiene evaluación." });
      return;
    }
    const preguntas = await pool.query(
      `SELECT id, enunciado, opciones
       FROM preguntas WHERE evaluacion_id = $1 ORDER BY id`,
      [evaluacion.rows[0].id]
    );
    res.json({ ...evaluacion.rows[0], preguntas: preguntas.rows });
  } catch (error) {
    next(error);
  }
});

app.post("/api/cursos/:id/intentos", exigirSesion, exigirRol("aprendiz"), async (req, res, next) => {
  try {
    const matricula = await pool.query(
      `SELECT id, estado FROM matriculas WHERE usuario_id = $1 AND curso_id = $2`,
      [req.sesion.id, req.params.id]
    );
    if (!matricula.rows[0]) {
      res.status(403).json({ mensaje: "Matricúlese antes de presentar la evaluación." });
      return;
    }
    const evaluacion = await pool.query(
      `SELECT id, puntaje_minimo FROM evaluaciones WHERE curso_id = $1`,
      [req.params.id]
    );
    if (!evaluacion.rows[0]) {
      res.status(404).json({ mensaje: "Este curso todavía no tiene evaluación." });
      return;
    }
    const preguntas = await pool.query(
      `SELECT id, correcta FROM preguntas WHERE evaluacion_id = $1 ORDER BY id`,
      [evaluacion.rows[0].id]
    );
    const respuestas = Array.isArray(req.body.respuestas) ? req.body.respuestas : [];
    if (respuestas.length !== preguntas.rows.length) {
      res.status(400).json({ mensaje: "Responda todas las preguntas." });
      return;
    }
    const aciertos = preguntas.rows.filter(
      (pregunta, indice) => Number(respuestas[indice]) === pregunta.correcta
    ).length;
    const puntaje = Math.round((aciertos / preguntas.rows.length) * 100);
    const minimo = Number(evaluacion.rows[0].puntaje_minimo);
    const aprobado = puntaje >= minimo;
    await pool.query(
      `INSERT INTO intentos (evaluacion_id, usuario_id, puntaje) VALUES ($1, $2, $3)`,
      [evaluacion.rows[0].id, req.sesion.id, puntaje]
    );
    let codigo = null;
    if (aprobado) {
      await pool.query(
        `UPDATE matriculas SET estado = 'aprobada' WHERE id = $1`,
        [matricula.rows[0].id]
      );
      const ya = await pool.query(
        `SELECT codigo FROM certificados WHERE matricula_id = $1`,
        [matricula.rows[0].id]
      );
      if (ya.rows[0]) {
        codigo = ya.rows[0].codigo;
      } else {
        codigo = "AX-" + Math.random().toString(36).slice(2, 8).toUpperCase();
        await pool.query(
          `INSERT INTO certificados (matricula_id, codigo) VALUES ($1, $2)`,
          [matricula.rows[0].id, codigo]
        );
      }
    }
    res.json({ puntaje, minimo, aprobado, codigo });
  } catch (error) {
    next(error);
  }
});

app.get("/api/cohorte", exigirSesion, exigirRol("coordinacion", "instructor"), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.nombres || ' ' || u.apellidos AS aprendiz,
              c.titulo AS curso,
              m.estado,
              m.fecha,
              (SELECT count(*)::int FROM lecciones l
                 JOIN modulos mo ON mo.id = l.modulo_id
                WHERE mo.curso_id = c.id) AS lecciones,
              (SELECT count(*)::int FROM leccion_progreso lp
                 JOIN lecciones l ON l.id = lp.leccion_id
                 JOIN modulos mo ON mo.id = l.modulo_id
                WHERE mo.curso_id = c.id AND lp.usuario_id = u.id) AS completadas,
              ce.codigo
       FROM matriculas m
       JOIN usuarios u ON u.id = m.usuario_id
       JOIN cursos c ON c.id = m.curso_id
       LEFT JOIN certificados ce ON ce.matricula_id = m.id
       WHERE ($1 = 'coordinacion' OR c.instructor_id = $2)
       ORDER BY c.titulo, u.apellidos`,
      [req.sesion.rol, req.sesion.id]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get("/api/certificados/:codigo", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT ce.codigo, ce.emitido_en, c.titulo AS curso,
              u.nombres || ' ' || u.apellidos AS aprendiz
       FROM certificados ce
       JOIN matriculas m ON m.id = ce.matricula_id
       JOIN cursos c ON c.id = m.curso_id
       JOIN usuarios u ON u.id = m.usuario_id
       WHERE ce.codigo = $1`,
      [req.params.codigo.trim().toUpperCase()]
    );
    if (!rows[0]) {
      res.status(404).json({ mensaje: "No hay un certificado con ese código." });
      return;
    }
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

app.use("/api", (_req, res) => {
  res.status(404).json({ mensaje: "Ruta no encontrada." });
});

const publicDir = path.join(__dirname, "..", "public");
app.use(express.static(publicDir));
app.use((req, res, next) => {
  if (req.method !== "GET") {
    next();
    return;
  }
  res.sendFile(path.join(publicDir, "index.html"));
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ mensaje: "No fue posible completar la acción." });
});

const puerto = process.env.PORT || 8080;
app.listen(puerto, () => {
  console.log(`AulaNexo escuchando en el puerto ${puerto}`);
});
