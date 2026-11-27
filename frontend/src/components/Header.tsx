import { useState } from "react";
import { Moon, Sun } from "./Icons";
import type { SchoolTheme } from "../data/schoolThemes";

interface Props {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  escalaTexto: number;
  onCambiarEscala: (escala: number) => void;
  schoolInfo?: { logoUrl?: string; schoolTheme?: SchoolTheme };
}

export default function Header({ theme, onToggleTheme, escalaTexto, onCambiarEscala, schoolInfo }: Props) {
  const [open, setOpen] = useState(false);
  const porcentaje = Math.round(escalaTexto * 100);

  const item: React.CSSProperties = {
    display: "block", width: "100%", textAlign: "left",
    padding: "7px 9px", borderRadius: 6, fontSize: "0.8125rem",
    color: "var(--text-primary)", background: "transparent", border: "none", cursor: "pointer",
  };

  function elegir(escala: number) {
    onCambiarEscala(escala);
    setOpen(false);
  }

  return (
    <header
      className="border-b px-4 py-3 flex items-center justify-between shrink-0"
      style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)" }}
    >
      <div className="flex items-center gap-3 min-w-0">
        {schoolInfo?.logoUrl && (
          <img
            src={schoolInfo.logoUrl}
            alt={schoolInfo.schoolTheme?.name || ""}
            className="w-9 h-9 rounded-lg object-cover shrink-0"
            style={{ border: "1px solid var(--border-color)" }}
            onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        )}
        <div className="min-w-0">
          <h1 className="text-base md:text-lg font-semibold truncate" style={{ color: "var(--text-primary)" }}>
            Gestión de Calificaciones
          </h1>
          {schoolInfo?.schoolTheme && (
            <p className="text-xs font-medium truncate" style={{ color: "var(--accent)" }}>
              {schoolInfo.schoolTheme.name}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1">
        <div className="relative">
          <button
            onClick={() => setOpen(v => !v)}
            className="rounded-lg px-2 py-1 text-xs font-semibold touch-target"
            style={{ color: "var(--text-secondary)", border: "1px solid var(--border-color)" }}
            title="Tamaño del texto"
          >
            Texto {porcentaje}%
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
              <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-lg p-1.5 shadow-lg"
                style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-color)" }}>
                <button style={{ ...item, fontWeight: 700 }} disabled={escalaTexto >= 1.4}
                  onMouseOver={e => e.currentTarget.style.background = "var(--hover-bg)"}
                  onMouseOut={e => e.currentTarget.style.background = "transparent"}
                  onClick={() => elegir(escalaTexto + 0.1)}>
                  A+ Agrandar
                </button>
                <button style={item} disabled={escalaTexto <= 0.85}
                  onMouseOver={e => e.currentTarget.style.background = "var(--hover-bg)"}
                  onMouseOut={e => e.currentTarget.style.background = "transparent"}
                  onClick={() => elegir(escalaTexto - 0.1)}>
                  A− Achicar
                </button>
                <button style={item} onClick={() => elegir(1)}
                  onMouseOver={e => e.currentTarget.style.background = "var(--hover-bg)"}
                  onMouseOut={e => e.currentTarget.style.background = "transparent"}>
                  Normal (100%)
                </button>
              </div>
            </>
          )}
        </div>

        <button
          onClick={onToggleTheme}
          className="p-2 md:p-2 rounded-lg transition-colors touch-target"
          style={{ color: "var(--text-secondary)" }}
          onMouseOver={(e) => e.currentTarget.style.backgroundColor = "var(--hover-bg)"}
          onMouseOut={(e) => e.currentTarget.style.backgroundColor = "transparent"}
          title={theme === "light" ? "Modo oscuro" : "Modo claro"}
        >
          {theme === "light" ? <Moon /> : <Sun />}
        </button>
      </div>
    </header>
  );
}
