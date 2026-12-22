CREATE TABLE `shop_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`item_id` integer NOT NULL,
	`name` text NOT NULL,
	`url` text NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `shop_links_item_idx` ON `shop_links` (`item_id`);--> statement-breakpoint
ALTER TABLE `items` ADD `priority` text;