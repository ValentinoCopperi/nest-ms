ALTER TABLE `Product` ADD COLUMN `active` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `description` VARCHAR(1000) NULL,
    ADD COLUMN `name` VARCHAR(150) NULL,
    MODIFY `price` DECIMAL(15, 2) NOT NULL;

CREATE INDEX `Product_active_id_idx` ON `Product`(`active`, `id`);
