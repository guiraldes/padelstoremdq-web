ALTER TABLE `product_images` ADD `sourceUrl` varchar(2048);--> statement-breakpoint
ALTER TABLE `products` ADD `priceOnRequest` boolean DEFAULT false NOT NULL;