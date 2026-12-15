const express = require("express");
const path = require("node:path");
const { Pool } = require("pg");

function crearApp(baseDeDatos) {
  const app = express();
  app.use(express.json({ limit: "16kb" }));
  app.use("/api", (_peticion, respuesta, siguiente) => {
    respuesta.set("Cache-Control", "no-store");
    siguiente();
  });

  const esId = valor => Number.isInteger(valor) && valor > 0 && valor <= 2147483647;
  const leerNombre = valor => typeof valor === "string" ? valor.trim() : "";

  app.param("id", (peticion, respuesta, siguiente, valor) => {
    if (!/^\d+$/.test(valor) || !esId(Number(valor))) {
      return respuesta.status(400).json({ error: "El ID debe ser un número entero positivo válido." });
    }
    siguiente();
  });

  async function cambiarRegistro(respuesta, sql, parametros, mensaje, estado = 200) {
    const { rows } = await baseDeDatos.query(sql, parametros);
    if (!rows.length) return respuesta.status(404).json({ error: mensaje });
    respuesta.status(estado).json(rows[0]);
  }

  app.get("/api/categorias", async (_peticion, respuesta) => {
    const { rows } = await baseDeDatos.query("SELECT id, nombre FROM public.categorias ORDER BY id");
    respuesta.json(rows);
  });

  app.post("/api/categorias", async (peticion, respuesta) => {
    const nombre = leerNombre(peticion.body?.nombre);
    if (!nombre) return respuesta.status(400).json({ error: "Escribe el nombre de la categoría." });
    await cambiarRegistro(respuesta,
      "INSERT INTO public.categorias (nombre) VALUES ($1) RETURNING id, nombre",
      [nombre], "No se creó la categoría.", 201);
  });

  app.patch("/api/categorias/:id", async (peticion, respuesta) => {
    const nombre = leerNombre(peticion.body?.nombre);
    if (!nombre) return respuesta.status(400).json({ error: "Escribe el nombre de la categoría." });
    await cambiarRegistro(respuesta,
      "UPDATE public.categorias SET nombre = $1 WHERE id = $2 RETURNING id, nombre",
      [nombre, Number(peticion.params.id)], "La categoría no existe.");
  });

  app.delete("/api/categorias/:id", async (peticion, respuesta) => {
    try {
      await cambiarRegistro(respuesta, "DELETE FROM public.categorias WHERE id = $1 RETURNING id",
        [Number(peticion.params.id)], "La categoría no existe.");
    } catch (error) {
      if (error.code !== "23503") throw error;
      respuesta.status(409).json({ error: "Esta categoría tiene tareas. Cambia su categoría o elimina esas tareas primero." });
    }
  });

  app.get("/api/tareas", async (_peticion, respuesta) => {
    const { rows } = await baseDeDatos.query(`
      SELECT t.id, t.nombre, t.completada, t.categoria_id, c.nombre AS categoria
      FROM public.tareas AS t
      JOIN public.categorias AS c ON c.id = t.categoria_id
      ORDER BY t.id
    `);
    respuesta.json(rows);
  });

  app.get("/api/tareas/:id", async (peticion, respuesta) => {
    await cambiarRegistro(respuesta,
      "SELECT id, nombre, completada, categoria_id FROM public.tareas WHERE id = $1",
      [Number(peticion.params.id)], "La tarea no existe.");
  });

  function datosTarea(datos, respuesta) {
    const nombre = leerNombre(datos?.nombre);
    if (!nombre || !esId(datos?.categoria_id) || typeof datos?.completada !== "boolean") {
      respuesta.status(400).json({ error: "Indica un nombre, una categoría válida y el estado de la tarea." });
      return null;
    }
    return [nombre, datos.categoria_id, datos.completada];
  }

  app.post("/api/tareas", async (peticion, respuesta) => {
    const datos = datosTarea(peticion.body, respuesta);
    if (!datos) return;
    await cambiarRegistro(respuesta, `
      INSERT INTO public.tareas (nombre, categoria_id, completada)
      VALUES ($1, $2, $3) RETURNING id, nombre, categoria_id, completada
    `, datos, "No se creó la tarea.", 201);
  });

  app.put("/api/tareas/:id", async (peticion, respuesta) => {
    const datos = datosTarea(peticion.body, respuesta);
    if (!datos) return;
    await cambiarRegistro(respuesta, `
      UPDATE public.tareas SET nombre = $1, categoria_id = $2, completada = $3
      WHERE id = $4 RETURNING id, nombre, categoria_id, completada
    `, [...datos, Number(peticion.params.id)], "La tarea no existe.");
  });

  app.patch("/api/tareas/:id/estado", async (peticion, respuesta) => {
    const completada = peticion.body?.completada;
    if (typeof completada !== "boolean") {
      return respuesta.status(400).json({ error: "El estado debe ser verdadero o falso." });
    }
    await cambiarRegistro(respuesta,
      "UPDATE public.tareas SET completada = $1 WHERE id = $2 RETURNING id, completada",
      [completada, Number(peticion.params.id)], "La tarea no existe.");
  });

  app.delete("/api/tareas/:id", async (peticion, respuesta) => {
    await cambiarRegistro(respuesta, "DELETE FROM public.tareas WHERE id = $1 RETURNING id",
      [Number(peticion.params.id)], "La tarea no existe.");
  });

  app.use("/api", (_peticion, respuesta) => respuesta.status(404).json({ error: "Ruta desconocida." }));
  app.use(express.static(path.join(__dirname, "dist")));
  app.use((error, _peticion, respuesta, _siguiente) => {
    if (error.code === "23503") return respuesta.status(400).json({ error: "La categoría seleccionada no existe." });
    if (error.type === "entity.parse.failed") return respuesta.status(400).json({ error: "El contenido debe ser JSON válido." });
    if (error.type === "entity.too.large") return respuesta.status(413).json({ error: "La petición es demasiado grande." });
    console.error(error.message);
    respuesta.status(500).json({ error: "No se pudo completar la operación." });
  });
  return app;
}

if (require.main === module) {
  const baseDeDatos = new Pool({ connectionTimeoutMillis: 5000 });
  const puerto = process.env.PORT || 3001;
  baseDeDatos.query("SELECT id FROM public.categorias LIMIT 0")
    .then(() => baseDeDatos.query("SELECT id FROM public.tareas LIMIT 0"))
    .then(() => {
      crearApp(baseDeDatos).listen(puerto, "127.0.0.1", () => {
        console.log(`Gestor listo en http://127.0.0.1:${puerto}`);
      }).on("error", error => {
        console.error("El servidor no pudo abrir el puerto:", error.message);
        process.exitCode = 1;
        void baseDeDatos.end();
      });
    })
    .catch(async error => {
      console.error("Revisa PostgreSQL, las tablas y el archivo .env:", error.message);
      process.exitCode = 1;
      await baseDeDatos.end();
    });
}

module.exports = { crearApp };
