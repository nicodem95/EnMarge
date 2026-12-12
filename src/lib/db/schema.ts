import { boolean, foreignKey, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { AdapterAccountType } from "next-auth/adapters";

export const users = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
});

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  sessionToken: text("session_token").notNull().references(() => sessions.sessionToken, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("push_subscriptions_user_idx").on(table.userId),
]);

export const pushDeliveries = pgTable("push_deliveries", {
  subscriptionId: uuid("subscription_id").notNull().references(() => pushSubscriptions.id, { onDelete: "cascade" }),
  day: varchar("day", { length: 10 }).notNull(),
  eventKey: text("event_key").notNull().default("daily"),
  status: varchar("status", { length: 16 }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.subscriptionId, table.day, table.eventKey] }),
]);

export const accounts = pgTable("accounts", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").$type<AdapterAccountType>().notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("provider_account_id").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
}, (table) => [
  primaryKey({ columns: [table.provider, table.providerAccountId] }),
]);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable("verification_tokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull(),
  expires: timestamp("expires", { mode: "date" }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.identifier, table.token] }),
]);

export const demoSessions = pgTable("demo_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  userId: text("user_id"),
  initialized: boolean("initialized").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => [
  index("demo_sessions_expires_at_idx").on(table.expiresAt),
  uniqueIndex("demo_sessions_user_id_unique").on(table.userId),
]);

export const subjects = pgTable("subjects", {
  id: uuid("id").defaultRandom().notNull(),
  demoSessionId: uuid("demo_session_id").notNull().references(() => demoSessions.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  color: varchar("color", { length: 7 }).notNull(),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.demoSessionId, table.id] }),
  uniqueIndex("subjects_session_name_unique").on(table.demoSessionId, sql`lower(${table.name})`),
  index("subjects_session_id_idx").on(table.demoSessionId),
]);

export const assignments = pgTable("assignments", {
  id: text("id").notNull(),
  demoSessionId: uuid("demo_session_id").notNull().references(() => demoSessions.id, { onDelete: "cascade" }),
  subjectId: uuid("subject_id"),
  title: varchar("title", { length: 200 }).notNull(),
  instructions: text("instructions").notNull().default(""),
  documentUrl: text("document_url").notNull().default(""),
  submissionUrl: text("submission_url").notNull().default(""),
  deadline: varchar("deadline", { length: 16 }).notNull(),
  finished: boolean("finished").notNull().default(false),
  submittedAt: text("submitted_at"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.demoSessionId, table.id] }),
  foreignKey({
    name: "assignments_subject_session_fk",
    columns: [table.demoSessionId, table.subjectId],
    foreignColumns: [subjects.demoSessionId, subjects.id],
  }),
  index("assignments_session_deadline_idx").on(table.demoSessionId, table.deadline),
]);

export const assignmentSteps = pgTable("assignment_steps", {
  id: text("id").notNull(),
  demoSessionId: uuid("demo_session_id").notNull(),
  assignmentId: text("assignment_id").notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  date: varchar("date", { length: 10 }).notNull().default(""),
  done: boolean("done").notNull().default(false),
  durationMinutes: integer("duration_minutes"),
  autoReportedFrom: varchar("auto_reported_from", { length: 10 }),
  autoReportedAt: text("auto_reported_at"),
  position: integer("position").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.demoSessionId, table.assignmentId, table.id] }),
  foreignKey({
    name: "assignment_steps_assignment_fk",
    columns: [table.demoSessionId, table.assignmentId],
    foreignColumns: [assignments.demoSessionId, assignments.id],
  }).onDelete("cascade"),
  index("assignment_steps_session_assignment_idx").on(table.demoSessionId, table.assignmentId),
]);
