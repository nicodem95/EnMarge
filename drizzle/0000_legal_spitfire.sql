CREATE TABLE "assignment_steps" (
	"id" text NOT NULL,
	"demo_session_id" uuid NOT NULL,
	"assignment_id" text NOT NULL,
	"title" varchar(200) NOT NULL,
	"date" varchar(10) DEFAULT '' NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignment_steps_demo_session_id_assignment_id_id_pk" PRIMARY KEY("demo_session_id","assignment_id","id")
);
--> statement-breakpoint
CREATE TABLE "assignments" (
	"id" text NOT NULL,
	"demo_session_id" uuid NOT NULL,
	"subject_id" uuid,
	"title" varchar(200) NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"document_url" text DEFAULT '' NOT NULL,
	"submission_url" text DEFAULT '' NOT NULL,
	"deadline" varchar(16) NOT NULL,
	"finished" boolean DEFAULT false NOT NULL,
	"submitted_at" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignments_demo_session_id_id_pk" PRIMARY KEY("demo_session_id","id")
);
--> statement-breakpoint
CREATE TABLE "demo_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"initialized" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "demo_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"demo_session_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"color" varchar(7) NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subjects_demo_session_id_id_pk" PRIMARY KEY("demo_session_id","id")
);
--> statement-breakpoint
ALTER TABLE "assignment_steps" ADD CONSTRAINT "assignment_steps_assignment_fk" FOREIGN KEY ("demo_session_id","assignment_id") REFERENCES "public"."assignments"("demo_session_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_demo_session_id_demo_sessions_id_fk" FOREIGN KEY ("demo_session_id") REFERENCES "public"."demo_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_subject_session_fk" FOREIGN KEY ("demo_session_id","subject_id") REFERENCES "public"."subjects"("demo_session_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_demo_session_id_demo_sessions_id_fk" FOREIGN KEY ("demo_session_id") REFERENCES "public"."demo_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignment_steps_session_assignment_idx" ON "assignment_steps" USING btree ("demo_session_id","assignment_id");--> statement-breakpoint
CREATE INDEX "assignments_session_deadline_idx" ON "assignments" USING btree ("demo_session_id","deadline");--> statement-breakpoint
CREATE INDEX "demo_sessions_expires_at_idx" ON "demo_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_session_name_unique" ON "subjects" USING btree ("demo_session_id",lower("name"));--> statement-breakpoint
CREATE INDEX "subjects_session_id_idx" ON "subjects" USING btree ("demo_session_id");