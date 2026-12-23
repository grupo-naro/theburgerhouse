ALTER TABLE "products" DROP CONSTRAINT "products_patties_range";--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_patties_range" CHECK ("products"."patties" BETWEEN 0 AND 10);