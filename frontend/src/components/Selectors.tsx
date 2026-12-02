import { useState, useRef, useEffect } from "react";
import type { Escuela, Curso, Materia } from "../types";
import { findSchoolTheme } from "../data/schoolThemes";
import { Search, Gear, Pencil } from "./Icons";

interface Props {
  escuelas: Escuela[];
  cursos: Curso[];
  materias: Materia[];
  escuelaId: number | "";
  cursoId: number | "";
  materiaId: number | "";
  search: string;
  onEscuelaChange: (id: number | "") => void;
  onCursoChange: (id: number | "") => void;
  onMateriaChange: (id: number | "") => void;
  onSearchChange: (s: string) => void;
  onAdminEscuela: () => void;
  onEditEscuela: (id: number) => void;
  onAdminCurso: () => void;
  onAdminMateria: () => void;
}

export default function Selectors({
  escuelas, cursos, materias,
  escuelaId, cursoId, materiaId, search,
  onEscuelaChange, onCursoChange, onMateriaChange, onSearchChange,
  onAdminEscuela, onEditEscuela, onAdminCurso, onAdminMateria,
}: Props) {
  const s: React.CSSProperties = {
    backgroundColor: "var(--bg-card)", color: "var(--text-primary)", borderColor: "var(--border-color)",
  };

  const [escuelaOpen, setEscuelaOpen] = useState(false);
  const escuelaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (escuelaRef.current && !escuelaRef.current.contains(e.target as Node)) setEscuelaOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const selectedEscuela = escuelas.find(e => e.id === escuelaId);

  function escuelaBadge(nombre: string): { name: string } | undefined {
    const theme = findSchoolTheme(nombre);
    return theme ? { name: theme.id } : undefined;
  }

  // Barra compacta: 1 columna en celular, 2 en tablet y 4 en escritorio.
  // Sin etiquetas arriba: cada control muestra su propio texto guía.
  const controlBase = "h-9 md:h-10 rounded-lg border outline-none transition-colors";
  const gearBase = "h-9 w-9 md:h-10 md:w-10 rounded-lg border hover:bg-[var(--hover-bg)] transition-colors shrink-0 grid place-items-center";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.15fr_0.95fr_1.45fr_1.05fr] gap-2">
      <div className="flex gap-1 min-w-0">
        <div ref={escuelaRef} className="relative flex-1 min-w-0">
          <div role="button" tabIndex={0} onClick={() => setEscuelaOpen(!escuelaOpen)}
            onKeyDown={e => {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setEscuelaOpen(v => !v); }
            }}
            aria-label="Escuela"
            title={selectedEscuela ? `${selectedEscuela.nombre}${selectedEscuela.distrito ? ` · ${selectedEscuela.distrito}` : ""}` : "Seleccionar escuela"}
            className={`${controlBase} px-2.5 text-sm cursor-pointer flex items-center justify-between gap-2 min-w-0`}
            style={s}>
            {selectedEscuela ? (
              <span className="flex items-center gap-1.5 min-w-0">
                {escuelaBadge(selectedEscuela.nombre) && (
                  <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: "var(--accent)" }} />
                )}
                <span className="font-medium truncate">{selectedEscuela.nombre}</span>
              </span>
            ) : <span className="opacity-60 truncate">Escuela</span>}
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={`shrink-0 transition-transform ${escuelaOpen ? "rotate-180" : ""}`}><path d="M3 5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          {escuelaOpen && (
            <div className="absolute z-50 mt-1 w-full rounded-lg border shadow-lg max-h-60 overflow-auto"
              style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)" }}>
              <button onClick={() => { onEscuelaChange(""); setEscuelaOpen(false); }}
                className="w-full text-left px-3 py-2 text-sm hover:bg-[var(--hover-bg)] transition-colors"
                style={{ color: "var(--text-secondary)" }}>Seleccionar escuela</button>
              {escuelas.map(e => {
                const b = escuelaBadge(e.nombre);
                const isSelected = e.id === escuelaId;
                return (
                  <div key={e.id} className="flex items-center group px-3 py-2 transition-colors"
                    style={{
                      backgroundColor: b ? "color-mix(in srgb, var(--accent) 10%, transparent)" : isSelected ? "var(--hover-bg)" : "transparent",
                      borderBottom: b ? "1px solid color-mix(in srgb, var(--accent) 25%, transparent)" : undefined,
                    }}
                    onMouseEnter={ev => { if (b) ev.currentTarget.style.backgroundColor = "color-mix(in srgb, var(--accent) 18%, transparent)"; }}
                    onMouseLeave={ev => { if (b) ev.currentTarget.style.backgroundColor = "color-mix(in srgb, var(--accent) 10%, transparent)"; }}>
                    <button onClick={() => { onEscuelaChange(e.id); setEscuelaOpen(false); }}
                      className="flex-1 text-left transition-colors">
                      <div className="flex items-center gap-2">
                        {b ? <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: "var(--accent)" }} /> : null}
                        <div className="flex flex-col leading-tight">
                          <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{e.nombre}</span>
                          {e.distrito && <span className="text-[10px]" style={{ color: b ? "var(--accent)" : "var(--text-secondary)" }}>{e.distrito}</span>}
                        </div>
                      </div>
                    </button>
                    <button onClick={(ev) => { ev.stopPropagation(); onEditEscuela(e.id); setEscuelaOpen(false); }}
                      className="p-1.5 rounded md:opacity-0 md:group-hover:opacity-100 hover:bg-[var(--hover-bg)] transition-all shrink-0 touch-target"
                      title="Editar escuela" style={{ color: "var(--accent)" }}>
                      <Pencil size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <button onClick={onAdminEscuela} className={gearBase} title="Administrar escuelas" aria-label="Administrar escuelas" style={s}>
          <Gear />
        </button>
      </div>

      <div className="flex gap-1 min-w-0">
        <select value={cursoId} onChange={e => onCursoChange(e.target.value ? Number(e.target.value) : "")}
          disabled={!escuelaId}
          aria-label="Curso" title="Curso"
          className={`${controlBase} flex-1 min-w-0 px-2 md:px-3 text-sm focus:ring-2 focus:ring-[var(--accent)] disabled:opacity-50 cursor-pointer`}
          style={s}>
          <option value="">Curso</option>
          {cursos.map(c => <option key={c.id} value={c.id}>{c.nombre} {c.turno ? `(${c.turno})` : ""}</option>)}
        </select>
        <button onClick={onAdminCurso} className={gearBase} title="Administrar cursos" aria-label="Administrar cursos" style={s}>
          <Gear />
        </button>
      </div>

      <div className="flex gap-1 min-w-0">
        <select value={materiaId} onChange={e => {
          if (e.target.value === "__add__") { onAdminMateria(); return; }
          onMateriaChange(e.target.value ? Number(e.target.value) : "");
        }}
          disabled={!cursoId}
          aria-label="Materia" title="Materia"
          className={`${controlBase} flex-1 min-w-0 px-2 md:px-3 text-sm focus:ring-2 focus:ring-[var(--accent)] disabled:opacity-50 cursor-pointer`}
          style={s}>
          <option value="">Materia</option>
          {materias.map(m => <option key={m.id} value={m.id}>
            {m.nombre}{m.dia ? ` — ${m.dia}` : ""}{m.turno ? ` (${m.turno})` : ""}
          </option>)}
          <option value="__add__" className="font-semibold" style={{ color: "var(--accent)" }}>+ Agregar nueva materia</option>
        </select>
        <button onClick={onAdminMateria} className={gearBase} title="Administrar materias" aria-label="Administrar materias" style={s}>
          <Gear />
        </button>
      </div>

      <div className="relative min-w-0">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--text-secondary)" }}><Search /></span>
        <input type="text" value={search} onChange={e => onSearchChange(e.target.value)}
          placeholder="Buscar alumno"
          aria-label="Buscar alumno" title="Buscar alumno"
          className={`${controlBase} w-full pl-8 md:pl-9 pr-3 text-sm focus:ring-2 focus:ring-[var(--accent)]`}
          style={s} />
      </div>
    </div>
  );
}
