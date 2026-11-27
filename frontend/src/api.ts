import { supabase } from "./supabase";
import type { Escuela, Curso, Materia, Alumno, AlumnoDB, EscuelaFormData, CursoFormData, MateriaFormData, FormLink, Asistencia, AgendaItem } from "./types";
import { mapAlumno } from "./types";
import { esEstadoPresente, fechaISO, fechasDeCursada, mesDeFecha } from "./lib/fechas";
import { configClave, defaultNotasConfig, esIdNota, parseNotasConfig, serializeNotasConfig } from "./lib/notasConfig";
import type { NotasConfig } from "./lib/notasConfig";
import {
  claveIntensificacion, claveIntensificacionColumna,
  parseIntensificaciones, serializeIntensificaciones,
} from "./lib/intensificacion";
import type { CuatriInt } from "./lib/intensificacion";
import {
  claveNotaColumna, parseNotasExtras, serializeNotasExtras,
} from "./lib/notasExtras";

/* Escuelas */
export async function getEscuelas(): Promise<Escuela[]> {
  const { data, error } = await supabase.from("escuelas").select("*").order("nombre");
  if (error) throw error;
  return data ?? [];
}
export async function createEscuela(d: EscuelaFormData): Promise<Escuela> {
  const { data, error } = await supabase.from("escuelas").insert({ nombre: d.nombre, distrito: d.distrito || null, telefono: d.telefono || null }).select().single();
  if (error) throw error;
  return data;
}
export async function updateEscuela(id: number, d: EscuelaFormData): Promise<Escuela> {
  const { data, error } = await supabase.from("escuelas").update({ nombre: d.nombre, distrito: d.distrito || null, telefono: d.telefono || null }).eq("id", id).select().single();
  if (error) throw error;
  return data;
}
export async function deleteEscuela(id: number): Promise<void> {
  const { error } = await supabase.from("escuelas").delete().eq("id", id);
  if (error) throw error;
}

/* Cursos */
export async function getCursos(escuelaId: number): Promise<Curso[]> {
  const { data, error } = await supabase.from("cursos").select("*").eq("escuelaId", escuelaId).order("anio").order("division");
  if (error) throw error;
  return data ?? [];
}
export async function createCurso(d: CursoFormData): Promise<Curso> {
  const anio = Number(d.anio);
  const division = d.division.trim();
  const grupo = d.grupo.trim();
  const nombre = grupo ? `${anio}° ${division} - ${grupo}` : `${anio}° ${division}`;
  const { data, error } = await supabase.from("cursos").insert({ nombre, anio, division, grupo: grupo || null, turno: d.turno.trim(), escuelaId: d.escuelaId }).select().single();
  if (error) throw error;
  return data;
}
export async function updateCurso(id: number, d: CursoFormData): Promise<Curso> {
  const anio = Number(d.anio);
  const division = d.division.trim();
  const grupo = d.grupo.trim();
  const nombre = grupo ? `${anio}° ${division} - ${grupo}` : `${anio}° ${division}`;
  const { data, error } = await supabase.from("cursos").update({ nombre, anio, division, grupo: grupo || null }).eq("id", id).select().single();
  if (error) throw error;
  return data;
}
export async function deleteCurso(id: number): Promise<void> {
  const { error } = await supabase.from("cursos").delete().eq("id", id);
  if (error) throw error;
}

/* Materias */
export async function getMaterias(cursoId: number): Promise<Materia[]> {
  const { data, error } = await supabase.from("materias").select("*").eq("cursoId", cursoId).order("nombre");
  if (error) throw error;
  return data ?? [];
}
export async function createMateria(d: MateriaFormData): Promise<Materia> {
  const { data, error } = await supabase.from("materias").insert({ nombre: d.nombre, dia: d.dia || null, turno: d.turno || null, cursoId: d.cursoId }).select().single();
  if (error) throw error;
  return data;
}
export async function updateMateria(id: number, d: MateriaFormData): Promise<Materia> {
  const { data, error } = await supabase.from("materias").update({ nombre: d.nombre, dia: d.dia || null, turno: d.turno || null, cursoId: d.cursoId }).eq("id", id).select().single();
  if (error) throw error;
  return data;
}
export async function deleteMateria(id: number): Promise<void> {
  const { error } = await supabase.from("materias").delete().eq("id", id);
  if (error) throw error;
}

