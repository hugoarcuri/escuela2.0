/** Configuración de columnas de notas por materia y año lectivo. */

export type CampoNota = "nota1" | "nota2" | "nota3" | "nota4" | "nota5" | "nota6";

export const CAMPOS_1C: CampoNota[] = ["nota1", "nota2", "nota3"];
export const CAMPOS_2C: CampoNota[] = ["nota4", "nota5", "nota6"];
export const TODOS_CAMPOS: CampoNota[] = [...CAMPOS_1C, ...CAMPOS_2C];

export const LABELS_DEFAULT: Record<CampoNota, string> = {
  nota1: "N 1", nota2: "N 2", nota3: "N 3",
  nota4: "N 4", nota5: "N 5", nota6: "N 6",
};

export interface NotasConfig {
  campos1: CampoNota[];
  campos2: CampoNota[];
  labels: Record<string, string>;
}

export function defaultNotasConfig(): NotasConfig {
  return { campos1: [...CAMPOS_1C], campos2: [...CAMPOS_2C], labels: {} };
}

export function configClave(materiaId: number, anioLectivo: number): string {
  return `notasConfig_${materiaId}_${anioLectivo}`;
}

export function parseNotasConfig(valor?: string | null): NotasConfig {
  if (!valor) return defaultNotasConfig();
  try {
    const raw = JSON.parse(valor);
    if (!raw || typeof raw !== "object") return defaultNotasConfig();
    const filtrar = (arr: unknown, permitidos: CampoNota[], fallback: CampoNota[]): CampoNota[] => {
      if (!Array.isArray(arr)) return [...fallback];
      const lista = arr.filter((c): c is CampoNota =>
        typeof c === "string" && (permitidos as string[]).includes(c));
      // Un array vacío es válido: el usuario puede quitar todas las columnas.
      return Array.from(new Set(lista));
    };
    const labelsRaw = raw.labels;
    const labels: Record<string, string> = {};
    if (labelsRaw && typeof labelsRaw === "object") {
      for (const [k, v] of Object.entries(labelsRaw)) {
        if ((TODOS_CAMPOS as string[]).includes(k) && typeof v === "string" && v.trim()) {
          labels[k] = v.trim().slice(0, 30);
        }
      }
    }
    return {
      campos1: filtrar(raw.campos1, CAMPOS_1C, CAMPOS_1C),
      campos2: filtrar(raw.campos2, CAMPOS_2C, CAMPOS_2C),
      labels,
    };
  } catch {
    return defaultNotasConfig();
  }
}

export function serializeNotasConfig(config: NotasConfig): string {
  return JSON.stringify(config);
}

export function labelDe(config: NotasConfig, campo: CampoNota): string {
  return config.labels[campo] || LABELS_DEFAULT[campo];
}

/** Primer campo libre: ni activo en este cuatrimestre ni usado en el otro. */
export function siguienteCampo(activos: CampoNota[], excluidos: CampoNota[] = []): CampoNota | null {
  const usados = new Set<CampoNota>([...activos, ...excluidos]);
  return TODOS_CAMPOS.find(c => !usados.has(c)) ?? null;
}

/** Ancho sugerido para la columna de nombre, según el contenido visible. */
export function anchoNombre(alumnos: { apellidoNombre: string }[]): number {
  const masLargo = alumnos.reduce((max, a) => Math.max(max, a.apellidoNombre?.length || 0), 14);
  return Math.min(340, Math.max(180, Math.round(masLargo * 7 + 44)));
}
