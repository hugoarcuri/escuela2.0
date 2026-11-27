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
  onDataCleared?: () => void;
  onClose: () => void;
}

export default function NotasColumnsModal({ materiaId, anioLectivo, config, onChange, onDataCleared, onClose }: Props) {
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
    if (!await confirm(`¿Quitar ${labelDe(draft, campo)}? Se borran sus notas.`)) return;
    try {
      setSaving(true);
      await clearNotaColumn(materiaId, anioLectivo, campo);
      const next = base === CAMPOS_1C
        ? { ...draft, campos1: draft.campos1.filter(c => c !== campo) }
        : { ...draft, campos2: draft.campos2.filter(c => c !== campo) };
      await saveNotasConfig(materiaId, anioLectivo, next);
      setDraft(next);
      onChange(next);
      onDataCleared?.();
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
    const libres = TODOS_CAMPOS.length - activos.length - (base === CAMPOS_1C ? draft.campos2 : draft.campos1).length;
    return (
      <div className="mb-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold" style={{ color }}>{titulo}</h3>
          <button onClick={() => void agregar(base)} disabled={saving || libres === 0}
            className="btn btn-ghost btn-xs">+ Agregar</button>
        </div>
        {activos.map(campo => (
          <div key={campo} className="flex items-center gap-2 mb-1.5">
            <input defaultValue={labelDe(draft, campo)} placeholder={LABELS_DEFAULT[campo]}
              onBlur={e => renombrar(campo, e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
              className="input !py-1 !text-xs flex-1" maxLength={30} />
            <button onClick={() => void quitar(base, campo)} disabled={saving}
              className="btn btn-danger btn-xs" title="Quitar columna">✕</button>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
      onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl p-4 shadow-lg" style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }}
        onClick={e => e.stopPropagation()}>
        <h2 className="text-base font-semibold mb-3">Columnas de notas</h2>
        {seccion("1er cuatrimestre", CAMPOS_1C, draft.campos1, "#2563eb")}
        {seccion("2do cuatrimestre", CAMPOS_2C, draft.campos2, "#d97706")}
        {msg && <p className="text-xs mt-2" style={{ color: msg.startsWith("✓") ? "var(--success)" : "var(--danger)" }}>{msg}</p>}
        <div className="flex justify-end gap-2 mt-3">
          <button onClick={() => void apply(defaultNotasConfig(), "✓ Restablecido")} disabled={saving}
            className="btn btn-ghost btn-xs">Restablecer</button>
          <button onClick={onClose} className="btn btn-primary btn-sm" disabled={saving}>Listo</button>
        </div>
      </div>
      {confirmModal}
    </div>
  );
}