/* Alumnos */
let _notaFinalMode = "auto";
let _notasConfig: NotasConfig = defaultNotasConfig();
let _intensificacion1: Record<number, number> = {};
let _intensificacion2: Record<number, number> = {};
let _ints1: Record<string, Record<number, number>> = {};
let _ints2: Record<string, Record<number, number>> = {};
let _notas1: Record<string, Record<number, number>> = {};
let _notas2: Record<string, Record<number, number>> = {};
export function setNotaFinalMode(m: string) { _notaFinalMode = m; }

function mapasIntExtra(
  config: NotasConfig, settings: Record<string, string>,
  materiaId: number, anioLectivo: number, cuatri: CuatriInt,
): Record<string, Record<number, number>> {
  const ids = cuatri === 1 ? config.ints1 : config.ints2;
  const out: Record<string, Record<number, number>> = {};
  for (const id of ids) out[id] = parseIntensificaciones(settings[claveIntensificacionColumna(materiaId, anioLectivo, cuatri, id)]);
  return out;
}

function valoresIntExtra(alumnoId: number, mapas: Record<string, Record<number, number>>): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const [id, map] of Object.entries(mapas)) out[id] = map[alumnoId] ?? null;
  return out;
}

function mapasNotaExtra(
  config: NotasConfig, settings: Record<string, string>,
  materiaId: number, anioLectivo: number, cuatri: CuatriInt,
): Record<string, Record<number, number>> {
  const ids = cuatri === 1 ? config.notas1 : config.notas2;
  const out: Record<string, Record<number, number>> = {};
  for (const id of ids) out[id] = parseNotasExtras(settings[claveNotaColumna(materiaId, anioLectivo, cuatri, id)]);
  return out;
}

