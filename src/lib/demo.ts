import { z } from "zod";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const link = z.string().refine((value) => {
  if (!value) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}, "Utilise un lien http ou https valide.");

export const stepSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1, "Ajoute un intitulé."),
  date: z.string().regex(datePattern).or(z.literal("")),
  done: z.boolean(),
  durationMinutes: z.number().int().min(1).max(1440).nullable().optional(),
  autoReportedFrom: z.string().regex(datePattern).nullable().optional(),
  autoReportedAt: z.string().nullable().optional(),
});

export const assignmentSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1, "Ajoute un titre."),
  subject: z.string().trim(),
  instructions: z.string().trim(),
  documentUrl: link,
  submissionUrl: link,
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Ajoute une date et une heure limites."),
  finished: z.boolean(),
  submittedAt: z.string().nullable(),
  steps: z.array(stepSchema),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(1, "Ajoute un nom de matière.").max(100),
  color: z.string().regex(/^#[\da-fA-F]{6}$/, "Choisis une couleur valide."),
  archived: z.boolean(),
});

export const subjectsSchema = z.array(subjectSchema).superRefine((subjects, context) => {
  const names = new Set<string>();
  subjects.forEach((subject, index) => {
    const normalized = subject.name.toLocaleLowerCase("fr");
    if (names.has(normalized)) {
      context.addIssue({
        code: "custom",
        message: "Chaque matière doit avoir un nom unique.",
        path: [index, "name"],
      });
    }
    names.add(normalized);
  });
});

export const assignmentsSchema = z.array(assignmentSchema);
export const demoStateSchema = z.object({
  assignments: assignmentsSchema,
  subjects: subjectsSchema,
});
export const demoSessionResponseSchema = z.object({
  state: demoStateSchema.nullable(),
  isNew: z.boolean(),
  sessionId: z.string().uuid(),
  userId: z.string().nullable(),
  claimedGuestSession: z.boolean(),
});
export type Assignment = z.infer<typeof assignmentSchema>;
export type DemoState = z.infer<typeof demoStateSchema>;
export type Subject = z.infer<typeof subjectSchema>;
export type Step = z.infer<typeof stepSchema>;

export const reportStepSchema = z.object({
  assignmentId: z.string().min(1),
  stepId: z.string().min(1),
  previousDate: stepSchema.shape.date,
  date: stepSchema.shape.date.refine((value) => {
    if (!value) return true;
    const date = new Date(`${value}T12:00:00`);
    return Number.isFinite(date.getTime()) && localDate(date) === value;
  }, "Choisis une date valide."),
});

export const subjectColors = [
  { name: "Framboise", color: "#8c3158" },
  { name: "Bleu", color: "#315b8a" },
  { name: "Sauge", color: "#3f765a" },
  { name: "Ocre", color: "#9c5c20" },
  { name: "Violet", color: "#69438d" },
  { name: "Rose", color: "#cf7197" },
  { name: "Corail", color: "#cc705b" },
  { name: "Turquoise", color: "#277f89" },
  { name: "Indigo", color: "#535bb1" },
  { name: "Olive", color: "#858849" },
  { name: "Bordeaux", color: "#662e3f" },
  { name: "Gris", color: "#77808e" },
];

export function nextSubjectColor(subjects: Pick<Subject, "color">[]): string {
  const used = new Set(subjects.map((subject) => subject.color.toLowerCase()));
  return subjectColors.find((choice) => !used.has(choice.color))?.color
    ?? subjectColors[subjects.length % subjectColors.length].color;
}

export function subjectsForAssignments(assignments: Assignment[]): Subject[] {
  const names = [...new Set(assignments.map((assignment) => assignment.subject.trim()).filter(Boolean))];
  return names.map((name, index) => ({
    name,
    color: subjectColors[index % subjectColors.length].color,
    archived: false,
  }));
}

export function mergeAssignmentSubjects(subjects: Subject[], assignments: Assignment[]): Subject[] {
  const merged = [...subjects];
  const known = new Set(subjects.map((subject) => subject.name.toLocaleLowerCase("fr")));
  for (const subject of subjectsForAssignments(assignments)) {
    const normalized = subject.name.toLocaleLowerCase("fr");
    if (!known.has(normalized)) {
      merged.push({ ...subject, color: subjectColors[merged.length % subjectColors.length].color });
      known.add(normalized);
    }
  }
  return merged;
}

export function subjectTextColor(color: string): "#000000" | "#ffffff" {
  const channels = [1, 3, 5].map((index) => {
    const value = Number.parseInt(color.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.179 ? "#000000" : "#ffffff";
}

export function localDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, amount: number): Date {
  const result = new Date(date);
  result.setHours(12, 0, 0, 0);
  result.setDate(result.getDate() + amount);
  return result;
}

export function rolloverOverdueStepsInState(assignments: Assignment[], today: Date) {
  const todayKey = localDate(today);
  let count = 0;
  const next = assignments.map((assignment) => {
    if (assignment.finished || assignment.submittedAt) return assignment;
    let changed = false;
    const steps = assignment.steps.map((step) => {
      if (step.done || !step.date || step.date >= todayKey) return step;
      changed = true;
      count++;
      return {
        ...step,
        date: todayKey,
        autoReportedFrom: step.date,
        autoReportedAt: today.toISOString(),
      };
    });
    return changed ? { ...assignment, steps } : assignment;
  });
  return { assignments: next, count };
}

export function mondayOf(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7));
}

