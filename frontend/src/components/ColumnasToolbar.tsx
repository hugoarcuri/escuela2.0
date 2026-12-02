import { useState } from "react";
import {
  clearIntensificacionColumna, clearNotaColumn, saveNotasConfig,
} from "../api";
import { labelDe, siguienteIdInt, siguienteIdNota } from "../lib/notasConfig";
import type { NotasConfig } from "../lib/notasConfig";
import type { CuatriInt } from "../lib/intensificacion";
import { useConfirm } from "./Modals";

interface Props {
  materiaId: number;
  anioLectivo: number;
  config: NotasConfig;
  onChange: (config: NotasConfig) => void;
  onDone: (msg: string) => void;
}

export default function ColumnasToolbar({ materiaId, anioLectivo, config, onChange, onDone }: Props) {
  const [cuatri, setCuatri] = useState<CuatriInt>(1);
  const [menu, setMenu] = useState<"nota" | "int" | null>(null);
  const { confirm, modal: confirmModal } = useConfirm();

  const notas = cuatri === 1 ? [...config.campos1, ...config.notas1] : [...config.campos2, ...config.notas2];
  const ints = cuatri === 1 ? config.ints1 : config.ints2;

  const item: React.CSSProperties = {
    display: "block", width: "100%", textAlign: "left",
    padding: "6px 8px", borderRadius: 6, fontSize: "0.8125rem",
    color: "var(--text-primary)", background: "transparent", border: "none", cursor: "pointer",
  };

  async function guardar(next: NotasConfig, ok: string) {
    try {
      await saveNotasConfig(materiaId, anioLectivo, next);
      onChange(next);
      onDone(ok);
    } catch {
      onDone("✗ Error al guardar");
    }
  }

  async function agregar(tipo: "nota" | "int") {
    setMenu(null);
    const activos = tipo === "nota" ? (cuatri === 1 ? config.notas1 : config.notas2) : ints;
    const id = tipo === "nota" ? siguienteIdNota(activos) : siguienteIdInt(activos);
    if (!id) { onDone("✗ No se pueden agregar más columnas"); return; }
    const key = tipo === "nota"
      ? (cuatri === 1 ? "notas1" : "notas2")
      : (cuatri === 1 ? "ints1" : "ints2");
    await guardar({ ...config, [key]: [...activos, id] }, `✓ ${tipo === "nota" ? "Nota" : "Int."} agregada`);
  }

  async function quitar(tipo: "nota" | "int", id: string) {
    setMenu(null);
    if (!await confirm(`¿Quitar ${labelDe(config, id)} y borrar sus valores?`)) return;
    try {
      if (tipo === "nota") await clearNotaColumn(materiaId, anioLectivo, id, cuatri);
      else await clearIntensificacionColumna(materiaId, anioLectivo, cuatri, id);

      const labels = { ...config.labels };
      delete labels[id];
      let next: NotasConfig;
      if (tipo === "nota" && cuatri === 1) {
        next = { ...config, labels, campos1: config.campos1.filter(c => c !== id), notas1: config.notas1.filter(n => n !== id) };
      } else if (tipo === "nota") {
        next = { ...config, labels, campos2: config.campos2.filter(c => c !== id), notas2: config.notas2.filter(n => n !== id) };
      } else if (cuatri === 1) {
        next = { ...config, labels, ints1: config.ints1.filter(i => i !== id) };
      } else {
        next = { ...config, labels, ints2: config.ints2.filter(i => i !== id) };
      }
      await guardar(next, `✓ ${tipo === "nota" ? "Nota" : "Int."} quitada`);
    } catch {
      onDone("✗ Error al quitar la columna");
    }
  }

  function desplegable(tipo: "nota" | "int") {
    const ids = tipo === "nota" ? notas : ints;
    return (
      <>
        <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} />
        <div className="absolute left-0 top-full mt-1 z-50 w-52 rounded-lg p-2 shadow-lg"
          style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-color)" }}>
          <p className="text-[10px] font-semibold uppercase mb-1" style={{ color: "var(--text-secondary)" }}>
            {cuatri === 1 ? "1er cuatrimestre" : "2do cuatrimestre"} · {tipo === "nota" ? "notas" : "Int."}
          </p>
          {ids.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>Sin columnas para quitar</p>
          ) : ids.map(id => (
            <button key={id} style={item}
              onMouseOver={e => e.currentTarget.style.background = "var(--hover-bg)"}
              onMouseOut={e => e.currentTarget.style.background = "transparent"}
              onClick={() => void quitar(tipo, id)}>
              ✕ {labelDe(config, id)}
            </button>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <select value={cuatri} onChange={e => { setCuatri(Number(e.target.value) as CuatriInt); setMenu(null); }}
        className="input !w-auto !min-h-0 !h-9 md:!h-8 !py-0 !text-xs !px-2" title="Cuatrimestre donde agregar o quitar columnas">
        <option value={1}>1° cuatri</option>
        <option value={2}>2° cuatri</option>
      </select>
      <button onClick={() => void agregar("nota")} className="btn btn-primary btn-tool" title="Agregar una nota al cuatrimestre elegido">
        + Nota
      </button>
      <div className="relative">
        <button onClick={() => setMenu(menu === "nota" ? null : "nota")} className="btn btn-danger btn-tool"
          title="Quitar una nota del cuatrimestre elegido">− Nota</button>
        {menu === "nota" && desplegable("nota")}
      </div>
      <button onClick={() => void agregar("int")} className="btn btn-primary btn-tool" title="Agregar una Int. al cuatrimestre elegido">
        + Int.
      </button>
      <div className="relative">
        <button onClick={() => setMenu(menu === "int" ? null : "int")} className="btn btn-danger btn-tool"
          title="Quitar una Int. agregada del cuatrimestre elegido">− Int.</button>
        {menu === "int" && desplegable("int")}
      </div>
      {confirmModal}
    </div>
  );
}
