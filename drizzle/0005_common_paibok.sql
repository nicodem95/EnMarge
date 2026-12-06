ALTER TABLE "push_deliveries" DROP CONSTRAINT "push_deliveries_subscription_id_day_pk";--> statement-breakpoint
ALTER TABLE "push_deliveries" ADD COLUMN "event_key" text DEFAULT 'daily' NOT NULL;--> statement-breakpoint
ALTER TABLE "push_deliveries" ADD CONSTRAINT "push_deliveries_subscription_id_day_event_key_pk" PRIMARY KEY("subscription_id","day","event_key");