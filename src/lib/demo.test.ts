import { describe, expect, it } from "vitest";
import { addDays, assignmentSchema, dayLoad, deadlineWarning, demoAssignments, formatLoad, localDate, mergeAssignmentSubjects, mondayOf, nextSubjectColor, proposeStepDates, rolloverOverdueStepsInState, reportStepSchema, stepSchema, subjectColors, subjectSchema, subjectTextColor, subjectsForAssignments, subjectsSchema, suggestMove } from "./demo";

describe("démonstration", () => {
  it("crée plusieurs rendus valides sur trois semaines, sans cours", () => {
    const now = new Date(2026, 11, 5, 12);
    const assignments = demoAssignments(now);
    expect(assignments).toHaveLength(4);
    expect(assignments.every((item) => assignmentSchema.safeParse(item).success)).toBe(true);
    expect(assignments[0].deadline.startsWith(localDate(addDays(now, 6)))).toBe(true);
    expect(assignments[3].deadline.startsWith(localDate(addDays(now, 20)))).toBe(true);
  });

  it("autorise un devoir sans étapes, terminé mais non déposé", () => {
    const assignment = { ...demoAssignments(new Date())[0], steps: [], finished: true, submittedAt: null };
    expect(assignmentSchema.parse(assignment).submittedAt).toBeNull();
  });

  it("refuse les liens autres que http et https", () => {
    const assignment = { ...demoAssignments(new Date())[0], documentUrl: "javascript:alert(1)" };
    expect(assignmentSchema.safeParse(assignment).success).toBe(false);
  });

  it("crée une matière colorée par matière déjà présente et garde la liste unique", () => {
    const assignments = demoAssignments(new Date());
    assignments.push({ ...assignments[0], id: "another", title: "Autre rendu" });
    const subjects = subjectsForAssignments(assignments);

    expect(subjects.map((subject) => subject.name)).toEqual([
      "Littérature moderne",
      "Cinéma",
      "Poésie",
      "Études filmiques",
    ]);
    expect(subjects.every((subject) => subjectSchema.safeParse(subject).success)).toBe(true);
    expect(subjectTextColor("#ffffff")).toBe("#000000");
    expect(subjectTextColor("#000000")).toBe("#ffffff");
  });

  it("refuse les matières de même nom et complète les matières des anciens rendus", () => {
    expect(subjectsSchema.safeParse([
      { name: "Histoire", color: "#315b8a", archived: false },
      { name: "histoire", color: "#3f765a", archived: false },
    ]).success).toBe(false);

    const assignments = [{ ...demoAssignments(new Date())[0], subject: "Histoire" }];
    expect(mergeAssignmentSubjects([], assignments).map((subject) => subject.name)).toEqual(["Histoire"]);
  });

  it("propose une couleur inutilisée, même avec des teintes personnalisées et des hexadécimaux majuscules", () => {
    expect(nextSubjectColor([{ color: "#8C3158" }, { color: "#123456" }, { color: "#315b8a" }])).toBe("#3f765a");
    expect(nextSubjectColor(subjectColors.slice(0, 5))).toBe("#cf7197");
  });

  it("continue à proposer une couleur après épuisement de la palette sans limiter les matières", () => {
    expect(nextSubjectColor(subjectColors)).toBe("#8c3158");
    expect(nextSubjectColor([...subjectColors, { color: "#8c3158" }])).toBe("#315b8a");
  });

  it("trouve le lundi même lorsque le jour est un dimanche", () => {
    expect(localDate(mondayOf(new Date(2026, 11, 6)))).toBe("2026-11-30");
  });

  it("reporte automatiquement les seules étapes inachevées des rendus actifs", () => {
    const now = new Date(2026, 11, 8, 9);
    const assignments = [{
      ...demoAssignments(now)[0],
      steps: [
        { id: "late", title: "En retard", date: "2026-12-07", done: false, durationMinutes: 30 },
        { id: "done", title: "Terminée", date: "2026-12-07", done: true, durationMinutes: 30 },
        { id: "today", title: "Aujourd’hui", date: "2026-12-08", done: false, durationMinutes: 30 },
        { id: "future", title: "Plus tard", date: "2026-12-09", done: false, durationMinutes: 30 },
      ],
    }, {
      ...demoAssignments(now)[1],
      submittedAt: new Date().toISOString(),
      steps: [{ id: "submitted", title: "Déposé", date: "2026-12-07", done: false }],
    }];
    const result = rolloverOverdueStepsInState(assignments, now);
    expect(result.count).toBe(1);
    expect(result.assignments[0].steps[0]).toMatchObject({
      date: "2026-12-08",
      autoReportedFrom: "2026-12-07",
    });
    expect(result.assignments[0].steps[1].done).toBe(true);
    expect(result.assignments[1].steps[0].date).toBe("2026-12-07");
  });

  it("accepte les anciennes étapes et calcule les durées restantes, estimées ou non", () => {
    const assignment = { ...demoAssignments(new Date(2026, 11, 7))[0], steps: [
      { id: "1", title: "A", date: "2026-12-07", done: false, durationMinutes: 45 },
      { id: "2", title: "B", date: "2026-12-07", done: false },
      { id: "3", title: "C", date: "2026-12-07", done: true, durationMinutes: 60 },
    ] };
    expect(stepSchema.safeParse(assignment.steps[1]).success).toBe(true);
    expect(stepSchema.safeParse({ ...assignment.steps[1], durationMinutes: 0 }).success).toBe(false);
    expect(formatLoad(dayLoad([assignment], "2026-12-07"))).toBe("45 min + 1 étape sans durée");
    expect(formatLoad(dayLoad([assignment], "2026-12-08"))).toBe("Libre");
    const unknownOnly = { ...assignment, steps: [assignment.steps[1]] };
    expect(formatLoad(dayLoad([unknownOnly], "2026-12-07"))).toBe("1 étape sans durée");
    expect(formatLoad(dayLoad([{ ...unknownOnly, steps: [{ ...unknownOnly.steps[0], done: true }] }], "2026-12-07"))).toBe("Libre");
  });

  it("refuse une date de report impossible et autorise une déplanification explicite", () => {
    const report = { assignmentId: "a", stepId: "b", previousDate: "2026-12-07", date: "2026-12-08" };
    expect(reportStepSchema.safeParse(report).success).toBe(true);
    expect(reportStepSchema.safeParse({ ...report, date: "2026-02-30" }).success).toBe(false);
    expect(reportStepSchema.safeParse({ ...report, date: "" }).success).toBe(true);
  });

  it("ne suggère qu’un déplacement utile, futur, avant le rendu et respectant l’ordre", () => {
    const now = new Date(2026, 11, 7, 9);
    const assignment = { ...demoAssignments(now)[0], deadline: "2026-12-09T18:00", steps: [
      { id: "a", title: "A", date: "2026-12-07", done: false, durationMinutes: 60 },
      { id: "b", title: "B", date: "2026-12-07", done: false, durationMinutes: 40 },
      { id: "c", title: "C", date: "2026-12-09", done: false, durationMinutes: 20 },
    ] };
    const days = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"];
    expect(suggestMove([assignment], "2026-12-07", days, now)).toMatchObject({ stepId: "b", date: "2026-12-08" });
    expect(suggestMove([{ ...assignment, steps: [...assignment.steps, { id: "d", title: "D", date: "2026-12-07", done: false }] }], "2026-12-07", days, now)).toBeNull();
    expect(suggestMove([assignment], "2026-12-07", ["2026-12-06", "2026-12-10"], now)).toBeNull();
    expect(suggestMove([{ ...assignment, steps: assignment.steps.map((step) => ({ ...step, date: "2026-12-07" })) }], "2026-12-07", ["2026-12-08"], now)?.stepId).toBe("c");
  });

  it("propose des dates pour les seules étapes à faire et non planifiées, avant l’échéance", () => {
    const now = new Date(2026, 11, 5, 12);
    const assignment = {
      ...demoAssignments(now)[0],
      deadline: "2026-12-10T18:00",
      steps: [
        { id: "a", title: "A", date: "", done: false },
        { id: "b", title: "B", date: "2026-12-06", done: false },
        { id: "c", title: "C", date: "", done: true },
        { id: "d", title: "D", date: "", done: false },
      ],
    };
    expect(proposeStepDates(assignment, now)).toEqual([
      { stepId: "a", date: "2026-12-05" },
      { stepId: "d", date: "2026-12-09" },
    ]);
    expect(proposeStepDates({ ...assignment, deadline: "2026-12-05T18:00" }, now).map((item) => item.date))
      .toEqual(["2026-12-05", "2026-12-05"]);
    expect(proposeStepDates({ ...assignment, deadline: "2026-12-05T11:00" }, now)).toEqual([]);
    expect(proposeStepDates({ ...assignment, finished: true }, now)).toEqual([]);
    expect(proposeStepDates({ ...assignment, submittedAt: now.toISOString() }, now)).toEqual([]);
  });

  it("signale les échéances proches ou dépassées uniquement tant que le dépôt n’est pas déclaré", () => {
    const now = new Date(2026, 11, 5, 12);
    const assignment = { ...demoAssignments(now)[0], deadline: "2026-12-08T12:00" };
    expect(deadlineWarning(assignment, now)).toBe("Échéance sous 72 h");
    expect(deadlineWarning({ ...assignment, deadline: "2026-12-08T12:01" }, now)).toBeNull();
    expect(deadlineWarning({ ...assignment, deadline: "2026-12-05T12:00", finished: true }, now))
      .toBe("Échéance dépassée · dépôt à vérifier");
    expect(deadlineWarning({ ...assignment, submittedAt: now.toISOString() }, now)).toBeNull();
  });
});
