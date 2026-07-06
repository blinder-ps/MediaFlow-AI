-- Add optional profile image fields for models.
ALTER TABLE "Model"
ADD COLUMN "profileImageUrl" TEXT,
ADD COLUMN "profileImagePath" TEXT;
