import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./estilos.css";

async function api(ruta, metodo = "GET", datos) {
  const opciones = { method: metodo };
  if (datos !== undefined) {
    opciones.headers = { "Content-Type": "application/json" };
    opciones.body = JSON.stringify(datos);
  }
  const respuesta = await fetch("/api" + ruta, opciones);
  const resultado = await respuesta.json();
  if (!respuesta.ok) throw new Error(resultado.error);
  return resultado;
}

function usarDatos(ruta) {
  const [datos, cambiarDatos] = useState(null);
  const [error, cambiarError] = useState("");

  useEffect(() => {
    let vigente = true;
    api(ruta).then(resultado => {
      if (vigente) cambiarDatos(resultado);
    }).catch(fallo => {
      if (vigente) cambiarError(fallo.message);
    });
    return () => { vigente = false; };
  }, [ruta]);

  return { datos, error, cambiarDatos };
}

function Inicio() {
  const { datos: tareas, error } = usarDatos("/tareas");
  if (error) return <p role="alert">{error}</p>;
  if (!tareas) return <p>Cargando resumen…</p>;
  const completadas = tareas.filter(tarea => tarea.completada).length;
  const pendientes = tareas.length - completadas;
  const recientes = tareas.slice(-4).reverse();
  return <>
    <section className="bienvenida">
      <h2>Organiza tus tareas</h2>
      <a className="accion accion-clara" href="#tareas/nueva">Nueva tarea</a>
    </section>
    <section className="resumen" aria-label="Resumen de tareas">
      <div className="indicador"><p>Total de tareas</p><strong>{tareas.length}</strong></div>
      <div className="indicador"><p>Pendientes</p><strong>{pendientes}</strong></div>
      <div className="indicador"><p>Completadas</p><strong>{completadas}</strong></div>
    </section>
    <section className="panel">
      <div className="encabezado-panel"><h3>Tareas recientes</h3><a href="#tareas">Ver todas</a></div>
      {recientes.length ? <ul className="registros">
        {recientes.map(tarea => <li className="registro" key={tarea.id}>
          <div className="detalle"><strong>{tarea.nombre}</strong><span>{tarea.categoria}</span></div>
          <Estado tarea={tarea} />
        </li>)}
      </ul> : <p className="vacio">Cuando crees una tarea, aparecerá aquí.</p>}
    </section>
  </>;
}

function Estado({ tarea }) {
  return <span className={tarea.completada ? "estado estado-lista" : "estado estado-pendiente"}>
    {tarea.completada ? "Completada" : "Pendiente"}
  </span>;
}

