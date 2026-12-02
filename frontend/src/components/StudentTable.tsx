import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import type { Alumno } from "../types";
import {
  batchUpdateAlumno, deleteAlumnosBulk, getAnchoNombre, getMostrarNotasAsistencia,
  getNotasConfig, saveIntensificacion, saveIntensificacionColumna, saveNotaColumna,
  saveNotasConfig, setAnchoNombre, setMostrarNotasAsistencia,
} from "../api";
import { anchoNombre, labelDe, defaultNotasConfig, reservaNotas } from "../lib/notasConfig";
import type { CampoNota, NotasConfig } from "../lib/notasConfig";
import type { CuatriInt } from "../lib/intensificacion";
import TableHeader from "./table/TableHeader";
import NotasColumnsModal from "./NotasColumnsModal";
import ColumnasToolbar from "./ColumnasToolbar";
import BorrarNotasMenu from "./BorrarNotasMenu";
import { useConfirm } from "./Modals";

interface Props {
  alumnos: Alumno[];
  onRefresh: () => void;
  onEdit: (a: Alumno) => void;
  materiaId: number;
  anioLectivo: number;
}

function colorNota(val: number | null): string {
  if (val === null) return "transparent";
  if (val >= 7) return "#2563eb";
  if (val >= 4) return "var(--success)";
  return "var(--danger)";
}

function bgNota(val: number | null): string {
  if (val === null) return "transparent";
  if (val >= 7) return "color-mix(in srgb, #2563eb 12%, transparent)";
  if (val >= 4) return "color-mix(in srgb, var(--success) 12%, transparent)";
  return "color-mix(in srgb, var(--danger) 12%, transparent)";
}

type CampoIntConfig = `int1:${string}` | `int2:${string}`;
type CampoNotaConfig = `nota1:${string}` | `nota2:${string}`;
type CampoEditable = CampoNota | "observaciones" | "intensificacion1" | "intensificacion2" | CampoIntConfig | CampoNotaConfig;
type CampoNumerico = CampoNota | "intensificacion1" | "intensificacion2";

function esIntensificacion(campo: CampoEditable): campo is "intensificacion1" | "intensificacion2" {
  return campo === "intensificacion1" || campo === "intensificacion2";
}

function esIntConfig(campo: CampoEditable): campo is CampoIntConfig {
  return typeof campo === "string" && (campo.startsWith("int1:") || campo.startsWith("int2:"));
}

function esNotaConfig(campo: CampoEditable): campo is CampoNotaConfig {
  return typeof campo === "string" && (campo.startsWith("nota1:") || campo.startsWith("nota2:"));
}

function numeroEditable(a: Alumno, campo: CampoEditable): number | null {
  if (campo === "observaciones") return null;
  if (esIntConfig(campo)) {
    const [prefijo, id] = campo.split(":");
    return (prefijo === "int1" ? a.ints1 : a.ints2)[id] ?? null;
  }
  if (esNotaConfig(campo)) {
    const [prefijo, id] = campo.split(":");
    return (prefijo === "nota1" ? a.notas1 : a.notas2)[id] ?? null;
  }
  return a[campo as CampoNumerico] ?? null;
}

function valorEditable(a: Alumno, campo: CampoEditable): string {
  if (campo === "observaciones") return a.observaciones || "";
  return String(numeroEditable(a, campo) ?? "");
}

function parseVal(s: string): number | null {
  const n = parseFloat(s);
  return isNaN(n) ? null : Math.round(n * 100) / 100;
}

function promedioDe(vals: (number | null)[]): number | null {
  const nums = vals.filter((v): v is number => v !== null);
  return nums.length ? Math.round((nums.reduce((s, v) => s + v, 0) / nums.length) * 100) / 100 : null;
}

