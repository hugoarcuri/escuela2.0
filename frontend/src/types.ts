import { CAMPOS_1C, CAMPOS_2C, defaultNotasConfig } from "./lib/notasConfig";
import type { CampoNota, NotasConfig } from "./lib/notasConfig";

export interface Escuela {
  id: number; nombre: string; distrito?: string | null; telefono?: string | null;
}
export interface Curso {
  id: number; nombre: string; anio: number; division: string; grupo?: string | null; turno?: string | null; escuelaId: number;
}
export interface Materia {
  id: number; nombre: string; dia?: string; turno?: string; cursoId: number;
}
export interface AlumnoDB {
  id: number; apellidoNombre: string;
  nota1: number | null; nota2: number | null; nota3: number | null;
  nota4: number | null; nota5: number | null; nota6: number | null;
  notaFinalManual: number | null;
  observaciones: string;
  recursante: boolean;
  pc: string | null;
  anioLectivo: number; escuelaId: number; cursoId: number; materiaId: number;
}
export interface Alumno extends AlumnoDB {
  informe1: string | null; nota1C: number | null;
  informe2: string | null; nota2C: number | null;
  notaFinal: number | null;
  situacionFinal: string;
  notaAsistencia1: number | null;
  notaAsistencia2: number | null;
  intensificacion1: number | null;
  intensificacion2: number | null;
  /** Valores de las columnas Int. adicionales, por id de columna. */
  ints1: Record<string, number | null>;
  ints2: Record<string, number | null>;
  /** Menor Int. que efectivamente aprobó cada cuatrimestre (para el tooltip). */
  intEfectiva1: number | null;
  intEfectiva2: number | null;
  /** Valores de las notas agregadas (sin cupo de 6), por id de columna. */
  notas1: Record<string, number | null>;
  notas2: Record<string, number | null>;
}
export interface AlumnoFormData {
  apellidoNombre: string;
  nota1: string; nota2: string; nota3: string;
  nota4: string; nota5: string; nota6: string;
}
export interface EscuelaFormData { nombre: string; distrito: string; telefono: string; }
export interface CursoFormData { anio: string; division: string; grupo: string; turno: string; escuelaId: number; }
export interface MateriaFormData { nombre: string; dia: string; turno: string; cursoId: number; }
export interface HistorialCambio {
  id: number; alumnoId: number; campo: string; valorAnterior: string | null; valorNuevo: string | null; createdAt: string;
}
export interface FormLink {
  id: number; token: string; escuelaId: number; cursoId: number; materiaId: number; anioLectivo: number;
}
export interface Asistencia {
  id: number; alumnoId: number; materiaId: number;
  fecha: string; estado: "P" | "A" | "T" | "Lic" | "F";
}

export function calcNota1C(a: AlumnoDB, campos: CampoNota[] = CAMPOS_1C): number | null {
  const nums = campos.map(c => a[c]).filter((v): v is number => v !== null);
  return nums.length > 0 ? Math.round((nums.reduce((s, v) => s + v, 0) / nums.length) * 100) / 100 : null;
}
export function calcNota2C(a: AlumnoDB, campos: CampoNota[] = CAMPOS_2C): number | null {
  const nums = campos.map(c => a[c]).filter((v): v is number => v !== null);
  return nums.length > 0 ? Math.round((nums.reduce((s, v) => s + v, 0) / nums.length) * 100) / 100 : null;
}
type IntLike = number | null | (number | null)[];

function valoresInt(int: IntLike): number[] {
  const lista = Array.isArray(int) ? int : [int];
  return lista.filter((v): v is number => v !== null && Number.isFinite(v));
}

function menorAprobatoria(vals: number[]): number | null {
  const aptas = vals.filter(v => v >= 4);
  return aptas.length ? Math.min(...aptas) : null;
}

/** Un cuatrimestre aprueba con promedio >= 7 o con cualquier Int. >= 4. */
export function calcAprobadoCuatri(notaC: number | null, int: IntLike): boolean {
  return (notaC !== null && notaC >= 7) || menorAprobatoria(valoresInt(int)) !== null;
}
/**
 * Nota final: si se aprobó por intensificación, vale la menor Int. usada.
 * Si no se intensificó, se mantiene el promedio de ambos cuatrimestres.
 */
export function calcNotaFinal(
  n1c: number | null, n2c: number | null,
  int1: IntLike, int2: IntLike,
  notaFinalManual: number | null, modoManual: boolean,
): number | null {
  if (modoManual && notaFinalManual !== null) return notaFinalManual;
  const v1 = valoresInt(int1);
  const v2 = valoresInt(int2);
  const intensificadas: number[] = [];
  // Sin promedio (no cargó notas) también se considera intensificado si hay Int. válida.
  if (n1c === null || n1c < 7) {
    const m = menorAprobatoria(v1);
    if (m !== null) intensificadas.push(m);
  }
  if (n2c === null || n2c < 7) {
    const m = menorAprobatoria(v2);
    if (m !== null) intensificadas.push(m);
  }
  if (intensificadas.length) return Math.min(...intensificadas);
  return calcPromedio([n1c, n2c]);
}
export function calcPromedio(vals: (number | null)[]): number | null {
  const nums = vals.filter((v): v is number => v !== null);
  return nums.length > 0 ? Math.round((nums.reduce((s, v) => s + v, 0) / nums.length) * 100) / 100 : null;
}
export function calcSituacion(aprobado1: boolean, aprobado2: boolean): string {
  return aprobado1 && aprobado2 ? "Aprobado" : "Desaprobado";
}
export function calcInforme(notaC: number | null, int: IntLike = null): string | null {
  if (calcAprobadoCuatri(notaC, int)) return "TEA";
  if (notaC === null) return null;
  return "TEP";
}
export function mapAlumno(
  a: AlumnoDB, modoManual: boolean, config: NotasConfig = defaultNotasConfig(),
  int1: number | null = null, int2: number | null = null,
  ints1: Record<string, number | null> = {}, ints2: Record<string, number | null> = {},
  notas1: Record<string, number | null> = {}, notas2: Record<string, number | null> = {},
): Alumno {
  const nota1C = calcPromedio([
    ...config.campos1.map(c => a[c]), ...Object.values(notas1),
  ]);
  const nota2C = calcPromedio([
    ...config.campos2.map(c => a[c]), ...Object.values(notas2),
  ]);
  const vals1 = [int1, ...Object.values(ints1)];
  const vals2 = [int2, ...Object.values(ints2)];
  const notaFinal = calcNotaFinal(nota1C, nota2C, vals1, vals2, a.notaFinalManual, modoManual);
  const aprobado1 = calcAprobadoCuatri(nota1C, vals1);
  const aprobado2 = calcAprobadoCuatri(nota2C, vals2);
  return {
    ...a,
    nota1C,
    nota2C,
    notaFinal,
    situacionFinal: calcSituacion(aprobado1, aprobado2),
    informe1: calcInforme(nota1C, vals1),
    informe2: calcInforme(nota2C, vals2),
    notaAsistencia1: null,
    notaAsistencia2: null,
    intensificacion1: int1,
    intensificacion2: int2,
    ints1,
    ints2,
    intEfectiva1: menorAprobatoria(valoresInt(vals1)),
    intEfectiva2: menorAprobatoria(valoresInt(vals2)),
    notas1,
    notas2,
  };
}

export interface AgendaItem {
  id: number;
  materiaId: number;
  titulo: string;
  descripcion: string;
  fecha: string;
  hora: string;
  tipo: "evaluacion" | "entrega";
  done?: boolean;
  googleEventId: string;
}
