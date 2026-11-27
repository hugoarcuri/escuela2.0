import { useState, useEffect } from "react";
import { getSettings, saveSettings, deleteAllAlumnos, exportBackup, importBackup, importExcel, importList, setNotaFinalMode as setApiNotaMode } from "./api";
import { useTheme } from "./hooks/useTheme";
import { useSchoolTheme, getSchoolInfo } from "./hooks/useSchoolTheme";
import { useSelection } from "./hooks/useSelection";
import Header from "./components/Header";
import Selectors from "./components/Selectors";
import StudentTable from "./components/StudentTable";
import StudentForm from "./components/StudentForm";
import GoogleFormSync from "./components/GoogleFormSync";
import Asistencias from "./components/Asistencias";
import Agenda from "./components/Agenda";
import AdminEscuela from "./components/AdminEscuela";
import AdminCurso from "./components/AdminCurso";
import AdminMateria from "./components/AdminMateria";
import Card from "./components/ui/Card";
import SectionTitle from "./components/ui/SectionTitle";
import EmptyState from "./components/ui/EmptyState";
import DropdownActions from "./components/ui/DropdownActions";
import StatsBar from "./components/table/StatsBar";
import { useConfirm, useAlert } from "./components/Modals";
import { aniosLectivos } from "./lib/fechas";

const ESCALA_MIN = 0.85;
const ESCALA_MAX = 1.4;

