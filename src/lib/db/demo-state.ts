import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, gt, isNull, lt, ne, sql } from "drizzle-orm";
import { demoStateSchema, reportStepSchema, type Assignment, type Subject } from "@/lib/demo";
import { reminderDateTime } from "@/lib/notifications";
import { getDatabase } from "./index";
import { assignmentSteps, assignments, demoSessions, subjects } from "./schema";

export const demoSessionMaxAge = 60 * 60 * 24 * 90;

export async function reportStepDate(sessionId: string, input: unknown, userId: string | null) {
  const change = reportStepSchema.parse(input);
  const now = new Date();
  return getDatabase().transaction(async (tx) => {
    const [session] = await tx.select({ id: demoSessions.id }).from(demoSessions).where(and(
      eq(demoSessions.id, sessionId),
      userId ? eq(demoSessions.userId, userId) : isNull(demoSessions.userId),
      gt(demoSessions.expiresAt, now),
    )).for("update").limit(1);
    if (!session) return false;
    const rows = await tx.update(assignmentSteps).set({
      date: change.date,
      autoReportedFrom: null,
      autoReportedAt: null,
    }).where(and(
      eq(assignmentSteps.demoSessionId, sessionId),
      eq(assignmentSteps.assignmentId, change.assignmentId),
      eq(assignmentSteps.id, change.stepId),
      eq(assignmentSteps.date, change.previousDate),
    )).returning({ id: assignmentSteps.id });
    if (!rows.length) return false;
    await tx.update(demoSessions).set({
      updatedAt: now, expiresAt: new Date(now.getTime() + demoSessionMaxAge * 1000),
    }).where(eq(demoSessions.id, sessionId));
    return true;
  });
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function getOrCreateDemoSession(token: string | undefined) {
  const db = getDatabase();
  const now = new Date();

  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
    const tokenHash = hashToken(token);
    const [existing] = await db.select({
      id: demoSessions.id,
      initialized: demoSessions.initialized,
    }).from(demoSessions).where(and(
      eq(demoSessions.tokenHash, tokenHash),
      isNull(demoSessions.userId),
      gt(demoSessions.expiresAt, now),
    )).limit(1);

    if (existing) {
      await db.update(demoSessions).set({
        updatedAt: now,
        expiresAt: new Date(now.getTime() + demoSessionMaxAge * 1000),
      }).where(eq(demoSessions.id, existing.id));
      return { ...existing, id: existing.id, token, claimedGuestSession: false };
    }

    await db.delete(demoSessions).where(and(
      eq(demoSessions.tokenHash, tokenHash),
      isNull(demoSessions.userId),
    ));
  }

  await db.delete(demoSessions).where(and(
    lt(demoSessions.expiresAt, now),
    isNull(demoSessions.userId),
  ));

  const nextToken = randomBytes(32).toString("base64url");
  const [created] = await db.insert(demoSessions).values({
    tokenHash: hashToken(nextToken),
    expiresAt: new Date(now.getTime() + demoSessionMaxAge * 1000),
  }).returning({
    id: demoSessions.id,
    initialized: demoSessions.initialized,
  });

  return { ...created, token: nextToken, claimedGuestSession: false };
}

export async function getOrCreateUserDemoSession(userId: string) {
  const db = getDatabase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + demoSessionMaxAge * 1000);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);

    const [existing] = await tx.select({
      id: demoSessions.id,
      initialized: demoSessions.initialized,
    }).from(demoSessions).where(eq(demoSessions.userId, userId)).for("update").limit(1);

    if (existing) {
      await tx.update(demoSessions).set({
        updatedAt: now,
        expiresAt,
      }).where(eq(demoSessions.id, existing.id));
      return { ...existing, claimedGuestSession: false };
    }

    const [created] = await tx.insert(demoSessions).values({
      tokenHash: hashToken(randomBytes(32).toString("base64url")),
      userId,
      expiresAt,
    }).returning({
      id: demoSessions.id,
      initialized: demoSessions.initialized,
    });

    return { ...created, claimedGuestSession: false };
  });
}

export async function getDemoSession(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const db = getDatabase();
  const now = new Date();
  const [session] = await db.select({
    id: demoSessions.id,
  }).from(demoSessions).where(and(
    eq(demoSessions.tokenHash, hashToken(token)),
    isNull(demoSessions.userId),
    gt(demoSessions.expiresAt, now),
  )).limit(1);
  return session ?? null;
}

