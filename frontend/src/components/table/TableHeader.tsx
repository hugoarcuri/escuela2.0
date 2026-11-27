import { useRef, useState } from "react";
import { labelDe } from "../../lib/notasConfig";
import type { NotasConfig } from "../../lib/notasConfig";

interface Props {
  allSelected: boolean;
  onToggleAll: () => void;
  hasRows: boolean;
  config: NotasConfig;
  nameWidth: number;
  autoNameWidth: number;
  mostrarNA: boolean;
  onNameWidthChange: (ancho: number) => void;
  onNameWidthCommit: (ancho: number | null) => void;
  onRename: (campo: string, valor: string) => void;
  onOpenColumns: () => void;
  onAddNota: (cuatri: 1 | 2) => void;
  onAddInt: (cuatri: 1 | 2) => void;
}

interface GroupDef {
  label: string;
  colSpan: number;
  cuatri?: 1 | 2;
  thickLeft?: boolean;
}

interface ColDef {
  key: string;
  label: string;
  tooltip: string;
  campo?: string;
  minW?: number;
  thickLeft?: boolean;
}

const TOOLTIPS: Record<string, string> = {
  "N.A 1": "Nota de Acreditación 1°C",
  "Inf 1": "Informe 1°C",
  "Int. 1": "Intensificación 1°C",
  "1°C": "Promedio 1°C",
  "N.A 2": "Nota de Acreditación 2°C",
  "Inf 2": "Informe 2°C",
  "Int. 2": "Intensificación 2°C",
  "2°C": "Promedio 2°C",
  "N Final": "Nota Final",
  "Sit.": "Situación Final",
  "Obs.": "Observaciones",
};

const limitar = (n: number) => Math.max(120, Math.min(600, Math.round(n)));

