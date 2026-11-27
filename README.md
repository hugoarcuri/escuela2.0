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

## Año lectivo

El selector ofrece el año anterior, el actual y los tres siguientes. El default histórico de la base es `2025`; si hay datos con ese año, se pueden ver eligiéndolo en el selector.

## Seguridad

**No hay login.** Las políticas RLS son `allow_all`, así que cualquier persona con la anon key puede leer y modificar datos (incluidos nombres y notas de alumnos). Es un riesgo aceptado para esta instalación. Para un uso real con datos sensibles hay que migrar a Supabase Auth, restringir las políticas a `authenticated` y dejar el formulario público solo detrás de `submit_form`.

## Mantenimiento

- `.github/workflows/deploy.yml` compila y publica `docs/` al hacer push a `main`.
- `.github/workflows/keepalive.yml` hace un ping diario a Supabase usando los mismos secrets; si no están configurados, omite el ping.
- Las utilidades de fecha en `frontend/src/lib/fechas.ts` usan hora local para evitar desfases UTC.
