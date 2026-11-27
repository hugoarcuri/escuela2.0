/** Notas adicionales por alumno, guardadas en settings (no ocupan nota1…nota6). */

import type { CuatriInt } from "./intensificacion";

export function claveNotaColumna(
  materiaId: number, anioLectivo: number, cuatri: CuatriInt, id: string,
): string {
  return `nota_${cuatri}_${id}_${materiaId}_${anioLectivo}`;
}

/** Acepta mapas { "3": 7 } o listas [{ alumnoId: 3, valor: 7 }]. */
export function parseNotasExtras(valor?: string | null): Record<number, number> {
  const out: Record<number, number> = {};
  if (!valor) return out;
  try {
    const raw = JSON.parse(valor);
    const entries: [string, unknown][] = Array.isArray(raw)
      ? raw.map((r: any) => [String(r?.alumnoId ?? r?.id ?? ""), r?.valor ?? r?.nota])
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

export function serializeNotasExtras(map: Record<number, number>): string {
  return JSON.stringify(map);
}
