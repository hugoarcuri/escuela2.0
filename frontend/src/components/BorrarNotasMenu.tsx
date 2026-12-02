import { useEffect, useState } from "react";
import {
  clearIntensificacion, clearIntensificacionColumna,
  clearNotasAnio, clearNotasCuatri, clearNotaColumn,
} from "../api";
import { labelDe } from "../lib/notasConfig";
import type { NotasConfig } from "../lib/notasConfig";
import type { CuatriInt } from "../lib/intensificacion";
import { useConfirm } from "./Modals";

interface Props {
  materiaId: number;
  anioLectivo: number;
  config: NotasConfig;
  onDone: (msg: string) => void;
}

export default function BorrarNotasMenu({ materiaId, anioLectivo, config, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const opciones = [
    ...config.campos1.map(c => ({ valor: c, texto: `1°C · ${labelDe(config, c)}` })),
    ...config.notas1.map(id => ({ valor: `nota1:${id}`, texto: `1°C · ${labelDe(config, id)}` })),
    { valor: "intensificacion1", texto: "1°C · Int. (fija)" },
    ...config.ints1.map(id => ({ valor: `int1:${id}`, texto: `1°C · ${labelDe(config, id)}` })),
    ...config.campos2.map(c => ({ valor: c, texto: `2°C · ${labelDe(config, c)}` })),
    ...config.notas2.map(id => ({ valor: `nota2:${id}`, texto: `2°C · ${labelDe(config, id)}` })),
    { valor: "intensificacion2", texto: "2°C · Int. (fija)" },
    ...config.ints2.map(id => ({ valor: `int2:${id}`, texto: `2°C · ${labelDe(config, id)}` })),
  ];
  const [campo, setCampo] = useState(opciones[0]?.valor ?? "nota1");
  const { confirm, modal: confirmModal } = useConfirm();

  useEffect(() => {
    if (opciones.length && !opciones.some(o => o.valor === campo)) setCampo(opciones[0].valor);
  }, [config, campo]);

  function borrarColumnaSeleccionada(): Promise<unknown> {
    if (campo === "intensificacion1" || campo === "intensificacion2") {
      const cuatri: CuatriInt = campo === "intensificacion1" ? 1 : 2;
      return clearIntensificacion(materiaId, anioLectivo, cuatri);
    }
    if (campo.startsWith("int1:") || campo.startsWith("int2:")) {
      const [prefijo, id] = campo.split(":");
      const cuatri: CuatriInt = prefijo === "int1" ? 1 : 2;
      return clearIntensificacionColumna(materiaId, anioLectivo, cuatri, id);
    }
    if (campo.startsWith("nota1:") || campo.startsWith("nota2:")) {
      const [prefijo, id] = campo.split(":");
      const cuatri: CuatriInt = prefijo === "nota1" ? 1 : 2;
      return clearNotaColumn(materiaId, anioLectivo, id, cuatri);
    }
    return clearNotaColumn(materiaId, anioLectivo, campo);
  }

  async function borrar(pregunta: string, accion: () => Promise<unknown>, ok: string) {
    setOpen(false);
    if (!await confirm(pregunta)) return;
    try {
      await accion();
      onDone(ok);
    } catch {
      onDone("✗ Error al borrar");
    }
  }

  const item: React.CSSProperties = {
    display: "block", width: "100%", textAlign: "left",
    padding: "7px 8px", borderRadius: 6, fontSize: "0.8125rem",
    color: "var(--danger)", background: "transparent", border: "none", cursor: "pointer",
  };
  const seleccionada = opciones.find(o => o.valor === campo)?.texto ?? campo;

  return (
    <div className="relative">
      <button onClick={() => setOpen(v => !v)} className="btn btn-secondary btn-tool" title="Borrar notas">Borrar notas</button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 z-50 w-64 rounded-lg p-2 shadow-lg"
            style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-color)" }}>
            {opciones.length > 0 ? (
              <div className="flex gap-1 mb-1">
                <select value={campo} onChange={e => setCampo(e.target.value)}
                  className="input !py-1 !text-xs flex-1" title="Columna a borrar">
                  {opciones.map(o => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
                </select>
                <button onClick={() => void borrar(
                  `¿Borrar las notas de ${seleccionada}?`,
                  () => borrarColumnaSeleccionada(),
                  "✓ Columna borrada",
                )} className="btn btn-danger btn-xs">Borrar columna</button>
              </div>
            ) : (
              <p className="text-xs mb-1" style={{ color: "var(--text-secondary)" }}>Sin columnas activas</p>
            )}
            <button style={item} onMouseOver={e => e.currentTarget.style.background = "var(--hover-bg)"}
              onMouseOut={e => e.currentTarget.style.background = "transparent"}
              onClick={() => void borrar("¿Borrar el 1er cuatrimestre? Incluye Int.",
                () => clearNotasCuatri(materiaId, anioLectivo, config, 1), "✓ 1er cuatrimestre borrado")}>
              Borrar 1 cuatrimestre
            </button>
            <button style={item} onMouseOver={e => e.currentTarget.style.background = "var(--hover-bg)"}
              onMouseOut={e => e.currentTarget.style.background = "transparent"}
              onClick={() => void borrar("¿Borrar el 2do cuatrimestre? Incluye Int.",
                () => clearNotasCuatri(materiaId, anioLectivo, config, 2), "✓ 2do cuatrimestre borrado")}>
              Borrar 2 cuatrimestre
            </button>
            <button style={{ ...item, fontWeight: 700 }} onMouseOver={e => e.currentTarget.style.background = "var(--hover-bg)"}
              onMouseOut={e => e.currentTarget.style.background = "transparent"}
              onClick={() => void borrar("¿Borrar todas las notas del año? Incluye Int.",
                () => clearNotasAnio(materiaId, anioLectivo, config), "✓ Año borrado")}>
              Borrar el año
            </button>
          </div>
        </>
      )}
      {confirmModal}
    </div>
  );
}
