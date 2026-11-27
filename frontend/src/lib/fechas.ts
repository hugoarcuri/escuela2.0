/** Utilidades de fechas en hora local (evita el desfase UTC de toISOString). */

export const DIAS_MAP: Record<string, number> = {
  Lunes: 1,
  Martes: 2,
  Miércoles: 3,
  Jueves: 4,
  Viernes: 5,
  Sábado: 6,
};

export function fechaISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function hoyISO(): string {
  return fechaISO(new Date());
}

/** Año anterior, actual y siguientes (el default histórico de la DB es 2025). */
export function aniosLectivos(): number[] {
  const actual = new Date().getFullYear();
  return Array.from({ length: 5 }, (_, i) => actual - 1 + i);
}

/** Mes de una fecha 'YYYY-MM-DD' sin parsearla como UTC. */
export function mesDeFecha(fecha: string): number {
  return Number(fecha.slice(5, 7));
}

/** Fechas de cursada para un mes y día de la semana (1 = lunes ... 6 = sábado). */
export function fechasDeCursada(anio: number, meses: number[], diaSemana: string): string[] {
  const dayIndex = DIAS_MAP[diaSemana];
  if (dayIndex === undefined) return [];
  const fechas: string[] = [];
  for (const mes of meses) {
    const ultimoDia = new Date(anio, mes, 0).getDate();
    for (let d = 1; d <= ultimoDia; d++) {
      if (new Date(anio, mes - 1, d).getDay() === dayIndex) {
        fechas.push(`${anio}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
      }
    }
  }
  return fechas;
}

/** Unificado entre la vista de asistencias y el cálculo de notas de asistencia. */
export function esEstadoPresente(estado: string): boolean {
  return estado === "P" || estado === "Lic" || estado === "Paro";
}
