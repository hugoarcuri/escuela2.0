/** Configuración de columnas de notas por materia y año lectivo. */

export type CampoNota = "nota1" | "nota2" | "nota3" | "nota4" | "nota5" | "nota6";

export const CAMPOS_1C: CampoNota[] = ["nota1", "nota2", "nota3"];
export const CAMPOS_2C: CampoNota[] = ["nota4", "nota5", "nota6"];
export const TODOS_CAMPOS: CampoNota[] = [...CAMPOS_1C, ...CAMPOS_2C];

export const LABELS_DEFAULT: Record<CampoNota, string> = {
  nota1: "N 1", nota2: "N 2", nota3: "N 3",
  nota4: "N 4", nota5: "N 5", nota6: "N 6",
};

/** Columnas Int. adicionales. La Int. fija de siempre no se cuenta acá. */
export const MAX_INTS_POR_CUATRI = 8;
export const RE_ID_INT = /^i[1-9]\d*$/;

export function esIdInt(v: unknown): v is string {
  return typeof v === "string" && RE_ID_INT.test(v);
}

export function labelInt(id: string): string {
  const n = Number(id.slice(1));
  return Number.isInteger(n) && n > 0 ? `Int. ${n}` : "Int.";
}

export function siguienteIdInt(activos: string[]): string | null {
  for (let n = 1; n <= MAX_INTS_POR_CUATRI; n++) {
    if (!activos.includes(`i${n}`)) return `i${n}`;
  }
  return null;
}

/** Notas adicionales (sin cupo fijo). Se guardan en settings, como las Int. */
export const MAX_NOTAS_POR_CUATRI = 30;
export const RE_ID_NOTA = /^n[1-9]\d*$/;

export function esIdNota(v: unknown): v is string {
  return typeof v === "string" && RE_ID_NOTA.test(v);
}

export function labelNota(id: string): string {
  const n = Number(id.slice(1));
  return Number.isInteger(n) && n > 0 ? `N ${n}` : "N";
}

export function siguienteIdNota(activos: string[]): string | null {
  for (let n = 1; n <= MAX_NOTAS_POR_CUATRI; n++) {
    if (!activos.includes(`n${n}`)) return `n${n}`;
  }
  return null;
}

export interface NotasConfig {
  /** Campos históricos nota1…nota6 (se mantienen por compatibilidad). */
  campos1: CampoNota[];
  campos2: CampoNota[];
  /** Notas agregadas, sin límite de 6. */
  notas1: string[];
  notas2: string[];
  ints1: string[];
  ints2: string[];
  labels: Record<string, string>;
}

export function defaultNotasConfig(): NotasConfig {
  return {
    campos1: [...CAMPOS_1C], campos2: [...CAMPOS_2C],
    notas1: [], notas2: [], ints1: [], ints2: [], labels: {},
  };
}

/** Todas las notas visibles de un cuatrimestre, en orden. */
export function notasDe(config: NotasConfig, cuatri: 1 | 2): string[] {
  return cuatri === 1
    ? [...config.campos1, ...config.notas1]
    : [...config.campos2, ...config.notas2];
}

/** Espacio reservado antes de Inf: al agregar notas se va achicando en vez de correr la división. */
export const RESERVA_NOTAS_POR_CUATRI = 3;
export const ANCHO_COL_NOTA = 32;

export function reservaNotas(config: NotasConfig, cuatri: 1 | 2): number {
  const extras = cuatri === 1 ? config.notas1.length : config.notas2.length;
  return Math.max(0, RESERVA_NOTAS_POR_CUATRI - extras) * ANCHO_COL_NOTA;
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
    const filtrarIds = (arr: unknown, valido: (v: unknown) => boolean, max: number): string[] => {
      if (!Array.isArray(arr)) return [];
      return Array.from(new Set(arr.filter(valido) as string[])).slice(0, max);
    };
    const labelsRaw = raw.labels;
    const labels: Record<string, string> = {};
    if (labelsRaw && typeof labelsRaw === "object") {
      for (const [k, v] of Object.entries(labelsRaw)) {
        if (((TODOS_CAMPOS as string[]).includes(k) || esIdNota(k) || esIdInt(k)) && typeof v === "string" && v.trim()) {
          labels[k] = v.trim().slice(0, 30);
        }
      }
    }
    return {
      campos1: filtrar(raw.campos1, CAMPOS_1C, CAMPOS_1C),
      campos2: filtrar(raw.campos2, CAMPOS_2C, CAMPOS_2C),
      notas1: filtrarIds(raw.notas1, esIdNota, MAX_NOTAS_POR_CUATRI),
      notas2: filtrarIds(raw.notas2, esIdNota, MAX_NOTAS_POR_CUATRI),
      ints1: filtrarIds(raw.ints1, esIdInt, MAX_INTS_POR_CUATRI),
      ints2: filtrarIds(raw.ints2, esIdInt, MAX_INTS_POR_CUATRI),
      labels,
    };
  } catch {
    return defaultNotasConfig();
  }
}

export function serializeNotasConfig(config: NotasConfig): string {
  return JSON.stringify(config);
}

export function labelDe(config: NotasConfig, campo: string): string {
  if (config.labels[campo]) return config.labels[campo];
  if (LABELS_DEFAULT[campo as CampoNota]) return LABELS_DEFAULT[campo as CampoNota];
  if (esIdNota(campo)) {
    const i1 = config.notas1.indexOf(campo);
    if (i1 >= 0) return `N ${config.campos1.length + i1 + 1}`;
    const i2 = config.notas2.indexOf(campo);
    if (i2 >= 0) return `N ${config.campos1.length + config.campos2.length + i2 + 1}`;
    return labelNota(campo);
  }
  if (esIdInt(campo)) return labelInt(campo);
  return campo;
}

/** Primer campo libre: ni activo en este cuatrimestre ni usado en el otro. */
export function siguienteCampo(activos: CampoNota[], excluidos: CampoNota[] = []): CampoNota | null {
  const usados = new Set<CampoNota>([...activos, ...excluidos]);
  return TODOS_CAMPOS.find(c => !usados.has(c)) ?? null;
}

/** Ancho exacto de la columna de nombre según el texto más ancho (incluido el encabezado). */
export function anchoNombre(alumnos: { apellidoNombre: string }[]): number {
  const textos = ["Apellido y Nombre", ...alumnos.map(a => a.apellidoNombre || "")];
  // Botón "R" (20 px) + margen (6 px) + padding de celda (4 px) + borde (1 px) + margen de seguridad.
  const extra = 44;
  if (typeof document !== "undefined") {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.font = '500 14px Inter, "Segoe UI", system-ui, -apple-system, sans-serif';
      const masAncho = textos.reduce((max, t) => Math.max(max, ctx.measureText(t).width), 0);
      return Math.ceil(masAncho) + extra;
    }
  }
  const masLargo = textos.reduce((max, t) => t.length > max.length ? t : max, "");
  return masLargo.length * 8 + extra;
}
