import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const supermarketEnum = pgEnum("supermarket", [
  "mercadona",
  "lidl",
  "dia",
  "ahorramas",
]);

export const unitTypeEnum = pgEnum("unit_type", ["kg", "l", "unit"]);

export const categorySourceEnum = pgEnum("category_source", [
  "provider",
  "rules",
  "manual",
]);

export const syncStatusEnum = pgEnum("sync_status", [
  "running",
  "success",
  "failed",
]);

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    externalMercadonaId: integer("external_mercadona_id"),
    parentId: integer("parent_id").references((): AnyPgColumn => categories.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    uniqueIndex("categories_slug_uidx").on(table.slug),
    uniqueIndex("categories_external_mercadona_id_uidx").on(
      table.externalMercadonaId,
    ),
    index("categories_parent_id_idx").on(table.parentId),
  ],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supermarket: supermarketEnum("supermarket").notNull(),
    externalId: text("external_id").notNull(),
    name: text("name").notNull(),
    brand: text("brand"),
    imageUrl: text("image_url"),
    productUrl: text("product_url"),
    packagingText: text("packaging_text"),
    unitQuantity: numeric("unit_quantity", { precision: 10, scale: 4 }),
    unitType: unitTypeEnum("unit_type"),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    categorySource: categorySourceEnum("category_source")
      .notNull()
      .default("provider"),
    purchaseCount: integer("purchase_count").notNull().default(0),
    lastPurchasedAt: timestamp("last_purchased_at", { withTimezone: true }),
    isAvailable: boolean("is_available").notNull().default(true),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ttlDays: integer("ttl_days").notNull().default(30),
  },
  (table) => [
    uniqueIndex("products_supermarket_external_id_uidx").on(
      table.supermarket,
      table.externalId,
    ),
    index("products_category_id_idx").on(table.categoryId),
    index("products_purchase_count_idx").on(table.purchaseCount),
    index("products_supermarket_available_idx").on(
      table.supermarket,
      table.isAvailable,
    ),
  ],
);

export const productPrices = pgTable("product_prices", {
  productId: uuid("product_id")
    .primaryKey()
    .references(() => products.id, { onDelete: "cascade" }),
  regularPrice: numeric("regular_price", { precision: 10, scale: 2 }),
  promoPrice: numeric("promo_price", { precision: 10, scale: 2 }),
  promoValidFrom: timestamp("promo_valid_from", { withTimezone: true }),
  promoValidUntil: timestamp("promo_valid_until", { withTimezone: true }),
  isEstimated: boolean("is_estimated").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const priceHistory = pgTable(
  "price_history",
  {
    id: serial("id").primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    regularPrice: numeric("regular_price", { precision: 10, scale: 2 }),
    promoPrice: numeric("promo_price", { precision: 10, scale: 2 }),
    recordedAt: timestamp("recorded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("price_history_product_recorded_idx").on(
      table.productId,
      table.recordedAt,
    ),
  ],
);

export const shoppingListItems = pgTable(
  "shopping_list_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    checked: boolean("checked").notNull().default(false),
    notes: text("notes"),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("shopping_list_items_product_id_uidx").on(table.productId)],
);

export const syncRuns = pgTable(
  "sync_runs",
  {
    id: serial("id").primaryKey(),
    supermarket: supermarketEnum("supermarket").notNull(),
    status: syncStatusEnum("status").notNull(),
    itemsProcessed: integer("items_processed").notNull().default(0),
    itemsCreated: integer("items_created").notNull().default(0),
    itemsUpdated: integer("items_updated").notNull().default(0),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    index("sync_runs_supermarket_started_idx").on(
      table.supermarket,
      table.startedAt,
    ),
  ],
);
