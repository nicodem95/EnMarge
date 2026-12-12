"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import Link from "next/link";
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, CalendarDays, Check, ChevronRight, ClipboardList, GripVertical, LogOut, Palette, Pencil, Plus, Trash2, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { signIn, signOut as authSignOut } from "next-auth/react";
import { z } from "zod";
import { addDays, assignmentSchema, assignmentsSchema, dayLoad, deadlineWarning, demoAssignments, demoSessionResponseSchema, demoStateSchema, formatDuration, formatLoad, localDate, mergeAssignmentSubjects, mondayOf, nextSubjectColor, proposeStepDates, reportStepSchema, stepSchema, subjectColors, subjectSchema, subjectTextColor, subjectsForAssignments, suggestMove, type Assignment, type DemoState, type Subject } from "@/lib/demo";
import { customThemeTokens, defaultTheme, palettes, themeSchema, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";
import { PwaProfile, PwaSupport } from "@/components/pwa";

const STORAGE_KEY = "en-marge-demo-v2";
const LEGACY_STORAGE_KEY = "en-marge-demo-v1";
const PENDING_LOCAL_KEY = "en-marge-demo-pending-local";
const ONBOARDING_KEY = "en-marge-first-subject";
const DARK_SCHEME = "(prefers-color-scheme: dark)";
const authSessionSchema = z.object({
  user: z.object({ id: z.string(), name: z.string().nullish(), email: z.string().nullish() }).optional(),
}).nullable();

async function loadAuthSession() {
  const response = await fetch("/api/auth/session", { cache: "no-store" });
  if (!response.ok) throw new Error("Session request failed.");
  return authSessionSchema.parse(await response.json());
}

type LocalDemoSnapshot = {
  state: DemoState;
  syncId: string | null;
  sessionId: string | null;
  ownerId: string | null;
};

function parseLocalDemoSnapshot(value: string | null): LocalDemoSnapshot | null {
  if (value === null) return null;
  const parsed: unknown = JSON.parse(value);
  const state = demoStateSchema.parse(parsed);
  const metadata = parsed as { syncId?: unknown; sessionId?: unknown; ownerId?: unknown };
  return {
    state,
    syncId: typeof metadata.syncId === "string" ? metadata.syncId : null,
    sessionId: typeof metadata.sessionId === "string" ? metadata.sessionId : null,
    ownerId: typeof metadata.ownerId === "string" ? metadata.ownerId : null,
  };
}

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

function subjectStyle(name: string, subjects: Subject[]): React.CSSProperties | undefined {
  const subject = subjects.find((item) => item.name === name);
  return subject ? { backgroundColor: subject.color, color: subjectTextColor(subject.color) } : undefined;
}

function status(assignment: Assignment): string {
  if (assignment.submittedAt) return "Rendu";
  if (assignment.finished) return "Terminé · à déposer";
  if (!assignment.steps.length) return "Sans étapes";
  return `${assignment.steps.filter((step) => step.done).length}/${assignment.steps.length} étapes`;
}

function DurationFields({ initial }: { initial?: number | null }) {
  const presets = [15, 30, 45, 60];
  const [choice, setChoice] = useState(initial ? (presets.includes(initial) ? String(initial) : "custom") : "");
  return (
    <div className="duration-fields">
      <label>Durée estimée
        <select name="durationPreset" value={choice} onChange={(event) => setChoice(event.target.value)}>
          <option value="">Sans estimation</option>
          {presets.map((minutes) => <option value={minutes} key={minutes}>{minutes} min</option>)}
          <option value="custom">Autre durée…</option>
        </select>
      </label>
      {choice === "custom" && <label>Autre durée (min)
        <input name="durationCustom" type="number" min="1" max="1440" step="1" placeholder="Facultatif" defaultValue={initial && !presets.includes(initial) ? initial : ""} />
      </label>}
    </div>
  );
}

function durationFromForm(form: FormData): number | null {
  const custom = form.get("durationCustom");
  const preset = form.get("durationPreset");
  const value = typeof custom === "string" && custom.trim() ? custom : preset === "custom" ? "" : preset;
  return typeof value === "string" && value ? Number(value) : null;
}

function AssignmentForm({ assignment, subjects, onSubmit, formError, storageError, onCancel, onCreateSubject, subjectError }: {
  assignment?: Assignment;
  subjects: Subject[];
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  formError: string;
  storageError: string;
  onCancel?: () => void;
  onCreateSubject: (event: React.FormEvent<HTMLFormElement>) => boolean;
  subjectError: string;
}) {
  const [addingSubject, setAddingSubject] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(assignment?.subject ?? "");
  return (
    <>
    <form className="form" onSubmit={onSubmit}>
      <label>Titre du rendu <input name="title" required maxLength={200} placeholder="Ex. Dissertation sur le roman" defaultValue={assignment?.title} /></label>
      <label>Matière <span>facultatif</span>
        <select name="subject" value={selectedSubject} onChange={(event) => setSelectedSubject(event.target.value)}>
          <option value="">Sans matière</option>
          {subjects.filter((subject) => !subject.archived || subject.name === assignment?.subject).map((subject) => (
            <option key={subject.name} value={subject.name}>{subject.name}{subject.archived ? " · archivée" : ""}</option>
          ))}
        </select>
      </label>
      <button className="text-button" type="button" onClick={() => setAddingSubject((open) => !open)}>Créer une matière</button>
      <label>Date et heure limites <input name="deadline" type="datetime-local" required defaultValue={assignment?.deadline} /></label>
      <label>Consignes <span>facultatif</span><textarea name="instructions" rows={3} placeholder="Les indications de l’enseignant·e" defaultValue={assignment?.instructions} /></label>
      <label>Lien vers le sujet <span>facultatif</span><input name="documentUrl" type="url" placeholder="https://" defaultValue={assignment?.documentUrl} /></label>
      <label>Lien de dépôt <span>facultatif</span><input name="submissionUrl" type="url" placeholder="https://" defaultValue={assignment?.submissionUrl} /></label>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      {storageError && <p className="form-error" role="alert">{storageError}</p>}
      <button className="primary-button" type="submit">{assignment ? "Enregistrer les modifications" : "Créer le rendu"} <ArrowRight size={17} /></button>
      {onCancel && <button className="secondary-button" type="button" onClick={onCancel}>Annuler</button>}
    </form>
    {addingSubject && <SubjectForm
      subjects={subjects}
      onSubmit={(event) => {
        const name = String(new FormData(event.currentTarget).get("subjectName") ?? "").trim();
        if (onCreateSubject(event)) {
          setSelectedSubject(name);
          setAddingSubject(false);
        }
      }}
      onCancel={() => setAddingSubject(false)}
      formError={subjectError}
      storageError={storageError}
    />}
    </>
  );
}

function SubjectForm({ subject, subjects, onSubmit, onCancel, formError, storageError, cancelLabel = "Annuler" }: {
  subject?: Subject;
  subjects: Subject[];
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  formError: string;
  storageError: string;
  cancelLabel?: string;
}) {
  const [color, setColor] = useState(() => subject?.color ?? nextSubjectColor(subjects));
  return (
    <form className="form subject-form" onSubmit={onSubmit}>
      <label>Nom de la matière<input name="subjectName" required maxLength={100} placeholder="Ex. Histoire" defaultValue={subject?.name} /></label>
      <input name="subjectColor" type="hidden" value={color} />
      <fieldset className="subject-color-options">
        <legend>Couleur de la matière</legend>
        <div className="subject-color-grid">
          {subjectColors.map((choice) => <label className="subject-color-choice" key={choice.color}>
            <input type="radio" name="subjectColorPreset" value={choice.color} checked={color.toLowerCase() === choice.color} onChange={() => setColor(choice.color)} />
            <span className="subject-color-tile">
              <span className="subject-color-swatch" style={{ backgroundColor: choice.color, color: subjectTextColor(choice.color) }} aria-hidden="true">
                {color.toLowerCase() === choice.color && <Check size={18} />}
              </span>
              <strong>{choice.name}</strong>
            </span>
          </label>)}
        </div>
      </fieldset>
      <details className="subject-custom-color" open={Boolean(subject && !subjectColors.some((choice) => choice.color === subject.color.toLowerCase()))}>
        <summary>Autre couleur</summary>
        <label className="subject-color-field">Couleur personnalisée<input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
      </details>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      {storageError && <p className="form-error" role="alert">{storageError}</p>}
      <div className="subject-form-actions">
        <button className="primary-button" type="submit">{subject ? "Enregistrer la matière" : "Créer la matière"} <ArrowRight size={17} /></button>
        <button className="secondary-button" type="button" onClick={onCancel}>{cancelLabel}</button>
      </div>
    </form>
  );
}

function ThemePreview({ theme, appearance, miniature = false }: {
  theme: Theme;
  appearance: "clair" | "sombre";
  miniature?: boolean;
}) {
  return (
    <span
      className={`theme-sample preview-window${miniature ? " preview-miniature" : ""}`}
      data-palette={theme.palette}
      data-appearance={appearance}
      style={{
        ...(theme.palette === "personnalise" ? customThemeTokens({ ...theme, appearance }) : {}),
        backgroundColor: "var(--paper)", color: "var(--ink)",
      }}
      aria-hidden={miniature || undefined}
    >
      {miniature && <span className="wordmark preview-wordmark">en marge<span>.</span></span>}
      {!miniature && <span className="preview-title">Ma <em>semaine.</em></span>}
      <span className="preview-days">
        <span className="preview-day preview-day-selected"><span>Lun. <strong>7</strong></span><small>45 min</small></span>
        <span className="preview-day"><span>Mar. <strong>8</strong></span><small>30 min</small></span>
        <span className="preview-day"><span>Mer. <strong>9</strong></span><small>Libre</small></span>
      </span>
      <span className="preview-next">
        <span className="preview-next-label">Prochain rendu</span>
        <span className="preview-next-date">12<small>déc.</small></span>
        <span className="preview-next-copy"><strong>Analyse filmique</strong>{!miniature && <small>Études cinématographiques</small>}</span>
      </span>
      {!miniature && <span className="preview-task">
        <span className="preview-check" aria-hidden="true" />
        <span><strong>Relire mes notes</strong><small>Analyse filmique</small></span>
        <span className="preview-duration">45 min</span>
      </span>}
    </span>
  );
}

function SortableStep({ id, title, index, count, disabled, onMove, children, actions }: {
  id: string;
  title: string;
  index: number;
  count: number;
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  children: React.ReactNode;
  actions: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  return (
    <div ref={setNodeRef} className={`detail-step${isDragging ? " step-dragging" : ""}`} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <div className="step-order">
        <button ref={setActivatorNodeRef} {...attributes} {...listeners} className="icon-button drag-handle" disabled={disabled || count < 2} aria-label={`Réordonner l’étape ${title}`}><GripVertical size={18} /></button>
        <span>Étape {index + 1} sur {count}</span>
        <button className="icon-button" disabled={disabled || index === 0} aria-label={`Monter l’étape ${title}`} onClick={() => onMove(index, index - 1)}><ArrowUp size={17} /></button>
        <button className="icon-button" disabled={disabled || index === count - 1} aria-label={`Descendre l’étape ${title}`} onClick={() => onMove(index, index + 1)}><ArrowDown size={17} /></button>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Demo() {
  const [assignments, setAssignments] = useState<Assignment[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [today, setToday] = useState<Date | null>(null);
  const [selected, setSelected] = useState("");
  const [tab, setTab] = useState<"agenda" | "rendus" | "profil" | "matieres">("agenda");
  const [rendusView, setRendusView] = useState<"todo" | "submitted">("todo");
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingStep, setEditingStep] = useState<string | null>(null);
  const [sortingStep, setSortingStep] = useState(false);
  const [durationFormKey, setDurationFormKey] = useState(0);
  const [rescheduling, setRescheduling] = useState<{ assignmentId: string; stepId: string } | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState("");
  const reportPending = useRef(false);
  const clearPending = useRef(false);
  const [clearTarget, setClearTarget] = useState<{ sessionId: string; ownerId: string; label: string } | null>(null);
  const [clearConfirmation, setClearConfirmation] = useState("");
  const [clearBusy, setClearBusy] = useState(false);
  const [clearError, setClearError] = useState("");
  const [stepError, setStepError] = useState("");
  const [proposal, setProposal] = useState<ReturnType<typeof proposeStepDates> | null>(null);
  const [proposalError, setProposalError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [databaseError, setDatabaseError] = useState("");
  const [dismissedRolloverDay, setDismissedRolloverDay] = useState("");
  const [authError, setAuthError] = useState("");
  const [authUser, setAuthUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [subjectError, setSubjectError] = useState("");
  const [subjectFormOpen, setSubjectFormOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [themeOpen, setThemeOpen] = useState(false);
  const [themeError, setThemeError] = useState("");
  const databaseWriteQueue = useRef<Promise<void>>(Promise.resolve());
  const initializationStarted = useRef(false);
  const sessionIdRef = useRef<string | null>(null);
  const ownerIdRef = useRef<string | null>(null);
  const sortSensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const prefersDark = useSyncExternalStore(subscribeToAppearance, systemIsDark, serverIsDark);
  const resolvedAppearance = theme.appearance === "automatique"
    ? (prefersDark ? "sombre" : "clair")
    : theme.appearance;

  useEffect(() => {
    let active = true;
    loadAuthSession()
      .then((data) => {
        if (active) {
          setAuthUser(data?.user
            ? { id: data.user.id, name: data.user.name ?? "", email: data.user.email ?? "" }
            : null);
          setAuthError("");
        }
      })
      .catch(() => {
        if (active) setAuthError("Impossible de vérifier la connexion. Réessaie dans un instant.");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initializationStarted.current) return;
    initializationStarted.current = true;

    async function initialize() {
      const current = new Date();
      let localState: DemoState | null = null;
      let localSessionId: string | null = null;
      let localOwnerId: string | null = null;
      let pendingSyncId: string | null = null;
      let pendingBackup: LocalDemoSnapshot | null = null;
      let localReadError = "";
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        const legacyStored = stored === null ? localStorage.getItem(LEGACY_STORAGE_KEY) : null;
        const snapshot = parseLocalDemoSnapshot(stored);
        if (snapshot) {
          localState = snapshot.state;
          localSessionId = snapshot.sessionId;
          localOwnerId = snapshot.ownerId;
          pendingSyncId = snapshot.syncId;
        } else {
          const parsedAssignments = legacyStored === null
            ? demoAssignments(current)
            : assignmentsSchema.parse(JSON.parse(legacyStored));
          const parsedSubjects = subjectsForAssignments(parsedAssignments);
          localState = {
            assignments: parsedAssignments,
            subjects: mergeAssignmentSubjects(parsedSubjects, parsedAssignments),
          };
        }
      } catch {
        localReadError = "Impossible de lire la copie locale. Les données existantes n’ont pas été remplacées.";
      }
      try {
        pendingBackup = parseLocalDemoSnapshot(localStorage.getItem(PENDING_LOCAL_KEY));
      } catch {
        if (!localReadError) localReadError = "Impossible de lire une sauvegarde locale en attente.";
      }
      if (!localState && pendingBackup) {
        localState = pendingBackup.state;
        localSessionId = pendingBackup.sessionId;
        localOwnerId = pendingBackup.ownerId;
        pendingSyncId = pendingBackup.syncId;
      }

      let state: DemoState | null = null;
      let remoteError = "";
      let syncWarning = "";
      let remoteSessionId: string | null = null;
      let remoteUserId: string | null = null;
      try {
        const response = await fetch("/api/demo-state", { cache: "no-store" });
        if (!response.ok) throw new Error("Database request failed.");
        const result = demoSessionResponseSchema.safeParse(await response.json());
        if (!result.success) throw new Error("Invalid database response.");
        remoteSessionId = result.data.sessionId;
        remoteUserId = result.data.userId;
        sessionIdRef.current = remoteSessionId;

        const matchingBackup = pendingBackup?.sessionId === remoteSessionId ? pendingBackup : null;
        const selectedLocalState = matchingBackup?.state ?? localState;
        const selectedSyncId = matchingBackup?.syncId ?? pendingSyncId;
        const selectedSessionId = matchingBackup?.sessionId ?? localSessionId;
        const selectedOwnerId = matchingBackup?.ownerId ?? localOwnerId;
        const localBelongsToSession = selectedSessionId === remoteSessionId;

        if (result.data.isNew) {
          const sameOwner = selectedOwnerId === result.data.userId;
          const canImportLocal = sameOwner && (!result.data.userId || localBelongsToSession);
          if (localReadError && canImportLocal) throw new Error("Local data needs recovery.");
          state = canImportLocal ? selectedLocalState : null;
          state ??= { assignments: result.data.userId ? [] : demoAssignments(current), subjects: [] };
          if (!canImportLocal && selectedSyncId && selectedLocalState) {
            localStorage.setItem(PENDING_LOCAL_KEY, JSON.stringify({
              ...selectedLocalState,
              syncId: selectedSyncId,
              sessionId: selectedSessionId,
              ownerId: selectedOwnerId,
            }));
            syncWarning = "Des modifications hors ligne d’une autre session ont été conservées sur cet appareil, sans être importées dans ce compte.";
          }
          if (!state.subjects.length) {
            state.subjects = subjectsForAssignments(state.assignments);
          }
          const saveResponse = await fetch("/api/demo-state", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(state),
          });
          if (!saveResponse.ok) throw new Error("Database initialization failed.");
          pendingSyncId = null;
          if (matchingBackup) localStorage.removeItem(PENDING_LOCAL_KEY);
        } else {
          if (!result.data.state) throw new Error("Database session has no state.");
          if (selectedSyncId && localBelongsToSession && selectedLocalState) {
            state = selectedLocalState;
            const saveResponse = await fetch("/api/demo-state", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(state),
            });
            if (!saveResponse.ok) throw new Error("Database synchronization failed.");
            pendingSyncId = null;
            if (matchingBackup) localStorage.removeItem(PENDING_LOCAL_KEY);
          } else {
            state = result.data.state;
            pendingSyncId = null;
            if (selectedSyncId && selectedLocalState) {
              localStorage.setItem(PENDING_LOCAL_KEY, JSON.stringify({
                ...selectedLocalState,
                syncId: selectedSyncId,
                sessionId: selectedSessionId,
                ownerId: selectedOwnerId,
              }));
              syncWarning = "Des modifications hors ligne d’une autre session ont été conservées sur cet appareil, sans être importées dans ce compte.";
            }
          }
        }
      } catch {
        remoteError = "Connexion à la base impossible. Les modifications restent sur cet appareil et ne sont pas synchronisées.";
      }

      if (!state && !localState && localReadError) {
        setStorageError(localReadError);
        setDatabaseError(remoteError);
        return;
      }
      if (!state) {
        state = localState ?? pendingBackup?.state ?? { assignments: demoAssignments(current), subjects: [] };
        if (!state.subjects.length) state.subjects = subjectsForAssignments(state.assignments);
      }
      if (!remoteSessionId) {
        sessionIdRef.current = localSessionId ?? pendingBackup?.sessionId ?? null;
        ownerIdRef.current = localOwnerId ?? pendingBackup?.ownerId ?? null;
      } else {
        ownerIdRef.current = remoteUserId;
      }
      setDatabaseError(remoteError || syncWarning);

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          ...state,
          ...(pendingSyncId ? { syncId: pendingSyncId } : {}),
          ...((remoteSessionId ?? localSessionId) ? { sessionId: remoteSessionId ?? localSessionId } : {}),
          ownerId: ownerIdRef.current,
        }));
        setStorageError("");
      } catch {
        setStorageError(localReadError || "Impossible d’enregistrer la copie locale de tes données.");
      }

      setAssignments(state.assignments);
      setSubjects(state.subjects);
      const requestedAssignment = new URL(window.location.href).searchParams.get("rendu");
      if (requestedAssignment && remoteSessionId && state.assignments.some((item) => item.id === requestedAssignment)) {
        setActiveId(requestedAssignment);
      }
      if (remoteUserId && !state.subjects.length) {
        try {
          setOnboardingOpen(localStorage.getItem(`${ONBOARDING_KEY}:${remoteUserId}`) !== "done");
        } catch {
          setStorageError("Impossible de lire les préférences de démarrage sur cet appareil.");
        }
      }
      setToday(current);
      setSelected(localDate(current));
    }
    void initialize();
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
    if (!("serviceWorker" in navigator)) return;
    const openReminder = (event: MessageEvent) => {
      if (event.data?.type === "OPEN_REMINDER" && typeof event.data.assignmentId === "string"
        && (authUser?.id ?? null) === ownerIdRef.current
        && assignments?.some((item) => item.id === event.data.assignmentId)) {
        setActiveId(event.data.assignmentId);
      }
    };
    navigator.serviceWorker.addEventListener("message", openReminder);
    return () => navigator.serviceWorker.removeEventListener("message", openReminder);
  }, [assignments, authUser]);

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

  function save(next: Assignment[], nextSubjects: Subject[] = subjects ?? []): boolean {
    if (clearPending.current) {
      setClearError("L’effacement est en cours. Patiente avant de modifier le planning.");
      return false;
    }
    if (reportPending.current) {
      setReportError("Un report est en cours d’enregistrement. Patiente avant de modifier le planning.");
      return false;
    }
    const state = { assignments: next, subjects: nextSubjects };
    const syncId = crypto.randomUUID();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...state,
        syncId,
        sessionId: sessionIdRef.current,
        ownerId: ownerIdRef.current,
      }));
      setAssignments(state.assignments);
      setSubjects(state.subjects);
      setStorageError("");
    } catch {
      setStorageError("Enregistrement impossible sur cet appareil. La modification n’a pas été appliquée.");
      return false;
    }

    databaseWriteQueue.current = databaseWriteQueue.current
      .catch(() => undefined)
      .then(async () => {
        const response = await fetch("/api/demo-state", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignments: next, subjects: nextSubjects }),
        });
        if (!response.ok) throw new Error("Database save failed.");
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          if (stored && JSON.parse(stored).syncId === syncId) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
              ...state,
              sessionId: sessionIdRef.current,
              ownerId: ownerIdRef.current,
            }));
          }
          const backup = parseLocalDemoSnapshot(localStorage.getItem(PENDING_LOCAL_KEY));
          if (backup?.sessionId === sessionIdRef.current && backup.ownerId === ownerIdRef.current) {
            localStorage.removeItem(PENDING_LOCAL_KEY);
          }
        } catch {
          setStorageError("Les données sont enregistrées en base, mais la copie locale n’a pas pu être actualisée.");
        }
        setDatabaseError("");
      })
      .catch(() => {
        setDatabaseError("Enregistrement en base impossible. La copie locale est conservée, mais pas synchronisée.");
      });

    setProposal(null);
    setProposalError("");
    return true;
  }

  function reportStep(assignmentId: string, stepId: string, date: string) {
    if (clearPending.current) {
      setClearError("L’effacement est en cours. Patiente avant de reporter une étape.");
      return;
    }
    const step = assignments?.find((item) => item.id === assignmentId)?.steps.find((item) => item.id === stepId);
    const parsed = reportStepSchema.safeParse({ assignmentId, stepId, previousDate: step?.date, date });
    if (!assignments || !subjects || !parsed.success) {
      setReportError("Impossible de reporter cette étape. Vérifie la date et recharge le planning si nécessaire.");
      return;
    }
    if (reportPending.current) {
      setReportError("Un report est déjà en cours. Patiente avant de réessayer.");
      return;
    }
    if (date === parsed.data.previousDate) {
      setRescheduling(null);
      return;
    }
    const sessionId = sessionIdRef.current;
    if (!sessionId) {
      setReportError("Le report nécessite une connexion au serveur. Recharge le planning puis réessaie.");
      return;
    }
    const previous = { assignments, subjects };
    const next = { ...previous, assignments: assignments.map((item) => item.id === assignmentId ? {
      ...item, steps: item.steps.map((entry) => entry.id === stepId ? {
        ...entry,
        date,
        autoReportedFrom: null,
        autoReportedAt: null,
      } : entry),
    } : item) };
    const localSnapshot = (state: DemoState) => JSON.stringify({
      ...state, sessionId: sessionIdRef.current, ownerId: ownerIdRef.current,
    });
    reportPending.current = true;
    setReportBusy(true);
    setReportError("");
    setAssignments(next.assignments);
    let conflict = false;
    databaseWriteQueue.current = databaseWriteQueue.current.then(async () => {
      // Flush earlier offline edits before confirming a date-only change.
      const stored = parseLocalDemoSnapshot(localStorage.getItem(STORAGE_KEY));
      if (stored && (stored.sessionId !== sessionId || stored.ownerId !== ownerIdRef.current)) {
        conflict = true;
        throw new Error("The local session has changed.");
      }
      const headers = { "Content-Type": "application/json", "X-En-Marge-Session": sessionId };
      if (stored?.syncId) {
        const response = await fetch("/api/demo-state", {
          method: "PUT", headers, body: JSON.stringify(previous),
        });
        conflict = response.status === 409;
        if (!response.ok) throw new Error("Pending changes could not be saved.");
        localStorage.setItem(STORAGE_KEY, localSnapshot(previous));
      }
      const backup = parseLocalDemoSnapshot(localStorage.getItem(PENDING_LOCAL_KEY));
      if (backup?.sessionId === sessionId && backup.ownerId === ownerIdRef.current) {
        localStorage.removeItem(PENDING_LOCAL_KEY);
      }
      const response = await fetch("/api/demo-state", {
        method: "PATCH", headers, body: JSON.stringify(parsed.data),
      });
      conflict = response.status === 409;
      if (!response.ok) throw new Error("Step report could not be confirmed.");
      try {
        localStorage.setItem(STORAGE_KEY, localSnapshot(next));
        setStorageError("");
      } catch {
        setStorageError("Report enregistré en base, mais la copie locale n’a pas pu être actualisée. Recharge avant de continuer.");
      }
      setRescheduling(null);
      setReportError("");
      setDatabaseError("");
    }).catch(() => {
      setAssignments(previous.assignments);
      setReportError(conflict
        ? "L’étape a changé sur le serveur. Le planning précédent est rétabli sur cet appareil ; recharge avant de réessayer."
        : "Le report n’a pas pu être confirmé. Le planning précédent est rétabli sur cet appareil. Vérifie la connexion et réessaie.");
    }).finally(() => {
      reportPending.current = false;
      setReportBusy(false);
    });
  }

  async function signInWithGoogle() {
    setAuthBusy(true);
    setAuthError("");
    try {
      await databaseWriteQueue.current;
      const result = await signIn("google", { redirect: false, redirectTo: window.location.origin });
      if (!result || !result.ok || result.error || !result.url) {
        setAuthError("La connexion Google n’a pas pu démarrer. Vérifie la configuration et réessaie.");
        return;
      }
      window.location.assign(result.url);
    } catch {
      setAuthError("La connexion Google n’a pas pu démarrer. Réessaie.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    setAuthBusy(true);
    setAuthError("");
    try {
      await databaseWriteQueue.current;
      await authSignOut({ redirect: false });
      if ((await loadAuthSession())?.user) throw new Error("Sign-out failed.");
      window.location.reload();
    } catch {
      setAuthError("La déconnexion n’a pas abouti. Réessaie.");
    } finally {
      setAuthBusy(false);
    }
  }

  function updateAssignment(id: string, change: (item: Assignment) => Assignment) {
    if (assignments) save(assignments.map((item) => item.id === id ? change(item) : item));
  }

  function reset() {
    if (authLoading || authBusy || authError) {
      setStorageError("La connexion doit être vérifiée. Patiente ou recharge avant de gérer les données.");
      return;
    }
    const isAccount = authUser !== null || ownerIdRef.current !== null;
    if (isAccount) {
      if (!assignments || !subjects || !authUser || !sessionIdRef.current || ownerIdRef.current !== authUser.id) {
        setStorageError("Le compte n’est pas complètement chargé. Recharge avant de gérer ses données.");
        return;
      }
      if (reportPending.current || clearPending.current) {
        setReportError("Un enregistrement est en cours. Patiente avant de gérer les données du compte.");
        return;
      }
      setClearTarget({ sessionId: sessionIdRef.current, ownerId: authUser.id, label: authUser.email || authUser.name });
      setClearConfirmation("");
      setClearError("");
      return;
    }
    const message = "Réinitialiser la démonstration ? Toutes tes modifications sur cet appareil et en base seront effacées.";
    if (!window.confirm(message)) return;
    const now = new Date();
    const resetAssignments = demoAssignments(now);
    if (save(resetAssignments, subjectsForAssignments(resetAssignments))) {
      setToday(now);
      setSelected(localDate(now));
      setActiveId(null);
      setTab("agenda");
    }
  }

  function clearAccountData(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (clearPending.current) return;
    if (!clearTarget || !assignments || !subjects || clearConfirmation.trim() !== "EFFACER") {
      setClearError("Saisis exactement EFFACER pour confirmer.");
      return;
    }
    const target = clearTarget;
    const previous = { assignments, subjects };
    const empty: DemoState = { assignments: [], subjects: [] };
    const snapshot = (state: DemoState) => JSON.stringify({ ...state, sessionId: target.sessionId, ownerId: target.ownerId });
    clearPending.current = true;
    setClearBusy(true);
    setClearError("");
    let conflict = false;
    databaseWriteQueue.current = databaseWriteQueue.current.then(async () => {
      if (sessionIdRef.current !== target.sessionId || ownerIdRef.current !== target.ownerId) {
        conflict = true;
        throw new Error("The account session has changed.");
      }
      const stored = parseLocalDemoSnapshot(localStorage.getItem(STORAGE_KEY));
      if (stored && (stored.sessionId !== target.sessionId || stored.ownerId !== target.ownerId)) {
        conflict = true;
        throw new Error("The local account session has changed.");
      }
      const backup = parseLocalDemoSnapshot(localStorage.getItem(PENDING_LOCAL_KEY));
      const matchingBackup = backup?.sessionId === target.sessionId && backup.ownerId === target.ownerId;
      const headers = { "Content-Type": "application/json", "X-En-Marge-Session": target.sessionId };
      if (stored?.syncId || (matchingBackup && backup?.syncId)) {
        const response = await fetch("/api/demo-state", { method: "PUT", headers, body: JSON.stringify(previous) });
        conflict = response.status === 409;
        if (!response.ok) throw new Error("Pending changes could not be saved.");
      }
      // Remove pending snapshots before deletion so a reload cannot restore erased data.
      localStorage.setItem(STORAGE_KEY, snapshot(previous));
      if (matchingBackup) localStorage.removeItem(PENDING_LOCAL_KEY);
      const response = await fetch("/api/demo-state", { method: "PUT", headers, body: JSON.stringify(empty) });
      conflict = response.status === 409;
      if (!response.ok) throw new Error("Account data deletion could not be confirmed.");
      setAssignments([]);
      setSubjects([]);
      try {
        localStorage.setItem(STORAGE_KEY, snapshot(empty));
        setStorageError("");
      } catch {
        setStorageError("Données effacées en base, mais la copie locale n’a pas pu être actualisée. Recharge avant de continuer.");
      }
      setDatabaseError("");
      setActiveId(null);
      setProposal(null);
      setProposalError("");
      setClearTarget(null);
      setTab("agenda");
    }).catch(() => {
      setClearError(conflict
        ? "Le compte ou la session a changé. Recharge avant de réessayer."
        : "L’effacement n’a pas pu être confirmé. Tes données restent affichées sur cet appareil. Vérifie la connexion ; recharge pour vérifier l’état enregistré avant de réessayer.");
    }).finally(() => {
      clearPending.current = false;
      setClearBusy(false);
    });
  }

  function dismissOnboarding() {
    try {
      if (ownerIdRef.current) localStorage.setItem(`${ONBOARDING_KEY}:${ownerIdRef.current}`, "done");
      setOnboardingOpen(false);
    } catch {
      setStorageError("Impossible d’enregistrer ton choix sur cet appareil. Réessaie.");
    }
  }

  function saveSubject(event: React.FormEvent<HTMLFormElement>, creatingSubject = false): boolean {
    event.preventDefault();
    if (!assignments || !subjects) return false;
    const form = new FormData(event.currentTarget);
    const result = subjectSchema.safeParse({
      name: form.get("subjectName"),
      color: form.get("subjectColor"),
      archived: false,
    });
    if (!result.success) {
      setSubjectError(result.error.issues[0]?.message ?? "Vérifie les informations de la matière.");
      return false;
    }

    const existing = !creatingSubject && editingSubject ? subjects.find((subject) => subject.name === editingSubject) : undefined;
    const duplicate = subjects.some((subject) =>
      subject.name.localeCompare(result.data.name, "fr", { sensitivity: "base" }) === 0
      && subject.name !== existing?.name,
    );
    if (duplicate) {
      setSubjectError("Une matière porte déjà ce nom.");
      return false;
    }

    const nextSubjects = existing
      ? subjects.map((subject) => subject.name === existing.name ? { ...result.data, archived: existing.archived } : subject)
      : [...subjects, result.data];
    const nextAssignments = existing && existing.name !== result.data.name
      ? assignments.map((assignment) => assignment.subject === existing.name ? { ...assignment, subject: result.data.name } : assignment)
      : assignments;
    if (save(nextAssignments, nextSubjects)) {
      setEditingSubject(null);
      setSubjectFormOpen(false);
      setSubjectError("");
      if (onboardingOpen) dismissOnboarding();
      return true;
    }
    return false;
  }

  function toggleSubjectArchive(subject: Subject) {
    if (!assignments || !subjects) return;
    const nextSubjects = subjects.map((item) => item.name === subject.name ? { ...item, archived: !item.archived } : item);
    if (save(assignments, nextSubjects)) {
      setEditingSubject(null);
      setSubjectFormOpen(false);
      setSubjectError("");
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
      if (!existing) {
        setTab("rendus");
        setRendusView("todo");
      }
      setActiveId(result.data.id);
    }
  }

  if (!assignments || !subjects || !today) {
    const openingError = storageError || databaseError || authError;
    return (
      <main className="loading">
        <div className="loading-content">
          <Image className="loading-icon" src="/icon.svg" width={80} height={80} alt="" loading="eager" />
          <h1 className="wordmark">en marge<span>.</span></h1>
          <p className="loading-tagline">Organise tes semaines.<br />Vis le reste.</p>
          <p className="loading-message" role={openingError ? "alert" : "status"}>
            {!openingError && <span className="loading-dots" aria-hidden="true"><span /><span /><span /></span>}
            <span>{openingError || "Ouverture de ton espace…"}</span>
          </p>
          {storageError && <button className="secondary-button" onClick={() => window.location.reload()}>Recharger</button>}
        </div>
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
  const submittedAssignments = [...assignments].filter((item) => item.submittedAt).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const rendusList = rendusView === "submitted" ? submittedAssignments : upcoming;
  const active = assignments.find((item) => item.id === activeId);
  const unscheduledCount = active ? active.steps.filter((step) => !step.done && !step.date).length : 0;
  const suggestion = suggestMove(assignments, selected, days.map(localDate), today);
  const suggestedAssignment = suggestion && assignments.find((assignment) => assignment.id === suggestion.assignmentId);
  const suggestedStep = suggestedAssignment?.steps.find((step) => step.id === suggestion?.stepId);
  const suggestedTargetLoad = suggestion ? dayLoad(assignments, suggestion.date) : null;
  const selectedLoad = dayLoad(assignments, selected);
  const nextWorkDate = days.map(localDate).find((date) => date > selected && dayLoad(assignments, date).count > 0);
  const nextWorkLoad = nextWorkDate ? dayLoad(assignments, nextWorkDate) : null;
  const totalSteps = assignments.reduce((total, item) => total + item.steps.length, 0);
  const rolloverDay = today ? localDate(today) : "";
  const rolloverCount = today ? assignments.reduce((total, assignment) => total + assignment.steps.filter((step) => (
    !step.done && step.date === rolloverDay && step.autoReportedFrom
  )).length, 0) : 0;
  function reorderSteps(from: number, to: number) {
    if (!assignments || !active || from < 0 || to < 0 || from >= active.steps.length || to >= active.steps.length || from === to) return;
    save(assignments.map((item) => item.id === active.id ? { ...item, steps: arrayMove(item.steps, from, to) } : item));
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="wordmark">en marge<span>.</span></p>
        </div>
        <div className="header-actions">
          {authUser ? (
            <button
              className="auth-button"
              onClick={signOut}
              disabled={authBusy || clearBusy}
              aria-label={`Se déconnecter de ${authUser.name || authUser.email}`}
            >
              <LogOut size={16} /><span>Déconnexion</span>
            </button>
          ) : (
            <button
              className="auth-button"
              onClick={signInWithGoogle}
              disabled={authLoading || authBusy}
              aria-label="Se connecter avec Google"
            >
              <span className="google-mark" aria-hidden="true">G</span><span>Google</span>
            </button>
          )}
        </div>
      </header>

      <main className="main-content">
        <details className="demo-notice">
          <summary>{authUser ? `Connectée à ${authUser.name || authUser.email}` : "Démonstration sans compte"}</summary>
          <p>{authUser ? "Les données sont enregistrées avec ce compte." : "Données enregistrées pour ce navigateur, sans synchronisation entre appareils."}</p>
        </details>
        {storageError && <p className="error-banner" role="alert">{storageError}</p>}
        {databaseError && <p className="error-banner" role="alert">{databaseError}</p>}
        {authError && <p className="error-banner" role="alert">{authError}</p>}
        {reportError && <p className="error-banner" role="alert">{reportError}</p>}
        {reportBusy && <p className="muted" role="status">Enregistrement du report…</p>}
        {rolloverCount > 0 && dismissedRolloverDay !== rolloverDay && (
          <p className="rollover-banner" role="status">
            {rolloverCount} tâche{rolloverCount > 1 ? "s ont" : " a"} été reportée{rolloverCount > 1 ? "s" : ""} à aujourd’hui.
            <button type="button" className="text-button" onClick={() => setDismissedRolloverDay(rolloverDay)}>J’ai vu</button>
          </p>
        )}
        <PwaSupport />

        {tab === "agenda" ? (
          <>
            <section className="week-card" aria-label="Sélection de la semaine">
              <div className="section-heading">
                <div>
                  <h1>Ma <em>semaine</em><span className="week-title-dot">.</span></h1>
                  <p className="week-range">{dateLabel(localDate(days[0]), { day: "numeric", month: "short" })} — {dateLabel(localDate(days[6]), { day: "numeric", month: "short", year: "numeric" })}</p>
                </div>
                <div className="week-controls">
                  <button className="icon-button" aria-label="Semaine précédente" onClick={() => setSelected(localDate(addDays(selectedDate, -7)))}><ArrowLeft size={18} /></button>
                  <button className="icon-button" aria-label="Semaine suivante" onClick={() => setSelected(localDate(addDays(selectedDate, 7)))}><ArrowRight size={18} /></button>
                </div>
              </div>
              <div className="day-strip">
                {days.map((day) => {
                  const key = localDate(day);
                  const load = dayLoad(assignments, key);
                  const hasDeadline = assignments.some((assignment) => !assignment.submittedAt && assignment.deadline.slice(0, 10) === key);
                  const isToday = key === localDate(today);
                  return (
                    <button key={key} className={`day-button ${selected === key ? "selected" : ""} ${isToday ? "today" : ""} ${load.count ? "has-work" : ""}`} onClick={() => setSelected(key)} aria-pressed={selected === key} aria-current={isToday ? "date" : undefined} aria-label={`${dateLabel(key, { weekday: "long", day: "numeric", month: "long" })}, ${load.count} étape${load.count > 1 ? "s" : ""} à faire, ${formatLoad(load)}${hasDeadline ? ", rendu à déposer" : ""}${isToday ? ", aujourd’hui" : ""}`}>
                      <span className="day-top"><span>{dateLabel(key, { weekday: "short" }).replace(".", "")}</span><strong>{day.getDate()}</strong>{hasDeadline && <span className="deadline-mark" aria-hidden="true">◆</span>}</span>
                      <span className="day-state" aria-hidden="true">{selected === key && <span><Check size={11} /> Affiché</span>}{isToday && <span>Aujourd’hui</span>}</span>
                      <span className="load-bars" aria-hidden="true">{[1, 2, 3].map((level) => <i key={level} className={load.count && (load.minutes >= level * 30 || (level === 1 && load.unestimated)) ? "filled" : ""} />)}</span>
                      <span className="day-load">{load.unestimated ? <>{load.minutes ? formatDuration(load.minutes) : `${load.unestimated} étape${load.unestimated > 1 ? "s" : ""}`}<small>{load.minutes ? ` + ${load.unestimated} étape${load.unestimated > 1 ? "s" : ""} sans durée` : " sans durée"}</small></> : formatLoad(load)}</span>
                    </button>
                  );
                })}
              </div>
              <p className="week-legend"><span aria-hidden="true">◆</span> Rendu à déposer · Les étapes sans durée sont indiquées</p>
            </section>

            <div className="work-spread">
            <section className={`next-deadline${!upcoming[0] ? " next-deadline-empty" : ""}`} aria-label="Prochain rendu">
              {upcoming[0] ? <button className="next-deadline-button" onClick={() => setActiveId(upcoming[0].id)}>
                <span className="next-deadline-label">Prochain rendu</span>
                <span className="next-deadline-date">{dateLabel(upcoming[0].deadline, { day: "2-digit" })}<small>{dateLabel(upcoming[0].deadline, { month: "short" })}</small></span>
                <span className="next-deadline-copy"><strong>{upcoming[0].title}</strong><small>À déposer avant {Number(upcoming[0].deadline.slice(11, 13))} h {upcoming[0].deadline.slice(14, 16)}</small><span>{status(upcoming[0])}</span></span>
                <ChevronRight size={18} aria-hidden="true" />
              </button> : <p>Aucun rendu à déposer.</p>}
            </section>

            <div className="content-grid">
              <section className="day-section">
                <div className="section-heading">
                  <div><h2 className="capitalize">{dateLabel(selected, { weekday: "long", day: "numeric", month: "long" })}</h2><p className="day-summary">{formatLoad(selectedLoad)}</p></div>
                </div>
                {selectedLoad.count === 0 && (
                  <div className="agenda-empty"><p>Rien de planifié pour ce jour.</p>{nextWorkDate && nextWorkLoad ? <button className="text-button agenda-next-day" onClick={() => setSelected(nextWorkDate)}>Voir {dateLabel(nextWorkDate, { weekday: "long" })} · {nextWorkLoad.count} étape{nextWorkLoad.count > 1 ? "s" : ""}<ArrowRight size={16} aria-hidden="true" /></button> : daySteps.length === 0 && <small>Ajoute des étapes à tes rendus pour les retrouver ici.</small>}</div>
                )}
                {daySteps.length > 0 && (
                  <div className="step-list">
                    {daySteps.map(({ assignment, step }) => (
                      <div className={`step-entry${step.done ? " step-entry-done" : ""}`} key={`${assignment.id}-${step.id}`}>
                        <div className="step-row">
                        <button className={`check-button ${step.done ? "checked" : ""}`} disabled={reportBusy} aria-label={`${step.done ? "Marquer à faire" : "Terminer"} : ${step.title}`} onClick={() => updateAssignment(assignment.id, (item) => ({ ...item, steps: item.steps.map((s) => s.id === step.id ? { ...s, done: !s.done } : s) }))}>{step.done && <Check size={15} />}</button>
                        <button className="step-main" onClick={() => setActiveId(assignment.id)}>
                          <span className="step-title-line"><span className={step.done ? "completed" : ""}>{step.title}</span><span className="task-duration">{step.durationMinutes ? formatDuration(step.durationMinutes) : "Sans durée"}</span></span>
                          <small><span className="subject-inline" style={subjectStyle(assignment.subject, subjects)}>{assignment.subject || "Rendu"}</span> · {assignment.title}</small>
                        </button>
                        </div>
                        <div className="reschedule">
                          {rescheduling?.assignmentId === assignment.id && rescheduling.stepId === step.id ? <>
                            <label className="date-field">Nouvelle date <input type="date" value={step.date} disabled={reportBusy} onChange={(event) => {
                              const date = event.target.value;
                              if (!date) { setReportError("Choisis une nouvelle date pour reporter l’étape."); return; }
                              reportStep(assignment.id, step.id, date);
                            }} /></label>
                            <button className="text-button" onClick={() => setRescheduling(null)}>Annuler</button>
                          </> : <button className="text-button" disabled={reportBusy} aria-label={`Reporter : ${step.title}`} title="Reporter cette étape" onClick={() => setRescheduling({ assignmentId: assignment.id, stepId: step.id })}><CalendarDays size={17} aria-hidden="true" /><span>Reporter</span></button>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {suggestion && suggestedStep?.durationMinutes && suggestedTargetLoad && (
                  <aside className="balance-suggestion" aria-label="Suggestion pour alléger la journée">
                    <strong>Alléger cette journée</strong>
                    <p>Déplacer « {suggestedStep.title} » ({formatDuration(suggestedStep.durationMinutes)}) à {dateLabel(suggestion.date, { weekday: "long", day: "numeric", month: "short" })} ?</p>
                    <p>{dateLabel(selected, { weekday: "long" })} : {formatDuration(selectedLoad.minutes)} → {formatDuration(selectedLoad.minutes - suggestedStep.durationMinutes)} · {dateLabel(suggestion.date, { weekday: "long" })} : {formatDuration(suggestedTargetLoad.minutes)} → {formatDuration(suggestedTargetLoad.minutes + suggestedStep.durationMinutes)}</p>
                    <button className="secondary-button" onClick={() => {
                      const current = suggestMove(assignments, selected, days.map(localDate), new Date());
                      if (!current || current.assignmentId !== suggestion.assignmentId || current.stepId !== suggestion.stepId || current.date !== suggestion.date) {
                        setDatabaseError("La suggestion a changé. Vérifie les dates avant de déplacer l’étape.");
                        return;
                      }
                      reportStep(suggestion.assignmentId, suggestion.stepId, suggestion.date);
                    }}>Confirmer le déplacement</button>
                  </aside>
                )}
              </section>
            </div>
            </div>
          </>
        ) : tab === "rendus" ? (
          <section className="assignments-section">
            <h1>Mes <em>rendus.</em></h1>
            <p className="muted">Les sujets, les étapes et les dates qui comptent.</p>
            <div className="segmented" role="group" aria-label="Afficher les rendus">
              <button className={rendusView === "todo" ? "selected" : ""} aria-pressed={rendusView === "todo"} onClick={() => setRendusView("todo")}>À déposer <small>{upcoming.length}</small></button>
              <button className={rendusView === "submitted" ? "selected" : ""} aria-pressed={rendusView === "submitted"} onClick={() => setRendusView("submitted")}>Déposés <small>{submittedAssignments.length}</small></button>
            </div>
            <div className="assignment-list">
              {rendusList.map((item) => (
                <button className="assignment-card" key={item.id} onClick={() => setActiveId(item.id)}>
                  <span className="assignment-date"><strong>{dateLabel(item.deadline, { day: "2-digit" })}</strong><span>{dateLabel(item.deadline, { month: "short" })}</span><small>{item.deadline.slice(11).replace(":", "h")}</small></span>
                  <span className="assignment-copy">
                  <span className="card-top"><span className="subject-pill" style={subjectStyle(item.subject, subjects)}>{item.subject || "Sans matière"}</span></span>
                  <strong>{item.title}</strong>
                  {deadlineWarning(item, today) && <span className="deadline-warning">{deadlineWarning(item, today)}</span>}
                  <span className="card-bottom"><span>{status(item)}</span><ChevronRight size={18} /></span>
                  </span>
                </button>
              ))}
            </div>
            {rendusList.length === 0 && <p className="empty-inline">{rendusView === "submitted" ? "Aucun rendu déposé pour le moment. Coche « Dépôt effectué » dans un rendu pour le retrouver ici." : "Aucun rendu à déposer."}</p>}
          </section>
        ) : tab === "profil" ? (
          <section className="subjects-section">
            <h1>Mon <em>profil.</em></h1>
            <p className="muted">{authUser ? authUser.name || authUser.email : "Démonstration sans compte"}</p>
            <div className="profile-actions">
              <button className="secondary-button" onClick={() => setTab("matieres")}><BookOpen size={18} /> Mes matières <ChevronRight size={18} /></button>
              <button className="secondary-button" onClick={() => setThemeOpen(true)}><Palette size={18} /> Apparence</button>
            </div>
            <PwaProfile userId={authUser?.id ?? null} assignments={assignments} onOpen={setActiveId} />
            <details className="data-settings">
              <summary>Gestion des données</summary>
              <p>{authUser ? "L’effacement retire toutes tes matières, tes rendus et leurs étapes sur tes appareils. Ton compte et tes réglages d’apparence sont conservés." : "La réinitialisation restaure les exemples de la démonstration et retire tes modifications de cette session invitée."}</p>
              <button className="reset-button" disabled={reportBusy || clearBusy || authBusy || authLoading} onClick={reset}><Trash2 size={16} /> {authUser ? "Effacer mes données" : "Réinitialiser la démonstration"}</button>
            </details>
            <Link className="text-button profile-legal-link" href="/mentions-legales">Mentions légales <ChevronRight size={16} /></Link>
          </section>
        ) : (
          <section className="subjects-section">
            <button className="text-button" onClick={() => setTab("profil")}><ArrowLeft size={16} /> Retour au profil</button>
            <div className="section-heading">
              <div>
                <p className="eyebrow">ORGANISER TES RENDUS</p>
                <h1>Mes <em>matières.</em></h1>
              </div>
              <button className="primary-button subject-add-button" onClick={() => {
                setEditingSubject(null);
                setSubjectError("");
                setSubjectFormOpen((open) => !open);
              }}><Plus size={18} /> Ajouter</button>
            </div>
            <p className="muted">Crée tes matières et choisis une couleur pour les retrouver facilement dans tes rendus.</p>
            {subjectFormOpen && (
              <SubjectForm
                key={editingSubject ?? "nouvelle-matiere"}
                subject={subjects.find((subject) => subject.name === editingSubject)}
                subjects={subjects}
                onSubmit={saveSubject}
                onCancel={() => { setEditingSubject(null); setSubjectFormOpen(false); setSubjectError(""); }}
                formError={subjectError}
                storageError={storageError}
              />
            )}
            {subjects.length === 0 ? (
              <div className="empty-card"><p>Aucune matière pour le moment.</p><small>Ajoute une matière pour la choisir lors de la création d’un rendu.</small></div>
            ) : (
              <div className="subject-list">
                {[...subjects].sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name, "fr")).map((subject) => (
                  <article className={`subject-card ${subject.archived ? "subject-archived" : ""}`} key={subject.name}>
                    <span className="subject-pill" style={subjectStyle(subject.name, subjects)}>{subject.name}</span>
                    <span className="subject-state">{subject.archived ? "Archivée" : "Disponible pour les nouveaux rendus"}</span>
                    <div className="subject-actions">
                      <button className="secondary-button" onClick={() => {
                        setEditingSubject(subject.name);
                        setSubjectFormOpen(true);
                        setSubjectError("");
                      }}>Modifier</button>
                      <button className="text-button" onClick={() => toggleSubjectArchive(subject)}>{subject.archived ? "Réactiver" : "Archiver"}</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navigation de la démonstration">
        <button className={tab === "agenda" ? "nav-active" : ""} onClick={() => setTab("agenda")} aria-current={tab === "agenda" ? "page" : undefined}><CalendarDays size={21} /><span>Agenda</span></button>
        <button className="add-button" onClick={() => { setFormError(""); setCreating(true); }} aria-label="Ajouter un rendu"><Plus size={27} /></button>
        <button className={tab === "rendus" ? "nav-active" : ""} onClick={() => setTab("rendus")} aria-current={tab === "rendus" ? "page" : undefined}><ClipboardList size={21} /><span>Rendus</span></button>
        <button className={tab === "profil" || tab === "matieres" ? "nav-active" : ""} onClick={() => setTab("profil")} aria-current={tab === "profil" || tab === "matieres" ? "page" : undefined}><UserRound size={21} /><span>Profil</span></button>
      </nav>

      <Dialog.Root open={clearTarget !== null} onOpenChange={(open) => { if (!open && !clearPending.current) setClearTarget(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="sheet" onEscapeKeyDown={(event) => { if (clearPending.current) event.preventDefault(); }} onPointerDownOutside={(event) => { if (clearPending.current) event.preventDefault(); }}>
            <div className="sheet-heading">
              <Dialog.Title>Effacer mes données ?</Dialog.Title>
              <Dialog.Close className="icon-button" disabled={clearBusy} aria-label="Fermer"><X size={20} /></Dialog.Close>
            </div>
            <Dialog.Description className="sheet-description">Cette action est irréversible. Elle efface les matières, les rendus et toutes leurs étapes de ce compte, sur tous tes appareils. Ton compte Google et ton compte En Marge ne sont pas supprimés.</Dialog.Description>
            <p className="clear-account-label">Compte concerné : <strong>{clearTarget?.label}</strong></p>
            <p className="clear-data-count">{subjects.length} matière{subjects.length > 1 ? "s" : ""} · {assignments.length} rendu{assignments.length > 1 ? "s" : ""} · {totalSteps} étape{totalSteps > 1 ? "s" : ""}</p>
            <form className="form" onSubmit={clearAccountData}>
              <label>Pour confirmer, saisis EFFACER
                <input value={clearConfirmation} onChange={(event) => setClearConfirmation(event.target.value)} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} disabled={clearBusy} />
              </label>
              {clearError && <p className="form-error" role="alert">{clearError}</p>}
              <button className="secondary-button" type="button" disabled={clearBusy} onClick={() => setClearTarget(null)}>Annuler</button>
              <button className="primary-button destructive-button" type="submit" disabled={clearBusy || clearConfirmation.trim() !== "EFFACER"}>{clearBusy ? "Effacement en cours…" : "Effacer définitivement mes données"}</button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={onboardingOpen} onOpenChange={(open) => { if (!open) dismissOnboarding(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="sheet" onPointerDownOutside={(event) => event.preventDefault()}>
            <div className="sheet-heading">
              <Dialog.Title>Ajoute ta première matière</Dialog.Title>
              <Dialog.Close className="icon-button" aria-label="Plus tard"><X size={20} /></Dialog.Close>
            </div>
            <Dialog.Description className="sheet-description">Un nom et une couleur pour commencer. Tu pourras gérer tes matières dans ton profil.</Dialog.Description>
            <SubjectForm subjects={subjects} onSubmit={(event) => saveSubject(event, true)} onCancel={dismissOnboarding} cancelLabel="Plus tard" formError={subjectError} storageError={storageError} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={themeOpen} onOpenChange={setThemeOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="sheet theme-studio">
            <div className="sheet-heading studio-heading">
              <div><p className="eyebrow">EN MARGE / RÉGLAGES</p><Dialog.Title>Apparence</Dialog.Title></div>
              <Dialog.Close className="icon-button" aria-label="Fermer"><X size={20} /></Dialog.Close>
            </div>
            <Dialog.Description className="sheet-description">Un thème pour ton agenda, enregistré sur cet appareil.</Dialog.Description>
            <div className="studio-layout">
              <div className="studio-gallery">
                <fieldset className="theme-fieldset">
                  <legend>Palette</legend>
                  <div className="palette-grid">
                    {palettes.map((palette) => (
                      <label className="palette-choice" key={palette.id} onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" })}>
                        <input type="radio" name="palette" value={palette.id} checked={theme.palette === palette.id} onChange={() => saveTheme({ ...theme, palette: palette.id })} />
                        <span className="palette-card">
                          <ThemePreview theme={{ ...theme, palette: palette.id }} appearance={resolvedAppearance} miniature />
                          <span className="palette-name"><strong>{palette.name}</strong><small className="sr-only">{palette.description}</small></span>
                          <span className="palette-selected" aria-hidden="true"><Check size={14} /></span>
                        </span>
                      </label>
                    ))}
                    <label className="palette-choice custom-palette" onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" })}>
                      <input type="radio" name="palette" value="personnalise" checked={theme.palette === "personnalise"} onChange={() => saveTheme({ ...theme, palette: "personnalise" })} />
                      <span className="palette-card">
                        <ThemePreview theme={{ ...theme, palette: "personnalise" }} appearance={resolvedAppearance} miniature />
                        <span className="palette-name"><strong>Mes couleurs</strong><small className="sr-only">Palette personnalisée</small></span>
                        <span className="palette-selected" aria-hidden="true"><Check size={14} /></span>
                      </span>
                    </label>
                  </div>
                </fieldset>
              </div>
              <div className="studio-agenda">
                <section className="studio-preview" aria-label="Aperçu de ton agenda">
                  <div className="preview-label"><span>APERÇU / EXEMPLE</span><span>EN DIRECT</span></div>
                  <ThemePreview theme={theme} appearance={resolvedAppearance} />
                </section>
                {theme.palette === "personnalise" && <fieldset className="theme-fieldset studio-colors">
                  <legend>Couleurs personnalisées</legend>
                  <p className="color-description">Les teintes sont ajustées pour préserver la lisibilité.</p>
                  <div className="color-choices">
                    <label className="color-choice"><span><strong>Couleur principale</strong><small>Accents et boutons</small></span><span className="color-value">{theme.custom.accent.toUpperCase()}</span><input type="color" aria-label="Couleur principale" value={theme.custom.accent} onChange={(event) => saveTheme({ ...theme, palette: "personnalise", custom: { ...theme.custom, accent: event.target.value } })} /></label>
                    <label className="color-choice"><span><strong>Teinte du fond</strong><small>Fond de l’agenda</small></span><span className="color-value">{theme.custom.background.toUpperCase()}</span><input type="color" aria-label="Teinte du fond" value={theme.custom.background} onChange={(event) => saveTheme({ ...theme, palette: "personnalise", custom: { ...theme.custom, background: event.target.value } })} /></label>
                  </div>
                  <p className="custom-active">Palette personnalisée active</p>
                </fieldset>}
                <fieldset className="theme-fieldset studio-mode">
                  <legend>Mode d’affichage</legend>
                  <div className="appearance-choices">
                    <label><input type="radio" name="appearance" value="clair" checked={theme.appearance === "clair"} onChange={() => saveTheme({ ...theme, appearance: "clair" })} /><span>Clair</span></label>
                    <label><input type="radio" name="appearance" value="sombre" checked={theme.appearance === "sombre"} onChange={() => saveTheme({ ...theme, appearance: "sombre" })} /><span>Sombre</span></label>
                    <label><input type="radio" name="appearance" value="automatique" checked={theme.appearance === "automatique"} onChange={() => saveTheme({ ...theme, appearance: "automatique" })} /><span>Automatique</span></label>
                  </div>
                  <p className="appearance-help">Automatique suit les réglages clair ou sombre de ton appareil, y compris leur programmation.</p>
                </fieldset>
              </div>
            </div>
            <div className="studio-footer">
              {themeError && <p className="form-error" role="alert">{themeError}</p>}
              <Dialog.Close className="primary-button theme-done">Terminé</Dialog.Close>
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
            <AssignmentForm subjects={subjects} onSubmit={(event) => saveAssignment(event)} formError={formError} storageError={storageError} onCreateSubject={(event) => saveSubject(event, true)} subjectError={subjectError} />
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
          {active && <Dialog.Content className="sheet" onEscapeKeyDown={(event) => { if (sortingStep) event.preventDefault(); }}>
            <div className="sheet-heading"><div><p className="eyebrow"><span className="subject-inline" style={subjectStyle(active.subject, subjects)}>{active.subject || "RENDU"}</span></p><Dialog.Title>{active.title}</Dialog.Title></div><Dialog.Close className="icon-button" aria-label="Fermer"><X size={20} /></Dialog.Close></div>
            <Dialog.Description asChild>
              <div className="detail-deadline">
                <span className="assignment-date"><strong>{dateLabel(active.deadline, { day: "2-digit" })}</strong><span>{dateLabel(active.deadline, { month: "short" })}</span></span>
                <span><strong>À rendre le {deadlineLabel(active.deadline)}</strong><small>{status(active)}</small></span>
              </div>
            </Dialog.Description>
            {reportError && <p className="form-error" role="alert">{reportError}</p>}
            {reportBusy && <p className="muted" role="status">Enregistrement du report…</p>}
            {editing ? (
              <AssignmentForm assignment={active} subjects={subjects} onSubmit={(event) => saveAssignment(event, active)} formError={formError} storageError={storageError} onCancel={() => { setEditing(false); setFormError(""); }} onCreateSubject={(event) => saveSubject(event, true)} subjectError={subjectError} />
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
            {active.steps.length > 1 && <p className="step-order-help">Déplace la poignée (appui long sur mobile) ou utilise les flèches. Les dates restent inchangées.</p>}
            {active.steps.length === 0 && <p className="empty-inline">Pas d’étapes pour le moment. Tu peux aussi terminer ce rendu directement.</p>}
            {unscheduledCount > 0 && !active.finished && !active.submittedAt && (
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
                }}>{unscheduledCount === 1 ? "Répartir l’étape sans date" : `Répartir les ${unscheduledCount} étapes sans date`}</button>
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
            <DndContext
              sensors={sortSensors}
              collisionDetection={closestCenter}
              onDragStart={() => setSortingStep(true)}
              onDragCancel={() => setSortingStep(false)}
              onDragEnd={({ active: dragged, over }) => {
                setSortingStep(false);
                if (over) reorderSteps(active.steps.findIndex((step) => step.id === dragged.id), active.steps.findIndex((step) => step.id === over.id));
              }}
              accessibility={{
                screenReaderInstructions: { draggable: "Appuie sur Espace pour saisir une étape, puis sur les flèches pour la déplacer. Espace pour déposer, Échap pour annuler. Les dates restent inchangées." },
                announcements: {
                  onDragStart: ({ active: dragged }) => `Étape ${active.steps.find((step) => step.id === dragged.id)?.title} saisie.`,
                  onDragOver: ({ over }) => over ? `Position ${active.steps.findIndex((step) => step.id === over.id) + 1} sur ${active.steps.length}.` : undefined,
                  onDragEnd: () => "Déplacement terminé. Les dates restent inchangées.",
                  onDragCancel: () => "Déplacement annulé.",
                },
              }}
            >
            <SortableContext items={active.steps.map((step) => step.id)} strategy={verticalListSortingStrategy}>
            <div className="detail-steps">
              {active.steps.map((step, index) => (
                <SortableStep key={step.id} id={step.id} title={step.title} index={index} count={active.steps.length} disabled={editingStep !== null} onMove={reorderSteps} actions={<>
                  <button className="icon-button" aria-label={`Modifier l’étape ${step.title}`} onClick={() => { setEditingStep(step.id); setStepError(""); }}><Pencil size={17} /></button>
                  <button className="icon-button" aria-label={`Supprimer l’étape ${step.title}`} onClick={() => {
                    if (window.confirm(`Supprimer l’étape « ${step.title} » ?`)) {
                      updateAssignment(active.id, (item) => ({ ...item, steps: item.steps.filter((entry) => entry.id !== step.id) }));
                    }
                  }}><Trash2 size={17} /></button>
                </>}>
                  {editingStep === step.id ? (
                    <form className="step-edit" onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      const parsed = stepSchema.safeParse({ ...step, title: form.get("stepTitle"), durationMinutes: durationFromForm(form) });
                      if (!parsed.success) {
                        setStepError("Vérifie l’intitulé et la durée de l’étape (1 à 1 440 minutes).");
                        return;
                      }
                      if (save(assignments.map((item) => item.id === active.id ? {
                        ...item, steps: item.steps.map((entry) => entry.id === step.id ? parsed.data : entry),
                      } : item))) {
                        setEditingStep(null);
                        setStepError("");
                      }
                    }}>
                      <label>Intitulé de l’étape<input name="stepTitle" required maxLength={200} defaultValue={step.title} /></label>
                      <DurationFields initial={step.durationMinutes} />
                      {stepError && <p className="form-error" role="alert">{stepError}</p>}
                      <div className="step-edit-actions">
                        <button className="secondary-button" type="submit">Enregistrer</button>
                        <button className="secondary-button" type="button" onClick={() => { setEditingStep(null); setStepError(""); }}>Annuler</button>
                      </div>
                    </form>
                  ) : <>
                  <div className="step-heading">
                  <label className="step-check"><input type="checkbox" disabled={reportBusy} checked={step.done} onChange={(event) => updateAssignment(active.id, (item) => ({ ...item, steps: item.steps.map((s) => s.id === step.id ? { ...s, done: event.target.checked } : s) }))} /><span className={step.done ? "completed" : ""}>{step.title}</span></label>
                  </div>
                  <label className="date-field">Planifier ou reporter <input type="date" value={step.date} disabled={reportBusy} onChange={(event) => reportStep(active.id, step.id, event.target.value)} /></label>
                  <p className="step-duration">{step.durationMinutes ? formatDuration(step.durationMinutes) : "Sans durée estimée"}</p>
                  </>}
                </SortableStep>
              ))}
            </div>
            </SortableContext>
            </DndContext>
            <form className="add-step" onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const values = new FormData(form);
              const parsed = stepSchema.safeParse({ id: crypto.randomUUID(), title: values.get("step"), date: "", done: false, durationMinutes: durationFromForm(values) });
              if (!parsed.success) {
                setStepError("Vérifie l’intitulé et la durée de l’étape (1 à 1 440 minutes).");
                return;
              }
              const next = { ...active, steps: [...active.steps, parsed.data] };
              if (save(assignments.map((item) => item.id === active.id ? next : item))) {
                form.reset();
                setDurationFormKey((key) => key + 1);
                setStepError("");
              }
            }}>
              <label className="add-step-entry" htmlFor="new-step">
                Nouvelle étape
                <input id="new-step" name="step" required maxLength={200} placeholder="Ex. Relire et déposer" />
              </label>
              <DurationFields key={durationFormKey} />
              {stepError && !editingStep && <p className="form-error" role="alert">{stepError}</p>}
              <button type="submit" className="primary-button" disabled={reportBusy}>Ajouter l’étape</button>
            </form>
            <div className="status-actions">
              <label><input type="checkbox" disabled={reportBusy} checked={active.finished} onChange={(event) => updateAssignment(active.id, (item) => ({ ...item, finished: event.target.checked }))} /> Travail terminé</label>
              <label><input type="checkbox" disabled={reportBusy} checked={Boolean(active.submittedAt)} onChange={(event) => updateAssignment(active.id, (item) => ({ ...item, submittedAt: event.target.checked ? new Date().toISOString() : null }))} /> Dépôt effectué</label>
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
