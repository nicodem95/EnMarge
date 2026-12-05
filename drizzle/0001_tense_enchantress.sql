ALTER TABLE "demo_sessions" ADD COLUMN "user_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "demo_sessions_user_id_unique" ON "demo_sessions" USING btree ("user_id");