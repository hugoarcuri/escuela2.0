import { useEffect, useState } from "react";
import { clearIntensificacionColumna, clearNotaColumn, saveNotasConfig } from "../api";
import {
  CAMPOS_1C, CAMPOS_2C, TODOS_CAMPOS, defaultNotasConfig,
  labelDe, siguienteCampo, siguienteIdInt,
} from "../lib/notasConfig";
import type { CampoNota, NotasConfig } from "../lib/notasConfig";
import type { CuatriInt } from "../lib/intensificacion";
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
      onDataCleared?.();
    } catch {
      setMsg("✗ Error al guardar");
    }
    setSaving(false);
  }

  async function agregarNota(base: CampoNota[]) {
    const primero = base === CAMPOS_1C;
    const activos = primero ? draft.campos1 : draft.campos2;
    const otros = primero ? draft.campos2 : draft.campos1;
    const campo = siguienteCampo(activos, otros);
    if (!campo) return;
    const next = primero
      ? { ...draft, campos1: [...activos, campo] }
      : { ...draft, campos2: [...activos, campo] };
    await apply(next, "✓ Nota agregada");
  }

  async function agregarInt(cuatri: CuatriInt) {
    const activos = cuatri === 1 ? draft.ints1 : draft.ints2;
    const id = siguienteIdInt(activos);
    if (!id) return;
    const next = cuatri === 1
      ? { ...draft, ints1: [...activos, id] }
      : { ...draft, ints2: [...activos, id] };
    await apply(next, "✓ Int. agregada");
  }

  async function quitarNota(base: CampoNota[], campo: CampoNota) {
    if (!await confirm(`¿Quitar ${labelDe(draft, campo)}? Se borran sus notas.`)) return;
    setSaving(true);
    try {
      await clearNotaColumn(materiaId, anioLectivo, campo);
      const next = base === CAMPOS_1C
        ? { ...draft, campos1: draft.campos1.filter(c => c !== campo) }
        : { ...draft, campos2: draft.campos2.filter(c => c !== campo) };
      await saveNotasConfig(materiaId, anioLectivo, next);
      setDraft(next);
      onChange(next);
      onDataCleared?.();
      setMsg("✓ Nota quitada");
    } catch {
      setMsg("✗ Error al quitar la nota");
    }
    setSaving(false);
  }

  async function quitarInt(cuatri: CuatriInt, id: string) {
    if (!await confirm(`¿Quitar ${labelDe(draft, id)}? Se borran sus notas.`)) return;
    setSaving(true);
    try {
      await clearIntensificacionColumna(materiaId, anioLectivo, cuatri, id);
      const next = cuatri === 1
        ? { ...draft, ints1: draft.ints1.filter(i => i !== id) }
        : { ...draft, ints2: draft.ints2.filter(i => i !== id) };
      delete next.labels[id];
      await saveNotasConfig(materiaId, anioLectivo, next);
      setDraft(next);
      onChange(next);
      onDataCleared?.();
      setMsg("✓ Int. quitada");
    } catch {
      setMsg("✗ Error al quitar la Int.");
    }
    setSaving(false);
  }

  function renombrar(campo: string, valor: string) {
    const texto = valor.trim().slice(0, 30);
    if (labelDe(draft, campo) === texto) return;
    const labels = { ...draft.labels };
    if (texto && texto !== labelDe(defaultNotasConfig(), campo)) labels[campo] = texto;
    else delete labels[campo];
    void apply({ ...draft, labels }, "✓ Nombre actualizado");
  }

  async function restablecer() {
    for (const id of draft.ints1) await clearIntensificacionColumna(materiaId, anioLectivo, 1, id);
    for (const id of draft.ints2) await clearIntensificacionColumna(materiaId, anioLectivo, 2, id);
    await apply(defaultNotasConfig(), "✓ Restablecido");
  }

  function fila(campo: string, texto: string, onQuitar?: () => void, fija = false) {
    return (
      <div key={campo} className="flex items-center gap-2 mb-1.5">
        {fija ? (
          <div className="input !py-1 !text-xs flex-1 flex items-center justify-between" style={{ color: "var(--text-secondary)" }}>
            <span>{texto}</span><span className="text-[10px]">sin quitar</span>
          </div>
        ) : (
          <input defaultValue={texto} placeholder={texto}
            onBlur={e => renombrar(campo, e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
            className="input !py-1 !text-xs flex-1" maxLength={30} />
        )}
        {onQuitar && (
          <button onClick={onQuitar} disabled={saving}
            className="btn btn-danger btn-xs" title="Quitar columna">✕</button>
        )}
      </div>
    );
  }

  function seccion(titulo: string, base: CampoNota[], activos: CampoNota[], ids: string[], cuatri: CuatriInt, color: string) {
    const libres = TODOS_CAMPOS.length - activos.length
      - (base === CAMPOS_1C ? draft.campos2 : draft.campos1).length;
    return (
      <div className="mb-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-sm font-semibold" style={{ color }}>{titulo}</h3>
          <div className="flex gap-1">
            <button onClick={() => void agregarNota(base)} disabled={saving || libres === 0}
              className="btn btn-ghost btn-xs">+ Nota</button>
            <button onClick={() => void agregarInt(cuatri)} disabled={saving || !siguienteIdInt(ids)}
              className="btn btn-ghost btn-xs">+ Int.</button>
          </div>
        </div>
        <p className="text-[10px] font-semibold uppercase mb-1" style={{ color: "var(--text-secondary)" }}>Notas</p>
        {activos.length === 0 ? (
          <p className="text-xs mb-1" style={{ color: "var(--text-secondary)" }}>Sin notas</p>
        ) : activos.map(c => fila(c, labelDe(draft, c), () => void quitarNota(base, c)))}
        <p className="text-[10px] font-semibold uppercase mt-2 mb-1" style={{ color: "var(--text-secondary)" }}>Intensificación</p>
        {fila(`fija${cuatri}`, "Int.", undefined, true)}
        {ids.map(id => fila(id, labelDe(draft, id), () => void quitarInt(cuatri, id)))}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
      onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl p-4 shadow-lg" style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }}
        onClick={e => e.stopPropagation()}>
        <h2 className="text-base font-semibold mb-1">Columnas de notas</h2>
        <p className="text-xs mb-3" style={{ color: "var(--text-secondary)" }}>
          Agregá notas (N 1, N 2…) o columnas Int. Las Int. van al final del cuatrimestre.
        </p>
        {seccion("1er cuatrimestre", CAMPOS_1C, draft.campos1, draft.ints1, 1, "#2563eb")}
        {seccion("2do cuatrimestre", CAMPOS_2C, draft.campos2, draft.ints2, 2, "#d97706")}
        {msg && <p className="text-xs mt-2" style={{ color: msg.startsWith("✓") ? "var(--success)" : "var(--danger)" }}>{msg}</p>}
        <div className="flex justify-end gap-2 mt-3">
          <button onClick={() => void restablecer()} disabled={saving}
            className="btn btn-ghost btn-xs">Restablecer</button>
          <button onClick={onClose} className="btn btn-primary btn-sm" disabled={saving}>Listo</button>
        </div>
      </div>
      {confirmModal}
    </div>
  );
}