function Categorias() {
  const { datos: categorias, error, cambiarDatos } = usarDatos("/categorias");
  const [nombre, cambiarNombre] = useState("");
  const [id, cambiarId] = useState(null);
  const [aviso, cambiarAviso] = useState("");
  const [ocupado, cambiarOcupado] = useState(false);

  function limpiar() {
    cambiarId(null);
    cambiarNombre("");
  }

  async function ejecutar(operacion) {
    cambiarAviso("");
    cambiarOcupado(true);
    try {
      await operacion();
    } catch (fallo) {
      cambiarAviso(fallo.message);
    } finally {
      cambiarOcupado(false);
    }
  }

  function guardar(evento) {
    evento.preventDefault();
    void ejecutar(async () => {
      if (id === null) {
        const nueva = await api("/categorias", "POST", { nombre });
        cambiarDatos(categorias.concat(nueva));
      } else {
        const editada = await api("/categorias/" + id, "PATCH", { nombre });
        cambiarDatos(categorias.map(categoria => categoria.id === id ? editada : categoria));
      }
      limpiar();
    });
  }

  function eliminar(categoria) {
    if (!confirm(`¿Eliminar la categoría «${categoria.nombre}»?`)) return;
    void ejecutar(async () => {
      await api("/categorias/" + categoria.id, "DELETE");
      cambiarDatos(categorias.filter(item => item.id !== categoria.id));
      if (id === categoria.id) limpiar();
    });
  }

  if (error) return <p role="alert">{error}</p>;
  if (!categorias) return <p>Cargando categorías…</p>;
  return <>
    <div className="encabezado-vista"><h2>Categorías</h2></div>
    <form className="panel formulario-categoria" onSubmit={guardar}>
      <label htmlFor="nombre-categoria">Nombre de la categoría </label>
      <div className="fila-formulario">
        <input id="nombre-categoria" required value={nombre} onChange={evento => cambiarNombre(evento.target.value)} />
        <button className="accion" disabled={ocupado}>{id === null ? "Agregar" : "Guardar cambios"}</button>
        {id !== null && <button type="button" disabled={ocupado} onClick={limpiar}>Cancelar</button>}
      </div>
    </form>
    {aviso && <p role="alert">{aviso}</p>}
    <section className="panel">
    <div className="encabezado-panel"><h3>Tus categorías</h3></div>
    {categorias.length === 0 && <p className="vacio">Aún no hay categorías.</p>}
    <ul className="registros">
      {categorias.map(categoria => <li className="registro" key={categoria.id}>
        <div className="detalle"><strong>{categoria.nombre}</strong></div>
        <div className="acciones">
          <button disabled={ocupado} onClick={() => {
            cambiarId(categoria.id);
            cambiarNombre(categoria.nombre);
            cambiarAviso("");
            document.getElementById("nombre-categoria")?.focus();
          }}>Editar</button>
          <button className="peligro" disabled={ocupado} onClick={() => eliminar(categoria)}>Eliminar</button>
        </div>
      </li>)}
    </ul>
    </section>
  </>;
}

function ListaTareas() {
  const { datos: tareas, error, cambiarDatos } = usarDatos("/tareas");
  const [aviso, cambiarAviso] = useState("");
  const [ocupado, cambiarOcupado] = useState(false);

  async function cambiarTarea(tarea, borrar) {
    if (borrar && !confirm(`¿Eliminar la tarea «${tarea.nombre}»?`)) return;
    cambiarAviso("");
    cambiarOcupado(true);
    try {
      if (borrar) {
        await api("/tareas/" + tarea.id, "DELETE");
        cambiarDatos(tareas.filter(item => item.id !== tarea.id));
      } else {
        const editada = await api("/tareas/" + tarea.id + "/estado", "PATCH", {
          completada: !tarea.completada
        });
        cambiarDatos(tareas.map(item => item.id === tarea.id ? { ...item, ...editada } : item));
      }
    } catch (fallo) {
      cambiarAviso(fallo.message);
    } finally {
      cambiarOcupado(false);
    }
  }

  if (error) return <p role="alert">{error}</p>;
  if (!tareas) return <p>Cargando tareas…</p>;
  return <>
    <div className="encabezado-vista">
      <h2>Mis tareas</h2>
      <a className="accion" href="#tareas/nueva">Nueva tarea</a>
    </div>
    {aviso && <p role="alert">{aviso}</p>}
    <section className="panel">
    {tareas.length === 0 && <p className="vacio">Aún no hay tareas. Usa Nueva tarea para comenzar.</p>}
    <ul className="registros">
      {tareas.map(tarea => <li className="registro registro-tarea" key={tarea.id}>
        <div className="detalle"><strong>{tarea.nombre}</strong><span>{tarea.categoria}</span></div>
        <Estado tarea={tarea} />
        <div className="acciones">
          <button disabled={ocupado} onClick={() => cambiarTarea(tarea, false)}>
            {tarea.completada ? "Marcar pendiente" : "Completar"}
          </button>
          <a className="boton" href={`#tareas/${tarea.id}/editar`}>Editar</a>
          <button className="peligro" disabled={ocupado} onClick={() => cambiarTarea(tarea, true)}>Eliminar</button>
        </div>
      </li>)}
    </ul>
    </section>
  </>;
}