export default function StudentTable({ alumnos, onRefresh, onEdit, materiaId, anioLectivo }: Props) {
  const [editing, setEditing] = useState<{ alumnoId: number; campo: CampoEditable } | null>(null);
  const [editValue, setEditValue] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [savedMsg, setSavedMsg] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [config, setConfig] = useState<NotasConfig>(defaultNotasConfig);
  const [mostrarNA, setMostrarNA] = useState(true);
  const [anchoNombreFijo, setAnchoNombreFijo] = useState<number | null>(null);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  const { confirm, modal: confirmModal } = useConfirm();

  useEffect(() => {
    let cancelled = false;
    void getNotasConfig(materiaId, anioLectivo).then(c => { if (!cancelled) setConfig(c); });
    return () => { cancelled = true; };
  }, [materiaId, anioLectivo]);

  useEffect(() => {
    let cancelled = false;
    void getMostrarNotasAsistencia().then(v => { if (!cancelled) setMostrarNA(v); });
    void getAnchoNombre("alumnos").then(v => { if (!cancelled) setAnchoNombreFijo(v); });
    return () => { cancelled = true; };
  }, []);

  // La fuente Inter llega después del primer render; recalculamos cuando está lista.
  const [fontReady, setFontReady] = useState(0);
  useEffect(() => {
    if (!document.fonts?.ready) return;
    let cancelled = false;
    void document.fonts.ready.then(() => { if (!cancelled) setFontReady(n => n + 1); });
    return () => { cancelled = true; };
  }, []);

  const filtered = alumnos.filter(a => {
    if (filtro === "TEA") return a.informe1 === "TEA" || a.informe2 === "TEA";
    if (filtro === "TEP") return a.informe1 === "TEP" || a.informe2 === "TEP";
    if (filtro === "aprobados") return a.situacionFinal === "Aprobado";
    if (filtro === "desaprobados") return a.situacionFinal === "Desaprobado";
    return true;
  });

  const promedioCol = (campo: string): number | null => promedioDe(filtered.map(a => numeroEditable(a, campo as CampoEditable)));
  const promedioGeneral = promedioDe(filtered.map(a => a.notaFinal));
  const espacio1 = reservaNotas(config, 1);
  const espacio2 = reservaNotas(config, 2);
  const camposOrden: CampoEditable[] = [
    ...config.campos1,
    ...config.notas1.map(id => `nota1:${id}` as CampoNotaConfig),
    "intensificacion1",
    ...config.ints1.map(id => `int1:${id}` as CampoIntConfig),
    ...config.campos2,
    ...config.notas2.map(id => `nota2:${id}` as CampoNotaConfig),
    "intensificacion2",
    ...config.ints2.map(id => `int2:${id}` as CampoIntConfig),
    "observaciones",
  ];
  const autoNameWidth = useMemo(() => anchoNombre(sortedSafe(alumnos)), [alumnos, fontReady]);
  // El ancho manual solo puede agrandar la columna: nunca por debajo del autoajuste,
  // así ningún apellido queda cortado aunque se haya guardado un ancho viejo.
  const nameWidth = Math.max(autoNameWidth, anchoNombreFijo ?? 0);

  const mostrarMsg = useCallback((msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(""), 2000);
  }, []);

  function startEdit(alumnoId: number, campo: CampoEditable, valorActual: string) {
    setEditing({ alumnoId, campo });
    setEditValue(valorActual);
    setTimeout(() => inputRef.current?.focus(), 10);
  }

  async function saveEdit() {
    if (!editing || savingRef.current) return;
    const { alumnoId, campo } = editing;
    const valorNumerico = parseVal(editValue);
    savingRef.current = true;
    try {
      if (esIntensificacion(campo)) {
        const cuatri: CuatriInt = campo === "intensificacion1" ? 1 : 2;
        await saveIntensificacion(materiaId, anioLectivo, cuatri, alumnoId, valorNumerico);
      } else if (esIntConfig(campo)) {
        const [prefijo, id] = campo.split(":");
        const cuatri: CuatriInt = prefijo === "int1" ? 1 : 2;
        await saveIntensificacionColumna(materiaId, anioLectivo, cuatri, id, alumnoId, valorNumerico);
      } else if (esNotaConfig(campo)) {
        const [prefijo, id] = campo.split(":");
        const cuatri: CuatriInt = prefijo === "nota1" ? 1 : 2;
        await saveNotaColumna(materiaId, anioLectivo, cuatri, id, alumnoId, valorNumerico);
      } else {
        const sendVal = campo === "observaciones" ? editValue : (valorNumerico !== null ? String(valorNumerico) : "");
        await batchUpdateAlumno(alumnoId, { [campo]: sendVal || null });
      }
      mostrarMsg("✓ Guardado");
      onRefresh();
    } catch { mostrarMsg("✗ Error"); }
    finally {
      savingRef.current = false;
      setEditing(null);
    }
  }

  function cancelEdit() { setEditing(null); }

  function handleKeyDown(e: React.KeyboardEvent, idx: number, campo: CampoEditable) {
    if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      saveEdit();
      const ci = camposOrden.indexOf(campo);
      const isShift = e.shiftKey;
      if (e.key === "Enter" || (!isShift && ci < camposOrden.length - 1)) {
        const nextIdx = e.key === "Enter" ? Math.min(idx + 1, filtered.length - 1) : idx;
        const nextCampo = e.key === "Enter" ? camposOrden[0] : camposOrden[ci + 1];
        if (nextIdx < filtered.length && nextCampo) {
          const a = filtered[nextIdx];
          startEdit(a.id, nextCampo, valorEditable(a, nextCampo));
        }
      } else if (isShift && ci > 0) {
        const a = filtered[idx];
        const prevCampo = camposOrden[ci - 1];
        startEdit(a.id, prevCampo, valorEditable(a, prevCampo));
      }
    } else if (e.key === "Escape") {
      cancelEdit();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      saveEdit();
      const nextIdx = e.key === "ArrowUp" ? Math.max(idx - 1, 0) : Math.min(idx + 1, filtered.length - 1);
      if (nextIdx < filtered.length) {
        const a = filtered[nextIdx];
        startEdit(a.id, campo, valorEditable(a, campo));
      }
    }
  }

  function toggleSelect(id: number) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map(a => a.id)));
  }

  async function deleteSelected() {
    const ids = Array.from(selected);
    if (!ids.length) return;
    if (!await confirm(`¿Eliminar ${ids.length} alumno(s) seleccionado(s)?`)) return;
    try {
      await deleteAlumnosBulk(ids);
      setSelected(new Set());
      mostrarMsg(`✓ Eliminados ${ids.length}`);
      onRefresh();
    } catch { mostrarMsg("✗ Error al eliminar"); }
  }

  async function toggleRecursante(id: number, val: boolean) {
    try {
      await batchUpdateAlumno(id, { recursante: val });
      mostrarMsg(val ? "✓ Marcado recursante" : "✓ Recursante quitado");
      onRefresh();
    } catch {
      mostrarMsg("✗ Ejecutá en Supabase: ALTER TABLE alumnos ADD COLUMN recursante BOOLEAN DEFAULT FALSE;");
    }
  }

  async function renombrar(campo: string, valor: string) {
    const texto = valor.trim().slice(0, 30);
    if (labelDe(config, campo) === texto) return;
    const labels = { ...config.labels };
    if (texto && texto !== labelDe(defaultNotasConfig(), campo)) labels[campo] = texto;
    else delete labels[campo];
    const next = { ...config, labels };
    try {
      await saveNotasConfig(materiaId, anioLectivo, next);
      setConfig(next);
    } catch { mostrarMsg("✗ Error al guardar el nombre"); }
  }

  async function toggleNA(val: boolean) {
    setMostrarNA(val);
    try {
      await setMostrarNotasAsistencia(val);
      mostrarMsg(val ? "✓ N.A visibles" : "✓ N.A ocultas");
    } catch {
      setMostrarNA(!val);
      mostrarMsg("✗ Error al guardar la preferencia");
    }
  }

  const sorted = useMemo(() => sortedSafe(filtered), [filtered]);

  if (sorted.length === 0) return <><div className="empty-state">No hay alumnos</div>{confirmModal}</>;

  const cs: React.CSSProperties = { borderBottom: "1px solid var(--border-color)", borderRight: "1px solid var(--border-color)", color: "var(--text-primary)", padding: "4px 2px", fontSize: "0.875rem" };
  const csLast: React.CSSProperties = { borderBottom: "1px solid var(--border-color)", color: "var(--text-primary)", padding: "4px 2px", fontSize: "0.875rem" };
  const footStyle: React.CSSProperties = { ...cs, borderTop: "1px solid var(--border-color)", textAlign: "center", fontWeight: 600, fontSize: "0.875rem", color: "var(--text-secondary)" };

  function celdaPromedio(key: string, valor: number | null, extra?: React.CSSProperties) {
    return <td key={key} className="px-1.5 py-1" style={{ ...footStyle, ...extra, color: valor !== null ? colorNota(valor) : "var(--text-secondary)" }}>{valor ?? ""}</td>;
  }

  function celdaEspacio(key: string, ancho: number) {
    return <td key={key} style={{ ...footStyle, width: ancho, minWidth: ancho, padding: 0, backgroundColor: "var(--bg-secondary)" }}></td>;
  }

  const footer: React.ReactNode[] = [
    <td key="check" className="px-1.5 py-1" style={footStyle}></td>,
    <td key="prom" className="px-1.5 py-1" style={footStyle}>Prom</td>,
  ];
  // Orden como la planilla RITE: notas, N.A, informe, promedio e Int. por cuatrimestre.
  config.campos1.forEach(c => footer.push(celdaPromedio(c, promedioCol(c))));
  config.notas1.forEach(id => footer.push(celdaPromedio(`nota1:${id}`, promedioCol(`nota1:${id}`))));
  if (espacio1) footer.push(celdaEspacio("reserva1", espacio1));
  if (mostrarNA) footer.push(celdaPromedio("na1", promedioDe(filtered.map(a => a.notaAsistencia1))));
  footer.push(<td key="inf1" className="px-1.5 py-1" style={footStyle}></td>);
  footer.push(celdaPromedio("1c", promedioDe(filtered.map(a => a.nota1C))));
  footer.push(<td key="int1" className="px-1.5 py-1" style={footStyle} title="Intensificación 1°C"></td>);
  config.ints1.forEach(id => footer.push(
    <td key={`int1:${id}`} className="px-1.5 py-1" style={footStyle}
      title={`Intensificación 1°C · ${labelDe(config, id)}`}></td>,
  ));
  const divisor2: React.CSSProperties = { borderLeft: "3px solid var(--accent)" };
  const notas2Footer: { key: string; valor: number | null }[] = [
    ...config.campos2.map(c => ({ key: c, valor: promedioCol(c) })),
    ...config.notas2.map(id => ({ key: `nota2:${id}`, valor: promedioCol(`nota2:${id}`) })),
  ];
  notas2Footer.forEach((n, i) => footer.push(celdaPromedio(n.key, n.valor, i === 0 ? divisor2 : undefined)));
  if (espacio2) footer.push(celdaEspacio("reserva2", espacio2));
  if (mostrarNA) footer.push(celdaPromedio("na2", promedioDe(filtered.map(a => a.notaAsistencia2)), notas2Footer.length ? undefined : divisor2));
  footer.push(<td key="inf2" className="px-1.5 py-1" style={{ ...footStyle, ...(notas2Footer.length || mostrarNA ? {} : divisor2) }}></td>);
  footer.push(celdaPromedio("2c", promedioDe(filtered.map(a => a.nota2C))));
  footer.push(<td key="int2" className="px-1.5 py-1" style={footStyle} title="Intensificación 2°C"></td>);
  config.ints2.forEach(id => footer.push(
    <td key={`int2:${id}`} className="px-1.5 py-1" style={footStyle}
      title={`Intensificación 2°C · ${labelDe(config, id)}`}></td>,
  ));
  footer.push(celdaPromedio("final", promedioGeneral));
  footer.push(<td key="sit" className="px-1.5 py-1" style={footStyle}></td>);
  footer.push(<td key="obs" className="px-1.5 py-1" style={{ ...footStyle, borderRight: "none" }}></td>);

  return (
    <div className="flex flex-col">
      {savedMsg && (
        <div className="fixed top-4 right-4 z-50 px-4 py-2 rounded-lg text-sm font-medium shadow-lg"
          style={{ backgroundColor: savedMsg.includes("✓") ? "var(--success)" : "var(--danger)", color: "#fff" }}>
          {savedMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 border-b shrink-0" style={{ borderColor: "var(--border-color)", minHeight: 36 }}>
        <select value={filtro} onChange={e => setFiltro(e.target.value)}
          className="input !w-auto !min-h-0 !h-9 md:!h-8 !py-0 !text-xs !px-2">
          <option value="todos">Todos</option>
          <option value="TEA">TEA</option>
          <option value="TEP">TEP</option>
          <option value="aprobados">Aprobados</option>
          <option value="desaprobados">Desaprobados</option>
        </select>
        <label className="flex items-center gap-1 text-xs cursor-pointer" title="Mostrar u ocultar N.A (los valores no se borran)">
          <input type="checkbox" checked={mostrarNA} onChange={e => void toggleNA(e.target.checked)} /> N.A
        </label>
        <ColumnasToolbar
          materiaId={materiaId}
          anioLectivo={anioLectivo}
          config={config}
          onChange={next => { setConfig(next); onRefresh(); }}
          onDone={msg => { mostrarMsg(msg); onRefresh(); }}
        />
        <BorrarNotasMenu
          materiaId={materiaId}
          anioLectivo={anioLectivo}
          config={config}
          onDone={msg => { mostrarMsg(msg); onRefresh(); }}
        />
        <span className="text-xs" style={{ color: "var(--text-secondary)" }}>{filtered.length} de {alumnos.length}</span>
        {selected.size > 0 && (
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs font-medium" style={{ color: "var(--accent)" }}>{selected.size} seleccionado{selected.size !== 1 ? "s" : ""}</span>
            <button onClick={deleteSelected} className="btn btn-danger btn-xs">Eliminar</button>
            <button onClick={() => setSelected(new Set())} className="btn btn-ghost btn-xs">Deseleccionar</button>
          </div>
        )}
      </div>

      <div className="scroll-x" style={{ minHeight: 0 }}>
        <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "auto", fontSize: "0.875rem",
          minWidth: nameWidth + (mostrarNA ? 600 : 530)
            + (config.ints1.length + config.ints2.length + config.notas1.length + config.notas2.length) * 34
            + reservaNotas(config, 1) + reservaNotas(config, 2) }}>
          <TableHeader
            allSelected={selected.size === sorted.length}
            onToggleAll={toggleAll}
            hasRows={sorted.length > 0}
            config={config}
            nameWidth={nameWidth}
            autoNameWidth={autoNameWidth}
            mostrarNA={mostrarNA}
            onNameWidthChange={setAnchoNombreFijo}
            onNameWidthCommit={ancho => void setAnchoNombre("alumnos", ancho).catch(() => mostrarMsg("✗ Error al guardar el ancho"))}
            onRename={renombrar}
            onOpenColumns={() => setColumnsOpen(true)}
          />
          <tbody>
            {sorted.map((a, idx) => {
              const isEditing = (campo: CampoEditable) => editing?.alumnoId === a.id && editing?.campo === campo;
              const stickyStyle: React.CSSProperties = {
                position: "sticky", left: 28, zIndex: 2,
                width: nameWidth, minWidth: nameWidth, maxWidth: nameWidth,
                backgroundColor: "var(--bg-card)",
                borderBottom: "1px solid var(--border-color)",
                borderRight: "1px solid var(--border-color)",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                padding: "4px 2px",
              };
              const stickyCheckStyle: React.CSSProperties = {
                position: "sticky", left: 0, zIndex: 2,
                backgroundColor: "var(--bg-card)",
                borderBottom: "1px solid var(--border-color)",
                borderRight: "1px solid var(--border-color)",
                color: "var(--text-primary)",
                padding: "4px 2px",
              };

              const notas2: { campo: CampoEditable; label: string }[] = [
                ...config.campos2.map(c => ({ campo: c as CampoEditable, label: labelDe(config, c) })),
                ...config.notas2.map(id => ({ campo: `nota2:${id}` as CampoNotaConfig, label: labelDe(config, id) })),
              ];
              const divisorEnNota2 = notas2.length > 0;
              const divisorEnNA2 = !divisorEnNota2 && mostrarNA;

              function renderNotaCell(campo: CampoEditable, titulo: string, thickLeft?: boolean, intensificacion = false) {
                const val = numeroEditable(a, campo);
                const thickBorder = thickLeft ? { borderLeft: "3px solid var(--accent)" } : {};
                if (isEditing(campo)) {
                  return (
                    <td key={campo} className="p-0" style={{ ...cs, ...thickBorder }}>
                      <input ref={inputRef} type="number" step="0.5" min="0" max="10"
                        value={editValue} onChange={e => setEditValue(e.target.value)}
                        onBlur={saveEdit}
                        onKeyDown={e => handleKeyDown(e, idx, campo)}
                        className="w-full h-full px-2 py-1 outline-none border-2 border-[var(--accent)] rounded"
                        style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)", width: 62 }}
                        autoFocus />
                    </td>
                  );
                }
                return (
                  <td key={campo} className="text-center cursor-pointer"
                    style={{
                      ...cs, ...thickBorder,
                      color: val !== null ? (intensificacion ? "#7c3aed" : colorNota(val)) : undefined,
                      backgroundColor: intensificacion && val !== null ? "rgba(124,58,237,0.12)" : bgNota(val),
                      fontSize: "0.875rem", fontWeight: 600,
                    }}
                    onClick={() => startEdit(a.id, campo, valorEditable(a, campo))}
                    title={`${titulo} · clic para editar`}>
                    {val ?? ""}
                  </td>
                );
              }

              return (
                <tr key={a.id}
                  style={{ backgroundColor: selected.has(a.id) ? "rgba(59,130,246,0.06)" : undefined }}
                  onMouseOver={e => { if (!selected.has(a.id)) e.currentTarget.style.backgroundColor = "var(--hover-bg)"; }}
                  onMouseOut={e => { if (!selected.has(a.id)) e.currentTarget.style.backgroundColor = "transparent"; }}>
                  <td className="text-center" style={stickyCheckStyle}>
                    <input type="checkbox" checked={selected.has(a.id)} onChange={() => toggleSelect(a.id)} />
                  </td>
                  <td className="font-medium" style={stickyStyle} onClick={() => onEdit(a)} title={a.apellidoNombre}>
                    <button onClick={e => { e.stopPropagation(); toggleRecursante(a.id, !a.recursante); }}
                      className="inline-flex items-center justify-center w-5 h-5 md:w-4 md:h-4 mr-1.5 rounded text-[10px] md:text-[9px] font-bold transition-all duration-150 hover:scale-110 active:scale-95"
                      style={{
                        backgroundColor: a.recursante ? "var(--danger)" : "transparent",
                        color: a.recursante ? "#fff" : "var(--text-secondary)",
                        border: "1px solid",
                        borderColor: a.recursante ? "var(--danger)" : "var(--border-color)",
                        opacity: a.recursante ? 1 : 0.5,
                        cursor: "pointer",
                        flexShrink: 0,
                        lineHeight: 1,
                      }}
                      title={a.recursante ? "Quitar recursante" : "Marcar recursante"}>R</button>
                    <span>{a.apellidoNombre}</span>
                  </td>
                  {config.campos1.map(c => renderNotaCell(c, labelDe(config, c)))}
                  {config.notas1.map(id => renderNotaCell(`nota1:${id}` as CampoNotaConfig, labelDe(config, id)))}
                  {espacio1 > 0 && <td style={{ ...cs, width: espacio1, minWidth: espacio1, padding: 0, backgroundColor: "var(--bg-secondary)" }} />}
                  {mostrarNA && <td className="text-center"
                    style={{ ...cs, color: a.notaAsistencia1 !== null ? colorNota(a.notaAsistencia1) : undefined, fontWeight: 600 }}
                    title="Nota de Asistencia 1°C">{a.notaAsistencia1 ?? ""}</td>}
                  <td className="text-center" style={cs}>
                    {a.informe1 && <span className="badge" style={{
                      backgroundColor: a.informe1 === "TEA" ? "rgba(59,130,246,0.15)" : a.nota1C !== null && a.nota1C < 4 ? "rgba(239,68,68,0.15)" : "rgba(34,197,94,0.15)",
                      color: a.informe1 === "TEA" ? "#2563eb" : a.nota1C !== null && a.nota1C < 4 ? "var(--danger)" : "var(--success)",
                    }} title={a.intEfectiva1 !== null && a.nota1C !== null && a.nota1C < 7
                      ? `TEA por intensificación (Int. ${a.intEfectiva1})` : undefined}>
                      {a.informe1}
                      {a.intEfectiva1 !== null && a.nota1C !== null && a.nota1C < 7 && <sup className="ml-0.5 text-[9px]">*</sup>}
                    </span>}
                  </td>
                  <td className="text-center font-bold" style={{ ...cs, fontSize: "0.9375rem", color: a.nota1C !== null ? (a.nota1C >= 7 ? "#2563eb" : "var(--success)") : undefined }}>{a.nota1C ?? ""}</td>
                  {renderNotaCell("intensificacion1", "Intensificación 1°C", false, true)}
                  {config.ints1.map(id => renderNotaCell(`int1:${id}` as CampoIntConfig,
                    `Intensificación 1°C · ${labelDe(config, id)}`, false, true))}
                  {notas2.map((c, i) => renderNotaCell(c.campo, c.label, divisorEnNota2 && i === 0))}
                  {espacio2 > 0 && <td style={{ ...cs, width: espacio2, minWidth: espacio2, padding: 0, backgroundColor: "var(--bg-secondary)" }} />}
                  {mostrarNA && <td className="text-center"
                    style={{ ...cs, ...(divisorEnNA2 ? { borderLeft: "3px solid var(--accent)" } : {}), color: a.notaAsistencia2 !== null ? colorNota(a.notaAsistencia2) : undefined, fontWeight: 600 }}
                    title="Nota de Asistencia 2°C">{a.notaAsistencia2 ?? ""}</td>}
                  <td className="text-center" style={{ ...cs, ...(!divisorEnNota2 && !divisorEnNA2 ? { borderLeft: "3px solid var(--accent)" } : {}) }}>
                    {a.informe2 && <span className="badge" style={{
                      backgroundColor: a.informe2 === "TEA" ? "rgba(59,130,246,0.15)" : a.nota2C !== null && a.nota2C < 4 ? "rgba(239,68,68,0.15)" : "rgba(34,197,94,0.15)",
                      color: a.informe2 === "TEA" ? "#2563eb" : a.nota2C !== null && a.nota2C < 4 ? "var(--danger)" : "var(--success)",
                    }} title={a.intEfectiva2 !== null && a.nota2C !== null && a.nota2C < 7
                      ? `TEA por intensificación (Int. ${a.intEfectiva2})` : undefined}>
                      {a.informe2}
                      {a.intEfectiva2 !== null && a.nota2C !== null && a.nota2C < 7 && <sup className="ml-0.5 text-[9px]">*</sup>}
                    </span>}
                  </td>
                  <td className="text-center font-bold" style={{ ...cs, fontSize: "0.9375rem", color: a.nota2C !== null ? (a.nota2C >= 7 ? "#2563eb" : "var(--success)") : undefined }}>{a.nota2C ?? ""}</td>
                  {renderNotaCell("intensificacion2", "Intensificación 2°C", false, true)}
                  {config.ints2.map(id => renderNotaCell(`int2:${id}` as CampoIntConfig,
                    `Intensificación 2°C · ${labelDe(config, id)}`, false, true))}
                  <td className="text-center font-bold" style={{
                    ...cs, fontSize: "1rem",
                    color: a.notaFinal !== null ? (a.notaFinal >= 7 ? "#2563eb" : a.notaFinal >= 4 ? "var(--success)" : "var(--danger)") : undefined,
                  }}>{a.notaFinal ?? ""}</td>
                  <td className="text-center" style={cs}>
                    {a.situacionFinal === "Aprobado" ? (
                      <span className="inline-flex items-center px-1 py-0.5 rounded text-xs font-bold"
                        style={{ backgroundColor: "rgba(59,130,246,0.12)", color: "#2563eb" }}
                        title="Aprobado" aria-label="Aprobado">✓</span>
                    ) : a.situacionFinal === "Desaprobado" ? (
                      <span className="inline-flex items-center px-1 py-0.5 rounded text-xs font-bold"
                        style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--success)" }}
                        title="Desaprobado" aria-label="Desaprobado">✗</span>
                    ) : null}
                  </td>
                  <td className="max-w-[100px] cursor-pointer" style={csLast}
                    onClick={() => startEdit(a.id, "observaciones", a.observaciones || "")}>
                    {isEditing("observaciones") ? (
                      <input ref={inputRef} type="text" value={editValue} onChange={e => setEditValue(e.target.value)}
                        onBlur={saveEdit} onKeyDown={e => handleKeyDown(e, idx, "observaciones")}
                        className="w-full outline-none border border-[var(--accent)] rounded px-1 py-0.5 text-xs"
                        style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }} autoFocus />
                    ) : (
                      <span className="text-xs truncate block">{a.observaciones || ""}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ backgroundColor: "var(--bg-secondary)" }}>{footer}</tr>
          </tfoot>
        </table>
      </div>

      <div className="px-3 py-1 text-xs border-t shrink-0" style={{ color: "var(--text-secondary)", borderColor: "var(--border-color)" }}>
        {filtered.length} alumno{filtered.length !== 1 ? "s" : ""} · Clic en celda para editar · Enter/Tab siguiente · Esc cancelar
      </div>
      {columnsOpen && (
        <NotasColumnsModal
          materiaId={materiaId}
          anioLectivo={anioLectivo}
          config={config}
          onChange={next => { setConfig(next); onRefresh(); }}
          onClose={() => setColumnsOpen(false)}
        />
      )}
      {confirmModal}
    </div>
  );
}

function sortedSafe(alumnos: Alumno[]): Alumno[] {
  return [...alumnos].sort((a, b) => {
    if (a.recursante && !b.recursante) return 1;
    if (!a.recursante && b.recursante) return -1;
    return 0;
  });
}
