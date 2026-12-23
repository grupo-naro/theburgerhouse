ALTER TABLE "categories" DROP CONSTRAINT "categories_slug_unique";--> statement-breakpoint
ALTER TABLE "modifier_groups" DROP CONSTRAINT "modifier_groups_name_unique";--> statement-breakpoint
ALTER TABLE "modifiers" DROP CONSTRAINT "modifiers_group_name_unique";--> statement-breakpoint
ALTER TABLE "products" DROP CONSTRAINT "products_category_name_unique";--> statement-breakpoint
DROP INDEX "stock_items_name_unique";--> statement-breakpoint
ALTER TABLE "cadets" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "modifier_groups" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "modifiers" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "stock_items" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "categories_slug_unique" ON "categories" USING btree ("slug") WHERE "categories"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "modifier_groups_name_unique" ON "modifier_groups" USING btree ("name") WHERE "modifier_groups"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "modifiers_group_name_unique" ON "modifiers" USING btree ("group_id","name") WHERE "modifiers"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "products_category_name_unique" ON "products" USING btree ("category_id","name") WHERE "products"."deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "stock_items_name_unique" ON "stock_items" USING btree (lower("name")) WHERE "stock_items"."deleted_at" IS NULL;