function FormularioTarea({ id }) {
  const { datos: categorias, error } = usarDatos("/categorias");
  const [tarea, cambiarTarea] = useState(id ? null : { nombre: "", categoria_id: "", completada: false });
  const [aviso, cambiarAviso] = useState("");
  const [errorCarga, cambiarErrorCarga] = useState("");
  const [ocupado, cambiarOcupado] = useState(false);

  useEffect(() => {
    if (!id) return;
    let vigente = true;
    api("/tareas/" + id).then(datos => {
      if (vigente) cambiarTarea(datos);
    }).catch(fallo => {
      if (vigente) cambiarErrorCarga(fallo.message);
    });
    return () => { vigente = false; };
  }, [id]);

  async function guardar(evento) {
    evento.preventDefault();
    cambiarOcupado(true);
    cambiarAviso("");
    try {
      await api(id ? "/tareas/" + id : "/tareas", id ? "PUT" : "POST", {
        ...tarea, categoria_id: Number(tarea.categoria_id)
      });
      window.location.hash = "tareas";
    } catch (fallo) {
      cambiarAviso(fallo.message);
    } finally {
      cambiarOcupado(false);
    }
  }

  if (error || errorCarga) return <p role="alert">{error || errorCarga}</p>;
  if (!categorias || !tarea) return <p>Cargando formulario…</p>;
  return <>
    <div className="encabezado-vista"><h2>{id ? "Editar tarea" : "Nueva tarea"}</h2></div>
    {categorias.length === 0 ? <p><a href="#categorias">Crea una categoría</a> antes de agregar tareas.</p> :
      <form className="panel formulario-tarea" onSubmit={guardar}>
        <p><label htmlFor="nombre-tarea">Nombre </label>
          <input id="nombre-tarea" required value={tarea.nombre}
            onChange={evento => cambiarTarea({ ...tarea, nombre: evento.target.value })} /></p>
        <p><label htmlFor="categoria-tarea">Categoría </label>
          <select id="categoria-tarea" required value={tarea.categoria_id}
            onChange={evento => cambiarTarea({ ...tarea, categoria_id: evento.target.value })}>
            <option value="">Selecciona una categoría</option>
            {categorias.map(categoria => <option value={categoria.id} key={categoria.id}>{categoria.nombre}</option>)}
          </select></p>
        <p><label className="casilla"><input type="checkbox" checked={tarea.completada}
          onChange={evento => cambiarTarea({ ...tarea, completada: evento.target.checked })} /> Completada</label></p>
        <div className="acciones"><button className="accion" disabled={ocupado}>Guardar tarea</button><a className="boton" href="#tareas">Cancelar</a></div>
        {aviso && <p role="alert">{aviso}</p>}
      </form>}
  </>;
}

function App() {
  const [ruta, cambiarRuta] = useState(window.location.hash.slice(1));
  useEffect(() => {
    function navegar() { cambiarRuta(window.location.hash.slice(1)); }
    window.addEventListener("hashchange", navegar);
    return () => window.removeEventListener("hashchange", navegar);
  }, []);
  const edicion = /^tareas\/(\d+)\/editar$/.exec(ruta);
  let pantalla = <Inicio />;
  if (ruta === "categorias") pantalla = <Categorias />;
  if (ruta === "tareas") pantalla = <ListaTareas />;
  if (ruta === "tareas/nueva" || edicion) pantalla = <FormularioTarea key={ruta} id={edicion?.[1]} />;
  const menu = [
    { ruta: "inicio", texto: "Inicio" },
    { ruta: "tareas", texto: "Mis tareas" },
    { ruta: "tareas/nueva", texto: "Nueva tarea" },
    { ruta: "categorias", texto: "Categorías" }
  ];
  const activa = edicion ? "tareas" : ruta || "inicio";

  return <div className="aplicacion">
    <header className="barra">
      <h1><a href="#inicio"><span aria-hidden="true">✓</span>Gestor de tareas</a></h1>
      <nav aria-label="Menú principal">
        {menu.map(item => <a key={item.ruta} href={"#" + item.ruta}
          aria-current={activa === item.ruta ? "page" : undefined}>
          {item.texto}
        </a>)}
      </nav>
    </header>
    <main className="contenido">{pantalla}</main>
  </div>;
}

createRoot(document.getElementById("app")).render(<App />);
