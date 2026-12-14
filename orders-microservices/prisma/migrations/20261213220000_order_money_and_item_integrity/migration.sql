ALTER TABLE `OrderItem` DROP FOREIGN KEY `OrderItem_orderId_fkey`;

ALTER TABLE `Order` MODIFY `totalAmount` DECIMAL(15, 2) NOT NULL,
    MODIFY `status` ENUM('PENDING', 'DELIVERED', 'CANCELLED', 'PAID') NOT NULL DEFAULT 'PENDING';

ALTER TABLE `OrderItem` ADD COLUMN `productName` VARCHAR(150) NULL,
    ADD COLUMN `productSlug` VARCHAR(100) NULL,
    MODIFY `price` DECIMAL(15, 2) NOT NULL,
    MODIFY `orderId` VARCHAR(191) NOT NULL;

CREATE INDEX `Order_createdAt_id_idx` ON `Order`(`createdAt`, `id`);
CREATE INDEX `Order_status_createdAt_id_idx` ON `Order`(`status`, `createdAt`, `id`);

ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey`
    FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