export function dayLoad(assignments: { steps: Pick<Step, "date" | "done" | "durationMinutes">[] }[], date: string) {
  const steps = assignments.flatMap((assignment) => assignment.steps)
    .filter((step) => step.date === date && !step.done);
  return {
    minutes: steps.reduce((sum, step) => sum + (step.durationMinutes ?? 0), 0),
    unestimated: steps.filter((step) => step.durationMinutes == null).length,
    count: steps.length,
  };
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, "0")}` : ""}`;
}

export function formatLoad(load: ReturnType<typeof dayLoad>): string {
  if (!load.count) return "Libre";
  const unknown = load.unestimated ? `${load.unestimated} étape${load.unestimated > 1 ? "s" : ""} sans durée` : "";
  return [load.minutes ? formatDuration(load.minutes) : "", unknown].filter(Boolean).join(" + ");
}

export function suggestMove(assignments: Assignment[], source: string, days: string[], now: Date) {
  const sourceLoad = dayLoad(assignments, source);
  if (source < localDate(now) || sourceLoad.minutes < 60 || sourceLoad.unestimated) return null;

  let best: { assignmentId: string; stepId: string; date: string; improvement: number } | null = null;
  for (const assignment of assignments) {
    if (assignment.finished || assignment.submittedAt || new Date(assignment.deadline) <= now) continue;
    for (const [index, step] of assignment.steps.entries()) {
      if (step.done || step.date !== source || !step.durationMinutes) continue;
      const previousDates = assignment.steps.slice(0, index).map((item) => item.date).filter(Boolean);
      const nextDates = assignment.steps.slice(index + 1).map((item) => item.date).filter(Boolean);
      for (const date of days) {
        if (date === source || date < localDate(now) || date > assignment.deadline.slice(0, 10)) continue;
        if (previousDates.some((previous) => previous > date) || nextDates.some((next) => next < date)) continue;
        const target = dayLoad(assignments, date);
        if (target.unestimated) continue;
        const before = sourceLoad.minutes - target.minutes;
        const after = Math.abs(sourceLoad.minutes - step.durationMinutes - target.minutes - step.durationMinutes);
        const improvement = before - after;
        if (improvement > 0 && (!best || improvement > best.improvement)) {
          best = { assignmentId: assignment.id, stepId: step.id, date, improvement };
        }
      }
    }
  }
  return best;
}

export function deadlineWarning(assignment: Assignment, now: Date): string | null {
  if (assignment.submittedAt) return null;
  const remaining = new Date(assignment.deadline).getTime() - now.getTime();
  if (remaining <= 0) return "Échéance dépassée · dépôt à vérifier";
  if (remaining <= 72 * 60 * 60 * 1000) return "Échéance sous 72 h";
  return null;
}

export function proposeStepDates(assignment: Assignment, now: Date): { stepId: string; date: string }[] {
  const deadline = new Date(assignment.deadline);
  if (assignment.finished || assignment.submittedAt || !Number.isFinite(deadline.getTime()) || deadline <= now) return [];
  const steps = assignment.steps.filter((step) => !step.done && !step.date);
  if (!steps.length) return [];

  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const deadlineDay = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate(), 12);
  const end = localDate(start) === localDate(deadlineDay) ? start : addDays(deadlineDay, -1);
  const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const span = dayNumber(end) - dayNumber(start);
  return steps.map((step, index) => ({
    stepId: step.id,
    date: localDate(addDays(start, steps.length === 1 ? 0 : Math.round(index * span / (steps.length - 1)))),
  }));
}

export function demoAssignments(today: Date): Assignment[] {
  const day = (offset: number) => localDate(addDays(today, offset));
  const assignment = (
    id: string, title: string, subject: string, deadline: number,
    steps: [string, number, boolean, number?][],
  ): Assignment => ({
    id, title, subject,
    instructions: "Sujet fictif pour découvrir En Marge.",
    documentUrl: "", submissionUrl: "",
    deadline: `${day(deadline)}T23:59`, finished: false, submittedAt: null,
    steps: steps.map(([name, offset, done, durationMinutes], index) => ({
      id: `${id}-${index}`, title: name, date: day(offset), done, durationMinutes: durationMinutes ?? null,
    })),
  });
  return [
    assignment("demo-1", "Dissertation : le roman et le réel", "Littérature moderne", 6, [
      ["Relire le sujet et dégager la problématique", 0, false, 45],
      ["Construire le plan", 1, false, 60],
      ["Rédiger l’introduction", 3, false, 45],
      ["Relire et déposer", 5, false],
    ]),
    assignment("demo-2", "Analyse filmique : le montage", "Cinéma", 10, [
      ["Revoir la séquence", 0, true],
      ["Relever les procédés de montage", 2, false, 30],
      ["Rédiger l’analyse", 6, false],
    ]),
    assignment("demo-3", "Commentaire de texte", "Poésie", 14, [
      ["Annoter le texte", 3, false],
      ["Préparer les axes", 7, false],
      ["Rédiger et relire", 11, false],
    ]),
    assignment("demo-4", "Dossier : cinéma et littérature", "Études filmiques", 20, [
      ["Choisir les œuvres", 6, false],
      ["Rassembler les références", 10, false],
      ["Rédiger le dossier", 15, false],
      ["Relecture finale", 18, false],
    ]),
  ];
}
