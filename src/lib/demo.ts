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

export const assignmentsSchema = z.array(assignmentSchema);
export type Assignment = z.infer<typeof assignmentSchema>;
export type Step = z.infer<typeof stepSchema>;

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

export function mondayOf(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7));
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
    steps: [string, number, boolean][],
  ): Assignment => ({
    id, title, subject,
    instructions: "Sujet fictif pour découvrir En Marge.",
    documentUrl: "", submissionUrl: "",
    deadline: `${day(deadline)}T23:59`, finished: false, submittedAt: null,
    steps: steps.map(([name, offset, done], index) => ({
      id: `${id}-${index}`, title: name, date: day(offset), done,
    })),
  });
  return [
    assignment("demo-1", "Dissertation : le roman et le réel", "Littérature moderne", 6, [
      ["Relire le sujet et dégager la problématique", 0, false],
      ["Construire le plan", 1, false],
      ["Rédiger l’introduction", 3, false],
      ["Relire et déposer", 5, false],
    ]),
    assignment("demo-2", "Analyse filmique : le montage", "Cinéma", 10, [
      ["Revoir la séquence", 0, true],
      ["Relever les procédés de montage", 2, false],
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
