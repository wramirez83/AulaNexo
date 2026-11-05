import { createContext, useContext, useEffect, useState } from "react";
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "./api.js";

const Auth = createContext(null);
const useAuth = () => useContext(Auth);

const ROL = {
  coordinacion: "Coordinación",
  instructor: "Instructor",
  aprendiz: "Aprendiz",
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function fecha(valor) {
  if (!valor) return "";
  const texto = String(valor);
  if (texto.includes("T")) {
    return new Date(texto).toLocaleDateString("es-CO", {
      timeZone: "America/Bogota",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  const [anio, mes, dia] = texto.slice(0, 10).split("-");
  return `${Number(dia)} de ${MESES[Number(mes) - 1]} de ${anio}`;
}

function Proveedor({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem("aula_token")) {
      setListo(true);
      return;
    }
    api("/api/yo")
      .then((data) => setUsuario(data.usuario))
      .catch(() => localStorage.removeItem("aula_token"))
      .finally(() => setListo(true));
  }, []);

  function entrar(data) {
    localStorage.setItem("aula_token", data.token);
    setUsuario(data.usuario);
  }

  function salir() {
    localStorage.removeItem("aula_token");
    setUsuario(null);
  }

  return <Auth.Provider value={{ usuario, listo, entrar, salir }}>{children}</Auth.Provider>;
}

function Privado({ children, roles }) {
  const { usuario, listo } = useAuth();
  if (!listo) return <p className="espera">Abriendo el aula…</p>;
  if (!usuario) return <Navigate to="/" replace />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/cursos" replace />;
  return children;
}

function Simbolo({ nombre }) {
  const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      {nombre === "inicio" ? <path {...trazo} d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" /> : null}
      {nombre === "cursos" ? <path {...trazo} d="M5 5.5h10a3 3 0 0 1 3 3V19H8a3 3 0 0 0-3 3zM5 5.5A3 3 0 0 0 8 8.5" /> : null}
      {nombre === "cohorte" ? <path {...trazo} d="M8 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm8 1a2.5 2.5 0 1 0-2.5-2.5A2.5 2.5 0 0 0 16 12zM3.5 19.5c.4-2.4 2.2-4 4.5-4s4.1 1.6 4.5 4M14 15.6c1.5-.3 3.2.3 4.2 2" /> : null}
      {nombre === "verificar" ? <path {...trazo} d="M12 3.5 14.2 5l2.6-.4.8 2.5 2.4 1.2-1 2.5.2 2.6-2.5.8-1.2 2.4-2.5-1-2.6.2-.8-2.5-2.4-1.2 1-2.5L6.4 4.6 9 5zM9 12.2l2 2 4-4.2" /> : null}
      {nombre === "atras" ? <path {...trazo} d="M15 5 8 12l7 7" /> : null}
    </svg>
  );
}

function Marco({ children }) {
  const { usuario, salir } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const enCurso = /^\/cursos\/.+/.test(pathname);
  const pestanas = [
    ["inicio", "/inicio", "Inicio"],
    ["cursos", "/cursos", "Cursos"],
    ...(usuario && usuario.rol !== "aprendiz" ? [["cohorte", "/cohorte", "Cohorte"]] : []),
    ["verificar", "/verificar", "Verificar"],
  ];

  return (
    <div className="app">
      <div className="marco">
        <header className="barra">
          {enCurso ? (
            <Link className="atras" to="/cursos">
              <Simbolo nombre="atras" />
              Cursos
            </Link>
          ) : (
            <p className="marca">
              AulaNexo
              {usuario ? <small>{usuario.nombre} · {ROL[usuario.rol]}</small> : null}
            </p>
          )}
          {usuario ? (
            <button className="nav-btn" type="button" onClick={() => { salir(); navigate("/"); }}>
              Salir
            </button>
          ) : (
            <Link className="nav-btn" to="/">Entrar</Link>
          )}
        </header>
        <div className="lienzo">{children}</div>
        <nav className="tabbar" aria-label="Secciones">
          {pestanas.map(([icono, ruta, etiqueta]) => (
            <NavLink key={ruta} to={ruta} end={ruta !== "/cursos" && ruta !== "/verificar"}>
              <Simbolo nombre={icono} />
              {etiqueta}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

const CUENTAS = [
  ["Coordinación", "coordinacion@entidad.edu"],
  ["Marina López", "marina.lopez@entidad.edu"],
  ["Julián Pérez", "julian.perez@entidad.edu"],
  ["Sara Gómez", "sara.gomez@entidad.edu"],
];

function Ingreso() {
  const { usuario, entrar } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  if (usuario) return <Navigate to="/inicio" replace />;

  async function enviar(event) {
    event.preventDefault();
    setOcupado(true);
    setAviso("");
    try {
      const data = await api("/api/sesion", { method: "POST", body: { correo, clave } });
      entrar(data);
      navigate("/inicio");
    } catch (error) {
      setAviso(error.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="app">
      <div className="marco">
        <header className="barra">
          <p className="marca">AulaNexo</p>
        </header>
        <div className="lienzo">
          <h1 className="large">Entrar</h1>
          <p className="nota">La cohorte, el aula y el certificado están en el mismo lugar.</p>
          <form onSubmit={enviar}>
            {aviso ? <p className="aviso">{aviso}</p> : null}
            <label className="campo">
              Correo
              <input type="email" autoComplete="username" placeholder="correo@entidad.edu" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
            </label>
            <label className="campo">
              Clave
              <input type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
            </label>
            <button className="btn" type="submit" disabled={ocupado}>
              {ocupado ? "Entrando…" : "Entrar"}
            </button>
          </form>
          <p className="seccion">Cuentas de laboratorio</p>
          <div className="grupo">
            {CUENTAS.map(([nombre, cuenta]) => (
              <button key={cuenta} className="fila" type="button" onClick={() => { setCorreo(cuenta); setClave("aula2026"); }}>
                <span className="texto">
                  <strong>{nombre}</strong>
                  <span className="secundario">{cuenta}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="pie">La clave de laboratorio es aula2026 y solo sirve en esta instalación.</p>
        </div>
      </div>
    </div>
  );
}

function FilaCurso({ curso }) {
  const total = Number(curso.lecciones) || 0;
  const avance = total ? Math.round((Number(curso.completadas) / total) * 100) : 0;
  const estado = curso.matriculado
    ? (curso.estado_matricula === "aprobada" ? "Aprobado" : "Matriculado")
    : "Abierto";
  return (
    <Link className="fila" to={`/cursos/${curso.id}`}>
      <span className="texto">
        <strong>{curso.titulo}</strong>
        <span className="secundario">{curso.programa} · {curso.instructor}</span>
        {curso.matriculado ? <span className="barra-avance" aria-hidden="true"><span style={{ width: `${avance}%` }} /></span> : null}
      </span>
      <span className={estado === "Aprobado" ? "estado" : "estado pendiente"}>{estado}</span>
      <span className="disclosure" aria-hidden="true" />
    </Link>
  );
}

function Inicio() {
  const { usuario } = useAuth();
  const [cursos, setCursos] = useState(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    if (usuario.rol !== "aprendiz") return;
    api("/api/cursos")
      .then(setCursos)
      .catch((error) => setAviso(error.message));
  }, [usuario.rol]);

  if (usuario.rol !== "aprendiz") return <Cohorte />;

  const mios = (cursos || []).filter((curso) => curso.matriculado);
  return (
    <section>
      <h1 className="large">Inicio</h1>
      <p className="seccion">Sus cursos</p>
      {aviso ? <p className="aviso">{aviso}</p> : null}
      {!cursos ? <p className="espera">Cargando sus cursos…</p> : mios.length === 0 ? (
        <p className="nota">Todavía no tiene una matrícula. Abra el catálogo y entre a un curso abierto.</p>
      ) : (
        <div className="grupo">{mios.map((curso) => <FilaCurso key={curso.id} curso={curso} />)}</div>
      )}
      <Link className="btn texto" to="/cursos">Ver el catálogo</Link>
    </section>
  );
}

function Cursos() {
  const [cursos, setCursos] = useState(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    api("/api/cursos")
      .then(setCursos)
      .catch((error) => setAviso(error.message));
  }, []);

  return (
    <section>
      <h1 className="large">Cursos</h1>
      <p className="nota">Cada curso tiene aula, evaluación y, si se aprueba, un certificado con código.</p>
      {aviso ? <p className="aviso">{aviso}</p> : null}
      {cursos ? <div className="grupo">{cursos.map((curso) => <FilaCurso key={curso.id} curso={curso} />)}</div> : <p className="espera">Cargando cursos…</p>}
    </section>
  );
}

function Curso() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const [curso, setCurso] = useState(null);
  const [evaluacion, setEvaluacion] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const [respuestas, setRespuestas] = useState({});
  const [resultado, setResultado] = useState(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  function cargar() {
    return api(`/api/cursos/${id}`).then((data) => {
      setCurso(data);
      const primera = data.modulos.flatMap((modulo) => modulo.lecciones).find((leccion) => !leccion.completada);
      setAbierta((actual) => actual || primera?.id || data.modulos[0]?.lecciones[0]?.id || null);
    });
  }

  useEffect(() => {
    setCurso(null);
    setAbierta(null);
    setResultado(null);
    cargar().catch((error) => setAviso(error.message));
    api(`/api/cursos/${id}/evaluacion`)
      .then(setEvaluacion)
      .catch(() => setEvaluacion(null));
  }, [id]);

  async function matricular() {
    setOcupado(true);
    setAviso("");
    try {
      await api("/api/matriculas", { method: "POST", body: { curso_id: Number(id) } });
      await cargar();
    } catch (error) {
      setAviso(error.message);
    } finally {
      setOcupado(false);
    }
  }

  async function completar(leccionId) {
    setAviso("");
    try {
      await api(`/api/lecciones/${leccionId}/completar`, { method: "POST" });
      await cargar();
    } catch (error) {
      setAviso(error.message);
    }
  }

  async function presentar(event) {
    event.preventDefault();
    setOcupado(true);
    setAviso("");
    try {
      const orden = evaluacion.preguntas.map((pregunta) => respuestas[pregunta.id]);
      const data = await api(`/api/cursos/${id}/intentos`, { method: "POST", body: { respuestas: orden } });
      setResultado(data);
      await cargar();
    } catch (error) {
      setAviso(error.message);
    } finally {
      setOcupado(false);
    }
  }

  if (!curso) return <p className="espera">{aviso || "Abriendo el curso…"}</p>;
  const leccionAbierta = curso.modulos.flatMap((modulo) => modulo.lecciones).find((leccion) => leccion.id === abierta);

  return (
    <article>
      <h1 className="large">{curso.titulo}</h1>
      <p className="nota">{curso.descripcion}</p>
      <p className="pie">{curso.programa} · {fecha(curso.inicio)} a {fecha(curso.fin)} · {curso.instructor}</p>
      {aviso ? <p className="aviso">{aviso}</p> : null}
      {curso.certificado ? (
        <div className="grupo">
          <div className="fila">
            <span className="texto">
              <strong>Certificado emitido</strong>
              <span className="codigo">{curso.certificado.codigo}</span>
              <Link to={`/verificar/${curso.certificado.codigo}`}>Comprobar este código</Link>
            </span>
          </div>
        </div>
      ) : null}
      {usuario.rol === "aprendiz" && !curso.matriculado ? (
        <button className="btn" type="button" onClick={matricular} disabled={ocupado}>Matricularme</button>
      ) : null}

      {curso.modulos.map((modulo) => (
        <section key={modulo.id}>
          <h2 className="seccion">{modulo.titulo}</h2>
          <div className="grupo">
            {modulo.lecciones.map((leccion) => (
              <div key={leccion.id}>
                <button className="fila" type="button" aria-expanded={leccion.id === abierta} onClick={() => setAbierta(leccion.id)}>
                  <span className="texto"><strong>{leccion.titulo}</strong></span>
                  <span className={leccion.completada ? "estado" : "estado pendiente"}>{leccion.completada ? "Vista" : "Pendiente"}</span>
                </button>
                {leccion.id === abierta ? (
                  <div className="lectura">
                    <p>{leccion.recurso}</p>
                    {usuario.rol === "aprendiz" && curso.matriculado && !leccion.completada ? (
                      <button className="btn" type="button" onClick={() => completar(leccion.id)}>Marcar como vista</button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ))}

      {evaluacion && usuario.rol === "aprendiz" && curso.matriculado && !curso.certificado ? (
        <section>
          <h2 className="seccion">{evaluacion.titulo}</h2>
          <p className="pie">Se aprueba con {Number(evaluacion.puntaje_minimo)} puntos.</p>
          <form onSubmit={presentar}>
            {evaluacion.preguntas.map((pregunta, indice) => (
              <fieldset className="pregunta" key={pregunta.id}>
                <legend>{indice + 1}. {pregunta.enunciado}</legend>
                {pregunta.opciones.map((opcion, opcionIndice) => (
                  <label key={opcion}>
                    <input
                      type="radio"
                      name={`p-${pregunta.id}`}
                      required
                      onChange={() => setRespuestas((prev) => ({ ...prev, [pregunta.id]: opcionIndice }))}
                    />
                    {opcion}
                  </label>
                ))}
              </fieldset>
            ))}
            <button className="btn" type="submit" disabled={ocupado}>Enviar evaluación</button>
          </form>
          {resultado ? (
            <p className={resultado.aprobado ? "ok" : "aviso"}>
              {resultado.aprobado
                ? `Aprobado con ${resultado.puntaje}. Código ${resultado.codigo}.`
                : `Puntaje ${resultado.puntaje}. El mínimo es ${resultado.minimo}. Puede presentarla de nuevo.`}
            </p>
          ) : null}
        </section>
      ) : null}
      {leccionAbierta ? null : null}
    </article>
  );
}

function Cohorte() {
  const [filas, setFilas] = useState(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    api("/api/cohorte")
      .then(setFilas)
      .catch((error) => setAviso(error.message));
  }, []);

  return (
    <section>
      <h1 className="large">Cohorte</h1>
      <p className="nota">El avance sale de la misma base que el aula.</p>
      {aviso ? <p className="aviso">{aviso}</p> : null}
      {!filas ? <p className="espera">Cargando la cohorte…</p> : filas.length === 0 ? <p className="nota">Todavía no hay matrículas.</p> : (
        <div className="grupo">
          {filas.map((fila) => (
            <div className="fila" key={`${fila.aprendiz}-${fila.curso}`}>
              <span className="texto">
                <strong>{fila.aprendiz}</strong>
                <span className="secundario">{fila.curso}</span>
              </span>
              <span className="valor">
                <span>{fila.completadas} de {fila.lecciones}</span>
                <span className={fila.estado === "aprobada" ? "estado" : "estado pendiente"}>
                  {fila.estado === "aprobada" ? "Aprobada" : "Activa"}
                </span>
                {fila.codigo ? <span className="secundario">{fila.codigo}</span> : null}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Verificar() {
  const params = useParams();
  const [codigo, setCodigo] = useState(params.codigo || "");
  const [resultado, setResultado] = useState(null);
  const [aviso, setAviso] = useState("");

  async function buscar(event, valor = codigo) {
    event?.preventDefault();
    setAviso("");
    setResultado(null);
    try {
      setResultado(await api(`/api/certificados/${encodeURIComponent(valor.trim())}`));
    } catch (error) {
      setAviso(error.message);
    }
  }

  useEffect(() => {
    if (params.codigo) buscar(null, params.codigo);
  }, [params.codigo]);

  const { usuario } = useAuth();
  return (
    <section>
      <h1 className="large">Verificar</h1>
      <p className="nota">Quien recibe el certificado comprueba el código sin entrar al aula.</p>
      <form onSubmit={(event) => buscar(event)}>
        <label className="campo">
          Código
          <input type="text" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="AX-000000" required />
        </label>
        <button className="btn" type="submit">Comprobar</button>
      </form>
      {aviso ? <p className="aviso">{aviso}</p> : null}
      {resultado ? (
        <div className="grupo">
          <div className="fila">
            <span className="texto">
              <strong>{resultado.aprendiz}</strong>
              <span className="secundario">{resultado.curso}</span>
              <span className="codigo">{resultado.codigo}</span>
              <span className="secundario">{fecha(resultado.emitido_en)}</span>
            </span>
          </div>
        </div>
      ) : null}
      {usuario ? null : <Link className="btn texto" to="/">Entrar al aula</Link>}
    </section>
  );
}

export function App() {
  return (
    <Proveedor>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Ingreso />} />
          <Route path="/inicio" element={<Privado><Marco><Inicio /></Marco></Privado>} />
          <Route path="/cursos" element={<Privado><Marco><Cursos /></Marco></Privado>} />
          <Route path="/cursos/:id" element={<Privado><Marco><Curso /></Marco></Privado>} />
          <Route path="/cohorte" element={<Privado roles={["coordinacion", "instructor"]}><Marco><Cohorte /></Marco></Privado>} />
          <Route path="/verificar" element={<Marco><Verificar /></Marco>} />
          <Route path="/verificar/:codigo" element={<Marco><Verificar /></Marco>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </Proveedor>
  );
}
