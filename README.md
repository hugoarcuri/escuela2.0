# Escuela 2.0

Sitio de gestión escolar: alumnos, calificaciones por cuatrimestre, asistencias y agenda.

## Arquitectura

- **Frontend:** React 19 + TypeScript + Vite + Tailwind 4.
- **Datos:** Supabase (Postgres + REST). No hay backend propio en uso.
- **Deploy:** GitHub Pages desde la carpeta `docs/` (salida de `npm run build`, base `/escuela2.0/`).
- **Sesión local:** escuela/curso/materia/año se guardan en `localStorage`.

## Puesta en marcha

1. Instalar Node 20+.
2. Copiar `frontend/.env.example` a `frontend/.env` y completar la URL y la anon key de Supabase.
3. Ejecutar `supabase-schema.sql` en el SQL Editor de Supabase (crea/actualiza tablas, RLS y RPCs).
4. En `frontend/`: `npm ci` y `npm run dev`.
5. En Windows también está `iniciar.bat`, que levanta solo el frontend.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `VITE_SUPABASE_URL` | URL del proyecto Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Clave pública (anon) del proyecto. |

No quedaron credenciales hardcodeadas en el código ni en los workflows. En GitHub Actions se inyectan como secrets; el build falla si faltan. La clave anónima viaja en el bundle de JavaScript (es pública por diseño).

## Base de datos

`supabase-schema.sql` crea: `escuelas`, `cursos`, `materias`, `alumnos`, `historialCambio`, `settings`, `formLinks`, `agenda` y `asistencias`.

RPCs que debe existir en Supabase:

- `insert_agenda`, `update_agenda`, `delete_agenda`, `toggle_agenda_done`: CRUD de agenda.
- `submit_form`: valida el token del formulario público y evita inscripciones duplicadas concurrentes.
- `restore_backup`: borra y reinserta las 9 tablas en una sola transacción.

El backup JSON exporta e importa las 9 tablas, incluidas agenda y asistencias. Una restauración fallida no deja datos parciales.

## Criterios de aprobación

Por cuatrimestre se promedian las notas cargadas:

- `Promedio >= 7` → **TEA**.
- `Promedio < 7` → **TEP**, pero si `Int. >= 4` pasa a **TEA por intensificación** (se marca con `*` en el informe).
- `Promedio < 7` e `Int. < 4` (o vacía) → sigue en **TEP**.

La **nota final** aprueba si ambos cuatrimestres quedaron aprobados (TEA directo o por intensificación); si cualquiera de los dos quedó en TEP sin intensificación válida, desaprueba. Cuando se aprobó por intensificación, **N Final es la menor de las Int. usadas**; si no se intensificó, N Final es el promedio de ambos cuatrimestres.

## Columnas de notas

En la pestaña **Alumnos**, hacer clic en **1° cuatrimestre · columnas** o **2° cuatrimestre · columnas** en el encabezado abre un panel para cada materia y año lectivo:

- Permite **renombrar** cada columna haciendo clic en su encabezado o en el panel.
- Permite **quitar** columnas; al hacerlo se borran las notas de ese campo para esa materia/año (se pide confirmación).
- Permite **agregar** columnas usando los campos libres. Hay 6 campos de notas en total (`nota1`…`nota6`) y se pueden distribuir entre los dos cuatrimestres: uno puede tener hasta 6 y el otro 0. Para pasar un campo de un cuatrimestre a otro, primero quitá la columna donde está (esto borra sus notas) y después agregá la columna libre en el otro.

El botón **Borrar notas** abre un menú chico con cuatro acciones directas: elegir una columna y **Borrar columna**, **Borrar 1 cuatrimestre**, **Borrar 2 cuatrimestre** y **Borrar el año**. Todas piden confirmación y la configuración de columnas no se modifica.

**N.A (nota de asistencia) no se borra nunca** y tampoco interviene en las reglas de aprobación. El casillero **N.A** en la barra de herramientas solo muestra u oculta esas dos columnas; los valores se conservan y la preferencia se guarda en `settings` (`mostrarNotasAsistencia`).

La configuración se guarda en `settings` (clave `notasConfig_<materiaId>_<anioLectivo>`), por lo que viaja en el backup.

Cada cuatrimestre tiene además una columna fija **Int.** (Intensificación) al final del bloque, después del promedio (`1°C` / `2°C`), editable con un valor 0–10. No entra en los promedios, pero decide la aprobación cuando el promedio es menor a 7 y, si se usa, es la nota final. Su valor se guarda por alumno/materia/año/cuatrimestre en `settings` (claves `intensificacion1_<materiaId>_<anioLectivo>` e `intensificacion2_<materiaId>_<anioLectivo>`) y también viaja en el backup.

La columna **Apellido y Nombre** se autoajusta al texto más ancho (medido con Inter, incluido el encabezado, y recalculado cuando carga la fuente) en **Alumnos** y **Asistencias**, y se mantiene fija al desplazarse horizontalmente. Podés arrastrar su borde derecho para hacerla más ancha o más angosta; un doble clic vuelve al autoajuste. La tabla usa anchos compactos y el Estado final se resume en `✓`/`✗` (el detalle está en el tooltip) para aprovechar mejor la pantalla.

El botón **Texto %** del encabezado (al lado del cambio de tema) permite **A+ Agrandar**, **A− Achicar** y volver a **Normal (100%)**. Escala toda la interfaz —incluida la tabla— entre 85% y 140%, y la preferencia se guarda en `settings` (`escalaTexto`) y en el navegador.

## Año lectivo

El selector ofrece el año anterior, el actual y los tres siguientes. El default histórico de la base es `2025`; si hay datos con ese año, se pueden ver eligiéndolo en el selector.

## Seguridad

**No hay login.** Las políticas RLS son `allow_all`, así que cualquier persona con la anon key puede leer y modificar datos (incluidos nombres y notas de alumnos). Es un riesgo aceptado para esta instalación. Para un uso real con datos sensibles hay que migrar a Supabase Auth, restringir las políticas a `authenticated` y dejar el formulario público solo detrás de `submit_form`.

## Mantenimiento

- `.github/workflows/deploy.yml` compila y publica `docs/` al hacer push a `main`.
- `.github/workflows/keepalive.yml` hace un ping diario a Supabase usando los mismos secrets; si no están configurados, omite el ping.
- Las utilidades de fecha en `frontend/src/lib/fechas.ts` usan hora local para evitar desfases UTC.
