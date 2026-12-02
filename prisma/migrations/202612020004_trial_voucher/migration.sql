ALTER TABLE `Survey`
  ADD COLUMN `trialCodeHash` CHAR(64) NULL,
  ADD COLUMN `trialUsedCount` INTEGER NULL;

CREATE TABLE `TrialVoucher` (
  `id` INTEGER NOT NULL DEFAULT 1,
  `codeHash` CHAR(64) NOT NULL,
  `encryptedCode` VARCHAR(110) NOT NULL,
  `maxCount` INTEGER NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