export default function TableHeader({
  allSelected, onToggleAll, hasRows, config, nameWidth, autoNameWidth, mostrarNA,
  onNameWidthChange, onNameWidthCommit, onRename, onOpenColumns, onAddNota, onAddInt,
}: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const notaCols = (campos: string[]): ColDef[] => campos.map(campo => ({
    key: campo,
    label: labelDe(config, campo),
    tooltip: labelDe(config, campo),
    campo,
    minW: 32,
  }));
  const naCol = (cuatri: 1 | 2): ColDef => ({
    key: `N.A ${cuatri}`, label: "N.A", tooltip: TOOLTIPS[`N.A ${cuatri}`], minW: 32,
  });
  const intCols = (ids: string[], cuatri: 1 | 2): ColDef[] => ids.map(id => ({
    key: `int${cuatri}:${id}`,
    label: labelDe(config, id),
    tooltip: `Intensificación ${cuatri}°C · ${labelDe(config, id)}`,
    campo: id,
    minW: 30,
  }));

  // Orden tipo RITE: notas, N.A, informe, promedio e Int. al final de cada cuatrimestre.
  const cols: ColDef[] = [
    { key: "", label: "", tooltip: "", minW: 28 },
    { key: "Apellido y Nombre", label: "Apellido y Nombre", tooltip: "Arrastrá el borde para cambiar el ancho", minW: nameWidth },
    ...notaCols([...config.campos1, ...config.notas1]),
    ...(mostrarNA ? [naCol(1)] : []),
    { key: "Inf 1", label: "Inf", tooltip: TOOLTIPS["Inf 1"], minW: 30 },
    { key: "1°C", label: "1°C", tooltip: TOOLTIPS["1°C"], minW: 38 },
    { key: "Int. 1", label: "Int.", tooltip: TOOLTIPS["Int. 1"], minW: 28 },
    ...intCols(config.ints1, 1),
    ...notaCols([...config.campos2, ...config.notas2]),
    ...(mostrarNA ? [naCol(2)] : []),
    { key: "Inf 2", label: "Inf", tooltip: TOOLTIPS["Inf 2"], minW: 30, thickLeft: true },
    { key: "2°C", label: "2°C", tooltip: TOOLTIPS["2°C"], minW: 38 },
    { key: "Int. 2", label: "Int.", tooltip: TOOLTIPS["Int. 2"], minW: 28 },
    ...intCols(config.ints2, 2),
    { key: "N Final", label: "Final", tooltip: TOOLTIPS["N Final"], minW: 40 },
    { key: "Sit.", label: "Sit.", tooltip: TOOLTIPS["Sit."], minW: 44 },
    { key: "Obs.", label: "Obs.", tooltip: TOOLTIPS["Obs."], minW: 48 },
  ];

  const thBase: React.CSSProperties = {
    backgroundColor: "var(--bg-card)",
    borderBottom: "1px solid var(--border-color)",
    borderRight: "1px solid var(--border-color)",
    color: "var(--text-secondary)",
    fontSize: "0.8rem",
    fontWeight: 600,
    whiteSpace: "nowrap",
    padding: "3px 2px",
    textAlign: "center",
  };
  const thLast: React.CSSProperties = { ...thBase, borderRight: "none" };
  const thGroup: React.CSSProperties = {
    ...thBase,
    backgroundColor: "var(--bg-secondary)",
    fontSize: "0.7rem",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.03em",
    padding: "3px 2px",
  };
  const thGroupLast: React.CSSProperties = { ...thGroup, borderRight: "none" };
  const thName: React.CSSProperties = {
    ...thBase, position: "sticky", left: 28, zIndex: 15, textAlign: "left", paddingLeft: 4,
    width: nameWidth, minWidth: nameWidth, maxWidth: nameWidth, overflow: "visible",
  };
  const thCheck: React.CSSProperties = { ...thBase, position: "sticky", left: 0, zIndex: 15 };

  const bloque1 = config.campos1.length + config.notas1.length + (mostrarNA ? 1 : 0) + 2; // notas + N.A + Inf + promedio
  const bloque2 = config.campos2.length + config.notas2.length + (mostrarNA ? 1 : 0) + 2;
  const groups: GroupDef[] = [
    { label: "", colSpan: 2 },
    { label: "Primer cuatrimestre", colSpan: bloque1, cuatri: 1 },
    { label: "Intensificación", colSpan: 1 + config.ints1.length },
    { label: "Segundo cuatrimestre", colSpan: bloque2, cuatri: 2, thickLeft: true },
    { label: "Intensificación", colSpan: 1 + config.ints2.length },
    { label: "Calificación final", colSpan: 3 },
  ];

  function saveEdit(campo: string, input: HTMLInputElement | null) {
    onRename(campo, input?.value || "");
    setEditing(null);
  }

  function startResize(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = nameWidth;
    const move = (ev: PointerEvent) => onNameWidthChange(limitar(startW + ev.clientX - startX));
    const up = (ev: PointerEvent) => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      onNameWidthCommit(limitar(startW + ev.clientX - startX));
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  }

  function resetWidth(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    onNameWidthChange(autoNameWidth);
    onNameWidthCommit(null);
  }

  return (
    <thead>
      <tr>
        {groups.map((g, gi) => {
          const isLast = gi === groups.length - 1;
          const cuatri = g.cuatri;
          const boton: React.CSSProperties = {
            background: "var(--bg-card)", color: "var(--accent)",
            border: "1px solid var(--border-color)", borderRadius: 4,
            fontSize: "0.62rem", fontWeight: 700, lineHeight: 1,
            padding: "1px 3px", cursor: "pointer",
          };
          return (
            <th key={gi} colSpan={g.colSpan}
              style={{
                ...(isLast ? thGroupLast : thGroup),
                position: "sticky", top: 0, zIndex: gi === 0 ? 16 : 12,
                borderLeft: g.thickLeft ? "3px solid var(--accent)" : undefined,
              }}>
              {g.label ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, justifyContent: "center" }}>
                  <span onClick={onOpenColumns} style={{ cursor: "pointer" }} title="Renombrar o quitar columnas">
                    {g.label}
                  </span>
                  {cuatri && (
                    <>
                      <button type="button" style={boton} onClick={() => onAddNota(cuatri)}
                        title={`Agregar nota al ${cuatri === 1 ? "primer" : "segundo"} cuatrimestre`}>+ Nota</button>
                      <button type="button" style={boton} onClick={() => onAddInt(cuatri)}
                        title={`Agregar Int. al ${cuatri === 1 ? "primer" : "segundo"} cuatrimestre`}>+ Int.</button>
                    </>
                  )}
                </span>
              ) : null}
            </th>
          );
        })}
      </tr>
      <tr>
        {cols.map((c, i) => {
          const isLast = i === cols.length - 1;
          const isName = c.key === "Apellido y Nombre";
          const isCheck = c.key === "";
          let style: React.CSSProperties;
          if (isCheck) style = thCheck;
          else if (isName) style = thName;
          else style = isLast ? thLast : thBase;

          return (
            <th key={c.key}
              style={{
                ...style,
                position: isCheck || isName ? style.position as any : "sticky",
                top: isCheck || isName ? style.top as any : 26,
                zIndex: isCheck ? 16 : isName ? 15 : 11,
                minWidth: c.minW || 32,
                borderLeft: c.thickLeft ? "3px solid var(--accent)" : style.borderLeft,
              }}
              title={c.tooltip || undefined}>
              {c.key === "" ? (
                <input type="checkbox" onChange={onToggleAll} checked={allSelected && hasRows} />
              ) : isName ? (
                <>
                  <span style={{ display: "inline-block", maxWidth: nameWidth - 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "bottom" }}>
                    {c.label}
                  </span>
                  <div onPointerDown={startResize} onDoubleClick={resetWidth}
                    title="Arrastrá para redimensionar · doble clic para autoajustar"
                    style={{ position: "absolute", right: -3, top: 0, bottom: 0, width: 7, cursor: "col-resize", zIndex: 20 }} />
                </>
              ) : c.campo && editing === c.key ? (
                <input ref={inputRef} type="text" defaultValue={labelDe(config, c.campo)}
                  onBlur={() => saveEdit(c.campo!, inputRef.current)}
                  onKeyDown={e => {
                    if (e.key === "Enter") saveEdit(c.campo!, inputRef.current);
                    if (e.key === "Escape") setEditing(null);
                  }}
                  className="w-12 px-1 py-0.5 text-xs outline-none border border-[var(--accent)] rounded"
                  style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }}
                  autoFocus />
              ) : (
                <span onClick={() => c.campo && setEditing(c.key)}
                  style={{ cursor: c.campo ? "pointer" : "default" }}>
                  {c.label}
                </span>
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}