export async function getAlumnos(params: { escuelaId: number; cursoId: number; materiaId: number; anioLectivo?: number; search?: string; filtro?: string }): Promise<Alumno[]> {
  const settings = await getSettings();
  const anio = params.anioLectivo ?? 0;
  const config = parseNotasConfig(settings[configClave(params.materiaId, anio)]);
  _notasConfig = config;
  const intens1 = parseIntensificaciones(settings[claveIntensificacion(params.materiaId, anio, 1)]);
  const intens2 = parseIntensificaciones(settings[claveIntensificacion(params.materiaId, anio, 2)]);
  const ints1 = mapasIntExtra(config, settings, params.materiaId, anio, 1);
  const ints2 = mapasIntExtra(config, settings, params.materiaId, anio, 2);
  const notas1 = mapasNotaExtra(config, settings, params.materiaId, anio, 1);
  const notas2 = mapasNotaExtra(config, settings, params.materiaId, anio, 2);
  _intensificacion1 = intens1;
  _intensificacion2 = intens2;
  _ints1 = ints1;
  _ints2 = ints2;
  _notas1 = notas1;
  _notas2 = notas2;
  let q = supabase.from("alumnos").select("*").eq("escuelaId", params.escuelaId).eq("cursoId", params.cursoId).eq("materiaId", params.materiaId);
  if (params.anioLectivo) q = q.eq("anioLectivo", params.anioLectivo);
  if (params.search) q = q.ilike("apellidoNombre", `%${params.search}%`);
  if (params.filtro === "sin-nota") {
    for (const campo of [...config.campos1, ...config.campos2]) q = q.is(campo, null);
  }
  q = q.order("apellidoNombre");
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((a: AlumnoDB) =>
    mapAlumno(
      a, _notaFinalMode === "manual", config,
      intens1[a.id] ?? null, intens2[a.id] ?? null,
      valoresIntExtra(a.id, ints1), valoresIntExtra(a.id, ints2),
      valoresIntExtra(a.id, notas1), valoresIntExtra(a.id, notas2),
    ));
}
export async function createAlumno(alumno: Partial<AlumnoDB>): Promise<Alumno> {
  const { data, error } = await supabase.from("alumnos").insert(alumno).select().single();
  if (error) throw error;
  return mapAlumno(
    data, _notaFinalMode === "manual", _notasConfig,
    _intensificacion1[data.id] ?? null, _intensificacion2[data.id] ?? null,
    valoresIntExtra(data.id, _ints1), valoresIntExtra(data.id, _ints2),
    valoresIntExtra(data.id, _notas1), valoresIntExtra(data.id, _notas2),
  );
}
export async function updateAlumno(id: number, alumno: Partial<AlumnoDB>): Promise<Alumno> {
  const { data, error } = await supabase.from("alumnos").update(alumno).eq("id", id).select().single();
  if (error) throw error;
  return mapAlumno(
    data, _notaFinalMode === "manual", _notasConfig,
    _intensificacion1[data.id] ?? null, _intensificacion2[data.id] ?? null,
    valoresIntExtra(data.id, _ints1), valoresIntExtra(data.id, _ints2),
    valoresIntExtra(data.id, _notas1), valoresIntExtra(data.id, _notas2),
  );
}
export async function batchUpdateAlumno(id: number, updates: any): Promise<Alumno> {
  const { data, error } = await supabase.from("alumnos").update(updates).eq("id", id).select().single();
  if (error) throw error;
  return mapAlumno(
    data, _notaFinalMode === "manual", _notasConfig,
    _intensificacion1[data.id] ?? null, _intensificacion2[data.id] ?? null,
    valoresIntExtra(data.id, _ints1), valoresIntExtra(data.id, _ints2),
    valoresIntExtra(data.id, _notas1), valoresIntExtra(data.id, _notas2),
  );
}
export async function deleteAlumno(id: number): Promise<void> {
  const { error } = await supabase.from("alumnos").delete().eq("id", id);
  if (error) throw error;
}
export async function deleteAlumnosBulk(ids: number[]): Promise<{ deleted: number }> {
  const { error } = await supabase.from("alumnos").delete().in("id", ids);
  if (error) throw error;
  return { deleted: ids.length };
}
export async function deleteAllAlumnos(escuelaId: number, cursoId: number, materiaId: number, anioLectivo: number): Promise<{ deleted: number }> {
  const { data } = await supabase.from("alumnos").select("id")
    .eq("escuelaId", escuelaId).eq("cursoId", cursoId).eq("materiaId", materiaId)
    .eq("anioLectivo", anioLectivo);
  const ids = (data ?? []).map((a: any) => a.id);
  if (ids.length > 0) {
    const { error } = await supabase.from("alumnos").delete().in("id", ids);
    if (error) throw error;
  }
  return { deleted: ids.length };
}

/* Settings */
export async function getSettings(): Promise<Record<string, string>> {
  const { data, error } = await supabase.from("settings").select("*");
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const s of data ?? []) map[s.clave] = s.valor;
  return map;
}
export async function saveSettings(s: Record<string, string>): Promise<void> {
  for (const [clave, valor] of Object.entries(s)) {
    const { error } = await supabase.from("settings").upsert({ clave, valor }, { onConflict: "clave" });
    if (error) throw error;
  }
}

/** Ancho elegido para la columna de nombre. null = autoajuste al contenido. */
export async function getAnchoNombre(contexto: "alumnos" | "asistencias"): Promise<number | null> {
  const settings = await getSettings();
  const n = Number(settings[`anchoNombre_${contexto}`]);
  return Number.isFinite(n) && n >= 120 && n <= 600 ? Math.round(n) : null;
}
export async function setAnchoNombre(contexto: "alumnos" | "asistencias", valor: number | null): Promise<void> {
  const ancho = valor === null ? "auto" : String(Math.max(120, Math.min(600, Math.round(valor))));
  await saveSettings({ [`anchoNombre_${contexto}`]: ancho });
}

