import { useRef, useState } from "react";
import { labelDe } from "../../lib/notasConfig";
import type { CampoNota, NotasConfig } from "../../lib/notasConfig";

interface Props {
  allSelected: boolean;
  onToggleAll: () => void;
  hasRows: boolean;
  config: NotasConfig;
  nameWidth: number;
  onRename: (campo: CampoNota, valor: string) => void;
  onOpenColumns: () => void;
}

interface ColDef {
  key: string;
  label: string;
  tooltip: string;
  campo?: CampoNota;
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

export default function TableHeader({ allSelected, onToggleAll, hasRows, config, nameWidth, onRename, onOpenColumns }: Props) {
  const [editing, setEditing] = useState<CampoNota | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const notaCols = (campos: CampoNota[], segundo: boolean): ColDef[] => campos.map((campo, i) => ({
    key: campo,
    label: labelDe(config, campo),
    tooltip: labelDe(config, campo),
    campo,
    minW: 65,
    thickLeft: segundo && i === 0,
  }));

  const cols: ColDef[] = [
    { key: "", label: "", tooltip: "", minW: 36 },
    { key: "Apellido y Nombre", label: "Apellido y Nombre", tooltip: "Apellido y Nombre del alumno", minW: nameWidth },
    ...notaCols(config.campos1, false),
    { key: "N.A 1", label: "N.A 1", tooltip: TOOLTIPS["N.A 1"], minW: 54 },
    { key: "Inf 1", label: "Inf 1", tooltip: TOOLTIPS["Inf 1"], minW: 50 },
    { key: "Int. 1", label: "Int.", tooltip: TOOLTIPS["Int. 1"], minW: 42 },
    { key: "1°C", label: "1°C", tooltip: TOOLTIPS["1°C"], minW: 50 },
    ...notaCols(config.campos2, true),
    { key: "N.A 2", label: "N.A 2", tooltip: TOOLTIPS["N.A 2"], minW: 54 },
    { key: "Inf 2", label: "Inf 2", tooltip: TOOLTIPS["Inf 2"], minW: 50 },
    { key: "Int. 2", label: "Int.", tooltip: TOOLTIPS["Int. 2"], minW: 42 },
    { key: "2°C", label: "2°C", tooltip: TOOLTIPS["2°C"], minW: 50 },
    { key: "N Final", label: "N Final", tooltip: TOOLTIPS["N Final"], minW: 56 },
    { key: "Sit.", label: "Sit.", tooltip: TOOLTIPS["Sit."], minW: 56 },
    { key: "Obs.", label: "Obs.", tooltip: TOOLTIPS["Obs."], minW: 120 },
  ];

  const thBase: React.CSSProperties = {
    backgroundColor: "var(--bg-card)",
    borderBottom: "1px solid var(--border-color)",
    borderRight: "1px solid var(--border-color)",
    color: "var(--text-secondary)",
    fontSize: "0.75rem",
    fontWeight: 600,
    whiteSpace: "nowrap",
    padding: "6px 4px",
    textAlign: "center",
  };
  const thLast: React.CSSProperties = { ...thBase, borderRight: "none" };
  const thGroup: React.CSSProperties = {
    backgroundColor: "var(--bg-secondary)",
    borderBottom: "1px solid var(--border-color)",
    borderRight: "1px solid var(--border-color)",
    color: "var(--text-secondary)",
    fontSize: "0.7rem",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    padding: "5px 4px",
    textAlign: "center",
  };
  const thGroupLast: React.CSSProperties = { ...thGroup, borderRight: "none" };
  const thName: React.CSSProperties = {
    ...thBase, position: "sticky", left: 36, zIndex: 15, textAlign: "left", paddingLeft: 8,
    width: nameWidth, minWidth: nameWidth, maxWidth: nameWidth, overflow: "hidden", textOverflow: "ellipsis",
  };
  const thCheck: React.CSSProperties = { ...thBase, position: "sticky", left: 0, zIndex: 15 };

  const groups = [
    { label: "", colSpan: 2 },
    { label: "Primer Cuatrimestre", colSpan: config.campos1.length + 4 },
    { label: "Segundo Cuatrimestre", colSpan: config.campos2.length + 4, thickLeft: true },
    { label: "", colSpan: 3 },
  ];

  function saveEdit(campo: CampoNota, input: HTMLInputElement | null) {
    onRename(campo, input?.value || "");
    setEditing(null);
  }

  return (
    <thead>
      <tr>
        {groups.map((g, gi) => {
          const isLast = gi === groups.length - 1;
          return (
            <th key={gi} colSpan={g.colSpan}
              style={{
                ...(isLast ? thGroupLast : thGroup),
                position: "sticky", top: 0, zIndex: gi === 0 ? 16 : (gi === 1 || gi === 2 ? 12 : 11),
                borderLeft: (g as any).thickLeft ? "3px solid var(--accent)" : undefined,
              }}>
              {g.label ? (
                <span onClick={onOpenColumns} style={{ cursor: "pointer" }} title="Agregar o quitar columnas de notas">
                  {g.label} · columnas ⚙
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
                top: isCheck || isName ? style.top as any : 28,
                zIndex: isCheck ? 16 : isName ? 15 : 11,
                minWidth: c.minW || 50,
                borderLeft: c.thickLeft ? "3px solid var(--accent)" : style.borderLeft,
              }}
              title={c.tooltip || undefined}>
              {c.key === "" ? (
                <input type="checkbox" onChange={onToggleAll} checked={allSelected && hasRows} />
              ) : c.campo && editing === c.campo ? (
                <input ref={inputRef} type="text" defaultValue={labelDe(config, c.campo)}
                  onBlur={() => saveEdit(c.campo!, inputRef.current)}
                  onKeyDown={e => {
                    if (e.key === "Enter") saveEdit(c.campo!, inputRef.current);
                    if (e.key === "Escape") setEditing(null);
                  }}
                  className="w-14 px-1 py-0.5 text-xs outline-none border border-[var(--accent)] rounded"
                  style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }}
                  autoFocus />
              ) : (
                <span onClick={() => c.campo && setEditing(c.campo)}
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
