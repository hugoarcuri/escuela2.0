import { useEffect, useState } from "react";
import { saveNotasConfig } from "../api";
import { defaultNotasConfig, labelDe } from "../lib/notasConfig";
import type { NotasConfig } from "../lib/notasConfig";

interface Props {
  materiaId: number;
  anioLectivo: number;
  config: NotasConfig;
  onChange: (config: NotasConfig) => void;
  onClose: () => void;
}

export default function NotasColumnsModal({ materiaId, anioLectivo, config, onChange, onClose }: Props) {
  const [draft, setDraft] = useState<NotasConfig>(config);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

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

  function renombrar(campo: string, valor: string) {
    const texto = valor.trim().slice(0, 30);
    if (labelDe(draft, campo) === texto) return;
    const labels = { ...draft.labels };
    if (texto && texto !== labelDe(defaultNotasConfig(), campo)) labels[campo] = texto;
    else delete labels[campo];
    void apply({ ...draft, labels }, "✓ Nombre actualizado");
  }

  function fila(campo: string, texto: string) {
    return (
      <div key={campo} className="flex items-center gap-2 mb-1.5">
        <input defaultValue={texto} placeholder={texto}
          onBlur={e => renombrar(campo, e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className="input !py-1 !text-xs flex-1" maxLength={30} />
      </div>
    );
  }

  function seccion(titulo: string, notas: string[], ids: string[], color: string) {
    return (
      <div className="mb-4">
        <h3 className="text-sm font-semibold mb-2" style={{ color }}>{titulo}</h3>
        <p className="text-[10px] font-semibold uppercase mb-1" style={{ color: "var(--text-secondary)" }}>Notas</p>
        {notas.length === 0 ? (
          <p className="text-xs mb-1" style={{ color: "var(--text-secondary)" }}>Sin notas</p>
        ) : notas.map(c => fila(c, labelDe(draft, c)))}
        <p className="text-[10px] font-semibold uppercase mt-2 mb-1" style={{ color: "var(--text-secondary)" }}>Intensificación</p>
        {ids.map(id => fila(id, labelDe(draft, id)))}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
      onClick={onClose}>
      <div className="w-full max-w-sm rounded-xl p-4 shadow-lg" style={{ backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }}
        onClick={e => e.stopPropagation()}>
        <h2 className="text-base font-semibold mb-1">Renombrar columnas</h2>
        <p className="text-xs mb-3" style={{ color: "var(--text-secondary)" }}>
          Tocá un nombre, escribí el nuevo y presioná Enter. Para agregar o quitar columnas usá los botones de la barra.
        </p>
        {seccion("Primer cuatrimestre", [...draft.campos1, ...draft.notas1], draft.ints1, "#2563eb")}
        {seccion("Segundo cuatrimestre", [...draft.campos2, ...draft.notas2], draft.ints2, "#d97706")}
        {msg && <p className="text-xs mt-2" style={{ color: msg.startsWith("✓") ? "var(--success)" : "var(--danger)" }}>{msg}</p>}
        <div className="flex justify-end mt-3">
          <button onClick={onClose} className="btn btn-primary btn-sm" disabled={saving}>Listo</button>
        </div>
      </div>
    </div>
  );
}
