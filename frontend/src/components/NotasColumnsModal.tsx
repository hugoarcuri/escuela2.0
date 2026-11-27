import { useEffect, useState } from "react";
import { clearNotaColumn, saveNotasConfig } from "../api";
import {
  CAMPOS_1C, CAMPOS_2C, LABELS_DEFAULT, TODOS_CAMPOS, defaultNotasConfig,
  labelDe, siguienteCampo,
} from "../lib/notasConfig";
import type { CampoNota, NotasConfig } from "../lib/notasConfig";
import { useConfirm } from "./Modals";

interface Props {
  materiaId: number;
  anioLectivo: number;
  config: NotasConfig;
  onChange: (config: NotasConfig) => void;
  onColumnRemoved?: () => void;
  onClose: () => void;
}

export default function NotasColumnsModal({ materiaId, anioLectivo, config, onChange, onColumnRemoved, onClose }: Props) {
  const [draft, setDraft] = useState<NotasConfig>(config);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const { confirm, modal: confirmModal } = useConfirm();

  useEffect(() => { setDraft(config); }, [config]);

  async function apply(next: NotasConfig, mensaje: string) {
    setSaving(true);
    setMsg("");
    try {
      await saveNotasConfig(materiaId, anioLectivo, next);
      setDraft(next);
      onChange(next);
      setMsg(mensaje);
    } catch {
      setMsg("✗ Error al guardar");
    }
    setSaving(false);
  }

  async function agregar(base: CampoNota[]) {
    if (saving) return;
    const primero = base === CAMPOS_1C;
    const activos = primero ? draft.campos1 : draft.campos2;
    const otros = primero ? draft.campos2 : draft.campos1;
    const campo = siguienteCampo(activos, otros);
    if (!campo) return;
    const next = primero
      ? { ...draft, campos1: [...activos, campo] }
      : { ...draft, campos2: [...activos, campo] };
    await apply(next, "✓ Columna agregada");
  }

  async function quitar(base: CampoNota[], campo: CampoNota) {
    if (saving) return;
    const ok = await confirm(
      `¿Quitar la columna "${labelDe(draft, campo)}"? Se borrarán las notas cargadas en esa columna para esta materia y año.`
    );
    if (!ok) return;
    try {
      setSaving(true);
      await clearNotaColumn(materiaId, anioLectivo, campo);
      const next = base === CAMPOS_1C
        ? { ...draft, campos1: draft.campos1.filter(c => c !== campo) }
        : { ...draft, campos2: draft.campos2.filter(c => c !== campo) };
      await saveNotasConfig(materiaId, anioLectivo, next);
      setDraft(next);
      onChange(next);
      onColumnRemoved?.();
      setMsg("✓ Columna quitada");
    } catch {
      setMsg("✗ Error al quitar la columna");
    }
    setSaving(false);
  }

  function renombrar(campo: CampoNota, valor: string) {
    const texto = valor.trim().slice(0, 30);
    const labels = { ...draft.labels };
    if (texto && texto !== LABELS_DEFAULT[campo]) labels[campo] = texto;
    else delete labels[campo];
    if (labelDe(draft, campo) === (texto || LABELS_DEFAULT[campo])) return;
    void apply({ ...draft, labels }, "✓ Nombre actualizado");
  }

  function seccion(titulo: string, base: CampoNota[], activos: CampoNota[], color: string) {
    return (
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold" style={{ color }}>{titulo}</h3>
          <button onClick={() => void agregar(base)} disabled={saving || activos.length + (base === CAMPOS_1C ? draft.campos2 : draft.campos1).length >= TODOS_CAMPOS.length}
            className="btn btn-ghost btn-xs" title="Agregar columna de nota (se usa un campo libre)">
            + Agregar columna
          </button>
        </div>
        <div className="space-y-1.5">
          {activos.length === 0 && (
            <p className="text-xs italic" style={{ color: "var(--text-secondary)" }}>Sin columnas activas.</p>
          )}
          {activos.map(campo => (
            <div key={campo} className="flex items-center gap-2">
              <span className="text-xs w-10 shrink-0" style={{ color: "var(--text-secondary)" }}>{campo.replace("nota", "N ")}</span>
              <input defaultValue={labelDe(draft, campo)} placeholder={LABELS_DEFAULT[campo]}
                onBlur={e => renombrar(campo, e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
                className="input !py-1 !text-xs flex-1" maxLength={30} />
              <button onClick={() => void quitar(base, campo)} disabled={saving}
                className="btn btn-danger btn-xs" title="Quitar columna">✕</button>
            </div>
          ))}
        </div>
        <p className="text-[10px] mt-1" style={{ color: "var(--text-secondary)" }}>
          {activos.length} columnas activas · {TODOS_CAMPOS.length - activos.length - (base === CAMPOS_1C ? draft.campos2 : draft.campos1).length} campos libres
        </p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
      onClick={onClose}>
      <div className="w-full max-w-md rounded-xl p-5 shadow-lg" style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }}
        onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold mb-1">Columnas de notas</h2>
        <p className="text-xs mb-4" style={{ color: "var(--text-secondary)" }}>
          materia {materiaId} · año {anioLectivo}. Hay 6 campos de notas en total y podés distribuirlos entre los dos cuatrimestres. Los cambios aplican solo a esta materia y año.
        </p>
        {seccion("1er Cuatrimestre", CAMPOS_1C, draft.campos1, "#2563eb")}
        {seccion("2do Cuatrimestre", CAMPOS_2C, draft.campos2, "#d97706")}
        {msg && <p className="text-xs mb-2" style={{ color: msg.startsWith("✓") ? "var(--success)" : "var(--danger)" }}>{msg}</p>}
        <div className="flex justify-between items-center gap-2 mt-4">
          <button onClick={() => void apply(defaultNotasConfig(), "✓ Columnas restablecidas")} disabled={saving}
            className="btn btn-ghost btn-xs">Restablecer</button>
          <button onClick={onClose} className="btn btn-primary btn-sm" disabled={saving}>Listo</button>
        </div>
      </div>
      {confirmModal}
    </div>
  );
}
