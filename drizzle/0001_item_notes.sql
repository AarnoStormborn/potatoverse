CREATE TABLE `notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`item_id` integer NOT NULL,
	`body` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notes_item_idx` ON `notes` (`item_id`);--> statement-breakpoint
INSERT INTO `notes` (`item_id`, `body`) SELECT `id`, `notes` FROM `items` WHERE trim(coalesce(`notes`, '')) <> '';--> statement-breakpoint
ALTER TABLE `items` DROP COLUMN `notes`;