export async function loadDemoState(sessionId: string) {
  const db = getDatabase();
  const [subjectRows, assignmentRows, stepRows] = await Promise.all([
    db.select().from(subjects).where(eq(subjects.demoSessionId, sessionId)).orderBy(asc(subjects.name)),
    db.select().from(assignments).where(eq(assignments.demoSessionId, sessionId)).orderBy(asc(assignments.deadline)),
    db.select().from(assignmentSteps).where(eq(assignmentSteps.demoSessionId, sessionId))
      .orderBy(asc(assignmentSteps.position)),
  ]);
  const namesBySubjectId = new Map(subjectRows.map((subject) => [subject.id, subject.name]));
  const stepsByAssignmentId = new Map<string, Assignment["steps"]>();

  for (const step of stepRows) {
    const steps = stepsByAssignmentId.get(step.assignmentId) ?? [];
    steps.push({
      id: step.id,
      title: step.title,
      date: step.date,
      done: step.done,
      durationMinutes: step.durationMinutes,
      autoReportedFrom: step.autoReportedFrom,
      autoReportedAt: step.autoReportedAt,
    });
    stepsByAssignmentId.set(step.assignmentId, steps);
  }

  return {
    subjects: subjectRows.map((subject): Subject => ({
      name: subject.name,
      color: subject.color,
      archived: subject.archived,
    })),
    assignments: assignmentRows.map((assignment): Assignment => ({
      id: assignment.id,
      title: assignment.title,
      subject: assignment.subjectId ? namesBySubjectId.get(assignment.subjectId) ?? "" : "",
      instructions: assignment.instructions,
      documentUrl: assignment.documentUrl,
      submissionUrl: assignment.submissionUrl,
      deadline: assignment.deadline,
      finished: assignment.finished,
      submittedAt: assignment.submittedAt,
      steps: stepsByAssignmentId.get(assignment.id) ?? [],
    })),
  };
}

export async function rolloverOverdueSteps(sessionId: string, now: Date): Promise<number> {
  const today = reminderDateTime(now).slice(0, 10);
  const db = getDatabase();
  return db.transaction(async (tx) => {
    const rows = await tx.select({
      id: assignmentSteps.id,
      assignmentId: assignmentSteps.assignmentId,
      date: assignmentSteps.date,
    }).from(assignmentSteps).innerJoin(assignments, and(
      eq(assignments.demoSessionId, assignmentSteps.demoSessionId),
      eq(assignments.id, assignmentSteps.assignmentId),
    )).where(and(
      eq(assignmentSteps.demoSessionId, sessionId),
      ne(assignmentSteps.date, ""),
      lt(assignmentSteps.date, today),
      eq(assignmentSteps.done, false),
      eq(assignments.finished, false),
      isNull(assignments.submittedAt),
    ));

    let count = 0;
    for (const row of rows) {
      const updated = await tx.update(assignmentSteps).set({
        date: today,
        autoReportedFrom: row.date,
        autoReportedAt: now.toISOString(),
      }).where(and(
        eq(assignmentSteps.demoSessionId, sessionId),
        eq(assignmentSteps.assignmentId, row.assignmentId),
        eq(assignmentSteps.id, row.id),
        eq(assignmentSteps.date, row.date),
        eq(assignmentSteps.done, false),
      )).returning({ id: assignmentSteps.id });
      count += updated.length;
    }
    if (count) {
      await tx.update(demoSessions).set({
        updatedAt: now,
        expiresAt: new Date(now.getTime() + demoSessionMaxAge * 1000),
      }).where(eq(demoSessions.id, sessionId));
    }
    return count;
  });
}