function escalaValida(n: number): boolean {
  return Number.isFinite(n) && n >= ESCALA_MIN && n <= ESCALA_MAX;
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const sel = useSelection();
  const {
    escuelas, cursos, materias, alumnos, loadAlumnos, refreshSelections,
    escuelaId, setEscuelaId, cursoId, setCursoId, materiaId, setMateriaId,
    search, setSearch, anioLectivo, setAnioLectivo,
  } = sel;
  useSchoolTheme(escuelas, escuelaId, theme);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAlumno, setEditingAlumno] = useState<typeof alumnos[0] | null>(null);
  const [adminEscuelaOpen, setAdminEscuelaOpen] = useState(false);
  const [editEscuelaId, setEditEscuelaId] = useState<number | null>(null);
  const [adminCursoOpen, setAdminCursoOpen] = useState(false);
  const [adminMateriaOpen, setAdminMateriaOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notaFinalMode, setNotaFinalMode] = useState("auto");
  const [escalaTexto, setEscalaTexto] = useState(() => {
    const guardada = Number(localStorage.getItem("escalaTexto"));
    return escalaValida(guardada) ? Math.round(guardada * 100) / 100 : 1;
  });
  const [tab, setTab] = useState<"alumnos" | "asistencias" | "agenda">("alumnos");
  const [importModal, setImportModal] = useState<"excel" | "paste" | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importListText, setImportListText] = useState("");
  const [importing, setImporting] = useState(false);

  const { confirm, modal: confirmModal } = useConfirm();
  const { alert, modal: alertModal } = useAlert();

  useEffect(() => {
    (document.documentElement.style as any).zoom = String(escalaTexto);
  }, [escalaTexto]);

  useEffect(() => {
    getSettings().then(s => {
      if (s.notaFinalMode) { setNotaFinalMode(s.notaFinalMode); setApiNotaMode(s.notaFinalMode); }
      const escala = Number(s.escalaTexto);
      if (escalaValida(escala)) cambiarEscala(escala, false);
    }).catch(() => { /* usa la preferencia local */ });
  }, []);

  function cambiarEscala(siguiente: number, guardar = true) {
    const escala = Math.max(ESCALA_MIN, Math.min(ESCALA_MAX, Math.round(siguiente * 100) / 100));
    setEscalaTexto(escala);
    localStorage.setItem("escalaTexto", String(escala));
    if (guardar) void saveSettings({ escalaTexto: String(escala) }).catch(() => { /* preferencia local */ });
  }

  async function handleImportExcel() {
    if (!importFile) return;
    setImporting(true);
    try {
      const r = await importExcel(importFile, Number(escuelaId), Number(cursoId), Number(materiaId), anioLectivo);
      setImportModal(null); setImportFile(null);
      await alert(`Importados: ${r.imported}${r.errors.length ? `\nErrores: ${r.errors.join("\n")}` : ""}`);
      loadAlumnos();
    } catch (e: any) { await alert("Error: " + e.message); }
    setImporting(false);
  }

  async function handleImportList() {
    if (!importListText.trim()) return;
    setImporting(true);
    try {
      const r = await importList(importListText, Number(escuelaId), Number(cursoId), Number(materiaId), anioLectivo);
      setImportModal(null); setImportListText("");
      await alert(`Importados: ${r.imported}${r.errors.length ? `\nErrores: ${r.errors.join("\n")}` : ""}`);
      loadAlumnos();
    } catch (e: any) { await alert("Error: " + e.message); }
    setImporting(false);
  }

  const sm = typeof materiaId === "number" ? materias.find(m => m.id === materiaId) : undefined;
  const schoolInfo = getSchoolInfo(escuelas, escuelaId);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "var(--bg-secondary)" }}>
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        escalaTexto={escalaTexto}
        onCambiarEscala={cambiarEscala}
        schoolInfo={schoolInfo}
      />
      <main className="max-w-7xl mx-auto w-full px-3 md:px-4 py-2 md:py-4 space-y-2 md:space-y-3 flex flex-col">

        {/* Top bar: year + settings + tools */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 md:gap-3">
          <div className="flex items-center gap-1">
            <label className="text-[10px] md:text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Año:</label>
            <select value={anioLectivo} onChange={e => setAnioLectivo(Number(e.target.value))}
              className="input !w-auto !py-0.5 md:!py-1 !text-xs !min-h-0 md:!min-h-0 !px-2">
              {aniosLectivos().map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <button onClick={() => setSettingsOpen(true)} className="btn btn-ghost btn-sm !text-xs md:!text-sm !py-1 md:!py-1.5">Ajustes</button>
          <DropdownActions label="Base de Datos" actions={[
            { label: "Exportar Backup", onClick: exportBackup },
            { label: "Importar Backup", onClick: () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json"; i.onchange = async (e: any) => { const f = e.target.files?.[0]; if (f) { try { await importBackup(f); await alert("Datos restaurados"); loadAlumnos(); } catch { await alert("Error"); } } }; i.click(); } },
          ]} />
        </div>

        {/* Card: Filtros */}
        <Card className="shrink-0">
          <Selectors
            escuelas={escuelas} cursos={cursos} materias={materias}
            escuelaId={escuelaId} cursoId={cursoId} materiaId={materiaId}
            search={search}
            onEscuelaChange={setEscuelaId}
            onCursoChange={setCursoId}
            onMateriaChange={setMateriaId}
            onSearchChange={setSearch}
            onAdminEscuela={() => { setEditEscuelaId(null); setAdminEscuelaOpen(true); }}
            onEditEscuela={(id) => { setEditEscuelaId(id); setAdminEscuelaOpen(true); }}
            onAdminCurso={() => setAdminCursoOpen(true)}
            onAdminMateria={() => setAdminMateriaOpen(true)}
          />
        </Card>

        {/* Main content when materia is selected */}
        {typeof materiaId === "number" && materiaId > 0 && (() => {
          return (<>
            {sm && (sm.dia || sm.turno) && (
              <div className="flex justify-center text-xs" style={{ color: "var(--text-secondary)" }}>
                {sm.dia && <span className="mr-2">{sm.dia}</span>}{sm.turno && <span>{sm.turno}</span>}
              </div>
            )}

            {/* Tabs - desktop only */}
            <div className="hidden md:flex gap-1 border-b" style={{ borderColor: "var(--border-color)" }}>
              {(["alumnos", "asistencias", "agenda"] as const).map(t => (
                <button key={t} onClick={() => setTab(t)}
                  className="px-4 py-2 text-sm font-medium rounded-t-lg border border-b-0 -mb-px transition-colors"
                  style={{
                    backgroundColor: tab === t ? "var(--bg-card)" : "transparent",
                    color: tab === t ? "var(--text-primary)" : "var(--text-secondary)",
                    borderColor: "var(--border-color)",
                    borderTop: tab === t
                      ? `3px solid ${t === "alumnos" ? "var(--accent)" : t === "asistencias" ? "#f59e0b" : "#8b5cf6"}`
                      : "3px solid transparent",
                  }}>{t === "alumnos" ? "Alumnos" : t === "asistencias" ? "Asistencias" : "Agenda"}</button>
              ))}
            </div>

            {/* Alumnos tab */}
            {tab === "alumnos" && (
              <div className="flex flex-col">
                <Card padding={false}>
                  <div className="p-2 md:p-3 space-y-1.5 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <SectionTitle>Alumnos</SectionTitle>
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setEditingAlumno(null); setFormOpen(true); }} className="btn btn-primary btn-sm !text-xs md:!text-sm !px-2 md:!px-3">+ Agregar</button>
                        <DropdownActions label="Herramientas" actions={[
                          { label: "Eliminar Todos", onClick: async () => { const ok = await confirm(`¿Eliminar TODOS los alumnos de ${anioLectivo}?`); if (!ok) return; const r = await deleteAllAlumnos(Number(escuelaId), Number(cursoId), Number(materiaId), anioLectivo); await alert(`Se eliminaron ${r.deleted} alumno(s) de ${anioLectivo}`); loadAlumnos(); }, variant: "danger" },
                          { label: "Importar Excel", onClick: () => setImportModal("excel") },
                          { label: "Pegar Lista", onClick: () => setImportModal("paste") },
                          { label: "Exportar Backup", onClick: exportBackup },
                          { label: "Importar Backup", onClick: () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json"; i.onchange = async (e: any) => { const f = e.target.files?.[0]; if (f) { try { await importBackup(f); await alert("Datos restaurados"); loadAlumnos(); } catch { await alert("Error"); } } }; i.click(); } },
                        ]} />
                      </div>
                    </div>

                    <StatsBar alumnos={alumnos} />

                    <GoogleFormSync escuelaId={Number(escuelaId)} cursoId={Number(cursoId)} materiaId={Number(materiaId)} anioLectivo={anioLectivo} onSync={loadAlumnos} />
                  </div>

                  <div className="border-t" style={{ borderColor: "var(--border-color)" }}>
                    <StudentTable alumnos={alumnos} onRefresh={loadAlumnos} onEdit={a => { setEditingAlumno(a); setFormOpen(true); }} materiaId={Number(materiaId)} anioLectivo={anioLectivo} />
                  </div>
                </Card>
              </div>
            )}

            {/* Asistencias tab */}
            {tab === "asistencias" && (
              <div className="flex flex-col">
                <Card>
                  <Asistencias alumnos={alumnos} materiaId={Number(materiaId)} dia={sm?.dia || ""} />
                </Card>
              </div>
            )}

            {/* Agenda tab */}
            {tab === "agenda" && (
              <div className="flex flex-col">
                <Card>
                  <Agenda materiaId={Number(materiaId)} />
                </Card>
              </div>
            )}
          </>);
        })()}

        {/* No materia selected */}
        {(!materiaId || materiaId === 0) && (
          <EmptyState message="Seleccioná una escuela, curso y materia para comenzar" icon="📚" />
        )}
      </main>

      {/* StudentForm modal */}
      {formOpen && (
        <StudentForm
          alumno={editingAlumno}
          escuelaId={editingAlumno ? editingAlumno.escuelaId : Number(escuelaId)}
          cursoId={editingAlumno ? editingAlumno.cursoId : Number(cursoId)}
          materiaId={editingAlumno ? editingAlumno.materiaId : Number(materiaId)}
          anioLectivo={editingAlumno ? editingAlumno.anioLectivo : anioLectivo}
          onClose={() => { setFormOpen(false); setEditingAlumno(null); }}
          onSaved={() => { setFormOpen(false); setEditingAlumno(null); loadAlumnos(); }}
        />
      )}

      {/* Admin modals */}
      {adminEscuelaOpen && <AdminEscuela editId={editEscuelaId} onClose={() => { setAdminEscuelaOpen(false); setEditEscuelaId(null); }} onChanged={refreshSelections} />}
      {adminCursoOpen && <AdminCurso
        initialEscuelaId={escuelaId ? Number(escuelaId) : undefined}
        initialCursoId={cursoId ? Number(cursoId) : undefined}
        onClose={() => setAdminCursoOpen(false)}
        onChanged={refreshSelections}
      />}
      {adminMateriaOpen && <AdminMateria onClose={() => setAdminMateriaOpen(false)} onChanged={refreshSelections}
        initialEscuelaId={escuelaId ? Number(escuelaId) : undefined}
        initialCursoId={cursoId ? Number(cursoId) : undefined}
        initialMateriaId={materiaId ? Number(materiaId) : undefined} />}

      {/* Settings modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-4">
          <div className="rounded-none md:rounded-xl shadow-xl w-full max-w-md p-4 md:p-6" style={{ backgroundColor: "var(--bg-card)" }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Ajustes</h2>
              <button onClick={() => setSettingsOpen(false)} className="p-2 rounded hover:bg-[var(--hover-bg)] touch-target" style={{ color: "var(--text-secondary)" }}>✕</button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Cálculo de Nota Final</label>
                <select value={notaFinalMode} onChange={e => setNotaFinalMode(e.target.value)}
                  className="input">
                  <option value="auto">Automático (promedio de cuatrimestres)</option>
                  <option value="manual">Manual (carga docente)</option>
                </select>
              </div>
              <button onClick={async () => {
                await saveSettings({ notaFinalMode });
                setApiNotaMode(notaFinalMode);
                await alert("Configuración guardada.");
                setSettingsOpen(false);
              }} className="btn btn-primary">Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* Import Excel modal */}
      {importModal === "excel" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-4">
          <div className="rounded-none md:rounded-xl shadow-xl w-full max-w-md p-4 md:p-6" style={{ backgroundColor: "var(--bg-card)" }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Importar Excel</h2>
              <button onClick={() => { setImportModal(null); setImportFile(null); }} className="p-2 rounded hover:bg-[var(--hover-bg)] touch-target" style={{ color: "var(--text-secondary)" }}>✕</button>
            </div>
            <div className="space-y-3">
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>Seleccioná un archivo de Excel (.xlsx) con los nombres de los alumnos.</p>
              <input type="file" accept=".xlsx,.xls" onChange={e => setImportFile(e.target.files?.[0] || null)}
                className="block w-full text-sm" />
              <div className="flex gap-2 justify-end">
                <button onClick={() => { setImportModal(null); setImportFile(null); }} className="btn btn-secondary btn-sm">Cancelar</button>
                <button onClick={handleImportExcel} disabled={!importFile || importing} className="btn btn-primary btn-sm">{importing ? "Importando..." : "Importar"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Paste list modal */}
      {importModal === "paste" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-4">
          <div className="rounded-none md:rounded-xl shadow-xl w-full max-w-md p-4 md:p-6" style={{ backgroundColor: "var(--bg-card)" }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Pegar Lista</h2>
              <button onClick={() => { setImportModal(null); setImportListText(""); }} className="p-2 rounded hover:bg-[var(--hover-bg)] touch-target" style={{ color: "var(--text-secondary)" }}>✕</button>
            </div>
            <div className="space-y-3">
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>Pegá los nombres, uno por línea.</p>
              <textarea value={importListText} onChange={e => setImportListText(e.target.value)} rows={8}
                className="input resize-none" placeholder="Apellido, Nombre&#10;Apellido, Nombre" />
              <div className="flex gap-2 justify-end">
                <button onClick={() => { setImportModal(null); setImportListText(""); }} className="btn btn-secondary btn-sm">Cancelar</button>
                <button onClick={handleImportList} disabled={!importListText.trim() || importing} className="btn btn-primary btn-sm">{importing ? "Importando..." : "Importar"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmModal}
      {alertModal}

      {/* Bottom nav - mobile only */}
      {typeof materiaId === "number" && materiaId > 0 && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex border-t"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-color)",
            boxShadow: "0 -2px 8px rgba(0,0,0,0.08)",
            paddingBottom: "env(safe-area-inset-bottom, 0px)",
          }}>
          {([
            { key: "alumnos" as const, label: "Alumnos", icon: "📋", color: "var(--accent)" },
            { key: "asistencias" as const, label: "Asistencias", icon: "✅", color: "#f59e0b" },
            { key: "agenda" as const, label: "Agenda", icon: "📅", color: "#8b5cf6" },
          ]).map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className="flex-1 flex flex-col items-center justify-center pt-1.5 pb-1 gap-0.5 transition-all active:scale-95"
              style={{
                color: tab === t.key ? t.color : "var(--text-secondary)",
                backgroundColor: "transparent",
              }}>
              <span className="text-lg leading-none">{t.icon}</span>
              <span className="text-[9px] font-semibold tracking-wide">{t.label}</span>
              {tab === t.key && (
                <span className="w-4 h-0.5 rounded-full mt-0.5" style={{ backgroundColor: t.color }} />
              )}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
