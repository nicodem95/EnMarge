"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight, ClipboardList, Palette, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { addDays, assignmentSchema, assignmentsSchema, deadlineWarning, demoAssignments, localDate, mondayOf, proposeStepDates, type Assignment } from "@/lib/demo";
import { customThemeTokens, defaultTheme, palettes, themeSchema, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

const STORAGE_KEY = "en-marge-demo-v1";
const DARK_SCHEME = "(prefers-color-scheme: dark)";

function subscribeToAppearance(onChange: () => void) {
  const query = window.matchMedia(DARK_SCHEME);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function systemIsDark() {
  return window.matchMedia(DARK_SCHEME).matches;
}

function serverIsDark() {
  return false;
}

function dateLabel(value: string, options: Intl.DateTimeFormatOptions): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", options).format(new Date(year, month - 1, day, 12));
}

function deadlineLabel(value: string): string {
  return `${dateLabel(value, { day: "numeric", month: "short" })} · ${value.slice(11).replace(":", "h")}`;
}

function status(assignment: Assignment): string {
  if (assignment.submittedAt) return "Rendu";
  if (assignment.finished) return "Terminé · à déposer";
  if (!assignment.steps.length) return "Sans étapes";
  return `${assignment.steps.filter((step) => step.done).length}/${assignment.steps.length} étapes`;
}

function AssignmentForm({ assignment, onSubmit, formError, storageError, onCancel }: {
  assignment?: Assignment;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  formError: string;
  storageError: string;
  onCancel?: () => void;
}) {
  return (
    <form className="form" onSubmit={onSubmit}>
      <label>Titre du rendu <input name="title" required maxLength={200} placeholder="Ex. Dissertation sur le roman" defaultValue={assignment?.title} /></label>
      <label>Matière <span>facultatif</span><input name="subject" maxLength={100} placeholder="Ex. Littérature moderne" defaultValue={assignment?.subject} /></label>
      <label>Date et heure limites <input name="deadline" type="datetime-local" required defaultValue={assignment?.deadline} /></label>
      <label>Consignes <span>facultatif</span><textarea name="instructions" rows={3} placeholder="Les indications de l’enseignant·e" defaultValue={assignment?.instructions} /></label>
      <label>Lien vers le sujet <span>facultatif</span><input name="documentUrl" type="url" placeholder="https://" defaultValue={assignment?.documentUrl} /></label>
      <label>Lien de dépôt <span>facultatif</span><input name="submissionUrl" type="url" placeholder="https://" defaultValue={assignment?.submissionUrl} /></label>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      {storageError && <p className="form-error" role="alert">{storageError}</p>}
      <button className="primary-button" type="submit">{assignment ? "Enregistrer les modifications" : "Créer le rendu"} <ArrowRight size={17} /></button>
      {onCancel && <button className="secondary-button" type="button" onClick={onCancel}>Annuler</button>}
    </form>
  );
}

export function Demo() {
  const [assignments, setAssignments] = useState<Assignment[] | null>(null);
  const [today, setToday] = useState<Date | null>(null);
  const [selected, setSelected] = useState("");
  const [tab, setTab] = useState<"agenda" | "rendus">("agenda");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingStep, setEditingStep] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<{ assignmentId: string; stepId: string } | null>(null);
  const [stepError, setStepError] = useState("");
  const [proposal, setProposal] = useState<ReturnType<typeof proposeStepDates> | null>(null);
  const [proposalError, setProposalError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [formError, setFormError] = useState("");
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [themeOpen, setThemeOpen] = useState(false);
  const [themeError, setThemeError] = useState("");
  const prefersDark = useSyncExternalStore(subscribeToAppearance, systemIsDark, serverIsDark);
  const resolvedAppearance = theme.appearance === "automatique"
    ? (prefersDark ? "sombre" : "clair")
    : theme.appearance;

  useEffect(() => {
    try {
      const current = new Date();
      const stored = localStorage.getItem(STORAGE_KEY);
      const parsed = stored === null ? demoAssignments(current) : assignmentsSchema.parse(JSON.parse(stored));
      // Initialisation depuis le stockage du navigateur, indisponible au rendu serveur.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAssignments(parsed);
      setToday(current);
      setSelected(localDate(current));
    } catch {
      setStorageError("Impossible de lire la démonstration locale. Tes données n’ont pas été remplacées.");
    }
  }, []);

  useEffect(() => {
    const refresh = () => setToday(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved !== null) {
        // Le choix local ne peut être lu qu'après le rendu serveur.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTheme(themeSchema.parse(JSON.parse(saved)));
      }
    } catch {
      setThemeError("Impossible de lire le thème enregistré. Choisis un thème pour le remplacer.");
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.palette = theme.palette;
    root.dataset.appearance = resolvedAppearance;
    const tokens = customThemeTokens({ ...theme, appearance: resolvedAppearance });
    for (const [name, value] of Object.entries(tokens)) {
      if (theme.palette === "personnalise") root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
  }, [theme, resolvedAppearance]);

  function saveTheme(next: Theme) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(next));
      setTheme(next);
      setThemeError("");
    } catch {
      setThemeError("Impossible d’enregistrer ce thème sur cet appareil. Le choix précédent reste actif.");
    }
  }

  function save(next: Assignment[]): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setAssignments(next);
      setStorageError("");
      setProposal(null);
      setProposalError("");
      return true;
    } catch {
      setStorageError("Enregistrement impossible sur cet appareil. La modification n’a pas été appliquée.");
      return false;
    }
  }

  function updateAssignment(id: string, change: (item: Assignment) => Assignment) {
    if (assignments) save(assignments.map((item) => item.id === id ? change(item) : item));
  }

  function reset() {
    if (!window.confirm("Réinitialiser la démonstration ? Toutes tes modifications locales seront effacées.")) return;
    const now = new Date();
    if (save(demoAssignments(now))) {
      setToday(now);
      setSelected(localDate(now));
      setActiveId(null);
    }
  }

  function saveAssignment(event: React.FormEvent<HTMLFormElement>, existing?: Assignment) {
    event.preventDefault();
    if (!assignments) return;
    const form = new FormData(event.currentTarget);
    const result = assignmentSchema.safeParse({
      id: existing?.id ?? crypto.randomUUID(),
      title: form.get("title"),
      subject: form.get("subject"),
      instructions: form.get("instructions"),
      documentUrl: form.get("documentUrl"),
      submissionUrl: form.get("submissionUrl"),
      deadline: form.get("deadline"),
      finished: existing?.finished ?? false,
      submittedAt: existing?.submittedAt ?? null,
      steps: existing?.steps ?? [],
    });
    if (!result.success) {
      setFormError(result.error.issues[0]?.message ?? "Vérifie les informations du rendu.");
      return;
    }
    const next = existing
      ? assignments.map((item) => item.id === existing.id ? result.data : item)
      : [...assignments, result.data];
    if (save(next)) {
      setFormError("");
      setCreating(false);
      setEditing(false);
      if (!existing) setTab("rendus");
      setActiveId(result.data.id);
    }
  }

  if (!assignments || !today) {
    return (
      <main className="loading">
        <p className="wordmark">en marge<span>.</span></p>
        <p>{storageError || "Ouverture de la démonstration…"}</p>
        {storageError && <button className="text-button" onClick={reset}>Réinitialiser la démonstration</button>}
      </main>
    );
  }

  const selectedDate = new Date(`${selected}T12:00:00`);
  const monday = mondayOf(selectedDate);
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const daySteps = assignments.flatMap((assignment) =>
    assignment.steps.filter((step) => step.date === selected).map((step) => ({ assignment, step })),
  );
  const upcoming = [...assignments].filter((item) => !item.submittedAt).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const active = assignments.find((item) => item.id === activeId);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="wordmark">en marge<span>.</span></p>
          <p className="tagline">Organise tes semaines. Vis le reste.</p>
        </div>
        <div className="header-actions">
          <span className="demo-pill">Démo</span>
          <button className="theme-trigger" onClick={() => setThemeOpen(true)}><Palette size={18} /><span>Personnaliser</span></button>
        </div>
      </header>

      <main className="main-content">
        <div className="demo-notice">
          <span>Démonstration locale</span> · Données fictives, enregistrées uniquement sur cet appareil. Pas de compte ni de synchronisation.
          <button onClick={reset} className="reset-button"><RotateCcw size={14} /> Réinitialiser</button>
        </div>
        {storageError && <p className="error-banner" role="alert">{storageError}</p>}

        {tab === "agenda" ? (
          <>
            <section className="intro">
              <p className="eyebrow">TON ESPACE POUR RESPIRER</p>
              <h1>Ta semaine,<br /><em>en un coup d’œil.</em></h1>
              <p>Un peu d’organisation, beaucoup plus de place pour le reste.</p>
            </section>

            <section className="week-card" aria-label="Sélection de la semaine">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">AU FIL DES JOURS</p>
                  <h2>Cette semaine</h2>
                </div>
                <div className="week-controls">
                  <button className="icon-button" aria-label="Semaine précédente" onClick={() => setSelected(localDate(addDays(selectedDate, -7)))}><ArrowLeft size={18} /></button>
                  <button className="icon-button" aria-label="Semaine suivante" onClick={() => setSelected(localDate(addDays(selectedDate, 7)))}><ArrowRight size={18} /></button>
                </div>
              </div>
              <p className="week-range">{dateLabel(localDate(days[0]), { day: "numeric", month: "long" })} — {dateLabel(localDate(days[6]), { day: "numeric", month: "long", year: "numeric" })}</p>
              <div className="day-strip">
                {days.map((day) => {
                  const key = localDate(day);
                  const count = assignments.flatMap((a) => a.steps).filter((step) => step.date === key && !step.done).length;
                  return (
                    <button key={key} className={`day-button ${selected === key ? "selected" : ""}`} onClick={() => setSelected(key)} aria-pressed={selected === key} aria-label={`${dateLabel(key, { weekday: "long", day: "numeric", month: "long" })}, ${count} étape${count > 1 ? "s" : ""} à faire`}>
                      <span>{dateLabel(key, { weekday: "short" }).replace(".", "")}</span>
                      <strong>{day.getDate()}</strong>
                      <span className="day-count" aria-hidden="true">{count ? count : "–"}</span>
                    </button>
                  );
                })}
              </div>
              <p className="week-legend">Nombre d’étapes à faire par jour</p>
            </section>

            <div className="content-grid">
              <section className="day-section">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">TON PROGRAMME</p>
                    <h2 className="capitalize">{dateLabel(selected, { weekday: "long", day: "numeric", month: "long" })}</h2>
                  </div>
                  <span className="count-badge">{daySteps.length}</span>
                </div>
                {daySteps.length === 0 ? (
                  <div className="empty-card"><span>✳</span><p>Rien de planifié pour ce jour.</p><small>Ajoute des étapes à tes rendus pour les retrouver ici.</small></div>
                ) : (
                  <div className="step-list">
                    {daySteps.map(({ assignment, step }) => (
                      <div className="step-entry" key={step.id}>
                        <div className="step-row">
                        <button className={`check-button ${step.done ? "checked" : ""}`} aria-label={`${step.done ? "Marquer à faire" : "Terminer"} : ${step.title}`} onClick={() => updateAssignment(assignment.id, (item) => ({ ...item, steps: item.steps.map((s) => s.id === step.id ? { ...s, done: !s.done } : s) }))}>{step.done && <Check size={15} />}</button>
                        <button className="step-main" onClick={() => setActiveId(assignment.id)}>
                          <span className={step.done ? "completed" : ""}>{step.title}</span>
                          <small>{assignment.subject || "Rendu"} · {assignment.title}</small>
                        </button>
                        <button className="icon-button" aria-label={`Ouvrir ${assignment.title}`} onClick={() => setActiveId(assignment.id)}><ChevronRight size={18} /></button>
                        </div>
                        <div className="reschedule">
                          {rescheduling?.assignmentId === assignment.id && rescheduling.stepId === step.id ? <>
                            <label className="date-field">Nouvelle date <input type="date" value={step.date} onChange={(event) => {
                              const date = event.target.value;
                              if (!date) return;
                              if (save(assignments.map((item) => item.id === assignment.id ? {
                                ...item, steps: item.steps.map((entry) => entry.id === step.id ? { ...entry, date } : entry),
                              } : item))) setRescheduling(null);
                            }} /></label>
                            <button className="text-button" onClick={() => setRescheduling(null)}>Annuler</button>
                          </> : <button className="text-button" aria-label={`Reporter : ${step.title}`} onClick={() => setRescheduling({ assignmentId: assignment.id, stepId: step.id })}>Reporter</button>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="deadline-section">
                <div className="section-heading">
                  <div><p className="eyebrow">GARDER LE CAP</p><h2>Prochains rendus</h2></div>
                  <button className="text-button" onClick={() => setTab("rendus")}>Tout voir <ArrowRight size={15} /></button>
                </div>
                {upcoming.length === 0 ? <p className="empty-inline">Aucun rendu à déposer.</p> : upcoming.slice(0, 3).map((item) => (
                  <button key={item.id} className="deadline-row" onClick={() => setActiveId(item.id)}>
                    <span className="deadline-date">{dateLabel(item.deadline, { day: "2-digit" })}<small>{dateLabel(item.deadline, { month: "short" })}</small></span>
                    <span className="deadline-content"><strong>{item.title}</strong><small>{item.subject || "Sans matière"} · {status(item)}</small>{deadlineWarning(item, today) && <span className="deadline-warning">{deadlineWarning(item, today)}</span>}</span>
                    <ChevronRight size={17} />
                  </button>
                ))}
              </section>
            </div>
          </>
        ) : (
          <section className="assignments-section">
            <p className="eyebrow">TOUT AU MÊME ENDROIT</p>
            <h1>Mes <em>rendus.</em></h1>
            <p className="muted">Les sujets, les étapes et les dates qui comptent.</p>
            <div className="assignment-list">
              {[...assignments].sort((a, b) => a.deadline.localeCompare(b.deadline)).map((item) => (
                <button className="assignment-card" key={item.id} onClick={() => setActiveId(item.id)}>
                  <span className="card-top"><span className="subject-pill">{item.subject || "Sans matière"}</span><span>{deadlineLabel(item.deadline)}</span></span>
                  <strong>{item.title}</strong>
                  {deadlineWarning(item, today) && <span className="deadline-warning">{deadlineWarning(item, today)}</span>}
                  <span className="card-bottom"><span>{status(item)}</span><ChevronRight size={18} /></span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navigation de la démonstration">
        <button className={tab === "agenda" ? "nav-active" : ""} onClick={() => setTab("agenda")} aria-current={tab === "agenda" ? "page" : undefined}><CalendarDays size={21} /><span>Agenda</span></button>
        <button className="add-button" onClick={() => { setFormError(""); setCreating(true); }} aria-label="Ajouter un rendu"><Plus size={27} /></button>
        <button className={tab === "rendus" ? "nav-active" : ""} onClick={() => setTab("rendus")} aria-current={tab === "rendus" ? "page" : undefined}><ClipboardList size={21} /><span>Rendus</span></button>
      </nav>

      <Dialog.Root open={themeOpen} onOpenChange={setThemeOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="sheet theme-studio">
            <div className="sheet-heading studio-heading">
              <div><p className="eyebrow">EN MARGE / RÉGLAGES</p><Dialog.Title>Apparence</Dialog.Title></div>
              <Dialog.Close className="icon-button" aria-label="Fermer"><X size={20} /></Dialog.Close>
            </div>
            <Dialog.Description className="sheet-description">Personnalise ton agenda. Tes choix sont enregistrés sur cet appareil.</Dialog.Description>
            <div className="studio-layout">
              <section className="studio-preview" aria-label="Aperçu de ton agenda">
                <div className="preview-label"><span>APERÇU DE L’AGENDA</span><span>EN DIRECT</span></div>
                <div className="preview-window">
                  <div className="preview-calendar-heading"><strong>Cette semaine</strong><span>{dateLabel(selected, { weekday: "long", day: "numeric", month: "long" })}</span></div>
                  <div className="preview-task">
                    <span className="preview-check" aria-hidden="true" />
                    <span><strong>{daySteps[0]?.step.title ?? "Rien de planifié pour ce jour"}</strong><small>{daySteps[0]?.assignment.subject || "Programme du jour"}</small></span>
                  </div>
                  <div className="preview-next"><span>PROCHAIN RENDU{upcoming[0] ? ` · ${deadlineLabel(upcoming[0].deadline)}` : ""}</span><strong>{upcoming[0]?.title ?? "Aucun rendu à déposer"}</strong></div>
                </div>
              </section>
              <div className="studio-controls">
                <fieldset className="theme-fieldset">
                  <legend>Palette</legend>
                  <div className="palette-grid">
                    {palettes.map((palette) => (
                      <label className="palette-choice" key={palette.id}>
                        <input type="radio" name="palette" value={palette.id} checked={theme.palette === palette.id} onChange={() => saveTheme({ ...theme, palette: palette.id })} />
                        <span className="palette-card">
                          <span className="palette-art" style={{ backgroundColor: palette.colors[0], color: palette.colors[1] }} aria-hidden="true"><span>Aa</span><i style={{ backgroundColor: palette.colors[1] }} /></span>
                          <span className="palette-name"><strong>{palette.name}</strong><small>{palette.description}</small></span>
                          <span className="palette-selected" aria-hidden="true"><Check size={14} /></span>
                        </span>
                      </label>
                    ))}
                    <label className="palette-choice custom-palette">
                      <input type="radio" name="palette" value="personnalise" checked={theme.palette === "personnalise"} onChange={() => saveTheme({ ...theme, palette: "personnalise" })} />
                      <span className="palette-card">
                        <span className="palette-art custom-art" aria-hidden="true"><i style={{ backgroundColor: theme.custom.background }} /><i style={{ backgroundColor: theme.custom.accent }} /></span>
                        <span className="palette-name"><strong>Mes couleurs</strong><small>Palette personnalisée</small></span>
                        <span className="palette-selected" aria-hidden="true"><Check size={14} /></span>
                      </span>
                    </label>
                  </div>
                </fieldset>
                <fieldset className="theme-fieldset">
                  <legend>Couleurs personnalisées</legend>
                  <p className="color-description">Les teintes sont ajustées pour préserver la lisibilité.</p>
                  <div className="color-choices">
                    <label className="color-choice"><span><strong>Couleur principale</strong><small>Accents et boutons</small></span><span className="color-value">{theme.custom.accent.toUpperCase()}</span><input type="color" aria-label="Couleur principale" value={theme.custom.accent} onChange={(event) => saveTheme({ ...theme, palette: "personnalise", custom: { ...theme.custom, accent: event.target.value } })} /></label>
                    <label className="color-choice"><span><strong>Teinte du fond</strong><small>Fond de l’agenda</small></span><span className="color-value">{theme.custom.background.toUpperCase()}</span><input type="color" aria-label="Teinte du fond" value={theme.custom.background} onChange={(event) => saveTheme({ ...theme, palette: "personnalise", custom: { ...theme.custom, background: event.target.value } })} /></label>
                  </div>
                  {theme.palette === "personnalise" && <p className="custom-active">Palette personnalisée active</p>}
                </fieldset>
                <fieldset className="theme-fieldset">
                  <legend>Mode d’affichage</legend>
                  <div className="appearance-choices">
                    <label><input type="radio" name="appearance" value="clair" checked={theme.appearance === "clair"} onChange={() => saveTheme({ ...theme, appearance: "clair" })} /> Clair</label>
                    <label><input type="radio" name="appearance" value="sombre" checked={theme.appearance === "sombre"} onChange={() => saveTheme({ ...theme, appearance: "sombre" })} /> Sombre</label>
                    <label className="appearance-auto"><input type="radio" name="appearance" value="automatique" checked={theme.appearance === "automatique"} onChange={() => saveTheme({ ...theme, appearance: "automatique" })} /> Automatique</label>
                  </div>
                  <p className="appearance-help">Automatique suit les réglages clair ou sombre de ton appareil, y compris leur programmation.</p>
                </fieldset>
                {themeError && <p className="form-error" role="alert">{themeError}</p>}
                <Dialog.Close className="primary-button theme-done">Terminé</Dialog.Close>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={creating} onOpenChange={setCreating}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="sheet" onPointerDownOutside={(event) => event.preventDefault()}>
            <div className="sheet-heading"><div><p className="eyebrow">UN SUJET DE PLUS ?</p><Dialog.Title>Nouveau rendu</Dialog.Title></div><Dialog.Close className="icon-button" aria-label="Fermer"><X size={20} /></Dialog.Close></div>
            <Dialog.Description className="sheet-description">Garde les informations essentielles au même endroit. Tu pourras ajouter des étapes ensuite.</Dialog.Description>
            <AssignmentForm onSubmit={(event) => saveAssignment(event)} formError={formError} storageError={storageError} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={Boolean(active)} onOpenChange={(open) => {
        if (!open) {
          setActiveId(null);
          setEditing(false);
          setEditingStep(null);
          setFormError("");
          setStepError("");
          setProposal(null);
          setProposalError("");
        }
      }}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          {active && <Dialog.Content className="sheet">
            <div className="sheet-heading"><div><p className="eyebrow">{active.subject || "RENDU"}</p><Dialog.Title>{active.title}</Dialog.Title></div><Dialog.Close className="icon-button" aria-label="Fermer"><X size={20} /></Dialog.Close></div>
            <Dialog.Description className="sheet-description">À rendre le {deadlineLabel(active.deadline)} · {status(active)}</Dialog.Description>
            {editing ? (
              <AssignmentForm assignment={active} onSubmit={(event) => saveAssignment(event, active)} formError={formError} storageError={storageError} onCancel={() => { setEditing(false); setFormError(""); }} />
            ) : <>
            {deadlineWarning(active, today) && <p className="deadline-warning detail-warning">{deadlineWarning(active, today)}</p>}
            <div className="detail-actions">
              <button className="secondary-button" onClick={() => { setFormError(""); setEditing(true); }}>Modifier le rendu</button>
              <button className="secondary-button" onClick={() => {
                if (window.confirm(`Supprimer « ${active.title} » et toutes ses étapes ? Cette action est définitive.`) && save(assignments.filter((item) => item.id !== active.id))) {
                  setActiveId(null);
                }
              }}>Supprimer le rendu</button>
            </div>
            {active.instructions && <div className="instructions"><strong>Consignes</strong><p>{active.instructions}</p></div>}
            {(active.documentUrl || active.submissionUrl) && <div className="links">{active.documentUrl && <a href={active.documentUrl} target="_blank" rel="noopener noreferrer">Ouvrir le sujet ↗</a>}{active.submissionUrl && <a href={active.submissionUrl} target="_blank" rel="noopener noreferrer">Ouvrir la plateforme de dépôt ↗</a>}</div>}
            <div className="detail-heading"><h3>Étapes de travail</h3><span>{active.steps.length ? status(active) : "Facultatives"}</span></div>
            {active.steps.length === 0 && <p className="empty-inline">Pas d’étapes pour le moment. Tu peux aussi terminer ce rendu directement.</p>}
            <div className="detail-steps">
              {active.steps.map((step) => (
                <div className="detail-step" key={step.id}>
                  {editingStep === step.id ? (
                    <form className="step-edit" onSubmit={(event) => {
                      event.preventDefault();
                      const title = new FormData(event.currentTarget).get("stepTitle");
                      if (typeof title !== "string" || !title.trim()) {
                        setStepError("Ajoute un intitulé pour cette étape.");
                        return;
                      }
                      if (save(assignments.map((item) => item.id === active.id ? {
                        ...item, steps: item.steps.map((entry) => entry.id === step.id ? { ...entry, title: title.trim() } : entry),
                      } : item))) {
                        setEditingStep(null);
                        setStepError("");
                      }
                    }}>
                      <label>Intitulé de l’étape<input name="stepTitle" required maxLength={200} defaultValue={step.title} /></label>
                      {stepError && <p className="form-error" role="alert">{stepError}</p>}
                      <div className="step-edit-actions">
                        <button className="secondary-button" type="submit">Enregistrer</button>
                        <button className="secondary-button" type="button" onClick={() => { setEditingStep(null); setStepError(""); }}>Annuler</button>
                      </div>
                    </form>
                  ) : <>
                  <div className="step-heading">
                  <label className="step-check"><input type="checkbox" checked={step.done} onChange={(event) => updateAssignment(active.id, (item) => ({ ...item, steps: item.steps.map((s) => s.id === step.id ? { ...s, done: event.target.checked } : s) }))} /><span className={step.done ? "completed" : ""}>{step.title}</span></label>
                  <button className="icon-button" aria-label={`Modifier l’étape ${step.title}`} onClick={() => { setEditingStep(step.id); setStepError(""); }}><Pencil size={17} /></button>
                  <button className="icon-button" aria-label={`Supprimer l’étape ${step.title}`} onClick={() => {
                    if (window.confirm(`Supprimer l’étape « ${step.title} » ?`)) {
                      updateAssignment(active.id, (item) => ({ ...item, steps: item.steps.filter((entry) => entry.id !== step.id) }));
                    }
                  }}><Trash2 size={17} /></button>
                  </div>
                  <label className="date-field">Planifier ou reporter <input type="date" value={step.date} onChange={(event) => updateAssignment(active.id, (item) => ({ ...item, steps: item.steps.map((s) => s.id === step.id ? { ...s, date: event.target.value } : s) }))} /></label>
                  </>}
                </div>
              ))}
            </div>
            <form className="add-step" onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const input = new FormData(form).get("step");
              if (typeof input !== "string" || !input.trim()) return;
              const next = { ...active, steps: [...active.steps, { id: crypto.randomUUID(), title: input.trim(), date: "", done: false }] };
              if (save(assignments.map((item) => item.id === active.id ? next : item))) form.reset();
            }}>
              <label className="sr-only" htmlFor="new-step">Nouvelle étape</label>
              <input id="new-step" name="step" required maxLength={200} placeholder="Ajouter une étape" />
              <button type="submit" className="icon-button" aria-label="Ajouter l’étape"><Plus size={20} /></button>
            </form>
            {active.steps.some((step) => !step.done && !step.date) && !active.finished && !active.submittedAt && (
              <div className="planning-assist">
                <button className="secondary-button" onClick={() => {
                  const suggested = proposeStepDates(active, new Date());
                  if (suggested.length) {
                    setProposal(suggested);
                    setProposalError("");
                  } else {
                    setProposal(null);
                    setProposalError("Impossible de proposer des dates : l’échéance est déjà passée.");
                  }
                }}>Proposer une répartition</button>
                <p>Répartit les étapes non planifiées jusqu’à la veille du rendu, ou aujourd’hui si l’échéance est aujourd’hui, sans modifier les dates déjà choisies.</p>
                {proposalError && <p className="form-error" role="alert">{proposalError}</p>}
                {proposal && <>
                  <ul className="proposal-list">
                    {proposal.map(({ stepId, date }) => <li key={stepId}><span>{active.steps.find((step) => step.id === stepId)?.title}</span><strong>{dateLabel(date, { weekday: "short", day: "numeric", month: "short" })}</strong></li>)}
                  </ul>
                  <p>Vérifie ces dates : la proposition ne tient pas compte de ta disponibilité ni des autres tâches.</p>
                  <div className="step-edit-actions">
                    <button className="secondary-button" onClick={() => {
                      const current = proposeStepDates(active, new Date());
                      if (JSON.stringify(current) !== JSON.stringify(proposal)) {
                        setProposal(null);
                        setProposalError("La proposition n’est plus à jour. Demande de nouvelles dates.");
                        return;
                      }
                      updateAssignment(active.id, (item) => ({
                        ...item,
                        steps: item.steps.map((step) => {
                          const suggested = proposal.find((entry) => entry.stepId === step.id);
                          return suggested ? { ...step, date: suggested.date } : step;
                        }),
                      }));
                    }}>Appliquer ces dates</button>
                    <button className="secondary-button" onClick={() => setProposal(null)}>Annuler</button>
                  </div>
                </>}
              </div>
            )}
            <div className="status-actions">
              <label><input type="checkbox" checked={active.finished} onChange={(event) => updateAssignment(active.id, (item) => ({ ...item, finished: event.target.checked }))} /> Travail terminé</label>
              <label><input type="checkbox" checked={Boolean(active.submittedAt)} onChange={(event) => updateAssignment(active.id, (item) => ({ ...item, submittedAt: event.target.checked ? new Date().toISOString() : null }))} /> Dépôt effectué</label>
              {active.submittedAt && <small>Déclaré déposé le {new Date(active.submittedAt).toLocaleString("fr-FR")}.</small>}
            </div>
            {storageError && <p className="form-error" role="alert">{storageError}</p>}
            </>}
          </Dialog.Content>}
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
