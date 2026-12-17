CREATE TABLE `ProductImage` (
    `id` CHAR(36) NOT NULL,
    `productId` INTEGER NOT NULL,
    `objectKey` VARCHAR(255) NOT NULL,
    `contentType` VARCHAR(50) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ProductImage_objectKey_key`(`objectKey`),
    INDEX `ProductImage_productId_position_id_idx`(`productId`, `position`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ProductImage` ADD CONSTRAINT `ProductImage_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