/** Preferencia de vista: mostrar u ocultar N.A. Nunca borra los valores. */
export async function getMostrarNotasAsistencia(): Promise<boolean> {
  const settings = await getSettings();
  return settings.mostrarNotasAsistencia !== "false";
}
export async function setMostrarNotasAsistencia(valor: boolean): Promise<void> {
  await saveSettings({ mostrarNotasAsistencia: String(valor) });
}

/* Columnas de notas (por materia y año lectivo) */
export async function getNotasConfig(materiaId: number, anioLectivo: number): Promise<NotasConfig> {
  const settings = await getSettings();
  const config = parseNotasConfig(settings[configClave(materiaId, anioLectivo)]);
  _notasConfig = config;
  return config;
}
export async function saveNotasConfig(materiaId: number, anioLectivo: number, config: NotasConfig): Promise<void> {
  await saveSettings({ [configClave(materiaId, anioLectivo)]: serializeNotasConfig(config) });
  _notasConfig = config;
}
/** Quita una columna: borra sus notas en la materia/año indicados (no toca N.A). */
export async function clearNotaColumn(
  materiaId: number, anioLectivo: number, campo: string, cuatri: CuatriInt = 1,
): Promise<number> {
  if (esIdNota(campo)) return clearNotaColumna(materiaId, anioLectivo, cuatri, campo);
  const { data, error } = await supabase.from("alumnos")
    .select(`id, ${campo}`)
    .eq("materiaId", materiaId)
    .eq("anioLectivo", anioLectivo);
  if (error) throw error;
  const ids = (data ?? []).filter((r: any) => r[campo] !== null).map((r: any) => r.id);
  if (ids.length) {
    const { error: updateError } = await supabase.from("alumnos").update({ [campo]: null }).in("id", ids);
    if (updateError) throw updateError;
  }
  return ids.length;
}

/** Borra un cuatrimestre completo sin quitar columnas de la configuración. */
export async function clearNotasCuatri(materiaId: number, anioLectivo: number, config: NotasConfig, cuatri: CuatriInt): Promise<number> {
  const campos = cuatri === 1 ? [...config.campos1, ...config.notas1] : [...config.campos2, ...config.notas2];
  const ids = cuatri === 1 ? config.ints1 : config.ints2;
  let borradas = 0;
  for (const campo of campos) borradas += await clearNotaColumn(materiaId, anioLectivo, campo, cuatri);
  await clearIntensificacion(materiaId, anioLectivo, cuatri);
  for (const id of ids) await clearIntensificacionColumna(materiaId, anioLectivo, cuatri, id);
  return borradas;
}
export async function clearNotasAnio(materiaId: number, anioLectivo: number, config: NotasConfig): Promise<number> {
  const uno = await clearNotasCuatri(materiaId, anioLectivo, config, 1);
  const dos = await clearNotasCuatri(materiaId, anioLectivo, config, 2);
  return uno + dos;
}

/* Intensificación (por alumno, materia, año y cuatrimestre) */
export async function clearIntensificacion(materiaId: number, anioLectivo: number, cuatri: CuatriInt): Promise<void> {
  await saveSettings({ [claveIntensificacion(materiaId, anioLectivo, cuatri)]: "{}" });
  if (cuatri === 1) _intensificacion1 = {};
  else _intensificacion2 = {};
}
export async function getIntensificacion(materiaId: number, anioLectivo: number, cuatri: CuatriInt, alumnoId: number): Promise<number | null> {
  const settings = await getSettings();
  return parseIntensificaciones(settings[claveIntensificacion(materiaId, anioLectivo, cuatri)])[alumnoId] ?? null;
}
export async function saveIntensificacion(materiaId: number, anioLectivo: number, cuatri: CuatriInt, alumnoId: number, valor: number | null): Promise<void> {
  const clave = claveIntensificacion(materiaId, anioLectivo, cuatri);
  const settings = await getSettings();
  const map = parseIntensificaciones(settings[clave]);
  if (valor === null) delete map[alumnoId];
  else map[alumnoId] = valor;
  await saveSettings({ [clave]: serializeIntensificaciones(map) });
  if (cuatri === 1) _intensificacion1 = map;
  else _intensificacion2 = map;
}

