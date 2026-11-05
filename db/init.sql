-- PMV AulaNexo. Nombres de demostración. Clave de laboratorio: aula2026

CREATE TABLE roles (
  id SMALLINT PRIMARY KEY,
  nombre VARCHAR(40) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rol_id SMALLINT NOT NULL REFERENCES roles(id),
  documento VARCHAR(20) NOT NULL UNIQUE,
  nombres VARCHAR(80) NOT NULL,
  apellidos VARCHAR(80) NOT NULL,
  correo VARCHAR(120) NOT NULL UNIQUE,
  hash_clave VARCHAR(200) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE programas (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  descripcion TEXT NOT NULL
);

CREATE TABLE cursos (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  programa_id INTEGER NOT NULL REFERENCES programas(id),
  instructor_id INTEGER NOT NULL REFERENCES usuarios(id),
  titulo VARCHAR(160) NOT NULL,
  descripcion TEXT NOT NULL,
  estado VARCHAR(20) NOT NULL
    CHECK (estado IN ('borrador', 'abierto', 'cerrado')),
  inicio DATE NOT NULL,
  fin DATE NOT NULL
);

CREATE TABLE modulos (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  curso_id INTEGER NOT NULL REFERENCES cursos(id),
  titulo VARCHAR(160) NOT NULL,
  orden SMALLINT NOT NULL,
  UNIQUE (curso_id, orden)
);

CREATE TABLE lecciones (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  modulo_id INTEGER NOT NULL REFERENCES modulos(id),
  titulo VARCHAR(160) NOT NULL,
  tipo VARCHAR(20) NOT NULL
    CHECK (tipo IN ('lectura', 'enlace', 'video')),
  recurso TEXT NOT NULL,
  orden SMALLINT NOT NULL
);

CREATE TABLE matriculas (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  curso_id INTEGER NOT NULL REFERENCES cursos(id),
  estado VARCHAR(20) NOT NULL
    CHECK (estado IN ('activa', 'aprobada', 'reprobada')),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  UNIQUE (usuario_id, curso_id)
);

CREATE TABLE leccion_progreso (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  leccion_id INTEGER NOT NULL REFERENCES lecciones(id),
  completada_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (usuario_id, leccion_id)
);

CREATE TABLE evaluaciones (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  curso_id INTEGER NOT NULL UNIQUE REFERENCES cursos(id),
  titulo VARCHAR(160) NOT NULL,
  puntaje_minimo NUMERIC(5,2) NOT NULL
);

CREATE TABLE preguntas (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  evaluacion_id INTEGER NOT NULL REFERENCES evaluaciones(id),
  enunciado TEXT NOT NULL,
  opciones JSONB NOT NULL,
  correcta SMALLINT NOT NULL
);

CREATE TABLE intentos (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  evaluacion_id INTEGER NOT NULL REFERENCES evaluaciones(id),
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  puntaje NUMERIC(5,2) NOT NULL,
  presentado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE certificados (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  matricula_id INTEGER NOT NULL UNIQUE REFERENCES matriculas(id),
  codigo VARCHAR(24) NOT NULL UNIQUE,
  emitido_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO roles (id, nombre) VALUES
  (1, 'coordinacion'),
  (2, 'instructor'),
  (3, 'aprendiz');

INSERT INTO usuarios
  (rol_id, documento, nombres, apellidos, correo, hash_clave)
VALUES
  (1, '10000000', 'Coordinación', 'Demo',
   'coordinacion@entidad.edu',
   '$2b$08$xtRMbdz2Rhea9lO6MHPIpOaqrI3tDXhczAzTH1fjBSH.GrtfQSMBG'),
  (2, '10000001', 'Marina', 'López',
   'marina.lopez@entidad.edu',
   '$2b$08$xtRMbdz2Rhea9lO6MHPIpOaqrI3tDXhczAzTH1fjBSH.GrtfQSMBG'),
  (3, '10000002', 'Julián', 'Pérez',
   'julian.perez@entidad.edu',
   '$2b$08$xtRMbdz2Rhea9lO6MHPIpOaqrI3tDXhczAzTH1fjBSH.GrtfQSMBG'),
  (3, '10000003', 'Sara', 'Gómez',
   'sara.gomez@entidad.edu',
   '$2b$08$xtRMbdz2Rhea9lO6MHPIpOaqrI3tDXhczAzTH1fjBSH.GrtfQSMBG');

INSERT INTO programas (nombre, descripcion) VALUES
  ('Formación transversal',
   'Competencias comunes a los programas de la entidad.');

INSERT INTO cursos
  (programa_id, instructor_id, titulo, descripcion, estado, inicio, fin)
VALUES
  (1, 2, 'Competencias digitales para el trabajo',
   'Uso seguro de herramientas digitales en el puesto de trabajo.',
   'abierto', DATE '2026-02-02', DATE '2026-04-24'),
  (1, 2, 'Atención al usuario',
   'Escucha, respuesta y cierre de un caso, con los datos de la persona bajo el cuidado de la entidad.',
   'abierto', DATE '2026-03-02', DATE '2026-04-10');

INSERT INTO modulos (curso_id, titulo, orden) VALUES
  (1, 'Herramientas del puesto', 1),
  (1, 'Cuidado de la información', 2),
  (2, 'El caso completo', 1);

INSERT INTO lecciones (modulo_id, titulo, tipo, recurso, orden) VALUES
  (1, 'Correo y documentos compartidos', 'lectura',
   'El material de la cohorte vive en el aula, no en una cadena de mensajes. Antes de enviar un archivo, confirme que el destinatario está matriculado en el curso y que el documento no contiene datos de otra persona.',
   1),
  (1, 'Una sola versión del material', 'lectura',
   'Cuando el instructor publica la lección aquí, esa es la versión que estudia el aprendiz. Evite repartir copias paralelas: la coordinación lee el avance sobre lo que está en el aula.',
   2),
  (2, 'Contraseñas y respaldos', 'lectura',
   'La clave de laboratorio de este piloto no se reutiliza en un servicio real. En la entidad, cada persona usa su propia clave y el certificado sale del sistema, no de un archivo suelto.',
   1),
  (2, 'Qué puede ver cada rol', 'lectura',
   'La coordinación ve la cohorte. El instructor ve el avance de sus cursos. El aprendiz ve sus lecciones y su certificado. Nadie consulta la base de datos por fuera del sistema.',
   2),
  (3, 'Escuchar antes de responder', 'lectura',
   'El primer paso de la atención es entender el motivo. Repita con sus palabras lo que la persona necesita y solo después indique el paso siguiente.',
   1),
  (3, 'Cerrar con un paso claro', 'lectura',
   'Un caso queda cerrado cuando la persona sabe qué sigue y el registro queda en el sistema de la entidad. Un mensaje sin registro no alcanza para dar por atendido el caso.',
   2);

INSERT INTO matriculas (usuario_id, curso_id, estado) VALUES
  (3, 1, 'activa');

INSERT INTO evaluaciones (curso_id, titulo, puntaje_minimo) VALUES
  (1, 'Cierre de competencias digitales', 70),
  (2, 'Cierre de atención al usuario', 70);

INSERT INTO preguntas (evaluacion_id, enunciado, opciones, correcta) VALUES
  (1, '¿Dónde queda la versión del material que estudia la cohorte?',
   '["En el último mensaje del grupo","En el aula del curso","En la carpeta personal del instructor"]',
   1),
  (1, '¿Quién puede ver el avance de toda la cohorte?',
   '["La coordinación","Cualquier visitante","Solo el aprendiz"]',
   0),
  (1, 'El certificado del piloto se comprueba con',
   '["Una captura de pantalla","El correo del instructor","El código emitido por AulaNexo"]',
   2),
  (2, '¿Qué hace primero quien atiende a una persona?',
   '["Pedir un documento sin escuchar","Escuchar el motivo antes de responder","Cerrar el caso de inmediato"]',
   1),
  (2, 'El cierre de un caso queda completo cuando',
   '["La persona entiende el paso siguiente y el registro queda en el sistema","Se envió un mensaje suelto","Se archivó sin respuesta"]',
   0),
  (2, 'Un dato personal del aprendiz',
   '["Se comparte por el chat del grupo","Se anota en una hoja sin control","Se consulta dentro del sistema de la entidad"]',
   2);
