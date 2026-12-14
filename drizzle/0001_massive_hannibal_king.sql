ALTER TABLE "products" ADD COLUMN "is_available" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "ttl_days" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
CREATE INDEX "products_supermarket_available_idx" ON "products" USING btree ("supermarket","is_available");