export async function rolloverOverdueStepsAll(now: Date): Promise<number> {
  const today = reminderDateTime(now).slice(0, 10);
  const db = getDatabase();
  return db.transaction(async (tx) => {
    const rows = await tx.select({
      sessionId: assignmentSteps.demoSessionId,
      id: assignmentSteps.id,
      assignmentId: assignmentSteps.assignmentId,
      date: assignmentSteps.date,
    }).from(assignmentSteps).innerJoin(assignments, and(
      eq(assignments.demoSessionId, assignmentSteps.demoSessionId),
      eq(assignments.id, assignmentSteps.assignmentId),
    )).where(and(
      ne(assignmentSteps.date, ""),
      lt(assignmentSteps.date, today),
      eq(assignmentSteps.done, false),
      eq(assignments.finished, false),
      isNull(assignments.submittedAt),
    ));

    let count = 0;
    const touchedSessions = new Set<string>();
    for (const row of rows) {
      const updated = await tx.update(assignmentSteps).set({
        date: today,
        autoReportedFrom: row.date,
        autoReportedAt: now.toISOString(),
      }).where(and(
        eq(assignmentSteps.demoSessionId, row.sessionId),
        eq(assignmentSteps.assignmentId, row.assignmentId),
        eq(assignmentSteps.id, row.id),
        eq(assignmentSteps.date, row.date),
        eq(assignmentSteps.done, false),
      )).returning({ id: assignmentSteps.id });
      if (updated.length) {
        count++;
        touchedSessions.add(row.sessionId);
      }
    }
    if (touchedSessions.size) {
      for (const sessionId of touchedSessions) {
        await tx.update(demoSessions).set({
          updatedAt: now,
          expiresAt: new Date(now.getTime() + demoSessionMaxAge * 1000),
        }).where(eq(demoSessions.id, sessionId));
      }
    }
    return count;
  });
}

export async function saveDemoState(sessionId: string, input: unknown, userId: string | null): Promise<boolean> {
  const parsed = demoStateSchema.safeParse(input);
  if (!parsed.success) return false;

  const db = getDatabase();
  const now = new Date();

  return db.transaction(async (tx) => {
    const [session] = await tx.select({ id: demoSessions.id }).from(demoSessions).where(and(
      eq(demoSessions.id, sessionId),
      userId ? eq(demoSessions.userId, userId) : isNull(demoSessions.userId),
      gt(demoSessions.expiresAt, now),
    )).for("update").limit(1);
    if (!session) return false;

    const declaredSubjects = new Set(
      parsed.data.subjects.map((subject) => subject.name.toLocaleLowerCase("fr")),
    );
    if (parsed.data.assignments.some((assignment) => (
      assignment.subject && !declaredSubjects.has(assignment.subject.toLocaleLowerCase("fr"))
    ))) {
      throw new Error("An assignment references an undeclared subject.");
    }

    await tx.delete(assignments).where(eq(assignments.demoSessionId, sessionId));
    await tx.delete(subjects).where(eq(subjects.demoSessionId, sessionId));

    const subjectRows = parsed.data.subjects.length
      ? await tx.insert(subjects).values(parsed.data.subjects.map((subject) => ({
        demoSessionId: sessionId,
        name: subject.name,
        color: subject.color,
        archived: subject.archived,
      }))).returning({ id: subjects.id, name: subjects.name })
      : [];
    const subjectIds = new Map(subjectRows.map((subject) => [
      subject.name.toLocaleLowerCase("fr"),
      subject.id,
    ]));
    const assignmentValues = parsed.data.assignments.map((assignment) => ({
      id: assignment.id,
      demoSessionId: sessionId,
      subjectId: assignment.subject ? subjectIds.get(assignment.subject.toLocaleLowerCase("fr")) ?? null : null,
      title: assignment.title,
      instructions: assignment.instructions,
      documentUrl: assignment.documentUrl,
      submissionUrl: assignment.submissionUrl,
      deadline: assignment.deadline,
      finished: assignment.finished,
      submittedAt: assignment.submittedAt,
    }));

    if (assignmentValues.length) {
      await tx.insert(assignments).values(assignmentValues);
      const stepValues = parsed.data.assignments.flatMap((assignment) => assignment.steps.map((step, position) => ({
        id: step.id,
        demoSessionId: sessionId,
        assignmentId: assignment.id,
        title: step.title,
        date: step.date,
        done: step.done,
        durationMinutes: step.durationMinutes ?? null,
        autoReportedFrom: step.autoReportedFrom ?? null,
        autoReportedAt: step.autoReportedAt ?? null,
        position,
      })));
      if (stepValues.length) await tx.insert(assignmentSteps).values(stepValues);
    }

    await tx.update(demoSessions).set({
      initialized: true,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + demoSessionMaxAge * 1000),
    }).where(eq(demoSessions.id, sessionId));
    return true;
  });
}
