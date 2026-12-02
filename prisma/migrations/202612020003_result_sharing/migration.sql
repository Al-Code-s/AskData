ALTER TABLE `SurveyVersion` ADD COLUMN `shareToken` CHAR(48) NULL;
CREATE UNIQUE INDEX `SurveyVersion_shareToken_key` ON `SurveyVersion`(`shareToken`);
