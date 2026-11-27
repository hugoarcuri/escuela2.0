-- Ejecutar esto en el SQL Editor de Supabase (https://supabase.com/dashboard/project/_/sql)

CREATE TABLE IF NOT EXISTS escuelas (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  distrito TEXT,
  telefono TEXT,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cursos (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  anio INTEGER NOT NULL,
  division TEXT NOT NULL,
  grupo TEXT DEFAULT '',
  turno TEXT NOT NULL,
  "escuelaId" INTEGER NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(nombre, "escuelaId")
);

CREATE TABLE IF NOT EXISTS materias (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  dia TEXT DEFAULT '',
  turno TEXT DEFAULT '',
  "cursoId" INTEGER NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(nombre, "cursoId")
);

CREATE TABLE IF NOT EXISTS alumnos (
  id SERIAL PRIMARY KEY,
  "apellidoNombre" TEXT NOT NULL,
  recursante BOOLEAN DEFAULT FALSE,
  nota1 DOUBLE PRECISION,
  nota2 DOUBLE PRECISION,
  nota3 DOUBLE PRECISION,
  nota4 DOUBLE PRECISION,
  nota5 DOUBLE PRECISION,
  nota6 DOUBLE PRECISION,
  "notaFinalManual" DOUBLE PRECISION,
  observaciones TEXT DEFAULT '',
  pc TEXT DEFAULT NULL,
  "anioLectivo" INTEGER DEFAULT 2025,
  "escuelaId" INTEGER NOT NULL REFERENCES escuelas(id) ON DELETE CASCADE,
  "cursoId" INTEGER NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
  "materiaId" INTEGER NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "historialCambio" (
  id SERIAL PRIMARY KEY,
  "alumnoId" INTEGER NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  campo TEXT NOT NULL,
  "valorAnterior" TEXT,
  "valorNuevo" TEXT,
  "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id SERIAL PRIMARY KEY,
  clave TEXT UNIQUE NOT NULL,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "formLinks" (
  id SERIAL PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  "escuelaId" INTEGER NOT NULL,
  "cursoId" INTEGER NOT NULL,
  "materiaId" INTEGER NOT NULL,
  "anioLectivo" INTEGER DEFAULT 2025,
  "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agenda (
  id SERIAL PRIMARY KEY,
  "materiaId" INTEGER NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  fecha DATE NOT NULL,
  hora TEXT DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'evaluacion',
  done BOOLEAN DEFAULT FALSE,
  "googleEventId" TEXT DEFAULT '',
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- No borrar la tabla: contiene las asistencias cargadas.
CREATE TABLE IF NOT EXISTS asistencias (
  id SERIAL PRIMARY KEY,
  "alumnoId" INTEGER NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  "materiaId" INTEGER NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  estado TEXT NOT NULL DEFAULT 'P',
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE("alumnoId", "materiaId", fecha)
);

-- Migraciones idempotentes para bases ya existentes (seguro re-ejecutar).
-- Van DESPUÉS de todos los CREATE TABLE para que el script también funcione en una base vacía.
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS grupo TEXT DEFAULT '';
ALTER TABLE materias ADD COLUMN IF NOT EXISTS dia TEXT DEFAULT '';
ALTER TABLE materias ADD COLUMN IF NOT EXISTS turno TEXT DEFAULT '';
ALTER TABLE alumnos ADD COLUMN IF NOT EXISTS recursante BOOLEAN DEFAULT FALSE;
ALTER TABLE alumnos ADD COLUMN IF NOT EXISTS pc TEXT DEFAULT NULL;
ALTER TABLE alumnos ADD COLUMN IF NOT EXISTS "anioLectivo" INTEGER DEFAULT 2025;
ALTER TABLE agenda ADD COLUMN IF NOT EXISTS hora TEXT DEFAULT '';
ALTER TABLE agenda ADD COLUMN IF NOT EXISTS "googleEventId" TEXT DEFAULT '';
ALTER TABLE agenda ADD COLUMN IF NOT EXISTS done BOOLEAN DEFAULT FALSE;

-- RLS: permitir todo con la key anónima.
-- ATENCIÓN: la anon key es pública; cualquier persona con ella puede leer y modificar
-- estas tablas (incluye nombres y notas de alumnos). Es un riesgo aceptado para esta
-- instalación sin login. Si se agrega Supabase Auth, reemplazar estas políticas por
-- `auth.role() = 'authenticated'` y exponer el formulario público solo vía RPC.
ALTER TABLE escuelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE cursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE materias ENABLE ROW LEVEL SECURITY;
ALTER TABLE alumnos ENABLE ROW LEVEL SECURITY;
ALTER TABLE "historialCambio" ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE "formLinks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE agenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE asistencias ENABLE ROW LEVEL SECURITY;

-- Funciones RPC para agenda (bypass RLS con SECURITY DEFINER)
DROP FUNCTION IF EXISTS public.insert_agenda(INTEGER, TEXT, TEXT, DATE, TEXT);
DROP FUNCTION IF EXISTS public.insert_agenda(INTEGER, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.insert_agenda(materia_id INTEGER, tit TEXT, descr TEXT, f TEXT, t TEXT)
RETURNS SETOF public.agenda AS $$
BEGIN
  RETURN QUERY INSERT INTO public.agenda ("materiaId", titulo, descripcion, fecha, tipo)
  VALUES (materia_id, tit, descr, f::DATE, t)
  RETURNING *;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP FUNCTION IF EXISTS public.update_agenda(INTEGER, TEXT, TEXT, DATE, TEXT);
DROP FUNCTION IF EXISTS public.update_agenda(INTEGER, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.update_agenda(item_id INTEGER, tit TEXT, descr TEXT, f TEXT, t TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE public.agenda SET titulo = tit, descripcion = descr, fecha = f::DATE, tipo = t, "updatedAt" = NOW()
  WHERE id = item_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.delete_agenda(item_id INTEGER)
RETURNS VOID AS $$
BEGIN
  DELETE FROM public.agenda WHERE id = item_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.toggle_agenda_done(item_id INTEGER, val BOOLEAN)
RETURNS VOID AS $$
BEGIN
  UPDATE public.agenda SET done = val, "updatedAt" = NOW()
  WHERE id = item_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP POLICY IF EXISTS "allow_all" ON escuelas;
DROP POLICY IF EXISTS "allow_all" ON cursos;
DROP POLICY IF EXISTS "allow_all" ON materias;
DROP POLICY IF EXISTS "allow_all" ON alumnos;
DROP POLICY IF EXISTS "allow_all" ON "historialCambio";
DROP POLICY IF EXISTS "allow_all" ON settings;
DROP POLICY IF EXISTS "allow_all" ON "formLinks";
DROP POLICY IF EXISTS "allow_all" ON agenda;
DROP POLICY IF EXISTS "allow_all" ON asistencias;

CREATE POLICY "allow_all" ON escuelas FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON cursos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON materias FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON alumnos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON "historialCambio" FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON settings FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON "formLinks" FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON agenda FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all" ON asistencias FOR ALL USING (true) WITH CHECK (true);

-- Inscripción pública: valida el token en el servidor y evita duplicados concurrentes.
CREATE OR REPLACE FUNCTION public.submit_form(
  p_token TEXT,
  p_apellido TEXT,
  p_nombre TEXT,
  p_pc TEXT DEFAULT ''
)
RETURNS TABLE(duplicado BOOLEAN, mensaje TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_link public."formLinks"%ROWTYPE;
  v_full TEXT;
  v_clave TEXT;
BEGIN
  SELECT * INTO v_link FROM public."formLinks" WHERE token = p_token;
  IF NOT FOUND THEN
    RETURN QUERY SELECT TRUE::BOOLEAN, 'Formulario no encontrado'::TEXT;
    RETURN;
  END IF;

  v_full := pg_catalog.upper(pg_catalog.btrim(p_apellido)) || ', '
         || pg_catalog.upper(pg_catalog.btrim(p_nombre));
  v_clave := v_full || '|' || v_link."escuelaId"::TEXT || '|' || v_link."cursoId"::TEXT
          || '|' || v_link."materiaId"::TEXT || '|' || v_link."anioLectivo"::TEXT;

  -- Serializa altas concurrentes del mismo alumno en el mismo formulario.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_clave)::BIGINT);

  IF EXISTS (
    SELECT 1 FROM public.alumnos a
    WHERE a."apellidoNombre" = v_full
      AND a."escuelaId" = v_link."escuelaId"
      AND a."cursoId" = v_link."cursoId"
      AND a."materiaId" = v_link."materiaId"
      AND a."anioLectivo" = v_link."anioLectivo"
  ) THEN
    RETURN QUERY SELECT TRUE::BOOLEAN, 'Ya estás registrado'::TEXT;
    RETURN;
  END IF;

  INSERT INTO public.alumnos
    ("apellidoNombre", "escuelaId", "cursoId", "materiaId", "anioLectivo", pc)
  VALUES
    (v_full, v_link."escuelaId", v_link."cursoId", v_link."materiaId", v_link."anioLectivo",
     NULLIF(pg_catalog.upper(pg_catalog.btrim(p_pc)), ''));

  RETURN QUERY SELECT FALSE::BOOLEAN, 'Alumno agregado correctamente'::TEXT;
END;
$$;

-- Restauración atómica: Borra e inserta TODO en una sola transacción.
-- Si falta alguna tabla o falla un INSERT, no se pierde ningún dato.
CREATE OR REPLACE FUNCTION public.restore_backup(p_data JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  t TEXT;
  tablas TEXT[] := ARRAY[
    'escuelas', 'cursos', 'materias', 'alumnos', 'historialCambio',
    'formLinks', 'settings', 'agenda', 'asistencias'
  ];
BEGIN
  IF p_data IS NULL OR pg_catalog.jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Backup inválido';
  END IF;

  FOREACH t IN ARRAY tablas LOOP
    IF pg_catalog.jsonb_typeof(p_data -> t) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Falta la tabla % en el backup', t;
    END IF;
  END LOOP;

  -- Orden inverso al de las claves foráneas.
  DELETE FROM public.asistencias;
  DELETE FROM public.agenda;
  DELETE FROM public."historialCambio";
  DELETE FROM public."formLinks";
  DELETE FROM public.alumnos;
  DELETE FROM public.materias;
  DELETE FROM public.cursos;
  DELETE FROM public.escuelas;
  DELETE FROM public.settings;

  INSERT INTO public.escuelas           SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.escuelas, p_data->'escuelas');
  INSERT INTO public.cursos             SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.cursos, p_data->'cursos');
  INSERT INTO public.materias           SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.materias, p_data->'materias');
  INSERT INTO public.alumnos            SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.alumnos, p_data->'alumnos');
  INSERT INTO public."historialCambio"  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public."historialCambio", p_data->'historialCambio');
  INSERT INTO public."formLinks"        SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public."formLinks", p_data->'formLinks');
  INSERT INTO public.settings           SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.settings, p_data->'settings');
  INSERT INTO public.agenda             SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.agenda, p_data->'agenda');
  INSERT INTO public.asistencias        SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.asistencias, p_data->'asistencias');

  -- Dejar los SERIAL apuntando por encima de los IDs restaurados.
  FOREACH t IN ARRAY tablas LOOP
    EXECUTE pg_catalog.format(
      'SELECT pg_catalog.setval(pg_catalog.pg_get_serial_sequence(%L, ''id''), COALESCE((SELECT max(id) FROM public.%I), 1), (SELECT count(*) > 0 FROM public.%I))',
      'public.' || t, t, t
    );
  END LOOP;
END;
$$;

-- Permisos explícitos para que PostgREST pueda invocar las RPCs con la anon key.
GRANT EXECUTE ON FUNCTION public.insert_agenda(INTEGER, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_agenda(INTEGER, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_agenda(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_agenda_done(INTEGER, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_form(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_backup(JSONB) TO anon, authenticated;