export async function clearIntensificacionColumna(
  materiaId: number, anioLectivo: number, cuatri: CuatriInt, id: string,
): Promise<void> {
  await saveSettings({ [claveIntensificacionColumna(materiaId, anioLectivo, cuatri, id)]: "{}" });
  const dest = cuatri === 1 ? _ints1 : _ints2;
  delete dest[id];
}

export async function saveIntensificacionColumna(
  materiaId: number, anioLectivo: number, cuatri: CuatriInt, id: string, alumnoId: number, valor: number | null,
): Promise<void> {
  const clave = claveIntensificacionColumna(materiaId, anioLectivo, cuatri, id);
  const settings = await getSettings();
  const map = parseIntensificaciones(settings[clave]);
  if (valor === null) delete map[alumnoId];
  else map[alumnoId] = valor;
  await saveSettings({ [clave]: serializeIntensificaciones(map) });
  (cuatri === 1 ? _ints1 : _ints2)[id] = map;
}

/** Notas agregadas: mismo esquema que las Int., pero no intervienen como Int. */
export async function clearNotaColumna(
  materiaId: number, anioLectivo: number, cuatri: CuatriInt, id: string,
): Promise<number> {
  await saveSettings({ [claveNotaColumna(materiaId, anioLectivo, cuatri, id)]: "{}" });
  const dest = cuatri === 1 ? _notas1 : _notas2;
  const n = Object.keys(dest[id] ?? {}).length;
  delete dest[id];
  return n;
}

export async function saveNotaColumna(
  materiaId: number, anioLectivo: number, cuatri: CuatriInt, id: string, alumnoId: number, valor: number | null,
): Promise<void> {
  const clave = claveNotaColumna(materiaId, anioLectivo, cuatri, id);
  const settings = await getSettings();
  const map = parseNotasExtras(settings[clave]);
  if (valor === null) delete map[alumnoId];
  else map[alumnoId] = valor;
  await saveSettings({ [clave]: serializeNotasExtras(map) });
  (cuatri === 1 ? _notas1 : _notas2)[id] = map;
}

/* Backup */
const BACKUP_TABLES = [
  "escuelas", "cursos", "materias", "alumnos", "historialCambio",
  "formLinks", "settings", "agenda", "asistencias",
] as const;

