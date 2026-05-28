-- Tiered context memory: location tracking, established lore, NPC recency

ALTER TABLE Campaigns ADD COLUMN IF NOT EXISTS CurrentLocation VARCHAR(500) NULL;
ALTER TABLE Campaigns ADD COLUMN IF NOT EXISTS EstablishedLore TEXT NULL;
ALTER TABLE Npcs ADD COLUMN IF NOT EXISTS LastSeenAt TIMESTAMPTZ NULL;
