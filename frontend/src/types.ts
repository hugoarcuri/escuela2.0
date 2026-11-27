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
/** Un cuatrimestre aprueba con promedio >= 7 o, si dio TEP, con Int. >= 4. */
export function calcAprobadoCuatri(notaC: number | null, int: number | null): boolean {
  return (notaC !== null && notaC >= 7) || (int !== null && int >= 4);
}
/**
 * Nota final: si se aprobó por intensificación, vale la menor Int. usada.
 * Si no se intensificó, se mantiene el promedio de ambos cuatrimestres.
 */
export function calcNotaFinal(
  n1c: number | null, n2c: number | null,
  int1: number | null, int2: number | null,
  notaFinalManual: number | null, modoManual: boolean,
): number | null {
  if (modoManual && notaFinalManual !== null) return notaFinalManual;
  const intensificadas: number[] = [];
  if (n1c !== null && n1c < 7 && int1 !== null && int1 >= 4) intensificadas.push(int1);
  if (n2c !== null && n2c < 7 && int2 !== null && int2 >= 4) intensificadas.push(int2);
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
export function calcInforme(notaC: number | null, int: number | null = null): string | null {
  if (calcAprobadoCuatri(notaC, int)) return "TEA";
  if (notaC === null && (int === null || int < 4)) return null;
  return "TEP";
}
export function mapAlumno(
  a: AlumnoDB, modoManual: boolean, config: NotasConfig = defaultNotasConfig(),
  int1: number | null = null, int2: number | null = null,
): Alumno {
  const nota1C = calcNota1C(a, config.campos1);
  const nota2C = calcNota2C(a, config.campos2);
  const notaFinal = calcNotaFinal(nota1C, nota2C, int1, int2, a.notaFinalManual, modoManual);
  const aprobado1 = calcAprobadoCuatri(nota1C, int1);
  const aprobado2 = calcAprobadoCuatri(nota2C, int2);
  return {
    ...a,
    nota1C,
    nota2C,
    notaFinal,
    situacionFinal: calcSituacion(aprobado1, aprobado2),
    informe1: calcInforme(nota1C, int1),
    informe2: calcInforme(nota2C, int2),
    notaAsistencia1: null,
    notaAsistencia2: null,
    intensificacion1: int1,
    intensificacion2: int2,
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
