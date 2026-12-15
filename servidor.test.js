const { test } = require("node:test");
const assert = require("node:assert/strict");
const { crearApp } = require("./servidor");

async function conApi(consultar, prueba) {
  const servidor = crearApp({ query: consultar }).listen(0, "127.0.0.1");
  try {
    await new Promise((resolver, rechazar) => {
      servidor.once("listening", resolver);
      servidor.once("error", rechazar);
    });
    await prueba("http://127.0.0.1:" + servidor.address().port + "/api");
  } finally {
    await new Promise(resolver => servidor.close(resolver));
  }
}

function enviar(url, method, datos) {
  return fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
}

test("GET devuelve las categorías y su ID", async () => {
  const filas = [{ id: 1, nombre: "Universidad" }];
  await conApi(async sql => {
    assert.match(sql, /SELECT .*public\.categorias/);
    return { rows: filas };
  }, async api => {
    const respuesta = await fetch(api + "/categorias");
    assert.equal(respuesta.status, 200);
    assert.deepEqual(await respuesta.json(), filas);
  });
});

test("POST de categoría usa parámetros y devuelve 201", async () => {
  await conApi(async (sql, valores) => {
    assert.match(sql, /VALUES \(\$1\)/);
    assert.deepEqual(valores, ["Universidad"]);
    return { rows: [{ id: 1, nombre: "Universidad" }] };
  }, async api => {
    const respuesta = await enviar(api + "/categorias", "POST", { nombre: " Universidad " });
    assert.equal(respuesta.status, 201);
    assert.equal((await respuesta.json()).nombre, "Universidad");
  });
});

test("POST rechaza un nombre vacío sin escribir en la base", async () => {
  await conApi(async () => assert.fail("La entrada inválida no debe llegar a PostgreSQL"), async api => {
    const respuesta = await enviar(api + "/categorias", "POST", { nombre: "   " });
    assert.equal(respuesta.status, 400);
    assert.match((await respuesta.json()).error, /nombre/);
  });
});

test("PATCH de categoría inexistente devuelve 404", async () => {
  await conApi(async () => ({ rows: [] }), async api => {
    const respuesta = await enviar(api + "/categorias/123", "PATCH", { nombre: "Personal" });
    assert.equal(respuesta.status, 404);
  });
});

test("DELETE protege categorías que tienen tareas", async () => {
  await conApi(async () => { throw Object.assign(new Error("Clave foránea"), { code: "23503" }); }, async api => {
    const respuesta = await fetch(api + "/categorias/1", { method: "DELETE" });
    assert.equal(respuesta.status, 409);
    assert.match((await respuesta.json()).error, /tiene tareas/);
  });
});

test("POST de tarea guarda categoría y estado", async () => {
  await conApi(async (_sql, valores) => {
    assert.deepEqual(valores, ["Entregar el ACA", 1, false]);
    return { rows: [{ id: 1, nombre: valores[0], categoria_id: valores[1], completada: valores[2] }] };
  }, async api => {
    const respuesta = await enviar(api + "/tareas", "POST", {
      nombre: "Entregar el ACA", categoria_id: 1, completada: false
    });
    assert.equal(respuesta.status, 201);
    assert.equal((await respuesta.json()).completada, false);
  });
});

test("PUT actualiza la tarea con la categoría seleccionada", async () => {
  await conApi(async (sql, valores) => {
    assert.match(sql, /UPDATE public\.tareas/);
    assert.deepEqual(valores, ["Tarea editada", 3, false, 2]);
    return { rows: [{ id: 2, nombre: valores[0], categoria_id: valores[1] }] };
  }, async api => {
    const respuesta = await enviar(api + "/tareas/2", "PUT", {
      nombre: "Tarea editada", categoria_id: 3, completada: false
    });
    assert.equal(respuesta.status, 200);
    assert.equal((await respuesta.json()).categoria_id, 3);
  });
});

test("PATCH permite completar una tarea y rechaza estados inválidos", async () => {
  await conApi(async (_sql, valores) => {
    assert.deepEqual(valores, [true, 1]);
    return { rows: [{ id: 1, completada: true }] };
  }, async api => {
    const valida = await enviar(api + "/tareas/1/estado", "PATCH", { completada: true });
    assert.equal(valida.status, 200);
    assert.equal((await valida.json()).completada, true);
    const invalida = await enviar(api + "/tareas/1/estado", "PATCH", { completada: "sí" });
    assert.equal(invalida.status, 400);
  });
});

test("DELETE elimina una tarea y devuelve su ID", async () => {
  await conApi(async (sql, valores) => {
    assert.match(sql, /DELETE FROM public\.tareas/);
    assert.deepEqual(valores, [1]);
    return { rows: [{ id: 1 }] };
  }, async api => {
    const respuesta = await fetch(api + "/tareas/1", { method: "DELETE" });
    assert.equal(respuesta.status, 200);
    assert.deepEqual(await respuesta.json(), { id: 1 });
  });
});
