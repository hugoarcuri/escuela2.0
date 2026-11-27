/** Intensificación por alumno, en cada cuatrimestre (guardada en settings). */

export type CuatriInt = 1 | 2;

export function claveIntensificacion(materiaId: number, anioLectivo: number, cuatri: CuatriInt): string {
  return `intensificacion${cuatri}_${materiaId}_${anioLectivo}`;
}

/** Clave de una columna Int. adicional, configurable por materia/año. */
export function claveIntensificacionColumna(
  materiaId: number, anioLectivo: number, cuatri: CuatriInt, id: string,
): string {
  return `intensificacion_${cuatri}_${id}_${materiaId}_${anioLectivo}`;
}

/** Acepta tanto un mapa { "3": 7 } como un array [{ alumnoId: 3, valor: 7 }]. */
export function parseIntensificaciones(valor?: string | null): Record<number, number> {
  const out: Record<number, number> = {};
  if (!valor) return out;
  try {
    const raw = JSON.parse(valor);
    const entries: [string, unknown][] = Array.isArray(raw)
      ? raw.map((r: any) => [String(r?.alumnoId ?? r?.id ?? ""), r?.valor ?? r?.nota ?? r?.intensificacion])
      : Object.entries(raw ?? {});
    for (const [k, v] of entries) {
      const id = Number(k);
      const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
      if (Number.isInteger(id) && id > 0 && !isNaN(n)) out[id] = Math.round(n * 100) / 100;
    }
  } catch {
    /* valor corrupto: se ignora */
  }
  return out;
}

export function serializeIntensificaciones(map: Record<number, number>): string {
  return JSON.stringify(map);
}