export async function importBackup(file: File): Promise<void> {
  const json = JSON.parse(await file.text());
  // La RPC valida las 9 tablas y hace borrado + inserción en una sola transacción.
  const { error } = await supabase.rpc("restore_backup", { p_data: json });
  if (error) throw error;
}
export async function exportBackup(): Promise<void> {
  const data: Record<string, any> = { version: 1, exportadoAt: new Date().toISOString() };
  for (const table of BACKUP_TABLES) {
    const { data: rows, error } = await supabase.from(table).select("*");
    if (error) throw error;
    data[table] = rows ?? [];
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `backup_${fechaISO(new Date())}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/* Form Links */
export async function generateFormLink(escuelaId: number, cursoId: number, materiaId: number, anioLectivo: number): Promise<FormLink> {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, b => b.toString(36).padStart(2, "0")).join("");
  const { data, error } = await supabase.from("formLinks").insert({ token, escuelaId, cursoId, materiaId, anioLectivo }).select().single();
  if (error) throw error;
  return data;
}
export async function getFormLink(token: string): Promise<FormLink | null> {
  const { data, error } = await supabase.from("formLinks").select("*").eq("token", token).single();
  if (error) {
    // PGRST116 = "no rows": link inválido. Cualquier otro error es de red/DB.
    if (error.code === "PGRST116") return null;
    throw error;
  }
  return data;
}
export async function submitForm(token: string, apellido: string, nombre: string): Promise<{ duplicado: boolean; message: string }> {
  // La RPC valida el token y bloquea duplicados concurrentes en el servidor.
  const { data, error } = await supabase.rpc("submit_form", {
    p_token: token,
    p_apellido: apellido,
    p_nombre: nombre,
    p_pc: "",
  });
  if (error) throw error;
  const row: any = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("Respuesta inválida del servidor");
  return { duplicado: Boolean(row.duplicado), message: String(row.mensaje) };
}
export async function pollFormCount(link: FormLink): Promise<number> {
  const { count, error } = await supabase.from("alumnos").select("id", { count: "exact", head: true }).eq("escuelaId", link.escuelaId).eq("cursoId", link.cursoId).eq("materiaId", link.materiaId).eq("anioLectivo", link.anioLectivo);
  if (error) throw error;
  return count ?? 0;
}

/* Import / Export */
import * as XLSX from "xlsx";

export async function importExcel(file: File, escuelaId: number, cursoId: number, materiaId: number, anioLectivo?: number): Promise<{ imported: number; errors: string[] }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
  const errors: string[] = [];
  let imported = 0;
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row[0]) continue;
    const nombre = String(row[0] || "").trim().toUpperCase();
    if (!nombre) continue;
    try {
      const alumno: any = { apellidoNombre: nombre, escuelaId, cursoId, materiaId, anioLectivo: anioLectivo || new Date().getFullYear() };
      if (row[1]) alumno.nota1 = parseFloat(row[1]);
      if (row[2]) alumno.nota2 = parseFloat(row[2]);
      if (row[3]) alumno.nota3 = parseFloat(row[3]);
      if (row[4]) alumno.nota4 = parseFloat(row[4]);
      if (row[5]) alumno.nota5 = parseFloat(row[5]);
      if (row[6]) alumno.nota6 = parseFloat(row[6]);
      const { error } = await supabase.from("alumnos").insert(alumno);
      if (error) errors.push(`Fila ${i + 1}: ${error.message}`);
      else imported++;
    } catch (e: any) { errors.push(`Fila ${i + 1}: ${e.message}`); }
  }
  return { imported, errors };
}

export async function importList(list: string, escuelaId: number, cursoId: number, materiaId: number, anioLectivo: number): Promise<{ imported: number; errors: string[] }> {
  const lines = list.split("\n").map(l => l.trim()).filter(l => l);
  const errors: string[] = [];
  let imported = 0;
  for (const line of lines) {
    try {
      const apellidoNombre = line.toUpperCase().trim();
      const { error } = await supabase.from("alumnos").insert({ apellidoNombre, escuelaId, cursoId, materiaId, anioLectivo });
      if (error) errors.push(`${apellidoNombre}: ${error.message}`);
      else imported++;
    } catch (e: any) { errors.push(`${line}: ${e.message}`); }
  }
  return { imported, errors };
}

/* Asistencias */
export async function getAsistenciasDelAnio(materiaId: number, anio: number): Promise<Asistencia[]> {
  const start = `${anio}-01-01`;
  const end = `${anio}-12-31`;
  const { data, error } = await supabase.from("asistencias")
    .select("*").eq("materiaId", materiaId).gte("fecha", start).lte("fecha", end);
  if (error) throw error;
  return data ?? [];
}
export async function getAsistenciasDelMes(materiaId: number, anio: number, mes: number): Promise<Asistencia[]> {
  const start = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const endDate = new Date(anio, mes, 0);
  const end = `${anio}-${String(mes).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;
  const { data, error } = await supabase.from("asistencias")
    .select("*").eq("materiaId", materiaId).gte("fecha", start).lte("fecha", end);
  if (error) throw error;
  return data ?? [];
}
export async function saveAsistenciasBatch(records: { alumnoId: number; materiaId: number; fecha: string; estado: string }[]): Promise<void> {
  const { error } = await supabase.from("asistencias").upsert(records, { onConflict: "alumnoId,materiaId,fecha" });
  if (error) throw error;
}

export async function getAttendanceGrades(materiaId: number, anio: number, dia?: string): Promise<Map<number, { na1: number | null; na2: number | null }>> {
  const { data, error } = await supabase.from("asistencias")
    .select("alumnoId, fecha, estado")
    .eq("materiaId", materiaId)
    .gte("fecha", `${anio}-01-01`)
    .lte("fecha", `${anio}-12-31`);
  if (error) throw error;
  if (!data || data.length === 0) return new Map();

  const estados = new Map<string, string>();
  const alumnos = new Set<number>();
  const registradas = new Set<string>();
  for (const a of data) {
    estados.set(`${a.alumnoId}:${a.fecha}`, a.estado);
    alumnos.add(a.alumnoId);
    registradas.add(a.fecha);
  }

  const registradasEn = (semestre: 1 | 2) => [...registradas].filter(f => {
    const m = mesDeFecha(f);
    return semestre === 1 ? m >= 3 && m <= 7 : m >= 8 && m <= 12;
  });
  const programadas1 = dia ? fechasDeCursada(anio, [3, 4, 5, 6, 7], dia) : [];
  const programadas2 = dia ? fechasDeCursada(anio, [8, 9, 10, 11, 12], dia) : [];

  function calcGrade(id: number, programadas: string[], conRegistro: string[]): number | null {
    // Sin día de cursada configurado se usan como denominador solo las fechas registradas.
    const fechas = programadas.length ? programadas : conRegistro;
    if (!fechas.length) return null;
    if (!fechas.some(f => estados.has(`${id}:${f}`))) return null;
    let total = 0;
    let presentes = 0;
    for (const f of fechas) {
      const estado = estados.get(`${id}:${f}`) || "";
      if (estado === "F") continue; // feriado: no cuenta en el denominador
      total++;
      if (esEstadoPresente(estado)) presentes++;
    }
    if (!total) return null;
    return Math.round((presentes / total) * 10 * 100) / 100;
  }

  const r1 = registradasEn(1);
  const r2 = registradasEn(2);
  const result = new Map<number, { na1: number | null; na2: number | null }>();
  for (const id of alumnos) {
    result.set(id, { na1: calcGrade(id, programadas1, r1), na2: calcGrade(id, programadas2, r2) });
  }
  return result;
}

/* Agenda */
export async function getAgenda(materiaId: number): Promise<AgendaItem[]> {
  const { data, error } = await supabase.from("agenda")
    .select("*").eq("materiaId", materiaId).order("fecha", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function saveAgendaItem(item: { materiaId: number; titulo: string; descripcion?: string; fecha: string; tipo: "evaluacion" | "entrega" }): Promise<AgendaItem> {
  const { data, error } = await supabase.rpc("insert_agenda", {
    materia_id: item.materiaId,
    tit: item.titulo,
    descr: item.descripcion || "",
    f: item.fecha,
    t: item.tipo,
  });
  if (error) throw error;
  // La RPC devuelve SETOF agenda: Supabase entrega un array.
  const row: any = Array.isArray(data) ? data[0] : data;
  return row as AgendaItem;
}

export async function updateAgendaItem(id: number, item: { titulo?: string; descripcion?: string; fecha?: string; tipo?: "evaluacion" | "entrega" }): Promise<void> {
  const { error } = await supabase.rpc("update_agenda", {
    item_id: id,
    tit: item.titulo || "",
    descr: item.descripcion || "",
    f: item.fecha || "",
    t: item.tipo || "evaluacion",
  });
  if (error) throw error;
}

export async function deleteAgendaItem(id: number): Promise<void> {
  const { error } = await supabase.rpc("delete_agenda", { item_id: id });
  if (error) throw error;
}

export async function toggleAgendaDone(id: number, done: boolean): Promise<void> {
  const { error } = await supabase.rpc("toggle_agenda_done", { item_id: id, val: done });
  if (error) throw error;
}
