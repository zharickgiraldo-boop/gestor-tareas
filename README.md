# Gestor de tareas por categorías

## Uso

El gestor reúne las tareas en una sola página con un menú. Desde **Inicio** se ven las cantidades por estado y las tareas recientes, desde **Mis tareas** se consulta y actualiza cada tarea, desde **Nueva tarea** se abre el formulario y en **Categorías** se administran los grupos. La interfaz tiene menú lateral en escritorio y menú superior en pantallas pequeñas.

## Abrirlo en Windows

1. Instala Node.js LTS y PostgreSQL. Para este proyecto usa Node.js 22.12 o una versión posterior compatible. Puedes usar pgAdmin para crear y consultar la base. VS Code sirve para ver y editar el código.
2. Extrae el ZIP. Abre la carpeta `gestor-tareas-funcional` en VS Code con **File → Open Folder**. En el panel izquierdo deben verse `package.json`, `servidor.js` y `base-de-datos.sql`.
3. En pgAdmin, bajo **Servers → localhost → Databases**, crea `gestor_tareas` si todavía no existe. Si ya usabas esa base para el prototipo, puedes seleccionarla y conservarás tus categorías y tareas. Para mantener los datos de prueba aparte, escoge otro nombre de base y pon ese mismo nombre en `PGDATABASE`.
4. Haz clic derecho sobre la base elegida, selecciona **Query Tool**, abre allí el archivo `base-de-datos.sql` y pulsa **▶ Execute**. El script crea las tablas cuando hacen falta y agrega el índice de las tareas por categoría.
5. En VS Code, abre **Terminal → New Terminal**. Ejecuta estas líneas, una a la vez, desde la carpeta del proyecto:

   ```powershell
   Copy-Item .env.example .env
   npm.cmd ci
   npm.cmd run build
   ```

6. Abre `.env` en VS Code. Cambia `PGPASSWORD` por la contraseña de **tu** PostgreSQL. Conserva las comillas del ejemplo y guarda. Si cambiaste el puerto, usuario o nombre de la base, actualiza también `PGPORT`, `PGUSER` o `PGDATABASE`. El archivo `.env` está excluido de Git.
7. En la misma terminal, ejecuta `npm.cmd start`. Cuando diga **Gestor listo**, abre [el Gestor de tareas](http://127.0.0.1:3001/) y deja la terminal encendida. El puerto 3001 permite usar esta versión mientras el prototipo anterior esté en el 3000.

En los días siguientes basta con abrir la carpeta y ejecutar `npm.cmd start`. Si editas `pantallas.jsx` o `estilos.css`, ejecuta `npm.cmd run build` para actualizar lo que sirve el navegador. Si editas `servidor.js` o `.env`, reinicia el proceso con **Ctrl + C** y `npm.cmd start`.

Si el navegador muestra el archivo local con una dirección que empieza por `C:/`, abre la dirección HTTP del paso 7. Si Node.js indica que falta una tabla o que falló la autenticación, revisa que ejecutaste el SQL dentro de la base que indica `PGDATABASE` y que la clave de `.env` corresponde a ese equipo.

## Trasladarlo a otro equipo

### Abrir la aplicación con una base nueva

Copia el ZIP al otro computador y repite la instalación. `npm.cmd ci` instala las mismas dependencias registradas en `package-lock.json`. En el otro equipo crea su propio `.env` con su contraseña. La base nueva empieza vacía. Para la demo crea **Universidad** y luego la tarea **Entregar el ACA**.

### Llevar también las categorías y tareas existentes

1. En el equipo original, en pgAdmin haz clic derecho en `gestor_tareas` y elige **Backup…**. Elige **Custom** como formato y guárdalo como `gestor_tareas.backup`.
2. Copia el ZIP del proyecto y el archivo `.backup` al destino. Guarda el respaldo de forma privada si contiene datos personales.
3. En el equipo nuevo, crea una **base vacía**. Haz clic derecho sobre ella, elige **Restore…**, selecciona el archivo `.backup` y ejecuta la restauración. Si el propietario de la base original no existe en el destino, selecciona la opción para omitir propietarios al restaurar.
4. Ejecuta `base-de-datos.sql` sobre la base restaurada para aplicar el índice si falta. Configura el `.env` con el nombre de esa base y la contraseña del equipo nuevo. Inicia el proyecto y comprueba que aparecen las tareas y categorías del respaldo.

## Estructura del proyecto

| Archivo | Uso |
|---|---|
| `pantallas.jsx` | Vistas y formularios en React. |
| `estilos.css` | Diseño para escritorio y celular. |
| `servidor.js` | Rutas de Express y consultas a PostgreSQL. |
| `base-de-datos.sql` | Tablas, relación e índice. |
| `servidor.test.js` | Pruebas HTTP con una base simulada. |


## Rutas y pruebas

| Método | Ruta | Resultado habitual |
|---|---|---|
| GET | `/api/categorias` | 200, lista de categorías |
| POST | `/api/categorias` | 201, categoría nueva |
| PATCH | `/api/categorias/:id` | 200, categoría editada |
| DELETE | `/api/categorias/:id` | 200 o 409 si tiene tareas |
| GET | `/api/tareas` | 200, lista con el nombre de la categoría |
| GET | `/api/tareas/:id` | 200 o 404 si no existe |
| POST | `/api/tareas` | 201, tarea nueva |
| PUT | `/api/tareas/:id` | 200, tarea actualizada |
| PATCH | `/api/tareas/:id/estado` | 200, estado actualizado |
| DELETE | `/api/tareas/:id` | 200, ID de la tarea eliminada |

Ejecuta `npm.cmd test` para probar las rutas con datos simulados. Para comprobar la persistencia con tu base real, crea una tarea, detén y vuelve a iniciar Node.js, y verifica que la tarea sigue en **Mis tareas**.
