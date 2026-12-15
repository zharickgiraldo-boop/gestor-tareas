BEGIN;

CREATE TABLE IF NOT EXISTS public.categorias (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre TEXT NOT NULL CHECK (trim(nombre) <> '')
);

CREATE TABLE IF NOT EXISTS public.tareas (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre TEXT NOT NULL CHECK (trim(nombre) <> ''),
    completada BOOLEAN NOT NULL DEFAULT FALSE,
    categoria_id INTEGER NOT NULL REFERENCES public.categorias (id)
);

CREATE INDEX IF NOT EXISTS tareas_categoria_id_idx ON public.tareas (categoria_id);

COMMIT;
