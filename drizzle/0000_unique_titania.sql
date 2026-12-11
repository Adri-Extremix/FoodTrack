CREATE TYPE "public"."category_source" AS ENUM('provider', 'rules', 'manual');--> statement-breakpoint
CREATE TYPE "public"."supermarket" AS ENUM('mercadona', 'lidl', 'dia', 'ahorramas');--> statement-breakpoint
CREATE TYPE "public"."sync_status" AS ENUM('running', 'success', 'failed');--> statement-breakpoint
CREATE TYPE "public"."unit_type" AS ENUM('kg', 'l', 'unit');--> statement-breakpoint
CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"external_mercadona_id" integer,
	"parent_id" integer
);
--> statement-breakpoint
CREATE TABLE "price_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" uuid NOT NULL,
	"regular_price" numeric(10, 2),
	"promo_price" numeric(10, 2),
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_prices" (
	"product_id" uuid PRIMARY KEY NOT NULL,
	"regular_price" numeric(10, 2),
	"promo_price" numeric(10, 2),
	"promo_valid_from" timestamp with time zone,
	"promo_valid_until" timestamp with time zone,
	"is_estimated" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supermarket" "supermarket" NOT NULL,
	"external_id" text NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"image_url" text,
	"product_url" text,
	"packaging_text" text,
	"unit_quantity" numeric(10, 4),
	"unit_type" "unit_type",
	"category_id" integer NOT NULL,
	"category_source" "category_source" DEFAULT 'provider' NOT NULL,
	"purchase_count" integer DEFAULT 0 NOT NULL,
	"last_purchased_at" timestamp with time zone,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shopping_list_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"checked" boolean DEFAULT false NOT NULL,
	"notes" text,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"supermarket" "supermarket" NOT NULL,
	"status" "sync_status" NOT NULL,
	"items_processed" integer DEFAULT 0 NOT NULL,
	"items_created" integer DEFAULT 0 NOT NULL,
	"items_updated" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_prices" ADD CONSTRAINT "product_prices_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_list_items" ADD CONSTRAINT "shopping_list_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "categories_slug_uidx" ON "categories" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_external_mercadona_id_uidx" ON "categories" USING btree ("external_mercadona_id");--> statement-breakpoint
CREATE INDEX "categories_parent_id_idx" ON "categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "price_history_product_recorded_idx" ON "price_history" USING btree ("product_id","recorded_at");--> statement-breakpoint
CREATE UNIQUE INDEX "products_supermarket_external_id_uidx" ON "products" USING btree ("supermarket","external_id");--> statement-breakpoint
CREATE INDEX "products_category_id_idx" ON "products" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "products_purchase_count_idx" ON "products" USING btree ("purchase_count");--> statement-breakpoint
CREATE UNIQUE INDEX "shopping_list_items_product_id_uidx" ON "shopping_list_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "sync_runs_supermarket_started_idx" ON "sync_runs" USING btree ("supermarket","started_at");